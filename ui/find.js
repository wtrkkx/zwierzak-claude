// Szukanie po nazwie: bez względu na wielkość liter, polskie znaki i kolejność słów.
((root) => {
  const plain = (s) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/\p{M}/gu, '');
  function find(items, query, limit = 20) {
    const words = plain(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const found = [];
    for (const item of items) {
      const title = plain(item.title);
      if (!words.every((w) => title.includes(w))) continue;
      // Wyżej to, gdzie szukane słowa zaczynają nazwę albo jej wyraz, a potem nowsze.
      const starts = words.filter((w) => title.startsWith(w) || new RegExp(`[^\\p{L}\\p{N}]${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(title)).length;
      found.push({ item, starts });
    }
    return found.sort((a, b) => b.starts - a.starts || b.item.at - a.item.at).slice(0, limit).map((f) => f.item);
  }
  const api = { find, plain };
  if (typeof module === 'object') module.exports = api;
  else root.finder = api;
})(this);
