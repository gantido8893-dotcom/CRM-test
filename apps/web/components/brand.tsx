export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-label="Folio logo">
      <rect width="32" height="32" rx="9" fill="#171717" />
      <path d="M10.5 9h11v2.6h-8V15h6.2v2.6h-6.2V23h-3V9Z" fill="white" />
      <circle cx="22.25" cy="20.75" r="2.75" fill="white" fillOpacity="0.45" />
    </svg>
  );
}

export function BrandWordmark({ className = "" }: { className?: string }) {
  return <span className={`font-semibold tracking-tight text-[#171717] ${className}`.trim()}>Folio</span>;
}
