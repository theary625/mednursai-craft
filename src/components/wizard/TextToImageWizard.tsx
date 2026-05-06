import { useState, useMemo, useEffect, useCallback } from 'react';
import { UserCog, FileText, ShieldAlert, Target, Loader2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import Panel from '@/components/wizard/Panel';
import TextToImagePromptPanel from '@/components/wizard/TextToImagePromptPanel';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useTranslatePolish } from '@/hooks/useTranslatePolish';
import { useQuery } from '@tanstack/react-query';
import type { BrandPreset } from '@/lib/promptTemplates/marketing';
import {
  type TextToImageFields,
  defaultTextToImageFields,
  assembleTextToImagePrompt,
  VISUAL_STYLES,
  STYLE_STRENGTHS,
  QUALITY_OPTIONS,
  COMPOSITIONS,
  MOOD_ATMOSPHERES,
  COMMON_EXCLUSIONS,
  STYLE_AVOIDS,
  ASPECT_RATIOS,
  LIGHTING_OPTIONS,
  COLOR_PALETTES,
  TARGET_TOOLS,
} from '@/lib/promptTemplates/textToImage';

interface Props {
  initialFields?: TextToImageFields;
  onFieldsChange?: (fields: TextToImageFields) => void;
  hidePromptPanel?: boolean;
}

const TRANSLATABLE_FIELDS: (keyof TextToImageFields)[] = ['subject', 'scene'];
type PolishedMap = Partial<Record<string, string>>;

