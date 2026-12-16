import Link from "next/link";

export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.5" y="4" width="12.5" height="4.5" rx="2.25" fill="#7fe9cf" />
      <rect x="8" y="9.75" width="12.5" height="4.5" rx="2.25" fill="#00c896" />
      <rect x="3.5" y="15.5" width="12.5" height="4.5" rx="2.25" fill="#0b7d69" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Substrate home">
      <BrandMark size={22} />
      <span className="brand-name">Substrate</span>
    </Link>
  );
}
