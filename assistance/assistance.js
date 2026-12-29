// Page Assistance. L'API et les droits sont dans site15-bot (assistanceRoutes.js).
//   /assistance/              choix de l'équipe
//   /assistance/?sujet=cle    nouvelle conversation (aussi au retour de connexion)
//   /assistance/?equipe=1     demandes reçues par l'équipe (&console=1 : intégrée à /admin/)
//   /assistance/?ticket=id    conversation, côté joueur ou côté équipe
(function () {
  'use strict';
  const API = 'https://site15-bot.onrender.com';
  const TOKEN_KEY = 'vs_token';
  const IMG = '/ressources/';
  const EMBED = new URLSearchParams(location.search).get('console') === '1';
  if (EMBED) document.documentElement.classList.add('embed');

  // Les clés des sujets doivent rester les mêmes que dans assistanceService.js.
  const TEAMS = {
    rh: { name: 'Direction RH', img: 'perso-femme-960.webp', fx: '-62%', fy: '0%', text: 'Candidatures, absences et problèmes avec un membre du staff.',
      subjects: { candidature: ['Ma candidature', 'Où en est ma candidature ?', "J'ai changé d'avis sur le poste"], staff: ['Un problème avec le staff', "Un membre du staff m'a manqué de respect", 'Je pense à un abus de pouvoir'], absence: ['Absence ou départ', 'Je serai absent la semaine prochaine', 'Je souhaite quitter le staff'], autre_rh: ['Autre question'] } },
    moderation: { name: 'Modération', img: 'renders/securite.webp', fx: '-52%', fy: '-4%', text: "Un joueur qui gâche la partie, une sanction que vous ne comprenez pas.",
      subjects: { joueur: ['Signaler un joueur', 'Un joueur ne respecte pas le règlement', "J'ai une vidéo de la scène"], sanction: ['Contester une sanction', "J'ai été banni sans explication", 'La sanction ne correspond pas aux faits'], autre_moderation: ['Autre question'] } },
    animation: { name: 'Animation', img: 'renders/classe-d.webp', fx: '-54%', fy: '-4%', text: 'Vos idées de scénario et les questions sur les sessions.',
      subjects: { evenement: ['Proposer un événement', "J'ai une idée de scénario"], session: ['Une question sur une session', 'Quand a lieu la prochaine session ?'], autre_animation: ['Autre question'] } },
    support: { name: 'Support technique', img: 'renders/dist.webp', fx: '-52%', fy: '-4%', text: 'Un bug en jeu, un compte qui ne se lie pas, une page qui bloque.',
      subjects: { bug: ['Un bug dans le jeu', 'Je suis bloqué dans le décor', 'Le jeu se ferme tout seul'], compte: ['Connexion ou compte lié', "Mon compte Roblox ne se lie pas"], site: ['Un problème sur le site', "Une page ne s'affiche pas"], autre_support: ['Autre question'] } },
  };
  const TEAM_OF = {};
  Object.entries(TEAMS).forEach(([k, t]) => Object.keys(t.subjects).forEach((s) => { TEAM_OF[s] = k; }));
  const subjectName = (s) => (TEAM_OF[s] ? TEAMS[TEAM_OF[s]].subjects[s][0] : 'Demande');
  const STATUS = [['recu', 'Reçu'], ['cours', 'En cours'], ['clos', 'Clos']];
  const ERRORS = {
    too_fast: 'Vous envoyez trop de messages. Attendez une minute, puis réessayez.',
    too_many_open: "Vous avez déjà 3 conversations ouvertes. Continuez l'une d'elles, ou attendez qu'elle soit close.",
    closed: 'Cette conversation vient d\'être close. Votre message n\'est pas parti.',
    ticket_full: 'Cette conversation est trop longue. Ouvrez-en une nouvelle.',
    message_too_long: 'Votre message dépasse 2 000 caractères.',
    not_found: "Cette conversation n'existe pas, ou votre compte n'y a pas accès.",
    network: "Le serveur ne répond pas. Votre texte est gardé, réessayez dans un instant.",
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const arrow = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  const backIcon = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const face = (k) => { const t = TEAMS[k]; return `<div class="face" data-team="${k}" style="--fx:${t.fx};--fy:${t.fy}"><img src="${IMG}${t.img}" alt=""></div>`; };
  const token = () => { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } };
  const linkify = (s) => esc(s).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u}</a>`);
  function when(ms) {
    const d = new Date(ms);
    const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}, ${time}`;
  }

  async function api(path, body, full) {
    let res;
    try {
      res = await fetch(full ? `${API}${path}` : `${API}/api/assistance/tickets${path}`, {
        method: full || (body ? 'POST' : 'GET'),
        headers: { Authorization: `Bearer ${token()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) { throw Object.assign(new Error('network'), { code: 'network' }); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'network'), { code: data.error || 'network', status: res.status });
    return data;
  }

  let open = 'rh';      // panneau ouvert sur l'accueil
  let subject = null;   // sujet d'une nouvelle conversation
  let ticket = null;    // conversation affichée
  let role = 'player';
  let mine = [];
  let staffOf = [];
  let owner = false;     // peut supprimer un ticket ; ne lit pas ceux des autres équipes
  let inbox = null;
  let filter = 'recu';
  let shown = 0;        // messages déjà affichés, pour n'animer que les nouveaux
  let busy = false;
  let nav = 0;          // ignore une réponse arrivée après un changement de vue

  // ---------- Accueil ----------
  function teamsView() {
    $('teams').innerHTML = Object.entries(TEAMS).map(([k, t]) => `<article class="team" data-team="${k}"><img src="${IMG}${t.img}" alt=""><button type="button" data-open="${k}"><h2>${t.name}</h2><p>${t.text}</p></button></article>`).join('');
    expand(open);
  }
  function expand(k) {
    open = k;
    document.querySelectorAll('.team').forEach((el) => {
      const on = el.dataset.team === k;
      el.classList.toggle('open', on);
      el.querySelector('[data-open]').setAttribute('aria-expanded', String(on));
      const old = el.querySelector('.topics');
      if (!on && old) old.remove();
      if (on && !old) el.insertAdjacentHTML('beforeend', `<div class="topics">${Object.entries(TEAMS[k].subjects).map(([s, v]) => `<button type="button" data-subject="${s}">${v[0]}${arrow}</button>`).join('')}</div>`);
    });
  }
  function homeExtras() {
    $('mine').hidden = !mine.length;
    $('mine').innerHTML = mine.map((t) => `<button type="button" data-ticket="${esc(t.id)}" data-team="${esc(t.team)}">${TEAMS[t.team] ? face(t.team) : ''}<strong>${esc(subjectName(t.subject))}</strong><span>${t.status === 'clos' ? 'Close. ' : ''}${esc(t.last)}</span>${t.unread ? '<b class="new">Réponse</b>' : ''}</button>`).join('');
    $('to-staff').hidden = !staffOf.length && !owner;
    const n = (inbox || []).filter((t) => t.status === 'recu').length;
    $('staff-n').hidden = !n; $('staff-n').textContent = n;
  }

  // ---------- Conversation ----------
  function sceneView() {
    const k = ticket ? ticket.team : TEAM_OF[subject];
    const t = TEAMS[k];
    $('chat').dataset.team = k;
    const at = ticket ? STATUS.findIndex((s) => s[0] === ticket.status) : -1;
    const html = `<img src="${IMG}${t.img}" alt=""><button class="back" type="button" data-home>${backIcon}Toutes les équipes</button><h1>${t.name}</h1><p>${esc(subjectName(ticket ? ticket.subject : subject))}</p>${ticket ? `<ol class="steps">${STATUS.map((s, i) => `<li class="${i <= at ? 'ok' : ''} ${i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}>${s[1]}</li>`).join('')}</ol>` : ''}`;
    if ($('scene').dataset.key !== k + at + (ticket ? ticket.subject : subject)) { $('scene').innerHTML = html; $('scene').dataset.key = k + at + (ticket ? ticket.subject : subject); }
  }
  function threadView(force) {
    const el = $('thread');
    if (ticket && role === 'owner') {
      el.innerHTML = `<div class="start"><h2>Conversation réservée</h2><p>Seuls le joueur et l'équipe ${TEAMS[ticket.team].name} lisent ces messages. En tant que owner, vous pouvez supprimer le ticket.</p></div>`;
      shown = 0;
      return;
    }
    if (!ticket) {
      const s = TEAMS[TEAM_OF[subject]].subjects[subject];
      el.innerHTML = `<div class="start"><h2>${s.length > 1 ? 'Expliquez-nous.' : 'Quelle est votre question ?'}</h2><p>Donnez le plus de détails possible : date, pseudo, lien vers une capture ou une vidéo.</p>${s.slice(1).map((x) => `<button type="button" data-fill>${x}${arrow}</button>`).join('')}</div>`;
      shown = 0;
      return;
    }
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
    const team = TEAMS[ticket.team].name;
    let last = '';
    el.innerHTML = `<p class="sys">${role === 'player' ? `Seule l'équipe ${team} lit cette conversation.` : 'Le joueur voit le nom de l\'équipe, pas le vôtre.'}</p>` + ticket.messages.map((m, i) => {
      const fresh = shown && i >= shown ? ' fresh' : '';
      if (m.from === 'sys') { last = ''; return `<p class="sys">${esc(m.text)}</p>`; }
      const out = m.from === role;
      const label = last === m.from ? '' : `<span class="by${out ? ' out' : ''}">${out && role === 'player' ? 'Vous' : m.from === 'player' ? esc(ticket.username || 'Joueur') : team}, ${when(m.at)}</span>`;
      last = m.from;
      return `${label}<div class="m ${out ? 'out' : 'in'}${fresh}">${linkify(m.text)}</div>`;
    }).join('') + (ticket.status === 'clos' ? '<p class="sys">Conversation close.</p>' : '');
    shown = ticket.messages.length;
    if (near || force) el.scrollTop = el.scrollHeight;
  }
  function footView() {
    const foot = $('foot');
    const logged = !!token();
    const closed = ticket && ticket.status === 'clos';
    const locked = logged && role === 'owner' && !!ticket;
    $('comp').hidden = !logged || closed || locked;
    foot.hidden = locked || (logged && !closed);
    if (!logged) {
      const back = `/assistance/${subject ? `?sujet=${subject}` : location.search}`;
      foot.innerHTML = `<span>Connectez-vous pour envoyer votre message et recevoir la réponse.</span><a class="t-btn" href="${API}/auth/discord/login?return_to=${encodeURIComponent(back)}">Se connecter avec Discord</a>`;
    } else if (closed) {
      foot.innerHTML = role === 'player' ? '<span>Cette conversation est close.</span><button class="t-btn" type="button" data-home>Nouvelle demande</button>' : '<span>Cette conversation est close.</span><button class="t-btn line" type="button" data-status="cours">Rouvrir</button>';
    }
  }
  function error(code) {
    $('err').hidden = !code;
    if (code) $('err').textContent = ERRORS[code] || "Une erreur est survenue. Votre texte est gardé, réessayez dans un instant.";
  }

  // ---------- Côté équipe ----------
  function staffView() {
    const list = inbox || [];
    $('seg').innerHTML = [['recu', 'À traiter'], ['cours', 'En cours'], ['clos', 'Closes']].map(([k, n]) => `<button type="button" data-filter="${k}" aria-pressed="${filter === k}">${n} (${list.filter((t) => t.status === k).length})</button>`).join('');
    const rows = list.filter((t) => t.status === filter);
    const html = rows.map((t) => `<button type="button" class="item" data-ticket="${esc(t.id)}" data-team="${esc(t.team)}" aria-current="${!!ticket && ticket.id === t.id}">${face(t.team)}<strong>${esc(t.username)}</strong><time>${when(t.updatedAt)}</time><span>${esc(subjectName(t.subject))}</span>${t.unread ? '<b class="new">Nouveau</b>' : ''}</button>`).join('')
      || `<p class="none">${inbox ? 'Aucune demande ici.' : 'Chargement des demandes.'}</p>`;
    if ($('items').innerHTML !== html) $('items').innerHTML = html;
    $('staff').classList.toggle('reading', !!ticket);
    const top = $('desk-top');
    top.hidden = !ticket;
    if (ticket) {
      top.dataset.team = ticket.team; $('talk').dataset.team = ticket.team;
      const key = ticket.id + ticket.status + ticket.team + role + owner;
      if (top.dataset.key !== key) {
        top.dataset.key = key;
        top.innerHTML = `<button class="back only-m" type="button" data-inbox aria-label="Retour aux demandes">${backIcon}</button><div><h2>${esc(ticket.username)}</h2><p>${esc(subjectName(ticket.subject))}. ID Discord ${esc(ticket.discordId)}</p></div>
          ${role === 'owner' ? '' : `<select id="move" aria-label="Transmettre à une autre équipe"><option value="">Transmettre à</option>${Object.entries(TEAMS).filter(([k]) => k !== ticket.team).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('')}</select>`}
          ${role === 'owner' ? '' : ticket.status === 'recu' ? '<button class="t-btn" type="button" data-status="cours">Prendre en charge</button>' : ''}${role !== 'owner' && ticket.status !== 'clos' ? '<button class="t-btn line" type="button" data-status="clos">Clore</button>' : ''}${owner ? '<button class="t-btn line danger" type="button" data-del="ask">Supprimer</button>' : ''}`;
      }
    }
  }

  // ---------- Affichage ----------
  function show(view) {
    ['home', 'chat', 'staff'].forEach((v) => { $(v).hidden = v !== view; });
    const slot = view === 'staff' ? $('desk-talk') : $('chat');
    if ($('talk').parentNode !== slot) slot.append($('talk'));
    $('talk').hidden = view === 'staff' && !ticket;
    let none = $('desk-talk').querySelector('.none');
    if (!none) { none = document.createElement('p'); none.className = 'none'; none.textContent = 'Choisissez une demande dans la liste.'; $('desk-talk').prepend(none); }
    none.hidden = !!ticket;
  }
  const current = () => ['home', 'chat', 'staff'].find((v) => !$(v).hidden);
  function paint(force) {
    if (ticket && role !== 'player') { show('staff'); staffView(); } else { delete $('talk').dataset.team; show('chat'); sceneView(); }
    threadView(force); footView();
  }
  const url = (q) => `/assistance/${EMBED ? `${q || '?equipe=1'}&console=1` : q || ''}`;
  function go(q, replace) {
    try { history[replace || EMBED ? 'replaceState' : 'pushState']({}, '', url(q)); } catch (e) { /* aperçu hors ligne */ }
  }
  function home(push) {
    nav += 1; ticket = null; subject = null; error();
    if (push) go('');
    show('home'); homeExtras(); refresh();
  }
  function compose(s, push) {
    nav += 1; ticket = null; role = 'player'; subject = s; error();
    if (push) go(`?sujet=${s}`);
    paint(true); scrollTo(0, 0);
    if (!$('comp').hidden && matchMedia('(hover:hover)').matches) $('text').focus();
  }
  function staffHome(push) {
    nav += 1; ticket = null; subject = null; error();
    if (push) go('?equipe=1');
    show('staff'); staffView(); refresh();
  }
  async function load(id, push, manage) {
    const n = (nav += 1);
    if (push) go(`?ticket=${encodeURIComponent(id)}`);
    error();
    try {
      const data = await api(`/${encodeURIComponent(id)}${manage ? '?equipe=1' : ''}`);
      if (n !== nav) return;
      owner = !!data.owner;
      const changed = !ticket || ticket.id !== data.ticket.id;
      ticket = data.ticket; role = data.role; subject = null;
      if (changed) { shown = 0; $('text').value = ''; fit(); }
      [mine, inbox || []].forEach((l) => l.forEach((t) => { if (t.id === id) t.unread = false; }));
      if (role !== 'player') filter = ticket.status;
      paint(true);
      if (role !== 'player' && !inbox) refresh();
    } catch (e) {
      if (n !== nav) return;
      if (e.status === 401) { expired(); return; }
      if (EMBED) { staffHome(); return; }
      ticket = null; show('home'); homeExtras(); notice(ERRORS[e.code] || ERRORS.network);
    }
  }
  function notice(text) {
    const p = document.createElement('p'); p.className = 'err'; p.setAttribute('role', 'alert'); p.textContent = text;
    $('home').querySelectorAll('.err').forEach((e) => e.remove()); $('home').prepend(p);
  }
  function expired() {
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignoré */ }
    mine = []; staffOf = []; owner = false;
    if (subject) footView(); else loginWall();
  }
  // Lien reçu en MP alors qu'on n'est pas connecté : on revient dessus après la connexion.
  function loginWall() {
    show('home'); homeExtras();
    notice('Connectez-vous avec Discord pour ouvrir cette conversation. ');
    const a = document.createElement('a'); a.style.textDecoration = 'underline'; a.textContent = 'Se connecter';
    a.href = `${API}/auth/discord/login?return_to=${encodeURIComponent(url(location.search))}`;
    $('home').querySelector('.err').append(a);
  }

  // ---------- Données ----------
  async function refresh() {
    if (!token()) return;
    try {
      const data = await api('');
      mine = data.tickets; staffOf = data.staffOf; owner = !!data.owner;
      if (staffOf.length || owner) inbox = (await api('?equipe=1')).tickets;
    } catch (e) { if (e.status === 401 && current() === 'home') { mine = []; staffOf = []; } else if (e.status !== 401) console.error('Assistance :', e); }
    if (current() === 'home') homeExtras();
    if (current() === 'staff') staffView();
  }
  async function poll() {
    if (document.hidden || busy || !token() || !ticket) return;
    const n = nav; const id = ticket.id;
    try {
      const data = await api(`/${encodeURIComponent(id)}${role === 'owner' ? '?equipe=1' : ''}`);
      if (n !== nav || busy || !ticket || ticket.id !== id) return;
      if (data.ticket.updatedAt !== ticket.updatedAt) { ticket = data.ticket; paint(); }
    } catch (e) {
      if (n === nav && e.code === 'not_found') { if (role !== 'player') staffHome(true); else { home(true); notice("Cette conversation a été supprimée."); } }
    }
  }
  setInterval(poll, 5000);
  setInterval(async () => {
    if (document.hidden || !token() || (!staffOf.length && !owner) || current() !== 'staff') return;
    try { inbox = (await api('?equipe=1')).tickets; if (current() === 'staff') staffView(); } catch (e) { /* prochain essai */ }
  }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

  function fit() { const t = $('text'); t.style.height = ''; t.style.height = `${Math.min(190, Math.max(68, t.scrollHeight))}px`; }
  async function act(fn) {
    if (busy) return;
    busy = true; $('send').disabled = true; error();
    const n = nav;
    try { await fn(n); } catch (e) {
      if (e.status === 401) expired(); else if (n === nav) error(e.code);
    }
    busy = false; $('send').disabled = false;
  }
  $('comp').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('text').value.trim();
    if (!text) { $('text').focus(); return; }
    act(async (n) => {
      const data = ticket ? await api(`/${encodeURIComponent(ticket.id)}/messages`, { text }) : await api('', { subject, text });
      if (n !== nav) return;
      const created = !ticket;
      if ($('text').value.trim() === text) { $('text').value = ''; fit(); }
      ticket = data.ticket; role = data.role; subject = null;
      if (created) go(`?ticket=${encodeURIComponent(ticket.id)}`, true);
      if (role === 'staff') filter = ticket.status;
      paint(true);
      if (role === 'staff') refresh();
    });
  });
  $('text').addEventListener('input', fit);
  $('text').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); $('comp').requestSubmit(); }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id !== 'move' || !e.target.value) return;
    const team = e.target.value;
    act(async () => {
      await api(`/${encodeURIComponent(ticket.id)}/team`, { team });
      if (staffOf.includes(team)) { await load(ticket.id); refresh(); } else staffHome(true);
    });
    e.target.value = '';
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('main button');
    if (!b) return;
    const d = b.dataset;
    if (d.open) expand(d.open);
    else if (d.subject) compose(d.subject, true);
    else if (d.del === 'ask') {
      $('del-p').textContent = `Ticket de ${ticket.username}, « ${subjectName(ticket.subject)} ». Les messages seront effacés pour le joueur aussi. C'est définitif.`;
      $('del').showModal();
    } else if (d.del === 'no') $('del').close();
    else if (d.del === 'yes') {
      $('del').close();
      const id = ticket.id;
      act(async (n) => {
        await api(`/api/admin/assistance/${encodeURIComponent(id)}`, null, 'DELETE');
        inbox = (inbox || []).filter((t) => t.id !== id);
        if (n === nav) staffHome(true);
      });
    } else if (d.ticket) load(d.ticket, true, !!b.closest('#items'));
    else if ('home' in d) home(true);
    else if ('inbox' in d) staffHome(true);
    else if ('fill' in d) { if (token()) { $('text').value = b.textContent; fit(); $('text').focus(); } else footView(); }
    else if (d.filter) { filter = d.filter; staffView(); }
    else if (b.id === 'to-staff') staffHome(true);
    else if (d.status) act(async (n) => {
      const data = await api(`/${encodeURIComponent(ticket.id)}/status`, { status: d.status });
      if (n !== nav) return;
      ticket = data.ticket; filter = ticket.status; paint(true); refresh();
    });
  });

  function route() {
    const q = new URLSearchParams(location.search);
    const s = q.get('sujet');
    if (q.get('ticket')) { if (token()) load(q.get('ticket')); else loginWall(); }
    else if (s && Object.prototype.hasOwnProperty.call(TEAM_OF, s)) { open = TEAM_OF[s]; expand(open); compose(s); refresh(); }
    else if (q.get('equipe') && token()) staffHome(); else home();
  }
  addEventListener('popstate', route);
  teamsView();
  route();
}());
