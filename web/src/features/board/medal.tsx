// Drawn medal: a bevelled hexagon with an enamel face and the place number. Gold, silver and bronze as one set;
// on #1 the blue lives on the photo ring and the score, not on the medal.
const C = {
  1: {
    rim: ["#f6dc8a", "#d9a93a", "#a9761b"],
    face: ["#f6d77a", "#e0b448"],
    ink: "#5b3f0a",
  },
  2: {
    rim: ["#f7f8fa", "#c9cfd8", "#8e96a3"],
    face: ["#f4f5f7", "#cdd2da"],
    ink: "#3f4650",
  },
  3: {
    rim: ["#f6d5b3", "#d08f55", "#8f5427"],
    face: ["#fbeadb", "#e7c29c"],
    ink: "#6b3f1c",
  },
} as const;

export function Medal({
  place,
  size = 40,
}: {
  place: 1 | 2 | 3;
  size?: number;
}) {
  const c = C[place];
  const id = `medal-${place}`;
  return (
    <svg
      width={size}
      height={size * 1.12}
      viewBox="0 0 50 56"
      role="img"
      aria-label={`Place ${place}`}
    >
      <defs>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.rim[0]} />
          <stop offset=".5" stopColor={c.rim[1]} />
          <stop offset="1" stopColor={c.rim[2]} />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.face[0]} />
          <stop offset="1" stopColor={c.face[1]} />
        </linearGradient>
      </defs>
      <path
        d="M25 2.5 45 14v23L25 48.5 5 37V14z"
        fill={`url(#${id}-rim)`}
        stroke={c.rim[2]}
        strokeWidth=".8"
        strokeLinejoin="round"
      />
      <path
        d="M25 9 39.5 17.5v17L25 43 10.5 34.5v-17z"
        fill={`url(#${id}-face)`}
        stroke={c.rim[2]}
        strokeOpacity=".5"
        strokeWidth=".8"
        strokeLinejoin="round"
      />
      <path
        d="M25 9 39.5 17.5v6C32 20 18 20 10.5 23.5v-6z"
        fill="#fff"
        opacity=".28"
      />
      <text
        x="25"
        y="32.5"
        textAnchor="middle"
        fontFamily="var(--font-geist-sans), sans-serif"
        fontWeight="700"
        fontSize="15"
        fill={c.ink}
      >
        {place}
      </text>
    </svg>
  );
}
