const SHOW_MS = 120;
const HIDE_MS = 450;

// Decyduje, ile szyby widać: nic, skrót z ważną sesją albo całość.
function createPanel() {
  let mode = 'hidden';
  let since = null;
  let left = -Infinity;

  function update({ overPet, overGlass, pinned, blocked, peek }, now) {
    const over = overPet || (overGlass && mode !== 'hidden');
    if (over) since ??= now;
    else {
      if (since !== null && mode === 'full') left = now;
      since = null;
    }
    if (blocked) {
      since = null;
      left = -Infinity;
      mode = 'hidden';
    } else if (pinned) {
      mode = 'full';
      left = now;
    } else if ((over && (mode === 'full' || now - since >= SHOW_MS)) || (!over && mode === 'full' && now - left < HIDE_MS)) {
      mode = 'full';
    } else {
      mode = peek ? 'peek' : 'hidden';
    }
    return mode;
  }

  return { update };
}

module.exports = { createPanel, SHOW_MS, HIDE_MS };
