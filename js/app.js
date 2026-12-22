// Stormester: skærme, menu og login.
import { h, openSheet, confirmSheet, toast, whenSettled } from './ui.js';
import * as store from './store.js';
import { state } from './store.js';
import { scoreAll, standings, fmtPts, fmtClock, fmtTenths, HIDE_MS } from './score.js';
import * as snd from './clips.js';

const $ = id => document.getElementById(id);
const GAMES = [
  { key: 'lomme', icon: '🤏', name: 'Lommelåner', note: '5 for at gemme, 5 for at få tilbage, 2 for at opdage' },
  { key: 'stemme', icon: '🎙️', name: 'Stemmegenkendelse', note: '0-10 point' },
  { key: 'sport', icon: '⛳', name: 'Sport', note: 'Færrest slag vinder' },
  { key: 'sek', icon: '⏱️', name: '100 sekunder', note: '0-10 point' },
  { key: 'gulv', icon: '🌀', name: 'Rundt på gulvet', note: 'Længst tid vinder' },
];
const btn = (label, onclick, cls = '', attrs = {}) => h('button', { class: 'btn ' + cls, onclick, ...attrs }, label);

// ---------- navigation ----------
const route = () => (location.hash.match(/^#\/(\w+)/) || [])[1] || 'home';
const go = r => whenSettled(() => { location.hash = '#/' + r; });
window.addEventListener('hashchange', () => { codeLink(); snd.stop(); render(); scrollTo(0, 0); });
$('backBtn').onclick = () => go('home');

// ---------- ure ----------
let ticks = [];
setInterval(() => ticks.forEach(t => t()), 100);
// Varsel efter 5 minutter i Lommelåner, uanset hvilken skærm du står på.
const warned = new Set();
setInterval(() => state.players.forEach(p => {
  const d = p.data.lomme || {}, k = p.id + d.start, ms = Date.now() - d.start;
  if (!d.start || d.stop || ms < HIDE_MS || warned.has(k)) return;
  warned.add(k);
  if (ms < HIDE_MS + 60000) { navigator.vibrate?.([200, 100, 200]); toast(`Lommelåner: ${p.name} har nået 5 minutter`); }
}), 1000);
let lock = null;
async function keepAwake(on) {
  try {
    if (on && !lock && !document.hidden) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); }
    else if (!on && lock) { lock.release(); lock = null; }
  } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(route() !== 'home'); });

// ---------- tegn ----------
function render() {
  ticks = [];
  renderSync();
  const view = $('view');
  const set = (...n) => view.replaceChildren(...n.flat(Infinity).filter(x => x));
  const r = route(), game = GAMES.find(g => g.key === r);
  $('backBtn').hidden = !game;
  $('title').textContent = game ? game.name : 'Stormester';
  $('menuBtn').hidden = !state.ready || (state.mode === 'cloud' && !state.user);
  keepAwake(!!game);
  if (!state.ready) return set(h('p', { class: 'empty' }, 'Indlæser…'));
  if (state.mode === 'cloud' && !state.user) { $('backBtn').hidden = true; if (!view.querySelector('.auth')) set(authCard()); return; }
  if (r === 'stemme') snd.loadClips(render);
  if (!game) return set(home());
  if (!state.players.length && r !== 'stemme') return set(h('p', { class: 'empty' }, 'Tilføj deltagere på forsiden først.'));
  const sc = scoreAll(state.players);
  set(h('p', { class: 'muted small lead' }, game.note), SCREENS[r](store.sorted(), sc));
}
function renderSync() {
  const d = $('syncDot'), s = state.sync, n = store.pendingCount();
  d.hidden = state.mode === 'local' || !state.user;
  d.className = 'sync-dot ' + (s === 'error' ? 'err' : n || s === 'syncing' ? 'pending' : s === 'idle' ? 'ok' : '');
}

