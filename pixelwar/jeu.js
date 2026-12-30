{
const $ = (id) => document.getElementById(id);
// Le jeu tourne sur le bot. En local (essais), la page et le jeu sont au même endroit.
const LOCAL = /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
const SERVEUR = LOCAL ? '' : 'https://site15-bot.onrender.com', API = `${SERVEUR}/api/pixelwar`, TOKEN_KEY = 'vs_token';
{ // retour de la connexion Discord : ?token=…, même règle que assets/auth-menu.js
  const u = new URL(location.href), t = u.searchParams.get('token');
  if (t) { localStorage.setItem(TOKEN_KEY, t); u.searchParams.delete('token'); }
  if (t || u.searchParams.has('error')) { u.searchParams.delete('error'); history.replaceState({}, '', u.pathname + u.search + u.hash); }
}
let L = 200, HT = 200; // largeur et hauteur de la toile, données par le serveur
const VIDE = 255, CORROMPU = 16;
const COULEURS = [['#FFFFFF', 'Blanc'], ['#9297A8', 'Gris'], ['#3A3E4B', 'Anthracite'], ['#0E1016', 'Noir'], ['#4FA8F0', 'Bleu'], ['#1F5F9E', 'Bleu foncé'], ['#F2849E', 'Rose'], ['#A93A5C', 'Framboise'],
  ['#5CCFC0', 'Turquoise'], ['#1F7F78', 'Canard'], ['#E3C15C', 'Or'], ['#A6741E', 'Bronze'], ['#6E76FF', 'Indigo Voidline'], ['#A78BFA', 'Lavande'], ['#F0525A', 'Rouge'], ['#4FD895', 'Vert'],
  null, // 16 : case corrompue, jamais une couleur de joueur
  ['#F5873B', 'Orange'], ['#FFE14A', 'Jaune vif'], ['#F3D3B0', 'Beige'], ['#C68A5E', 'Caramel'], ['#6B432B', 'Marron'], ['#1E6B3C', 'Vert forêt'], ['#A6E04A', 'Citron vert'], ['#6A2FA0', 'Violet'], ['#E04FC8', 'Magenta'], ['#A9DDF7', 'Bleu ciel'],
  ['#D3D6E0', 'Gris clair'], ['#6E1423', 'Bordeaux'], ['#F9C6D3', 'Rose pâle'], ['#FF9E80', 'Saumon'], ['#FFF3C4', 'Crème'], ['#7D8B3A', 'Olive'], ['#B5F2CF', 'Menthe'], ['#14234F', 'Bleu nuit'], ['#1746FF', 'Bleu électrique'], ['#3B1452', 'Prune']];
// Ordre d'affichage et des flèches : par paires, la teinte claire puis la foncée.
const ORDRE = [0, 27, 1, 2, 3, 28, 14, 7, 29, 6, 30, 17, 31, 19, 20, 21, 18, 10, 11, 32, 23, 22, 15, 9, 33, 8, 26, 4, 35, 5, 12, 34, 13, 24, 25, 36];
const estCouleur = (c) => !!COULEURS[c];
// Les quatre personnages de Site-15 : décor de la page d'attente et de l'ouverture, sans rôle dans le jeu.
const DECOR = [['securite', '#4FA8F0'], ['medical', '#F2849E'], ['scientifique', '#5CCFC0'], ['administratif', '#E3C15C']];
const PODIUM = ['#E3C15C', '#C3C7D4', '#C68A5E'], AUTRES = '#8F96FF';
const FOND = '#FFFFFF';
const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const PAL = COULEURS.map((q) => q && rgb(q[0])), RFOND = rgb(FOND);
const EVTS = {
  breche: { nom: 'Brèche SCP', quoi: 'Une tache à repeindre', lieu: 1, c: '#F0525A' },
  meteorite: { nom: 'Météorite', quoi: 'Creuse un cratère', lieu: 1, c: '#F0A83C' },
  pluie: { nom: 'Pluie de météorites', quoi: 'Petits impacts, 20 s', c: '#F0A83C' },
  seisme: { nom: 'Séisme', quoi: 'Décale les dessins', lieu: 1, c: '#F0A83C' },
  panne: { nom: 'Panne de courant', quoi: 'Lampe torche, 30 s', c: '#A2A7B8' },
  ruee: { nom: 'Ruée', quoi: 'Attente ÷ 3, 1 min', c: '#4FD895' },
  strategique: { nom: 'Zone stratégique', quoi: 'À tenir, +200', lieu: 1, c: '#8F96FF' },
  ogive: { nom: 'Ogive Alpha', quoi: 'Rase un grand cercle', lieu: 1, c: '#F0525A', ex: 1 },
  trounoir: { nom: 'Trou noir', quoi: 'Avale la zone, 15 s', lieu: 1, c: '#A78BFA', ex: 1 },
  marque: { nom: 'Marque Voidline', quoi: 'Imprime le logo', lieu: 1, c: '#8F96FF', ex: 1 },
  frenesie: { nom: 'Frénésie', quoi: '1 pixel par seconde', c: '#4FD895', ex: 1 },
  tornade: { nom: 'Tornade', quoi: 'Mélange tout sur son passage, 25 s', lieu: 1, c: '#A9DDF7' },
  acide: { nom: 'Pluie acide', quoi: 'Troue les dessins, 20 s', c: '#A6E04A' },
  peinture: { nom: 'Bombe de peinture', quoi: 'Éclabousse la cible', lieu: 1, c: '#E04FC8' },
  gel: { nom: 'Zone gelée', quoi: 'Cercle bloqué, 1 min', lieu: 1, c: '#A9DDF7' },
  pinceau: { nom: 'Gros pinceau', quoi: 'Pixels de 3 × 3, 45 s', c: '#4FD895' },
  miroir: { nom: 'Miroir', quoi: 'Pixels doublés en face, 1 min', c: '#A78BFA' },
  course: { nom: 'Course aux pixels', quoi: 'Le plus rapide, 2 min, +200', c: '#F5873B' },
  tresor: { nom: 'Trésor caché', quoi: 'À déterrer, 2 min, +200', lieu: 1, c: '#FFE14A' },
  folie: { nom: 'Couleurs folles', quoi: 'Couleur au hasard, 45 s', c: '#F2849E' },
  negatif: { nom: 'Négatif', quoi: 'Couleurs inversées, 30 s', c: '#ECEDF1' },
  arret: { nom: 'Temps arrêté', quoi: 'Personne ne pose, 20 s', c: '#A2A7B8', ex: 1 },
  tsunami: { nom: 'Tsunami', quoi: 'Balaie toute la toile, 12 s', c: '#4FA8F0', ex: 1 },
  perso: { nom: 'Événement', c: '#E3C15C' },
};
// Rangement du panneau staff.
// Durée normale en secondes, plafond éventuel et description, comme dans le moteur du bot.
for (const [t, s, dit, max = 7200] of [
  ['ruee', 60, 'Attente divisée par 3 pour tout le monde.'], ['pinceau', 45, 'Chaque pixel peint un carré de 3 × 3.'], ['miroir', 60, 'Chaque pixel est doublé de l\'autre côté.'], ['folie', 45, 'Chaque pixel prend une couleur au hasard.'],
  ['breche', 180, 'Une tache à repeindre à temps. 150 points au meilleur réparateur.'], ['strategique', 90, '200 points au joueur qui y tient le plus de cases.'], ['course', 120, '200 points au joueur qui pose le plus de pixels.'], ['tresor', 120, 'Une case à trouver dans un carré. 200 points.'],
  ['meteorite', 8, 'Creuse un cratère à la fin du compte à rebours.'], ['pluie', 20, 'De petits impacts un peu partout.', 300], ['peinture', 8, 'Éclabousse la cible à la fin du compte à rebours.'], ['seisme', 4, 'Décale les dessins de la zone.'], ['tornade', 25, 'Se déplace et mélange tout sur son passage.', 120], ['acide', 20, 'Des gouttes trouent les dessins.', 120],
  ['panne', 30, 'La toile est noire, sauf autour du curseur.'], ['gel', 60, 'Impossible de poser dans le cercle.'], ['negatif', 30, 'Les couleurs s\'inversent à l\'écran.'],
  ['arret', 20, 'Plus personne ne peut poser.'], ['frenesie', 30, 'Un pixel par seconde pour tout le monde.'], ['marque', 5, 'Imprime le logo Voidline sur la toile.'], ['trounoir', 15, 'Avale tout ce qui l\'entoure.', 60], ['tsunami', 12, 'Efface une case sur quatre, sur toute la toile.', 60], ['ogive', 20, 'Rase tout dans un grand cercle.'],
]) Object.assign(EVTS[t], { s, dit, max });
const FAMILLES = [['Bonus', ['ruee', 'pinceau', 'miroir', 'folie']], ['Défis', ['breche', 'strategique', 'course', 'tresor']], ['Dégâts', ['meteorite', 'pluie', 'peinture', 'seisme', 'tornade', 'acide']], ['Ambiance', ['panne', 'gel', 'negatif']], ['Réservés à toi', ['arret', 'frenesie', 'marque', 'trounoir', 'tsunami', 'ogive']]];
const nb = (n) => n.toLocaleString('fr-FR');

let toile = new Uint8Array(L * HT).fill(VIDE), equipe = new Uint8Array(L * HT), etat = null, zone = null, delai = 5000;
let moi = null, couleur = 4, pret = 0, territoires = false, curseur = null, enCours = false, etaitFinie = null;
let dessinGuide = null, guideVisible = true, guideOpacite = 35, dessinSelection = false, dessinSelectionType = 'dessin', selectionDessin = null;
let sondageVote = null, sondageCle = '', sondageFinId = '', sondageFinT = 0, sondageCacheT = 0, voteProtection = null, protectionsCle = '', voteProtectionEnCours = false;
let decal = 0; // horloge du serveur - la nôtre

/* Toile hors écran : un pixel par case, agrandie au dessin. */
const petit = document.createElement('canvas'); petit.width = L; petit.height = HT;
const pc = petit.getContext('2d'); let img = pc.createImageData(L, HT);
function dimensions(l, h) { if (l === L && h === HT) return; L = petit.width = l; HT = petit.height = h; img = pc.createImageData(L, HT); $('vue').setAttribute('aria-label', `Toile de ${L} sur ${HT} pixels. Flèches haut et bas pour changer de couleur, ZQSD ou Maj et flèches pour déplacer le curseur, Entrée pour poser.`); }
let miennes = new Uint8Array(0); // vue « Mes pixels » : 1 pour chacune de mes cases
function peindre(d, i, c, terr) {
  let q = c === VIDE ? RFOND : c === CORROMPU ? ((i * 7 + (i >> 5)) % 3 ? [46, 6, 14] : [196, 28, 44]) : PAL[c];
  if (terr && c !== CORROMPU && c !== VIDE && !miennes[i]) { const g = 190 + Math.round((q[0] * .3 + q[1] * .59 + q[2] * .11) * .2); q = [g, g, g]; }
  d[i * 4] = q[0]; d[i * 4 + 1] = q[1]; d[i * 4 + 2] = q[2]; d[i * 4 + 3] = 255;
}
function toutPeindre() { for (let i = 0; i < L * HT; i++) peindre(img.data, i, toile[i], territoires); sale = true; }

/* Vue */
const vue = $('vue'), x2 = vue.getContext('2d');
let z = 4, ox = 0, oy = 0, lx = 0, ly = 0, dpr = 1, sale = true, aDessiner = true, bouge = false;
const redessine = () => { aDessiner = true; };
// Mêmes conditions que dans style.css : téléphone ou tablette debout, puis téléphone couché.
const mTel = matchMedia('(max-width:560px),(max-width:760px) and (min-height:561px),(max-width:1080px) and (orientation:portrait) and (min-height:561px)'), mCouche = matchMedia('(min-width:561px) and (max-height:560px)');
const tel = () => mTel.matches;
function cadre() { // place libre entre les panneaux, mesurée sur la page
  const o = !$('staff').hidden, r = (id) => $(id).getBoundingClientRect(), pied = document.querySelector('footer').getBoundingClientRect(), haut = document.querySelector('header').getBoundingClientRect();
  let g = 16, d = lx - 16, h = haut.bottom + 16, b;
  if (tel()) { g = 8; d = lx - 8; h = Math.max(104, haut.bottom, r('rang').bottom) + 8; b = (o ? r('staff').top : r('vues').top) - 8; }
  else if (mCouche.matches) { g = (o ? r('staff') : haut).right + 8; d = pied.left - 8; h = 8; b = ly - 8; }
  else { if (o) g = r('staff').right + 16; const s = $('derniere-heure'); if (!s.hidden) h = r('derniere-heure').bottom + 16; b = pied.top - 16; }
  return { x: g, y: h, l: Math.max(60, d - g), h: Math.max(60, b - h) };
}
function entiere() {
  const c = cadre(); z = Math.max(.5, Math.min(c.l / L, c.h / HT));
  ox = c.x + (c.l - L * z) / 2; oy = c.y + (c.h - HT * z) / 2; bouge = false; redessine();
}
function taille() {
  dpr = Math.min(devicePixelRatio || 1, 2); lx = innerWidth; ly = innerHeight;
  vue.width = lx * dpr; vue.height = ly * dpr; document.body.style.setProperty('--pied', `${document.querySelector('footer').offsetHeight}px`); bouge ? borner() : entiere();
}
function borner() {
  const m = 80; ox = Math.min(lx - m, Math.max(m - L * z, ox)); oy = Math.min(ly - m, Math.max(m - HT * z, oy)); redessine();
}
function zoom(f, x = lx / 2, y = ly / 2) {
  const n = Math.min(48, Math.max(.5, z * f)); ox = x - (x - ox) * n / z; oy = y - (y - oy) * n / z; z = n; bouge = true; borner();
}
function aller(cx, cy, n) { z = n; const c = cadre(); ox = c.x + c.l / 2 - (cx + .5) * z; oy = c.y + c.h / 2 - (cy + .5) * z; bouge = true; borner(); }
const caseEn = (x, y) => { const a = Math.floor((x - ox) / z), b = Math.floor((y - oy) / z); return a >= 0 && b >= 0 && a < L && b < HT ? { x: a, y: b } : null; };

const calme = matchMedia('(prefers-reduced-motion:reduce)'); let chocs = [], pops = [];
// Rocher en gros pixels : il tombe en diagonale pendant les 3 dernières secondes.
function rocher(c, e, t) {
  const cx = ox + (e.x + .5) * z, cy = oy + (e.y + .5) * z, R = e.r * z, reste = e.fin - t;
  c.fillStyle = 'rgba(240,82,90,.22)'; c.strokeStyle = '#F0525A'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(cx - R * 1.3, cy); c.lineTo(cx + R * 1.3, cy); c.moveTo(cx, cy - R * 1.3); c.lineTo(cx, cy + R * 1.3); c.stroke();
  if (reste > 3000 || calme.matches) return;
  const d = Math.max(0, reste / 3000) * Math.max(lx, ly) * .55, p = Math.max(2, R / 6), px = cx + d * .75, py = cy - d;
  for (let k = 14; k > 0; k--) {
    const w = (6 - k * .36) * p, f = k * p * 1.5; c.fillStyle = k < 5 ? '#F7D774' : k < 10 ? '#F0A83C' : '#F0525A';
    c.fillRect(px + f * .6 - w / 2 + (k % 2 ? p : -p), py - f * .8 - w / 2, w, w);
  }
  for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (a * a + b * b < 19) { c.fillStyle = a - b > 3 ? '#8A6A5C' : (a * 3 + b * 5) % 7 === 0 ? '#1B1416' : '#4A3A3A'; c.fillRect(px + (a - .5) * p, py + (b - .5) * p, p + .6, p + .6); }
}
function cercle(c, e, t) { // ogive : compte à rebours ; trou noir : anneaux qui se referment
  const cx = ox + (e.x + .5) * z, cy = oy + (e.y + .5) * z, R = e.r * z, o = e.type === 'ogive', q = o ? '240,82,90' : '167,139,250';
  c.fillStyle = `rgba(${q},.2)`; c.strokeStyle = `rgb(${q})`; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); c.stroke();
  if (o) {
    const s = String(Math.max(0, Math.ceil((e.fin - t) / 1000))), h = Math.max(28, R * .9); c.font = `700 ${h}px 'Space Grotesk'`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 8; c.strokeStyle = '#08090C'; c.strokeText(s, cx, cy); c.fillStyle = '#fff'; c.fillText(s, cx, cy);
  } else {
    c.lineWidth = 2; for (let k = 0; k < 4; k++) { const a = calme.matches ? k / 4 : (k / 4 + t / 1600) % 1; c.beginPath(); c.arc(cx, cy, R * (1 - a), 0, 7); c.stroke(); }
    c.fillStyle = '#08090C'; c.beginPath(); c.arc(cx, cy, R * .22, 0, 7); c.fill();
  }
}
function effets(c, t) {
  for (const e of etat.evts) {
    if (e.type === 'meteorite') rocher(c, e, t);
    else if (e.type === 'ogive' || e.type === 'trounoir') cercle(c, e, t);
    else if (e.type === 'seisme' || e.type === 'strategique' || e.type === 'marque') {
      const w = (2 * e.r + 1) * z; c.strokeStyle = e.type === 'seisme' ? '#F0A83C' : '#6E76FF'; c.lineWidth = 4; c.strokeRect(ox + (e.x - e.r) * z, oy + (e.y - e.r) * z, w, w);
    }
  }
  for (const e of etat.evts) {
    const cx = ox + (e.x + .5) * z, cy = oy + (e.y + .5) * z, R = e.r * z;
    if (e.type === 'gel') { c.fillStyle = 'rgba(169,221,247,.4)'; c.strokeStyle = '#4FA8F0'; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); c.stroke(); }
    else if (e.type === 'peinture') {
      c.fillStyle = 'rgba(224,79,200,.22)'; c.strokeStyle = '#E04FC8'; c.lineWidth = 4; c.setLineDash([10, 7]); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); c.stroke(); c.setLineDash([]);
      const s = String(Math.max(0, Math.ceil((e.fin - t) / 1000))), h = Math.max(22, R * .8); c.font = `700 ${h}px 'Space Grotesk'`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 7; c.strokeStyle = '#08090C'; c.strokeText(s, cx, cy); c.fillStyle = '#fff'; c.fillText(s, cx, cy);
    } else if (e.type === 'tresor') {
      const w = (2 * e.r + 1) * z; c.fillStyle = 'rgba(255,225,74,.2)'; c.fillRect(ox + (e.x - e.r) * z, oy + (e.y - e.r) * z, w, w);
      c.lineWidth = 6; c.strokeStyle = '#08090C'; c.strokeRect(ox + (e.x - e.r) * z, oy + (e.y - e.r) * z, w, w); c.lineWidth = 3; c.strokeStyle = '#FFE14A'; c.strokeRect(ox + (e.x - e.r) * z, oy + (e.y - e.r) * z, w, w);
    } else if (e.type === 'tornade') { // gros pixels qui tournent, de plus en plus serrés
      const p = Math.max(3, R / 6), a0 = calme.matches ? 0 : t / 160;
      for (let k = 0; k < 42; k++) { const d = k / 42, a = a0 % 6.2832 + k * 2.4; c.fillStyle = k % 3 ? '#3A3E4B' : '#A9DDF7'; c.fillRect(cx + Math.cos(a) * R * d - p / 2, cy + Math.sin(a) * R * d - p / 2, p, p); }
    } else if (e.type === 'tsunami') {
      const x = ox + e.x * z, p = Math.max(4, z * 3);
      for (let y = 0; y < HT * z; y += p) { const m = 3 + Math.round(2 * Math.sin(y / p * .7 + t / 180)); c.fillStyle = '#1F5F9E'; c.fillRect(x - m * p, oy + y, m * p, p + .5); c.fillStyle = '#4FA8F0'; c.fillRect(x - p, oy + y, p, p + .5); c.fillStyle = '#fff'; c.fillRect(x, oy + y, p * .5, p + .5); }
    } else if (e.type === 'miroir') { c.strokeStyle = '#A78BFA'; c.lineWidth = 3; c.setLineDash([9, 7]); c.beginPath(); c.moveTo(ox + L * z / 2, oy); c.lineTo(ox + L * z / 2, oy + HT * z); c.stroke(); c.setLineDash([]); }
  }
  const n = performance.now(); chocs = chocs.filter((k) => n - k.t < 700);
  for (const k of chocs) { const a = (n - k.t) / 700; c.globalAlpha = 1 - a; c.strokeStyle = '#F0A83C'; c.lineWidth = 10 * (1 - a) + 1; c.beginPath(); c.arc(ox + (k.x + .5) * z, oy + (k.y + .5) * z, k.r * z * (.6 + a * 1.6), 0, 7); c.stroke(); c.globalAlpha = 1; }
}
function nuit(c) { // panne : tout est noir sauf un rond autour du curseur
  const k = cadre(), x = curseur ? ox + (curseur.x + .5) * z : k.x + k.l / 2, y = curseur ? oy + (curseur.y + .5) * z : k.y + k.h / 2;
  c.fillStyle = 'rgba(5,6,8,.97)'; c.beginPath(); c.rect(0, 0, lx, ly); c.moveTo(x + 95, y); c.arc(x, y, 95, 0, Math.PI * 2, true); c.closePath(); c.fill();
}
function dessiner() {
  requestAnimationFrame(dessiner);
  if (chocs.length || pops.length || (etat && etat.evts.some((e) => ['meteorite', 'seisme', 'ogive', 'trounoir', 'tornade', 'tsunami', 'peinture', 'folie'].includes(e.type)))) aDessiner = true;
  if (sale) { pc.putImageData(img, 0, 0); sale = false; aDessiner = true; }
  if (!aDessiner) return; aDessiner = false;
  const c = x2; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#08090C'; c.fillRect(0, 0, lx, ly);
  if (!calme.matches && (chocs.length || (etat && etat.evts.some((e) => e.type === 'seisme')))) { const f = chocs.length ? 6 : 3; c.translate((Math.random() - .5) * f, (Math.random() - .5) * f); }
  c.imageSmoothingEnabled = false; c.drawImage(petit, ox, oy, L * z, HT * z);
  if (actif('negatif')) { c.globalCompositeOperation = 'difference'; c.fillStyle = '#fff'; c.fillRect(ox, oy, L * z, HT * z); c.globalCompositeOperation = 'source-over'; }
  if (actif('arret')) { c.fillStyle = 'rgba(58,62,75,.55)'; c.fillRect(ox, oy, L * z, HT * z); }
  if (dessinGuide && guideVisible) {
    c.globalAlpha = guideOpacite / 100; c.drawImage(dessinGuide.canvas, ox + dessinGuide.x * z, oy + dessinGuide.y * z, dessinGuide.w * z, dessinGuide.h * z); c.globalAlpha = 1;
  }
  if (z >= 12) {
    c.strokeStyle = 'rgba(8,9,12,.16)'; c.lineWidth = 1; c.beginPath();
    const x0 = Math.max(0, Math.floor(-ox / z)), x1 = Math.min(L, Math.ceil((lx - ox) / z)), y0 = Math.max(0, Math.floor(-oy / z)), y1 = Math.min(HT, Math.ceil((ly - oy) / z));
    for (let k = x0; k <= x1; k++) { c.moveTo(ox + k * z, oy + y0 * z); c.lineTo(ox + k * z, oy + y1 * z); }
    for (let k = y0; k <= y1; k++) { c.moveTo(ox + x0 * z, oy + k * z); c.lineTo(ox + x1 * z, oy + k * z); }
    c.stroke();
  }
  if (etat && etat.zoneFermee && zone) {
    c.fillStyle = 'rgba(8,9,12,.22)'; c.fillRect(ox + zone.x * z, oy + zone.y * z, zone.l * z, zone.l * z);
    c.strokeStyle = '#6E76FF'; c.lineWidth = 3; c.strokeRect(ox + zone.x * z, oy + zone.y * z, zone.l * z, zone.l * z);
  }
  const b = etat && etat.breche;
  if (b) {
    c.strokeStyle = '#F0525A'; c.lineWidth = 3; const r = b.r + 1;
    c.strokeRect(ox + (b.x - r) * z, oy + (b.y - r) * z, (2 * r + 1) * z, (2 * r + 1) * z);
  }
  if (etat) { effets(c, maintenant()); if (actif('panne') || actif('perso')?.nuit) nuit(c); }
  miniCarte();
  if (etat?.protections) for (const p of etat.protections) if (p.active) {
    const pl = Math.min(p.w ?? p.taille, L - p.x) * z, ph = Math.min(p.h ?? p.taille, HT - p.y) * z;
    c.fillStyle = 'rgba(110,118,255,.12)'; c.fillRect(ox + p.x * z, oy + p.y * z, pl, ph);
    c.strokeStyle = '#8F96FF'; c.lineWidth = 3; c.strokeRect(ox + p.x * z, oy + p.y * z, pl, ph);
  }
  if (etat?.boucliers) for (const p of etat.boucliers) if (p.fin > maintenant()) {
    const w = (2 * p.r + 1) * z, m = p.id === moi?.id; c.strokeStyle = '#08090C'; c.lineWidth = 5; c.strokeRect(ox + (p.x - p.r) * z, oy + (p.y - p.r) * z, w, w);
    c.strokeStyle = m ? '#E3C15C' : '#A2A7B8'; c.lineWidth = 2; c.strokeRect(ox + (p.x - p.r) * z, oy + (p.y - p.r) * z, w, w);
  }
  if (etat?.protectionVote) {
    const p = etat.protectionVote, sx = ox + p.x * z, sy = oy + p.y * z, pl = p.w * z, ph = p.h * z;
    c.fillStyle = 'rgba(240,168,60,.08)'; c.fillRect(sx, sy, pl, ph);
    c.strokeStyle = '#F0A83C'; c.lineWidth = 3; c.setLineDash([8, 5]); c.strokeRect(sx, sy, pl, ph); c.setLineDash([]);
  }
  if (gomme && gomme.a) {
    const r = rect();
    c.fillStyle = gomme.action === 'remplir' ? `${COULEURS[gomme.couleur][0]}88` : 'rgba(240,82,90,.35)';
    c.strokeStyle = gomme.action === 'remplir' ? COULEURS[gomme.couleur][0] : '#F0525A'; c.lineWidth = 3; c.beginPath();
    if (gomme.forme === 'cercle') c.ellipse(ox + (r.x + r.l / 2) * z, oy + (r.y + r.h / 2) * z, r.l * z / 2, r.h * z / 2, 0, 0, Math.PI * 2);
    else if (gomme.forme === 'triangle') { c.moveTo(ox + (r.x + r.l / 2) * z, oy + r.y * z); c.lineTo(ox + (r.x + r.l) * z, oy + (r.y + r.h) * z); c.lineTo(ox + r.x * z, oy + (r.y + r.h) * z); c.closePath(); }
    else if (gomme.forme === 'carre') { const cote = Math.min(r.l, r.h); c.rect(ox + (r.x + (r.l - cote) / 2) * z, oy + (r.y + (r.h - cote) / 2) * z, cote * z, cote * z); }
    else c.rect(ox + r.x * z, oy + r.y * z, r.l * z, r.h * z);
    c.fill(); c.stroke();
  }
  if (selectionDessin) {
    c.fillStyle = 'rgba(110,118,255,.2)'; c.strokeStyle = '#8F96FF'; c.lineWidth = 2;
    c.fillRect(ox + selectionDessin.x * z, oy + selectionDessin.y * z, selectionDessin.l * z, selectionDessin.h * z);
    c.strokeRect(ox + selectionDessin.x * z, oy + selectionDessin.y * z, selectionDessin.l * z, selectionDessin.h * z);
  }
  // Le pixel posé rebondit et lâche un carré de sa couleur.
  const n = performance.now(); pops = pops.filter((k) => n - k.t < 380);
  for (const k of pops) {
    const a = (n - k.t) / 380, w = Math.max(z, 8), cx = ox + (k.x + .5) * z, cy = oy + (k.y + .5) * z;
    if (calme.matches) continue;
    const g = w * (1 + .7 * Math.sin(Math.PI * Math.min(1, a * 1.8)) * (1 - a)); c.fillStyle = k.c; c.fillRect(cx - g / 2, cy - g / 2, g, g);
    const h = w * (1 + a * 3.2); c.globalAlpha = 1 - a; c.strokeStyle = '#08090C'; c.lineWidth = 5 * (1 - a) + 1; c.strokeRect(cx - h / 2, cy - h / 2, h, h); c.strokeStyle = k.c; c.lineWidth = 3 * (1 - a) + 1; c.strokeRect(cx - h / 2, cy - h / 2, h, h); c.globalAlpha = 1;
  }
  if (curseur && !gomme) {
    // Gros pinceau : le curseur couvre 3 × 3 cases. Miroir : son reflet est montré en face.
    const arme = sac?.arme?.type, gros = actif('pinceau') || arme === 'pinceau' ? 3 : 1, t = Math.max(z * gros, 6), d = (t - z) / 2, px = ox + curseur.x * z, py = oy + curseur.y * z;
    if (moi && !bloquee(curseur) && !gelee(curseur) && !actif('arret')) {
      c.fillStyle = COULEURS[actif('folie') ? ORDRE[Math.floor(Date.now() / 140) % ORDRE.length] : couleur][0]; c.globalAlpha = Date.now() < pret ? .45 : 1; c.fillRect(px - d, py - d, t, t);
      if (arme === 'bombe') for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (a * a + b * b <= 10 && (a || b)) c.fillRect(px + a * z, py + b * z, z + .5, z + .5);
      if (actif('miroir')) { c.globalAlpha = .5; c.fillRect(ox + (L - 1 - curseur.x) * z - d, py - d, t, t); }
      c.globalAlpha = 1;
    }
    if (arme === 'bouclier') { c.strokeStyle = '#E3C15C'; c.lineWidth = 2; c.setLineDash([6, 4]); c.strokeRect(px - 4 * z, py - 4 * z, 9 * z, 9 * z); c.setLineDash([]); }
    c.strokeStyle = '#08090C'; c.lineWidth = 4; c.strokeRect(px - d, py - d, t, t);
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(px - d, py - d, t, t);
  }
}
/* Mini-carte : où l'on se trouve quand la toile dépasse de l'écran. Cachée dans le noir, sinon elle éclairerait tout. */
const mini = $('mini'), mc = mini.getContext('2d');
function miniCarte() {
  const o = !!etat && !cachee && (L * z > lx || HT * z > ly) && !actif('panne') && !actif('perso')?.nuit; mini.hidden = !o; if (!o) return;
  const cote = tel() ? 96 : mCouche.matches ? 110 : 150, k = cote / Math.max(L, HT), w = Math.round(L * k), h = Math.round(HT * k);
  if (mini.width !== w * 2 || mini.height !== h * 2) { mini.width = w * 2; mini.height = h * 2; mini.style.setProperty('--ml', `${w}px`); mini.style.setProperty('--mh', `${h}px`); }
  mc.imageSmoothingEnabled = true; mc.drawImage(petit, 0, 0, w * 2, h * 2);
  if (actif('negatif')) { mc.globalCompositeOperation = 'difference'; mc.fillStyle = '#fff'; mc.fillRect(0, 0, w * 2, h * 2); mc.globalCompositeOperation = 'source-over'; }
  const e = 2 * k, x0 = Math.max(0, -ox / z) * e, y0 = Math.max(0, -oy / z) * e, x1 = Math.min(L, (lx - ox) / z) * e, y1 = Math.min(HT, (ly - oy) / z) * e;
  mc.strokeStyle = '#08090C'; mc.lineWidth = 7; mc.strokeRect(x0, y0, x1 - x0, y1 - y0); mc.strokeStyle = '#6E76FF'; mc.lineWidth = 3; mc.strokeRect(x0, y0, x1 - x0, y1 - y0);
}
const parMini = (e) => { const r = mini.getBoundingClientRect(), f = (v, m) => Math.min(m - 1, Math.max(0, Math.floor(v * m))); aller(f((e.clientX - r.left) / r.width, L), f((e.clientY - r.top) / r.height, HT), z); };
mini.onpointerdown = (e) => { try { mini.setPointerCapture(e.pointerId); } catch {} parMini(e); };
mini.onpointermove = (e) => { if (e.buttons) parMini(e); };

