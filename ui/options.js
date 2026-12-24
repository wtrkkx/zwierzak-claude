// Listy głosów i mikrofonów, wspólne dla szyby i launchera.
const options = {
  voices() {
    const name = (v) => v.name.replace(/^Microsoft /, '').replace(/ - .*/, '');
    return speechSynthesis.getVoices().filter((v) => v.lang.startsWith('pl') && v.localService).map((v) => ({ id: v.name, name: name(v), voice: v }));
  },
  // Pusty wybór znaczy: Paulina, a gdy jej nie ma, pierwszy polski głos.
  voice(saved) {
    if (saved === 'off') return null;
    const all = options.voices();
    return all.find((v) => v.id === saved) ?? all.find((v) => v.name === 'Paulina') ?? all[0] ?? null;
  },
  fillVoices(select, saved) {
    select.setOptions([...options.voices().map(({ id, name }) => ({ id, name })), { id: 'off', name: 'Nie czyta' }]);
    select.value = options.voice(saved)?.id ?? 'off';
  },
  async fillDevices(select, saved) {
    const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    const mics = all.filter((d) => d.kind === 'audioinput' && d.deviceId && !['default', 'communications'].includes(d.deviceId));
    const name = (d, i) => d.label.replace(/ \([0-9a-f]{4}:[0-9a-f]{4}\)$/, '').replace(/^(?:Mikrofon|Microphone) \((.+)\)$/, '$1') || `Mikrofon ${i + 1}`;
    select.setOptions([{ id: '', name: 'Domyślny' }, ...mics.map((d, i) => ({ id: d.deviceId, name: name(d, i) }))]);
    select.value = mics.some((d) => d.deviceId === saved) ? saved : '';
  },
};
