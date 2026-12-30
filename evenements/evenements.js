// Page Événements : sessions rendues publiques dans la console et Pixel War (eventsRoutes.js du bot).
(function () {
  'use strict';
  const API = 'https://site15-bot.onrender.com';
  const $ = (id) => document.getElementById(id);
  let items = [];
  let shift = 0;        // horloge du serveur moins la nôtre
  let drawn = '';

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  const now = () => Date.now() + shift;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function dateOf(e) {
    // Sans heure : la date saisie, sans la décaler vers le fuseau du visiteur.
    if (e.start === null || !e.time) return `${cap(new Date(`${e.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}, heure à confirmer`;
    return cap(new Date(e.start).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }));
  }
  function parts(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
  }
  function short(ms) {
    const [d, h, m] = parts(ms);
    return d ? `dans ${d} jour${d > 1 ? 's' : ''}` : h ? `dans ${h} h ${String(m).padStart(2, '0')}` : `dans ${Math.max(1, m)} min`;
  }
  const isLive = (e) => !!e.time && e.start <= now();
  const goal = (e) => (!e.time ? null : isLive(e) ? e.end || null : e.start);

  function draw() {
    const [first, ...others] = items;
    const box = $('next');
    box.setAttribute('aria-busy', 'false');
    $('rest').hidden = !others.length;
    if (!first) {
      const a = el('div', 'about');
      a.append(el('h2', '', 'Aucun événement annoncé.'), el('p', '', 'Les prochaines dates seront affichées ici. Elles sont aussi annoncées sur le Discord.'));
      const link = el('a', 'btn btn-solid', 'Rejoindre le Discord'); link.href = 'https://dsc.gg/site15'; link.target = '_blank'; link.rel = 'noopener noreferrer';
      a.append(link); box.replaceChildren(a); return;
    }
    const about = el('div', 'about');
    about.append(el('span', `when${isLive(first) ? ' live' : ''}`, isLive(first) ? (first.paused ? 'En pause' : 'En cours') : dateOf(first)), el('h2', '', first.title));
    if (first.description) about.append(el('p', '', first.description));
    if (first.href) { const l = el('a', 'btn btn-solid', isLive(first) ? 'Jouer' : 'Voir la toile'); l.href = first.href; about.append(l); }
    box.replaceChildren(about);
    if (goal(first) && !first.paused) {
      const c = el('div', 'count'); c.setAttribute('role', 'timer');
      ['jours', 'heures', 'minutes', 'secondes'].forEach((n) => { const d = el('div'); d.append(el('b', '', '0'), el('span', '', n)); c.append(d); });
      box.append(c, el('p', 'goal', isLive(first) ? 'Temps restant avant la fin' : 'Avant le début'));
    }
    $('list').replaceChildren(...others.map((e) => {
      const li = el('li'); const mid = el('div'); mid.append(el('h3', '', e.title)); if (e.description) mid.append(el('p', '', e.description));
      const left = el('span', 'left'); left.dataset.id = e.id;
      li.append(el('span', `when${isLive(e) ? ' live' : ''}`, isLive(e) ? 'En cours' : dateOf(e)), mid, left); return li;
    }));
  }
  function tick() {
    const t = now();
    items = items.filter((e) => !e.gone || e.gone > t);
    const key = JSON.stringify(items.map((e) => [e, isLive(e)]));
    if (key !== drawn) { drawn = key; draw(); }
    const g = items[0] && goal(items[0]);
    if (g) { const v = parts(g - t); document.querySelectorAll('.count b').forEach((b, i) => { const s = i ? String(v[i]).padStart(2, '0') : String(v[i]); if (b.textContent !== s) b.textContent = s; }); }
    document.querySelectorAll('.left').forEach((n) => { const e = items.find((x) => x.id === n.dataset.id); const s = e && e.time && !isLive(e) ? short(e.start - t) : ''; if (n.textContent !== s) n.textContent = s; });
  }
  async function load() {
    try {
      const r = await fetch(`${API}/api/public/events`);
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json(); shift = d.now - Date.now();
      const war = d.pixelwar ? [{ id: 'pixelwar', title: 'Pixel War', description: 'Une seule toile pour tout le monde. Pose ton pixel et défends tes dessins.', start: d.pixelwar.start, end: d.pixelwar.end, gone: d.pixelwar.paused ? 0 : d.pixelwar.end, paused: d.pixelwar.paused, time: true, href: '/pixelwar/' }] : [];
      items = [...war, ...d.sessions.map((s) => ({ ...s, gone: s.time ? s.start + 3600000 : 0 }))].sort((a, b) => a.start - b.start);
      $('tz').hidden = !items.some((e) => e.time);
      $('tz').textContent = 'Les heures sont affichées dans votre fuseau horaire.';
      tick();
    } catch (e) {
      if (!drawn) { $('next').setAttribute('aria-busy', 'false'); $('next').replaceChildren(el('p', 'wait', 'Les événements ne se chargent pas pour le moment. Nouvel essai dans une minute.')); }
    }
  }
  load();
  setInterval(() => { if (!document.hidden) load(); }, 60000);
  setInterval(() => { if (drawn) tick(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
}());
