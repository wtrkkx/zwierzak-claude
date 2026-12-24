// Rysunki zwierzaków dla okna zwierzaka, warstwy z krabem i ustawień. Te same klasy ruszają się tak samo w obu.
const box = (x, y, w, h, name = '') => `<rect${name && ` class="${name}"`} x="${x}" y="${y}" width="${w}" height="${h}"/>`;

// Oczy stoją w kolumnach l i r, a k to ich wielkość.
const faces = (l, r, k = 1, y = 2) => {
  const eye = (x) => (dx, dy, w, h, name) => box(+(x + 0.5 + dx * k).toFixed(2), +(y + dy * k).toFixed(2), +(w * k).toFixed(2), +(h * k).toFixed(2), name);
  const both = (draw) => [draw(eye(l), 1), draw(eye(r), -1)].flat().join('');
  const cross = [[-1.1, -0.2], [0.5, -0.2], [-0.3, 0.6], [-1.1, 1.4], [0.5, 1.4]];
  return `
    <g class="ink eye-open">${both((e) => e(-0.5, 0, 1, 2))}</g>
    <g class="ink eye-closed">${both((e) => e(-1, 1.4, 2, 0.6))}</g>
    <g class="ink eye-happy">${both((e) => [e(-0.5, 0, 1, 0.7), e(-1.2, 0.7, 0.7, 1), e(0.5, 0.7, 0.7, 1)])}</g>
    <g class="ink eye-wide">${both((e) => [e(-1, -0.5, 2, 2.6), e(-0.5, 0, 0.7, 0.7, 'shine')])}</g>
    <g class="ink eye-ouch">${both((e, side) => [-0.2, 0.6, 1.4].map((dy, i) => e(-0.4 + side * (i === 1 ? 0.4 : -0.4), dy, 0.8, 0.8)))}</g>
    <g class="ink eye-dizzy">${both((e) => cross.map(([dx, dy]) => e(dx, dy, 0.8, 0.8)))}</g>`;
};

// Znak OpenCode w swoich proporcjach: ramka 4 na 5 kwadratów z szarym blokiem w środku. Kwadrat ma bok 2.4.
// Do tego dochodzą ręce, nogi i oczy.
const LOGO = `
    <g class="legs-a">${box(4.2, 8.4, 1.2, 1.6)}${box(9.6, 8.4, 1.2, 1.6)}</g>
    <g class="legs-b">${box(7.2, 8.4, 1.2, 1.6)}${box(12.6, 8.4, 1.2, 1.6)}</g>
    <g class="crab-only">
      <g class="legs-b">${box(2.2, 7, 2, 1)}${box(2.2, 8, 1, 2)}${box(13.8, 7, 2, 1)}${box(14.8, 8, 1, 2)}</g>
      <g class="claws">${box(1, 2, 1, 3)}${box(2, 4, 1, 1)}${box(0, 1, 3, 1)}${box(0, -1, 1, 2)}${box(2, -1, 1, 2)}${box(16, 2, 1, 3)}${box(15, 4, 1, 1)}${box(15, 1, 3, 1)}${box(15, -1, 1, 2)}${box(17, -1, 1, 2)}</g>
    </g>
    ${box(2.2, 4, 2, 1.2, 'arm-left')}
    ${box(13.8, 4, 2, 1.2, 'arm-right')}
    <g class="on-waiting wave">${box(13.8, 2, 1.2, 3.2)}${box(15, 0, 1.2, 3)}</g>
    ${box(4.2, -3.6, 2.4, 12)}${box(11.4, -3.6, 2.4, 12)}${box(6.6, -3.6, 4.8, 2.4)}${box(6.6, 6, 4.8, 2.4)}`;

