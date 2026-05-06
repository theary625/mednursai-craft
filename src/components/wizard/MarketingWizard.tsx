import { useState, useMemo, useEffect, useCallback } from 'react';
import { UserCog, FileText, ShieldAlert, Target, Plus, Minus, Loader2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import Panel from '@/components/wizard/Panel';
import MarketingPromptPanel from '@/components/wizard/MarketingPromptPanel';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useTranslatePolish } from '@/hooks/useTranslatePolish';
import { useQuery } from '@tanstack/react-query';
import {
  type MarketingFields,
  type BrandPreset,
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
  onFieldsChange?: (fields: MarketingFields) => void;
  hidePromptPanel?: boolean;
}

// Fields that should be translated on blur
const TRANSLATABLE_FIELDS: (keyof MarketingFields)[] = [
  'topic', 'audience', 'keyMessage', 'background', 'avoid',
];

// Polished values map: fieldKey -> polished English string
type PolishedMap = Partial<Record<string, string>>;

export default function MarketingWizard({ initialFields, onFieldsChange, hidePromptPanel }: MarketingWizardProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [fields, setFieldsInternal] = useState<MarketingFields>(initialFields || defaultMarketingFields);
  
  // Sync with parent when fields change
  const setFields = useCallback((updater: MarketingFields | ((prev: MarketingFields) => MarketingFields)) => {
    setFieldsInternal(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      onFieldsChange?.(next);
      return next;
    });
  }, [onFieldsChange]);

  // Sync from parent when initialFields changes (e.g. chat extraction)
  useEffect(() => {
    if (initialFields) {
      setFieldsInternal(initialFields);
    }
  }, [initialFields]);
  const [customGoal, setCustomGoal] = useState('');
  const [polished, setPolished] = useState<PolishedMap>({});
  const [glossary, setGlossary] = useState<any[]>([]);

  // Load team profile for team_id
  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('current_team_id').eq('user_id', user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  const teamId = profile?.current_team_id;

  // Load brand presets from DB
  const { data: brandPresets = [] } = useQuery({
    queryKey: ['brand_presets', teamId],
    queryFn: async () => {
      const { data } = await supabase
        .from('brand_presets')
        .select('*')
        .eq('team_id', teamId!)
        .order('is_default', { ascending: false })
        .order('name');
      return data || [];
    },
    enabled: !!teamId,
  });

  // Find matching preset for the selected brand voice
  const selectedPreset = useMemo((): BrandPreset | undefined => {
    if (!fields.brandVoice || fields.brandVoice === 'None') return undefined;
    return brandPresets.find(p => p.name === fields.brandVoice) as BrandPreset | undefined;
  }, [fields.brandVoice, brandPresets]);

  // Load team glossary
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: prof } = await supabase
        .from('profiles')
        .select('current_team_id')
        .eq('user_id', user.id)
        .single();
      if (!prof?.current_team_id) return;
      const { data } = await supabase
        .from('glossary')
        .select('khmer_term, english_translation, never_translate')
        .eq('team_id', prof.current_team_id);
      if (data) setGlossary(data);
    })();
  }, [user]);

  const { translate, pending, unavailable } = useTranslatePolish(glossary);

  const update = <K extends keyof MarketingFields>(key: K, value: MarketingFields[K]) => {
    setFields(prev => ({ ...prev, [key]: value }));
  };

  const toggleArrayItem = (key: 'toneRestrictions' | 'complianceFlags' | 'tone', item: string) => {
    setFields(prev => {
      const arr = prev[key] as string[];
      return { ...prev, [key]: arr.includes(item) ? arr.filter(i => i !== item) : [...arr, item] };
    });
  };

  const handleBlurTranslate = useCallback(async (fieldKey: keyof MarketingFields) => {
    const raw = fields[fieldKey];
    if (typeof raw !== 'string' || !raw.trim()) return;
    const result = await translate(raw);
    if (result) {
      setPolished(prev => ({ ...prev, [fieldKey]: result.polished_english }));
    }
  }, [fields, translate]);

  // Build polished fields for English prompt assembly
  const polishedFields = useMemo((): MarketingFields => {
    const pf = { ...fields };
    for (const key of TRANSLATABLE_FIELDS) {
      if (polished[key]) {
        (pf as any)[key] = polished[key];
      }
    }
    return pf;
  }, [fields, polished]);

  const englishPrompt = useMemo(() => assembleMarketingPrompt(polishedFields, selectedPreset), [polishedFields, selectedPreset]);
  const khmerPrompt = useMemo(() => assembleMarketingPrompt(fields, selectedPreset), [fields, selectedPreset]);

  const handleGoalChange = (v: string) => {
    if (v === 'Other') {
      update('goal', customGoal || 'Other');
    } else {
      update('goal', v);
    }
  };

  const isFieldPending = (key: string) => {
    const raw = (fields as any)[key];
    return typeof raw === 'string' && pending.has(raw);
  };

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

  const FieldSpinner = ({ fieldKey }: { fieldKey: string }) => (
    isFieldPending(fieldKey) ? <Loader2 className="w-3 h-3 animate-spin text-primary inline ml-1" /> : null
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
                {brandPresets.map(p => (
                  <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
                ))}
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
            <Label>{t('field.topic')} <span className="text-destructive">*</span> <FieldSpinner fieldKey="topic" /></Label>
            <Textarea
              value={fields.topic}
              onChange={e => update('topic', e.target.value)}
              onBlur={() => handleBlurTranslate('topic')}
              placeholder="What is this content about? (Khmer or English)"
              className="min-h-[80px] font-khmer"
            />
            {polished.topic && polished.topic !== fields.topic && (
              <p className="text-xs text-muted-foreground italic">→ {polished.topic}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label>{t('field.audience')} <span className="text-destructive">*</span> <FieldSpinner fieldKey="audience" /></Label>
            <Textarea
              value={fields.audience}
              onChange={e => update('audience', e.target.value)}
              onBlur={() => handleBlurTranslate('audience')}
              placeholder="Who is this for? Be specific about role, country, language."
              className="min-h-[80px] font-khmer"
            />
            {polished.audience && polished.audience !== fields.audience && (
              <p className="text-xs text-muted-foreground italic">→ {polished.audience}</p>
            )}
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
            <Label>Key message <FieldSpinner fieldKey="keyMessage" /></Label>
            <Input
              value={fields.keyMessage}
              onChange={e => update('keyMessage', e.target.value)}
              onBlur={() => handleBlurTranslate('keyMessage')}
              placeholder="If they remember one thing, what is it?"
            />
          </div>
          <div className="space-y-2">
            <Label>{t('field.context')} <FieldSpinner fieldKey="background" /></Label>
            <Textarea
              value={fields.background}
              onChange={e => update('background', e.target.value)}
              onBlur={() => handleBlurTranslate('background')}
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
            <Label>{t('field.avoid')} <FieldSpinner fieldKey="avoid" /></Label>
            <Textarea
              value={fields.avoid}
              onChange={e => update('avoid', e.target.value)}
              onBlur={() => handleBlurTranslate('avoid')}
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

      {/* Right column — generated prompt (hidden when parent provides its own) */}
      {!hidePromptPanel && (
        <div className="lg:w-[40%] lg:sticky lg:top-0 lg:self-start lg:max-h-screen lg:overflow-y-auto">
          <MarketingPromptPanel
            englishPrompt={englishPrompt}
            khmerPrompt={khmerPrompt}
            fields={fields}
            translationUnavailable={unavailable}
            hasPolishedContent={Object.keys(polished).length > 0}
          />
        </div>
      )}
    </div>
  );
}
