// Écran 4 : résultat d'un ECG (données fictives), en divulgation progressive.
import { ECGS } from '../data.js'
import { useDemo } from '../prefs.jsx'
import { Badge, BadgeDemo, Bouton, Depliant, Icon, PapierEcg, Squelette } from '../ui.jsx'

const MESURES = [
  ['Fréquence cardiaque', '72', 'bpm', '60 à 100', true],
  ['Intervalle PR', '212', 'ms', '120 à 200', false],
  ['Durée du QRS', '96', 'ms', 'moins de 120', true],
  ['QTc', '428', 'ms', 'moins de 460', true],
]
const PROBAS = [['Trouble de la conduction', 0.64, 0.42], ['Normal', 0.21, 0.5], ['Anomalie ST/T', 0.08, 0.38], ['Signes d’infarctus', 0.04, 0.4], ['Hypertrophie', 0.03, 0.35]]

export default function Resultat() {
  const { etat } = useDemo()
  if (etat === 'chargement') return <Analyse />

  return (
    <div className="resultat">
      <nav aria-label="Fil d’Ariane" className="ariane t-small"><a href="#/suivi">Mes ECG</a><Icon name="right" className="ic-sm" /><span aria-current="page">9 décembre 2026</span></nav>

      <div className="resultat-grille">
        <div className="resultat-principal">
          <header className="resultat-tete">
            <Badge ton="verifier" icone="info">À vérifier avec un médecin</Badge>
            <h1 className="t-h1" tabIndex={-1}>Un détail de votre tracé mériterait l’avis d’un médecin.</h1>
            <p className="t-lead">Votre rythme est régulier, autour de 72 battements par minute. Le modèle aurait repéré un signe qui pourrait évoquer un léger ralentissement de la conduction électrique du cœur. Ce n’est pas un diagnostic, et rien n’est urgent si vous vous sentez bien.</p>
            <BadgeDemo />
          </header>

          <section className="prochaine-etape" aria-labelledby="t-etape">
            <h2 className="t-h3" id="t-etape">Ce que je fais maintenant</h2>
            <ol className="etapes-liste">
              <li><span className="num">1</span>Montrez ce résultat à votre médecin dans les prochains jours.</li>
              <li><span className="num">2</span>Apportez la fiche préparée par CorIA : elle contient tout ce dont il a besoin.</li>
              <li className="etape-190"><span className="num">3</span>Douleur dans la poitrine, malaise ou essoufflement : appelez le 190.</li>
            </ol>
            <div className="actions-ligne">
              <a className="btn btn-primary" href="#/moi"><Icon name="file" />Préparer ma consultation</a>
              <a className="btn btn-secondary" href="#/coria"><Icon name="chat" />Expliquer avec CorIA</a>
            </div>
          </section>

          <section aria-labelledby="t-detail" className="detail">
            <h2 className="t-h2" id="t-detail">En détail</h2>
            {etat === 'erreur' ? (
              <div className="alerte alerte-erreur" role="alert"><Icon name="alerte" />
                <div><strong>Le tracé n’a pas pu s’afficher.</strong><p>Le résultat ci-dessus reste valable. Réessayez dans un instant.</p><Bouton variante="quiet" icone="refresh">Réessayer</Bouton></div></div>
            ) : (
              <figure className="trace surface">
                <figcaption className="trace-tete"><span className="t-h3">Tracé · dérivation II</span><span className="t-meta">10 secondes · 25 mm/s · 10 mm/mV</span></figcaption>
                <div className="trace-papier" tabIndex={0} role="group" aria-label="Tracé défilant, utilisez les flèches pour le parcourir"><PapierEcg secondes={10} battementsParSec={1.2} label="Tracé ECG de démonstration, dérivation II, rythme régulier à 72 battements par minute" /></div>
                <p className="t-meta trace-legende">1 petit carreau = 0,04 s · 1 grand carreau = 0,2 s<span className="glisser"> · Faites glisser pour voir la suite</span></p>
              </figure>
            )}

            <dl className="mesures-table">
              {MESURES.map(([nom, v, u, ref, dansRepere]) => (
                <div key={nom} className="mesure-ligne">
                  <dt>{nom}</dt>
                  <dd className="num"><strong>{v}</strong> <span className="t-unit">{u}</span></dd>
                  <dd className="t-meta">Repère : {ref}{!dansRepere && <span className="hors-repere"> · au-dessus du repère</span>}</dd>
                </div>
              ))}
            </dl>
            <p className="t-meta">Mesures approximatives (± 20 ms), calculées automatiquement. Seul un médecin peut les interpréter.</p>

            <div className="depliants">
              <Depliant titre="Ce que le modèle a regardé" resume="Les zones du tracé qui ont compté">
                <p className="t-body">Le modèle s’est surtout appuyé sur l’intervalle entre l’onde P et le QRS, dans les dérivations II et V1. Ces zones indiquent où il a « regardé » ; ce n’est pas une localisation médicale.</p>
              </Depliant>
              <Depliant titre="Probabilités du modèle" resume="Cinq grandes catégories, avec leurs seuils">
                <ul className="probas">
                  {PROBAS.map(([nom, p, seuil]) => (
                    <li key={nom}>
                      <span>{nom}</span>
                      <span className="proba-barre" aria-hidden="true"><span style={{ width: `${p * 100}%` }} /><i style={{ left: `${seuil * 100}%` }} /></span>
                      <span className="num">{Math.round(p * 100)} %</span>
                    </li>
                  ))}
                </ul>
                <p className="t-meta">Le trait vertical marque le seuil de décision de chaque catégorie. Un résultat « normal » ne permet pas d’exclure un problème.</p>
              </Depliant>
              <Depliant titre="Qualité du signal" resume="Bonne : le tracé est exploitable">
                <p className="t-body">Peu de bruit, aucune dérivation plate, ligne de base stable. Le résultat peut être lu avec confiance raisonnable.</p>
              </Depliant>
              <Depliant titre="Pour mon médecin" resume="Fiche PDF technique et complète">
                <p className="t-body">Classes, seuils calibrés, mesures, dérivations influentes et limites du modèle, sur une page.</p>
                <Bouton variante="secondary" icone="file">Télécharger la fiche</Bouton>
              </Depliant>
            </div>
          </section>
        </div>

        <aside className="resultat-aside" aria-label="À propos de cet ECG">
          <dl className="fiche surface surface-pad">
            <div><dt>Date</dt><dd className="num">9 décembre 2026, 10 h 12</dd></div>
            <div><dt>Durée</dt><dd className="num">10 secondes, 12 dérivations</dd></div>
            <div><dt>Fichier</dt><dd>CSV · 500 Hz</dd></div>
            <div><dt>Qualité</dt><dd><Badge ton="ok">Bonne</Badge></dd></div>
          </dl>
          <section className="surface surface-pad autres">
            <h2 className="t-h3">Mes autres ECG</h2>
            <ul>
              {ECGS.slice(1).map((e) => (
                <li key={e.id}><a href="#/ecg"><span><strong className="num">{e.date}</strong><small>{e.resume}</small></span><Icon name="right" className="ic-sm" /></a></li>
              ))}
            </ul>
            <a className="lien" href="#/suivi">Comparer deux ECG</a>
          </section>
        </aside>
      </div>
    </div>
  )
}

/** Analyse en cours : les étapes du pipeline progressent, au lieu d'un simple spinner. */
function Analyse() {
  const etapes = ['Lecture du fichier', 'Vérification de la qualité', 'Analyse par le modèle', 'Calcul des mesures', 'Rédaction de l’explication']
  return (
    <div className="analyse" role="status" aria-live="polite">
      <h1 className="t-h1" tabIndex={-1}>Nous analysons votre ECG</h1>
      <p className="t-lead">Cela prend une quinzaine de secondes. Vous pouvez rester sur cette page.</p>
      <ol className="analyse-etapes">
        {etapes.map((e, i) => (
          <li key={e} data-etat={i < 2 ? 'fait' : i === 2 ? 'encours' : 'attente'}>
            <span className="analyse-marque" aria-hidden="true">{i < 2 ? <Icon name="check" className="ic-sm" /> : null}</span>
            <span>{e}</span><span className="sr-only">{i < 2 ? ' : terminé' : i === 2 ? ' : en cours' : ' : en attente'}</span>
          </li>
        ))}
      </ol>
      <div className="surface surface-pad"><Squelette h={24} w="40%" /><Squelette h={140} style={{ marginTop: 16 }} /></div>
    </div>
  )
}
