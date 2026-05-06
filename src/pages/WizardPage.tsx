import { useState, useMemo } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import type { Mode, WizardFields } from '@/types/wizard';
import { defaultWizardFields } from '@/types/wizard';
import { buildPrompt } from '@/lib/promptBuilder';
import DelegationPanel from '@/components/wizard/DelegationPanel';
import DescriptionPanel from '@/components/wizard/DescriptionPanel';
import DiscernmentPanel from '@/components/wizard/DiscernmentPanel';
import DiligencePanel from '@/components/wizard/DiligencePanel';
import GeneratedPromptPanel from '@/components/wizard/GeneratedPromptPanel';

interface WizardPageProps {
  mode: Mode;
}

export default function WizardPage({ mode }: WizardPageProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [fields, setFields] = useState<WizardFields>(defaultWizardFields);

  const updateField = <K extends keyof WizardFields>(key: K, value: WizardFields[K]) => {
    setFields(prev => ({ ...prev, [key]: value }));
  };

  const prompt = useMemo(() => buildPrompt(mode, fields), [mode, fields]);

  const loadFromPrompt = (savedFields: WizardFields) => {
    setFields(savedFields);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3 pb-80">
        <h2 className="text-lg font-semibold text-foreground">
          {t(`mode.${mode}`)} — {t('app.subtitle')}
        </h2>

        <DelegationPanel fields={fields} updateField={updateField} />
        <DescriptionPanel fields={fields} updateField={updateField} />
        <DiscernmentPanel fields={fields} updateField={updateField} />
        <DiligencePanel fields={fields} updateField={updateField} />
      </div>

      <GeneratedPromptPanel prompt={prompt} mode={mode} fields={fields} />
    </div>
  );
}
