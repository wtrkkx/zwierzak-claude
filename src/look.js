const RANK = { waiting: 0, working: 1, done: 2 };

const appOf = (item) => item.app ?? 'claude';

// Który zwierzak stoi na pulpicie. Zmienia się tylko wtedy, gdy ważniejsze rzeczy dzieją się w drugim programie.
// Praca wygrywa z "gotowe", bo skończona sesja potrafi wisieć na liście 10 minut.
function chooseLook(setting, items, current) {
  if (setting !== 'auto') return setting;
  const top = Math.min(...items.map((i) => RANK[i.state] ?? 3));
  const apps = items.filter((i) => (RANK[i.state] ?? 3) === top).map(appOf);
  return !apps.length || apps.includes(current) ? current : apps[0];
}

// Zwierzak, który zmienia się sam, pokazuje nastrój swojego programu, a nie tego drugiego.
function moodFor(setting, { mood, items }, look) {
  return setting === 'auto' ? items.find((i) => appOf(i) === look)?.state ?? mood : mood;
}

module.exports = { chooseLook, moodFor };
