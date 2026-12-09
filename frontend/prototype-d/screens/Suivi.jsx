// Écran 5 : Mon suivi (données fictives). Des repères, jamais des conclusions.
import { useState } from 'react'
import { ECGS, FC, POIDS, TENSION } from '../data.js'
import { useDemo } from '../prefs.jsx'
import { Badge, BadgeDemo, Bouton, EnTetePage, GraphBarres, GraphLigne, GraphPlages, Icon, Modale, Segmente, Squelette, useToast, Vide } from '../ui.jsx'

const PERIODES = { '7': 7, '30': 30, '90': 60 }
const moyenne = (l) => Math.round(l.reduce((a, b) => a + b, 0) / l.length)

function Carte({ id, titre, valeur, unite, contexte, comparaison, children, legende }) {
  return (
    <section className="graphe surface" aria-labelledby={id}>
      <header className="graphe-tete">
        <h2 className="t-h3" id={id}>{titre}</h2>
        <p className="t-measure num">{valeur}<span className="t-unit">{unite}</span></p>
        <p className="t-meta">{contexte}</p>
      </header>
      <div className="graphe-zone">{children}</div>
      <footer className="graphe-pied">
        <p className="legende t-meta">{legende}</p>
        {comparaison && <p className="t-small comparaison">{comparaison}</p>}
      </footer>
    </section>
  )
}

function AjoutMesure({ onFermer }) {
  const toast = useToast()
  const [type, setType] = useState('tension')
  const [sys, setSys] = useState('')
  const [dia, setDia] = useState('')
  const [erreur, setErreur] = useState('')
  const [etat, setEtat] = useState()
  const extreme = type === 'tension' && (Number(sys) >= 180 || Number(dia) >= 110)
  const valider = () => {
    const s = Number(sys)
    if (!sys || s < 50 || s > 300 || (type === 'tension' && (!dia || Number(dia) < 30 || Number(dia) > 200))) {
      setErreur(type === 'tension' ? 'Indiquez les deux chiffres de votre tension, par exemple 124 et 79.' : 'Indiquez une valeur entre 50 et 300.')
      return
    }
    setErreur('')
    setEtat('chargement')
    setTimeout(() => { setEtat('succes'); setTimeout(() => { onFermer(); toast('Mesure enregistrée dans votre suivi') }, 500) }, 700)
  }
  return (
    <Modale titre="Ajouter une mesure" onFermer={onFermer}
      pied={<><Bouton variante="secondary" onClick={onFermer}>Annuler</Bouton><Bouton variante="primary" etat={etat} onClick={valider}>{etat === 'succes' ? 'Enregistrée' : 'Enregistrer'}</Bouton></>}>
      <Segmente label="Type de mesure" valeur={type} onChange={(t) => { setType(t); setErreur('') }} options={[['tension', 'Tension'], ['pouls', 'Pouls'], ['poids', 'Poids']]} />
      {type === 'tension' ? (
        <div className="champs-duo">
          <div className="champ"><label htmlFor="sys">Le plus grand chiffre</label>
            <div className="input-unite"><input id="sys" className="input num" inputMode="numeric" value={sys} onChange={(e) => setSys(e.target.value)} aria-invalid={Boolean(erreur) && !sys} aria-describedby={erreur ? 'err-mesure' : undefined} /><span>mmHg</span></div></div>
          <div className="champ"><label htmlFor="dia">Le plus petit chiffre</label>
            <div className="input-unite"><input id="dia" className="input num" inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value)} aria-invalid={Boolean(erreur) && !dia} aria-describedby={erreur ? 'err-mesure' : undefined} /><span>mmHg</span></div></div>
        </div>
      ) : (
        <div className="champ"><label htmlFor="val">{type === 'pouls' ? 'Battements par minute, au repos' : 'Poids'}</label>
          <div className="input-unite"><input id="val" className="input num" inputMode="decimal" value={sys} onChange={(e) => setSys(e.target.value)} aria-invalid={Boolean(erreur)} aria-describedby={erreur ? 'err-mesure' : undefined} /><span>{type === 'pouls' ? 'bpm' : 'kg'}</span></div></div>
      )}
      <div className="champ"><label htmlFor="ctx">Contexte <span className="t-meta">(facultatif)</span></label>
        <input id="ctx" className="input" placeholder="Au réveil, après un effort…" /></div>
      {erreur && <p className="erreur-champ" id="err-mesure" role="alert"><Icon name="alerte" className="ic-sm" />{erreur}</p>}
      {extreme && (
        <div className="alerte alerte-verifier" role="status"><Icon name="info" />
          <p>Cette valeur est élevée. Reprenez-la dans 5 minutes, au calme. Si elle se confirme, parlez-en rapidement à un médecin. Douleur dans la poitrine, malaise ou essoufflement : appelez le 190.</p></div>
      )}
    </Modale>
  )
}

