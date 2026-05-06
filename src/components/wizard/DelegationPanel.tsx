import { useLanguage } from '@/contexts/LanguageContext';
import type { WizardFields } from '@/types/wizard';
import { ROLES } from '@/types/wizard';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { ChevronDown, Users } from 'lucide-react';
import { useState } from 'react';

interface Props {
  fields: WizardFields;
  updateField: <K extends keyof WizardFields>(key: K, value: WizardFields[K]) => void;
}

export default function DelegationPanel({ fields, updateField }: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(true);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border bg-card">
      <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50 transition-colors rounded-t-lg">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Users className="w-4 h-4 text-primary" />
          </div>
          <div className="text-left">
            <span className="font-semibold text-sm">{t('wizard.delegation')}</span>
            <p className="text-xs text-muted-foreground">{t('wizard.delegation.desc')}</p>
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="p-4 pt-0 space-y-4">
        <div className="space-y-2">
          <Label>{t('field.role')}</Label>
          <Select value={fields.role} onValueChange={v => updateField('role', v)}>
            <SelectTrigger><SelectValue placeholder={t('field.role')} /></SelectTrigger>
            <SelectContent>
              {ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t('field.experience')}</Label>
          <Select value={fields.experienceLevel} onValueChange={v => updateField('experienceLevel', v)}>
            <SelectTrigger><SelectValue placeholder={t('field.experience')} /></SelectTrigger>
            <SelectContent>
              {['junior', 'mid', 'senior', 'expert'].map(l => (
                <SelectItem key={l} value={l}>{t(`exp.${l}`)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t('field.brandVoice')}</Label>
          <Select value={fields.brandVoicePreset} onValueChange={v => updateField('brandVoicePreset', v)}>
            <SelectTrigger><SelectValue placeholder={t('field.brandVoice')} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="professional">Professional</SelectItem>
              <SelectItem value="friendly">Friendly</SelectItem>
              <SelectItem value="academic">Academic</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
