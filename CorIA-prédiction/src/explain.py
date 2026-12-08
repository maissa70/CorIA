"""Explications locales des ensembles CorIA sur les entrées normalisées à 100 Hz."""
import numpy as np
import torch
import torch.nn.functional as F
from captum.attr import IntegratedGradients
from scipy.ndimage import gaussian_filter1d
import matplotlib.pyplot as plt
from ecg_preproc import LEADS, compute_measures
import neurokit2 as nk

def _fenetres(x, predictor):
    inf = predictor.inf
    if inf["mode"] == "full":
        return x, [0]
    assert inf["agg"] == "mean"
    w, pas = inf["win"], inf["stride"]
    debuts = list(range(0, x.shape[-1] - w + 1, pas))
    return torch.stack([x[:, :, a:a+w] for a in debuts], 1).flatten(0, 1), debuts

def scores(x, predictor):
    w, debuts = _fenetres(x, predictor)
    return torch.stack([m(w).reshape(len(x), len(debuts), -1).mean(1)
                        for m in predictor.models]).mean(0)

def attribution(signal, predictor, k, method):
    """Importance absolue IG, ou importance temporelle ventilée par sensibilité locale."""
    x = torch.as_tensor(signal, device=predictor.device, dtype=torch.float32).reshape(1,12,1000)
    if method == "occlusion_positive":
        return occlusions_positives(signal,predictor,k)
    if method in ("ig_zero", "ig_flou"):
        ref = torch.zeros_like(x)
        if method == "ig_flou":
            ref = torch.as_tensor(gaussian_filter1d(signal, sigma=5, axis=-1), device=x.device).reshape_as(x).float()
        valeur = IntegratedGradients(lambda t: scores(t, predictor)).attribute(
            x, baselines=ref, target=k, n_steps=32, internal_batch_size=4)
        return valeur[0].detach().abs().cpu().numpy()
    if method not in ("gradcam", "rollout"):
        raise ValueError("Méthode inconnue")
    x = x.requires_grad_(True)
    w, debuts = _fenetres(x, predictor)
    total = torch.zeros_like(x[0])
    for m in predictor.models:
        if method == "gradcam":
            if not hasattr(m, "layers"):
                raise ValueError("Grad-CAM requiert le CNN")
            sorties = []
            crochet = m.layers[-1].c2.register_forward_hook(lambda mod, args, out: sorties.append(out))
            try:
                cible = m(w)[:, k].sum()
                couche = sorties[0]
                g, gw = torch.autograd.grad(cible, (couche, w))
            finally:
                crochet.remove()
            temps = (g.mean(-1, keepdim=True)*couche).sum(1).relu().detach()
        else:
            if not hasattr(m, "blocs"):
                raise ValueError("Attention rollout requiert le Transformer")
            h = m.decoupage(w).transpose(1,2)
            h = h + m.positions[:, :h.shape[1]]
            identite = torch.eye(h.shape[1], device=h.device)
            cumul = identite.expand(len(h), -1, -1)
            for bloc in m.blocs:
                q = bloc.norm1(h)
                att, poids = bloc.self_attn(q,q,q, need_weights=True, average_attn_weights=True)
                matrice = poids.detach() + identite
                cumul = (matrice / matrice.sum(-1, keepdim=True)) @ cumul
                h = h + bloc.dropout1(att)
                h = h + bloc.dropout2(bloc.linear2(bloc.dropout(bloc.activation(bloc.linear1(bloc.norm2(h))))))
            logits = m.sortie(m.norme(h).mean(1))
            gw, = torch.autograd.grad(logits[:,k].sum(), w)
            temps = cumul.mean(1)
        # Les méthodes natives produisent une carte temporelle commune aux 12 voies.
        # Répartition complémentaire par |entrée × gradient| spécifique à la classe.
        poids_voies = (w * gw).detach().abs()
        if method == "rollout":
            temps = temps.repeat_interleave(m.decoupage.stride[0], dim=-1)
        else:
            temps = F.interpolate(temps[:,None], size=w.shape[-1],mode="linear",align_corners=False)[:,0]
        contribution = temps[:,None] * poids_voies / poids_voies.sum(1,keepdim=True).clamp_min(1e-12)
        for j, a in enumerate(debuts):
            total[:, a:a+w.shape[-1]] += contribution[j] / (len(debuts)*len(predictor.models))
    return total.detach().cpu().numpy()

