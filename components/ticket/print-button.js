"use client";

/** Opens the browser's print dialog; "Save as PDF" there gives a PDF ticket. */
export function PrintButton({ className, children }) {
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      {children}
    </button>
  );
}