function home() {
  if (!state.players.length) return h('div', { class: 'empty' }, h('p', {}, 'Der er ingen deltagere endnu.'), btn('Tilføj deltagere', addPlayers, 'primary'));
  return [
    h('h2', { class: 'section' }, 'Stillingen'),
    h('div', { class: 'card table' }, standings(state.players).map(({ player, score, place }) =>
      h('button', { class: 'line' + (place === 1 && score.total ? ' first' : ''), onclick: () => playerSheet(player.id) },
        h('span', { class: 'place' }, place), h('span', { class: 'grow name' }, player.name), h('b', { class: 'num' }, fmtPts(score.total))))),
    h('h2', { class: 'section' }, 'Opgaver'),
    GAMES.map(g => h('button', { class: 'card gamecard', onclick: () => go(g.key) },
      h('span', { class: 'ic' }, g.icon), h('span', { class: 'grow' }, h('b', {}, g.name), h('span', { class: 'small muted block' }, status(g.key))), h('span', { class: 'muted' }, '›'))),
  ];
}
function status(key) {
  const ps = state.players, of = n => `${n} af ${ps.length} registreret`;
  if (key === 'lomme') { const a = ps.filter(p => p.data.lomme?.start && !p.data.lomme.stop).length; return a ? `${a} ur${a > 1 ? 'e' : ''} i gang` : `${ps.filter(p => p.data.lomme?.gemt).length} har gemt`; }
  if (key === 'gulv') return of(ps.filter(p => p.data.gulv?.ms != null).length);
  return of(ps.filter(p => p.data[key] != null).length);
}

const card = (p, pts, ...rest) => h('div', { class: 'card player' },
  h('div', { class: 'row' }, h('b', { class: 'grow name' }, p.name), h('span', { class: 'pts' }, fmtPts(pts) + ' point')), ...rest);
const game = (id, key, fn) => store.edit(id, p => { p.data[key] = { ...p.data[key] }; fn(p.data[key]); });

const SCREENS = {
  lomme(players, sc) {
    return players.map(p => {
      const d = p.data.lomme || {};
      const clock = h('span', { class: 'clock' });
      const tick = () => {
        const ms = d.start ? (d.stop || Date.now()) - d.start : 0;
        clock.textContent = fmtClock(ms);
        const ok = d.start && ms >= HIDE_MS;
        clock.classList.toggle('ok', !!ok);
      };
      tick(); if (d.start && !d.stop) ticks.push(tick);
      const award = (key, label) => btn((d[key] ? '✓ ' : '+5 ') + label, () => game(p.id, 'lomme', x => {
        x[key] = !x[key];
        if (key === 'gemt') { if (x.gemt) { if (x.start && !x.stop) x.stop = Date.now(); } else { x.tilbage = false; delete x.stop; } }
      }), 'grow ' + (d[key] ? 'on' : ''), { disabled: key === 'tilbage' && !d.gemt, 'aria-pressed': String(!!d[key]) });
      return card(p, sc[p.id].lomme,
        h('div', { class: 'row' }, clock, h('span', { class: 'grow' }),
          !d.start ? btn('Start ur', () => game(p.id, 'lomme', x => { x.start = Date.now(); delete x.stop; }), 'primary')
            : !d.stop ? btn('Stop', () => game(p.id, 'lomme', x => { x.stop = Date.now(); }))
              : btn('Nulstil ur', () => game(p.id, 'lomme', x => { delete x.start; delete x.stop; }))),
        h('div', { class: 'row' }, award('gemt', 'Gemt'), award('tilbage', 'Tilbage')),
        h('div', { class: 'row' }, h('span', { class: 'grow small' }, 'Har opdaget en ting (+2)'),
          stepper(d.opdaget || 0, v => game(p.id, 'lomme', x => { x.opdaget = v; }), 'ting opdaget')));
    });
  },
  stemme(players, sc) {
    const tab = (k, l) => h('button', { class: voiceTab === k ? 'on' : '', onclick: () => { voiceTab = k; render(); } }, l);
    return [h('div', { class: 'seg' }, tab('klip', 'Lydbidder og svar'), tab('point', 'Point')),
      voiceTab === 'klip' ? clipList() : pointList(players, sc, 'stemme', true)];
  },
  sport(players, sc) {
    const miss = players.filter(p => !p.data.sport).length;
    return [miss && miss < players.length ? h('p', { class: 'notice' }, `Foreløbige point: ${miss} mangler slag.`) : null,
      players.map(p => card(p, sc[p.id].sport, h('div', { class: 'row' }, h('span', { class: 'grow' }, 'Slag'),
        stepper(p.data.sport || 0, v => store.edit(p.id, x => { if (v) x.data.sport = v; else delete x.data.sport; }), 'slag', true))))];
  },
  sek: (players, sc) => pointList(players, sc, 'sek', false),
  gulv(players, sc) {
    const miss = players.filter(p => p.data.gulv?.ms == null).length;
    return [miss && miss < players.length ? h('p', { class: 'notice' }, `Foreløbige point: ${miss} mangler tid.`) : null,
      players.map(p => {
        const d = p.data.gulv || {};
        const clock = h('button', { class: 'clock', 'aria-label': 'Ret tid', onclick: () => { if (!d.start) timeSheet(p); } });
        const tick = () => { clock.textContent = fmtTenths(d.start ? Date.now() - d.start : d.ms || 0); };
        tick(); if (d.start) ticks.push(tick);
        return card(p, sc[p.id].gulv, h('div', { class: 'row' }, clock, h('span', { class: 'muted small grow' }, 'sek.'),
          d.start ? btn('Stop', () => { const t = Date.now(); game(p.id, 'gulv', x => { x.ms = t - x.start; delete x.start; }); }, 'danger big')
            : d.ms == null ? btn('Start', () => { const t = Date.now(); game(p.id, 'gulv', x => { x.start = t; }); }, 'primary big')
              : btn('Nulstil', async () => { if (await confirmSheet('Nulstil tiden?', `${p.name}s tid på ${fmtTenths(d.ms)} sek. slettes.`, 'Nulstil')) store.edit(p.id, x => { delete x.data.gulv; }); })));
      })];
  },
};
let voiceTab = 'klip';

