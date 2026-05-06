import { useLanguage } from '@/contexts/LanguageContext';
import { useLocation } from 'react-router-dom';
import TextToImageWizard from '@/components/wizard/TextToImageWizard';
import type { TextToImageFields } from '@/lib/promptTemplates/textToImage';

export default function TextToImagePage() {
  const { t } = useLanguage();
  const location = useLocation();
  const state = location.state as { loadFields?: TextToImageFields; sourceId?: string } | null;

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4">
        {t('mode.text-to-image')} — {t('app.subtitle')}
      </h2>
      <TextToImageWizard initialFields={state?.loadFields} />
    </div>
  );
}
