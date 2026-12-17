"use client";

import Link from "next/link";

export type MobileNavTab = "home" | "coach" | "translate" | "history" | "none";

const TABS: {
  id: Exclude<MobileNavTab, "none">;
  label: string;
  href: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "home",
    label: "Home",
    href: "/dashboard",
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 11l8-6.5L20 11v8.5h-5.5V14h-5v5.5H4z" />
      </svg>
    ),
  },
  {
    id: "coach",
    label: "Coach",
    href: "/coach",
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2.5 12C6 8.5 8.5 6.5 10.2 6.5C11.2 6.5 11.6 7.2 12 7.2C12.4 7.2 12.8 6.5 13.8 6.5C15.5 6.5 18 8.5 21.5 12C18 16 15 18 12 18C9 18 6 16 2.5 12ZM6.5 12.2C10 10.8 14 10.8 17.5 12.2" />
      </svg>
    ),
  },
  {
    id: "translate",
    label: "Translate",
    href: "/translate",
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3.5 5h10v7.5H8.5L5.5 15v-2.5h-2zM16.5 9.5h4v7.5h-2v2.5l-3-2.5h-5V15" />
      </svg>
    ),
  },
  {
    id: "history",
    label: "History",
    href: "/history",
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="8" />
        <path d="M12 7.5V12l3 2" />
      </svg>
    ),
  },
];

export function MobileNav({ active }: { active: MobileNavTab }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 flex rounded-t-[26px] bg-white px-[10px] pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] font-sans shadow-[0_-4px_24px_rgba(59,10,30,0.06)] md:hidden"
    >
      {TABS.map((tab) => {
        const isCurrent = active === tab.id;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={isCurrent ? "page" : undefined}
            className={`flex min-h-[54px] min-w-0 flex-1 flex-col items-center gap-0.5 text-[14px] leading-[20px] text-[#3B0A1E] no-underline ${
              isCurrent ? "font-bold" : "font-semibold"
            }`}
          >
            <span
              className="grid h-8 w-[60px] place-items-center rounded-[16px]"
              style={{
                background: isCurrent ? "#FFD64A" : "transparent",
              }}
            >
              {tab.icon}
            </span>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
