// Which words of the dictionary the player has ever found: one bit a word, kept as text beside the save.
export function createKnown(list, text) {
  const at = new Map(list.map((w, i) => [w, i])), head = `1:${list.length}:`; let bits = new Uint8Array(Math.ceil(list.length / 8)), size = 0;
  try { if (text?.startsWith(head)) { const raw = atob(text.slice(head.length)); if (raw.length === bits.length) bits = Uint8Array.from(raw, (c) => c.charCodeAt(0)); } } catch { /* not ours: start again */ }
  for (let b of bits) for (; b; b &= b - 1) size++;
  return {
    get size() { return size; },
    // answers with how many of these were new
    add(words) { const was = size; for (const w of words) { const i = at.get(w); if (i === undefined || bits[i >> 3] & (1 << (i & 7))) continue; bits[i >> 3] |= 1 << (i & 7); size++; } return size - was; },
    text: () => head + btoa(String.fromCharCode(...bits)),
  };
}
