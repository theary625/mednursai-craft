import { useState, useMemo, useEffect, useCallback } from 'react';
import { UserCog, FileText, ShieldAlert, Target, Loader2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import Panel from '@/components/wizard/Panel';
import LongFormWritingPromptPanel from '@/components/wizard/LongFormWritingPromptPanel';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useTranslatePolish } from '@/hooks/useTranslatePolish';
import { useQuery } from '@tanstack/react-query';
import {
  type LongFormWritingFields,
  type BrandPreset,
  defaultLongFormWritingFields,
  assembleLongFormWritingPrompt,
  LONG_FORM_ROLES,
  CLINICAL_AUTHORITIES,
  LONG_FORM_FORMATS,
  LONG_FORM_WORD_COUNTS,
  LONG_FORM_STRUCTURES,
  LONG_FORM_TONES,
  LONG_FORM_LANGUAGES,
  LONG_FORM_TONE_RESTRICTIONS,
  LONG_FORM_COMPLIANCE_FLAGS,
  LONG_FORM_READING_LEVELS,
} from '@/lib/promptTemplates/longFormWriting';

interface Props {
  initialFields?: LongFormWritingFields;
  onFieldsChange?: (fields: LongFormWritingFields) => void;
  hidePromptPanel?: boolean;
}

const TRANSLATABLE_FIELDS: (keyof LongFormWritingFields)[] = [
  'topic', 'audience', 'readerGoal', 'keyQuestions', 'sourcesContext', 'avoid',
];

type PolishedMap = Partial<Record<string, string>>;

