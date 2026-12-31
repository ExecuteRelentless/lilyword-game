// Which words of the dictionary the player has ever found: one bit a word, kept as text beside the save.
// `first` = how many words the list had before more were added at its end: a text from then still counts.
export function createKnown(list, text, first = list.length) {
  const at = new Map(list.map((w, i) => [w, i])), head = `1:${list.length}:`; let bits = new Uint8Array(Math.ceil(list.length / 8)), size = 0;
  try { for (const n of new Set([list.length, first])) { const was = `1:${n}:`; if (!text?.startsWith(was)) continue; const raw = atob(text.slice(was.length)); if (raw.length === Math.ceil(n / 8)) bits.set(Uint8Array.from(raw, (c) => c.charCodeAt(0))); } } catch { /* not ours: start again */ }
  for (let b of bits) for (; b; b &= b - 1) size++;
  return {
    get size() { return size; },
    // answers with how many of these were new
    add(words) { const was = size; for (const w of words) { const i = at.get(w); if (i === undefined || bits[i >> 3] & (1 << (i & 7))) continue; bits[i >> 3] |= 1 << (i & 7); size++; } return size - was; },
    text: () => head + btoa(String.fromCharCode(...bits)),
  };
}
