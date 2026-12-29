// Felix, who made the game, as a small drawing. Poses: "idle", "yes", "no".
const INK = "#1b1b1b", SKIN = "#f6c9a4", HAIR = "#b98d5c", HAIR_LIGHT = "#d0a878";
const SKY = "#6cabdd", SKY_DARK = "#4c8fc6", WHITE = "#fff", BOOT = "#dbe64c";

// a limb is a thick line with a slightly thicker dark line behind it
const limb = (d, colour, width) =>
  `<path d="${d}" stroke="${INK}" stroke-width="${width + 5}"/><path d="${d}" stroke="${colour}" stroke-width="${width}"/>`;
const hand = (x, y) => `<circle cx="${x}" cy="${y}" r="6.5" fill="${SKIN}" stroke="${INK}" stroke-width="2.5"/>`;
// shoulder to elbow is sleeve, elbow to hand is skin
const arm = (sx, sy, ex, ey, hx, hy) =>
  limb(`M${ex} ${ey}L${hx} ${hy}`, SKIN, 7) + hand(hx, hy) + limb(`M${sx} ${sy}L${ex} ${ey}`, SKY, 12);

const ARMS = {
  idle: arm(42, 97, 27, 114, 38, 128) + arm(78, 97, 96, 90, 104, 66),
  yes: arm(42, 97, 23, 84, 14, 56) + arm(78, 97, 97, 84, 106, 56),
  no: arm(42, 97, 21, 82, 31, 50) + arm(78, 97, 99, 82, 89, 50),
};
const dots = `<g fill="${INK}"><ellipse cx="50" cy="55" rx="3" ry="4"/><ellipse cx="70" cy="55" rx="3" ry="4"/></g>`;
const FACES = {
  idle: `${dots}<path d="M45 46q5-3 9 0M66 46q5-3 9 0M51 66q9 8 18 0"/>`,
  yes: `<path d="M45 56q5-7 10 0M65 56q5-7 10 0"/><path d="M49 63h22q-2 12-11 12t-11-12z" fill="${INK}"/><path d="M52 64.5h16" stroke="${WHITE}" stroke-width="3"/>`,
  no: `${dots}<path d="M44 45l9-4M76 45l-9-4M52 70q4-5 8-1t8-1"/>`,
};

export const felix = (pose, label = "") => `
<svg class="felix ${pose}" viewBox="0 0 120 198" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`}>
  <g>
    ${limb("M50 146V160", SKIN, 11)}${limb("M70 146V160", SKIN, 11)}
    ${limb("M50 163V184", SKY, 11)}${limb("M70 163V184", SKY, 11)}
    <path d="M44 164.5h12M64 164.5h12" stroke="${WHITE}" stroke-width="3.5" stroke-linecap="butt"/>
    <path d="M58 184v12H37q-1-8 7-9v-3zM62 184v12h21q1-8-7-9v-3z" fill="${BOOT}"/>
    <path d="M41 126h38l4 27H63l-3-12-3 12H37z" fill="${WHITE}"/>
    <path d="M79 128l3 23" stroke="${SKY}" stroke-width="3"/>
    <path d="M42 90q18-8 36 0l3 43H39z" fill="${SKY}"/>
    <path d="M69 92q8 0 7.5-1l3 40.5H70z" fill="${SKY_DARK}" stroke="none"/>
    <path d="M51 88q9 11 18 0" stroke="${INK}" stroke-width="7"/><path d="M51 87q9 11 18 0" stroke="${WHITE}" stroke-width="4"/>
    ${pose === "no" ? "" : ARMS[pose]}
    <path d="M54 76h12v11q-6 5-12 0z" fill="${SKIN}" stroke="none"/>
    <circle cx="33" cy="56" r="5.5" fill="${SKIN}"/><circle cx="87" cy="56" r="5.5" fill="${SKIN}"/>
    <path d="M34 48q0-26 26-26t26 26v8q-2 25-26 25T34 56z" fill="${SKIN}"/>
    <path d="M32 53Q26 14 58 12q34-3 30 41-5-5-6-14-9 1-17-5-10 8-24 6-4 5-9 13z" fill="${HAIR}"/>
    <path d="M41 27q6-9 17-9M49 32q9-1 13-6" stroke="${HAIR_LIGHT}" stroke-width="3"/>
    ${FACES[pose]}
    ${pose === "no" ? ARMS.no : ""}
  </g>
  ${pose === "idle" ? `<circle cx="103" cy="184" r="13" fill="${WHITE}"/><path d="M103 178l6 4.5-2.3 7h-7.4l-2.3-7z" fill="${INK}"/><path d="M103 178v-7M109 182.5l6.5-2.5M106.7 189.5l4 5.5M99.3 189.5l-4 5.5M97 182.5l-6.5-2.5"/>` : ""}
</svg>`;
