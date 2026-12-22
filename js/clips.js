// Lydbidder og svar ligger pakket i lyd.bin og pakkes ud automatisk.
// Pakningen holder kun navne og lyd fra at stå frit fremme i repoet. Den er ikke en lås.
const PACK = '5PGG4DS7P6N5';
export const clips = { list: [], busy: false, error: '' };

export async function unpack(buf, code) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: buf.slice(0, 16), iterations: 300000 },
    raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(16, 28) }, key, buf.slice(28));
  const n = new DataView(plain).getUint32(0);
  const list = JSON.parse(new TextDecoder().decode(plain.slice(4, 4 + n)));
  let at = 4 + n;
  for (const c of list) { c.blob = new Blob([plain.slice(at, at + c.bytes)], { type: 'audio/mpeg' }); at += c.bytes; }
  return list;
}
export async function loadClips(onChange) {
  if (clips.list.length || clips.busy || clips.error) return;
  clips.busy = true;
  try {
    const r = await fetch('lyd.bin');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    clips.list = await unpack(await r.arrayBuffer(), PACK);
  } catch (e) { console.warn(e); clips.error = 'Lydbidderne kunne ikke hentes. Tjek forbindelsen.'; }
  finally { clips.busy = false; onChange(); }
}

// Én fælles afspiller, så kun ét klip kan spille, og skærmen kan tegnes om imens.
export const player = { audio: new Audio(), nr: null };
let url = null;
export function toggle(clip) {
  const a = player.audio;
  if (player.nr === clip.nr) { if (a.paused) return a.play(); a.pause(); return; }
  a.pause(); if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(clip.blob); player.nr = clip.nr; a.src = url;
  return a.play();
}
export function stop() { player.audio.pause(); if (player.nr != null) player.audio.currentTime = 0; }
