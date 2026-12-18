"use client";

export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#2F35B5" />
      {/* Isometric storage box */}
      <path
        d="M18 8.5L26.5 13.3V22.9L18 27.7L9.5 22.9V13.3L18 8.5Z"
        stroke="#F5F2EB"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 13.3L18 18.1L26.5 13.3"
        stroke="#F5F2EB"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M18 18.1V27.7" stroke="#F5F2EB" strokeWidth="2" />
      {/* Sky-blue pinpoint accent dot */}
      <circle cx="24.5" cy="11.5" r="3" fill="#38BDF8" stroke="#2F35B5" strokeWidth="1.5" />
    </svg>
  );
}