const MASCOTS = {
  claude: `
<svg viewBox="0 -2 18 14" aria-hidden="true">
  <g class="body clay">
    <g class="legs-a"><rect x="4" y="8" width="1" height="2"/><rect x="11" y="8" width="1" height="2"/></g>
    <g class="legs-b"><rect x="6" y="8" width="1" height="2"/><rect x="13" y="8" width="1" height="2"/></g>
    <g class="crab-only">
      <g class="legs-b"><rect x="2" y="7" width="1" height="1"/><rect x="1" y="8" width="1" height="2"/><rect x="15" y="7" width="1" height="1"/><rect x="16" y="8" width="1" height="2"/></g>
      <g class="claws"><rect x="1" y="2" width="1" height="2"/><rect x="0" y="1" width="3" height="1"/><rect x="0" y="-1" width="1" height="2"/><rect x="2" y="-1" width="1" height="2"/><rect x="16" y="2" width="1" height="2"/><rect x="15" y="1" width="3" height="1"/><rect x="15" y="-1" width="1" height="2"/><rect x="17" y="-1" width="1" height="2"/></g>
    </g>
    <rect x="3" y="0" width="12" height="8"/>
    <rect class="crab-only wet" x="4" y=".7" width="3.5" height=".7"/>
    <rect class="arm-left" x="1" y="4" width="2" height="2"/>
    <rect class="arm-right" x="15" y="4" width="2" height="2"/>
    <g class="on-waiting wave"><rect x="15" y="2" width="1" height="3"/><rect x="16" y="0" width="1" height="3"/></g>
    ${faces(5, 12)}
    <rect class="ink mouth" x="8" y="4.6" width="2" height="1.2"/>
    <g class="blush"><rect x="4" y="4.5" width="2" height=".8"/><rect x="12" y="4.5" width="2" height=".8"/></g>
  </g>
  <g class="stars"><rect x="4" y="-1.6" width="1" height="1"/><rect x="8.5" y="-2.2" width="1" height="1"/><rect x="13" y="-1.6" width="1" height="1"/></g>
  <g class="on-working"><rect class="lid" x="4" y="6" width="10" height="4"/><rect class="logo" x="8.5" y="7.5" width="1" height="1"/><rect class="base" x="3" y="10" width="12" height="1"/></g>
  <g class="on-waiting alert"><rect x="0" y="-2" width="1" height="3"/><rect x="0" y="2" width="1" height="1"/></g>
  <g class="on-sleep zzz"><rect x="16" y="-2" width="2" height=".5"/><rect x="17" y="-1.5" width=".5" height=".5"/><rect x="16.5" y="-1" width=".5" height=".5"/><rect x="16" y="-.5" width="2" height=".5"/></g>
</svg>
`,
  opencode: `
<svg viewBox="0 -2 18 14" aria-hidden="true">
  <g class="body clay">
    <g class="rim">${LOGO}</g>
    ${box(6.6, -1.2, 4.8, 2.4, 'hole')}${box(6.6, 1.2, 4.8, 4.8, 'screen')}
    ${LOGO}
    ${faces(7.25, 9.75, 0.9, 1.9)}
    ${box(8, 4.5, 2, 0.9, 'ink mouth')}
    <g class="blush">${box(7, 4.4, 1.5, 0.8)}${box(9.5, 4.4, 1.5, 0.8)}</g>
  </g>
  <g class="stars">${box(3, -4.4, 1, 1)}${box(8.5, -5.2, 1, 1)}${box(14, -4.4, 1, 1)}</g>
  <g class="on-working">${box(3, 9, 12, 2, 'base')}${[4, 6, 8, 10, 12].map((x) => box(x, 9.5, 1.2, 0.8, 'lid')).join('')}</g>
  <g class="on-waiting alert">${box(1, -2, 1, 3)}${box(1, 2, 1, 1)}</g>
  <g class="on-sleep zzz">${box(15, -2, 2, 0.5)}${box(16, -1.5, 0.5, 0.5)}${box(15.5, -1, 0.5, 0.5)}${box(15, -0.5, 2, 0.5)}</g>
</svg>
`,
};

function wear(look) {
  if (document.body.dataset.look === look || !Object.hasOwn(MASCOTS, look)) return;
  document.body.dataset.look = look;
  for (const node of document.querySelectorAll('[data-mascot]')) node.innerHTML = MASCOTS[look];
}
wear('claude');