function pointList(players, sc, key, half) {
  return h('div', { class: 'card table' }, players.map(p => h('button', { class: 'line', onclick: () => pointSheet(p, key, half) },
    h('span', { class: 'grow name' }, p.name), h('b', { class: 'num' + (p.data[key] == null ? ' muted' : '') }, p.data[key] == null ? '–' : fmtPts(p.data[key])))));
}
function pointSheet(p, key, half) {
  const save = v => { store.edit(p.id, x => { if (v == null) delete x.data[key]; else x.data[key] = v; }); close(); };
  const cur = p.data[key];
  const b = v => btn(fmtPts(v), () => save(v), cur === v ? 'on' : '');
  const close = openSheet(h('h2', {}, p.name), h('div', { class: 'grid' }, Array.from({ length: 11 }, (_, i) => b(i)), btn('Slet', () => save(null))),
    half ? [h('p', { class: 'small muted' }, 'Med et halvt point'), h('div', { class: 'grid' }, Array.from({ length: 10 }, (_, i) => b(i + .5)))] : null);
}
function stepper(v, onSet, what, typed) {
  return h('div', { class: 'stepper' }, btn('−', () => onSet(Math.max(0, v - 1)), '', { disabled: !v, 'aria-label': 'Færre ' + what }),
    h(typed ? 'button' : 'span', { class: 'count', onclick: typed ? () => numberSheet('Antal ' + what, v || '', 'numeric', x => Number.isInteger(x) && x >= 0 && x < 1000, onSet) : null }, v || (typed ? '–' : 0)),
    btn('+', () => onSet(v + 1), '', { 'aria-label': 'Flere ' + what }));
}
function numberSheet(title, value, mode, valid, onSave) {
  const i = h('input', { inputmode: mode, value: String(value).replace('.', ','), 'aria-label': title });
  const f = h('form', { onsubmit: e => { e.preventDefault(); const v = Number(i.value.trim().replace(',', '.')); if (!i.value.trim() || !valid(v)) return toast('Skriv et gyldigt tal'); onSave(v); close(); } }, i, h('button', { class: 'btn primary wide' }, 'Gem'));
  const close = openSheet(h('h2', {}, title), f);
}
const timeSheet = p => numberSheet(`${p.name}: sekunder`, p.data.gulv?.ms != null ? Math.round(p.data.gulv.ms / 100) / 10 : '', 'decimal', x => x >= 0 && x < 3600,
  v => store.edit(p.id, x => { x.data.gulv = { ms: Math.round(v * 1000) }; }));

