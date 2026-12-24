const NEW_VOICES = [...[1, 2, 3, 4, 5].map((n) => ({ id: `glos:F${n}`, name: `Kobieta ${n}` })), ...[1, 2, 3, 4, 5].map((n) => ({ id: `glos:M${n}`, name: `Mężczyzna ${n}` }))];
// Listy głosów i mikrofonów, wspólne dla szyby i launchera.
const options = {
  // Pobrane głosy działają bez Windows, więc są na początku listy.
  downloaded: false,
  voices() {
    const name = (v) => v.name.replace(/^Microsoft /, '').replace(/ - .*/, '');
    const system = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('pl') && v.localService).map((v) => ({ id: v.name, name: options.downloaded ? `${name(v)}, Windows` : name(v), voice: v }));
    return options.downloaded ? [...NEW_VOICES, ...system] : system;
  },
  // Pusty wybór znaczy: Paulina, a gdy jej nie ma, pierwszy polski głos.
  voice(saved) {
    if (saved === 'off') return null;
    const all = options.voices();
    const system = all.filter((v) => v.voice);
    return all.find((v) => v.id === saved) ?? system.find((v) => v.name.startsWith('Paulina')) ?? system[0] ?? null;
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
