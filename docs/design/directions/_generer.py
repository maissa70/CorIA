"""Génère les trois directions de design (pages HTML statiques autonomes)."""
import pathlib, sys

OUT = pathlib.Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

ICONS = {
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    "chat": '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    "activity": '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    "chart": '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
    "user": '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    "phone": '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    "upload": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    "wind": '<path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/>',
    "pen": '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    "heart": '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    "mic": '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
    "send": '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    "down": '<path d="m6 9 6 6 6-6"/>',
    "right": '<path d="m9 18 6-6-6-6"/>',
    "info": '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    "file": '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8M10 9H8"/>',
    "pill": '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
    "moon": '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    "check": '<path d="M20 6 9 17l-5-5"/>',
    "book": '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    "eye": '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
}


def ic(nom, cls="ic"):
    return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true">{ICONS[nom]}</svg>'


HEART_ILLU = '''<svg class="heart-illu" viewBox="0 0 200 180" aria-hidden="true">
  <defs><linearGradient id="gH{n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--heart-1)"/><stop offset="1" stop-color="var(--heart-2)"/></linearGradient></defs>
  <g class="beat"><path d="M100 168C52 134 14 104 14 62 14 34 36 14 62 14c17 0 30 8 38 22 8-14 21-22 38-22 26 0 48 20 48 48 0 42-38 72-86 106Z" fill="url(#gH{n})"/>
  <path d="M60 40c-12 4-20 14-22 28" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="6" stroke-linecap="round"/></g>
  <path class="heart-ecg" d="M0 104h52l8-10 8 10h8l6-30 8 52 7-22h12l9-8 9 8h73" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>'''

NAV = [("sun", "Aujourd'hui"), ("chat", "Parler à CorIA"), ("activity", "Mes ECG"), ("chart", "Mon suivi"), ("user", "Moi")]


def app(actif, titre, contenu, ecran, n):
    nav = "".join(
        f'<a class="nav-item{" is-active" if i == actif else ""}" href="#"{" aria-current=page" if i == actif else ""}>{ic(icone)}<span>{lib}</span></a>'
        for i, (icone, lib) in enumerate(NAV))
    return f'''<div class="app ecran-{ecran}">
  <nav class="nav" aria-label="Navigation principale">
    <div class="brand">{ic("heart", "ic brand-ic")}<span>CorIA</span></div>
    {nav}
    <div class="nav-foot">{ic("eye")}<span>Confort de lecture</span></div>
  </nav>
  <div class="main">
    <header class="top">
      <div class="brand brand-top">{ic("heart", "ic brand-ic")}<span>CorIA</span></div>
      <span class="top-title">{titre}</span>
      <a class="urg" href="#">{ic("phone")}<span>Urgence 190</span></a>
    </header>
    <div class="scroll"><main class="content">{contenu.replace("{n}", n)}</main></div>
  </div>
</div>'''


AUJOURDHUI = f'''
<div class="deco deco-1"></div><div class="deco deco-2"></div>
<p class="eyebrow">Mardi 9 décembre</p>
<h1 class="greet">Bonjour Sara</h1>
<p class="lead">Prenons soin de votre cœur, à votre rythme.</p>
<section class="action-card">
  <div class="action-illu">{HEART_ILLU}</div>
  <div class="action-body">
    <span class="tag">{ic("activity")} Conseillé par CorIA le 8 décembre</span>
    <h2>Votre ECG est prêt ? Importez-le</h2>
    <p>Pour vos palpitations du soir. Cela prend deux minutes, nous vous guidons pas à pas.</p>
    <div class="actions"><a class="btn btn-primary" href="#">{ic("upload")} Importer mon ECG</a><a class="btn-link" href="#">Je ne peux pas le faire</a></div>
  </div>
</section>
<section class="bloc">
  <h2 class="bloc-title">En ce moment</h2>
  <ul class="tiles">
    <li class="tile"><span class="tile-ic t-sage">{ic("activity")}</span><span class="tile-label">Dernier résultat</span><strong>Aucune anomalie repérée</strong><span class="tile-meta">ECG du 2 décembre</span></li>
    <li class="tile"><span class="tile-ic t-peach">{ic("pen")}</span><span class="tile-label">Journal</span><strong>Palpitations légères · 3/10</strong><span class="tile-meta">Hier, après un café</span></li>
    <li class="tile"><span class="tile-ic t-mist">{ic("pill")}</span><span class="tile-label">Prochaine prise</span><strong>Bisoprolol à 20 h</strong><span class="tile-meta">Dans 2 heures</span></li>
  </ul>
</section>
<section class="bloc">
  <h2 class="bloc-title">Pour vous faire du bien</h2>
  <ul class="shortcuts">
    <li><a href="#" class="shortcut"><span class="sc-ic t-sage">{ic("wind")}</span><span><strong>Respirer</strong><small>3 minutes de calme</small></span>{ic("right", "ic chev")}</a></li>
    <li><a href="#" class="shortcut"><span class="sc-ic t-peach">{ic("pen")}</span><span><strong>Noter un symptôme</strong><small>En quelques touches</small></span>{ic("right", "ic chev")}</a></li>
    <li><a href="#" class="shortcut"><span class="sc-ic t-mist">{ic("book")}</span><span><strong>Comprendre mon cœur</strong><small>Fiches de 2 minutes</small></span>{ic("right", "ic chev")}</a></li>
  </ul>
</section>'''

