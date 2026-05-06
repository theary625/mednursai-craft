import MarketingWizard from '@/components/wizard/MarketingWizard';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLocation } from 'react-router-dom';
import type { MarketingFields } from '@/lib/promptTemplates/marketing';

export default function MarketingPage() {
  const { t } = useLanguage();
  const location = useLocation();
  const state = location.state as { loadFields?: MarketingFields; sourceId?: string } | null;

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4">
        {t('mode.marketing')} — {t('app.subtitle')}
      </h2>
      <MarketingWizard initialFields={state?.loadFields} />
    </div>
  );
}