/* Pipette : le prochain clic prend la couleur au lieu de poser. */
let pipette = false;
function modePipette(o) { pipette = o; $('v-pipette').setAttribute('aria-pressed', o); if (o) { if (gomme || cible) finMode(); dire('Touche une case pour prendre sa couleur.'); } }
function prendre(p) { const c = toile[p.y * L + p.x]; if (!estCouleur(c)) return dire('Cette case est vide.'); choisir(c); modePipette(false); dire(`${COULEURS[c][1]} en main.`); }
$('v-pipette').onclick = () => modePipette(!pipette);

/* Lien vers un endroit : /pixelwar/?x=120&y=80&z=16, appliqué une fois à l'arrivée de la toile. */
let lieu = (() => {
  const u = new URL(location.href), q = (n) => (/^\d{1,3}$/.test(u.searchParams.get(n) || '') ? +u.searchParams.get(n) : null), x = q('x'), y = q('y');
  return x === null || y === null ? null : { x, y, z: Math.min(48, Math.max(2, q('z') || 16)) };
})();
const retourLieu = () => (lieu ? `/pixelwar/?x=${lieu.x}&y=${lieu.y}&z=${lieu.z}` : '/pixelwar/');
let lieuVu = false;
function allerLieu() {
  if (!lieu || lieuVu) return; lieuVu = true;
  if (lieu.x >= L || lieu.y >= HT) { lieu = null; return dire('Cet endroit n\'existe pas sur la toile.'); }
  aller(lieu.x, lieu.y, lieu.z); chocs.push({ x: lieu.x, y: lieu.y, r: 4, t: performance.now() });
}
async function copierLien(p, zoomLien) {
  const url = `${location.origin}/pixelwar/?x=${p.x}&y=${p.y}&z=${Math.min(48, Math.max(2, Math.round(zoomLien)))}`;
  try { await navigator.clipboard.writeText(url); dire(`Lien copié : colonne ${p.x}, ligne ${p.y}.`); } catch { dire(url, 9000); }
}
$('v-lien').onclick = () => { const c = cadre(), m = (v, n) => Math.min(n - 1, Math.max(0, Math.floor(v))); copierLien({ x: m((c.x + c.l / 2 - ox) / z, L), y: m((c.y + c.h / 2 - oy) / z, HT) }, z); };
let infoCase = null;
$('in-lien').onclick = () => { if (infoCase) copierLien(infoCase, Math.max(z, 16)); };
const bloquee = (p) => etat && zone && etat.zoneFermee && p.x >= zone.x && p.x < zone.x + zone.l && p.y >= zone.y && p.y < zone.y + zone.l;
const gelee = (p) => { const g = actif('gel'); return !!g && Math.hypot(p.x - g.x, p.y - g.y) <= g.r; };

