import { Link } from 'react-router-dom'
import HeroHeart from '../components/HeroHeart.jsx'
import Icon from '../components/Icon.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { AVATARS } from '../lib/avatars.js'
import { BoutonLectureFacile } from '../components/Layout.jsx'

const FAQ = [
  ['CorIA pose-t-elle un diagnostic ?',
    "Non. CorIA n'est pas un dispositif médical. L'assistante vous écoute, vous explique et vous oriente ; le modèle d'analyse ECG donne une indication qui doit toujours être interprétée par un médecin."],
  ['Quels fichiers ECG puis-je importer ?',
    "Uniquement des ECG numériques 12 dérivations : CSV, WFDB (les deux fichiers .hea et .dat) ou NPY. Demandez le fichier numérique au centre où vous avez fait l'examen. Les photos, scans et autres documents ne sont pas acceptés dans cette version."],
  ['Que se passe-t-il si mon ECG est de mauvaise qualité ?',
    "CorIA contrôle d'abord la qualité du signal. S'il est inexploitable, aucun résultat n'est affiché : CorIA vous explique pourquoi et comment refaire l'examen."],
  ['Un résultat « normal » veut-il dire que tout va bien ?',
    "Non. Le modèle ne connaît que 5 catégories. Un résultat normal ne permet pas d'exclure un problème. Parlez-en à votre médecin, surtout si vous avez des symptômes."],
  ['Qui peut voir mes données ?',
    "Vous seul. Chaque compte n'accède qu'à ses propres données. Vous pouvez exporter toutes vos données ou supprimer votre compte à tout moment depuis votre profil."],
  ['Que faire en cas de douleur dans la poitrine ?',
    "Appelez immédiatement le 190 (SAMU). N'attendez pas une analyse d'ECG ni une réponse de CorIA."],
]

const OUTILS = [
  ['chat', 'bleu', 'Assistante d’orientation', 'Une question à la fois, puis une orientation : rien d’inquiétant, un ECG à faire, ou le 190.'],
  ['pulse', 'cyan', 'Analyse ECG expliquée', 'Mesures, zones du tracé qui ont influencé le modèle et explication de chaque onde.'],
  ['trend', 'indigo', 'Suivi dans le temps', 'Conversations, ECG et symptômes sur une seule ligne du temps. Comparez deux ECG.'],
  ['file', 'ciel', 'Rapports PDF', 'Un compte rendu simple et un document à remettre à votre médecin.'],
]

const ETAPES = [
  ['Parlez à CorIA', 'Signe d’urgence ? Elle vous demande d’appeler le 190.'],
  ['Un ECG si utile', 'La demande reste dans votre espace jusqu’à l’import.'],
  ['Contrôle qualité', 'Un signal inexploitable n’est jamais interprété.'],
  ['Analyse', '5 grandes catégories, seuils fixes affichés.'],
  ['Mesures et zones', 'FC, PR, QRS, QTc, axe et zones influentes.'],
  ['Résumé et PDF', 'En langage simple, pour vous et votre médecin.'],
]

