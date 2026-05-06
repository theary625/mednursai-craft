import { useLanguage } from '@/contexts/LanguageContext';
import type { WizardFields } from '@/types/wizard';
import { OUTPUT_FORMATS, TONES, LENGTHS, TARGET_LANGUAGES } from '@/types/wizard';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChevronDown, Settings } from 'lucide-react';
import { useState } from 'react';

interface Props {
  fields: WizardFields;
  updateField: <K extends keyof WizardFields>(key: K, value: WizardFields[K]) => void;
}

export default function DiligencePanel({ fields, updateField }: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(true);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border bg-card">
      <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50 transition-colors rounded-t-lg">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center">
            <Settings className="w-4 h-4 text-accent" />
          </div>
          <div className="text-left">
            <span className="font-semibold text-sm">{t('wizard.diligence')}</span>
            <p className="text-xs text-muted-foreground">{t('wizard.diligence.desc')}</p>
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="p-4 pt-0 space-y-4">
        <div className="space-y-2">
          <Label>{t('field.outputFormat')}</Label>
          <Select value={fields.outputFormat} onValueChange={v => updateField('outputFormat', v)}>
            <SelectTrigger><SelectValue placeholder={t('field.outputFormat')} /></SelectTrigger>
            <SelectContent>
              {OUTPUT_FORMATS.map(f => <SelectItem key={f} value={f}>{f.replace('-', ' ')}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t('field.length')}</Label>
          <Select value={fields.length} onValueChange={v => updateField('length', v)}>
            <SelectTrigger><SelectValue placeholder={t('field.length')} /></SelectTrigger>
            <SelectContent>
              {LENGTHS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t('field.tone')}</Label>
          <Select value={fields.tone} onValueChange={v => updateField('tone', v)}>
            <SelectTrigger><SelectValue placeholder={t('field.tone')} /></SelectTrigger>
            <SelectContent>
              {TONES.map(to => <SelectItem key={to} value={to}>{to}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t('field.targetLanguage')}</Label>
          <Select value={fields.targetLanguage} onValueChange={v => updateField('targetLanguage', v)}>
            <SelectTrigger><SelectValue placeholder={t('field.targetLanguage')} /></SelectTrigger>
            <SelectContent>
              {TARGET_LANGUAGES.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t('field.cta')}</Label>
          <Input
            value={fields.cta}
            onChange={e => updateField('cta', e.target.value)}
            placeholder={t('field.cta')}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
