import { useState, useMemo } from 'react';
import { UserCog, FileText, ShieldAlert, Target, Plus, Minus } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import Panel from '@/components/wizard/Panel';
import MarketingPromptPanel from '@/components/wizard/MarketingPromptPanel';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  type MarketingFields,
  defaultMarketingFields,
  assembleMarketingPrompt,
  MARKETING_ROLES,
  MARKETING_GOALS,
  MARKETING_FORMATS,
  MARKETING_LENGTHS,
  MARKETING_TONES,
  MARKETING_LANGUAGES,
  TONE_RESTRICTIONS,
  COMPLIANCE_FLAGS,
} from '@/lib/promptTemplates/marketing';

interface MarketingWizardProps {
  initialFields?: MarketingFields;
}

export default function MarketingWizard({ initialFields }: MarketingWizardProps) {
  const { t } = useLanguage();
  const [fields, setFields] = useState<MarketingFields>(initialFields || defaultMarketingFields);
  const [customGoal, setCustomGoal] = useState('');

  const update = <K extends keyof MarketingFields>(key: K, value: MarketingFields[K]) => {
    setFields(prev => ({ ...prev, [key]: value }));
  };

  const toggleArrayItem = (key: 'toneRestrictions' | 'complianceFlags' | 'tone', item: string) => {
    setFields(prev => {
      const arr = prev[key] as string[];
      return { ...prev, [key]: arr.includes(item) ? arr.filter(i => i !== item) : [...arr, item] };
    });
  };

  const prompt = useMemo(() => assembleMarketingPrompt(fields), [fields]);

  const handleGoalChange = (v: string) => {
    if (v === 'Other') {
      update('goal', customGoal || 'Other');
    } else {
      update('goal', v);
    }
  };

  // Segmented control component
  const Segmented = ({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) => (
    <div className="flex rounded-lg border bg-muted/30 p-0.5">
      {options.map(opt => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
            value === opt.value
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full">
      {/* Left column — wizard panels */}
      <div className="flex-1 lg:w-[60%] space-y-3 overflow-y-auto pr-0 lg:pr-2">
        {/* Panel 1: Delegation */}
        <Panel
          title={t('wizard.delegation')}
          description={t('wizard.delegation.desc')}
          icon={<UserCog className="w-4 h-4 text-primary" />}
        >
          <div className="space-y-2">
            <Label>{t('field.role')}</Label>
            <Select value={fields.role} onValueChange={v => update('role', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {MARKETING_ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{t('field.experience')}</Label>
            <Segmented
              options={[
                { value: 'Junior', label: 'Junior' },
                { value: 'Mid', label: 'Mid' },
                { value: 'Senior', label: 'Senior' },
              ]}
              value={fields.experience}
              onChange={v => update('experience', v)}
            />
          </div>

          <div className="space-y-2">
            <Label>{t('field.brandVoice')}</Label>
            <Select value={fields.brandVoice || '__none__'} onValueChange={v => update('brandVoice', v === '__none__' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">None</SelectItem>
                <SelectItem value="Mednurse Professional">Mednurse Professional</SelectItem>
                <SelectItem value="Mednurse Friendly">Mednurse Friendly</SelectItem>
                <SelectItem value="Mednurse Educational">Mednurse Educational</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </Panel>

        {/* Panel 2: Description */}
        <Panel
          title={t('wizard.description')}
          description={t('wizard.description.desc')}
          icon={<FileText className="w-4 h-4 text-primary" />}
        >
          <div className="space-y-2">
            <Label>{t('field.topic')} <span className="text-destructive">*</span></Label>
            <Textarea
              value={fields.topic}
              onChange={e => update('topic', e.target.value)}
              placeholder="What is this content about? (Khmer or English)"
              className="min-h-[80px] font-khmer"
            />
          </div>
          <div className="space-y-2">
            <Label>{t('field.audience')} <span className="text-destructive">*</span></Label>
            <Textarea
              value={fields.audience}
              onChange={e => update('audience', e.target.value)}
              placeholder="Who is this for? Be specific about role, country, language."
              className="min-h-[80px] font-khmer"
            />
          </div>
          <div className="space-y-2">
            <Label>{t('field.goal')}</Label>
            <Select
              value={MARKETING_GOALS.includes(fields.goal) ? fields.goal : 'Other'}
              onValueChange={handleGoalChange}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {MARKETING_GOALS.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
              </SelectContent>
            </Select>
            {!MARKETING_GOALS.slice(0, -1).includes(fields.goal) && fields.goal !== '' && (
              <Input
                value={fields.goal === 'Other' ? customGoal : fields.goal}
                onChange={e => {
                  setCustomGoal(e.target.value);
                  update('goal', e.target.value);
                }}
                placeholder="Specify your goal..."
                className="mt-1"
              />
            )}
          </div>
          <div className="space-y-2">
            <Label>Key message</Label>
            <Input
              value={fields.keyMessage}
              onChange={e => update('keyMessage', e.target.value)}
              placeholder="If they remember one thing, what is it?"
            />
          </div>
          <div className="space-y-2">
            <Label>{t('field.context')}</Label>
            <Textarea
              value={fields.background}
              onChange={e => update('background', e.target.value)}
              placeholder="Anything else the AI should know? Course details, dates, offers."
              className="min-h-[80px] font-khmer"
            />
          </div>
        </Panel>

        {/* Panel 3: Discernment */}
        <Panel
          title={t('wizard.discernment')}
          description={t('wizard.discernment.desc')}
          icon={<ShieldAlert className="w-4 h-4 text-primary" />}
        >
          <div className="space-y-2">
            <Label>{t('field.avoid')}</Label>
            <Textarea
              value={fields.avoid}
              onChange={e => update('avoid', e.target.value)}
              placeholder="Words, claims, tones, topics to skip."
              className="min-h-[80px]"
            />
          </div>
          <div className="space-y-2">
            <Label>Tone restrictions</Label>
            <div className="space-y-2">
              {TONE_RESTRICTIONS.map(tr => (
                <div key={tr} className="flex items-center gap-2">
                  <Checkbox
                    checked={fields.toneRestrictions.includes(tr)}
                    onCheckedChange={() => toggleArrayItem('toneRestrictions', tr)}
                  />
                  <span className="text-sm">{tr}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Compliance flags</Label>
            <div className="space-y-2">
              {COMPLIANCE_FLAGS.map(cf => (
                <div key={cf} className="flex items-center justify-between p-2 rounded-md bg-muted/30">
                  <span className="text-sm">{cf}</span>
                  <Checkbox
                    checked={fields.complianceFlags.includes(cf)}
                    onCheckedChange={() => toggleArrayItem('complianceFlags', cf)}
                  />
                </div>
              ))}
            </div>
          </div>
        </Panel>

        {/* Panel 4: Diligence */}
        <Panel
          title={t('wizard.diligence')}
          description={t('wizard.diligence.desc')}
          icon={<Target className="w-4 h-4 text-primary" />}
        >
          <div className="space-y-2">
            <Label>{t('field.outputFormat')}</Label>
            <Select value={fields.format} onValueChange={v => update('format', v)}>
              <SelectTrigger><SelectValue placeholder="Select format..." /></SelectTrigger>
              <SelectContent>
                {MARKETING_FORMATS.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{t('field.length')}</Label>
            <Segmented
              options={MARKETING_LENGTHS.map(l => ({ value: l.value, label: l.label }))}
              value={fields.length}
              onChange={v => update('length', v)}
            />
          </div>

          <div className="space-y-2">
            <Label>{t('field.tone')}</Label>
            <div className="flex flex-wrap gap-2">
              {MARKETING_TONES.map(to => (
                <Badge
                  key={to}
                  variant={fields.tone.includes(to) ? 'default' : 'outline'}
                  className="cursor-pointer select-none"
                  onClick={() => toggleArrayItem('tone', to)}
                >
                  {to}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t('field.targetLanguage')}</Label>
            <Segmented
              options={MARKETING_LANGUAGES.map(l => ({ value: l, label: l.length > 20 ? 'KH+EN terms' : l }))}
              value={fields.language}
              onChange={v => update('language', v)}
            />
          </div>

          <div className="space-y-2">
            <Label>{t('field.cta')}</Label>
            <Input
              value={fields.cta}
              onChange={e => update('cta', e.target.value)}
              placeholder="e.g. Register at mednurse.com/iv"
            />
          </div>

          <div className="space-y-2">
            <Label>Number of variations</Label>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => update('variations', Math.max(1, fields.variations - 1))}
                disabled={fields.variations <= 1}
              >
                <Minus className="w-3 h-3" />
              </Button>
              <span className="text-sm font-medium w-6 text-center">{fields.variations}</span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => update('variations', Math.min(5, fields.variations + 1))}
                disabled={fields.variations >= 5}
              >
                <Plus className="w-3 h-3" />
              </Button>
            </div>
          </div>
        </Panel>
      </div>

      {/* Right column — generated prompt */}
      <div className="lg:w-[40%] lg:sticky lg:top-0 lg:self-start">
        <MarketingPromptPanel prompt={prompt} fields={fields} />
      </div>
    </div>
  );
}
