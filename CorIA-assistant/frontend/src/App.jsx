import { useEffect, useRef, useState } from 'react';
import { suggestionsFor } from './suggestions';
import { documentsDB } from './storage';
import './App.css';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
const WELCOME = 'Bonjour, je suis CorIA, votre assistante virtuelle en santé cardiaque. Comment vous sentez-vous aujourd’hui ?';
const navigation = [['home', 'grid', 'Vue d’ensemble'], ['chat', 'chat', 'Mon assistant'], ['history', 'clock', 'Mes discussions'], ['ecg', 'pulse', 'Mes ECG & documents'], ['profile', 'heart', 'Mon dossier santé']];
const formatDate = value => new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const createChat = () => ({ id: crypto.randomUUID(), date: new Date().toISOString(), title: 'Nouvelle discussion', messages: [{ role: 'assistant', text: WELCOME }], session: null, alert: null });

export function Icon({ name, size = 20 }) {
  const paths = {
    grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    chat: 'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2V11.5a9.5 9.5 0 0 1 19 0Z M7 9h9 M7 13h6',
    clock: 'M12 8v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    pulse: 'M2 12h5l3-8 4 16 3-8h5',
    heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
    arrow: 'M5 12h14 M13 6l6 6-6 6', plus: 'M12 5v14 M5 12h14',
    file: 'M14 2H5v20h14V7z M14 2v6h5 M8 13h8 M8 17h5',
    upload: 'M12 16V3 M7 8l5-5 5 5 M3 16v5h18v-5',
    shield: 'M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6z M8 12l3 3 5-6',
    send: 'm22 2-7 20-4-9-9-4 20-7Z M11 13 22 2',
    search: 'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    trash: 'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
    close: 'm6 6 12 12 M6 18 18 6', check: 'm5 12 4 4L19 6',
    sun: 'M12 3v2 M12 19v2 M3 12h2 M19 12h2 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-3a8 8 0 0 1 16 0v3',
    info: 'M12 11v6 M12 7v.1 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
    download: 'M12 3v12 M7 10l5 5 5-5 M3 17v4h18v-4',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    lock: 'M5 10h14v12H5z M8 10V6a4 4 0 0 1 8 0v4 M12 15v3',
    chevron: 'm6 9 6 6 6-6',
    menu: 'M4 6h16 M4 12h16 M4 18h16',
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.heart} /></svg>;
}
function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, { ...options, headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60000) });
  if (!response.ok) { const error = new Error(`HTTP ${response.status}`); error.status = response.status; throw error; }
  return response.json();
}
function Empty({ icon, title, children, action }) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon} size={30} /></span><h3>{title}</h3><p>{children}</p>{action}</div>;
}