export default function Suivi() {
  const { etat } = useDemo()
  const [periode, setPeriode] = useState('30')
  const [ajout, setAjout] = useState(false)
  const n = PERIODES[periode]
  const fc = FC.slice(-n)
  const avant = FC.slice(-2 * n, -n)
  const comparaison = avant.length === n ? `Par rapport à la période précédente : ${moyenne(avant.map((d) => d.v))} → ${moyenne(fc.map((d) => d.v))} bpm. Une variation de quelques battements est habituelle.` : null

  return (
    <>
      <EnTetePage titre="Mon suivi" sousTitre="Vos mesures au fil du temps. Des repères pour en parler avec votre médecin, pas des conclusions."
        action={<Bouton variante="primary" icone="plus" onClick={() => setAjout(true)}>Ajouter une mesure</Bouton>} badge={<BadgeDemo />} />

      <div className="suivi-outils">
        <Segmente label="Période affichée" valeur={periode} onChange={setPeriode} options={[['7', '7 jours'], ['30', '30 jours'], ['90', '3 mois']]} />
      </div>

      {etat === 'chargement' && (
        <div className="graphes" aria-busy="true" aria-label="Chargement du suivi">
          {[0, 1, 2].map((i) => <div key={i} className="graphe surface"><Squelette w="40%" /><Squelette h={40} w="30%" style={{ marginTop: 16 }} /><Squelette h={160} style={{ marginTop: 24 }} /></div>)}
        </div>
      )}
      {etat === 'erreur' && (
        <div className="alerte alerte-erreur" role="alert"><Icon name="alerte" /><div><strong>Votre suivi n’a pas pu se charger.</strong><p>Vos mesures sont en sécurité. Réessayez dans un instant.</p><Bouton variante="quiet" icone="refresh">Réessayer</Bouton></div></div>
      )}
      {etat === 'vide' && (
        <div className="surface surface-pad"><Vide icone="suivi" titre="Votre suivi commence avec une première mesure"
          texte="Tension, pouls au repos ou poids : notez-les quand vous le souhaitez. Les courbes apparaîtront ici."
          action={<Bouton variante="secondary" icone="plus" onClick={() => setAjout(true)}>Ajouter une mesure</Bouton>} /></div>
      )}
      {etat === 'normal' && (
        <div className="graphes">
          <Carte id="g-fc" titre="Pouls au repos" valeur={moyenne(fc.map((d) => d.v))} unite="bpm" contexte={`Moyenne sur ${periode === '90' ? '3 mois' : `${periode} jours`}`}
            legende="Zone teintée : repère de 60 à 100 bpm au repos chez l’adulte. En pêche : aujourd’hui."
            comparaison={comparaison}>
            <GraphBarres donnees={fc} min={40} max={110} reference={[60, 100]} unite="bpm" label={`Pouls au repos, ${fc.length} derniers jours, entre ${Math.min(...fc.map((d) => d.v))} et ${Math.max(...fc.map((d) => d.v))} bpm`} />
          </Carte>
          <Carte id="g-tension" titre="Tension artérielle" valeur="124/79" unite="mmHg" contexte="Dernier relevé, hier à 8 h 10"
            legende="Chaque trait va du plus petit au plus grand chiffre. Repères : 90 et 140 mmHg.">
            <GraphPlages donnees={TENSION} min={60} max={160} seuils={[90, 140]} label="Tension artérielle, 14 derniers relevés, entre 122/78 et 131/84 mmHg" />
          </Carte>
          <Carte id="g-poids" titre="Poids" valeur="63,9" unite="kg" contexte="Lundi, au réveil" legende="Un relevé par semaine, sur 12 semaines.">
            <GraphLigne donnees={POIDS} min={63.5} max={65.2} format={(v) => v.toFixed(1).replace('.', ',')} label="Poids sur 12 semaines, de 64,8 à 63,9 kg" />
          </Carte>
        </div>
      )}

      <section className="historique-ecg" aria-labelledby="t-hist">
        <div className="bloc-tete"><h2 className="t-h2" id="t-hist">Mes ECG</h2><a className="lien" href="#/ecg">Comparer deux ECG</a></div>
        {etat === 'vide' ? (
          <Vide icone="ecg" titre="Aucun ECG pour l’instant" texte="Quand vous importerez un ECG numérique, son résultat expliqué apparaîtra ici." />
        ) : (
          <ol className="liste-ecg surface">
            {ECGS.map((e) => (
              <li key={e.id}>
                <a href="#/ecg">
                  <span className="liste-ecg-date"><strong className="num">{e.date}</strong><small className="t-meta num">{e.heure} · {e.fc} bpm</small></span>
                  <Badge ton={e.statut === 'verifier' ? 'verifier' : 'neutre'}>{e.resume}</Badge>
                  <Icon name="right" className="ic-sm chev" />
                </a>
              </li>
            ))}
          </ol>
        )}
      </section>
      {ajout && <AjoutMesure onFermer={() => setAjout(false)} />}
    </>
  )
}
