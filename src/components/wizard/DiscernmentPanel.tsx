import { useLanguage } from '@/contexts/LanguageContext';
import type { WizardFields } from '@/types/wizard';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ChevronDown, Shield } from 'lucide-react';
import { useState } from 'react';

interface Props {
  fields: WizardFields;
  updateField: <K extends keyof WizardFields>(key: K, value: WizardFields[K]) => void;
}

export default function DiscernmentPanel({ fields, updateField }: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(true);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border bg-card">
      <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50 transition-colors rounded-t-lg">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-destructive/10 flex items-center justify-center">
            <Shield className="w-4 h-4 text-destructive" />
          </div>
          <div className="text-left">
            <span className="font-semibold text-sm">{t('wizard.discernment')}</span>
            <p className="text-xs text-muted-foreground">{t('wizard.discernment.desc')}</p>
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="p-4 pt-0 space-y-4">
        <div className="space-y-2">
          <Label>{t('field.constraints')}</Label>
          <Textarea
            value={fields.constraints}
            onChange={e => updateField('constraints', e.target.value)}
            placeholder={t('field.constraints')}
            className="min-h-[80px]"
          />
        </div>
        <div className="space-y-2">
          <Label>{t('field.avoid')}</Label>
          <Textarea
            value={fields.avoid}
            onChange={e => updateField('avoid', e.target.value)}
            placeholder={t('field.avoid')}
            className="min-h-[80px]"
          />
        </div>
        <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
          <Label className="cursor-pointer">{t('field.medicalDisclaimer')}</Label>
          <Switch
            checked={fields.medicalDisclaimer}
            onCheckedChange={v => updateField('medicalDisclaimer', v)}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