AVATAR = f'<span class="avatar">{ic("heart")}</span>'
CHAT = f'''
<div class="chat">
  <div class="chat-head">{AVATAR}<div><strong>CorIA</strong><small>Votre cardiologue virtuelle · une IA, pas un humain</small></div></div>
  <ol class="msgs">
    <li class="msg bot">{AVATAR}<p>Bonsoir Sara. Je suis là pour vous écouter. Qu'est-ce qui vous amène ce soir ?</p></li>
    <li class="msg me"><p>J'ai des palpitations le soir, depuis deux jours.</p></li>
    <li class="msg bot">{AVATAR}<p>Merci de me le dire. Prenons le temps de regarder ça ensemble. Ces palpitations arrivent-elles plutôt au repos, ou pendant un effort ?</p></li>
    <li class="msg me"><p>Au repos, souvent après un café.</p></li>
    <li class="msg bot typing">{AVATAR}<p aria-label="CorIA écrit"><i></i><i></i><i></i></p></li>
  </ol>
  <div class="chips"><button class="chip">Plutôt au repos</button><button class="chip">Pendant un effort</button><button class="chip">Je ne sais pas</button></div>
  <form class="composer" onsubmit="return false">
    <button class="mic" type="button" aria-label="Parler au lieu d'écrire">{ic("mic")}<span>Parler</span></button>
    <label class="field"><span class="sr">Votre message</span><textarea rows="1" placeholder="Écrivez ce que vous ressentez…"></textarea></label>
    <button class="send" type="submit" aria-label="Envoyer">{ic("send")}</button>
  </form>
</div>'''

RESULTAT = f'''
<a class="back" href="#">{ic("right", "ic flip")} Mes ECG</a>
<p class="eyebrow">ECG du 9 décembre, 10 h 12</p>
<div class="status">{ic("info")}<span>À vérifier avec un médecin</span></div>
<h1 class="result-sentence">Le modèle aurait repéré des signes qui pourraient évoquer une anomalie du muscle cardiaque.</h1>
<p class="lead">Ce n'est pas un diagnostic. Un médecin doit relire ce tracé, idéalement cette semaine.</p>
<section class="todo">
  <h2 class="bloc-title">Ce que je fais maintenant</h2>
  <ol>
    <li><span class="num">1</span><div><strong>Prendre rendez-vous</strong> avec votre médecin ou un cardiologue.</div></li>
    <li><span class="num">2</span><div><strong>Lui apporter la fiche</strong> « Pour mon médecin » ci-dessous.</div></li>
    <li class="todo-urg"><span class="num">3</span><div>Douleur dans la poitrine, malaise ou essoufflement : <strong>appelez le 190</strong>.</div></li>
  </ol>
  <a class="btn btn-primary" href="#">{ic("chat")} Expliquer avec CorIA</a>
</section>
<section class="trace">
  <div class="trace-head"><h2 class="bloc-title">Mon tracé</h2><span class="tile-meta">Dérivation II · 10 secondes</span></div>
  <div class="paper"><svg class="ecg" viewBox="0 0 1000 220" preserveAspectRatio="none" role="img" aria-label="Tracé ECG, dérivation II"></svg></div>
</section>
<details class="fold"><summary>Voir le détail {ic("down", "ic chev")}</summary><div class="fold-body"><p>Probabilités calibrées, mesures (fréquence 72 bpm, QRS, QTc) et qualité du signal, chacune expliquée en une phrase.</p></div></details>
<details class="fold"><summary>Pour mon médecin {ic("down", "ic chev")}</summary><div class="fold-body"><p>Fiche PDF : classes, seuils, mesures, dérivations influentes et limites du modèle.</p></div></details>'''

ECRANS = [("aujourdhui", 0, "Aujourd'hui", AUJOURDHUI, "Aujourd'hui (patient connecté)"),
          ("chat", 1, "Parler à CorIA", CHAT, "Conversation avec CorIA"),
          ("resultat", 2, "Mes ECG", RESULTAT, "Résultat d'un ECG")]

