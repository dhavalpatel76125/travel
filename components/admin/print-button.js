"use client";

export function PrintButton({ children = "Print manifest", className = "btn btn-secondary" }) {
  return (
    <button type="button" className={`no-print ${className}`} onClick={() => window.print()}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M5 6.5V2.5h8v4M5 13H3.5a1 1 0 01-1-1V7.5a1 1 0 011-1h11a1 1 0 011 1V12a1 1 0 01-1 1H13M5 10.5h8v5H5z" strokeLinejoin="round" />
      </svg>
      {children}
    </button>
  );
}
