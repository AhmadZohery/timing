import React from 'react';
import { MobileAudioSanctuaryView } from './MobileAudioSanctuaryView';

interface FaithAudioSanctuaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRewardToast?: (msg: string) => void;
}

export const FaithAudioSanctuaryModal: React.FC<FaithAudioSanctuaryModalProps> = ({
  isOpen,
  onClose,
  onRewardToast,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مَسمَع — الصوتيات وإذاعات العالم"
      className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4 bg-zinc-950/80 overflow-hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[94dvh] min-w-0 rounded-[28px] shadow-[0_28px_80px_-12px_rgba(42,22,51,0.45)] relative my-auto overflow-hidden isolate transform-gpu"
        onClick={(e) => e.stopPropagation()}
        data-no-swipe="true"
      >
        <MobileAudioSanctuaryView
          onClose={onClose}
          onRewardToast={onRewardToast}
        />
      </div>
    </div>
  );
};
