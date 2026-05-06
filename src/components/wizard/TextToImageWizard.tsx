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
import {
  type TextToImageFields,
  defaultTextToImageFields,
  assembleTextToImagePrompt,
  VISUAL_STYLES,
  QUALITY_TYPES,
  COMPOSITIONS,
  MOODS,
  COMMON_EXCLUSIONS,
  ASPECT_RATIOS,
  LIGHTING_OPTIONS,
  COLOR_PALETTES,
  TARGET_TOOLS,
} from '@/lib/promptTemplates/textToImage';

interface Props {
  initialFields?: TextToImageFields;
}

const TRANSLATABLE_FIELDS: (keyof TextToImageFields)[] = [
  'subject', 'scene', 'details', 'negativePrompt',
];

type PolishedMap = Partial<Record<string, string>>;

export default function TextToImageWizard({ initialFields }: Props) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [fields, setFields] = useState<TextToImageFields>(initialFields || defaultTextToImageFields);
  const [polished, setPolished] = useState<PolishedMap>({});
  const [glossary, setGlossary] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: profile } = await supabase
        .from('profiles')
        .select('current_team_id')
        .eq('user_id', user.id)
        .single();
      if (!profile?.current_team_id) return;
      const { data } = await supabase
        .from('glossary')
        .select('khmer_term, english_translation, never_translate')
        .eq('team_id', profile.current_team_id);
      if (data) setGlossary(data);
    })();
  }, [user]);

  const { translate, pending, unavailable } = useTranslatePolish(glossary);

  const update = <K extends keyof TextToImageFields>(key: K, value: TextToImageFields[K]) => {
    setFields(prev => ({ ...prev, [key]: value }));
  };

  const toggleExclusion = (item: string) => {
    setFields(prev => ({
      ...prev,
      commonExclusions: prev.commonExclusions.includes(item)
        ? prev.commonExclusions.filter(i => i !== item)
        : [...prev.commonExclusions, item],
    }));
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

  const englishPrompt = useMemo(() => assembleTextToImagePrompt(polishedFields), [polishedFields]);
  const khmerPrompt = useMemo(() => assembleTextToImagePrompt(fields), [fields]);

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
        {/* Panel 1: Delegation — Visual Style */}
        <Panel
          title={t('wizard.delegation')}
          description="Choose the visual style and rendering approach"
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

          {fields.visualStyle === 'Other' && (
            <div className="space-y-2">
              <Label>Custom style</Label>
              <Input
                value={fields.customStyle}
                onChange={e => update('customStyle', e.target.value)}
                placeholder="Describe your visual style..."
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Render quality</Label>
            <div className="flex flex-wrap gap-2">
              {QUALITY_TYPES.map(q => (
                <Badge
                  key={q}
                  variant={fields.quality === q ? 'default' : 'outline'}
                  className="cursor-pointer select-none"
                  onClick={() => update('quality', q)}
                >
                  {q}
                </Badge>
              ))}
            </div>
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
            <Select value={fields.mood || '__none__'} onValueChange={v => update('mood', v === '__none__' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Select mood..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No specific mood</SelectItem>
                {MOODS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Extra details <FieldSpinner fieldKey="details" /></Label>
            <Textarea
              value={fields.details}
              onChange={e => update('details', e.target.value)}
              onBlur={() => handleBlurTranslate('details')}
              placeholder="Additional descriptors, textures, props..."
              className="min-h-[50px] font-khmer"
            />
          </div>
        </Panel>

        {/* Panel 3: Discernment — Negative prompt */}
        <Panel
          title={t('wizard.discernment')}
          description="What to avoid in the generated image"
          icon={<ShieldAlert className="w-4 h-4 text-primary" />}
        >
          <div className="space-y-2">
            <Label>Negative prompt <FieldSpinner fieldKey="negativePrompt" /></Label>
            <Textarea
              value={fields.negativePrompt}
              onChange={e => update('negativePrompt', e.target.value)}
              onBlur={() => handleBlurTranslate('negativePrompt')}
              placeholder="Things to exclude from the image..."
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
                    onCheckedChange={() => toggleExclusion(ex)}
                  />
                  <span className="text-sm">{ex}</span>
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
                value={fields.customColorPalette}
                onChange={e => update('customColorPalette', e.target.value)}
                placeholder="e.g. deep blue, gold accents, white highlights"
              />
            </div>
          )}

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
