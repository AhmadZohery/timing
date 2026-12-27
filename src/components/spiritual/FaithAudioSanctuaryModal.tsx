import React from 'react';
import { MobileAudioSanctuaryView } from './MobileAudioSanctuaryView';
import { PageScreen } from '../../ui/PageScreen';
import { useTranslation } from '../../i18n/LanguageContext';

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
  const { language } = useTranslation();
  const isAr = language === 'ar';

  return (
    <PageScreen
      isOpen={isOpen}
      onClose={onClose}
      pageId="masma"
      title={isAr ? 'مَسمَع' : 'Masma‘'}
      subtitle={isAr ? 'الصوتيات وإذاعات العالم' : 'Audio & World Radio'}
      desktopMaxWidthClassName="max-w-2xl"
      contentClassName="p-0"
    >
      <MobileAudioSanctuaryView
        onClose={onClose}
        onRewardToast={onRewardToast}
        embeddedInPage
      />
    </PageScreen>
  );
};
