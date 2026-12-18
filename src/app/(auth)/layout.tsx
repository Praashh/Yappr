import { type Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

const TOP_TEETH = [
  { w: 131, h: 188, t: "translate(789 261) rotate(1.2)" },
  { w: 131, h: 188, t: "translate(651 261) rotate(-1.4)" },
  { w: 111, h: 182, t: "translate(917 272) rotate(8.6)" },
  { w: 111, h: 182, t: "translate(523 272) rotate(-8.6)" },
  { w: 105, h: 175, t: "translate(1032 296) rotate(14.7)" },
  { w: 105, h: 175, t: "translate(408 296) rotate(-14.7)" },
  { w: 115, h: 169, t: "translate(1149 332) rotate(19.0)" },
  { w: 115, h: 169, t: "translate(291 332) rotate(-19.0)" },
  { w: 115, h: 162, t: "translate(1271 382) rotate(23.8)" },
  { w: 115, h: 162, t: "translate(169 382) rotate(-23.8)" },
  { w: 111, h: 156, t: "translate(1391 441) rotate(29.2)" },
  { w: 111, h: 156, t: "translate(49 441) rotate(-29.2)" },
];

const BOTTOM_TEETH = [
  { w: 85, h: 148, y: -88, t: "translate(766 399) rotate(-2.6)" },
  { w: 85, h: 148, y: -88, t: "translate(674 399) rotate(2.6)" },
  { w: 85, h: 144, y: -84, t: "translate(858 391) rotate(-7.8)" },
  { w: 85, h: 144, y: -84, t: "translate(582 391) rotate(7.8)" },
  { w: 91, h: 139, y: -79, t: "translate(953 373) rotate(-13.2)" },
  { w: 91, h: 139, y: -79, t: "translate(487 373) rotate(13.2)" },
  { w: 97, h: 135, y: -75, t: "translate(1054 344) rotate(-18.8)" },
  { w: 97, h: 135, y: -75, t: "translate(386 344) rotate(18.8)" },
  { w: 101, h: 130, y: -70, t: "translate(1160 304) rotate(-21.9)" },
  { w: 101, h: 130, y: -70, t: "translate(280 304) rotate(21.9)" },
  { w: 105, h: 126, y: -66, t: "translate(1270 255) rotate(-25.0)" },
  { w: 105, h: 126, y: -66, t: "translate(170 255) rotate(25.0)" },
  { w: 105, h: 122, y: -62, t: "translate(1382 200) rotate(-27.4)" },
  { w: 105, h: 122, y: -62, t: "translate(58 200) rotate(27.4)" },
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="yappr-focus-light flex min-h-screen flex-wrap bg-[#FFEDF3] text-[18px] text-[#3B0A1E]">
      <main
        className="flex min-w-0 flex-[1_1_440px] flex-col gap-[14px] px-6 pt-[14px] pb-8 md:gap-10 md:px-[clamp(24px,6vw,88px)] md:pt-8 md:pb-14"
      >
        <Link
          href="/"
          className="font-display self-start text-[28px] leading-[44px] font-black text-[#3B0A1E] no-underline hover:text-[#D4220E]"
          style={{ fontStretch: "120%" }}
        >
          Yappr
        </Link>
        <div className="my-0 flex w-full max-w-[440px] flex-col gap-[22px] md:my-auto md:gap-8">
          {children}
        </div>
      </main>

      <div className="order-first relative h-[150px] w-full flex-none overflow-hidden bg-[#FFB0CE] md:order-none md:h-auto md:min-h-[320px] md:w-auto md:min-w-0 md:flex-[1_1_440px]">
        <svg
          viewBox="200 0 1040 980"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="absolute inset-0 block h-full w-full"
        >
          <g>
            <path
              d="M0,460C240,320 480,240 720,252C960,240 1200,320 1440,460V522H0Z"
              fill="#3B0A1E"
            />
            <g>
              <path
                d="M560,200H880C850,300 770,330 752,400A34,44 0 1 1 688,400C670,330 590,300 560,200Z"
                fill="#7A1736"
              />
            </g>
            <g fill="#fff">
              {TOP_TEETH.map((tooth, idx) => (
                <rect
                  key={idx}
                  x={-Math.round(tooth.w / 2)}
                  y={-60}
                  width={tooth.w}
                  height={tooth.h}
                  rx="26"
                  transform={tooth.t}
                />
              ))}
            </g>
            <path
              d="M0,330C200,250 420,60 600,40C660,34 690,70 720,78C750,70 780,34 840,40C1020,60 1240,250 1440,330V470C1200,330 960,250 720,262C480,250 240,330 0,470Z"
              fill="#D4220E"
            />
            <path
              d="M300,232C400,160 500,112 596,100"
              fill="none"
              stroke="#F4664F"
              strokeWidth="16"
              strokeLinecap="round"
            />
          </g>
          <rect x="0" y="516" width="1440" height="4" fill="#3B0A1E" />
          <g transform="translate(0 340)">
            <path
              d="M0,170H1440V180C1140,340 940,410 720,410C500,410 300,340 0,180Z"
              fill="#3B0A1E"
            />
            <g>
              <path
                d="M290,500C290,220 420,50 600,40C660,37 700,58 720,70C740,58 780,37 840,40C1020,50 1150,220 1150,500Z"
                fill="#FF7DAE"
              />
              <path
                d="M720,250V330"
                stroke="#E95C92"
                strokeWidth="12"
                strokeLinecap="round"
              />
            </g>
            <g fill="#fff">
              {BOTTOM_TEETH.map((tooth, idx) => (
                <rect
                  key={idx}
                  x={-Math.round(tooth.w / 2)}
                  y={tooth.y}
                  width={tooth.w}
                  height={tooth.h}
                  rx="26"
                  transform={tooth.t}
                />
              ))}
            </g>
            <path
              d="M0,170C300,330 500,400 720,400C940,400 1140,330 1440,170V360C1140,560 940,610 720,610C500,610 300,560 0,360Z"
              fill="#D4220E"
            />
            <path
              d="M430,492C520,530 620,546 720,546"
              fill="none"
              stroke="#F4664F"
              strokeWidth="16"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
