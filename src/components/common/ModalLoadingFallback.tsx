import React from 'react';

interface ModalLoadingFallbackProps {
  isAr?: boolean;
}

/**
 * Lightweight DESIGN.md-compliant loading pill displayed while a lazy modal chunk loads.
 */
export const ModalLoadingFallback: React.FC<ModalLoadingFallbackProps> = ({ isAr = true }) => (
  <div
    role="status"
    aria-live="polite"
    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 backdrop-blur-xs animate-fade-in"
  >
    <div className="px-5 py-3.5 rounded-2xl plum-cockpit text-white flex items-center gap-3 text-xs font-bold">
      <span className="w-4 h-4 rounded-full border-2 border-solar-gold border-t-transparent motion-safe:animate-spin" aria-hidden="true" />
      <span>{isAr ? 'جاري فتح النافذة...' : 'Opening window...'}</span>
    </div>
  </div>
);