export default function TextToImageWizard({ initialFields, onFieldsChange, hidePromptPanel }: Props) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [fields, setFieldsInternal] = useState<TextToImageFields>(initialFields || defaultTextToImageFields);

  const setFields = useCallback((updater: TextToImageFields | ((prev: TextToImageFields) => TextToImageFields)) => {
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

  const update = <K extends keyof TextToImageFields>(key: K, value: TextToImageFields[K]) => {
    setFields(prev => ({ ...prev, [key]: value }));
  };

  const toggleArrayItem = (key: 'commonExclusions' | 'styleAvoid' | 'quality', item: string) => {
    setFields(prev => {
      const arr = prev[key] as string[];
      return {
        ...prev,
        [key]: arr.includes(item) ? arr.filter(i => i !== item) : [...arr, item],
      };
    });
  };

  const handleBlurTranslate = useCallback(async (fieldKey: keyof TextToImageFields) => {
    const raw = fields[fieldKey];
    if (typeof raw !== 'string' || !raw.trim()) return;
    const result = await translate(raw);
    if (result) {
      setPolished(prev => ({ ...prev, [fieldKey]: result.polished_english }));
    }
  }, [fields, translate]);

  const polishedFields = useMemo((): TextToImageFields => {
    const pf = { ...fields };
    for (const key of TRANSLATABLE_FIELDS) {
      if (polished[key]) {
        (pf as any)[key] = polished[key];
      }
    }
    return pf;
  }, [fields, polished]);

  const englishPrompt = useMemo(() => assembleTextToImagePrompt(polishedFields, selectedPreset), [polishedFields, selectedPreset]);
  const khmerPrompt = useMemo(() => assembleTextToImagePrompt(fields, selectedPreset), [fields, selectedPreset]);

  const isFieldPending = (key: string) => {
    const raw = (fields as any)[key];
    return typeof raw === 'string' && pending.has(raw);
  };

  const FieldSpinner = ({ fieldKey }: { fieldKey: string }) => (
    isFieldPending(fieldKey) ? <Loader2 className="w-3 h-3 animate-spin text-primary inline ml-1" /> : null
  );

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full">
      {/* Left column — wizard panels */}
      <div className="flex-1 lg:w-[60%] space-y-3 overflow-y-auto pr-0 lg:pr-2">
        {/* Panel 1: Delegation — Visual Style & Strength */}
        <Panel
          title={t('wizard.delegation')}
          description="Choose the visual style, strength, and brand voice"
          icon={<UserCog className="w-4 h-4 text-primary" />}
        >
          <div className="space-y-2">
            <Label>Visual style</Label>
            <Select value={fields.visualStyle} onValueChange={v => update('visualStyle', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {VISUAL_STYLES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Style strength</Label>
            <div className="flex flex-wrap gap-2">
              {STYLE_STRENGTHS.map(s => (
                <Badge
                  key={s}
                  variant={fields.styleStrength === s ? 'default' : 'outline'}
                  className="cursor-pointer select-none"
                  onClick={() => update('styleStrength', s)}
                >
                  {s}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Brand voice</Label>
            <Select value={fields.brandVoice} onValueChange={v => update('brandVoice', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="None">None</SelectItem>
                {brandPresets.map(p => (
                  <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Panel>

        {/* Panel 2: Description — Subject + Scene */}
        <Panel
          title={t('wizard.description')}
          description="Describe what the image shows"
          icon={<FileText className="w-4 h-4 text-primary" />}
        >
          <div className="space-y-2">
            <Label>Subject <span className="text-destructive">*</span> <FieldSpinner fieldKey="subject" /></Label>
            <Textarea
              value={fields.subject}
              onChange={e => update('subject', e.target.value)}
              onBlur={() => handleBlurTranslate('subject')}
              placeholder="The main subject of the image (Khmer or English)"
              className="min-h-[60px] font-khmer"
            />
            {polished.subject && polished.subject !== fields.subject && (
              <p className="text-xs text-muted-foreground italic">→ {polished.subject}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Scene / setting <FieldSpinner fieldKey="scene" /></Label>
            <Textarea
              value={fields.scene}
              onChange={e => update('scene', e.target.value)}
              onBlur={() => handleBlurTranslate('scene')}
              placeholder="Where is this? Background, environment, setting."
              className="min-h-[60px] font-khmer"
            />
            {polished.scene && polished.scene !== fields.scene && (
              <p className="text-xs text-muted-foreground italic">→ {polished.scene}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Composition</Label>
            <Select value={fields.composition} onValueChange={v => update('composition', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {COMPOSITIONS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Mood / atmosphere</Label>
            <Select value={fields.moodAtmosphere || '__none__'} onValueChange={v => update('moodAtmosphere', v === '__none__' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Select mood..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No specific mood</SelectItem>
                {MOOD_ATMOSPHERES.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </Panel>

        {/* Panel 3: Discernment — Exclusions */}
        <Panel
          title={t('wizard.discernment')}
          description="What to avoid in the generated image"
          icon={<ShieldAlert className="w-4 h-4 text-primary" />}
        >
          <div className="space-y-2">
            <Label>Things to exclude</Label>
            <Textarea
              value={fields.thingsToExclude}
              onChange={e => update('thingsToExclude', e.target.value)}
              placeholder="Comma-separated items to exclude..."
              className="min-h-[60px]"
            />
          </div>
          <div className="space-y-2">
            <Label>Common exclusions</Label>
            <div className="space-y-2">
              {COMMON_EXCLUSIONS.map(ex => (
                <div key={ex} className="flex items-center gap-2">
                  <Checkbox
                    checked={fields.commonExclusions.includes(ex)}
                    onCheckedChange={() => toggleArrayItem('commonExclusions', ex)}
                  />
                  <span className="text-sm">{ex}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Styles to avoid</Label>
            <div className="space-y-2">
              {STYLE_AVOIDS.map(sa => (
                <div key={sa} className="flex items-center gap-2">
                  <Checkbox
                    checked={fields.styleAvoid.includes(sa)}
                    onCheckedChange={() => toggleArrayItem('styleAvoid', sa)}
                  />
                  <span className="text-sm">{sa}</span>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        {/* Panel 4: Diligence — Output specs */}
        <Panel
          title={t('wizard.diligence')}
          description="Output specifications and tool settings"
          icon={<Target className="w-4 h-4 text-primary" />}
        >
          <div className="space-y-2">
            <Label>Aspect ratio</Label>
            <div className="flex flex-wrap gap-2">
              {ASPECT_RATIOS.map(ar => (
                <Badge
                  key={ar.value}
                  variant={fields.aspectRatio === ar.value ? 'default' : 'outline'}
                  className="cursor-pointer select-none"
                  onClick={() => update('aspectRatio', ar.value)}
                >
                  {ar.label}
                </Badge>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {ASPECT_RATIOS.find(a => a.value === fields.aspectRatio)?.value || ''}
            </p>
          </div>

          <div className="space-y-2">
            <Label>Lighting</Label>
            <Select value={fields.lighting} onValueChange={v => update('lighting', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {LIGHTING_OPTIONS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Color palette</Label>
            <Select value={fields.colorPalette} onValueChange={v => update('colorPalette', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {COLOR_PALETTES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {fields.colorPalette === 'Custom' && (
            <div className="space-y-2">
              <Label>Custom color palette</Label>
              <Input
                value="" // Custom palette entered as free text, not stored separately
                onChange={() => {}} // Placeholder — custom palette appended inline
                placeholder="e.g. deep blue, gold accents"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Quality tags</Label>
            <div className="flex flex-wrap gap-2">
              {QUALITY_OPTIONS.map(q => (
                <Badge
                  key={q}
                  variant={fields.quality.includes(q) ? 'default' : 'outline'}
                  className="cursor-pointer select-none"
                  onClick={() => toggleArrayItem('quality', q)}
                >
                  {q}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Target tool</Label>
            <div className="flex flex-wrap gap-2">
              {TARGET_TOOLS.map(tool => (
                <Badge
                  key={tool}
                  variant={fields.targetTool === tool ? 'default' : 'outline'}
                  className="cursor-pointer select-none"
                  onClick={() => update('targetTool', tool)}
                >
                  {tool}
                </Badge>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      {/* Right column — generated prompt */}
      <div className="lg:w-[40%] lg:sticky lg:top-0 lg:self-start lg:max-h-screen lg:overflow-y-auto">
        <TextToImagePromptPanel
          englishPrompt={englishPrompt}
          khmerPrompt={khmerPrompt}
          fields={fields}
          translationUnavailable={unavailable}
          hasPolishedContent={Object.keys(polished).length > 0}
        />
      </div>
    </div>
  );
}