// ---------- lydbidder ----------
function unlockForm() {
  const i = h('input', { placeholder: 'Kode', 'aria-label': 'Kode', autocomplete: 'off', autocapitalize: 'characters' });
  return h('form', { class: 'card', onsubmit: e => { e.preventDefault(); if (i.value.trim()) { snd.setCode(i.value); render(); } } },
    h('p', {}, 'Lydbidder og svar er låst, så deltagerne ikke kan finde dem. Skriv koden én gang på denne enhed.'),
    snd.clips.error ? h('p', { class: 'notice', role: 'alert' }, snd.clips.error) : null, i, h('button', { class: 'btn primary wide' }, 'Lås op'));
}
function clipList() {
  const c = snd.clips;
  if (c.locked) return unlockForm();
  if (c.error) return h('div', { class: 'empty' }, h('p', {}, c.error), btn('Prøv igen', () => { c.error = ''; render(); }, 'primary'));
  if (!c.list.length) return h('p', { class: 'empty' }, 'Låser op…');
  const a = snd.player.audio;
  return c.list.map(clip => {
    const pb = h('button', { class: 'play', 'aria-label': 'Afspil lydbid ' + clip.nr, disabled: !clip.blob, onclick: () => Promise.resolve(snd.toggle(clip)).catch(e => toast('Kan ikke afspille: ' + e.message)) });
    const bar = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Spol' });
    const time = h('span', { class: 'small muted num' });
    bar.oninput = () => { if (snd.player.nr === clip.nr && a.duration) a.currentTime = bar.value / 1000 * a.duration; };
    const tick = () => {
      const me = snd.player.nr === clip.nr;
      pb.textContent = me && !a.paused ? '❚❚' : '▶';
      bar.disabled = !me;
      const pos = me && a.duration ? a.currentTime / a.duration * 1000 : 0;
      if (document.activeElement !== bar || !a.paused) bar.value = pos;
      time.textContent = me && a.duration ? `${fmtClock(a.currentTime * 1000)} / ${fmtClock(a.duration * 1000)}` : '';
    };
    tick(); ticks.push(tick);
    return h('div', { class: 'card clip' }, h('div', { class: 'row top' }, pb,
      h('div', { class: 'grow' }, h('b', {}, `${clip.nr}. ${clip.navn}`), h('span', { class: 'small muted block' }, clip.beskrivelse))),
      h('div', { class: 'row' }, bar, time));
  });
}

// ---------- deltagere ----------
function addPlayers() {
  const t = h('textarea', { rows: 10, placeholder: 'Ét navn pr. linje', 'aria-label': 'Navne' });
  const close = openSheet(h('h2', {}, 'Tilføj deltagere'), t, btn('Tilføj', () => {
    const names = t.value.split('\n').map(s => s.trim()).filter(Boolean);
    if (!names.length) return toast('Skriv mindst ét navn');
    store.addPlayers(names); close();
  }, 'primary wide'));
}
function playerSheet(id) {
  const p = state.players.find(x => x.id === id), s = scoreAll(state.players)[id];
  const close = openSheet(h('h2', {}, p.name), GAMES.map(g => h('div', { class: 'line' }, h('span', { class: 'grow' }, g.name), h('b', { class: 'num' }, fmtPts(s[g.key])))),
    h('div', { class: 'line first' }, h('span', { class: 'grow' }, 'I alt'), h('b', { class: 'num' }, fmtPts(s.total))),
    h('div', { class: 'row gap' }, btn('Ret navn', () => { close(); whenSettled(() => rename(p)); }, 'grow'),
      btn('Fjern', () => { close(); whenSettled(async () => { if (await confirmSheet('Fjern deltager?', `${p.name} og alle point slettes.`, 'Fjern')) store.removePlayer(id); }); }, 'grow danger')));
}
function rename(p) {
  const i = h('input', { value: p.name, 'aria-label': 'Navn' });
  const close = openSheet(h('h2', {}, 'Ret navn'), h('form', { onsubmit: e => { e.preventDefault(); const n = i.value.trim(); if (!n) return; store.edit(p.id, x => { x.name = n; }); close(); } }, i, h('button', { class: 'btn primary wide' }, 'Gem')));
}