/* Souris, doigts et clavier */
const doigts = new Map(); let depart = null, pince = 0, glisse = false;
vue.onpointerdown = (e) => {
  try { vue.setPointerCapture(e.pointerId); } catch {}
  if (dessinSelection && e.button === 0) {
    if (selectionDessin && selectionDessin.pointer !== null) return; // un seul doigt trace le cadre
    const p = bornee(e);
    selectionDessin = { x: p.x, y: p.y, l: 1, h: 1, depart: p, pointer: e.pointerId }; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); redessine(); return;
  }
  doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (gomme && doigts.size === 1 && e.button === 0) { gomme.a = gomme.b = bornee(e); gomme.trace = true; texteGomme(); redessine(); return; }
  if (gomme) gomme.trace = false;
  if (doigts.size === 1) { depart = { x: e.clientX, y: e.clientY, b: e.button }; glisse = false; } else { glisse = true; pince = ecart(); }
};
const ecart = () => { const [a, b] = [...doigts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
vue.onpointermove = (e) => {
  const d = doigts.get(e.pointerId);
  if (selectionDessin?.pointer === e.pointerId && d) {
    const p = bornee(e), s = selectionDessin, a = s.depart;
    s.x = Math.min(a.x, p.x); s.y = Math.min(a.y, p.y); s.l = Math.abs(p.x - a.x) + 1; s.h = Math.abs(p.y - a.y) + 1;
    return redessine();
  }
  if (gomme && gomme.trace && d) { gomme.b = bornee(e); texteGomme(); return redessine(); }
  if (d) {
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!glisse && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 6) { glisse = true; vue.classList.add('tire'); ox += d.x - depart.x; oy += d.y - depart.y; }
    d.x = e.clientX; d.y = e.clientY;
    if (glisse) {
      ox += dx / doigts.size; oy += dy / doigts.size; bouge = true;
      if (doigts.size === 2) { const n = ecart(), [a, b] = [...doigts.values()]; zoom(n / (pince || n), (a.x + b.x) / 2, (a.y + b.y) / 2); pince = n; }
      borner();
    }
  }
  if (e.pointerType === 'mouse' && !gomme) viser(caseEn(e.clientX, e.clientY));
};
vue.onpointerup = vue.onpointercancel = (e) => {
  if (selectionDessin?.pointer === e.pointerId) {
    doigts.delete(e.pointerId); selectionDessin.pointer = null;
    if (e.type === 'pointercancel') { selectionDessin = null; return redessine(); }
    if (dessinSelectionType !== 'protection' && (selectionDessin.l > 64 || selectionDessin.h > 64)) { selectionDessin = null; dire('Un dessin ne peut pas dépasser 64 × 64 cases.'); return redessine(); }
    dessinSelection = false; // cadre tracé : la toile redevient jouable
    panneau(true);
    if (dessinSelectionType === 'protection') { $('f-protection').hidden = false; $('x-protection-nom').focus(); }
    else { $('f-save-dessin').hidden = false; $('x-dessin-nom').focus(); }
    return redessine();
  }
  if (gomme && gomme.trace) { gomme.trace = false; doigts.delete(e.pointerId); return; }
  const clic = e.type === 'pointerup' && doigts.size === 1 && !glisse; doigts.delete(e.pointerId);
  if (!doigts.size) vue.classList.remove('tire');
  if (!clic || gomme) return;
  const p = caseEn(e.clientX, e.clientY); if (!p) return;
  if (cible) { const type = cible; finMode(); const s = dureeEvt(); if (s !== null) ordre('lancer', { type, ...p, s }); return; }
  viser(p);
  if (pipette && depart.b === 0) return prendre(p);
  if (depart.b === 2) { const c = toile[p.y * L + p.x]; if (estCouleur(c)) choisir(c); return; }
  if (depart.b !== 0) return;
  // De trop loin on viserait mal : le premier clic rapproche.
  if (z < 7) return aller(p.x, p.y, 16);
  poser(p);
};
vue.onpointerleave = () => { if (!doigts.size) viser(null, true); };
vue.oncontextmenu = (e) => e.preventDefault();
vue.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0016), e.clientX, e.clientY); if (!gomme) viser(caseEn(e.clientX, e.clientY)); }, { passive: false });
addEventListener('keydown', (e) => {
  if ($('regles').open || $('avis').open) return;
  if (e.key === 'Escape' && pipette) return modePipette(false);
  if (e.key === 'Escape') { if (dessinSelection || selectionDessin) { dessinSelection = false; selectionDessin = null; $('f-save-dessin').hidden = $('f-protection').hidden = true; redessine(); } else if (!$('film').hidden) fermerFilm(); else if (gomme || cible) finMode(); else panneau(false); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const f = document.activeElement, sens = e.shiftKey ? 0 : { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (sens && !cachee && $('film').hidden && $('entree').hidden && !/^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName) && !$('staff').contains(f)) { e.preventDefault(); return changer(sens); }
  if (e.code === 'KeyI' && !cachee && $('film').hidden && $('entree').hidden && !/^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName)) return modePipette(!pipette);
  if (f !== vue) return;
  // Touches repérées par leur place : ZQSD sur un clavier français, WASD ailleurs.
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }[e.code];
  if (d) {
    e.preventDefault(); const p = curseur || { x: 100, y: 60 };
    viser({ x: Math.min(L - 1, Math.max(0, p.x + d[0])), y: Math.min(HT - 1, Math.max(0, p.y + d[1])) });
    const sx = ox + curseur.x * z, sy = oy + curseur.y * z; if (sx < 40 || sy < 90 || sx > lx - 40 || sy > ly - 160) aller(curseur.x, curseur.y, z);
  } else if (e.key === 'Enter' && curseur && !e.repeat) pipette ? prendre(curseur) : poser(curseur);
  else if (e.key === '+') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4);
});

/* Qui a posé ce pixel */
let infoT, infoN = 0, infoId = 0;
function viser(p, garde) {
  if (p && curseur && p.x === curseur.x && p.y === curseur.y) return;
  curseur = p; redessine(); if (garde) return;
  clearTimeout(infoT); const n = ++infoN;
  if (!p || toile[p.y * L + p.x] === VIDE) { $('info').hidden = true; return; } // case vide : rien à demander au bot
  infoT = setTimeout(async () => {
    const r = await fetch(`${API}/pixel?i=${p.y * L + p.x}&passe=${passe}`).then((r) => r.json()).catch(() => ({}));
    if (n !== infoN) return;
    $('info').hidden = !r.nom; if (!r.nom) return;
    infoId = r.id; infoCase = p; $('info').style.setProperty('--c', COULEURS[toile[p.y * L + p.x]]?.[0] || '#F0525A');
    $('in-nom').textContent = r.nom;
    $('in-dep').textContent = `Colonne ${p.x}, ligne ${p.y}${r.simule ? ' · simulé' : ''}`;
    $('in-annule').hidden = !compte.staff || !r.id;
  }, 220);
}

