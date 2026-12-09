import { Link } from 'react-router-dom'
import HeroHeart from '../components/HeroHeart.jsx'
import Icon from '../components/Icon.jsx'
import CoriaAvatar from '../components/CoriaAvatar.jsx'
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

export default function Landing() {
  const { user } = useAuth()
  const cible = user ? '/espace' : '/inscription'
  return (
    <>
      <section className="hero" id="haut">
        <div className="container hero-grid">
          <div className="stack">
            <span className="eyebrow">Cardiologie · Intelligence artificielle expliquée</span>
            <h1>Votre cœur, <span className="grad">expliqué simplement.</span></h1>
            <p className="hero-lead">
              CorIA mène avec vous une consultation d'orientation, analyse votre ECG numérique et vous montre
              ce que le modèle a regardé, en langage clair. Tout reste réuni dans votre dossier.
            </p>
            <div className="row">
              <Link className="btn btn-lg" to={cible}>{user ? 'Ouvrir mon espace' : 'Commencer gratuitement'} <Icon name="arrow" /></Link>
              {!user && <Link className="btn btn-secondary btn-lg" to="/connexion">J'ai déjà un compte</Link>}
            </div>
            <div className="row hero-confort">
              <BoutonLectureFacile />
              <a className="hero-urgence" href="tel:190"><Icon name="phone" size={16} /> Urgence : appelez le 190</a>
            </div>
            <p className="small muted"><Icon name="shield" size={16} style={{ display: 'inline', verticalAlign: '-3px' }} /> CorIA n'est pas un dispositif médical et ne pose aucun diagnostic.</p>
          </div>
          <HeroHeart />
        </div>
      </section>

      <section className="section section-alt" id="fonctionnalites" aria-labelledby="titre-fonctionnalites">
        <div className="container stack">
          <div className="grid-2 intro-visuel">
            <div className="stack">
              <span className="eyebrow">Ce que fait CorIA</span>
              <h2 id="titre-fonctionnalites">Quatre outils réunis pour mieux comprendre votre cœur</h2>
              <p className="muted">Une assistante d'orientation, une analyse d'ECG expliquée, un suivi dans le temps et des documents à remettre à votre médecin. Tout reste dans votre espace personnel.</p>
            </div>
            <img className="illu" src="/images/accueil/fonctions.webp" alt="" width="506" height="443" loading="lazy" />
          </div>
          <div className="features">
            <article className="card feature">
              <div className="feature-media feature-avatar"><CoriaAvatar portrait alt="" /></div>
              <span className="pillar-icon"><Icon name="chat" size={24} /></span>
              <h3>Assistant d'orientation</h3>
              <p>Une assistante virtuelle vous pose les bonnes questions, une à la fois, et vous oriente : rien d'inquiétant, un ECG à faire, ou le 190 en cas d'urgence.</p>
            </article>
            <article className="card feature">
              <div className="feature-media"><img src="/images/accueil/ecg-ecran.webp" alt="" width="580" height="488" loading="lazy" /></div>
              <span className="pillar-icon cyan"><Icon name="pulse" size={24} /></span>
              <h3>Analyse ECG expliquée</h3>
              <p>Importez votre ECG numérique (CSV, WFDB ou NPY). Un modèle l'analyse, mesure la fréquence et les intervalles, et montre les zones du tracé qui l'ont influencé.</p>
            </article>
            <article className="card feature">
              <div className="feature-media"><img src="/images/accueil/evolution.webp" alt="" width="643" height="443" loading="lazy" /></div>
              <span className="pillar-icon navy"><Icon name="trend" size={24} /></span>
              <h3>Suivi et historique</h3>
              <p>Conversations, ECG, résultats et journal de symptômes dans une seule chronologie. Comparez deux ECG dans le temps.</p>
            </article>
            <article className="card feature">
              <div className="feature-media"><img src="/images/accueil/rapport.webp" alt="" width="505" height="443" loading="lazy" /></div>
              <span className="pillar-icon"><Icon name="file" size={24} /></span>
              <h3>Rapports PDF</h3>
              <p>Un compte rendu en langage simple et un document à remettre à votre médecin pour préparer la consultation.</p>
            </article>
          </div>
          <p className="small muted">Illustrations : les valeurs visibles dans les images sont fictives.</p>
        </div>
      </section>

      <section className="section" id="comment" aria-labelledby="titre-comment">
        <div className="container stack">
          <div className="grid-2 intro-visuel">
            <div className="stack">
              <span className="eyebrow">Comment ça marche</span>
              <h2 id="titre-comment">De votre ressenti au compte rendu, en 6 étapes</h2>
              <p className="muted">CorIA prépare la rencontre avec votre médecin : c'est lui qui interprète l'ECG et décide de la suite.</p>
            </div>
            <img className="illu" src="/images/accueil/medecin-ecran.webp" alt="Illustration : un médecin lit un tracé ECG sur un écran." width="285" height="250" loading="lazy" />
          </div>
          <ol className="pipeline-band">
            <li><h3>Parlez à CorIA</h3><p className="small">Décrivez ce que vous ressentez. Un signe d'urgence ? CorIA vous demande immédiatement d'appeler le 190.</p></li>
            <li><h3>Un ECG si utile</h3><p className="small">La demande reste dans votre espace jusqu'à l'import, même des jours plus tard.</p></li>
            <li><h3>Contrôle qualité</h3><p className="small">Bruit, dérive, électrodes : un signal inexploitable n'est jamais interprété.</p></li>
            <li><h3>Analyse par le modèle</h3><p className="small">12 dérivations à 100 Hz, 5 grandes catégories, seuils fixes.</p></li>
            <li><h3>Mesures et zones</h3><p className="small">FC, PR, QRS, QTc, axe, et les zones du tracé qui ont influencé le modèle.</p></li>
            <li><h3>Résumé et PDF</h3><p className="small">Un résumé en langage simple et un document pour votre médecin.</p></li>
          </ol>
        </div>
      </section>

      <section className="section section-alt" id="assistante" aria-labelledby="titre-assistante">
        <div className="container stack">
          <span className="eyebrow">Votre assistante virtuelle</span>
          <h2 id="titre-assistante">Six visages pour une même IA à votre écoute</h2>
          <p className="muted" style={{ maxWidth: 760 }}>Choisissez dans votre espace le visage de CorIA qui vous met le plus à l’aise. Ce sont des avatars : quel que soit le visage, c’est la même intelligence artificielle qui vous répond, jamais un médecin.</p>
          <div className="visages">
            {AVATARS.map((a, i) => (
              <figure key={a.id} className="visage reveal" style={{ '--d': i }}>
                <CoriaAvatar portrait id={a.id} alt={`Avatar de CorIA : ${a.description}`} />
                <figcaption className="small muted">Visage {a.id}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="quotidien">
        <div className="container grid-2" style={{ alignItems: 'center' }}>
          <img src="/images/accueil/couple.webp" alt="Illustration : un couple de seniors souriant." width="450" height="370" loading="lazy"
            style={{ width: '100%', height: 'auto', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)' }} />
          <div className="stack">
            <span className="eyebrow">Chez vous, à votre rythme</span>
            <h2 id="quotidien">Une consultation d'orientation, sans salle d'attente</h2>
            <p>CorIA vous pose une question à la fois, explique chaque terme et garde tout dans votre dossier : conversations, ECG, résultats et journal de symptômes.</p>
            <p className="small muted">CorIA prépare la rencontre avec votre médecin ; elle ne la remplace pas.</p>
            <div><Link className="btn btn-secondary" to={cible}>{user ? 'Ouvrir mon espace' : 'Essayer CorIA'} <Icon name="arrow" /></Link></div>
          </div>
        </div>
      </section>

      <section className="section section-alt ecg-paper" id="securite" aria-labelledby="transparence">
        <div className="container grid-2">
          <div className="stack">
            <span className="eyebrow">Transparence</span>
            <h2 id="transparence">Ce que l'IA sait faire, et ses limites</h2>
            <ul>
              <li>Le modèle reconnaît 5 grandes catégories (normal, signes d'infarctus, anomalies ST/T, troubles de conduction, hypertrophie). Rien d'autre.</li>
              <li>Ses sorties sont calibrées puis comparées à des seuils fixes, affichés avec le résultat. Ce ne sont pas des probabilités d'être malade.</li>
              <li>Les mesures sont approximatives (ECG ramené à 100 Hz : ±20 ms).</li>
              <li>Les zones « influentes » indiquent où le modèle a regardé : c'est une influence numérique, pas une localisation médicale.</li>
              <li>Un résultat normal ne permet pas d'exclure un problème.</li>
            </ul>
          </div>
          <div className="card stack" id="confidentialite">
            <span className="eyebrow">Confidentialité</span>
            <h2>Vos données vous appartiennent</h2>
            <p>Vos données de santé ne sont traitées qu'avec votre accord explicite, dans le respect de la loi tunisienne n° 2004-63 et des principes du RGPD.</p>
            <ul>
              <li>Chaque patient ne voit que ses propres données.</li>
              <li>L'envoi de vos messages au service d'IA Groq se fait seulement avec votre accord, sans nom ni signal ECG.</li>
              <li>Export de toutes vos données et suppression du compte à tout moment.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="section faq" id="faq" aria-labelledby="titre-faq">
        <div className="container stack">
          <h2 id="titre-faq">Questions fréquentes</h2>
          {FAQ.map(([q, r]) => (
            <details key={q}><summary>{q}</summary><p>{r}</p></details>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="container cta cta-visuel">
          <img src="/images/accueil/patiente.webp" alt="" width="290" height="371" loading="lazy" />
          <div className="stack">
            <h2>Prêt à mieux comprendre votre cœur ?</h2>
            <p>Créez votre espace en une minute. Vous pouvez supprimer vos données à tout moment.</p>
            <div><Link className="btn btn-lg" to={cible}>{user ? 'Ouvrir mon espace' : 'Créer mon espace'}</Link></div>
          </div>
        </div>
      </section>
    </>
  )
}
