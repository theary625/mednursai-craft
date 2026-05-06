import { useLanguage } from '@/contexts/LanguageContext';
import { useLocation } from 'react-router-dom';
import LongFormWritingWizard from '@/components/wizard/LongFormWritingWizard';
import type { LongFormWritingFields } from '@/lib/promptTemplates/longFormWriting';

export default function LongFormWritingPage() {
  const { t } = useLanguage();
  const location = useLocation();
  const state = location.state as { loadFields?: LongFormWritingFields; sourceId?: string } | null;

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4">
        {t('mode.longform')} — {t('app.subtitle')}
      </h2>
      <LongFormWritingWizard initialFields={state?.loadFields} />
    </div>
  );
}
