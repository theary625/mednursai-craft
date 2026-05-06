import { useLanguage } from '@/contexts/LanguageContext';
import type { WizardFields } from '@/types/wizard';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ChevronDown, FileText } from 'lucide-react';
import { useState } from 'react';

interface Props {
  fields: WizardFields;
  updateField: <K extends keyof WizardFields>(key: K, value: WizardFields[K]) => void;
}

export default function DescriptionPanel({ fields, updateField }: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(true);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border bg-card">
      <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50 transition-colors rounded-t-lg">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-secondary/10 flex items-center justify-center">
            <FileText className="w-4 h-4 text-secondary" />
          </div>
          <div className="text-left">
            <span className="font-semibold text-sm">{t('wizard.description')}</span>
            <p className="text-xs text-muted-foreground">{t('wizard.description.desc')}</p>
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="p-4 pt-0 space-y-4">
        {(['topic', 'audience', 'goal', 'context'] as const).map(field => (
          <div key={field} className="space-y-2">
            <Label className="font-khmer">{t(`field.${field}`)}</Label>
            <Textarea
              value={fields[field]}
              onChange={e => updateField(field, e.target.value)}
              placeholder={t(`field.${field}`)}
              className="min-h-[80px] font-khmer"
            />
          </div>
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}