/* Actions */
const jeton = () => localStorage.getItem(TOKEN_KEY) || '';
async function envoyer(url, d = {}) {
  try {
    const r = await fetch(API + url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${jeton()}` }, body: JSON.stringify(d) });
    return { ok: r.ok, code: r.status, ...(await r.json()) };
  } catch { return { ok: false, code: 0, erreur: 'Le serveur ne répond pas.' }; }
}
let toastT;
function dire(t, ms = 2600) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, ms); }
async function poser(p) {
  if (!etat || !etat.existe) return dire('Aucune guerre en cours.');
  if (etat.finie) return dire('La guerre est terminée.');
  if (!moi) return entrer();
  if (enCours) return;
  if (!etat.commencee) return dire('La guerre n\'a pas encore commencé.');
  if (bloquee(p)) return dire('Cette zone est confinée.');
  if (actif('arret')) return dire('Le temps est arrêté, patiente un peu.');
  if (gelee(p)) return dire('Cette zone est gelée.');
  if (Date.now() < pret) return dire(`Encore ${attente(pret - Date.now())} à attendre.`);
  enCours = true; const r = await envoyer('/poser', { i: p.y * L + p.x, c: couleur, l: L }); enCours = false;
  if (r.sac) recevoirSac(r.sac);
  if (r.attente) { pret = Date.now() + r.attente; delai = r.ok ? r.attente : delai; }
  if (r.code === 401) { moi = null; deconnecte(); return entrer(); }
  if (!r.ok) return dire(r.erreur || 'Le pixel n\'a pas été posé.');
  if (r.avis) montrerAvis(r.avis);
  moi.n = r.n; if (r.place) { moi.place = r.place; classement(); } voirTerritoires(false); son(); pops.push({ ...p, t: performance.now(), c: COULEURS[estCouleur(r.c) ? r.c : couleur][0] }); redessine();
}
function choisir(c) {
  couleur = c; document.querySelectorAll('#palette button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.c === c));
  const k = ORDRE.indexOf(c), n = ORDRE.length; $('ma-nom').textContent = COULEURS[c][1]; $('ma-rang').textContent = `${k + 1} sur ${n}`;
  [...$('rouleau').children].forEach((i, j) => { i.style.background = COULEURS[ORDRE[(k + j - 1 + n) % n]][0]; });
  if (gomme?.action === 'remplir') { gomme.couleur = c; texteGomme(); }
  $('x-coul').textContent = COULEURS[c][1]; $('x-coul').style.setProperty('--c', COULEURS[c][0]); redessine();
}
function changer(sens) { const n = ORDRE.length; choisir(ORDRE[(ORDRE.indexOf(couleur) + sens + n) % n]); voirTerritoires(false); }
$('ma-haut').onclick = () => changer(-1); $('ma-bas').onclick = () => changer(1);
ORDRE.forEach((k) => {
  const [h, nom] = COULEURS[k];
  const b = document.createElement('button'); b.dataset.c = k; b.style.setProperty('--c', h); b.title = nom; b.setAttribute('aria-label', nom);
  b.onclick = () => { choisir(k); voirTerritoires(false); }; $('palette').append(b);
});

/* Son : un seul, pixel.wav, quand on pose soi-même un pixel. */
let ac = null, muet = localStorage.getItem('pw-muet') === '1', clic = null;
function ouvrirSon() {
  if (!ac) { ac = new AudioContext(); fetch('pixel.wav').then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => { clic = b; }).catch(() => {}); }
  if (ac.state === 'suspended') ac.resume();
}
for (const e of ['pointerdown', 'keydown']) addEventListener(e, ouvrirSon, { capture: true });
function son() {
  if (muet || !clic || ac.state !== 'running') return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = clic; g.gain.value = .65; s.connect(g).connect(ac.destination); s.start();
}
function boutonSon() { $('v-son').textContent = muet ? 'Son coupé' : 'Son activé'; $('v-son').setAttribute('aria-pressed', !muet); }
$('v-son').onclick = () => { muet = !muet; localStorage.setItem('pw-muet', muet ? '1' : '0'); boutonSon(); son(); }; boutonSon();

/* Bandeau d'annonce : une à la fois, les suivantes attendent leur tour. */
const ICONES = {
  breche: ['....#......', '..#...##...', '...####..#.', '.#######...', '..###.####.', '.###...###.', '..###.####.', '.########..', '#..#####...', '...##...#..', '.#....#....'],
  meteorite: ['.........##', '.......##.#', '......#..#.', '....##..##.', '..#####.#..', '.#######...', '.##.####...', '.#######...', '.####.##...', '..#####....', '...###.....'],
  pluie: ['...#.......', '..#......#.', '##......#..', '##....##...', '......##...', '...#.......', '..#......#.', '##......#..', '##....##...', '......##...', '...........'],
  seisme: ['...........', '.....#.....', '.....#.....', '....#.#....', '.#..#.#..#.', '#.#.#.#.#.#', '...##.##...', '....#.#....', '......#....', '......#....', '...........'],
  panne: ['......##...', '.....##....', '....##.....', '...##......', '..#######..', '.....###...', '....##.....', '...##......', '..##.......', '..#........', '...........'],
  ruee: ['...........', '#....#.....', '##...##....', '.##...##...', '..##...##..', '...##...##.', '..##...##..', '.##...##...', '##...##....', '#....#.....', '...........'],
  ogive: ['.....#.....', '....###....', '....###....', '...#####...', '...#####...', '...#####...', '...#####...', '..#######..', '.##.###.##.', '.#..###..#.', '....#.#....'],
  trounoir: ['...#####...', '..#.....#..', '.#..###..#.', '#..#...#..#', '#.#..#..#.#', '#.#.###.#.#', '#.#..#..#.#', '#..#...#..#', '.#..###..#.', '..#.....#..', '...#####...'],
  marque: ['...........', '###.....###', '###.....###', '.###...###.', '.###...###.', '..###.###..', '..###.###..', '...#####...', '...#####...', '....###....', '.....#.....'],
  frenesie: ['...........', '...#...#...', '.#..#...#..', '..#..#...#.', '...#..#...#', '....#..#...', '...#..#...#', '..#..#...#.', '.#..#...#..', '...#...#...', '...........'],
  perso: ['.....#.....', '.....#.....', '....###....', '....###....', '###########', '.#########.', '..#######..', '..#######..', '..###.###..', '.###...###.', '.#.......#.'],
  tornade: ['###########', '.#########.', '..........#', '..#######..', '.#.........', '...#####...', '.......#...', '....###....', '...#.......', '.....#.....', '.....#.....'],
  acide: ['...####....', '.########..', '###########', '###########', '...........', '.#...#...#.', '.#...#...#.', '...........', '...#...#...', '...#...#...', '...........'],
  peinture: ['.....#...#.', '.#..###....', '...#####...', '.#########.', '..########.', '###########', '.#########.', '..#######..', '.#.####..#.', '....#......', '.#.....#...'],
  gel: ['.....#.....', '...#.#.#...', '.#..###..#.', '..#..#..#..', '.#.#.#.#.#.', '###########', '.#.#.#.#.#.', '..#..#..#..', '.#..###..#.', '...#.#.#...', '.....#.....'],
  pinceau: ['........###', '.......###.', '......###..', '.....###...', '....###....', '..####.....', '.####......', '#####......', '#####......', '####.......', '...........'],
  miroir: ['.....#.....', '...........', '.##..#..##.', '.###...###.', '.####.####.', '.####.####.', '.####.####.', '.###...###.', '.##..#..##.', '...........', '.....#.....'],
  course: ['##.##.##...', '##.##.##...', '#.##.##.#..', '#.##.##.#..', '##.##.##...', '##.##.##...', '#..........', '#..........', '#..........', '#..........', '#..........'],
  tresor: ['...........', '..#######..', '.#########.', '###########', '####...####', '...........', '####.#.####', '####...####', '###########', '###########', '...........'],
  folie: ['##.##......', '##.##..##..', '.......##..', '..##.......', '..##..##...', '......##.##', '.##......##', '.##..##....', '.....##..##', '##.......##', '##..##.....'],
  negatif: ['######.....', '#####......', '######.###.', '###..#.#.#.', '###..#.###.', '######.....', '###..#.###.', '###..#.#.#.', '######.###.', '#####......', '######.....'],
  arret: ['...........', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '...........'],
  tsunami: ['.....####..', '...#######.', '..####...##', '.####.....#', '.###.......', '####.......', '####.....#.', '#####...###', '###########', '###########', '###########'],
  coin: ['...#####...', '..#######..', '.###...###.', '###..#..###', '###.#######', '###.#######', '###.#######', '###..#..###', '.###...###.', '..#######..', '...#####...'],
  recharge: ['...####..#.', '..######.#.', '.##...####.', '##.....###.', '##....####.', '##.........', '##.......##', '##.......##', '.##.....##.', '..#######..', '...#####...'],
  bouclier: ['.....#.....', '..#######..', '###########', '#####.#####', '#####.#####', '###.....###', '#####.#####', '.####.####.', '..#######..', '...#####...', '.....#.....'],
  strategique: ['.#.........', '.########..', '.########..', '.######....', '.########..', '.########..', '.#.........', '.#.........', '.#.........', '###........', '...........'],
};
const icone = (t) => `<svg viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true">${ICONES[t].map((l, y) => [...l].map((q, x) => (q === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')).join('')).join('')}</svg>`;
const file = []; let bandeauT = 0;
function annonce(a) {
  if (!$('entree').hidden || leve) return;
  if (a.genre === 'info') { const k = file.findIndex((x) => x.genre === 'info'); if (k >= 0) file.splice(k, 1); }
  file.push(a); if (file.length > 6) file.shift(); if (!bandeauT) suivante();
}
function suivante(attendu) {
  if (attendu) while (file.length && file[0].genre === 'evt' && !actif(file[0].type)) file.shift(); // événement fini pendant l'attente
  const a = file.shift(), b = $('bandeau'); if (!a) { bandeauT = 0; b.hidden = true; document.body.classList.remove('annonce'); return; }
  const ms = a.genre === 'staff' ? Math.min(10000, 5500 + a.titre.length * 35) : a.genre === 'info' ? 2400 : 3800;
  const coul = a.genre === 'gain' ? '#E3C15C' : a.genre === 'staff' ? '#5059E0' : a.genre === 'info' ? '#1B1E28' : EVTS[a.type].c;
  b.hidden = true; b.className = a.genre; b.style.setProperty('--c', coul); b.style.setProperty('--d', `${ms}ms`);
  const k = cadre(); b.style.paddingLeft = `${k.x}px`; b.style.paddingRight = `${Math.max(16, lx - k.x - k.l, !tel() && !mCouche.matches && lx > 1000 ? 322 : 0)}px`; // les alertes restent à droite
  $('ba-img').innerHTML = a.genre === 'gain' ? icone('perso') : a.genre === 'staff' ? '<img class="logo" src="/ressources/voidline-logo-white-96.png" alt="">' : a.type ? icone(a.type) : '';
  $('ba-sur').textContent = a.genre === 'staff' ? 'Annonce du staff' : ''; $('ba-titre').textContent = a.titre; $('ba-texte').textContent = a.texte;
  void b.offsetWidth; b.hidden = false; document.body.classList.add('annonce');
  bandeauT = setTimeout(() => { b.classList.add('sort'); bandeauT = setTimeout(suivante, 320, true); }, ms);
}

/* Entrée */
$('en-bande').append(...ORDRE.map((k) => { const i = document.createElement('i'); i.style.background = COULEURS[k][0]; return i; }));
let compte = { nom: '', staff: 0 };
const connexion = () => { location.href = `${SERVEUR}/auth/discord/login?return_to=${encodeURIComponent(retourLieu())}`; };
function deconnecte() { localStorage.removeItem(TOKEN_KEY); compte = { nom: '', staff: 0 }; $('b-connexion').hidden = false; $('b-staff').hidden = true; }
function entrer() {
  if (cachee) return;
  const c = !!compte.nom; $('entree').hidden = false; $('err').textContent = ''; $('go').textContent = c ? 'Rejoindre la guerre' : 'Se connecter avec Discord';
  $('qui').textContent = c ? `Tu joues en tant que ${compte.nom}.` : 'Connecte-toi avec Discord pour jouer. Ton compte doit avoir au moins 30 jours.'; infosEntree();
}
/* Règles et avertissement : à accepter une fois avant de voir la toile, puis relisibles par le bouton « Règles ».
   Changer le numéro de REGLES les fait accepter à nouveau par tout le monde. */
const REGLES = '1', reglesLues = () => localStorage.getItem('pw-regles') === REGLES; let apresRegles = null;
function ouvrirRegles() {
  const d = $('regles'), lues = reglesLues(); if (d.open) return;
  d.classList.toggle('obligatoire', !lues); $('re-ok').textContent = lues ? 'Fermer' : 'J\'accepte les règles'; $('re-non').hidden = lues;
  d.showModal(); d.querySelector('.re-corps').scrollTop = 0; $('re-ok').focus({ preventScroll: true });
}
$('re-ok').onclick = () => { localStorage.setItem('pw-regles', REGLES); $('regles').close(); };
// Échap ferme une relecture, jamais la première acceptation (Chrome force la fermeture au deuxième appui : on rouvre).
$('regles').oncancel = (e) => { if (!reglesLues()) e.preventDefault(); };
$('regles').onclose = () => { if (cachee) { apresRegles = null; return; } if (!reglesLues()) return ouvrirRegles(); const f = apresRegles; apresRegles = null; if (f) f(); };
$('v-regles').onclick = ouvrirRegles;
async function identifier() {
  if (!cachee && !reglesLues()) ouvrirRegles();
  $('ca-staff').hidden = !!jeton();
  if (!jeton()) { $('b-connexion').hidden = false; if (etat && etat.existe && !etat.finie) entrer(); return; }
  const r = await envoyer('/moi');
  if (r.code === 401) { deconnecte(); $('ca-staff').hidden = false; if (etat && etat.existe && !etat.finie) entrer(); return; }
  if (!r.ok) { setTimeout(identifier, 4000); return; }
  compte = r; sondageVote = r.sondageVote; voteProtection = r.voteProtection; $('b-connexion').hidden = true; $('b-staff').hidden = !r.staff;
  if (r.passe && r.passe !== passe) { passe = r.passe; if (cachee) { flux.close(); return connecter(); } }
  voletsVisibles(); afficherProtectionVote(etat && etat.protectionVote); inter('x-libre', !!r.joueur?.libre);
  if (r.joueur) installer(r.joueur); else if (etat && etat.existe && !etat.finie) entrer();
}
$('b-connexion').onclick = connexion; $('voir').onclick = () => { $('entree').hidden = true; };
/* Avertissements du staff : affichés un par un, à confirmer. */
let avisId = '';
function montrerAvis(l) {
  const a = l && l[0]; if (!a) { if ($('avis').open) $('avis').close(); return; }
  avisId = a.id; $('av-texte').textContent = a.texte; if (!$('avis').open) $('avis').showModal();
}
$('avis').oncancel = (e) => e.preventDefault();
$('av-ok').onclick = async () => {
  $('av-ok').disabled = true; const r = await envoyer('/avis', { id: avisId }); $('av-ok').disabled = false;
  if (r.ok) montrerAvis(r.avis); else { $('avis').close(); dire(r.erreur || 'Le serveur ne répond pas.'); }
};
function installer(j) {
  montrerAvis(j.avis);
  moi = j; pret = Date.now() + j.attente; 
  if (j.sac) { sac = null; recevoirSac(j.sac); chargerBoutique(); }
  $('entree').hidden = true; classement(); afficherSondage(etat && etat.sondage); afficherProtectionVote(etat && etat.protectionVote);
}
$('v-guide').onclick = () => { guideVisible = !guideVisible; $('v-guide').setAttribute('aria-pressed', guideVisible); redessine(); };
$('v-guide-opacity').oninput = () => { guideOpacite = +$('v-guide-opacity').value; redessine(); };
function recevoirGuide(d) {
  dessinGuide = null; $('v-guide').hidden = !d; $('v-guide-opacity').hidden = !d;
  if (d) {
    const c = document.createElement('canvas'); c.width = d.w; c.height = d.h;
    const g = c.getContext('2d'), image = g.createImageData(d.w, d.h), pixels = octets(d.pixels);
    for (let i = 0; i < pixels.length; i++) {
      if (pixels[i] === VIDE) continue;
      const [r, v, b] = PAL[pixels[i]]; image.data.set([r, v, b, 255], i * 4);
    }
    g.putImageData(image, 0, 0); dessinGuide = { ...d, canvas: c };
    guideOpacite = d.opacite; $('v-guide-opacity').value = guideOpacite; guideVisible = true;
    $('v-guide').setAttribute('aria-pressed', true);
  }
  redessine();
}
async function voterSondage(i) {
  if (!moi) return entrer();
  const r = await envoyer('/sondage/voter', { choix: i });
  if (!r.ok) return dire(r.erreur || 'Impossible d’enregistrer ton vote.');
  sondageVote = { id: r.id, choix: i }; afficherSondage(etat && etat.sondage);
}
function afficherSondage(s) {
  const panneauSondage = $('sondage');
  if (!s) {
    clearTimeout(sondageFinT); clearTimeout(sondageCacheT); sondageFinT = sondageCacheT = 0; sondageFinId = ''; sondageCle = '';
    panneauSondage.classList.remove('pixel-disparait'); panneauSondage.hidden = true; return;
  }
  if (!s.ouvert && sondageFinId === s.id && panneauSondage.hidden) return;
  if (s.ouvert && sondageFinId) {
    clearTimeout(sondageFinT); clearTimeout(sondageCacheT); sondageFinT = sondageCacheT = 0; sondageFinId = '';
    panneauSondage.classList.remove('pixel-disparait');
  }
  panneauSondage.hidden = false;
  $('sondage-q').textContent = s.question;
  const cle = JSON.stringify([s.id, s.options]);
  if (cle !== sondageCle) {
    sondageCle = cle; const conteneur = $('sondage-choix');
    conteneur.replaceChildren(...s.options.map((option, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.onclick = () => voterSondage(i); return b;
    }));
  }
  const dejaVote = sondageVote?.id === s.id, total = s.votes.reduce((a, b) => a + b, 0);
  [...$('sondage-choix').children].forEach((b, i) => {
    b.textContent = `${s.options[i]} · ${nb(s.votes[i])}`;
    b.disabled = !moi || !s.ouvert || dejaVote;
    b.setAttribute('aria-pressed', dejaVote && sondageVote.choix === i);
  });
  $('sondage-resultat').textContent = s.ouvert ? (dejaVote ? `Ton vote est enregistré · ${total} vote${total === 1 ? '' : 's'}` : moi ? `${total} vote${total === 1 ? '' : 's'} · un vote par joueur` : 'Connecte-toi et rejoins la guerre pour voter.') : `Sondage terminé · ${total} vote${total === 1 ? '' : 's'}`;
  if (!s.ouvert && sondageFinId !== s.id) {
    clearTimeout(sondageFinT); clearTimeout(sondageCacheT); panneauSondage.classList.remove('pixel-disparait'); sondageFinId = s.id;
    sondageFinT = setTimeout(() => {
      if (sondageFinId !== s.id) return;
      panneauSondage.classList.add('pixel-disparait');
      sondageCacheT = setTimeout(() => {
        if (sondageFinId !== s.id) return;
        panneauSondage.hidden = true; panneauSondage.classList.remove('pixel-disparait'); sondageCle = '';
        sondageCacheT = 0;
      }, 650);
    }, 3000);
  }
}
async function voterProtection(oui) {
  if (!moi) return entrer();
  const id = etat?.protectionVote?.id; if (!id || voteProtectionEnCours) return;
  voteProtectionEnCours = true; afficherProtectionVote(etat.protectionVote);
  try {
    const r = await envoyer('/protection/voter', { oui });
    if (!r.ok) {
      if (r.code === 409) {
        const m = await envoyer('/moi');
        if (m.ok) voteProtection = m.voteProtection;
      }
      return dire(r.erreur || 'Impossible d’enregistrer ton vote.');
    }
    voteProtection = { id, oui };
  } finally {
    voteProtectionEnCours = false; afficherProtectionVote(etat && etat.protectionVote);
  }
}
function afficherProtectionVote(p) {
  $('protection-vote').hidden = !p;
  if (!p) return;
  const dejaVote = voteProtection?.id === p.id;
  $('protection-vote-q').textContent = `Protéger « ${p.nom} » ?`;
  $('protection-vote-details').textContent = `Zone proposée : ${p.w} × ${p.h} cases à ${p.x}, ${p.y}.`;
  $('protection-vote-oui').disabled = $('protection-vote-non').disabled = voteProtectionEnCours || !moi || dejaVote;
  $('protection-vote-oui').setAttribute('aria-pressed', !!(dejaVote && voteProtection.oui));
  $('protection-vote-non').setAttribute('aria-pressed', !!(dejaVote && !voteProtection.oui));
  const info = !compte.nom ? 'Connecte-toi avec Discord pour voter.' : !moi ? 'Rejoins la guerre pour voter.' : dejaVote ? 'Ton vote est enregistré sur ton compte.' : 'Un vote par compte Discord.';
  $('protection-vote-resultat').textContent = `${p.oui} oui · ${p.non} non · clôture manuelle par le propriétaire · ${info}`;
}
$('protection-vote-oui').onclick = () => voterProtection(true);
$('protection-vote-non').onclick = () => voterProtection(false);
document.addEventListener('visibilitychange', () => { if (!document.hidden && jeton() && etat?.protectionVote) identifier(); });
$('entree').firstElementChild.onsubmit = async (ev) => {
  ev.preventDefault(); if (!compte.nom) return connexion();
  $('go').disabled = true; const r = await envoyer('/entrer'); $('go').disabled = false;
  if (!r.ok) { $('err').textContent = r.erreur || 'Impossible de rejoindre la guerre.'; return; }
  installer(r); vue.focus();
};

/* Panneaux */
/* Classement : une case tenue vaut un point, les défis en donnent en plus.
   Les pseudos viennent des joueurs : toujours en textContent. */
const maPlace = () => { if (!moi) return null; const k = (etat?.top || []).findIndex((q) => q.id === moi.id); return k >= 0 ? { rang: k + 1, s: etat.top[k].s } : moi.place; };
function lignesTop(n) { // les n premiers, et ma place à la fin si je n'y suis pas
  const l = (etat?.top || []).slice(0, n).map((q, k) => ({ ...q, rang: k + 1, moi: moi?.id === q.id })), p = maPlace();
  if (moi && !l.some((q) => q.moi)) { if (l.length === n) l.pop(); l.push({ nom: moi.nom, s: p?.s || 0, rang: p?.rang || null, moi: true }); }
  return l;
}
function ligneTop(q, max) {
  const li = document.createElement('li'); if (!q) { li.className = 'libre'; li.innerHTML = '<em>·</em><span>Place à prendre</span><strong>0</strong><i style="width:0"></i>'; return li; }
  li.className = q.moi ? 'moi' : ''; li.style.setProperty('--c', PODIUM[q.rang - 1] || AUTRES); li.innerHTML = '<em></em><span></span><strong></strong><i></i>';
  const [r, n, s, b] = li.children; r.textContent = q.rang || '-'; n.textContent = q.nom; n.title = q.nom; s.textContent = nb(q.s); b.style.width = `${q.s / max * 100}%`; return li;
}
let topCle = '';
function classement() {
  if (!etat) return;
  const l = lignesTop(4), dix = lignesTop(10), cle = JSON.stringify([l, dix, $('top').hidden]); if (cle === topCle) return; topCle = cle;
  const max = Math.max(1, ...dix.map((q) => q.s)), quatre = [0, 1, 2, 3].map((k) => l[k]);
  $('rang').replaceChildren(...quatre.map((q) => ligneTop(q, max))); $('dh-equipes').replaceChildren(...quatre.map((q) => ligneTop(q, max)));
  if (!$('top').hidden) $('top-liste').replaceChildren(...(dix.length ? dix.map((q) => ligneTop(q, max)) : [ligneTop()]));
}
// La colonne de droite montre une seule chose à la fois : le classement ou la boutique.
function colonne(id) {
  for (const [s, b] of [['top', 'v-top'], ['boutique', 'v-boutique']]) { $(s).hidden = s !== id; $(b).setAttribute('aria-pressed', s === id); }
  classement(); afficherBoutique();
}
$('v-top').onclick = () => colonne($('top').hidden ? 'top' : '');
$('v-boutique').onclick = () => { const o = $('boutique').hidden; localStorage.setItem('pw-boutique', o ? '1' : '0'); colonne(o ? 'boutique' : ''); if (o) chargerBoutique(); };

/* Boutique : les coins viennent des événements. Le serveur tient les comptes, la page affiche. */
let sac = null, articles = [], turboFin = 0, achat = false;
const coins = (n) => `<span class="coins">${icone('coin')}${nb(n)}</span>`;
function recevoirSac(s) {
  const plus = sac ? s.coins - sac.coins : 0; sac = s; turboFin = Date.now() + s.turbo;
  $('v-coins').innerHTML = $('bq-solde').innerHTML = coins(s.coins);
  if (plus > 0) { $('v-boutique').querySelector('.plus')?.remove(); const p = document.createElement('span'); p.className = 'plus'; p.textContent = `+${plus}`; p.onanimationend = () => p.remove(); $('v-boutique').append(p); }
  afficherBoutique(); redessine();
}
async function chargerBoutique() {
  const r = await envoyer('/boutique'); if (!r.ok || !moi) return;
  if (!articles.length) {
    articles = r.articles;
    $('bq-aide').textContent = `Pose des pixels pendant un événement pour gagner jusqu'à ${r.regles.plafond} coins. Un défi gagné en rapporte ${r.regles.victoire} de plus.`;
    $('bq-liste').replaceChildren(...articles.map((a) => {
      const li = document.createElement('li'); li.innerHTML = `<button data-id="${a.id}">${icone({ turbo: 'ruee', bombe: 'peinture' }[a.id] || a.id)}<span><b>${a.nom}</b><small></small></span>${coins(a.prix)}</button>`;
      li.firstChild.onclick = () => acheter(a); return li;
    }));
    $('v-boutique').hidden = false; taille();
    if (!tel() && !mCouche.matches && localStorage.getItem('pw-boutique') !== '0' && $('top').hidden) colonne('boutique');
  }
  recevoirSac(r.sac);
}
function afficherBoutique() {
  if ($('boutique').hidden || !sac) return;
  const ferme = !etat?.existe || !etat.commencee || etat.finie || !!etat.pause;
  for (const li of $('bq-liste').children) {
    const b = li.firstChild, a = articles.find((q) => q.id === b.dataset.id), arme = sac.arme?.type === a.id, turbo = a.id === 'turbo' && turboFin > Date.now(), manque = a.prix - sac.coins;
    const t = arme ? (a.id === 'pinceau' ? `Prêt, encore ${sac.arme.n} pixel${sac.arme.n > 1 ? 's' : ''}` : 'Prêt, pose ton prochain pixel') : turbo ? `Actif, encore ${duree(turboFin - Date.now())}`
      : ferme ? 'Boutique fermée pour l\'instant' : manque > 0 ? `Il te manque ${manque} coin${manque > 1 ? 's' : ''}` : a.charges && sac.arme ? 'Utilise d\'abord ton achat en cours' : a.id === 'recharge' && Date.now() >= pret ? 'À utiliser pendant ton attente' : a.quoi;
    b.classList.toggle('actif', arme || turbo); b.disabled = achat || t !== a.quoi; b.title = a.quoi;
    const s = b.querySelector('small'); if (s.textContent !== t) s.textContent = t;
  }
}
async function acheter(a) {
  if (achat) return; achat = true; afficherBoutique();
  const r = await envoyer('/acheter', { article: a.id }); achat = false;
  if (r.ok) { pret = Date.now() + r.attente; recevoirSac(r.sac); dire(a.charges ? `${a.nom} : clique sur la toile pour l'utiliser.` : a.id === 'turbo' ? 'Turbo actif pour 5 minutes.' : 'Tu peux poser un pixel.'); }
  else { afficherBoutique(); dire(r.erreur || 'L\'achat n\'a pas marché.'); }
}
// Hors des dix premiers, ma place n'est pas dans le direct : je la demande de temps en temps.
setInterval(async () => {
  if (!moi || document.hidden || !etat?.existe || etat.finie || etat.top.some((q) => q.id === moi.id)) return;
  const r = await envoyer('/place'); if (r.ok && moi) { moi.place = r; classement(); }
}, 10e3);
function infosEntree() {
  if ($('entree').hidden || !etat) return; const avant = etat.existe && !etat.commencee;
  $('en-nom').textContent = avant ? 'Début dans' : 'Fin dans'; $('en-temps').textContent = duree((avant ? etat.debut : etat.fin) - maintenant());
  $('en-delai').textContent = etat.delai ? attente(etat.delai) : 'Sans attente'; $('en-joueurs').textContent = `${nb(etat.participants)} joueur${etat.participants > 1 ? 's' : ''}`;
}
function duree(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), d = (n) => String(n).padStart(2, '0');
  if (h >= 72) return `${Math.floor(h / 24)} j ${d(h % 24)} h`;
  return h ? `${h} h ${d(m)}` : `${m}:${d(s % 60)}`;
}
const attente = (ms) => (ms > 90e3 ? duree(ms) : `${Math.ceil(ms / 1000)} s`);
function afficherDerniereHeure() {
  const active = !!(etat?.derniereHeure && !etat.finie), panneauFinal = $('derniere-heure');
  const change = panneauFinal.hidden === active;
  document.body.classList.toggle('derniere-heure', active);
  panneauFinal.hidden = !active; if (change && !bouge) entiere();
  if (!active) return;
  $('dh-temps').textContent = duree(etat.derniereHeureFin - maintenant());
}
function horloge() {
  if (!etat) return;
  const avant = etat.existe && !etat.commencee;
  $('t-nom').textContent = !etat.existe || etat.finie ? 'Guerre' : avant ? 'Début dans' : 'Fin dans';
  $('temps').textContent = !etat.existe ? 'Fermée' : etat.finie ? 'Terminée' : avant ? duree(etat.debut - maintenant()) : duree(etat.fin - (etat.pause || Date.now() + decal));
  const a = pret - Date.now();
  $('attente').hidden = etat.existe && !avant;
  if (!etat.existe) { $('at-titre').textContent = 'Aucune guerre en cours'; $('at-temps').textContent = ''; $('at-texte').textContent = 'La prochaine sera annoncée sur le Discord.'; }
  else if (avant) { $('at-titre').textContent = 'La guerre commence dans'; $('at-temps').textContent = duree(etat.debut - maintenant()); $('at-texte').textContent = new Date(etat.debut).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); }
  $('pret').textContent = !etat.existe ? 'Fermé' : avant ? 'Bientôt' : etat.finie ? 'Terminé' : etat.pause ? 'En pause' : actif('arret') ? 'Temps arrêté' : a > 0 ? attente(a) : 'Prêt';
  $('aide').textContent = !etat.existe ? 'Aucune guerre en cours' : avant ? 'La toile ouvre au début de la guerre' : etat.finie ? 'Regarde le timelapse' : etat.pause ? 'Le staff a mis la partie en pause' : actif('arret') ? 'Personne ne peut poser' : a > 0 ? 'avant ton prochain pixel' : moi && moi.n ? `${nb(moi.n)} pixel${moi.n > 1 ? 's' : ''} posé${moi.n > 1 ? 's' : ''}` : 'Choisis une couleur, puis clique sur la toile';
  $('jauge').style.transform = `scaleX(${a > 0 ? 1 - Math.min(1, a / delai) : 1})`;
  afficherDerniereHeure(); infosEntree(); alertes(); afficherBoutique(); if (!$('staff').hidden) panneauStaff();
}
setInterval(() => { horloge(); }, 200);
function alertes() {
  const l = Object.keys(EVTS).filter((t) => actif(t) && !(t === 'meteorite' && actif('pluie')));
  const z0 = $('alertes'), cle = l.join();
  if (z0.dataset.cle !== cle) {
    z0.dataset.cle = cle; z0.replaceChildren(...l.map((t) => {
      const d = document.createElement('div'); d.className = 'al'; d.dataset.t = t; d.style.setProperty('--c', EVTS[t].c);
      d.innerHTML = `<div><b></b><span></span></div>${EVTS[t].lieu ? '<button>Y aller</button>' : ''}`;
      d.querySelector('b').textContent = actif(t).nom || EVTS[t].nom;
      if (EVTS[t].lieu) d.lastChild.onclick = () => { const e = actif(t); if (e) aller(e.x, e.y, Math.max(6, Math.min(20, 380 / (2 * e.r)))); };
      return d;
    }));
  }
  for (const d of z0.children) {
    const t = d.dataset.t, e = actif(t), r = duree(e.fin - maintenant());
    d.querySelector('span').textContent = t === 'breche' ? `${e.reste} case${e.reste > 1 ? 's' : ''} · ${r}` : t === 'strategique' || t === 'course' ? `${e.tete ? `${e.tete} mène` : 'Personne en tête'} · ${r}` : r;
  }
}

/* Panneau staff */
let joueursT, volet = 'evts';
// Quand le propriétaire se réserve les commandes, « Gérer » redescend à « Modérer ».
const droits = () => (compte.staff === 2 && etat && etat.reserve ? 1 : compte.staff);
const OUVERTS = ['toile', 'gens']; // onglets de « Modérer »
function voletsVisibles() {
  const n = droits(); document.querySelectorAll('#volets button').forEach((b) => { b.hidden = b.dataset.v === 'moi' ? n < 3 : n < 2 && !OUVERTS.includes(b.dataset.v); });
  document.querySelectorAll('#staff [data-n]').forEach((b) => { b.hidden = n < +b.dataset.n; });
  if (!$('staff').hidden && ((n < 2 && !OUVERTS.includes(volet)) || (n < 3 && volet === 'moi'))) ouvrirVolet('gens');
}
// Interrupteur : une ligne avec son état à droite.
function inter(id, o) { const b = $(id), t = o ? 'Oui' : 'Non'; b.setAttribute('aria-pressed', !!o); if (b.lastElementChild.textContent !== t) b.lastElementChild.textContent = t; }
function panneau(o) {
  $('staff').hidden = !o; document.body.classList.toggle('gere', o); $('b-staff').setAttribute('aria-expanded', o); clearInterval(joueursT);
  if (o) { finMode(); if (droits() < 2 && !OUVERTS.includes(volet)) volet = 'gens'; ecrireDuree('d', etat ? etat.delai / 1000 : 60); $('cadence').value = etat?.cadence || 4; $('t-fin').value = etat ? dateLocale(etat.fin) : ''; panneauStaff(); ouvrirVolet(volet); }
  if (!bouge) entiere(); redessine();
}
$('b-staff').onclick = () => panneau($('staff').hidden);
function ouvrirVolet(v) {
  volet = v; clearInterval(joueursT);
  document.querySelectorAll('#volets button').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.v === v); $('v-' + b.dataset.v).hidden = b.dataset.v !== v; });
  $('lance').hidden = v !== 'evts'; $('s-corps').scrollTop = 0;
  chargerJoueurs(); joueursT = setInterval(chargerJoueurs, 2000);
}
document.querySelectorAll('#volets button').forEach((b) => { b.onclick = () => ouvrirVolet(b.dataset.v); });
function mettre(id, t) { if (!$(id).classList.contains('sur') && $(id).textContent !== t) $(id).textContent = t; }
const maintenant = () => (etat && etat.pause) || Date.now() + decal;
const actif = (t) => etat && (t === 'breche' ? etat.breche : etat.evts.find((e) => e.type === t));
/* Événements : une tuile chacun. On choisit, on règle la durée en bas, on lance. */
let choisiEvt = 'ruee', dureeChoisie = ''; // 'm:<id>' pour un événement créé par le propriétaire ; '' : durée normale
const modeleDe = (k) => (k.startsWith('m:') ? modeles.find((q) => q.id === k.slice(2)) : null);
const actifDe = (k) => { if (!k.startsWith('m:')) return actif(k); const q = modeleDe(k), a = actif('perso'); return q && a && a.nom === q.nom ? a : null; };
const court = (s) => (s < 60 || (s < 120 && s % 60) ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ''}` : `${Math.floor(s / 3600)} h${s % 3600 ? ` ${Math.floor(s % 3600 / 60)}` : ''}`);
function tuile(k, nom, type, s) {
  const b = document.createElement('button'); b.className = 'tuile'; b.dataset.k = k; b.dataset.s = court(s); b.style.setProperty('--c', EVTS[type].c); b.setAttribute('aria-pressed', k === choisiEvt);
  b.innerHTML = `${icone(type)}<b></b><small></small>`; b.querySelector('b').textContent = nom; b.lastElementChild.textContent = b.dataset.s; b.onclick = () => choisirEvt(k); return b;
}
function famille(nom, n) { const d = document.createElement('div'); d.className = 'famille'; if (n) d.dataset.n = n; d.innerHTML = '<h3></h3><div></div>'; d.firstChild.textContent = nom; $('tuiles').append(d); return d; }
for (const [nom, l] of FAMILLES) famille(nom, EVTS[l[0]].ex ? 3 : 0).lastChild.append(...l.map((t) => tuile(t, EVTS[t].nom, t, EVTS[t].s)));
const familleMoi = famille('Tes événements', 3);
function choisirEvt(k) {
  if (cible) finMode();
  choisiEvt = k; dureeChoisie = ''; const q = modeleDe(k), v = EVTS[q ? 'perso' : k];
  document.querySelectorAll('.tuile').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k));
  $('lance').style.setProperty('--c', v.c); $('l-icone').innerHTML = icone(q ? 'perso' : k); $('l-nom').textContent = q ? q.nom : v.nom;
  $('l-quoi').textContent = q ? [q.texte, q.vitesse > 1 && `Vitesse x${q.vitesse}`, q.points && `+${q.points} par pixel`, q.nuit && 'Dans le noir'].filter(Boolean).join('. ') || 'Ton événement.' : v.dit;
  const choix = q ? [] : [['', 'Normale'], ...[15, 30, 60, 300, 600, 1800].filter((s) => s <= v.max && s !== v.s).slice(0, 4).map((s) => [s, court(s)]), ['libre', 'Autre']];
  $('l-durees').replaceChildren(...choix.map(([s, t]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { dureeChoisie = s; majDurees(); }; b.dataset.s = s; return b; }));
  majDurees(); majLance();
}
function majDurees() { for (const b of $('l-durees').children) b.setAttribute('aria-pressed', b.dataset.s === String(dureeChoisie)); $('e-libre').hidden = dureeChoisie !== 'libre'; }
function dureeEvt() { // undefined : durée normale ; null : saisie invalide
  if (dureeChoisie !== 'libre') return dureeChoisie || undefined;
  const s = lireDuree('e'), max = EVTS[choisiEvt]?.max || 7200; if (s >= 5 && s <= max) return s; dire(`Choisis une durée entre 5 s et ${court(max)}.`); return null;
}
function majLance() {
  const a = !!actifDe(choisiEvt), q = modeleDe(choisiEvt), vise = !q && EVTS[choisiEvt]?.lieu;
  $('l-durees').hidden = a || !!q; $('e-libre').hidden = a || dureeChoisie !== 'libre'; $('l-viser').hidden = a || !vise; $('l-suppr').hidden = a || !q;
  mettre('l-go', a ? 'Arrêter' : vise ? 'Lancer au hasard' : 'Lancer'); $('l-go').classList.toggle('stop', a);
}
$('l-go').onclick = () => {
  const q = modeleDe(choisiEvt); if (actifDe(choisiEvt)) return ordre('arreter', { type: q ? 'perso' : choisiEvt });
  if (q) return ordre('perso', { modele: q.id });
  const s = dureeEvt(); if (s !== null) ordre('lancer', { type: choisiEvt, s });
};
$('l-viser').onclick = () => { if (dureeEvt() !== null) viserEvt(choisiEvt); };
$('l-suppr').onclick = async () => { const q = modeleDe(choisiEvt); if (q && confirme($('l-suppr'))) { await ordre('supprimer', { modele: q.id }); chargerJoueurs(); } };
function majEvts() { // appelé cinq fois par seconde : on ne touche qu'à ce qui a changé
  for (const b of document.querySelectorAll('.tuile')) {
    const a = actifDe(b.dataset.k), t = a ? duree(a.fin - maintenant()) : b.dataset.s; b.classList.toggle('on', !!a); if (b.lastElementChild.textContent !== t) b.lastElementChild.textContent = t;
  }
  const l = Object.keys(EVTS).filter((t) => actif(t) && !(t === 'meteorite' && actif('pluie'))), u = $('encours'), cle = l.join(); u.hidden = !l.length;
  if (u.dataset.cle !== cle) {
    u.dataset.cle = cle; u.replaceChildren(...l.map((t) => {
      const li = document.createElement('li'); li.dataset.t = t; li.style.setProperty('--c', EVTS[t].c); li.innerHTML = '<div><b></b><small></small></div>'; li.querySelector('b').textContent = actif(t).nom || EVTS[t].nom;
      if (!EVTS[t].ex && t !== 'perso' || droits() > 2) { const b = document.createElement('button'); b.textContent = 'Arrêter'; b.onclick = () => ordre('arreter', { type: t }); li.append(b); } return li;
    }));
  }
  for (const li of u.children) li.querySelector('small').textContent = `Encore ${duree(actif(li.dataset.t).fin - maintenant())}`;
  majLance();
}
function panneauStaff() {
  if (!etat || $('staff').hidden) return;
  let plein = 0; for (let i = 0; i < L * HT; i++) if (toile[i] !== VIDE) plein++;
  const pct = `${(plein / L / HT * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`, ouverte = etat.existe && !etat.finie;
  mettre('c-ligne', nb(etat.enLigne)); mettre('c-rempli', pct); mettre('c-poses', nb(etat.poses));
  mettre('s-phase', !etat.existe ? 'Aucune guerre' : etat.finie ? 'Guerre terminée' : !etat.commencee ? 'Guerre programmée' : etat.pause ? 'En pause' : 'En cours');
  mettre('s-reste', !ouverte ? '' : !etat.commencee ? `Début dans ${duree(etat.debut - maintenant())}` : `Encore ${duree(etat.fin - maintenant())}`);
  voletsVisibles();
  $('s-commencer').hidden = !ouverte || etat.commencee; $('s-pause').hidden = !ouverte || !etat.commencee; mettre('s-pause', etat.pause ? 'Reprendre' : 'Mettre en pause');
  $('f-guerre').hidden = ouverte; $('p-encours').hidden = !ouverte; $('s-simules').hidden = !etat.dev; finPrevue();
  inter('s-derniere-heure', etat.derniereHeure); $('s-derniere-heure').disabled = !etat.commencee; inter('s-auto', etat.auto); inter('s-zone', etat.zoneFermee); inter('s-simules', etat.simules); inter('x-reserver', etat.reserve);
  mettre('x-etat', etat.couverte ? 'Le jeu est caché : les joueurs voient la page d\'attente, seul le staff peut jouer.' : 'Le jeu est ouvert à tous.');
  mettre('x-cacher', etat.couverte ? 'Ouvrir à tous' : 'Cacher le jeu');
  mettre('x-dim', `La toile fait ${L} × ${HT}, 400 × 400 au plus. Ce qui est ajouté ne peut pas être retiré.`);
  if (volet === 'evts') majEvts();
}
// Les actions qui effacent demandent un deuxième clic.
function confirme(b) {
  if (!b.dataset.sur || b.classList.contains('sur')) { clearTimeout(b.t); if (b.dataset.sur) { b.classList.remove('sur'); b.textContent = b.avant; } return true; }
  b.avant = b.textContent; b.classList.add('sur'); b.textContent = b.dataset.sur;
  b.t = setTimeout(() => { b.classList.remove('sur'); b.textContent = b.avant; }, 3500); return false;
}
async function ordre(a, d) { const r = await envoyer(`/staff/${a}`, d); if (!r.ok) dire(r.erreur || 'Action refusée.'); else if (r.dit) dire(r.dit); return r; }
document.querySelectorAll('#staff [data-a]').forEach((b) => {
  b.onclick = () => { if (confirme(b)) ordre(b.dataset.a, {}); };
});
/* Durées : un nombre et son unité, <id> et <id>-u. */
const lireDuree = (id) => Math.round(+$(id === 'e' ? 'e-n' : id === 't' ? 't-n' : id).value * +$(`${id}-u`).value);
function ecrireDuree(id, s) { const u = s && s % 3600 === 0 ? 3600 : s && s % 60 === 0 ? 60 : 1; $(id).value = s / u; $(`${id}-u`).value = u; }
const dateLocale = (t) => new Date(t - new Date(t).getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
$('t-rapide').onclick = (e) => { const b = e.target.closest('button'); if (b) ordre('temps', { min: +b.dataset.min }); };
$('f-cadence').onsubmit = (e) => { e.preventDefault(); ordre('cadence', { min: +$('cadence').value }); };
$('f-temps').onsubmit = (e) => { e.preventDefault(); ordre('temps', { min: lireDuree('t') * +(e.submitter?.value || 1) }); };
$('f-fin').onsubmit = (e) => { e.preventDefault(); ordre('temps', { fin: new Date($('t-fin').value).getTime() }); };
$('f-delai').onsubmit = (e) => { e.preventDefault(); ordre('delai', { s: lireDuree('d') }); };
const minutesGuerre = () => +$('g-jours').value * 1440 + +$('g-heures').value * 60 + +$('g-minutes').value;
function finPrevue() {
  const m = minutesGuerre(), d = $('g-debut').value; if (!(m > 0)) return mettre('g-fin', 'Choisis une durée.');
  mettre('g-fin', `Fin le ${new Date((d ? new Date(d).getTime() : Date.now()) + m * 60e3).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`);
}
$('f-guerre').onsubmit = async (e) => {
  e.preventDefault(); const d = $('g-debut').value;
  await ordre('programmer', { debut: d ? new Date(d).getTime() : 0, minutes: minutesGuerre(), s: lireDuree('g') });
};
const voirAnnonce = (o) => { $('f-annonce').hidden = !o; $('b-annonce').setAttribute('aria-expanded', o); if (o) $('annonce').focus(); };
$('b-annonce').onclick = () => voirAnnonce($('f-annonce').hidden);
$('f-annonce').onsubmit = async (e) => { e.preventDefault(); if ((await ordre('annonce', { texte: $('annonce').value })).ok) { $('annonce').value = ''; voirAnnonce(false); } };

/* Onglet du propriétaire */
let modeles = [], texteLu = false, dessinsStaff = [], dessinGuideId = null, dessinsCle = '';
function afficherProtections(l) {
  const cle = JSON.stringify(l || []); if (cle === protectionsCle) return; protectionsCle = cle;
  const u = $('protections');
  u.replaceChildren(...(l || []).map((p) => {
    const li = document.createElement('li'); li.innerHTML = '<div><b></b><small></small></div><button data-off>Pause</button><button data-delete data-sur="Confirmer">Supprimer</button>';
    li.querySelector('b').textContent = p.nom; li.querySelector('small').textContent = `${p.w ?? p.taille} × ${p.h ?? p.taille} · ${p.active ? 'active' : `inactive${p.reprise ? ` jusqu’à ${new Date(p.reprise).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}`}`;
    const [off, del] = li.querySelectorAll('button'); off.textContent = p.active ? 'Désactiver' : 'Désactivée'; off.disabled = !p.active; off.onclick = () => ordre('protectionOff', { id: p.id, minutes: +$('x-protection-minutes').value });
    del.onclick = async () => { if (confirme(del)) { await ordre('protectionSupprimer', { id: p.id }); afficherProtections(etat?.protections); } };
    return li;
  }));
  if (!l?.length) { const li = document.createElement('li'); li.innerHTML = '<div><small>Aucune œuvre protégée.</small></div>'; u.append(li); }
}
function montrerDessins(l, guide) {
  dessinsStaff = l || []; dessinGuideId = guide && guide.id;
  const cle = JSON.stringify([dessinsStaff, dessinGuideId]); if (cle === dessinsCle) return; dessinsCle = cle;
  const liste = $('dessins'), select = $('x-guide-dessin');
  liste.replaceChildren(); select.replaceChildren();
  for (const d of dessinsStaff) {
    const o = document.createElement('option'); o.value = d.id; o.textContent = `${d.nom} · ${d.w} × ${d.h}`; select.append(o);
    const li = document.createElement('li'); li.innerHTML = '<div><b></b><small></small></div><button data-show>Afficher</button><button data-delete>Supprimer</button>';
    li.querySelector('b').textContent = d.nom; li.querySelector('small').textContent = `${d.w} × ${d.h} pixels`;
    li.querySelector('[data-show]').onclick = () => { select.value = d.id; $('x-guide-x').value = selectionDessin?.x ?? 0; $('x-guide-y').value = selectionDessin?.y ?? 0; $('f-guide').hidden = false; $('x-guide-opacity').value = $('v-guide-opacity').value || 35; $('f-guide').requestSubmit(); };
    li.querySelector('[data-delete]').onclick = async (e) => { const b = e.currentTarget; if (confirme(b)) { await ordre('supprimerDessin', { id: d.id }); chargerJoueurs(); } };
    liste.append(li);
  }
  $('f-guide').hidden = !dessinsStaff.length;
  $('b-guide-off').hidden = !dessinGuideId;
}
function montrerModeles() {
  const cle = JSON.stringify(modeles); if (familleMoi.dataset.cle === cle) return; familleMoi.dataset.cle = cle;
  familleMoi.children[1].replaceChildren(...modeles.map((q) => tuile(`m:${q.id}`, q.nom, 'perso', q.s)));
  familleMoi.querySelector('p')?.remove(); if (!modeles.length) { const p = document.createElement('p'); p.textContent = 'Aucun pour l\'instant. Tu peux en créer dans l\'onglet Exclusif.'; familleMoi.append(p); }
  if (choisiEvt.startsWith('m:') && !modeleDe(choisiEvt)) choisirEvt('ruee');
}
$('f-texte').onsubmit = (e) => { e.preventDefault(); ordre('texte', { texte: $('x-texte').value }); };
$('b-capture-dessin').onclick = () => { finMode(); dessinSelectionType = 'dessin'; dessinSelection = true; selectionDessin = null; $('f-save-dessin').hidden = $('f-protection').hidden = true; panneau(false); dire('Fais glisser sur la toile pour sélectionner le dessin.'); };
$('b-capture-protection').onclick = () => { finMode(); dessinSelectionType = 'protection'; dessinSelection = true; selectionDessin = null; $('f-protection').hidden = $('f-save-dessin').hidden = true; panneau(false); dire('Sélectionne l’œuvre à soumettre au vote.'); };
$('b-protection-terminer').onclick = (e) => { if (confirme(e.currentTarget)) ordre('protectionTerminer'); };
$('f-save-dessin').onsubmit = async (e) => {
  e.preventDefault(); if (!selectionDessin) return;
  const { x, y, l: w, h } = selectionDessin, p = new Uint8Array(w * h).fill(VIDE);
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const c = toile[(y + b) * L + x + a]; p[b * w + a] = estCouleur(c) ? c : VIDE; }
  let brut = ''; for (const c of p) brut += String.fromCharCode(c);
  const r = await ordre('dessin', { nom: $('x-dessin-nom').value, w, h, pixels: btoa(brut) });
  if (r.ok) { $('f-save-dessin').reset(); $('f-save-dessin').hidden = true; selectionDessin = null; chargerJoueurs(); redessine(); }
};
$('f-protection').onsubmit = async (e) => {
  e.preventDefault(); if (!selectionDessin) return;
  const { x, y, l: w, h } = selectionDessin;
  const r = await ordre('protectionDemander', { nom: $('x-protection-nom').value, x, y, w, h });
  if (r.ok) { $('f-protection').reset(); $('f-protection').hidden = true; selectionDessin = null; chargerJoueurs(); redessine(); }
};
$('b-protection-annuler').onclick = () => ordre('protectionAnnuler');
$('f-guide').onsubmit = async (e) => { e.preventDefault(); await ordre('guider', { id: $('x-guide-dessin').value, x: +$('x-guide-x').value, y: +$('x-guide-y').value, opacite: +$('x-guide-opacity').value }); };
$('b-guide-off').onclick = () => ordre('guideOff');
$('f-sondage').onsubmit = async (e) => {
  e.preventDefault(); const options = $('x-sondage-options').value.split(/\r?\n/).map((v) => v.trim()).filter(Boolean);
  const r = await ordre('sondage', { question: $('x-sondage-q').value, options });
  if (r.ok) { $('f-sondage').reset(); }
};
$('b-sondage-close').onclick = () => ordre('fermerSondage');
$('f-creer').onsubmit = async (e) => {
  e.preventDefault(); const r = await ordre('creer', { nom: $('x-nom').value, texte: $('x-mot').value, s: lireDuree('x'), vitesse: +$('x-vit').value, points: +$('x-pts').value, nuit: $('x-nuit').checked });
  if (r.ok) { $('f-creer').reset(); await chargerJoueurs(); const q = modeles.at(-1); ouvrirVolet('evts'); if (q) { choisirEvt(`m:${q.id}`); document.querySelector(`[data-k="m:${q.id}"]`)?.scrollIntoView({ block: 'nearest' }); } }
};
$('f-grand').onsubmit = (e) => { e.preventDefault(); if (confirme($('x-grand'))) ordre('agrandir', { cote: $('x-cote').value, n: +$('x-taille').value }); };

