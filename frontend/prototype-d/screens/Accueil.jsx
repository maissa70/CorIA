// Écran 1 : accueil public.
import HeartExplorer from '../HeartExplorer.jsx'
import { PIPELINE } from '../data.js'
import { Icon, Logo, TraitDeVie } from '../ui.jsx'

const vignette = Object.values(import.meta.glob('../assets/coeur-clair.webp', { eager: true, query: '?url', import: 'default' }))[0]

export default function Accueil() {
  return (
    <div className="public">
      <a className="evitement" href="#contenu-public" onClick={(e) => { e.preventDefault(); document.getElementById('titre-hero')?.focus() }}>Aller au contenu</a>
      <header className="public-haut">
        <a href="#/" aria-label="CorIA, accueil"><Logo /></a>
        <nav aria-label="Pages publiques" className="public-nav">
          <a href="#fonctionnement">Comment ça marche</a>
          <a href="#donnees">Vos données</a>
        </nav>
        <div className="public-actions">
          <a className="urgence" href="tel:190"><Icon name="phone" className="ic-sm" /><span>Urgence 190</span></a>
          <a className="btn btn-secondary public-connexion" href="#/aujourdhui">Se connecter</a>
        </div>
      </header>

      <main id="contenu-public">
        <section className="hero">
          <div className="hero-texte">
            {vignette && <img className="hero-vignette" src={vignette} alt="" width="160" height="160" />}
            <p className="t-eyebrow">Assistant cardiologique · IA explicable</p>
            <h1 className="t-display" id="titre-hero" tabIndex={-1}>Comprendre son cœur, avec calme et clarté.</h1>
            <p className="t-lead">CorIA vous écoute comme une cardiologue, lit votre ECG numérique et vous explique avec des mots simples ce qui mérite l’avis d’un médecin.</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#/aujourdhui">Commencer gratuitement <Icon name="right" /></a>
              <a className="lien" href="#/aujourdhui">J’ai déjà un compte</a>
            </div>
            <ul className="garanties">
              <li><Icon name="shield" /><span>Ne pose jamais de diagnostic</span></li>
              <li><Icon name="eye" /><span>Chaque résultat est expliqué</span></li>
              <li><Icon name="phone" /><span>Le 190 reste à un geste</span></li>
            </ul>
          </div>
          <div className="hero-coeur">
            <HeartExplorer variante="hero" titreListe="Explorer le cœur" />
          </div>
        </section>

        <section className="pipeline" id="fonctionnement" aria-labelledby="titre-pipeline">
          <div className="section-tete">
            <p className="t-eyebrow">Comment fonctionne l’analyse</p>
            <h2 className="t-h1" id="titre-pipeline">De votre ECG à une explication claire, en six étapes.</h2>
          </div>
          <ol className="etapes">
            {PIPELINE.map(([titre, texte], i) => (
              <li key={titre} className="etape">
                <span className="etape-num num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <TraitDeVie className="etape-trait" />
                <h3 className="t-h3">{titre}</h3>
                <p className="t-small">{texte}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="engagement" id="donnees" aria-labelledby="titre-donnees">
          <div>
            <p className="t-eyebrow">Vos données</p>
            <h2 className="t-h1" id="titre-donnees">Votre dossier vous appartient.</h2>
          </div>
          <div className="engagement-texte">
            <p className="t-lead">Personne d’autre que vous n’y a accès. Vous pouvez tout télécharger ou tout supprimer, à tout moment, conformément à la loi tunisienne n° 2004-63 et aux principes du RGPD.</p>
            <a className="lien" href="#/moi">Comprendre comment vos données sont protégées <Icon name="right" className="ic-sm" /></a>
          </div>
        </section>
      </main>

      <footer className="public-pied">
        <Logo />
        <p className="t-meta">CorIA n’est pas un dispositif médical et ne pose aucun diagnostic. En cas d’urgence, appelez le 190.</p>
      </footer>
    </div>
  )
}