BASE_CSS = r'''
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:var(--page);color:var(--text);font-family:var(--font);-webkit-font-smoothing:antialiased}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.ic{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.flip{transform:rotate(180deg)}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit}
/* --- planche --- */
.planche{max-width:1500px;margin:0 auto;padding:48px 32px 96px}
.planche-head{display:grid;grid-template-columns:1.2fr 1fr;gap:48px;align-items:end;margin-bottom:40px}
.planche-head h1{font-family:var(--font-title);font-size:44px;line-height:1.1;margin:8px 0 16px;font-weight:var(--title-weight);letter-spacing:var(--title-track)}
.planche-head .intent{font-size:18px;line-height:1.6;max-width:62ch;color:var(--text-2);margin:0}
.kicker{font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:var(--primary);font-weight:700}
.swatches{display:flex;gap:10px;flex-wrap:wrap}
.sw{width:84px;font-size:12px;color:var(--text-2)}
.sw i{display:block;height:56px;border-radius:14px;margin-bottom:6px;border:1px solid var(--line)}
.type{margin-top:16px;font-size:15px;color:var(--text-2)}
.themebtn{margin-top:18px;display:inline-flex;gap:8px;align-items:center;border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:10px 18px;cursor:pointer;min-height:48px}
.rangee{margin:56px 0 0}
.rangee h2{font-family:var(--font-title);font-weight:var(--title-weight);font-size:26px;margin:0 0 20px}
.devices{display:flex;gap:40px;align-items:flex-start;flex-wrap:wrap}
.dev-label{font-size:14px;color:var(--text-2);margin:0 0 10px}
.device{container-type:inline-size;position:relative;overflow:hidden;background:var(--bg);border-radius:28px;box-shadow:0 30px 80px -30px rgba(20,40,50,.35),0 0 0 1px var(--line)}
.device.ordi{width:1280px;height:820px;zoom:.74}
.device.mobile{width:390px;height:844px;border-radius:44px;box-shadow:0 30px 80px -30px rgba(20,40,50,.35),0 0 0 10px #1d2329,0 0 0 11px #3a434b}
/* --- application --- */
.app{display:flex;flex-direction:column-reverse;height:100%}
.main{flex:1;display:flex;flex-direction:column;min-height:0}
.scroll{flex:1;overflow:auto}
.content{position:relative;padding:20px 20px 32px;max-width:var(--measure-page);margin:0 auto}
.top{display:flex;align-items:center;gap:12px;padding:14px 20px;min-height:64px}
.top-title{display:none}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;color:var(--text)}
.brand-ic{color:var(--accent);fill:var(--accent);stroke:var(--accent)}
.nav .brand,.nav-foot{display:none}
.urg{margin-left:auto;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 16px;border-radius:999px;color:var(--urgent);font-weight:700;font-size:16px;background:var(--urgent-soft)}
.urg .ic{width:18px;height:18px}
.nav{display:flex;justify-content:space-around;padding:6px 4px 18px;background:var(--nav-bg);border-top:1px solid var(--line)}
.nav-item{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:64px;min-height:56px;justify-content:center;font-size:12.5px;font-weight:600;color:var(--text-2);border-radius:16px;text-align:center;line-height:1.15}
.nav-item.is-active{color:var(--primary)}
@container (min-width: 900px){
  .app{flex-direction:row}
  .nav{flex-direction:column;justify-content:flex-start;width:264px;padding:28px 16px;gap:6px;border-top:0;border-right:1px solid var(--line)}
  .nav .brand{display:flex;padding:0 14px 28px}
  .nav-foot{display:flex;margin-top:auto;gap:10px;align-items:center;padding:14px;color:var(--text-2);font-size:15px}
  .nav-item{flex-direction:row;gap:14px;font-size:17px;min-height:52px;padding:0 14px;justify-content:flex-start}
  .nav-item.is-active{background:var(--primary-soft)}
  .brand-top{display:none}
  .top{padding:20px 48px}
  .top-title{display:block;font-size:15px;color:var(--text-2)}
  .content{padding:16px 48px 64px}
}
/* --- textes --- */
.eyebrow{margin:8px 0 4px;color:var(--text-2);font-size:16px}
.greet,.result-sentence{font-family:var(--font-title);font-weight:var(--title-weight);letter-spacing:var(--title-track);margin:0 0 8px;line-height:1.15;color:var(--text)}
.greet{font-size:34px}
.result-sentence{font-size:28px;max-width:26ch}
.lead{font-size:18px;line-height:1.6;color:var(--text-2);margin:0 0 24px;max-width:60ch}
.bloc{margin-top:36px}
.bloc-title{font-size:19px;font-weight:700;margin:0 0 14px;color:var(--text)}
@container (min-width: 900px){.greet{font-size:46px}.result-sentence{font-size:38px}}
/* --- boutons --- */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:56px;padding:0 26px;border-radius:var(--r-btn);font-weight:700;font-size:18px;border:0;cursor:pointer}
.btn-primary{background:var(--primary);color:var(--on-primary);box-shadow:var(--shadow-btn)}
.btn-link{display:inline-flex;align-items:center;min-height:48px;color:var(--primary);font-weight:600;font-size:17px;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}
.actions{display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;margin-top:20px}
/* --- carte d'action --- */
.action-card{position:relative;display:grid;gap:12px;padding:24px;border-radius:var(--r-xl);background:var(--action-bg);box-shadow:var(--shadow)}
.action-card h2{font-family:var(--font-title);font-weight:var(--title-weight);font-size:26px;line-height:1.2;margin:10px 0 8px}
.action-card p{margin:0;font-size:18px;line-height:1.6;color:var(--text-2)}
.action-illu{display:flex;justify-content:center}
.heart-illu{width:150px;height:auto;overflow:visible}
.heart-ecg{stroke:var(--primary)}
.beat{transform-origin:100px 100px;animation:beat 1s ease-in-out infinite}
@keyframes beat{0%,60%,100%{transform:scale(1)}15%{transform:scale(1.045)}30%{transform:scale(1.01)}42%{transform:scale(1.03)}}
.tag{display:inline-flex;gap:8px;align-items:center;font-size:15px;font-weight:600;color:var(--primary);background:var(--primary-soft);padding:6px 12px;border-radius:999px}
.tag .ic{width:16px;height:16px}
@container (min-width: 900px){.action-card{grid-template-columns:220px 1fr;align-items:center;padding:36px 40px;gap:36px}.heart-illu{width:200px}.action-card h2{font-size:32px}}
/* --- tuiles --- */
.tiles{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.tile{display:grid;grid-template-columns:48px 1fr;column-gap:14px;align-items:center;padding:16px 18px;border-radius:var(--r-lg);background:var(--surface);box-shadow:var(--shadow-sm)}
.tile-ic,.sc-ic{grid-row:span 3;width:48px;height:48px;border-radius:16px;display:grid;place-items:center}
.tile-label{font-size:15px;color:var(--text-2)}
.tile strong{font-size:18px;font-weight:700}
.tile-meta{font-size:15px;color:var(--text-2)}
.t-sage{background:var(--tint-1);color:var(--tint-1-ink)}.t-peach{background:var(--tint-2);color:var(--tint-2-ink)}.t-mist{background:var(--tint-3);color:var(--tint-3-ink)}
@container (min-width: 900px){.tiles{grid-template-columns:repeat(3,1fr);gap:20px}.tile{grid-template-columns:1fr;row-gap:4px;padding:22px}.tile-ic{grid-row:auto;margin-bottom:10px}}
.shortcuts{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.shortcut{display:flex;gap:16px;align-items:center;min-height:72px;padding:12px 18px;border-radius:var(--r-lg);background:var(--surface);box-shadow:var(--shadow-sm)}
.shortcut strong{display:block;font-size:18px}.shortcut small{font-size:15px;color:var(--text-2)}
.shortcut .chev{margin-left:auto;color:var(--text-2)}
@container (min-width: 900px){.shortcuts{grid-template-columns:repeat(3,1fr);gap:20px}}
.deco{display:none}
/* --- chat --- */
.chat{max-width:720px;margin:0 auto;display:flex;flex-direction:column;min-height:100%}
.chat-head{display:flex;gap:14px;align-items:center;padding:4px 0 18px;border-bottom:1px solid var(--line)}
.chat-head strong{display:block;font-size:19px}.chat-head small{font-size:15px;color:var(--text-2)}
.avatar{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--avatar-bg);color:var(--accent);flex:none}
.avatar .ic{fill:var(--accent);stroke:none;width:20px;height:20px}
.msgs{list-style:none;margin:0;padding:24px 0 8px;display:flex;flex-direction:column;gap:20px}
.msg{display:flex;gap:12px;align-items:flex-end;max-width:92%}
.msg p{margin:0;padding:14px 18px;font-size:18px;line-height:1.6;border-radius:var(--r-bubble)}
.msg.bot p{background:var(--bubble-bot);color:var(--text);border-bottom-left-radius:8px}
.msg.me{align-self:flex-end}.msg.me p{background:var(--bubble-me);color:var(--bubble-me-ink);border-bottom-right-radius:8px}
.msg .avatar{width:36px;height:36px}
.typing p{display:flex;gap:7px;padding:20px 22px}
.typing i{width:9px;height:9px;border-radius:50%;background:var(--text-2);animation:respire 2s ease-in-out infinite}
.typing i:nth-child(2){animation-delay:.25s}.typing i:nth-child(3){animation-delay:.5s}
@keyframes respire{0%,100%{opacity:.25;transform:scale(.85)}50%{opacity:.8;transform:scale(1.1)}}
.chips{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0 18px}
.chip{min-height:52px;padding:0 22px;border-radius:999px;border:1.5px solid var(--chip-line);background:var(--surface);font-weight:600;font-size:17px;color:var(--primary);cursor:pointer}
.composer{position:sticky;bottom:0;display:flex;gap:10px;align-items:flex-end;padding:12px;border-radius:var(--r-xl);background:var(--surface);box-shadow:var(--shadow);margin-top:auto}
.field{flex:1}
.field textarea{width:100%;border:0;background:transparent;resize:none;font:inherit;font-size:18px;padding:13px 6px;color:var(--text);outline:none}
.mic{display:inline-flex;gap:8px;align-items:center;min-height:52px;padding:0 18px;border-radius:999px;border:0;background:var(--primary-soft);color:var(--primary);font-weight:700;font-size:16px;cursor:pointer}
@container (max-width: 600px){.composer{flex-wrap:wrap}.field{flex-basis:100%;order:-1}.composer .send{margin-left:auto}}
.send{width:52px;height:52px;border-radius:50%;border:0;background:var(--primary);color:var(--on-primary);display:grid;place-items:center;cursor:pointer}
/* --- résultat --- */
.back{display:inline-flex;align-items:center;gap:6px;min-height:48px;color:var(--primary);font-weight:600;font-size:17px}
.status{display:inline-flex;gap:10px;align-items:center;margin:8px 0 14px;padding:10px 16px;border-radius:999px;background:var(--amber-soft);color:var(--amber-ink);font-weight:700;font-size:16px}
.todo{margin-top:8px;padding:24px;border-radius:var(--r-xl);background:var(--surface);box-shadow:var(--shadow-sm)}
.todo ol{list-style:none;margin:0 0 20px;padding:0;display:grid;gap:14px}
.todo li{display:flex;gap:14px;align-items:flex-start;font-size:18px;line-height:1.55}
.num{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--primary-soft);color:var(--primary);font-weight:800;font-size:16px}
.todo-urg .num{background:var(--urgent-soft);color:var(--urgent)}
.trace{margin-top:28px}
.trace-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}
.paper{border-radius:var(--r-lg);overflow:hidden;background:var(--paper);box-shadow:var(--shadow-sm)}
.ecg{display:block;width:100%;height:170px}
.ecg .g1{stroke:var(--grid-1);stroke-width:1}.ecg .g2{stroke:var(--grid-2);stroke-width:1.4}
.ecg .tr{fill:none;stroke:var(--trace);stroke-width:2.2;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.fold{margin-top:14px;border-radius:var(--r-lg);background:var(--surface);box-shadow:var(--shadow-sm)}
.fold summary{list-style:none;display:flex;align-items:center;justify-content:space-between;min-height:64px;padding:0 22px;font-weight:700;font-size:18px;cursor:pointer}
.fold summary::-webkit-details-marker{display:none}
.fold-body{padding:0 22px 18px;color:var(--text-2);font-size:17px;line-height:1.6}
.fold-body p{margin:0}
@container (min-width: 900px){
  .ecran-resultat .content{display:grid;grid-template-columns:1.1fr 1fr;column-gap:48px;align-items:start}
  .ecran-resultat .content>*{grid-column:1}
  .ecran-resultat .todo{grid-column:2;grid-row:1 / span 6;margin-top:56px}
  .ecran-resultat .trace,.ecran-resultat .fold{grid-column:1 / -1}
  .ecg{height:220px}
}
@media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}}
'''