$('x-libre').onclick = async () => { const r = await ordre('sansattente', {}); if (r.ok) { pret = 0; inter('x-libre', r.libre); } };

/* Page d'attente, tant que le jeu est caché aux joueurs */
let cachee = false, passe = '', premiere = 0;
DECOR.forEach(([art, c]) => { const li = document.createElement('li'); li.style.background = c; li.innerHTML = `<img src="/ressources/maintenance/dept-${art}.webp" alt="">`; $('ca-deps').append(li); });
$('ca-staff').onclick = connexion;
const grain = (w) => (w < 700 ? 13 : Math.max(22, Math.round(w / 90)));
function pixelsCache() { // chaque colonne monte plus ou moins haut, en gros pixels
  const c = $('ca-px'), w = c.clientWidth, h = c.clientHeight, p = grain(w); if (!w || !h) return; c.width = w; c.height = h; const g = c.getContext('2d');
  for (let a = 0; a * p < w; a++) { const e = DECOR[Math.min(3, Math.floor(a * p / w * 4))][1]; for (let b = 0; b * p < h; b++) if (Math.random() < (1 - b * p / h) ** 2.2) { g.fillStyle = e; g.fillRect(a * p, h - (b + 1) * p, p, p); } }
}
/* Ouverture à tous : les pixels du bas montent et remplissent l'écran, le V de
   Voidline s'y dessine, puis tout éclate depuis le centre et montre la toile. */
