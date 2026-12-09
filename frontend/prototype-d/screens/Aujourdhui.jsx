// Écran 2 : Aujourd'hui.
import { useState } from 'react'
import { FC, PATIENT, POIDS, TENSION } from '../data.js'
import { useDemo } from '../prefs.jsx'
import { BadgeDemo, Bouton, EnTetePage, Icon, Squelette, Tendance, useToast, Vide } from '../ui.jsx'

function Mesure({ icone, libelle, valeur, unite, detail, tendance }) {
  return (
    <div className="mesure">
      <p className="mesure-libelle"><Icon name={icone} className="ic-sm" />{libelle}</p>
      <p className="t-measure num">{valeur}<span className="t-unit">{unite}</span></p>
      <Tendance valeurs={tendance} label={`Tendance ${libelle}`} />
      <p className="t-meta secondaire">{detail}</p>
    </div>
  )
}

export default function Aujourdhui() {
  const { etat } = useDemo()
  const toast = useToast()
  const [pris, setPris] = useState(false)

  return (
    <>
      <EnTetePage surtitre="Mercredi 9 décembre" titre={`Bonjour ${PATIENT.prenom}`}
        sousTitre="Voici l’essentiel de votre journée. Rien d’urgent ne vous attend."
        action={<a className="btn btn-primary" href="#/ecg"><Icon name="upload" />Importer mon ECG</a>}
        badge={<BadgeDemo />} />

      <div className="grille-jour">
        <section className="prochaine surface" aria-labelledby="t-prochaine">
          <span className="prochaine-icone" aria-hidden="true"><Icon name="ecg" /></span>
          <div>
            <h2 className="t-h3" id="t-prochaine">Votre prochaine étape : un ECG</h2>
            <p className="t-small">CorIA vous l’a conseillé hier, pour vos palpitations du soir. Faites-le dans un centre ou chez votre médecin, puis importez le fichier numérique ici.</p>
            <div className="liens-ligne">
              <a className="lien" href="#/coria">Comment obtenir mon fichier ?</a>
              <a className="lien lien-discret" href="#/coria">Je ne peux pas le faire</a>
            </div>
          </div>
        </section>

        <section className="bloc-mesures" aria-labelledby="t-mesures">
          <div className="bloc-tete">
            <h2 className="t-h2" id="t-mesures">Mes mesures</h2>
            <a className="lien" href="#/suivi">Voir mon suivi <Icon name="right" className="ic-sm" /></a>
          </div>
          {etat === 'chargement' && (
            <div className="mesures surface" aria-busy="true" aria-label="Chargement des mesures">
              {[0, 1, 2].map((i) => <div className="mesure" key={i}><Squelette w="50%" /><Squelette h={40} w="70%" /><Squelette h={28} /></div>)}
            </div>
          )}
          {etat === 'vide' && (
            <div className="surface surface-pad">
              <Vide icone="drop" titre="Aucune mesure pour l’instant" texte="Notez votre tension ou votre pouls : vous verrez leur évolution ici, semaine après semaine."
                action={<a className="btn btn-secondary" href="#/suivi"><Icon name="plus" />Ajouter une mesure</a>} />
            </div>
          )}
          {etat === 'erreur' && (
            <div className="alerte alerte-erreur" role="alert">
              <Icon name="alerte" />
              <div><strong>Vos mesures n’ont pas pu s’afficher.</strong><p>Vérifiez votre connexion. Vos données ne sont pas perdues.</p>
                <Bouton variante="quiet" icone="refresh">Réessayer</Bouton></div>
            </div>
          )}
          {etat === 'normal' && (
            <div className="mesures surface">
              <Mesure icone="heart" libelle="Pouls au repos" valeur="68" unite="bpm" detail="Moyenne sur 30 jours, stable" tendance={FC.map((d) => d.v)} />
              <Mesure icone="drop" libelle="Tension" valeur="124/79" unite="mmHg" detail="Hier, 8 h 10" tendance={TENSION.map((d) => d.sys)} />
              <Mesure icone="scale" libelle="Poids" valeur="63,9" unite="kg" detail="Lundi, au réveil" tendance={POIDS.map((d) => d.v)} />
            </div>
          )}
        </section>

        <aside className="colonne-jour" aria-label="Pour aujourd’hui">
          <section className="surface surface-pad rappel" aria-labelledby="t-rappel">
            <h2 className="t-h3" id="t-rappel">Traitement du soir</h2>
            <div className="rappel-ligne">
              <span className="rappel-icone" aria-hidden="true"><Icon name="pill" /></span>
              <div><p className="t-body"><strong>Bisoprolol</strong></p><p className="t-meta num">20 h 00 · selon votre ordonnance</p></div>
            </div>
            <Bouton variante="secondary" className="btn-block" etat={pris ? 'succes' : undefined} aria-pressed={pris}
              onClick={() => { setPris((p) => !p); if (!pris) toast('Prise notée pour 20 h 00') }}>
              {pris ? 'Pris, merci' : 'Je l’ai pris'}
            </Bouton>
          </section>

          <nav className="raccourcis surface" aria-label="Raccourcis">
            <a href="#/suivi"><span className="raccourci-icone" aria-hidden="true"><Icon name="wind" /></span><span><strong>Respirer</strong><small className="secondaire">3 minutes de cohérence cardiaque</small></span><Icon name="right" className="ic-sm chev" /></a>
            <a href="#/suivi"><span className="raccourci-icone" aria-hidden="true"><Icon name="pen" /></span><span><strong>Noter un symptôme</strong><small className="secondaire">En quelques touches</small></span><Icon name="right" className="ic-sm chev" /></a>
            <a href="#/"><span className="raccourci-icone" aria-hidden="true"><Icon name="book" /></span><span><strong>Comprendre mon cœur</strong><small className="secondaire">Explorer le cœur en 3D</small></span><Icon name="right" className="ic-sm chev" /></a>
          </nav>
        </aside>

        <section className="activites" aria-labelledby="t-activites">
          <h2 className="t-h2" id="t-activites">Dernières activités</h2>
          {etat === 'vide' ? (
            <Vide icone="calendar" titre="Votre histoire commence ici" texte="Vos conversations, ECG et notes apparaîtront dans l’ordre, au fil des jours." />
          ) : (
            <ol className="fil">
              <li><time className="t-meta num">Hier · 21 h 30</time><p><strong>Palpitations légères</strong> notées, intensité 3 sur 10, après un café.</p></li>
              <li><time className="t-meta num">Hier · 21 h 05</time><p><strong>Consultation avec CorIA</strong> : un ECG vous a été conseillé.</p></li>
              <li><time className="t-meta num">2 décembre · 18 h 40</time><p><strong>ECG analysé</strong> : aucune anomalie repérée par le modèle.</p></li>
            </ol>
          )}
        </section>
      </div>
    </>
  )
}