export default function LongFormWritingWizard({ initialFields, onFieldsChange, hidePromptPanel }: Props) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [fields, setFieldsInternal] = useState<LongFormWritingFields>(initialFields || defaultLongFormWritingFields);
  
  const setFields = useCallback((updater: LongFormWritingFields | ((prev: LongFormWritingFields) => LongFormWritingFields)) => {
    setFieldsInternal(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      onFieldsChange?.(next);
      return next;
    });
  }, [onFieldsChange]);

  useEffect(() => {
    if (initialFields) setFieldsInternal(initialFields);
  }, [initialFields]);

  const [polished, setPolished] = useState<PolishedMap>({});
  const [glossary, setGlossary] = useState<any[]>([]);

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('current_team_id').eq('user_id', user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  const teamId = profile?.current_team_id;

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

  const selectedPreset = useMemo((): BrandPreset | undefined => {
    if (!fields.brandVoice || fields.brandVoice === 'None') return undefined;
    return brandPresets.find(p => p.name === fields.brandVoice) as BrandPreset | undefined;
  }, [fields.brandVoice, brandPresets]);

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

  const update = <K extends keyof LongFormWritingFields>(key: K, value: LongFormWritingFields[K]) => {
    setFields(prev => ({ ...prev, [key]: value }));
  };

  const toggleArrayItem = (key: 'toneRestrictions' | 'complianceFlags' | 'tone' | 'structure', item: string) => {
    setFields(prev => {
      const arr = prev[key] as string[];
      return { ...prev, [key]: arr.includes(item) ? arr.filter(i => i !== item) : [...arr, item] };
    });
  };

  const handleBlurTranslate = useCallback(async (fieldKey: keyof LongFormWritingFields) => {
    const raw = fields[fieldKey];
    if (typeof raw !== 'string' || !raw.trim()) return;
    const result = await translate(raw);
    if (result) {
      setPolished(prev => ({ ...prev, [fieldKey]: result.polished_english }));
    }
  }, [fields, translate]);

  const polishedFields = useMemo((): LongFormWritingFields => {
    const pf = { ...fields };
    for (const key of TRANSLATABLE_FIELDS) {
      if (polished[key]) {
        (pf as any)[key] = polished[key];
      }
    }
    return pf;
  }, [fields, polished]);

  const englishPrompt = useMemo(() => assembleLongFormWritingPrompt(polishedFields, selectedPreset), [polishedFields, selectedPreset]);
  const khmerPrompt = useMemo(() => assembleLongFormWritingPrompt(fields, selectedPreset), [fields, selectedPreset]);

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
                {LONG_FORM_ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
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
                { value: 'Expert', label: 'Expert' },
              ]}
              value={fields.experience}
              onChange={v => update('experience', v)}
            />
          </div>

          <div className="space-y-2">
            <Label>Clinical authority level</Label>
            <Select value={fields.clinicalAuthority} onValueChange={v => update('clinicalAuthority', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CLINICAL_AUTHORITIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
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
            <Label>Reader goal <FieldSpinner fieldKey="readerGoal" /></Label>
            <Textarea
              value={fields.readerGoal}
              onChange={e => update('readerGoal', e.target.value)}
              onBlur={() => handleBlurTranslate('readerGoal')}
              placeholder="What should the reader be able to do, understand, or decide after reading?"
              className="min-h-[60px] font-khmer"
            />
          </div>
          <div className="space-y-2">
            <Label>Key questions <FieldSpinner fieldKey="keyQuestions" /></Label>
            <Textarea
              value={fields.keyQuestions}
              onChange={e => update('keyQuestions', e.target.value)}
              onBlur={() => handleBlurTranslate('keyQuestions')}
              placeholder="What specific questions does this content answer? One per line."
              className="min-h-[80px] font-khmer"
            />
          </div>
          <div className="space-y-2">
            <Label>Sources & context <FieldSpinner fieldKey="sourcesContext" /></Label>
            <Textarea
              value={fields.sourcesContext}
              onChange={e => update('sourcesContext', e.target.value)}
              onBlur={() => handleBlurTranslate('sourcesContext')}
              placeholder="Reference material, sources, prior Mednurse content to draw from."
              className="min-h-[60px] font-khmer"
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
              {LONG_FORM_TONE_RESTRICTIONS.map(tr => (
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
              {LONG_FORM_COMPLIANCE_FLAGS.map(cf => (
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
          <div className="space-y-2">
            <Label>Reading level</Label>
            <Select value={fields.readingLevel} onValueChange={v => update('readingLevel', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {LONG_FORM_READING_LEVELS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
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
                {LONG_FORM_FORMATS.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Word count</Label>
            <Segmented
              options={LONG_FORM_WORD_COUNTS.map(l => ({ value: l.value, label: l.label }))}
              value={fields.wordCount}
              onChange={v => update('wordCount', v)}
            />
          </div>

          <div className="space-y-2">
            <Label>Structure</Label>
            <div className="flex flex-wrap gap-2">
              {LONG_FORM_STRUCTURES.map(s => (
                <Badge
                  key={s}
                  variant={fields.structure.includes(s) ? 'default' : 'outline'}
                  className="cursor-pointer select-none"
                  onClick={() => toggleArrayItem('structure', s)}
                >
                  {s}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t('field.tone')}</Label>
            <div className="flex flex-wrap gap-2">
              {LONG_FORM_TONES.map(to => (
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
              options={LONG_FORM_LANGUAGES.map(l => ({ value: l, label: l.length > 20 ? 'KH+EN terms' : l }))}
              value={fields.language}
              onChange={v => update('language', v)}
            />
          </div>

          <div className="space-y-2">
            <Label>{t('field.cta')}</Label>
            <Input
              value={fields.cta}
              onChange={e => update('cta', e.target.value)}
              placeholder="e.g. Enroll at mednurse.com/courses"
            />
          </div>

          <div className="space-y-2">
            <Label>SEO keywords</Label>
            <Input
              value={fields.seoKeywords}
              onChange={e => update('seoKeywords', e.target.value)}
              placeholder="Comma-separated keywords to include naturally."
            />
          </div>
        </Panel>
      </div>

      {!hidePromptPanel && (
        <div className="lg:w-[40%] lg:sticky lg:top-0 lg:self-start lg:max-h-screen lg:overflow-y-auto">
          <LongFormWritingPromptPanel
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