let leve = null; // révélation en cours : { fin }
// Chacun ne la voit qu'une fois, à l'ouverture ou à sa première visite ensuite.
const VUE = 'pw-ouverture-vue', dejaVue = () => { try { return localStorage.getItem(VUE) === '1'; } catch { return true; } };
const marquerVue = () => { try { localStorage.setItem(VUE, '1'); } catch { /* ignoré */ } };
function reveler(plein, apres) { // plein : écran couvert ; apres : fini
  if (leve) leve.fin();
  if (document.hidden || calme.matches) { plein(); return apres(); }
  const c = $('reveal'), w = c.width = innerWidth, h = c.height = innerHeight, g = c.getContext('2d'), p = grain(w), C = Math.ceil(w / p), R = Math.ceil(h / p), l = [];
  const mx = (C - 1) / 2, my = (R - 1) / 2, H = Math.round(Math.min(27, R * .55, C * .58)), k = H / 27, loin = Math.hypot(mx, my);
  const dansV = (a, b) => { const y = b - my + H / 2, d = Math.abs(a - mx), o = (H - 1 - y) * .42; return y >= 0 && y < H && d >= o - .5 && d < o + 6 * k; };
  for (let a = 0; a < C; a++) for (let b = 0; b < R; b++) {
    const e = Math.min(3, Math.max(0, Math.floor((a + (Math.random() - .5) * 3) / C * 4))), v = dansV(a, b), n = Math.random();
    l.push({ x: a * p, y: h - (R - b) * p, c: COULEURS[4 + e * 2 + (n < .16 ? 1 : 0)][0], v: v ? 1250 + (b - my + H / 2) / H * 450 : 0,
      a: (R - b) / R * 750 + Math.random() * 280, d: 2300 + Math.hypot(a - mx, b - my) / loin * 850 + Math.random() * 260 + (v ? 200 : 0) });
  }
  const t0 = performance.now(); let anim = 0, couvert = false, fini = false;
  const couvre = () => { if (!couvert) { couvert = true; plein(); } };
  const moi = { fin() { if (fini) return; fini = true; cancelAnimationFrame(anim); clearTimeout(t1); clearTimeout(t2); c.hidden = true; if (leve === moi) leve = null; } };
  const pas = () => {
    const t = performance.now() - t0; g.clearRect(0, 0, w, h);
    for (const q of l) {
      const s = Math.min(1, (t - q.a) / 170, 1 - (t - q.d) / 300); if (s <= 0) continue;
      const m = Math.ceil(p * s), o = Math.floor((p - m) / 2); g.fillStyle = q.v && t > q.v ? '#FFFFFF' : q.c; g.fillRect(q.x + o, q.y + o, m, m);
    }
    anim = requestAnimationFrame(pas);
  };
  // Minuteries à part : la page s'ouvre même si l'onglet passe en arrière-plan.
  const t1 = setTimeout(couvre, 1240), t2 = setTimeout(() => { couvre(); moi.fin(); apres(); }, 3750);
  leve = moi; c.hidden = false; pas();
}
$('x-reveal').onclick = () => { panneau(false); reveler(() => {}, () => panneau(true)); };
function couvrir(texte) {
  clearTimeout(premiere); if (leve) leve.fin();
  const deja = cachee; cachee = true; panneau(false); fermerFilm(); $('entree').hidden = true; $('cache').hidden = false; $('regles').close();
  $('ca-texte').textContent = texte || 'La toile n\'est pas encore ouverte. L\'ouverture sera annoncée sur le Discord.';
  moi = null; etat = null; recevoirGuide(null); afficherSondage(null); afficherProtectionVote(null); toile.fill(VIDE); equipe.fill(0); file.length = 0; if (!deja) { toutPeindre(); pixelsCache(); identifier(); }
}

