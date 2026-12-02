// Uygulama içi satır içi SVG simgeleri. Dış ağ isteği yoktur, ekran okuyuculardan gizlidir.
type SimgeOzellik = {
  className?: string;
};

export function MarkaSimgesi({ className = "h-7 w-7" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <rect x="2" y="2" width="28" height="28" rx="8" fill="#0F766E" />
      <path d="M9.5 11.5h13M9.5 16h9M9.5 20.5h6" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="22.5" cy="20.5" r="4" fill="#99F6E4" />
      <path d="M20.8 20.5l1.2 1.2 2.3-2.4" stroke="#0F766E" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HavuzSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4 5.5A1.5 1.5 0 0 1 5.5 4h9A1.5 1.5 0 0 1 16 5.5v9A1.5 1.5 0 0 1 14.5 16h-9A1.5 1.5 0 0 1 4 14.5v-9Z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M4.5 10h11M7.5 7h5M7.5 13h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SinavSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path
        d="M6 3.5h6.5L16 7v9.5a1.5 1.5 0 0 1-1.5 1.5h-8.5A1.5 1.5 0 0 1 4.5 16.5v-11.5A1.5 1.5 0 0 1 6 3.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 3.5V7h3.5M7.5 10.5h5M7.5 13.5h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ArsivSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <rect x="3" y="4" width="14" height="3.5" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4.5 7.5v7A1.5 1.5 0 0 0 6 16h8a1.5 1.5 0 0 0 1.5-1.5v-7M8.5 11h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function AyarSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <circle cx="10" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M10 3.2v1.6M10 15.2v1.6M4.9 4.9l1.1 1.1M14 14l1.1 1.1M3.2 10h1.6M15.2 10h1.6M4.9 15.1 6 14M14 6l1.1-1.1"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DosyaSimgesi({ tur, className = "h-9 w-9" }: { tur: "word" | "metin" | "yapistirma" | "hata"; className?: string }) {
  if (tur === "yapistirma") {
    return (
      <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className={className}>
        <rect x="6" y="6" width="24" height="26" rx="4" fill="#F0FDFA" stroke="#0D9488" strokeWidth="1.6" />
        <rect x="12" y="3.5" width="12" height="5" rx="2" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.5" />
        <path d="M12 14.5h12M12 19.5h12M12 24.5h8" stroke="#0F766E" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }
  if (tur === "hata") {
    return (
      <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className={className}>
        <path d="M8 5a3 3 0 0 1 3-3h10l7 7v22a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V5Z" fill="#FFF1F2" stroke="#E11D48" strokeWidth="1.6" />
        <path d="M21 2v6a1 1 0 0 0 1 1h6" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="18" cy="21" r="6.5" fill="#E11D48" />
        <path d="M18 17.8v3.8" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="18" cy="24.2" r="1" fill="#FFFFFF" />
      </svg>
    );
  }
  const wordMu = tur === "word";
  const kenar = wordMu ? "#2563EB" : "#64748B";
  const dolgu = wordMu ? "#EFF6FF" : "#F8FAFC";
  const kivrim = wordMu ? "#DBEAFE" : "#E2E8F0";
  const rozet = wordMu ? "#1D4ED8" : "#475569";
  return (
    <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className={className}>
      <path d="M9 5a3 3 0 0 1 3-3h9.5L29 9.5V31a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V5Z" fill={dolgu} stroke={kenar} strokeWidth="1.5" />
      <path d="M21.5 2v6.5a1 1 0 0 0 1 1H29" fill={kivrim} stroke={kenar} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M14.5 14h10M14.5 18.5h10M14.5 23h7" stroke={wordMu ? "#93C5FD" : "#CBD5E1"} strokeWidth="1.6" strokeLinecap="round" />
      <rect x="3" y="18" width="16" height="11" rx="2.5" fill={rozet} />
      <text
        x="11"
        y="26"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={wordMu ? "8.2" : "5.8"}
        fontWeight="700"
        fontFamily="Noto Sans, system-ui, sans-serif"
      >
        {wordMu ? "W" : "TXT"}
      </text>
    </svg>
  );
}

export function YukleSimgesi({ className = "h-5 w-5" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M10 13V4m0 0-3.5 3.5M10 4l3.5 3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 13.5v1.8A1.7 1.7 0 0 0 5.7 17h8.6a1.7 1.7 0 0 0 1.7-1.7v-1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function ArtiSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M10 4.5v11M4.5 10h11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function AraSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <circle cx="9" cy="9" r="5.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="m13 13 3.5 3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function KalemSimgesi({ className = "h-3.5 w-3.5" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path
        d="M13.6 3.9a1.8 1.8 0 0 1 2.5 2.5L7.4 15.1l-3.6.9.9-3.6 8.9-8.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CopSimgesi({ className = "h-3.5 w-3.5" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M4.5 5.5h11M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M6.2 5.5l.7 10a1.3 1.3 0 0 0 1.3 1.2h3.6a1.3 1.3 0 0 0 1.3-1.2l.7-10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function GrupSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <rect x="3" y="3.5" width="6.5" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
      <rect x="10.5" y="10.5" width="6.5" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9.5 6.5h2.5a1.5 1.5 0 0 1 1.5 1.5v2.5M10.5 13.5H8A1.5 1.5 0 0 1 6.5 12V9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function KapatSimgesi({ className = "h-3.5 w-3.5" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M5.5 5.5 14.5 14.5M14.5 5.5 5.5 14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function OnaySimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="m7 10.2 2 2 4-4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UyariSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M10 3.2 17 16H3L10 3.2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10 8v3.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="10" cy="13.8" r="0.8" fill="currentColor" />
    </svg>
  );
}

export function HataSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 6.5v4.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="10" cy="13.5" r="0.85" fill="currentColor" />
    </svg>
  );
}

export function IndirSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M10 3.5v8.8m0 0 3.3-3.3M10 12.3 6.7 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 13.5v1.8A1.7 1.7 0 0 0 5.7 17h8.6a1.7 1.7 0 0 0 1.7-1.7v-1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function YedekSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4.5 10a5.5 5.5 0 1 0 1.6-3.9L4.5 7.5m0-3.5v3.5H8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 7.2v3l2 1.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function KlasorSimgesi({ className = "h-4 w-4" }: SimgeOzellik) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path
        d="M3 5.5A1.5 1.5 0 0 1 4.5 4h3.3l1.7 2h6A1.5 1.5 0 0 1 17 7.5v7A1.5 1.5 0 0 1 15.5 16h-11A1.5 1.5 0 0 1 3 14.5v-9Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