export default function App({ initialPage = 'home', onExit }) {
  const [page, setPage] = useState(initialPage);
  const [chats, setChats] = useState(() => readLocal('coria.chats', []));
  const [active, setActive] = useState(null);
  const [profile, setProfile] = useState(() => readLocal('coria.profile', {}));
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [preview, setPreview] = useState(null);
  const [saved, setSaved] = useState(false);
  const bottom = useRef(null), input = useRef(null), fileInput = useRef(null), busy = useRef(false), dialog = useRef(null);
  const chat = chats.find(c => c.id === active);
  useEffect(() => {
    try { localStorage.setItem('coria.chats', JSON.stringify(chats)); localStorage.setItem('coria.profile', JSON.stringify(profile)); }
    catch { setStorageError(true); }
  }, [chats, profile]);
  useEffect(() => { documentsDB('getAll').then(setDocuments).catch(() => setNotice('Le stockage des PDF est indisponible dans ce navigateur.')); }, []);
  useEffect(() => { if (page === 'chat') bottom.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' }); }, [chats, loading, page]);
  useEffect(() => {
    if (!preview) return;
    dialog.current?.showModal();
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  function updateChat(id, fn) { setChats(previous => previous.map(c => c.id === id ? fn(c) : c)); }
  function newChat() {
    if (busy.current) { setPage('chat'); return; }
    const next = createChat(); setChats(all => [next, ...all]); setActive(next.id); setDraft(''); setPage('chat');
  }
  function openChat(id) { if (busy.current && id !== active) return; setActive(id); setDraft(''); setPage('chat'); }
  function go(target) { if (target === 'chat' && !chat) newChat(); else setPage(target); }
  async function send(text = draft) {
    text = text.trim();
    if (!text || busy.current || !chat || text.length > 1000) return;
    busy.current = true; setLoading(true); setDraft('');
    const id = chat.id;
    updateChat(id, c => ({ ...c, title: c.messages.some(m => m.role === 'user') ? c.title : text.slice(0, 65), messages: [...c.messages, { role: 'user', text }] }));
    try {
      let session = chat.session;
      if (!session) { session = (await request('/v1/sessions', { method: 'POST' })).session_id; updateChat(id, c => ({ ...c, session })); }
      const result = await request(`/v1/sessions/${session}/messages`, { method: 'POST', body: JSON.stringify({ message: text }) });
      updateChat(id, c => ({ ...c, alert: result.alerte?.niveau === 'urgence' ? result.alerte.message : c.alert, messages: [...c.messages, { role: 'assistant', text: result.reponse, sources: result.sources ?? [] }] }));
    } catch (error) {
      const expired = error.status === 404;
      updateChat(id, c => ({ ...c, expired, messages: [...c.messages, { role: 'assistant', error: true, retry: expired ? null : text, text: expired ? 'Cette session a expiré après le redémarrage du service. Ouvrez une nouvelle discussion pour reprendre avec un nouveau contexte.' : 'La connexion avec l’assistant a échoué. Vérifiez que le service est lancé, puis réessayez.' }] }));
    } finally { busy.current = false; setLoading(false); input.current?.focus(); }
  }
  async function upload(files) {
    if (uploading) return;
    setUploading(true); setNotice('');
    try {
      for (const file of Array.from(files)) {
        if (!file.name.toLowerCase().endsWith('.pdf') || file.size > 15 * 1024 * 1024) { setNotice('Choisissez un fichier PDF de 15 Mo maximum.'); continue; }
        if (new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()) !== '%PDF-') { setNotice('Ce fichier ne semble pas être un PDF valide.'); continue; }
        const doc = { id: crypto.randomUUID(), name: file.name, size: file.size, date: new Date().toISOString(), file };
        await documentsDB('put', doc); setDocuments(previous => [doc, ...previous]);
      }
    } catch { setNotice('Le PDF n’a pas pu être enregistré. Vérifiez l’espace disponible dans votre navigateur.'); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ''; }
  }
  async function removeDocument(id) {
    if (!window.confirm('Supprimer ce document de ce navigateur ?')) return;
    try { await documentsDB('delete', id); setDocuments(previous => previous.filter(d => d.id !== id)); }
    catch { setNotice('Impossible de supprimer ce document. Réessayez.'); }
  }
  function removeChat(c) {
    if (busy.current || !window.confirm('Supprimer cette discussion de ce navigateur ?')) return;
    setChats(previous => previous.filter(item => item.id !== c.id)); if (active === c.id) setActive(null);
    if (c.session) request(`/v1/sessions/${c.session}`, { method: 'DELETE' }).catch(() => {});
  }
  const meaningfulChats = chats.filter(c => c.messages.some(m => m.role === 'user'));
  const filteredChats = meaningfulChats.filter(c => c.messages.some(m => m.text.toLocaleLowerCase().includes(search.toLocaleLowerCase())));
  const lastAssistant = chat?.messages.at(-1);
  const choices = !loading && !chat?.alert && lastAssistant?.role === 'assistant' && !lastAssistant.error ? suggestionsFor(lastAssistant.text) : [];

  return <div className="portal">
    <a className="skip-link" href="#main-content">Aller au contenu</a>
    <aside className="sidebar">
      <a href="#" className="brand" onClick={e => { e.preventDefault(); setPage('home'); }}><img className="portal-logo" src="/images/coria.png" alt="CorIA — votre espace santé" width="1536" height="1024" decoding="async" /></a>
      <div className="workspace-label">ESPACE PATIENT</div>
      <nav aria-label="Navigation principale">{navigation.map(([id, icon, label]) => <button key={id} aria-label={label} className={`nav-item ${page === id ? 'selected' : ''}`} onClick={() => go(id)} aria-current={page === id ? 'page' : undefined}><Icon name={icon} /><span>{label}</span>{id === 'chat' && <span className="nav-badge">IA</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-help"><span className="mini-icon"><Icon name="heart" /></span><strong>Un espace pour vous.</strong><p>Comprendre, échanger et garder un œil sur votre santé cardiaque.</p><button onClick={newChat}>Parlons de votre santé <Icon name="arrow" size={16} /></button></div><button className="patient" onClick={() => setPage('profile')}><span className="avatar">{profile.name?.charAt(0).toUpperCase() || 'P'}</span><span><strong>{profile.name || 'Mon profil'}</strong><small>Espace personnel</small></span><Icon name="arrow" size={17} /></button></div>
    </aside>
    <div className="main-shell"><header className="topbar"><div><span className="breadcrumb">Mon espace patient</span><span className="breadcrumb-slash">/</span><strong>{navigation.find(n => n[0] === page)?.[2]}</strong></div><div className="portal-header-actions"><span className="local-badge"><span /> Démonstration locale</span>{onExit && <button className="text-button" onClick={onExit}>Retour à l’accueil <Icon name="arrow" size={15} /></button>}</div></header>
      <main id="main-content" className={page === 'chat' ? 'main-content chat-page' : 'main-content'}>
        {storageError && <div className="notice" role="alert">La sauvegarde locale est indisponible. Les nouvelles modifications risquent d’être perdues à la fermeture.</div>}
        {page === 'home' && <>
          <div className="page-heading"><div><span className="eyebrow"><Icon name="sun" size={16} /> PRENDRE SOIN DE VOUS, SIMPLEMENT</span><h1>Bonjour{profile.name ? ` ${profile.name}` : ''}<span className="heading-dot">.</span></h1><p>Votre santé cardiaque mérite toute votre attention. On en parle ?</p></div><span className="today">{formatDate(new Date())}</span></div>
          <section className="hero"><div className="hero-content"><span className="pill"><span /> À votre écoute</span><h2>Un peu de dialogue.<br />Beaucoup plus de clarté.</h2><p>Une question, un ressenti ou simplement besoin d’être rassuré ? CorIA vous aide à mieux comprendre votre santé cardiaque, à votre rythme.</p><button className="primary light" onClick={newChat}>Discuter avec CorIA <Icon name="arrow" size={18} /></button><small>Assistant virtuel · Ne remplace pas une consultation médicale</small></div><div className="heart-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="heart-orb"><Icon name="heart" size={112} /><svg className="art-pulse" viewBox="0 0 200 70"><path d="M0 35h55l12-16 14 34 18-50 20 64 16-32h65" /></svg></div><div className="art-tag"><span className="mini-icon"><Icon name="pulse" /></span><span>À chaque étape,<br /><strong>à vos côtés.</strong></span></div></div></section>
          <div className="section-heading"><h2>Votre santé, au même endroit</h2><span>Un suivi qui vous ressemble</span></div>
          <div className="feature-grid">{[
            ['ecg', 'pulse', 'blue', `${documents.length} document(s)`, 'Mes ECG & documents', 'Gardez vos examens à portée de main et préparez leur future analyse.', 'Ouvrir mes documents'],
            ['profile', 'heart', 'rose', 'Votre profil', 'Mon dossier santé', 'Antécédents, traitements, allergies : les informations qui comptent pour vous.', 'Compléter mon dossier'],
            ['history', 'clock', 'ice', `${meaningfulChats.length} échange(s)`, 'Le fil de mes échanges', 'Retrouvez vos questions et les réponses de CorIA, en toute simplicité.', 'Voir mes discussions'],
          ].map(([target, icon, color, count, title, description, link]) => <button className="feature-card" key={target} onClick={() => setPage(target)}><span className={`feature-icon ${color}`}><Icon name={icon} size={24} /></span><span className="feature-count">{count}</span><h3>{title}</h3><p>{description}</p><span className="card-link">{link} <Icon name="arrow" size={17} /></span></button>)}</div>
          <div className="dashboard-bottom"><section className="panel"><div className="section-heading"><h2>Dernières discussions</h2><button className="text-button" onClick={() => setPage('history')}>Tout voir <Icon name="arrow" size={16} /></button></div>{meaningfulChats.length ? meaningfulChats.slice(0, 2).map(c => <button className="recent-row" key={c.id} onClick={() => openChat(c.id)} disabled={loading && c.id !== active}><span className="mini-icon"><Icon name="chat" /></span><span><strong>{c.title}</strong><small>{formatDate(c.date)}</small></span><Icon name="arrow" size={18} /></button>) : <div className="quiet-empty"><Icon name="chat" size={25} /><p>Votre première discussion commence ici.</p><button className="text-button" onClick={newChat}>Faire connaissance avec CorIA <Icon name="arrow" size={16} /></button></div>}</section><section className="privacy-card"><Icon name="shield" size={29} /><h3>Vos informations restent ici.</h3><p>Cette version enregistre votre dossier, vos échanges et vos PDF dans ce navigateur. Vos messages sont transmis au service IA lorsque vous discutez.</p><span>Sans compte · Sans synchronisation</span></section></div>
        </>}
        {page === 'chat' && <>
          <div className="page-heading compact"><div><span className="eyebrow">UN ESPACE POUR ÉCHANGER</span><h1>Mon assistant</h1><p>À votre rythme, avec vos mots.</p></div><button className="secondary" onClick={newChat} disabled={loading}><Icon name="plus" size={18} /> Nouvelle discussion</button></div>
          <div className="chat-layout"><section className="chat-panel" aria-label="Discussion avec CorIA"><div className="chat-header"><span className="assistant-avatar"><Icon name="pulse" size={23} /></span><div><strong>CorIA <span className="ai-label">ASSISTANT IA</span></strong><small><span className="status-dot" /> {loading ? 'Prépare sa réponse…' : 'À votre écoute'}</small></div><Icon name="heart" size={21} /></div>
          {chat?.alert && <div className="emergency" role="alert"><strong>{chat.alert}</strong><a href="tel:190">Appeler le 190</a></div>}
          <div className="messages" role="log" aria-label="Messages" aria-live="polite">{chat?.messages.map((m, i) => <div key={i} className={`message-row ${m.role}`}>
            {m.role === 'assistant' && <span className="message-avatar"><Icon name="pulse" size={18} /></span>}<div className="message-content"><span className="message-author">{m.role === 'assistant' ? 'CorIA' : 'Vous'}</span><div className={`bubble ${m.error ? 'error-bubble' : ''}`}>{m.text.split(/\n\n/).map((p, j) => <p key={j}>{p}</p>)}{m.sources?.length > 0 && <small className="sources">Sources : {m.sources.join(' · ')}</small>}{m.retry && <button className="text-button" disabled={loading} onClick={() => send(m.retry)}>Réessayer <Icon name="arrow" size={15} /></button>}</div></div></div>)}{loading && <div className="typing" role="status"><span /><span /><span /><small>CorIA réfléchit…</small></div>}<div ref={bottom} /></div>
          <div className="chat-input-area">{chat?.expired ? <button className="primary" onClick={newChat}>Reprendre dans une nouvelle discussion <Icon name="plus" size={16} /></button> : <>{choices.length > 0 && <div className="suggestions"><span>Pour vous aider à répondre <small>· ou écrivez librement</small></span><div>{choices.map(s => <button key={s} onClick={() => { setDraft(s); input.current?.focus(); }}><Icon name="plus" size={13} />{s}</button>)}</div></div>}
          <form className="composer" onSubmit={e => { e.preventDefault(); send(); }}><label className="sr-only" htmlFor="message">Votre message à CorIA</label><textarea id="message" ref={input} value={draft} onChange={e => setDraft(e.target.value)} maxLength={1000} rows={2} placeholder="Écrivez ce que vous ressentez…" onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} /><button type="submit" className="send-button" aria-label="Envoyer le message" disabled={loading || !draft.trim()}><Icon name="send" size={20} /></button></form><div className="composer-note"><span>Entrée pour envoyer · Maj + Entrée pour une nouvelle ligne</span><span>{draft.length}/1000</span></div></>}</div></section>
          <aside className="chat-aside"><span className="feature-icon blue"><Icon name="heart" size={25} /></span><h3>On avance ensemble.</h3><p>Décrivez ce que vous ressentez avec vos propres mots. Il n’y a pas de mauvaise façon de commencer.</p>{[['Exprimez-vous librement', 'Un symptôme, une question, un doute.'], ['Choisissez si cela vous aide', 'Les propositions remplissent votre message. Vous pouvez le modifier avant de l’envoyer.'], ['Gardez une trace', 'Retrouvez cet échange dans vos discussions.']].map(([title, text], i) => <div className="aside-step" key={title}><span>0{i + 1}</span><div><strong>{title}</strong><p>{text}</p></div></div>)}<div className="aside-note"><Icon name="info" size={18} /><p>CorIA est une IA. Elle ne pose pas de diagnostic et ne remplace pas votre médecin.</p></div></aside></div>
        </>}
        {page === 'history' && <><div className="page-heading"><div><span className="eyebrow">LE FIL DE VOTRE SANTÉ</span><h1>Mes discussions</h1><p>Vos questions d’hier, toujours à portée de main.</p></div><button className="primary" disabled={loading} onClick={newChat}><Icon name="plus" size={18} /> Nouvelle discussion</button></div><label className="search-box"><Icon name="search" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher dans mes échanges…" aria-label="Rechercher dans les discussions" /></label><section className="panel history-list">{filteredChats.length ? filteredChats.map(c => <div className="history-row" key={c.id}><button className="history-open" disabled={loading && c.id !== active} onClick={() => openChat(c.id)}><span className="feature-icon blue"><Icon name="chat" /></span><span><strong>{c.title}</strong><p>{c.messages.filter(m => m.role === 'assistant').at(-1)?.text}</p><small>{formatDate(c.date)} · {c.messages.filter(m => m.role === 'user').length} message(s)</small></span><Icon name="arrow" /></button><button className="icon-button delete" aria-label={`Supprimer la discussion ${c.title}`} disabled={loading} onClick={() => removeChat(c)}><Icon name="trash" size={18} /></button></div>) : <Empty icon="chat" title={search ? 'Aucun échange correspondant' : 'Une première question ?'} action={!search && <button className="primary" onClick={newChat}>Discuter avec CorIA <Icon name="arrow" size={17} /></button>}>{search ? 'Essayez un autre mot dans votre recherche.' : 'Vos discussions apparaîtront ici après votre premier message.'}</Empty>}</section><p className="footnote"><Icon name="info" size={16} /> Les échanges sont enregistrés sur ce navigateur. Après un redémarrage du serveur, leur lecture reste possible ; ouvrez une nouvelle discussion pour reprendre avec un nouveau contexte.</p></>}
        {page === 'ecg' && <><div className="page-heading"><div><span className="eyebrow">VOS EXAMENS, BIEN RANGÉS</span><h1>Mes ECG & documents</h1><p>Un seul endroit pour retrouver vos examens cardiaques.</p></div><span className="soft-badge">{documents.length} document(s)</span></div><section className="upload-zone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); upload(e.dataTransfer.files); }}><span className="empty-icon"><Icon name="upload" size={30} /></span><h2>Ajoutez votre ECG au format PDF</h2><p>Glissez votre fichier ici ou sélectionnez-le sur votre appareil.</p><button className="primary" disabled={uploading} onClick={() => fileInput.current?.click()}><Icon name="plus" size={18} />{uploading ? 'Enregistrement…' : 'Choisir un PDF'}</button><small>PDF uniquement · 15 Mo maximum par fichier · Stockage local</small><input className="sr-only" ref={fileInput} type="file" accept="application/pdf,.pdf" multiple aria-label="Ajouter des documents PDF" onChange={e => upload(e.target.files)} /></section>{notice && <div className="notice" role="status">{notice}</div>}<div className="analysis-note"><span className="feature-icon ice"><Icon name="pulse" size={23} /></span><div><strong>L’analyse IA arrive dans une prochaine étape</strong><p>Vous pouvez déjà conserver et consulter vos PDF. Aucun document n’est envoyé à un modèle et aucune interprétation médicale n’est réalisée dans cette version.</p></div><span className="soft-badge">À venir</span></div><div className="section-heading"><h2>Ma bibliothèque</h2><span>{documents.length} document(s)</span></div><section className="panel">{documents.length ? documents.map(doc => <div className="document-row" key={doc.id}><span className="pdf-icon"><Icon name="file" size={24} /><small>PDF</small></span><div className="document-info"><strong>{doc.name}</strong><small>Ajouté le {formatDate(doc.date)} · {(doc.size / 1024 / 1024).toFixed(2)} Mo</small><span className="document-status">Enregistré localement · Non analysé</span></div><button className="secondary" onClick={() => setPreview({ name: doc.name, url: URL.createObjectURL(doc.file) })}>Consulter</button><button className="icon-button delete" aria-label={`Supprimer ${doc.name}`} onClick={() => removeDocument(doc.id)}><Icon name="trash" size={18} /></button></div>) : <Empty icon="file" title="Votre bibliothèque est prête">Ajoutez votre premier ECG ou compte rendu PDF pour le retrouver ici.</Empty>}</section><p className="footnote"><Icon name="shield" size={17} /> Vos fichiers restent dans ce navigateur. Conservez les originaux : effacer les données du navigateur supprime aussi cette bibliothèque.</p></>}
        {page === 'profile' && <><div className="page-heading"><div><span className="eyebrow">LES INFORMATIONS QUI COMPTENT</span><h1>Mon dossier santé</h1><p>Votre histoire de santé, organisée à votre rythme.</p></div><span className="soft-badge"><Icon name="user" size={16} /> Profil personnel</span></div><div className="profile-layout"><form className="panel profile-form" onSubmit={e => { e.preventDefault(); const values = Object.fromEntries(new FormData(e.currentTarget)); try { localStorage.setItem('coria.profile', JSON.stringify(values)); setProfile(values); setSaved(true); } catch { setStorageError(true); } }} onChange={() => setSaved(false)}><div className="form-section-title"><span className="mini-icon"><Icon name="user" /></span><div><h2>Faisons connaissance</h2><p>Tous les champs sont facultatifs.</p></div></div><div className="form-grid"><label>Prénom<input name="name" defaultValue={profile.name || ''} maxLength={60} placeholder="Votre prénom" autoComplete="given-name" /></label><label>Date de naissance<input type="date" name="birthDate" defaultValue={profile.birthDate || ''} max={new Date().toLocaleDateString('en-CA')} /></label><label>Personne à contacter<input name="contact" defaultValue={profile.contact || ''} maxLength={120} placeholder="Nom d’un proche" /></label><label>Téléphone de ce proche<input type="tel" name="phone" defaultValue={profile.phone || ''} maxLength={40} placeholder="Numéro de téléphone" /></label></div><div className="form-section-title separated"><span className="mini-icon"><Icon name="heart" /></span><div><h2>Mon historique de santé</h2><p>Notez ce que vous souhaitez garder en mémoire.</p></div></div>{[['conditions', 'Antécédents personnels et familiaux', 'Maladies connues, opérations, antécédents cardiaques dans la famille…'], ['treatments', 'Traitements en cours', 'Nom des traitements et informations utiles…'], ['allergies', 'Allergies connues', 'Médicaments, aliments ou autres allergies…'], ['notes', 'Autres informations', 'Habitudes de vie, questions à poser au médecin…']].map(([key, label, placeholder]) => <label className="full-field" key={key}>{label}<textarea name={key} defaultValue={profile[key] || ''} maxLength={3000} rows={3} placeholder={placeholder} /></label>)}<div className="form-actions"><span role="status">{saved ? <><Icon name="check" size={17} /> Dossier enregistré sur cet appareil</> : 'Enregistrez vos modifications avant de quitter.'}</span><button className="primary" type="submit"><Icon name="check" size={17} /> Enregistrer</button></div></form><aside className="profile-aside"><span className="feature-icon blue"><Icon name="shield" size={26} /></span><h3>Votre dossier, votre rythme.</h3><p>Commencez par les informations que vous connaissez. Vous pourrez compléter votre dossier à tout moment.</p><hr /><strong>Utile pour votre prochain rendez-vous</strong><p>Retrouvez vos traitements et vos questions sans avoir à tout retenir.</p><div className="aside-note"><Icon name="info" size={18} /><p>Ce dossier est enregistré uniquement dans ce navigateur. Il n’est pas encore transmis à CorIA ni à un professionnel de santé.</p></div></aside></div></>}
        <footer className="footer"><span><Icon name="pulse" size={16} /> CorIA · Un peu plus près de votre santé.</span><span>Urgence médicale ? <a href="tel:190">Appelez le 190</a></span></footer>
      </main>
    </div>
    {preview && <dialog className="pdf-modal" ref={dialog} onCancel={() => setPreview(null)} aria-label={`Document : ${preview.name}`}><header><strong>{preview.name}</strong><div><a className="secondary" href={preview.url} download={preview.name}><Icon name="download" size={18} /> Télécharger</a><button className="icon-button" autoFocus onClick={() => setPreview(null)} aria-label="Fermer le document"><Icon name="close" /></button></div></header><p className="pdf-fallback">Si l’aperçu n’est pas disponible, utilisez le bouton Télécharger.</p><iframe src={preview.url} title={preview.name} /><button className="secondary modal-close" onClick={() => setPreview(null)}>Fermer l’aperçu</button></dialog>}
  </div>;
}