export default function Landing() {
  const { user } = useAuth()
  const cible = user ? '/espace' : '/inscription'
  return (
    <>
      <div className="hero-fond">
        <section className="hero" id="haut">
          <div className="container hero-grid">
            <div className="hero-texte">
              <span className="hero-pill">Cardiologie · intelligence artificielle expliquée</span>
              <h1>Votre cœur, expliqué simplement.</h1>
              <p className="hero-lead">
                CorIA mène avec vous une consultation d’orientation, analyse votre ECG numérique et vous montre
                ce que le modèle a regardé, en langage clair. Tout reste réuni dans votre dossier.
              </p>
              <div className="row hero-actions">
                <Link className="btn btn-lg" to={cible}>{user ? 'Ouvrir mon espace' : 'Commencer gratuitement'} <Icon name="arrow" /></Link>
                <a className="btn-urgence-lg" href="tel:190"><Icon name="phone" size={18} /> Urgence : 190</a>
              </div>
              <div className="row hero-confort"><BoutonLectureFacile /></div>
              <p className="hero-note">CorIA n’est pas un dispositif médical et ne pose aucun diagnostic.</p>
            </div>
            <HeroHeart />
          </div>
        </section>
      </div>

      <section className="section-l" id="fonctionnalites" aria-labelledby="titre-fonctionnalites">
        <div className="container">
          <h2 id="titre-fonctionnalites" className="titre-l">Quatre outils réunis pour mieux comprendre votre cœur</h2>
          <div className="outils">
            {OUTILS.map(([icone, teinte, titre, texte]) => (
              <article key={titre} className="outil">
                <span className={`outil-ico ${teinte}`}><Icon name={icone} size={24} /></span>
                <h3>{titre}</h3>
                <p>{texte}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="etapes-band" id="comment" aria-labelledby="titre-comment">
        <div className="container">
          <h2 id="titre-comment" className="titre-l">De votre ressenti au compte rendu, en 6 étapes</h2>
          <p className="etapes-intro">CorIA prépare la rencontre avec votre médecin : c’est lui qui interprète l’ECG et décide de la suite.</p>
          <ol className="etapes">
            {ETAPES.map(([titre, texte], i) => (
              <li key={titre}><span className="num" aria-hidden="true">{i + 1}</span><h3>{titre}</h3><p>{texte}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section-l" id="assistante" aria-labelledby="titre-assistante">
        <div className="container visages-l">
          <div>
            <h2 id="titre-assistante" className="titre-l">Six visages pour une même IA à votre écoute</h2>
            <p className="lead-l">Choisissez le visage qui vous met le plus à l’aise. Quel que soit le visage, c’est la même intelligence artificielle qui vous répond, jamais un médecin.</p>
          </div>
          <div className="visages-grille">
            {AVATARS.map((a) => (
              <img key={a.id} src={a.mini} alt={`Visage ${a.id} de l’assistante CorIA : ${a.description}`} width="192" height="192" loading="lazy" decoding="async" />
            ))}
          </div>
        </div>
      </section>

      <section className="section-l confiance" id="securite" aria-label="Limites de l’IA et confidentialité">
        <div className="container confiance-grille">
          <div className="carte-l">
            <h2>Ce que l’IA sait faire, et ses limites</h2>
            <ul>
              <li>5 grandes catégories reconnues, rien d’autre.</li>
              <li>Des seuils fixes, affichés avec le résultat.</li>
              <li>Mesures approximatives : ± 20 ms.</li>
              <li>Un résultat normal ne permet pas d’exclure un problème.</li>
            </ul>
          </div>
          <div className="carte-l" id="confidentialite">
            <h2>Vos données vous appartiennent</h2>
            <ul>
              <li>Traitées avec votre accord, loi n° 2004-63 et principes du RGPD.</li>
              <li>Chaque patient ne voit que ses propres données.</li>
              <li>Envoi à l’IA Groq seulement avec votre accord, sans nom ni signal.</li>
              <li>Export et suppression du compte à tout moment.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="section-l faq-l" id="faq" aria-labelledby="titre-faq">
        <div className="container-etroit">
          <h2 id="titre-faq" className="titre-l">Questions fréquentes</h2>
          {FAQ.map(([q, r], i) => (
            <details key={q} open={i === 0}><summary>{q}</summary><p>{r}</p></details>
          ))}
        </div>
      </section>

      <section className="section-l cta-l-wrap">
        <div className="container">
          <div className="cta-l">
            <img src="/images/accueil/patiente.webp" alt="Patiente souriante" width="180" height="180" loading="lazy" />
            <div className="cta-l-txt">
              <h2>Prêt à mieux comprendre votre cœur ?</h2>
              <p>Créez votre espace en une minute. Vous pouvez supprimer vos données à tout moment.</p>
            </div>
            <Link className="cta-l-btn" to={cible}>{user ? 'Ouvrir mon espace' : 'Créer mon espace'}</Link>
          </div>
        </div>
      </section>
    </>
  )
}