/* Liste des joueurs : les lignes sont gardées pour ne pas perdre un clic en cours. */
function montrerActions(l) {
  $('actions').hidden = !l.length;
  $('actions').lastElementChild.replaceChildren(...l.map((a) => { const li = document.createElement('li'); li.textContent = `${new Date(a.t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${a.qui} ${a.quoi}`; return li; }));
}
const lignes = new Map(); let joueurs = [];
async function chargerJoueurs() {
  try { const r = await fetch(`${API}/staff/joueurs`, { headers: { authorization: `Bearer ${jeton()}` } }); if (!r.ok) return; const d = await r.json(); joueurs = d.joueurs; montrerActions(d.actions);
    if (d.dessins) montrerDessins(d.dessins, d.guide);
    if (d.modeles) { modeles = d.modeles; montrerModeles(); if (!texteLu) { texteLu = true; $('x-texte').value = d.texte; } }
  } catch { return; }
  listeJoueurs();
}
let tri = 's';
$('tri').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tri = b.dataset.tri; for (const q of $('tri').children) q.setAttribute('aria-pressed', q === b); listeJoueurs(); };
function listeJoueurs() {
  for (const j of joueurs) j.s = j.tient + j.points;
  joueurs.sort((a, b) => (tri === 'n' ? b.n - a.n : b.s - a.s) || a.id - b.id);
  const f = $('cherche').value.trim().toLowerCase(), ids = new Set(); let vus = 0;
  joueurs.forEach((j) => {
    ids.add(j.id); let li = lignes.get(j.id);
    if (!li) {
      li = document.createElement('li');
      li.innerHTML = '<button class="j" aria-expanded="false"><i></i><span><u></u><small></small></span><em></em></button><div class="a" hidden><button data-j="voir">Voir</button><button data-j="annuler" data-sur="Confirmer">Annuler ses pixels</button><button data-j="avertir">Avertir</button><button data-j="suspendre">Suspendre</button><button data-j="points">Points</button></div><form class="joint" hidden><input type="number" min="-5000" max="5000" value="100" required aria-label="Points à donner, négatif pour retirer"><button class="plein">Donner</button></form><form class="joint av" hidden><input maxlength="160" required autocomplete="off" value="Dessin interdit par les règles." aria-label="Raison de l\'avertissement"><button class="plein">Avertir</button></form>';
      li.dataset.id = j.id; lignes.set(j.id, li);
    }
    const q = (s) => li.querySelector(s);
    q('i').textContent = vus + 1; q('u').textContent = j.nom; q('small').textContent = j.suspendu ? 'suspendu' : j.simule ? 'simulé' : j.averti ? `${j.averti} avertissement${j.averti > 1 ? 's' : ''}` : moi && moi.id === j.id ? 'toi' : '';
    q('em').textContent = tri === 'n' ? `${nb(j.n)} posé${j.n > 1 ? 's' : ''}` : `${nb(j.s)} pt${j.s > 1 ? 's' : ''}`; q('.j').title = `${nb(j.tient)} cases tenues, ${nb(j.points)} points gagnés, ${nb(j.n)} pixels posés`;
    const [v, a, w, s, g] = q('.a').children; w.disabled = j.simule; g.hidden = droits() < 3; v.disabled = j.dernier == null; a.disabled = !j.tient; s.disabled = j.simule; s.textContent = j.suspendu ? 'Réactiver' : 'Suspendre';
    li.className = j.suspendu ? 'off' : ''; li.hidden = (!!f && !j.nom.toLowerCase().includes(f)) || (tri === 'suspendu' && !j.suspendu); if (!li.hidden) vus++;
  });
  for (const [id, li] of lignes) if (!ids.has(id)) { li.remove(); lignes.delete(id); }
  const veut = joueurs.map((j) => lignes.get(j.id)), a = $('liste');
  if ((!a.contains(document.activeElement) && !a.matches(':hover')) || a.children.length !== veut.length) veut.forEach((li, k) => { if (a.children[k] !== li) a.insertBefore(li, a.children[k] || null); });
  $('vide').hidden = vus > 0; $('vide').textContent = tri === 'suspendu' && !f ? 'Aucun joueur suspendu.' : f ? 'Aucun joueur ne correspond.' : 'Aucun joueur pour l\'instant.';
}
$('cherche').oninput = listeJoueurs;
$('liste').onclick = async (e) => {
  const b = e.target.closest('button'); if (!b || b.form) return;
  const li = b.closest('li'), id = +li.dataset.id, j = joueurs.find((x) => x.id === id);
  if (b.className === 'j') { const d = b.nextSibling; d.hidden = !d.hidden; if (d.hidden) li.querySelectorAll('form').forEach((f) => { f.hidden = true; }); b.setAttribute('aria-expanded', !d.hidden); return; }
  if (b.dataset.j === 'points' || b.dataset.j === 'avertir') {
    const [pts, av] = li.querySelectorAll('form'), f = b.dataset.j === 'points' ? pts : av, o = f.hidden; pts.hidden = av.hidden = true; f.hidden = !o; if (o) f.elements[0].select(); return;
  }
  if (b.dataset.j === 'voir') { if (tel()) panneau(false); curseur = null; const p = { x: j.dernier % L, y: Math.floor(j.dernier / L) }; aller(p.x, p.y, 16); return viser(p); }
  if (!confirme(b)) return;
  await ordre(b.dataset.j, { id }); chargerJoueurs();
};
$('liste').onsubmit = async (e) => { e.preventDefault(); const f = e.target;
  if (f.classList.contains('av')) { if ((await ordre('avertir', { id: +f.closest('li').dataset.id, texte: f.elements[0].value })).ok) { f.hidden = true; chargerJoueurs(); } return; }
  if ((await ordre('points', { id: +e.target.closest('li').dataset.id, n: +e.target.elements[0].value })).ok) { e.target.hidden = true; chargerJoueurs(); } };