DIRECTIONS = [
    dict(
        fichier="direction-a-jardin-de-sauge.html",
        nom="A · Jardin de sauge",
        intention=("Une matinée lente dans un jardin. Le fond est un lin chaud, la couleur principale une sauge profonde "
                   "qui évoque la nature et le soin, et le corail doux est réservé au cœur. Les titres en Fraunces, une "
                   "serif aux formes arrondies, donnent une voix chaleureuse et humaine ; le texte courant reste en "
                   "Figtree, très lisible. Composition aérée : grandes cartes flottantes aux ombres diffuses, formes "
                   "organiques en arrière-plan, une barre latérale claire. C'est la plus proche de Calm ou Headspace."),
        polices="family=Figtree:wght@400;500;600;700;800&family=Fraunces:opsz,wght,SOFT@9..144,400..600,100",
        palette=[("Lin", "#F6F2EC"), ("Surface", "#FFFDF9"), ("Sauge", "#2F6B63"), ("Sauge douce", "#DDEBE5"), ("Corail", "#E8846E"), ("Ambre", "#F6E6C8"), ("Urgence", "#C62828")],
        typo="Titres : Fraunces (serif douce) · Texte : Figtree 18 px",
        css=r'''
:root{--font:"Figtree",system-ui,sans-serif;--font-title:"Fraunces",Georgia,serif;--title-weight:500;--title-track:-.01em;
--page:#EFEAE2;--bg:#F6F2EC;--surface:#FFFDF9;--nav-bg:#FBF8F3;--text:#22312E;--text-2:#56645F;--line:#E4DDD2;
--primary:#2F6B63;--primary-soft:#DDEBE5;--on-primary:#fff;--accent:#E8846E;--heart-1:#F2A18C;--heart-2:#E07762;
--urgent:#B3261E;--urgent-soft:#FBE7E4;--amber-soft:#F6E6C8;--amber-ink:#7A4B0C;
--tint-1:#DDEBE5;--tint-1-ink:#2F6B63;--tint-2:#FBE3DA;--tint-2-ink:#9A4630;--tint-3:#E3E8EF;--tint-3-ink:#3F5470;
--action-bg:linear-gradient(135deg,#FFFDF9 0%,#F3EEE6 100%);--avatar-bg:#FBE3DA;--bubble-bot:#FFFDF9;--bubble-me:#2F6B63;--bubble-me-ink:#fff;--chip-line:#BFD6CE;
--paper:#FBF8F3;--grid-1:#EFE6DA;--grid-2:#E3D5C3;--trace:#2F6B63;
--r-btn:999px;--r-lg:22px;--r-xl:28px;--r-bubble:24px;--measure-page:1080px;
--shadow:0 18px 50px -24px rgba(60,50,30,.28);--shadow-sm:0 8px 28px -18px rgba(60,50,30,.30);--shadow-btn:0 10px 24px -12px rgba(47,107,99,.7)}
[data-theme=dark]{--page:#0B1622;--bg:#0F1D2B;--surface:#172839;--nav-bg:#122233;--text:#E9EFEE;--text-2:#A9B8B6;--line:#233548;
--primary:#86C6BB;--primary-soft:#1F3B43;--on-primary:#0C1E26;--accent:#F0A08C;--urgent:#FF8A80;--urgent-soft:#3A1F25;--amber-soft:#3A2E1A;--amber-ink:#F5CF8E;
--tint-1:#1F3B43;--tint-1-ink:#9AD3C8;--tint-2:#3A2A2A;--tint-2-ink:#F4B4A2;--tint-3:#1F2D44;--tint-3-ink:#AFC3E3;
--action-bg:linear-gradient(135deg,#172839,#14283A);--avatar-bg:#3A2A2A;--bubble-bot:#172839;--bubble-me:#2E6A62;--bubble-me-ink:#fff;--chip-line:#2D5258;
--paper:#13263A;--grid-1:#1B3046;--grid-2:#25405A;--trace:#9AD3C8}
.nav{background:var(--nav-bg)}
.deco{display:block;position:absolute;z-index:-1;border-radius:46% 54% 60% 40%/50% 42% 58% 50%;filter:blur(2px);opacity:.55}
.deco-1{width:420px;height:320px;right:-120px;top:-60px;background:radial-gradient(circle at 30% 30%,#E6F0EA,transparent 70%)}
.deco-2{width:360px;height:300px;left:-140px;top:420px;background:radial-gradient(circle at 60% 40%,#FBE6DD,transparent 70%)}
[data-theme=dark] .deco{display:none}
.content{isolation:isolate}
.greet{font-variation-settings:"SOFT" 100}
''',
    ),
    dict(
        fichier="direction-b-brume-du-matin.html",
        nom="B · Brume du matin",
        intention=("L'aube, quand tout est encore silencieux. Un fond bleu brume, une couleur principale bleu ardoise, et "
                   "un accent pêche qui réchauffe comme le premier soleil. Une seule famille très ronde, Nunito Sans, "
                   "pour une voix douce et rassurante. La composition est la plus enveloppante : un grand ciel en dégradé "
                   "derrière l'accueil, des formes entièrement arrondies, des tuiles pastel sans bordure, une navigation "
                   "en rail flottant. C'est la direction la plus chaleureuse et la plus « grand public »."),
        polices="family=Nunito+Sans:opsz,wght@6..12,400..900",
        palette=[("Brume", "#EDF2F7"), ("Surface", "#FBFCFE"), ("Ardoise", "#3A5A86"), ("Ardoise douce", "#DFE8F4"), ("Pêche", "#F2A283"), ("Ambre", "#FCE9CF"), ("Urgence", "#C62828")],
        typo="Titres et texte : Nunito Sans (ronde) · Texte 18 px",
        css=r'''
:root{--font:"Nunito Sans",system-ui,sans-serif;--font-title:"Nunito Sans",system-ui,sans-serif;--title-weight:800;--title-track:-.015em;
--page:#E4EBF3;--bg:#EDF2F7;--surface:#FBFCFE;--nav-bg:#FBFCFE;--text:#1F2D40;--text-2:#53627A;--line:#DAE2EC;
--primary:#3A5A86;--primary-soft:#DFE8F4;--on-primary:#fff;--accent:#EE9474;--heart-1:#F8BFA6;--heart-2:#EE9474;
--urgent:#B3261E;--urgent-soft:#FCE6E3;--amber-soft:#FCE9CF;--amber-ink:#7A4A06;
--tint-1:#E0ECF8;--tint-1-ink:#2F4F7A;--tint-2:#FDE5DA;--tint-2-ink:#9A4A2C;--tint-3:#E8E6F6;--tint-3-ink:#4E4A86;
--action-bg:linear-gradient(160deg,#FDE9DF 0%,#E9EFF8 70%);--avatar-bg:#FDE5DA;--bubble-bot:#FBFCFE;--bubble-me:#3A5A86;--bubble-me-ink:#fff;--chip-line:#C6D5EA;
--paper:#F6F9FC;--grid-1:#E5ECF4;--grid-2:#D3DEEB;--trace:#3A5A86;
--r-btn:999px;--r-lg:28px;--r-xl:32px;--r-bubble:28px;--measure-page:860px;
--shadow:0 24px 60px -30px rgba(40,70,110,.35);--shadow-sm:none;--shadow-btn:0 12px 28px -14px rgba(58,90,134,.8)}
[data-theme=dark]{--page:#091523;--bg:#0E1C2E;--surface:#16273D;--nav-bg:#16273D;--text:#E8EEF6;--text-2:#A8B6C9;--line:#22344C;
--primary:#9DB9E2;--primary-soft:#22395A;--on-primary:#0C1A2C;--accent:#F4AE93;--urgent:#FF8A80;--urgent-soft:#3B2027;--amber-soft:#3B2F1B;--amber-ink:#F6CF8C;
--tint-1:#1E3352;--tint-1-ink:#AFC8EC;--tint-2:#3B2A2A;--tint-2-ink:#F5B9A2;--tint-3:#272A4A;--tint-3-ink:#C0BCF0;
--action-bg:linear-gradient(160deg,#2A2633,#16273D 70%);--avatar-bg:#3B2A2A;--bubble-bot:#16273D;--bubble-me:#3E6194;--bubble-me-ink:#fff;--chip-line:#2D4668;
--paper:#122338;--grid-1:#1A2E47;--grid-2:#243C5C;--trace:#AFC8EC}
.ecran-aujourdhui .scroll{background:linear-gradient(180deg,#F9E6DC 0,#E9EEF7 360px,var(--bg) 620px)}
[data-theme=dark] .ecran-aujourdhui .scroll{background:linear-gradient(180deg,#2A2432 0,#14233A 360px,var(--bg) 620px)}
.top{background:transparent}
.ecran-aujourdhui .content{text-align:center}
.ecran-aujourdhui .lead{margin-left:auto;margin-right:auto}
.action-card{text-align:center;background:var(--surface)}
.action-card .actions{justify-content:center}
.heart-illu{width:170px}
@container (min-width: 900px){.action-card{grid-template-columns:1fr;padding:44px 56px}.heart-illu{width:190px}}
.tiles,.shortcuts{text-align:left}
.tile{background:var(--surface)}
.tiles .tile:nth-child(1){background:var(--tint-1)}.tiles .tile:nth-child(2){background:var(--tint-2)}.tiles .tile:nth-child(3){background:var(--tint-3)}
.tile .tile-ic{background:rgba(255,255,255,.7)}
[data-theme=dark] .tile .tile-ic{background:rgba(0,0,0,.2)}
.shortcut{background:var(--surface);border-radius:999px}
.sc-ic{border-radius:50%}
.bloc-title{font-size:21px;font-weight:800}
/* rail flottant */
@container (min-width: 900px){
  .nav{width:128px;margin:20px 0 20px 20px;border-radius:32px;border:0;background:var(--nav-bg);box-shadow:var(--shadow);padding:22px 10px;align-items:center;gap:10px}
  .nav .brand{flex-direction:column;gap:4px;padding:0 0 18px;font-size:16px}
  .nav-item{flex-direction:column;gap:6px;font-size:14px;min-height:76px;width:100%;padding:8px 4px;justify-content:center;text-align:center;border-radius:22px}
  .nav-foot{flex-direction:column;font-size:13px;text-align:center;padding:8px 0}
}
.nav{background:var(--nav-bg);border-top:0;box-shadow:0 -10px 30px -20px rgba(40,70,110,.4);border-radius:28px 28px 0 0}
.nav-item.is-active{background:var(--primary-soft)}
.msg.bot p{box-shadow:0 6px 20px -14px rgba(40,70,110,.4)}
.status{font-size:17px;padding:12px 20px}
.todo{background:var(--tint-1);box-shadow:none}
.fold{background:var(--surface)}
''',
    ),
    dict(
        fichier="direction-c-papier-clinique.html",
        nom="C · Papier clinique",
        intention=("La clarté d'un carnet de santé bien tenu, dans l'esprit d'Apple Santé. Fond papier chaud, encre bleu "
                   "ardoise profond, accent abricot pour le cœur. Une seule famille, Atkinson Hyperlegible, conçue pour "
                   "les personnes malvoyantes : chaque caractère est sans ambiguïté. La composition est éditoriale : "
                   "grands titres, listes groupées séparées par des filets fins plutôt que des cartes partout, peu "
                   "d'ombres, beaucoup de rigueur. C'est la plus sobre et la plus « médicale sérieuse »."),
        polices="family=Atkinson+Hyperlegible:wght@400;700",
        palette=[("Papier", "#F7F5F1"), ("Surface", "#FFFEFC"), ("Ardoise", "#2E4A63"), ("Ardoise douce", "#E3EAF0"), ("Abricot", "#E8946E"), ("Ambre", "#F8E7C9"), ("Urgence", "#C62828")],
        typo="Titres et texte : Atkinson Hyperlegible · Texte 18 px",
        css=r'''
:root{--font:"Atkinson Hyperlegible",system-ui,sans-serif;--font-title:"Atkinson Hyperlegible",system-ui,sans-serif;--title-weight:700;--title-track:-.02em;
--page:#ECE8E1;--bg:#F7F5F1;--surface:#FFFEFC;--nav-bg:#F7F5F1;--text:#1C2A36;--text-2:#56636F;--line:#E2DDD4;
--primary:#2E4A63;--primary-soft:#E3EAF0;--on-primary:#fff;--accent:#E8946E;--heart-1:#F1B092;--heart-2:#E2805A;
--urgent:#B3261E;--urgent-soft:#FBE8E5;--amber-soft:#F8E7C9;--amber-ink:#76480A;
--tint-1:#E3EAF0;--tint-1-ink:#2E4A63;--tint-2:#FBE6DB;--tint-2-ink:#94482B;--tint-3:#E6EEE8;--tint-3-ink:#355E48;
--action-bg:var(--surface);--avatar-bg:#FBE6DB;--bubble-bot:#FFFEFC;--bubble-me:#E3EAF0;--bubble-me-ink:#1C2A36;--chip-line:#CBD5DE;
--paper:#FFFEFC;--grid-1:#F3E9E2;--grid-2:#E9D5C8;--trace:#1C2A36;
--r-btn:16px;--r-lg:16px;--r-xl:20px;--r-bubble:18px;--measure-page:1120px;
--shadow:0 1px 0 var(--line),0 12px 32px -24px rgba(30,40,50,.25);--shadow-sm:0 0 0 1px var(--line);--shadow-btn:none}
[data-theme=dark]{--page:#09131F;--bg:#0E1A28;--surface:#152436;--nav-bg:#0E1A28;--text:#ECF0F4;--text-2:#A9B5C1;--line:#24364A;
--primary:#A8C4DE;--primary-soft:#1F3349;--on-primary:#0E1A28;--accent:#F0A988;--urgent:#FF8A80;--urgent-soft:#3A2026;--amber-soft:#3A2E1B;--amber-ink:#F4CF90;
--tint-1:#1F3349;--tint-1-ink:#B7CDE3;--tint-2:#3A2A26;--tint-2-ink:#F3B9A0;--tint-3:#1E3329;--tint-3-ink:#A9D3BA;
--avatar-bg:#3A2A26;--bubble-bot:#152436;--bubble-me:#1F3349;--bubble-me-ink:#ECF0F4;--chip-line:#2C4258;
--paper:#132233;--grid-1:#1A2D42;--grid-2:#233B55;--trace:#DCE6F0}
.greet{font-size:38px}
@container (min-width: 900px){.greet{font-size:56px}.result-sentence{font-size:42px}}
.eyebrow{text-transform:uppercase;letter-spacing:.08em;font-size:14px;font-weight:700;color:#97512F}
[data-theme=dark] .eyebrow{color:var(--accent)}
.action-card{border-radius:var(--r-xl);border-left:6px solid var(--accent);box-shadow:var(--shadow-sm)}
.heart-illu{width:120px}
@container (min-width: 900px){.action-card{grid-template-columns:1fr 200px}.action-illu{order:2}.heart-illu{width:170px}}
/* listes groupées : filets fins au lieu de cartes */
.tiles,.shortcuts{gap:0;border-radius:var(--r-lg);background:var(--surface);box-shadow:var(--shadow-sm);overflow:hidden}
.tile,.shortcut{border-radius:0;box-shadow:none;background:transparent;border-bottom:1px solid var(--line)}
.tile:last-child,.shortcuts li:last-child .shortcut{border-bottom:0}
@container (min-width: 900px){
  .tiles,.shortcuts{gap:0}
  .tile{border-bottom:0;border-right:1px solid var(--line);padding:24px 26px}
  .tile:last-child{border-right:0}
  .shortcuts li .shortcut{border-bottom:0;border-right:1px solid var(--line)}
  .shortcuts li:last-child .shortcut{border-right:0}
  .tile strong{font-size:22px}
}
.tile-ic,.sc-ic{border-radius:12px}
.bloc-title{text-transform:uppercase;letter-spacing:.08em;font-size:14px;color:var(--text-2)}
.nav{background:var(--nav-bg)}
@container (min-width: 900px){
  .nav{width:240px;border-right:1px solid var(--line)}
  .nav-item{border-radius:12px;font-weight:700}
  .nav-item.is-active{background:var(--surface);box-shadow:var(--shadow-sm)}
}
.urg{background:transparent;border:1.5px solid currentColor;border-radius:14px}
.chat-head{border-bottom:1px solid var(--line)}
.msg{max-width:100%}.msg.bot{align-items:flex-start}.msg.bot p{background:transparent;box-shadow:none;padding:4px 0 0;font-size:19px}
.msgs{gap:26px}.msg.me p{border-radius:16px}
.typing p{padding:12px 0}
.chip{border-radius:14px}
.composer{border-radius:20px;box-shadow:var(--shadow-sm)}
.mic,.send{border-radius:14px}
.status{border-radius:12px}
.num{border-radius:10px;background:transparent;border:1.5px solid var(--line);font-size:18px}
.todo{border-top:6px solid var(--amber-soft)}
.fold{box-shadow:none;border-top:1px solid var(--line);border-radius:0;background:transparent;margin-top:0}
.fold summary{padding:0 4px}
''',
    ),
]

