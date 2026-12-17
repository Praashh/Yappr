"use client";

export function PracticeIllustration({
  slug,
  className = "",
}: {
  slug: string;
  className?: string;
}) {
  switch (slug) {
    case "ordering-at-a-cafe":
      return (
        <svg
          viewBox="0 0 360 220"
          preserveAspectRatio="xMidYMid slice"
          className={`block h-full w-full ${className}`}
          aria-hidden="true"
        >
          {/* Sky */}
          <rect width="360" height="220" fill="#A5DAF2" />
          {/* Sun */}
          <circle cx="92" cy="64" r="32" fill="#FFD64A" />
          {/* Background buildings */}
          <path
            d="M0,126 L36,126 L36,78 L58,56 L80,78 L80,104 L132,104 L132,118 L180,118 L180,220 L0,220 Z"
            fill="#FFB0CE"
          />
          <rect x="48" y="92" width="12" height="16" fill="#A5DAF2" />
          <rect x="96" y="120" width="12" height="16" fill="#A5DAF2" />
          <rect x="116" y="120" width="12" height="16" fill="#A5DAF2" />
          {/* Ground */}
          <rect x="0" y="190" width="360" height="30" fill="#7C1427" />
          {/* Café building */}
          <rect x="166" y="76" width="168" height="114" fill="#3B0A1E" />
          {/* Yellow window */}
          <rect x="180" y="122" width="76" height="46" fill="#FFD64A" />
          {/* Red door */}
          <rect x="272" y="122" width="46" height="68" fill="#D4220E" />
          <circle cx="281" cy="158" r="3.5" fill="#FFD64A" />
          {/* Awning */}
          <rect x="160" y="72" width="180" height="20" fill="#3B0A1E" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path
              key={i}
              d={`M${160 + i * 22.5},92 h22.5 v11 a11.25,11.25 0 0 1 -22.5,0 Z`}
              fill={i % 2 === 0 ? "#D4220E" : "#FFFFFF"}
            />
          ))}
          {/* Red cafe table */}
          <rect x="96" y="182" width="6" height="38" fill="#D4220E" />
          <ellipse cx="99" cy="180" rx="74" ry="12" fill="#D4220E" />
          {/* Coffee cup & steam */}
          <path
            d="M84,140 C80,132 88,126 84,118 M98,140 C94,132 102,126 98,118"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M73,146 H115 V160 A21,18 0 0 1 73,160 Z"
            fill="#FFFFFF"
          />
          <path
            d="M115,150 H121 A6,6 0 0 1 121,162 H114"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4"
          />
          <rect x="66" y="176" width="56" height="4" rx="2" fill="#FFFFFF" />
        </svg>
      );

    case "taking-a-taxi":
      return (
        <svg
          viewBox="0 0 360 220"
          preserveAspectRatio="xMidYMid slice"
          className={`block h-full w-full ${className}`}
          aria-hidden="true"
        >
          {/* Pink sky */}
          <rect width="360" height="220" fill="#FFB0CE" />
          {/* Moon */}
          <circle cx="294" cy="64" r="32" fill="#FFFFFF" />
          {/* City buildings */}
          <rect x="16" y="66" width="62" height="122" fill="#3B0A1E" />
          <rect x="28" y="82" width="12" height="16" fill="#FFD64A" />
          <rect x="48" y="82" width="12" height="16" fill="#FFD64A" />
          <rect x="28" y="110" width="12" height="16" fill="#FFD64A" />
          <rect x="74" y="102" width="68" height="86" fill="#5A1A35" />
          <rect x="150" y="74" width="64" height="114" fill="#D4220E" />
          <rect x="164" y="90" width="10" height="14" fill="#FFD64A" />
          <rect x="184" y="90" width="10" height="14" fill="#FFD64A" />
          <rect x="210" y="118" width="58" height="70" fill="#7C1427" />
          {/* Ground */}
          <rect x="0" y="182" width="360" height="38" fill="#5A1A35" />
          {/* Taxi roof sign */}
          <rect x="150" y="92" width="36" height="14" rx="4" fill="#FFD64A" />
          <rect x="157" y="96" width="22" height="5" fill="#3B0A1E" />
          {/* Taxi body */}
          <path
            d="M116,134 L142,104 H222 L252,134 H284 C292,134 298,140 298,148 V176 H76 V152 C76,142 84,134 94,134 Z"
            fill="#FFD64A"
          />
          {/* Windows */}
          <path
            d="M148,110 H178 V134 H126 Z"
            fill="#FFFFFF"
            opacity="0.92"
          />
          <path
            d="M186,110 H218 L242,134 H186 Z"
            fill="#FFFFFF"
            opacity="0.92"
          />
          {/* Checkered stripe */}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
            <rect
              key={i}
              x={108 + i * 14}
              y={146}
              width="7"
              height="7"
              fill="#3B0A1E"
            />
          ))}
          {/* Wheels */}
          <circle cx="128" cy="178" r="22" fill="#3B0A1E" />
          <circle cx="128" cy="178" r="10" fill="#FFB0CE" />
          <circle cx="248" cy="178" r="22" fill="#3B0A1E" />
          <circle cx="248" cy="178" r="10" fill="#FFB0CE" />
        </svg>
      );

    case "hotel-check-in":
      return (
        <svg
          viewBox="0 0 360 220"
          preserveAspectRatio="xMidYMid slice"
          className={`block h-full w-full ${className}`}
          aria-hidden="true"
        >
          {/* Sky blue wall */}
          <rect width="360" height="220" fill="#A5DAF2" />
          {/* Pendant lamps */}
          <line x1="48" y1="0" x2="48" y2="112" stroke="#3B0A1E" strokeWidth="2.5" />
          <path d="M22,126 A26,20 0 0 1 74,126 Z" fill="#FFD64A" />
          <line x1="312" y1="0" x2="312" y2="112" stroke="#3B0A1E" strokeWidth="2.5" />
          <path d="M286,126 A26,20 0 0 1 338,126 Z" fill="#FFD64A" />
          {/* Key rack frame */}
          <rect x="76" y="22" width="208" height="92" rx="10" fill="#D4220E" />
          <rect x="86" y="32" width="188" height="72" rx="6" fill="#7C1427" />
          {/* Keys */}
          {[0, 1, 2, 3, 4, 5].map((col) => (
            <g key={`r1-${col}`}>
              <circle cx={104 + col * 30} cy="52" r="5" fill="#FFD64A" />
              <rect x={102.5 + col * 30} y="56" width="3" height="10" fill="#FFD64A" />
            </g>
          ))}
          {[0, 1, 2, 3, 5].map((col) => (
            <g key={`r2-${col}`}>
              <circle cx={104 + col * 30} cy="82" r="5" fill="#FFD64A" />
              <rect x={102.5 + col * 30} y="86" width="3" height="10" fill="#FFD64A" />
            </g>
          ))}
          {/* Counter */}
          <rect x="0" y="168" width="360" height="12" fill="#FFFFFF" />
          <rect x="0" y="180" width="360" height="40" fill="#7C1427" />
          {/* Service bell */}
          <path d="M132,166 A24,22 0 0 1 180,166 Z" fill="#FFD64A" />
          <rect x="153" y="139" width="6" height="6" rx="2" fill="#FFD64A" />
          <rect x="128" y="164" width="56" height="4" rx="2" fill="#3B0A1E" />
          {/* Small plant */}
          <path d="M222,148 H242 L238,168 H226 Z" fill="#D4220E" />
          <line x1="232" y1="148" x2="232" y2="124" stroke="#3B0A1E" strokeWidth="2.5" />
          <ellipse cx="222" cy="130" rx="8" ry="5" transform="rotate(-25 222 130)" fill="#FFFFFF" />
          <ellipse cx="242" cy="126" rx="8" ry="5" transform="rotate(25 242 126)" fill="#FFFFFF" />
        </svg>
      );

    case "shopping-at-a-market":
      return (
        <svg
          viewBox="0 0 360 220"
          preserveAspectRatio="xMidYMid slice"
          className={`block h-full w-full ${className}`}
          aria-hidden="true"
        >
          {/* Pink background */}
          <rect width="360" height="220" fill="#FFB0CE" />
          {/* Large white glow circle */}
          <circle cx="180" cy="116" r="76" fill="#FFFFFF" />
          {/* Stall poles */}
          <rect x="58" y="40" width="8" height="160" fill="#3B0A1E" />
          <rect x="294" y="40" width="8" height="160" fill="#3B0A1E" />
          {/* Market awning */}
          <rect x="44" y="18" width="272" height="24" fill="#3B0A1E" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <path
              key={i}
              d={`M${44 + i * 27.2},42 h27.2 v16 a13.6,13.6 0 0 1 -27.2,0 Z`}
              fill={i % 2 === 0 ? "#D4220E" : "#FFFFFF"}
            />
          ))}
          {/* Fruit piles */}
          {/* Left yellow fruits */}
          {[78, 96, 114, 132, 150].map((cx) => (
            <circle key={`y1-${cx}`} cx={cx} cy="154" r="11" fill="#FFD64A" />
          ))}
          {[87, 105, 123, 141].map((cx) => (
            <circle key={`y2-${cx}`} cx={cx} cy="140" r="11" fill="#FFD64A" />
          ))}
          {[96, 114, 132].map((cx) => (
            <circle key={`y3-${cx}`} cx={cx} cy="127" r="10" fill="#FFD64A" />
          ))}
          {/* Right red/maroon fruits */}
          {[210, 228, 246, 264, 282].map((cx) => (
            <circle key={`r1-${cx}`} cx={cx} cy="154" r="11" fill="#7C1427" />
          ))}
          {[219, 237, 255, 273].map((cx) => (
            <circle key={`r2-${cx}`} cx={cx} cy="140" r="11" fill="#D4220E" />
          ))}
          {[228, 246, 264].map((cx) => (
            <circle key={`r3-${cx}`} cx={cx} cy="127" r="10" fill="#7C1427" />
          ))}
          {/* Stall counter */}
          <rect x="48" y="156" width="264" height="44" fill="#3B0A1E" />
          <rect x="64" y="164" width="106" height="24" fill="#D4220E" />
          <rect x="190" y="164" width="106" height="24" fill="#A5DAF2" />
        </svg>
      );

    case "making-a-new-friend":
      return (
        <svg
          viewBox="0 0 360 220"
          preserveAspectRatio="xMidYMid slice"
          className={`block h-full w-full ${className}`}
          aria-hidden="true"
        >
          {/* Yellow sky */}
          <rect width="360" height="220" fill="#FFD64A" />
          {/* Pink glow */}
          <circle cx="180" cy="110" r="78" fill="#FFB0CE" opacity="0.85" />
          {/* Hills */}
          <path d="M0,175 Q110,130 220,175 T360,168 V220 H0 Z" fill="#D4220E" />
          <path d="M0,192 Q160,152 360,194 V220 H0 Z" fill="#7C1427" />
          {/* Wire */}
          <path
            d="M0,142 Q180,158 360,142"
            fill="none"
            stroke="#3B0A1E"
            strokeWidth="3"
          />
          {/* Left bird (white) */}
          <ellipse cx="122" cy="122" rx="22" ry="15" fill="#FFFFFF" />
          <circle cx="136" cy="112" r="12" fill="#FFFFFF" />
          <polygon points="147,110 158,114 147,118" fill="#D4220E" />
          <circle cx="140" cy="109" r="2.2" fill="#3B0A1E" />
          <polygon points="102,120 84,112 88,128" fill="#A5DAF2" />
          <line x1="120" y1="136" x2="120" y2="149" stroke="#3B0A1E" strokeWidth="2.5" />
          <line x1="128" y1="136" x2="128" y2="149" stroke="#3B0A1E" strokeWidth="2.5" />
          {/* Right bird (sky blue) */}
          <ellipse cx="238" cy="122" rx="22" ry="15" fill="#A5DAF2" />
          <circle cx="224" cy="112" r="12" fill="#A5DAF2" />
          <polygon points="213,110 202,114 213,118" fill="#D4220E" />
          <circle cx="220" cy="109" r="2.2" fill="#3B0A1E" />
          <polygon points="258,120 276,112 272,128" fill="#FFFFFF" />
          <line x1="232" y1="136" x2="232" y2="149" stroke="#3B0A1E" strokeWidth="2.5" />
          <line x1="240" y1="136" x2="240" y2="149" stroke="#3B0A1E" strokeWidth="2.5" />
          {/* Speech bubble */}
          <rect x="152" y="54" width="56" height="34" rx="12" fill="#3B0A1E" />
          <polygon points="172,88 180,98 188,88" fill="#3B0A1E" />
          <circle cx="168" cy="71" r="3.5" fill="#FFFFFF" />
          <circle cx="180" cy="71" r="3.5" fill="#FFFFFF" />
          <circle cx="192" cy="71" r="3.5" fill="#FFFFFF" />
        </svg>
      );

    case "asking-for-directions":
    default:
      return (
        <svg
          viewBox="0 0 360 220"
          preserveAspectRatio="xMidYMid slice"
          className={`block h-full w-full ${className}`}
          aria-hidden="true"
        >
          {/* Sky */}
          <rect width="360" height="220" fill="#A5DAF2" />
          {/* Sun */}
          <circle cx="76" cy="58" r="28" fill="#FFD64A" />
          {/* Hills */}
          <path d="M0,164 Q90,126 190,164 T360,152 V220 H0 Z" fill="#FFB0CE" />
          <path d="M0,186 Q140,154 270,186 T360,178 V220 H0 Z" fill="#7C1427" />
          {/* Path */}
          <polygon points="180,170 156,220 204,220" fill="#FFD64A" />
          {/* Signpost */}
          <rect x="174" y="42" width="12" height="148" rx="4" fill="#D4220E" />
          {/* Left yellow arrow */}
          <path
            d="M174,88 H94 L74,104 L94,120 H174 Z"
            fill="#FFD64A"
          />
          <path
            d="M148,104 H102 M112,96 L100,104 L112,112"
            fill="none"
            stroke="#3B0A1E"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Right white arrow */}
          <path
            d="M186,52 H266 L286,68 L266,84 H186 Z"
            fill="#FFFFFF"
          />
          <path
            d="M212,68 H258 M248,60 L260,68 L248,76"
            fill="none"
            stroke="#3B0A1E"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
