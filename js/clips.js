// Lydbidder og svar. De ligger aldrig i det offentlige repo, men på enheden (IndexedDB)
// og i en privat Supabase-mappe, så de kan hentes ned på telefonen.
import { state, supa } from './store.js';
const BUCKET = 'stormester-lyd';
const owner = () => state.user?.id || 'local';

function idb(mode, fn) {
  return new Promise((res, rej) => {
    const o = indexedDB.open('stormester', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('filer');
    o.onerror = () => rej(o.error);
    o.onsuccess = () => {
      const tx = o.result.transaction('filer', mode); const rq = fn(tx.objectStore('filer'));
      tx.oncomplete = () => { o.result.close(); res(rq?.result); };
      tx.onerror = tx.onabort = () => { o.result.close(); rej(tx.error); };
    };
  });
}
const getFile = name => idb('readonly', s => s.get(owner() + '/' + name));
const putFile = (name, blob) => idb('readwrite', s => s.put(blob, owner() + '/' + name));

export const clips = { list: [], loadedFor: null, busy: '' };

async function readLocal() {
  const answers = await getFile('svar.json');
  if (!answers) return [];
  const list = JSON.parse(await answers.text());
  for (const c of list) c.blob = await getFile(c.fil);
  return list;
}
export async function loadClips(onChange) {
  if (clips.loadedFor === owner() || clips.busy) return;
  clips.loadedFor = owner(); clips.list = [];
  clips.list = await readLocal(); onChange();
  if (state.mode === 'cloud' && (!clips.list.length || clips.list.some(c => !c.blob))) await download(onChange).catch(() => {});
}
export async function download(onChange) {
  clips.busy = 'Henter lydbidder…'; onChange();
  try {
    const get = async n => { const { data, error } = await supa.storage.from(BUCKET).download(owner() + '/' + n); if (error) throw error; return data; };
    const answers = await get('svar.json');
    const list = JSON.parse(await answers.text());
    for (const c of list) await putFile(c.fil, await get(c.fil));
    await putFile('svar.json', answers);
    clips.list = await readLocal();
  } finally { clips.busy = ''; onChange(); }
}
// Vælg svar.json og alle mp3-filer på én gang.
export async function importFiles(files, onChange) {
  const by = Object.fromEntries([...files].map(f => [f.name, f]));
  if (!by['svar.json']) throw new Error('Vælg også svar.json sammen med lydfilerne');
  const list = JSON.parse(await by['svar.json'].text());
  const missing = list.filter(c => !by[c.fil]).map(c => c.fil);
  if (missing.length) throw new Error('Mangler: ' + missing.join(', '));
  const use = ['svar.json', ...list.map(c => c.fil)];
  clips.busy = 'Gemmer på enheden…'; onChange();
  try {
    for (const n of use) await putFile(n, new Blob([await by[n].arrayBuffer()], { type: n.endsWith('.json') ? 'application/json' : 'audio/mpeg' }));
    clips.list = await readLocal(); clips.loadedFor = owner();
    if (state.mode === 'cloud') {
      for (const [i, n] of use.entries()) {
        clips.busy = `Uploader ${i + 1} af ${use.length}…`; onChange();
        const { error } = await supa.storage.from(BUCKET).upload(owner() + '/' + n, await getFile(n), { upsert: true });
        if (error) throw new Error('Gemt på denne enhed, men upload fejlede: ' + error.message);
      }
    }
  } finally { clips.busy = ''; onChange(); }
}

// Én fælles afspiller, så kun ét klip kan spille, og skærmen kan tegnes om imens.
export const player = { audio: new Audio(), nr: null };
let url = null;
export function toggle(clip) {
  const a = player.audio;
  if (player.nr === clip.nr) { a.paused ? a.play() : a.pause(); return; }
  a.pause(); if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(clip.blob); player.nr = clip.nr; a.src = url;
  return a.play();
}
export function stop() { player.audio.pause(); player.audio.currentTime = 0; }