def ondes(signal):
    mesures = compute_measures(signal, fs=100)
    rep = mesures.get("reperes_s", {})
    r = list(rep.get("R_pic", []))
    lead = mesures.get("derivation_utilisee") or "II"
    # Le module de préparation exporte T_pic et T_fin ; compléter T_debut via DWT.
    try:
        clean = nk.ecg_clean(signal[LEADS.index(lead)], sampling_rate=100)
        if not r:
            _, pics = nk.ecg_peaks(clean, sampling_rate=100)
            r = (pics["ECG_R_Peaks"]/100).tolist()
        _, dwt = nk.ecg_delineate(clean, np.rint(np.array(r)*100).astype(int), sampling_rate=100, method="dwt")
        rep["T_debut"] = (np.asarray(dwt["ECG_T_Onsets"])/100).tolist()
    except (ValueError, IndexError, KeyError, TypeError, ZeroDivisionError):
        pass
    plage = []
    for j, pic in enumerate(r):
        if pic is None or not np.isfinite(pic):
            continue
        for nom, d, f, da, db in [("P","P_debut","P_fin",-.25,-.10),
                ("QRS","QRS_debut","QRS_fin",-.05,.05),("ST","QRS_fin","T_debut",.05,.20),
                ("T","T_debut","T_fin",.20,.45)]:
            debut = rep.get(d,[]); fin = rep.get(f,[])
            estime = True
            if j < len(debut) and j < len(fin):
                a,b = debut[j],fin[j]
                estime = a is None or b is None or not (np.isfinite(a) and np.isfinite(b) and 0<=a<b<=10)
            if estime:
                a,b = max(0,pic+da),min(10,pic+db)
            if b>a:
                plage.append(dict(onde=nom,battement=j+1,debut_s=float(a),fin_s=float(b),estime=bool(estime)))
    return plage

def segments(carte, plages):
    energie = carte.sum(0).reshape(50,20).sum(1)
    # Les cinq fenêtres de 200 ms les plus importantes, fusionnées si contiguës.
    actifs = sorted(i for i in np.argsort(-energie)[:5] if energie[i]>0)
    groupes = []
    for i in actifs:
        if groupes and groupes[-1][-1]+1 == i:
            groupes[-1].append(i)
        else:
            groupes.append([i])
    resultat = []
    for g in sorted(groupes,key=lambda v:-energie[v].sum())[:3]:
        a,b = g[0]/5,(g[-1]+1)/5
        chev = [p for p in plages if p["debut_s"]<b and p["fin_s"]>a]
        best = max(chev,key=lambda p:min(b,p["fin_s"])-max(a,p["debut_s"]),default={})
        resultat.append(dict(debut_s=float(a),fin_s=float(b),score=float(energie[g].sum()/energie.sum()),
             onde=best.get("onde","indéterminée"),battement=best.get("battement"),
             estime=best.get("estime"),ondes_recouvertes=chev))
    return resultat

