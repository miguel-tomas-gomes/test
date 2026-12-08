/** Shared SVG gradient for the emblems, rendered once at the app root. */
export function SvgDefs() {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
      <defs>
        <linearGradient id="dl-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff7d6" />
          <stop offset="0.3" stopColor="#f2c650" />
          <stop offset="0.62" stopColor="#b07a1c" />
          <stop offset="1" stopColor="#fde68a" />
        </linearGradient>
        <linearGradient id="dl-gold5" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde047" />
          <stop offset="1" stopColor="#ca8a04" />
        </linearGradient>

        {/* Plate buttons and icon medallions (see Buttons.tsx) */}
        <linearGradient id="ui-lacq" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2118" />
          <stop offset="1" stopColor="#15100b" />
        </linearGradient>
        {/* Academy menus: slate panel (stone walls / seats of the Átrio and Aula; user, 2026-12-08). */}
        <linearGradient id="ui-slate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#232a3c" />
          <stop offset="1" stopColor="#111522" />
        </linearGradient>
        {/* Brushed gold for the text box rails and plate rims. */}
        <linearGradient id="ui-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2c983" />
          <stop offset="0.4" stopColor="#b59449" />
          <stop offset="1" stopColor="#7d6230" />
        </linearGradient>
        <radialGradient id="ui-med" cx="0.4" cy="0.3" r="0.8">
          {/* Slate like the menus (user, 2026-12-08; was brown lacquer #2e251a -> #120d08). */}
          <stop offset="0" stopColor="#2a3246" />
          <stop offset="1" stopColor="#0f131d" />
        </radialGradient>
        <linearGradient id="ui-press" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.32" />
          <stop offset="0.4" stopColor="#000" stopOpacity="0" />
        </linearGradient>

        {/* Rank name labels (see RankNameplate.tsx) */}
        <linearGradient id="rn-parch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9dabd" />
          <stop offset="1" stopColor="#cdb68c" />
        </linearGradient>
        <linearGradient id="rn-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3d57a" />
          <stop offset="0.5" stopColor="#b8892c" />
          <stop offset="1" stopColor="#e7c25e" />
        </linearGradient>
        <pattern id="rn-weave" width="5" height="4" patternUnits="userSpaceOnUse">
          <rect width="5" height="4" fill="#6b4a12" />
          <path d="M0 2 L2.5 0 L5 2 L2.5 4 Z" fill="url(#rn-gold)" />
          <circle cx="2.5" cy="2" r="0.45" fill="#6b4a12" />
        </pattern>
        <pattern id="rn-beads" width="4" height="3" patternUnits="userSpaceOnUse">
          <rect width="4" height="3" fill="#7a5718" />
          <circle cx="2" cy="1.5" r="0.9" fill="#e2bf62" />
        </pattern>

        {/* Ornate 4★ / 5★ nameplates (see OrnateNameplate.tsx, no longer used) */}
        <linearGradient id="np-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6c8" />
          <stop offset="0.25" stopColor="#f4d36b" />
          <stop offset="0.5" stopColor="#b9851f" />
          <stop offset="0.75" stopColor="#e9bf4f" />
          <stop offset="1" stopColor="#8a5a12" />
        </linearGradient>
        <linearGradient id="np-gold-d" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3b8" />
          <stop offset="0.45" stopColor="#e2b23f" />
          <stop offset="1" stopColor="#8a5a12" />
        </linearGradient>
        <linearGradient id="np-parch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8eed6" />
          <stop offset="1" stopColor="#dcc493" />
        </linearGradient>
        <linearGradient id="np-parch-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d8bf8c" />
          <stop offset="0.5" stopColor="#b8975e" />
          <stop offset="1" stopColor="#8f7040" />
        </linearGradient>
        <radialGradient id="np-ruby" cx="0.38" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#ff9aac" />
          <stop offset="0.45" stopColor="#c0152f" />
          <stop offset="1" stopColor="#4a0410" />
        </radialGradient>
        <radialGradient id="np-sapph" cx="0.38" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#b9d6ff" />
          <stop offset="0.45" stopColor="#1f56d8" />
          <stop offset="1" stopColor="#0a1a4a" />
        </radialGradient>
        <radialGradient id="np-pearl" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#ece4d0" />
          <stop offset="1" stopColor="#9c8e6e" />
        </radialGradient>
        <path id="np-leaf" d="M0 0 Q2.4 -1.6 5 0 Q2.4 1.6 0 0 Z" />
        <path id="np-volute" d="M71.5 47.6 C77.5 41.4 87.6 40.4 93.4 44.2 C97.2 46.8 95.6 51.2 92.4 50.4 C90 49.8 90.4 46.8 92.6 47.2" />
        <g id="np-ruby-stud">
          <circle r="5.4" fill="url(#np-gold-d)" stroke="#5a3a08" strokeWidth="0.5" />
          <g fill="url(#np-pearl)">
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <circle key={a} cx="0" cy="-4.5" r="0.55" transform={`rotate(${a})`} />
            ))}
          </g>
          <circle r="3.3" fill="url(#np-ruby)" stroke="#5a3a08" strokeWidth="0.35" />
          <ellipse cx="-1.1" cy="-1.3" rx="1" ry="0.55" fill="#fff" opacity="0.85" transform="rotate(-30 -1.1 -1.3)" />
        </g>
        <g id="np-sapph-stud">
          <circle r="4.4" fill="url(#np-gold-d)" stroke="#5a3a08" strokeWidth="0.5" />
          <circle r="2.9" fill="url(#np-sapph)" stroke="#5a3a08" strokeWidth="0.35" />
          <ellipse cx="-0.9" cy="-1.1" rx="0.85" ry="0.45" fill="#fff" opacity="0.85" transform="rotate(-30 -0.9 -1.1)" />
        </g>
      </defs>
    </svg>
  );
}