JS = r'''
function chemin(w,h,n){const base=h*0.58,pas=w/n;let d=`M0 ${base}`;
 for(let i=0;i<n;i++){const x=i*pas,a=pas;
  d+=` L${x+a*.10} ${base} Q${x+a*.16} ${base-h*.07} ${x+a*.22} ${base} L${x+a*.30} ${base} L${x+a*.33} ${base+h*.05} L${x+a*.37} ${base-h*.45} L${x+a*.41} ${base+h*.13} L${x+a*.44} ${base} L${x+a*.55} ${base-h*.015} Q${x+a*.66} ${base-h*.16} ${x+a*.76} ${base} L${x+a} ${base}`}
 return d}
document.querySelectorAll('svg.ecg').forEach(s=>{const w=1000,h=220;let g='';
 for(let x=0;x<=w;x+=10)g+=`<line class="${x%50?'g1':'g2'}" x1="${x}" y1="0" x2="${x}" y2="${h}"/>`;
 for(let y=0;y<=h;y+=10)g+=`<line class="${y%50?'g1':'g2'}" x1="0" y1="${y}" x2="${w}" y2="${y}"/>`;
 s.innerHTML=g+`<path class="tr" d="${chemin(w,h,12)}"/>`});
const b=document.querySelector('.themebtn');
b.addEventListener('click',()=>{const r=document.documentElement,s=r.dataset.theme==='dark';r.dataset.theme=s?'':'dark';b.querySelector('span').textContent=s?'Voir en mode sombre':'Voir en mode clair'});
'''

