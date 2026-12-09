// « Moi » : profil, affichage, données (écran d'appoint de la maquette).
import { ReglagesAffichage } from '../App.jsx'
import { EnTetePage, Icon } from '../ui.jsx'

export default function Moi() {
  return (
    <>
      <EnTetePage titre="Moi" sousTitre="Votre profil, votre confort de lecture et la maîtrise de vos données." />
      <div className="moi-grille">
        <section className="surface surface-pad" aria-labelledby="t-aff">
          <h2 className="t-h3" id="t-aff">Affichage</h2>
          <ReglagesAffichage />
        </section>
        <nav className="raccourcis surface" aria-label="Mon dossier">
          <a href="#/moi"><span className="raccourci-icone" aria-hidden="true"><Icon name="phone" /></span><span><strong>Ma fiche urgence</strong><small>Allergies, traitements, contact</small></span><Icon name="right" className="ic-sm chev" /></a>
          <a href="#/moi"><span className="raccourci-icone" aria-hidden="true"><Icon name="file" /></span><span><strong>Préparer ma consultation</strong><small>Questions, symptômes, derniers résultats</small></span><Icon name="right" className="ic-sm chev" /></a>
          <a href="#/moi"><span className="raccourci-icone" aria-hidden="true"><Icon name="shield" /></span><span><strong>Mes données et consentements</strong><small>Télécharger, supprimer, autoriser</small></span><Icon name="right" className="ic-sm chev" /></a>
        </nav>
      </div>
    </>
  )
}
