// What a word means. read() fetches the book of meanings, once, the first time somebody asks.
export function createDefs(read) {
  let book; const open = () => (book ??= read().catch((e) => { book = null; throw e; }));
  return { async define(word) { const d = Object.hasOwn(await open(), word) && (await open())[word]; return d ? { pos: d[0], text: d[1], of: d[2] ?? null } : null; } };
}