def explain(x_norm, x_mV, predictor, method="ig_zero"):
    """Renvoie le JSON et une figure de 12 dérivations par classe positive."""
    x_norm = np.asarray(x_norm, dtype=np.float32)
    x_mV = np.asarray(x_mV)
    if x_norm.shape != (12,1000) or x_mV.shape != x_norm.shape:
        raise ValueError("ECG attendu : 12 dérivations × 1000 points")
    prediction = predictor.predict(x_norm)
    positives = [c for c in predictor.classes if prediction[c]["positif"]]
    plages = ondes(x_mV)
    doc = dict(methode=method, ondes=plages, classes=[], unite="mV", frequence_hz=100)
    fig, axes = plt.subplots(12,max(1,len(positives)),squeeze=False,sharex=True,
                             figsize=(6*max(1,len(positives)),15),layout="constrained")
    temps = np.arange(1000)/100
    for col,c in enumerate(positives or [None]):
        carte = attribution(x_norm,predictor,predictor.classes.index(c),method) if c else np.zeros_like(x_norm)
        if c:
            doc["classes"].append(dict(classe=c,proba=prediction[c]["proba_calibree"],
                seuil=prediction[c]["seuil"],derivations=[LEADS[i] for i in np.argsort(-carte.sum(1))[:3]] if carte.any() else [],
                segments=segments(carte,plages),controle_local=verifier_segments(x_norm,predictor,predictor.classes.index(c),carte),carte=carte.tolist()))
        for i,nom in enumerate(LEADS):
            ax=axes[i,col]
            ax.plot(temps,x_mV[i],color="black",lw=.65)
            lo,hi=ax.get_ylim()
            ax.imshow(carte[i:i+1],extent=(0,10,lo,hi),aspect="auto",cmap="Oranges",alpha=.6,
                      vmin=0,vmax=max(float(np.quantile(carte,.99)),1e-12))
            for p in plages:
                ax.axvline(p["debut_s"],color={"P":"green","QRS":"blue","ST":"gray","T":"purple"}[p["onde"]],
                           ls=":" if p["estime"] else "-",lw=.35,alpha=.65)
            ax.set_ylabel(nom)
        axes[0,col].set_title((c or "Aucune classe positive")+" · "+method)
        axes[-1,col].set_xlabel("Temps (s) · P vert, QRS bleu, ST gris, T violet · pointillé : estimé")
    return doc,fig
def _probabilites_classe(x, predictor, k):
    return np.asarray([r[predictor.classes[k]]["proba_calibree"] for r in predictor.predict_batch(x)])

def occlusions_positives(signal, predictor, k):
    """Part temporelle par occlusion de 200 ms ; dérivations par occlusion conditionnelle."""
    x = np.asarray(signal, dtype=np.float32)
    p0 = _probabilites_classe(x[None], predictor,k)[0]
    temporel = np.zeros(50)
    for deb in range(0,50,10):
        lot = np.repeat(x[None],10,axis=0)
        for j in range(10):
            a = (deb+j)*20
            lot[j,:,a:a+20] = 0
        temporel[deb:deb+10] = np.maximum(0,p0-_probabilites_classe(lot,predictor,k))
    carte = np.zeros_like(x)
    for j in np.argsort(-temporel)[:5]:
        if temporel[j]<=0:
            continue
        a=j*20
        lot = np.repeat(x[None],12,axis=0)
        for i in range(12):
            lot[i,i,a:a+20]=0
        voies=np.maximum(0,p0-_probabilites_classe(lot,predictor,k))
        if voies.sum()>0:
            carte[:,a:a+20]=(temporel[j]*voies/voies.sum()/20)[:,None]
    return carte

def verifier_segments(signal,predictor,k,carte,seed=42):
    """Vérification conjointe ; masques décalés de même durée, sans réentraînement."""
    seg = segments(carte,[])
    masque = np.zeros(1000,bool)
    for r in seg:
        masque[round(100*r["debut_s"]):round(100*r["fin_s"])] = True
    if not masque.any():
        return {"statut":"non concluant","motif":"aucune contribution positive localisée"}
    rng = np.random.default_rng(seed)
    masques = [masque]+[np.roll(masque,int(i)) for i in rng.choice(np.arange(1,1000),40,replace=False)]
    p0 = _probabilites_classe(signal[None],predictor,k)[0]
    deltas=[]
    for debut in range(0,len(masques),8):
        bloc=masques[debut:debut+8]
        lot=np.repeat(signal[None],len(bloc),axis=0)
        for j,m in enumerate(bloc):
            lot[j][:,m]=0
        deltas.extend(p0-_probabilites_classe(lot,predictor,k))
    cible=float(deltas[0])
    seuil=float(np.quantile(deltas[1:],.95))
    return {"statut":"soutien au test de masquage" if cible>max(0,seuil) else "non concluant",
            "baisse_ciblee":cible,"baisse_aleatoire":float(np.mean(deltas[1:])),
            "q95_aleatoire":seuil,"masquage":"zéro normalisé","tirages":40}