$('in-annule').onclick = async () => { if (confirme($('in-annule')) && (await ordre('annuler', { id: infoId })).ok) $('info').hidden = true; };

/* Effacer une zone : on trace un rectangle sur la toile, puis on confirme. */
let gomme = null; // { a, b } coins du rectangle
const rect = () => { const { a, b } = gomme; return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), l: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 }; };
function texteGomme() {
  $('g-ok').disabled = !gomme.a;
  $('g-ok').textContent = gomme.action === 'remplir' ? 'Remplir' : 'Effacer';
  if (!gomme.a) { $('g-texte').textContent = 'Trace une zone sur la toile'; return; }
  const r = rect(), forme = { rectangle: 'rectangle', cercle: 'cercle', carre: 'carré', triangle: 'triangle' }[gomme.forme] || 'rectangle';
  $('g-texte').textContent = `${forme} · ${r.l} × ${r.h} · ${gomme.action === 'remplir' ? COULEURS[gomme.couleur][1] : 'effacement'}`;
}
let cible = null; // événement en attente d'un clic sur la toile
function finMode() { gomme = cible = null; $('gomme').hidden = true; $('gomme').classList.remove('remplissage'); $('g-annuler').hidden = true; redessine(); }
function mode() { if (tel()) panneau(false); finMode(); entiere(); $('gomme').hidden = false; $('info').hidden = true; }
$('b-effacer').onclick = () => { mode(); gomme = {}; $('g-ok').hidden = false; texteGomme(); };
let forme = 'rectangle';
$('formes').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; forme = b.dataset.forme; for (const q of $('formes').children) q.setAttribute('aria-pressed', q === b); if (gomme?.action === 'remplir') { gomme.forme = forme; texteGomme(); redessine(); } };
$('b-remplir').onclick = () => {
  voirTerritoires(false); mode(); gomme = { action: 'remplir', forme, couleur }; $('gomme').classList.add('remplissage'); $('g-ok').hidden = false; texteGomme();
};
function viserEvt(t) { mode(); cible = t; $('g-ok').hidden = true; $('g-texte').textContent = `${EVTS[t].nom} : clique à l'endroit voulu`; }
$('g-non').onclick = finMode;
$('g-ok').onclick = async () => {
  if (!gomme?.a) return;
  $('g-ok').disabled = true;
  const action = gomme.action, forme = gomme.forme, teinte = gomme.couleur;
  const r = await ordre(action === 'remplir' ? 'remplir' : 'effacer', action === 'remplir' ? { ...rect(), forme, couleur: teinte } : rect());
  if (r.ok) {
    if (action === 'remplir') { $('g-annuler').hidden = $('b-remplir-retour').hidden = !r.retour; $('g-texte').textContent = r.dit; }
    else { dire(r.n ? `${nb(r.n)} case${r.n > 1 ? 's' : ''} effacée${r.n > 1 ? 's' : ''}.` : 'Cette zone était déjà vide.'); finMode(); }
  }
  if (gomme) $('g-ok').disabled = !gomme.a;
};
async function annulerRemplissage() {
  const r = await ordre('annulerRemplissage');
  $('g-annuler').hidden = $('b-remplir-retour').hidden = true;
  if (r.ok) $('g-texte').textContent = r.dit;
}
$('g-annuler').onclick = annulerRemplissage;
$('b-remplir-retour').onclick = annulerRemplissage;
const bornee = (e) => ({ x: Math.min(L - 1, Math.max(0, Math.floor((e.clientX - ox) / z))), y: Math.min(HT - 1, Math.max(0, Math.floor((e.clientY - oy) / z))) });

$('v-plus').onclick = () => zoom(1.6); $('v-moins').onclick = () => zoom(1 / 1.6); $('v-tout').onclick = entiere;
async function chargerMiennes() {
  const r = await envoyer('/cases'); if (!r.ok || r.l !== L) return r.ok;
  const b = octets(r.cases); miennes = new Uint8Array(L * HT); for (let i = 0; i < miennes.length; i++) miennes[i] = b[i >> 3] >> (i & 7) & 1;
  if (territoires) toutPeindre(); return true;
}
let miennesT;
function voirTerritoires(o) { if (o === territoires) return; territoires = o; $('v-terr').setAttribute('aria-pressed', o); clearInterval(miennesT); if (o) miennesT = setInterval(chargerMiennes, 4000); toutPeindre(); }
$('v-terr').onclick = async () => {
  if (territoires) return voirTerritoires(false); if (!moi) return entrer();
  if (await chargerMiennes()) { voirTerritoires(true); dire('Tes pixels en couleur, le reste en gris.'); }
};

/* Timelapse */
const fc = $('f-toile').getContext('2d'); let film = null, filmH = 200, fpos = 0, fimg = null, fanim = 0, avantFilm = null;
function filmA(n) {
  if (n < fpos) { fimg = fc.createImageData($('f-toile').width, filmH); for (let i = 0; i < fimg.width * filmH; i++) peindre(fimg.data, i, VIDE); fpos = 0; }
  for (; fpos < n; fpos++) { const k = fpos * 4; peindre(fimg.data, film[k] | film[k + 1] << 8 | film[k + 3] >> 3 << 16, film[k + 2]); }
  fc.putImageData(fimg, 0, 0); $('f-pos').value = fpos / (film.length / 4) * 1000;
}
function jouer() {
  cancelAnimationFrame(fanim); const total = film.length / 4, t0 = performance.now(); filmA(0);
  const pas = (t) => { const a = Math.min(1, Math.max(0, t - t0) / 12000); filmA(Math.floor(total * a)); if (a < 1) fanim = requestAnimationFrame(pas); };
  fanim = requestAnimationFrame(pas);
}
async function ouvrirFilm() {
  let b; try { b = await fetch(`${API}/histoire?v=4&passe=${passe}`).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }); } catch { return dire('Le serveur ne répond pas.'); }
  if (!b.byteLength) return dire('Aucun pixel posé pour l\'instant.');
  film = new Uint8Array(b); fpos = Infinity; $('f-toile').width = L; filmH = $('f-toile').height = HT; $('f-toile').style.aspectRatio = `${L} / ${HT}`;
  const g = etat.top[0], fin = etat.finie && !!g, max = Math.max(1, g?.s || 0);
  $('f-titre').textContent = fin ? `${g.nom} gagne avec ${nb(g.s)} point${g.s > 1 ? 's' : ''}` : 'La guerre en accéléré';
  $('f-top').hidden = !fin; $('f-top').classList.toggle('court', etat.top.length < 6); $('film').classList.toggle('avec-top', fin); if (fin) $('f-top').replaceChildren(...etat.top.map((q, k) => ligneTop({ ...q, rang: k + 1, moi: moi?.id === q.id }, max)));
  if ($('film').hidden) avantFilm = document.activeElement;
  $('film').hidden = false; $('f-jouer').focus(); jouer();
}
function fermerFilm() { cancelAnimationFrame(fanim); if (exportRecorder && exportRecorder.state !== 'inactive') arreterExport(); $('film').hidden = true; if (avantFilm) avantFilm.focus(); }
$('v-film').onclick = ouvrirFilm; $('f-fermer').onclick = fermerFilm; $('f-jouer').onclick = jouer;
$('f-pos').oninput = () => { cancelAnimationFrame(fanim); filmA(Math.floor(film.length / 4 * $('f-pos').value / 1000)); };
$('f-image').onclick = () => {
  const c = document.createElement('canvas'); const f = $('f-toile'), k = Math.floor(1600 / Math.max(f.width, f.height)); c.width = f.width * k; c.height = f.height * k; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(f, 0, 0, c.width, c.height);
  const a = document.createElement('a'); a.download = 'pixel-war-voidline.png'; a.href = c.toDataURL('image/png'); a.click();
};
let exportRecorder = null, exportFrame = 0, exportTimeout = 0;
function arreterExport() {
  clearTimeout(exportTimeout); cancelAnimationFrame(exportFrame);
  if (exportRecorder && exportRecorder.state !== 'inactive') exportRecorder.stop();
}
$('f-video').onclick = () => {
  const sortie = document.createElement('canvas'), f = $('f-toile'), k = Math.max(1, Math.floor(1600 / Math.max(f.width, f.height)));
  sortie.width = f.width * k; sortie.height = f.height * k;
  const g = sortie.getContext('2d'); g.imageSmoothingEnabled = false;
  if (!sortie.captureStream || !window.MediaRecorder) return dire('L’export vidéo WebM n’est pas pris en charge par ce navigateur.');
  const fluxVideo = sortie.captureStream(30), mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
  if (!mimeType) { fluxVideo.getTracks().forEach((t) => t.stop()); return dire('Ce navigateur ne propose pas de format vidéo compatible.'); }
  const morceaux = []; exportRecorder = new MediaRecorder(fluxVideo, { mimeType });
  exportRecorder.ondataavailable = (e) => { if (e.data.size) morceaux.push(e.data); };
  exportRecorder.onstop = () => {
    fluxVideo.getTracks().forEach((t) => t.stop()); cancelAnimationFrame(exportFrame);
    $('f-video').disabled = false; $('f-video').textContent = 'Exporter la vidéo';
    if (!morceaux.length) return dire('La vidéo n’a pas pu être créée.');
    const url = URL.createObjectURL(new Blob(morceaux, { type: mimeType })), a = document.createElement('a');
    a.href = url; a.download = 'pixel-war-voidline.webm'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60e3);
  };
  exportRecorder.onerror = () => { arreterExport(); dire('Erreur pendant l’export vidéo.'); };
  const copier = () => { g.clearRect(0, 0, sortie.width, sortie.height); g.drawImage(f, 0, 0, sortie.width, sortie.height); exportFrame = requestAnimationFrame(copier); };
  copier(); exportRecorder.start(); $('f-video').disabled = true; $('f-video').textContent = 'Export en cours…'; jouer();
  exportTimeout = setTimeout(() => { cancelAnimationFrame(fanim); arreterExport(); }, 12400);
};

/* Direct */
function recevoir(e) {
  if (etat && e.evts.some((q) => q.type === 'frenesie') && !actif('frenesie')) pret = 0;
  if (etat && etat.couverte && !e.couverte && !cachee && !document.hidden && !dejaVue()) { marquerVue(); reveler(() => {}, () => {}); } // le staff voit aussi l'ouverture
  etat = e; $('c-cache').hidden = !e.couverte; classement(); afficherDerniereHeure(); afficherSondage(e.sondage); afficherProtectionVote(e.protectionVote);
  afficherProtections(e.protections); $('b-protection-annuler').hidden = !e.protectionVote;
  $('b-protection-terminer').hidden = !e.protectionVote;
  $('b-protection-terminer').disabled = !e.protectionVote || e.protectionVote.total < 1;
  $('b-protection-terminer').textContent = !e.protectionVote ? 'Clôturer le vote' : e.protectionVote.total < 1 ? 'En attente du premier vote' : 'Clôturer le vote';
  $('protection-attente').textContent = e.protectionVote ? `${e.protectionVote.oui} oui · ${e.protectionVote.non} non · clôture manuelle dès 1 vote par le propriétaire` : 'Les zones approuvées bloquent les pixels des joueurs. Le staff peut intervenir.';
  redessine(); $('ligne').textContent = e.enLigne;
  panneauStaff();
  if (e.finie && etaitFinie === false) { if (tel()) panneau(false); ouvrirFilm(); }
  etaitFinie = e.finie; horloge();
}
let flux, repriseT, connu = false;
const octets = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function connecter() {
  clearTimeout(repriseT); flux = new EventSource(`${API}/flux?v=4${passe ? `&passe=${passe}` : ''}`);
  flux.addEventListener('couverte', (m) => couvrir(JSON.parse(m.data).texte));
  flux.addEventListener('tout', (m) => {
    const d = JSON.parse(m.data); if (gomme || cible) finMode(); dimensions(d.l || 200, d.h || 200); toile = octets(d.toile); equipe = octets(d.equipe); zone = d.zone;
    decal = d.maintenant - Date.now(); const ouvre = cachee && !d.etat.couverte; if (cachee) { cachee = false; connu = false; }
    recevoir(d.etat); toutPeindre(); if (!bouge) entiere(); allerLieu();
    if (connu) return; connu = true;
    if (d.etat.couverte || document.hidden || dejaVue()) { $('cache').hidden = true; return identifier(); }
    // Première visite après l'ouverture : la page d'attente s'affiche un instant, puis s'ouvre.
    marquerVue(); $('ca-staff').hidden = true; if (!ouvre) { $('cache').hidden = false; $('ca-texte').textContent = 'La toile est ouverte.'; pixelsCache(); }
    const lever = () => { premiere = setTimeout(() => reveler(() => { $('cache').hidden = true; }, identifier), ouvre ? 0 : 1100); };
    if (reglesLues()) lever(); else { apresRegles = lever; ouvrirRegles(); } // l'avertissement passe avant la toile
  });
  flux.addEventListener('guide', (m) => recevoirGuide(JSON.parse(m.data)));
  flux.addEventListener('px', (m) => {
    const l = JSON.parse(m.data);
    for (let k = 0; k < l.length; k += 3) { toile[l[k]] = l[k + 1]; equipe[l[k]] = l[k + 2]; peindre(img.data, l[k], l[k + 1], territoires); }
    sale = true;
  });
  flux.addEventListener('etat', (m) => recevoir(JSON.parse(m.data)));
  flux.addEventListener('bouge', (m) => { const d = JSON.parse(m.data), e = actif(d.type); if (e) { Object.assign(e, d); redessine(); } });
  flux.addEventListener('impact', (m) => { chocs.push({ ...JSON.parse(m.data), t: performance.now() }); redessine(); });
  flux.addEventListener('annonce', (m) => { const a = JSON.parse(m.data); annonce(a); if (a.genre === 'gain' && moi) chargerBoutique(); }); // j'ai peut-être gagné des coins
  flux.addEventListener('recharger', () => setTimeout(() => location.reload(), Math.random() * 1500));
  // Coupure (mise à jour du bot, réseau) : on se rebranche, la toile est renvoyée en entier.
  flux.onerror = () => { flux.close(); dire('Connexion perdue, nouvelle tentative…'); clearTimeout(repriseT); repriseT = setTimeout(connecter, 2000 + Math.random() * 3000); };
}
connecter();

addEventListener('resize', () => { taille(); if (cachee) pixelsCache(); }); document.fonts.ready.then(taille); taille(); choisir(4); choisirEvt('ruee'); toutPeindre(); requestAnimationFrame(dessiner);
}