for D in DIRECTIONS:
    rangees = []
    for k, (ecran, actif, titre, contenu, libelle) in enumerate(ECRANS):
        rangees.append(f'''<section class="rangee"><h2>{libelle}</h2><div class="devices">
  <div><p class="dev-label">Ordinateur · 1280 px (affiché à 74 %)</p><div class="device ordi">{app(actif, titre, contenu, ecran, f"o{k}")}</div></div>
  <div><p class="dev-label">Mobile · 390 px</p><div class="device mobile">{app(actif, titre, contenu, ecran, f"m{k}")}</div></div>
</div></section>''')
    sw = "".join(f'<div class="sw"><i style="background:{c}"></i>{n}<br>{c}</div>' for n, c in D["palette"])
    html = f'''<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CorIA · Direction {D["nom"]}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?{D["polices"]}&display=swap" rel="stylesheet">
<style>{BASE_CSS}{D["css"]}</style></head>
<body><div class="planche">
<header class="planche-head"><div><span class="kicker">CorIA · direction de design</span><h1>{D["nom"]}</h1><p class="intent">{D["intention"]}</p></div>
<div><div class="swatches">{sw}</div><p class="type">{D["typo"]} · Rouge franc réservé à l'urgence 190 · Résultat anormal en ambre « À vérifier avec un médecin ».</p>
<button class="themebtn" type="button">{ic("moon")}<span>Voir en mode sombre</span></button></div></header>
{"".join(rangees)}
</div><script>{JS}</script></body></html>'''
    (OUT / D["fichier"]).write_text(html, encoding="utf-8")
    print("écrit", D["fichier"], len(html))

# page d'index
liens = "".join(f'<li><a href="{D["fichier"]}"><strong>{D["nom"]}</strong></a><p>{D["intention"]}</p></li>' for D in DIRECTIONS)
(OUT / "index.html").write_text(f'''<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>CorIA · trois directions</title>
<style>body{{font:18px/1.6 system-ui,sans-serif;background:#F6F2EC;color:#22312E;max-width:820px;margin:48px auto;padding:0 24px}}li{{margin-bottom:28px}}a{{color:#2F6B63;font-size:22px}}</style></head>
<body><h1>CorIA : trois directions de design</h1><ul>{liens}</ul></body></html>''', encoding="utf-8")
