// Datalag. Alt ligger i hukommelsen og localStorage, så appen virker uden net.
// Ændringer lægges også i en kø, der sendes til Supabase, når der er forbindelse.
import { CONFIG } from './config.js';
const COLS = ['id', 'name', 'sort_order', 'data', 'created_at', 'updated_at'];
const TABLE = 'stormester_players';

export const state = {
  mode: CONFIG.supabaseUrl && CONFIG.supabaseKey ? 'cloud' : 'local',
  user: null, ready: false, players: [], sync: 'idle', syncError: '',
};
export let supa = null;
const listeners = new Set();
export const subscribe = fn => listeners.add(fn);
const emit = () => listeners.forEach(fn => fn());

const who = () => state.mode === 'local' ? 'local' : (state.user?.id || 'anon');
const cacheKey = () => 'stormester.data.' + who();
const outboxKey = () => 'stormester.outbox.' + who();
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const saveCache = () => write(cacheKey(), state.players);
const readOutbox = () => read(outboxKey(), []);

function queue(op) {
  if (state.mode !== 'cloud' || !state.user) return;
  // Hver ændring har sit eget nummer, så en ændring under en upload aldrig går tabt.
  const box = readOutbox().filter(o => o.id !== op.id);
  box.push({ ...op, n: crypto.randomUUID() });
  write(outboxKey(), box);
}

export async function init() {
  window.addEventListener('online', flushAndPull);
  window.addEventListener('offline', () => { if (state.mode === 'cloud') { state.sync = 'offline'; emit(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) flushAndPull(); });
  setInterval(() => { if (pendingCount()) flushAndPull(); }, 15000);
  if (state.mode === 'local') { state.players = read(cacheKey(), []); state.ready = true; emit(); return; }

  // Vis de gemte data med det samme, og tjek login bagefter.
  const last = read('stormester.lastUser', null);
  if (last) { state.user = last; state.players = read(cacheKey(), []); state.ready = true; emit(); }

  supa = window.supabase.createClient(new URL(CONFIG.supabaseUrl).origin, CONFIG.supabaseKey);
  supa.auth.onAuthStateChange((ev, session) => {
    if (session?.user) { if (session.user.id !== state.user?.id) setTimeout(() => setUser(session.user), 0); }
    else if (ev === 'SIGNED_OUT') setTimeout(() => setUser(null), 0);
  });
  const { data } = await supa.auth.getSession().catch(() => ({ data: {} }));
  if (data?.session) setUser(data.session.user);
  state.ready = true; emit();
}

function setUser(user) {
  state.user = user ? { id: user.id, email: user.email || '' } : null;
  if (user) { write('stormester.lastUser', state.user); state.players = read(cacheKey(), []); }
  else { localStorage.removeItem('stormester.lastUser'); state.players = []; }
  state.ready = true; emit();
  if (user) flushAndPull();
}
export async function signIn(email, password) {
  const { error } = await supa.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
export async function signUp(email, password) {
  const { data, error } = await supa.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
  if (error) throw error;
  return data;
}
export const signOut = () => supa.auth.signOut({ scope: 'local' });

let syncing = null;
export function flushAndPull() {
  if (state.mode !== 'cloud' || !state.user || !supa) return Promise.resolve();
  if (!navigator.onLine) { state.sync = 'offline'; emit(); return Promise.resolve(); }
  if (syncing) return syncing;
  syncing = (async () => {
    state.sync = 'syncing'; emit();
    try {
      const { data } = await supa.auth.getSession();
      if (!data.session) throw new Error('Ingen forbindelse til login. Prøv igen, eller log ud og ind.');
      do {
        for (let op; (op = readOutbox()[0]);) {
          const t = supa.from(TABLE);
          const { error } = op.op === 'upsert' ? await t.upsert({ ...op.row, user_id: state.user.id }) : await t.delete().eq('id', op.id);
          if (error) throw error;
          write(outboxKey(), readOutbox().filter(o => o.n !== op.n));
        }
        const r = await supa.from(TABLE).select(COLS.join(','));
        if (r.error) throw r.error;
        if (!readOutbox().length) { state.players = r.data; saveCache(); }
        // Flyt deltagere med, som blev oprettet, før appen var koblet til Supabase.
        const old = read('stormester.data.local', []);
        if (old.length && !state.players.length) { old.forEach(put); saveCache(); }
        localStorage.removeItem('stormester.data.local');
      } while (readOutbox().length);
      state.sync = 'idle'; state.syncError = '';
    } catch (e) {
      console.warn(e); state.sync = 'error'; state.syncError = e.message || String(e);
    } finally { syncing = null; emit(); }
  })();
  return syncing;
}
export const pendingCount = () => state.mode === 'cloud' && state.user ? readOutbox().length : 0;

const now = () => new Date().toISOString();
export const sorted = () => [...state.players].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
function commit() { saveCache(); emit(); flushAndPull(); }
function put(p) {
  p.updated_at = now(); p.created_at ||= p.updated_at;
  const i = state.players.findIndex(x => x.id === p.id);
  if (i >= 0) state.players[i] = p; else state.players.push(p);
  queue({ op: 'upsert', id: p.id, row: Object.fromEntries(COLS.map(c => [c, p[c]])) });
}
export function addPlayers(names) {
  let n = state.players.reduce((m, p) => Math.max(m, p.sort_order), 0);
  names.forEach(name => put({ id: crypto.randomUUID(), name, sort_order: ++n, data: {} }));
  commit();
}
// Ret en deltager: fn får en kopi og må ændre den.
export function edit(id, fn) {
  const p = state.players.find(x => x.id === id); if (!p) return;
  const c = structuredClone(p); fn(c); put(c); commit();
}
export function removePlayer(id) {
  state.players = state.players.filter(p => p.id !== id);
  queue({ op: 'delete', id }); commit();
}
export function resetScores() { state.players.map(p => structuredClone(p)).forEach(p => { p.data = {}; put(p); }); commit(); }
export const exportJSON = () => JSON.stringify({ app: 'stormester', exported_at: now(), players: state.players }, null, 2);
