// Własna lista wyboru w miejsce systemowej. Działa jak <select>: ma value i zdarzenie change.
const pick = { open: null };

customElements.define('pick-list', class extends HTMLElement {
  #items = [];
  #value = '';
  #at = 0;
  #button = document.createElement('button');
  #text = document.createElement('span');

  connectedCallback() {
    if (this.#button.parentNode) return;
    const items = [...this.querySelectorAll('option')].map((o) => ({ id: o.value, name: o.textContent }));
    const row = this.closest('label');
    this.dataset.name = this.getAttribute('aria-label') ?? row?.firstChild.textContent.trim() ?? '';
    this.#button.type = 'button';
    this.#button.setAttribute('role', 'combobox');
    this.#button.setAttribute('aria-haspopup', 'listbox');
    this.#button.setAttribute('aria-expanded', 'false');
    this.#button.append(this.#text);
    this.#button.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>');
    this.replaceChildren(this.#button);
    this.#button.onclick = () => (pick.open === this ? this.close() : this.show());
    this.#button.onkeydown = (e) => this.#key(e);
    this.#button.onblur = () => this.close();
    this.setOptions(items);
  }

  get value() { return this.#value; }
  set value(v) { this.#value = v; this.#label(); }
  get names() { return this.#items.map((i) => i.name); }

  setOptions(items) {
    if (JSON.stringify(items) === JSON.stringify(this.#items)) return;
    this.close();
    this.#items = items;
    this.#label();
  }

  #label() {
    const name = this.#items.find((i) => i.id === this.#value)?.name ?? this.#items[0]?.name ?? '';
    this.#text.textContent = name;
    this.#button.setAttribute('aria-label', `${this.dataset.name}: ${name}`);
  }

  show() {
    if (!this.#items.length) return;
    pick.open?.close();
    pick.open = this;
    const menu = document.createElement('div');
    menu.id = 'pick-menu';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', this.dataset.name);
    menu.append(...this.#items.map((item, i) => {
      const row = document.createElement('div');
      row.id = `pick-${i}`;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(item.id === this.#value));
      row.append(document.createElement('i'), Object.assign(document.createElement('span'), { textContent: item.name }));
      row.onpointermove = () => this.#move(i);
      row.onclick = () => this.#choose(i);
      return row;
    }));
    // Fokus zostaje na przycisku, inaczej kliknięcie w pozycję zamknęłoby listę przed wyborem.
    menu.onpointerdown = (e) => e.preventDefault();
    menu.onmousedown = (e) => e.preventDefault();
    document.body.append(menu);
    this.#button.setAttribute('aria-expanded', 'true');
    this.#button.setAttribute('aria-controls', menu.id);
    this.#button.focus();
    this.#move(Math.max(0, this.#items.findIndex((i) => i.id === this.#value)));
    this.place();
    this.dispatchEvent(new CustomEvent('pick-open', { bubbles: true, detail: { height: menu.scrollHeight + 2, button: this.#button.getBoundingClientRect() } }));
  }

  close() {
    if (pick.open !== this) return;
    pick.open = null;
    document.getElementById('pick-menu')?.remove();
    this.#button.setAttribute('aria-expanded', 'false');
    this.#button.removeAttribute('aria-activedescendant');
    this.dispatchEvent(new CustomEvent('pick-close', { bubbles: true }));
  }

  // Otwiera się w dół, a gdy brakuje miejsca, w górę. Zawsze mieści się w oknie.
  place() {
    const menu = document.getElementById('pick-menu');
    const b = this.#button.getBoundingClientRect();
    const [gap, edge] = [4, 8];
    const below = innerHeight - b.bottom - gap - edge;
    const above = b.top - gap - edge;
    const down = menu.scrollHeight + 2 <= below || below >= above;
    menu.style.maxHeight = `${Math.max(40, down ? below : above)}px`;
    menu.style.top = down ? `${b.bottom + gap}px` : 'auto';
    menu.style.bottom = down ? 'auto' : `${innerHeight - b.top + gap}px`;
    menu.dataset.side = down ? 'down' : 'up';
    const left = this.closest('label') ? b.right - menu.offsetWidth + edge : b.left - edge;
    menu.style.left = `${Math.max(edge, Math.min(left, innerWidth - menu.offsetWidth - edge))}px`;
  }

  #move(i) {
    this.#at = (i + this.#items.length) % this.#items.length;
    const rows = document.getElementById('pick-menu').children;
    for (const [n, row] of [...rows].entries()) row.toggleAttribute('data-at', n === this.#at);
    rows[this.#at].scrollIntoView({ block: 'nearest' });
    this.#button.setAttribute('aria-activedescendant', `pick-${this.#at}`);
  }

  #choose(i) {
    const { id } = this.#items[i];
    const changed = id !== this.#value;
    this.value = id;
    this.close();
    if (changed) this.dispatchEvent(new Event('change', { bubbles: true }));
  }

  #key(e) {
    const isOpen = pick.open === this;
    if (!isOpen) {
      if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
      this.show();
    } else if (e.key === 'ArrowDown') this.#move(this.#at + 1);
    else if (e.key === 'ArrowUp') this.#move(this.#at - 1);
    else if (e.key === 'Home') this.#move(0);
    else if (e.key === 'End') this.#move(this.#items.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') this.#choose(this.#at);
    else if (e.key === 'Escape') this.close();
    else if (e.key.length === 1) {
      const next = this.#items.findIndex((_, n) => this.#items[(this.#at + 1 + n) % this.#items.length].name.toLowerCase().startsWith(e.key.toLowerCase()));
      if (next >= 0) this.#move(this.#at + 1 + next);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
});

window.addEventListener('resize', () => pick.open?.place());
window.addEventListener('blur', () => pick.open?.close());
document.addEventListener('scroll', (e) => { if (e.target.id !== 'pick-menu') pick.open?.close(); }, true);
