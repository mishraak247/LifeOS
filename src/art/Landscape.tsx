export function Landscape({ percent }: { percent: number | null }) {
  const stone = (level: number) =>
    percent === null ? '' : percent > level * 25 ? 'stone filled' : 'stone waiting'
  return (
    <svg
      className="landscape"
      aria-hidden="true"
      preserveAspectRatio="xMidYMax slice"
      viewBox="0 0 600 220"
      fill="none"
    >
      <defs>
        <linearGradient id="air">
          <stop stop-color="#fff" stop-opacity="0" />
          <stop offset=".45" stop-color="#fff" />
        </linearGradient>
        <mask id="fade">
          <path fill="url(#air)" d="M0 0h600v220H0z" />
        </mask>
        <linearGradient id="green" x2=".15" y2="1">
          <stop stop-color="#b4bf9e" />
          <stop offset="1" stop-color="#879978" />
        </linearGradient>
        <linearGradient id="clay" x2=".25" y2="1">
          <stop stop-color="#f4ccab" />
          <stop offset="1" stop-color="#dfa684" />
        </linearGradient>
        <linearGradient id="lilac" x2=".3" y2="1">
          <stop stop-color="#dbd1e3" />
          <stop offset="1" stop-color="#afa2bf" />
        </linearGradient>
        <linearGradient id="cream" x2=".4" y2="1">
          <stop stop-color="#f9e6b8" />
          <stop offset="1" stop-color="#e2c083" />
        </linearGradient>
        <filter id="paper" x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".62"
            numOctaves="3"
            stitchTiles="stitch"
            result="noise"
          />
          <feColorMatrix in="noise" type="saturate" values="0" />
          <feComposite in2="SourceGraphic" operator="in" result="grit" />
          <feBlend in="grit" in2="SourceGraphic" mode="multiply" />
        </filter>
        <path id="leaf" d="M0 0C-22-2-32-18-34-31-15-28-1-20 0 0Z" />
        <g id="sprig">
          <path
            d="M0 0Q-3-61-26-109M-3-29Q-18-51-43-60M-13-67Q-7-85 1-91"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <g fill="currentColor">
            <use href="#leaf" transform="translate(-24 -105) rotate(21) scale(.94 1.1)" />
            <use href="#leaf" transform="translate(-17 -80) rotate(-5) scale(.93 .73)" />
            <use href="#leaf" transform="translate(-4 -86) scale(-.63 1)" />
            <use href="#leaf" transform="translate(-10 -54) rotate(-4) scale(1 .86)" />
            <use href="#leaf" transform="translate(-9 -48) scale(-.86 .95)" />
            <use href="#leaf" transform="translate(-37 -58) rotate(-17) scale(.73 .6)" />
            <use href="#leaf" transform="translate(-23 -49) rotate(-38) scale(.87 .66)" />
            <use href="#leaf" transform="translate(-2 -23) rotate(13) scale(-1 .95)" />
            <use href="#leaf" transform="translate(-2 -17) rotate(-22) scale(1 .88)" />
          </g>
        </g>
      </defs>

      <circle cx="291" cy="96" r="62" fill="#f6d58e" />
      <g stroke="#6a6652" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M179 59q8-2 14 5 2-9 13-12M213 39q5-1 10 4 3-6 9-7M151 82q6-3 12 1 1-6 7-9" />
      </g>
      <g mask="url(#fade)">
        <path fill="#ece3d2" d="M0 177Q73 182 172 134C259 92 292 156 383 132S492 62 600 49v171H0Z" />
        <path fill="#dcdcc7" d="M78 192c133-27 174-103 291-78 124 26 159-32 231-22v128H78Z" />
        <path fill="#cad2b8" d="M164 220c22-47 115-51 175-62C443 139 522 90 600 109v111Z" />
        <path fill="#e7d7c2" d="M0 202C71 161 156 151 244 165s206 48 356-16v71H0Z" />
        <path fill="#a9b99f" d="M317 208c94-13 198-80 283-76v88H317Z" />
        <path fill="#f1e6d3" d="M0 216q67-32 175-23c116 10 150-34 259-5q79 21 166 3v29H0Z" />
        <path fill="#dfceac" d="M102 220q93-33 223-28 107-14 220 28Z" />
      </g>
      <path d="M488 212q59-23 112-20v28H419Z" fill="#879d83" />
      <use href="#sprig" transform="translate(461 199) scale(-1.04 1.04) rotate(-21)" color="#7d916f" />
      <use href="#sprig" transform="translate(452 204) scale(-.81 .76) rotate(-49)" color="#516d55" />
      <use href="#sprig" transform="translate(275 203) rotate(-13) scale(.61 .66)" color="#7b9276" />
      <use href="#sprig" transform="translate(248 207) rotate(-41) scale(.57 .48)" color="#536e58" />
      <ellipse cx="373" cy="198" rx="117" ry="8.5" fill="#826848" opacity=".17" />
      <g stroke="#524f40" strokeWidth="1.5" strokeLinejoin="round">
        <g className={stone(0)}>
          <path
            fill="url(#green)"
            d="M264 177c0-21 48-33 92-36 55-4 106 15 110 36 3 19-32 22-101 22-55 0-102 1-101-22Z"
          />
          <path
            fill="#435238"
            stroke="none"
            opacity=".19"
            d="M265 178c18 15 52 12 94 11 53-1 91-7 101-21 23 30-34 30-95 30-65 0-99-1-100-20Z"
          />
          <path fill="#495233" opacity=".26" stroke="none" d="M295 156c33-19 99-21 138 1-19 3-107 7-138-1Z" />
        </g>
        <g className={stone(1)}>
          <path
            fill="url(#clay)"
            d="M287 135c3-13 26-21 50-26 42-7 94 9 96 29 2 15-30 17-72 17-40 0-78-1-74-20Z"
          />
          <path
            fill="#995d3f"
            stroke="none"
            opacity=".16"
            d="M288 139c7 8 42 8 77 6 52-2 56-11 59-19 30 26-24 29-62 28-43 0-73 0-74-15Z"
          />
          <path fill="#a57256" stroke="none" opacity=".38" d="M322 116q42-21 88 1c-16 5-57 5-88-1Z" />
        </g>
        <g className={stone(2)}>
          <path
            fill="url(#lilac)"
            d="M317 101c2-14 21-26 51-28 27-2 55 11 56 26 1 13-16 17-52 18-24 0-58-1-55-16Z"
          />
          <path
            fill="#766281"
            stroke="none"
            opacity=".2"
            d="M318 104c24 10 92 3 99-17 21 26-16 29-45 29-36 1-52-3-54-12Z"
          />
          <path fill="#6b576c" stroke="none" opacity=".3" d="M338 81q31-14 60-3-31 10-60 3Z" />
        </g>
        <g className={stone(3)}>
          <path
            fill="url(#cream)"
            d="M331 66c2-14 25-28 43-26 15 2 27 14 25 24-2 11-14 13-38 14-15 0-32-1-30-12Z"
          />
          <path fill="#b4834f" stroke="none" opacity=".23" d="M333 71c20 2 59-4 60-19 22 29-51 30-60 19Z" />
        </g>
      </g>
      <g stroke="#fffbea" strokeLinecap="round" strokeWidth="2.4" opacity=".68">
        <path d="M348 54q8-7 21-8M335 92q9-7 25-8M304 130q7-6 21-8M286 170q10-6 23-8" />
      </g>
      <g fill="#393225" opacity=".52">
        <circle cx="382" cy="57" r="1.3" />
        <circle cx="377" cy="61" r=".9" />
        <circle cx="387" cy="60" r=".8" />
        <circle cx="394" cy="99" r="1.6" />
        <circle cx="399" cy="95" r=".8" />
        <circle cx="402" cy="101" r="1.1" />
        <circle cx="363" cy="93" r="1" />
        <circle cx="354" cy="101" r=".8" />
        <circle cx="323" cy="140" r="1.6" />
        <circle cx="316" cy="137" r="1" />
        <circle cx="330" cy="135" r="1" />
        <circle cx="395" cy="136" r="1.3" />
        <circle cx="389" cy="131" r="1" />
        <circle cx="405" cy="173" r="1.7" />
        <circle cx="419" cy="177" r="1.1" />
        <circle cx="409" cy="179" r=".9" />
        <circle cx="314" cy="176" r="1.3" />
        <circle cx="329" cy="169" r="1.2" />
        <circle cx="322" cy="170" r=".8" />
      </g>
      <g fill="#8d795b" opacity=".65">
        <ellipse cx="186" cy="204" rx="5" ry="1.4" />
        <ellipse cx="213" cy="212" rx="4" ry="1.5" />
        <ellipse cx="274" cy="209" rx="7" ry="1.4" />
        <ellipse cx="408" cy="211" rx="9" ry="1.4" />
        <ellipse cx="431" cy="207" rx="4" ry="1" />
        <ellipse cx="164" cy="210" rx="3" ry="1.5" />
      </g>
      <path
        d="M0 0h600v220H0z"
        mask="url(#fade)"
        fill="#fffefa"
        opacity=".24"
        filter="url(#paper)"
        className="paper"
      />
    </svg>
  )
}
