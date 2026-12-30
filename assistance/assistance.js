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
  // Questions fréquentes, affichées avant d'écrire. Seulement des réponses vérifiables sur le site.
  const FAQ = {
    candidature: [['Où suivre ma candidature ?', 'La page <a href="/postuler/">Postuler</a> indique où voir son avancement : reçue, en lecture, puis décision.']],
    joueur: [['Que faut-il envoyer ?', "Le pseudo du joueur, la date, l'heure et ce qu'il s'est passé. Joignez une capture avec le trombone, ou collez le lien d'une vidéo."], ['Un dessin interdit sur la Pixel War ?', "Sur la toile, touchez le dessin puis « Copier le lien », et collez ce lien dans votre message."]],
    sanction: [['Où voir mes sanctions ?', 'Votre historique est dans <a href="/account/">Mon compte</a>, une fois connecté avec Discord.'], ['Que disent les règles ?', 'Les règlements et les sanctions possibles sont dans les <a href="/cgu/">CGU</a>.']],
    session: [['Quand a lieu la prochaine session ?', 'Les dates annoncées sont sur la page <a href="/evenements/">Événements</a>.']],
    bug: [['Le jeu ou le site ne répond plus ?', 'La page <a href="/statut/">Statut</a> indique les pannes et les maintenances en cours.']],
    compte: [['Comment lier mon compte Roblox ?', 'Connectez-vous avec Discord, puis ouvrez <a href="/account/">Mon compte</a> : le lien Roblox se fait depuis cette page.']],
    site: [['Une panne est-elle en cours ?', 'La page <a href="/statut/">Statut</a> indique les pannes et les maintenances en cours.'], ['Pourquoi la Pixel War refuse mon compte ?', 'Votre compte Discord doit avoir au moins 30 jours.']],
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
    file_too_big: 'Un fichier dépasse 5 Mo. Pour une vidéo, envoyez plutôt un lien.',
    file_type: 'Ce type de fichier n\'est pas accepté. Envoyez une image (PNG, JPG, GIF, WebP), un PDF ou un fichier texte.',
    file_empty: 'Un des fichiers est vide ou illisible.',
    file_missing: 'Un fichier a expiré. Envoyez à nouveau votre message.',
    too_many_files: 'Vous pouvez joindre 4 fichiers par message.',
    ticket_files_full: 'Cette conversation contient déjà trop de fichiers. Envoyez plutôt un lien.',
    files_quota: 'Vous avez envoyé trop de fichiers aujourd\'hui. Envoyez plutôt un lien, ou réessayez demain.',
    file_load: 'Le fichier n\'a pas pu être ouvert. Réessayez dans un instant.',
    taken: "Un autre membre de l'équipe suit cette demande. Cliquez sur « Reprendre » pour répondre à sa place.",
    too_many_notes: 'Cette demande contient déjà 100 notes internes.',
    too_many_replies: 'Votre équipe a déjà 30 réponses prêtes. Supprimez-en une.',
    already_rated: 'Vous avez déjà noté cette conversation.',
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
  let owner = false;     // accès à toutes les équipes, et peut supprimer un ticket
  let inbox = null;
  let me = '';           // mon identifiant, donné par le bot côté équipe
  let noting = false;    // l'équipe écrit une note interne au lieu d'une réponse
  const readyOf = {};    // réponses prêtes, par équipe
  let filter = 'recu';
  let shown = 0;        // messages déjà affichés, pour n'animer que les nouveaux
  let busy = false;
  let nav = 0;          // ignore une réponse arrivée après un changement de vue

  // ---------- Pièces jointes ----------
  // Limites et types vérifiés aussi par le bot (assistanceFiles.js).
  const MAX_FILES = 4;
  const MAX_SIZE = 5 * 1024 * 1024;
  const weight = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} Ko` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`);
  let picked = [];          // à envoyer : { file, url, id }
  const blobs = new Map();  // fichiers reçus : id -> promesse de l'adresse locale

  // Photos : réencodées, ce qui retire aussi la position GPS. Grandes captures : réduites.
  async function shrink(file) {
    const jpeg = file.type === 'image/jpeg';
    if (!jpeg && !(/^image\/(png|webp)$/.test(file.type) && file.size > 1024 * 1024)) return file;
    try {
      const img = await createImageBitmap(file);
      const k = Math.min(1, 2560 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close();
      const type = jpeg ? 'image/jpeg' : 'image/webp';
      const out = await new Promise((r) => { c.toBlob(r, type, 0.88); });
      if (!out || out.type !== type || (!jpeg && out.size >= file.size)) return file;
      return new File([out], jpeg ? file.name : file.name.replace(/\.\w+$/, '') + '.webp', { type });
    } catch (e) { return file; }
  }
  function filesView() {
    $('files').hidden = !picked.length;
    $('files').innerHTML = picked.map((p, i) => `<li>${p.url ? `<img src="${p.url}" alt="">` : ''}<span>${esc(p.file.name)}, ${weight(p.file.size)}</span><button type="button" data-unfile="${i}" aria-label="Retirer ${esc(p.file.name)}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></li>`).join('');
  }
  function clearFiles(list) {
    const gone = list || picked;
    gone.forEach((p) => { if (p.url) URL.revokeObjectURL(p.url); });
    picked = picked.filter((p) => !gone.includes(p)); filesView();
  }
  async function addFiles(list) {
    if (busy || $('comp').hidden) return;
    const n = nav; let problem = null;
    error();
    for (const raw of list) {
      const image = /^image\/(png|jpeg|gif|webp)$/.test(raw.type);
      if (!image && raw.type !== 'application/pdf' && !/\.(txt|log)$/i.test(raw.name)) { problem = 'file_type'; continue; }
      const file = await shrink(raw);
      if (n !== nav) return;
      if (!file.size) { problem = 'file_empty'; continue; }
      if (file.size > MAX_SIZE) { problem = 'file_too_big'; continue; }
      if (picked.length >= MAX_FILES) { problem = 'too_many_files'; break; }
      picked.push({ file, url: image ? URL.createObjectURL(file) : null });
    }
    filesView(); if (problem) error(problem);
    $('text').focus();
  }
  async function upload(p) {
    let res;
    try {
      res = await fetch(`${API}/api/assistance/files?name=${encodeURIComponent(p.file.name)}`, { method: 'POST', headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/octet-stream' }, body: p.file });
    } catch (e) { throw Object.assign(new Error('network'), { code: 'network' }); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('upload'), { code: data.error || 'network', status: res.status });
    p.id = data.file.id;
  }
  function blobUrl(ticketId, f) {
    if (!blobs.has(f.id)) {
      blobs.set(f.id, (async () => {
        const res = await fetch(`${API}/api/assistance/tickets/${encodeURIComponent(ticketId)}/files/${encodeURIComponent(f.id)}`, { headers: { Authorization: `Bearer ${token()}` } });
        if (!res.ok) throw new Error('file');
        return URL.createObjectURL(new Blob([await res.arrayBuffer()], { type: f.mime }));
      })().catch((e) => { blobs.delete(f.id); throw e; }));
    }
    return blobs.get(f.id);
  }
  function dropBlobs() { blobs.forEach((p) => p.then((u) => URL.revokeObjectURL(u), () => {})); blobs.clear(); }
  const isPic = (f) => /^image\//.test(f.mime);
  const filesHtml = (list, out) => `<div class="pj ${out ? 'out' : ''}">${list.map((f) => (isPic(f) ? `<button type="button" class="pic" data-file="${esc(f.id)}" aria-label="Agrandir ${esc(f.name)}">Chargement</button>` : `<button type="button" class="doc" data-file="${esc(f.id)}"><b>${esc(f.name)}</b><span>${weight(f.size)}, télécharger</span></button>`)).join('')}</div>`;
  const fileOf = (id) => ticket && ticket.messages.flatMap((m) => m.files || []).find((f) => f.id === id);
  function loadPics() {
    const id = ticket.id;
    document.querySelectorAll('#thread .pic').forEach((b) => {
      const f = fileOf(b.dataset.file);
      blobUrl(id, f).then((u) => { const i = new Image(); i.alt = f.name; i.src = u; b.replaceChildren(i); }, () => { b.textContent = 'Image indisponible'; });
    });
  }
  function download(u, name) { const a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); }
  async function openFile(id) {
    const f = fileOf(id); if (!f) return;
    const n = nav;
    try {
      const u = await blobUrl(ticket.id, f);
      if (n !== nav) return;
      if (!isPic(f)) { download(u, f.name); return; }
      $('zoom-img').src = u; $('zoom-img').alt = f.name; $('zoom-dl').onclick = () => download(u, f.name);
      if (!$('zoom').open) $('zoom').showModal();
    } catch (e) { if (n === nav) error('file_load'); }
  }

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
  const held = () => !!(ticket && role === 'staff' && ticket.assignee && ticket.assignee.id !== me);
  const noteHtml = (m) => `<div class="note"><b>Note interne, ${esc(m.name)}, ${when(m.at)}</b>${linkify(m.text)}</div>`;
  function threadView(force) {
    const el = $('thread');
    if (ticket && role === 'owner') {
      el.innerHTML = `<div class="start"><h2>C'est votre propre ticket.</h2><p>Lisez-le et répondez-y depuis la page Assistance du site. Ici, vous pouvez le supprimer.</p></div>`;
      shown = 0;
      return;
    }
    if (!ticket) {
      const s = TEAMS[TEAM_OF[subject]].subjects[subject];
      const faq = FAQ[subject];
      el.innerHTML = `<div class="start">${faq ? `<div class="faq">${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>` : ''}<h2>${s.length > 1 ? 'Expliquez-nous.' : 'Quelle est votre question ?'}</h2><p>Donnez le plus de détails possible : date, pseudo, capture d'écran, lien vers une vidéo.</p>${s.slice(1).map((x) => `<button type="button" data-fill>${x}${arrow}</button>`).join('')}</div>`;
      shown = 0;
      return;
    }
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
    const team = TEAMS[ticket.team].name;
    let last = '';
    el.innerHTML = `<p class="sys">${role === 'player' ? `Seuls l'équipe ${team} et les responsables du studio peuvent lire cette conversation.` : 'Le joueur voit le nom de l\'équipe, pas le vôtre.'}</p>` + [...ticket.messages.map((m, i) => ({ ...m, i })), ...(ticket.notes || []).map((x) => ({ ...x, note: true }))].sort((a, b) => a.at - b.at).map((m) => {
      if (m.note) { last = ''; return noteHtml(m); }
      const { i } = m;
      const fresh = shown && i >= shown ? ' fresh' : '';
      if (m.from === 'sys') { last = ''; return `<p class="sys">${esc(m.text)}</p>`; }
      const out = m.from === role;
      const label = last === m.from ? '' : `<span class="by${out ? ' out' : ''}">${out && role === 'player' ? 'Vous' : m.from === 'player' ? esc(ticket.username || 'Joueur') : team}, ${when(m.at)}</span>`;
      last = m.from;
      return `${label}${m.text ? `<div class="m ${out ? 'out' : 'in'}${fresh}">${linkify(m.text)}</div>` : ''}${m.files ? filesHtml(m.files, out) : ''}`;
    }).join('') + (ticket.status === 'clos' ? '<p class="sys">Conversation close.</p>' : '');
    shown = ticket.messages.length;
    loadPics();
    if (near || force) el.scrollTop = el.scrollHeight;
  }
  function footView() {
    const foot = $('foot');
    const logged = !!token();
    const closed = ticket && ticket.status === 'clos';
    const locked = logged && role === 'owner' && !!ticket;
    $('comp').hidden = !logged || closed || locked;
    if ($('comp').hidden && picked.length) clearFiles();
    foot.hidden = locked || (logged && !closed);
    toolsView();
    if (!logged) {
      const back = `/assistance/${subject ? `?sujet=${subject}` : location.search}`;
      foot.innerHTML = `<span>Connectez-vous pour envoyer votre message et recevoir la réponse.</span><a class="t-btn" href="${API}/auth/discord/login?return_to=${encodeURIComponent(back)}">Se connecter avec Discord</a>`;
    } else if (closed) {
      foot.innerHTML = role === 'player' ? `${ticket.rating ? `<span>Conversation close. Merci pour votre note : ${ticket.rating} sur 5.</span>` : '<span>Cette conversation est close. Êtes-vous satisfait ? L\'équipe verra votre note, de 1 (non) à 5 (tout à fait).</span><div class="rate" role="group" aria-label="Votre note">' + [1, 2, 3, 4, 5].map((k) => `<button type="button" data-rate="${k}" aria-label="${k} sur 5">${k}</button>`).join('') + '</div>'}<button class="t-btn line" type="button" data-home>Nouvelle demande</button>` : '<span>Cette conversation est close.</span><button class="t-btn line" type="button" data-status="cours">Rouvrir</button>';
    }
  }
  function error(code) {
    $('err').hidden = !code;
    if (code) $('err').textContent = ERRORS[code] || "Une erreur est survenue. Votre texte est gardé, réessayez dans un instant.";
  }

  // ---------- Outils de l'équipe ----------
  function toolsView() {
    const on = !!ticket && role === 'staff' && !$('comp').hidden;
    if (!on) noting = false; else if (held()) noting = true;
    $('tools').hidden = !on;
    if (!on) closeReady();
    $('tools').querySelectorAll('[data-mode]').forEach((b) => { b.setAttribute('aria-pressed', String((b.dataset.mode === 'note') === noting)); });
    $('tools').querySelector('[data-mode=reply]').disabled = held();
    $('talk').classList.toggle('noting', noting);
    $('attach').hidden = noting;
    if (noting && picked.length) clearFiles();
    $('text').placeholder = held() ? `Demande suivie par ${ticket.assignee.name}. Vous pouvez laisser une note interne` : noting ? 'Note pour l\'équipe, le joueur ne la verra pas' : 'Écrivez votre message';
  }
  function closeReady() { $('ready').hidden = true; $('ready-btn').setAttribute('aria-expanded', 'false'); }
  const readyUrl = (rid) => `/api/assistance/equipes/${ticket.team}/reponses${rid ? `/${encodeURIComponent(rid)}` : ''}`;
  function readyView() {
    const list = readyOf[ticket.team] || [];
    $('ready').innerHTML = (list.length ? '' : '<p>Aucune réponse prête.</p>') + list.map((r) => `<div><button type="button" data-ready="${esc(r.id)}"><b>${esc(r.title)}</b><span>${esc(r.text)}</span></button><button type="button" data-ready-del="${esc(r.id)}">Supprimer</button></div>`).join('')
      + '<form id="ready-form"><input id="ready-title" maxlength="60" required autocomplete="off" aria-label="Titre de la nouvelle réponse prête" placeholder="Titre, pour enregistrer le texte écrit en bas"><button class="t-btn">Enregistrer</button></form>';
  }
  async function toggleReady() {
    if (!$('ready').hidden) { closeReady(); return; }
    const n = nav; const { team } = ticket;
    try { readyOf[team] = (await api(readyUrl(), null, 'GET')).replies; } catch (e) { if (n === nav) error(e.code); return; }
    if (n !== nav || !ticket || ticket.team !== team) return;
    readyView(); $('ready').hidden = false; $('ready-btn').setAttribute('aria-expanded', 'true');
  }
  function useReady(id) {
    const r = readyOf[ticket.team].find((x) => x.id === id); if (!r) return;
    const t = $('text'); const before = t.value.trimEnd();
    t.value = ((before ? `${before}\n` : '') + r.text.split('{joueur}').join(ticket.username)).slice(0, 2000);
    closeReady(); fit(); t.focus();
  }

  // ---------- Côté équipe ----------
  function staffView() {
    const list = inbox || [];
    $('seg').innerHTML = [['recu', 'À traiter'], ['cours', 'En cours'], ['clos', 'Closes']].map(([k, n]) => `<button type="button" data-filter="${k}" aria-pressed="${filter === k}">${n} (${list.filter((t) => t.status === k).length})</button>`).join('');
    const rated = list.filter((t) => t.rating);
    $('avg').hidden = !rated.length;
    if (rated.length) $('avg').textContent = `Satisfaction : ${(rated.reduce((s, t) => s + t.rating, 0) / rated.length).toFixed(1).replace('.', ',')} sur 5 (${rated.length} note${rated.length > 1 ? 's' : ''})`;
    const rows = list.filter((t) => t.status === filter);
    const html = rows.map((t) => `<button type="button" class="item" data-ticket="${esc(t.id)}" data-team="${esc(t.team)}" aria-current="${!!ticket && ticket.id === t.id}">${face(t.team)}<strong>${esc(t.username)}</strong><time>${when(t.updatedAt)}</time><span>${t.assignee ? `${t.assignee.id === me ? 'Vous' : esc(t.assignee.name)} : ` : ''}${esc(subjectName(t.subject))}</span>${t.unread ? '<b class="new">Nouveau</b>' : ''}</button>`).join('')
      || `<p class="none">${inbox ? 'Aucune demande ici.' : 'Chargement des demandes.'}</p>`;
    if ($('items').innerHTML !== html) $('items').innerHTML = html;
    $('staff').classList.toggle('reading', !!ticket);
    const top = $('desk-top');
    top.hidden = !ticket;
    if (ticket) {
      top.dataset.team = ticket.team; $('talk').dataset.team = ticket.team;
      const key = [ticket.id, ticket.status, ticket.team, role, owner, ticket.assignee && ticket.assignee.id, me, ticket.rating].join();
      if (top.dataset.key !== key) {
        top.dataset.key = key;
        top.innerHTML = `<button class="back only-m" type="button" data-inbox aria-label="Retour aux demandes">${backIcon}</button><div><h2>${esc(ticket.username)}</h2><p>${esc(subjectName(ticket.subject))}. ID Discord ${esc(ticket.discordId)}${ticket.assignee ? `. Suivi par ${ticket.assignee.id === me ? 'vous' : esc(ticket.assignee.name)}` : ''}${ticket.rating ? `. Note du joueur : ${ticket.rating} sur 5` : ''}</p></div>
          ${role === 'owner' ? '' : `<select id="move" aria-label="Transmettre à une autre équipe"><option value="">Transmettre à</option>${Object.entries(TEAMS).filter(([k]) => k !== ticket.team).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('')}</select>`}
          ${role === 'owner' ? '' : ticket.status === 'recu' ? '<button class="t-btn" type="button" data-status="cours">Prendre en charge</button>' : held() && ticket.status === 'cours' ? '<button class="t-btn" type="button" data-status="cours" data-force="1">Reprendre</button>' : ''}${role !== 'owner' && ticket.status !== 'clos' ? '<button class="t-btn line" type="button" data-status="clos">Clore</button>' : ''}${owner ? '<button class="t-btn line danger" type="button" data-del="ask">Supprimer</button>' : ''}`;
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
    nav += 1; clearFiles(); dropBlobs(); ticket = null; subject = null; error();
    if (push) go('');
    show('home'); homeExtras(); refresh();
  }
  function compose(s, push) {
    nav += 1; clearFiles(); dropBlobs(); ticket = null; role = 'player'; subject = s; error();
    if (push) go(`?sujet=${s}`);
    paint(true); scrollTo(0, 0);
    if (!$('comp').hidden && matchMedia('(hover:hover)').matches) $('text').focus();
  }
  function staffHome(push) {
    nav += 1; clearFiles(); dropBlobs(); ticket = null; subject = null; error();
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
      owner = !!data.owner; me = data.me || me;
      const changed = !ticket || ticket.id !== data.ticket.id;
      ticket = data.ticket; role = data.role; subject = null;
      if (changed) { noting = false; closeReady(); clearFiles(); dropBlobs(); shown = 0; $('text').value = ''; fit(); }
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
      if (staffOf.length || owner) { const d = await api('?equipe=1'); inbox = d.tickets; me = d.me || me; }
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
    busy = true; $('send').disabled = $('attach').disabled = true; error();
    const n = nav;
    try { await fn(n); } catch (e) {
      if (e.status === 401) expired(); else if (n === nav) error(e.code);
      if (e.code === 'taken') setTimeout(poll, 0);
    }
    busy = false; $('send').disabled = $('attach').disabled = false;
  }
  $('comp').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('text').value.trim();
    if (!text && !picked.length) { $('text').focus(); return; }
    if (noting) {
      act(async (n) => {
        const data = await api(`/${encodeURIComponent(ticket.id)}/notes`, { text });
        if (n !== nav) return;
        if ($('text').value.trim() === text) { $('text').value = ''; fit(); }
        ticket = data.ticket; noting = false; paint(true); refresh();
      });
      return;
    }
    act(async (n) => {
      const target = ticket; const topic = subject; const sent = picked.slice();
      for (const p of sent) if (!p.id) await upload(p);
      if (n !== nav) return; // conversation quittée pendant l'envoi
      const body = { text, ...(sent.length ? { files: sent.map((p) => p.id) } : {}) };
      let data;
      try { data = target ? await api(`/${encodeURIComponent(target.id)}/messages`, body) : await api('', { subject: topic, ...body }); } catch (err) {
        if (err.code === 'file_missing') sent.forEach((p) => { p.id = null; }); // renvoyés au prochain essai
        throw err;
      }
      if (n !== nav) return;
      const created = !ticket;
      clearFiles(sent);
      if ($('text').value.trim() === text) { $('text').value = ''; fit(); }
      ticket = data.ticket; role = data.role; me = data.me || me; subject = null;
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

  $('ready').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('text').value.trim(); const title = $('ready-title').value.trim();
    if (!text) { $('err').hidden = false; $('err').textContent = 'Écrivez d\'abord le texte de la réponse dans le champ du bas.'; $('text').focus(); return; }
    act(async (n) => { const { team } = ticket; readyOf[team] = (await api(readyUrl(), { title, text }, 'POST')).replies; if (n === nav) readyView(); });
  });
  $('attach').addEventListener('click', () => $('pick').click());
  $('pick').addEventListener('change', () => { const l = [...$('pick').files]; $('pick').value = ''; addFiles(l); });
  $('text').addEventListener('paste', (e) => { const l = [...e.clipboardData.files]; if (l.length) { e.preventDefault(); addFiles(l); } });
  const dragged = (e) => [...e.dataTransfer.types].includes('Files');
  addEventListener('dragover', (e) => { if (dragged(e)) { e.preventDefault(); $('talk').classList.toggle('drop', $('talk').contains(e.target) && !$('comp').hidden); } });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('talk').classList.remove('drop'); });
  addEventListener('drop', (e) => { $('talk').classList.remove('drop'); if (dragged(e)) { e.preventDefault(); if ($('talk').contains(e.target)) addFiles([...e.dataTransfer.files]); } });
  $('zoom-no').addEventListener('click', () => $('zoom').close());
  $('zoom').addEventListener('click', (e) => { if (e.target === $('zoom')) $('zoom').close(); });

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
    if (d.mode) { noting = d.mode === 'note'; toolsView(); $('text').focus(); }
    else if ('toggleReady' in d) toggleReady();
    else if (d.ready) useReady(d.ready);
    else if (d.readyDel) {
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Confirmer'; return; }
      act(async (n) => { const { team } = ticket; readyOf[team] = (await api(readyUrl(d.readyDel), null, 'DELETE')).replies; if (n === nav) readyView(); });
    } else if (d.rate) act(async (n) => {
      const data = await api(`/${encodeURIComponent(ticket.id)}/rating`, { note: +d.rate });
      if (n === nav) { ticket = data.ticket; paint(true); }
    });
    else if (d.file) openFile(d.file);
    else if (d.unfile) { if (!busy) clearFiles([picked[+d.unfile]]); }
    else if (d.open) expand(d.open);
    else if (d.subject) compose(d.subject, true);
    else if (d.del === 'ask') {
      $('del-p').textContent = `Ticket de ${ticket.username}, « ${subjectName(ticket.subject)} ». Les messages et les fichiers seront effacés pour le joueur aussi. C'est définitif.`;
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
      const data = await api(`/${encodeURIComponent(ticket.id)}/status`, { status: d.status, force: d.force === '1' });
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
