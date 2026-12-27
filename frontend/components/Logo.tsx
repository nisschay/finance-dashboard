export default function Logo() {
  return (
    <svg viewBox="0 0 26 26" className="h-[26px] w-[26px] shrink-0" aria-hidden="true">
      <rect width="26" height="26" rx="6" fill="var(--brand)" />
      <path
        d="M6 17l4-4 3.5 3.5L20 9m-3.5 0H20v3.5"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
