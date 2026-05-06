import MarketingWizard from '@/components/wizard/MarketingWizard';
import { useLanguage } from '@/contexts/LanguageContext';

export default function MarketingPage() {
  const { t } = useLanguage();

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4">
        {t('mode.marketing')} — {t('app.subtitle')}
      </h2>
      <MarketingWizard />
    </div>
  );
}
