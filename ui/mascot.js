// Jeden rysunek maskotki dla okna zwierzaka i dla warstwy z krabem.
const MASCOT = `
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
    <g class="ink eye-open"><rect x="5" y="2" width="1" height="2"/><rect x="12" y="2" width="1" height="2"/></g>
    <g class="ink eye-closed"><rect x="4.5" y="3.4" width="2" height=".6"/><rect x="11.5" y="3.4" width="2" height=".6"/></g>
    <g class="ink eye-happy">
      <rect x="5" y="2" width="1" height=".7"/><rect x="4.3" y="2.7" width=".7" height="1"/><rect x="6" y="2.7" width=".7" height="1"/>
      <rect x="12" y="2" width="1" height=".7"/><rect x="11.3" y="2.7" width=".7" height="1"/><rect x="13" y="2.7" width=".7" height="1"/>
    </g>
    <g class="ink eye-wide"><rect x="4.5" y="1.5" width="2" height="2.6"/><rect x="11.5" y="1.5" width="2" height="2.6"/><rect class="shine" x="5" y="2" width=".7" height=".7"/><rect class="shine" x="12" y="2" width=".7" height=".7"/></g>
    <g class="ink eye-ouch">
      <rect x="4.4" y="1.8" width=".8" height=".8"/><rect x="5.2" y="2.6" width=".8" height=".8"/><rect x="4.4" y="3.4" width=".8" height=".8"/>
      <rect x="12.8" y="1.8" width=".8" height=".8"/><rect x="12" y="2.6" width=".8" height=".8"/><rect x="12.8" y="3.4" width=".8" height=".8"/>
    </g>
    <g class="ink eye-dizzy">
      <rect x="4.4" y="1.8" width=".8" height=".8"/><rect x="6" y="1.8" width=".8" height=".8"/><rect x="5.2" y="2.6" width=".8" height=".8"/><rect x="4.4" y="3.4" width=".8" height=".8"/><rect x="6" y="3.4" width=".8" height=".8"/>
      <rect x="11.2" y="1.8" width=".8" height=".8"/><rect x="12.8" y="1.8" width=".8" height=".8"/><rect x="12" y="2.6" width=".8" height=".8"/><rect x="11.2" y="3.4" width=".8" height=".8"/><rect x="12.8" y="3.4" width=".8" height=".8"/>
    </g>
    <rect class="ink mouth" x="8" y="4.6" width="2" height="1.2"/>
    <g class="blush"><rect x="4" y="4.5" width="2" height=".8"/><rect x="12" y="4.5" width="2" height=".8"/></g>
  </g>
  <g class="stars"><rect x="4" y="-1.6" width="1" height="1"/><rect x="8.5" y="-2.2" width="1" height="1"/><rect x="13" y="-1.6" width="1" height="1"/></g>
  <g class="on-working"><rect class="lid" x="4" y="6" width="10" height="4"/><rect class="logo" x="8.5" y="7.5" width="1" height="1"/><rect class="base" x="3" y="10" width="12" height="1"/></g>
  <g class="on-waiting alert"><rect x="0" y="-2" width="1" height="3"/><rect x="0" y="2" width="1" height="1"/></g>
  <g class="on-sleep zzz"><rect x="16" y="-2" width="2" height=".5"/><rect x="17" y="-1.5" width=".5" height=".5"/><rect x="16.5" y="-1" width=".5" height=".5"/><rect x="16" y="-.5" width="2" height=".5"/></g>
</svg>
`;
for (const node of document.querySelectorAll("[data-mascot]")) node.innerHTML = MASCOT;
