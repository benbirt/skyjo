// The hot-air balloon each player flies, drawn as inline SVG.

// One colour per seat, repeating after eight players.
const COLOURS = ["#e5484d", "#f29d00", "#2f9e5b", "#2b7fff", "#9b5de5", "#ff6f91", "#00a3a3", "#a0703c"];

export function balloonColour(seat) {
  return COLOURS[seat % COLOURS.length];
}

// label is drawn on the envelope: keep it to a few characters, and never pass
// anything a player typed. The envelope takes its colour from the CSS variable
// --c, or from colour if given.
export function balloonSvg(label = "", colour = "var(--c)") {
  const size = label.length > 3 ? 14 : label.length > 2 ? 17 : 21;
  return `
<svg viewBox="0 0 60 82" aria-hidden="true">
  <path d="M25 60 L26.5 70 M35 60 L33.5 70" stroke="#6b4a24" stroke-width="1.2"/>
  <path class="envelope" fill="${colour}" d="M30 2 C12 2 3 15 3 28 C3 43 18 51 24 62 L36 62 C42 51 57 43 57 28 C57 15 48 2 30 2 Z"/>
  <path fill="#ffffff38" d="M30 2 C21 2 17 15 17 28 C17 43 26 51 27.5 62 L32.5 62 C34 51 43 43 43 28 C43 15 39 2 30 2 Z"/>
  <path fill="#ffffff40" d="M13 14 C17 8 22 6 25 6 C18 10 14 17 13 24 Z"/>
  <rect x="24" y="61" width="12" height="3" rx="1.5" fill="#00000033"/>
  <rect x="25" y="70" width="10" height="9" rx="2.5" fill="#a0703c"/>
  <rect x="25" y="70" width="10" height="3" rx="1.5" fill="#6b4a24"/>
  <text x="30" y="${28 + size / 3}" text-anchor="middle" font-size="${size}" font-weight="900" fill="#fff" stroke="#0f2a5266" stroke-width="2.5" paint-order="stroke" font-family="ui-rounded, system-ui, sans-serif">${label}</text>
</svg>`;
}