// ---------- menu ----------
$('menuBtn').onclick = () => {
  const act = (label, sub, fn) => h('button', { class: 'choice', onclick: () => { close(); whenSettled(fn); } }, h('b', {}, label), sub ? h('span', { class: 'small muted block' }, sub) : null);
  const n = store.pendingCount();
  const close = openSheet(h('h2', {}, 'Menu'),
    act('Tilføj deltagere', null, addPlayers),
    state.mode === 'cloud' ? act('Synkronisér nu', state.sync === 'error' ? 'Fejl: ' + state.syncError : n ? `${n} ændring(er) venter` : 'Alt er gemt i Supabase',
      () => store.flushAndPull().then(() => toast(state.sync === 'idle' ? 'Synkroniseret' : state.syncError || 'Ingen forbindelse'))) : null,
    act('Hent backup', 'Deltagere og point som fil', () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([store.exportJSON()], { type: 'application/json' })), download: 'stormester-backup.json' });
      document.body.append(a); a.click(); a.remove(); }),
    act('Nulstil alle point', 'Beholder deltagerne', async () => { if (await confirmSheet('Nulstil alle point?', 'Alle point, slag og tider slettes. Det kan ikke fortrydes.', 'Nulstil')) store.resetScores(); }),
    state.mode === 'cloud' ? act('Log ud', state.user.email, async () => {
      if (!store.pendingCount() || await confirmSheet('Log ud?', 'Nogle ændringer er ikke uploadet endnu. De bliver på enheden og sendes, når du logger ind igen.', 'Log ud')) store.signOut(); }) : null);
};

// ---------- login ----------
function authCard() {
  const email = h('input', { type: 'email', placeholder: 'E-mail', autocomplete: 'email', 'aria-label': 'E-mail' });
  const pw = h('input', { type: 'password', placeholder: 'Adgangskode', autocomplete: 'current-password', 'aria-label': 'Adgangskode' });
  const msg = h('p', { class: 'small muted', role: 'status' });
  const run = async fn => { msg.textContent = 'Vent…'; try { msg.textContent = (await fn()) || ''; } catch (e) { msg.textContent = /invalid login/i.test(e.message) ? 'Forkert e-mail eller adgangskode.' : e.message; } };
  return h('form', { class: 'card auth', onsubmit: e => { e.preventDefault(); run(() => store.signIn(email.value.trim(), pw.value)); } },
    h('h2', {}, 'Log ind'), h('p', { class: 'small muted' }, 'Første gang: skriv e-mail og en ny adgangskode, og tryk Opret konto.'), email, pw,
    h('button', { class: 'btn primary wide' }, 'Log ind'),
    btn('Opret konto', () => run(async () => (await store.signUp(email.value.trim(), pw.value)).session ? '' : 'Kontoen er oprettet. Klik på linket i mailen, og log så ind.'), 'wide', { type: 'button' }), msg);
}

// Et link med #/kode/XXXX låser lydbidderne op og fjerner derefter koden fra adressen.
function codeLink() {
  const m = location.hash.match(/^#\/kode\/([\w-]+)/);
  if (m) { snd.setCode(m[1]); history.replaceState(null, '', '#/stemme'); }
}
codeLink();
store.subscribe(render);
render();
store.init();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
