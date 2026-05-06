import { useState, useCallback, useMemo, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ChevronDown, ChevronUp, Settings2 } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import QuickGenerateChat from '@/components/chat/QuickGenerateChat';
import MarketingWizard from '@/components/wizard/MarketingWizard';
import MarketingPromptPanel from '@/components/wizard/MarketingPromptPanel';
import { assembleMarketingPrompt, defaultMarketingFields } from '@/lib/promptTemplates/marketing';
import type { MarketingFields, BrandPreset } from '@/lib/promptTemplates/marketing';
import { useTranslatePolish } from '@/hooks/useTranslatePolish';

export default function MarketingPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const location = useLocation();
  const state = location.state as { loadFields?: MarketingFields; sourceId?: string; templateName?: string } | null;

  const [fields, setFields] = useState<MarketingFields>(state?.loadFields || defaultMarketingFields);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [promptReady, setPromptReady] = useState(!!state?.loadFields);

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('current_team_id').eq('user_id', user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  const teamId = profile?.current_team_id;

  const { data: glossary = [] } = useQuery({
    queryKey: ['glossary', teamId],
    queryFn: async () => {
      const { data } = await supabase
        .from('glossary')
        .select('khmer_term, english_translation, never_translate')
        .eq('team_id', teamId!);
      return data || [];
    },
    enabled: !!teamId,
  });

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
    if (!fields.brandVoice) return undefined;
    return brandPresets.find(p => p.name === fields.brandVoice) as BrandPreset | undefined;
  }, [fields.brandVoice, brandPresets]);

  const handleFieldsUpdate = useCallback((updated: Record<string, unknown>) => {
    setFields(prev => {
      const merged = { ...prev };
      for (const [key, value] of Object.entries(updated)) {
        if (value !== undefined && key in prev) {
          (merged as any)[key] = value;
        }
      }
      return merged;
    });
    // Notify chat of wizard-side changes
    const changes = Object.entries(updated)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
      .join(', ');
    if (changes && (window as any).__chatAddSystemMessage) {
      (window as any).__chatAddSystemMessage(`Updated: ${changes}`);
    }
  }, []);

  const handleReady = useCallback(() => {
    setPromptReady(true);
  }, []);

  // Assemble prompt
  const englishPrompt = useMemo(() => assembleMarketingPrompt(fields, selectedPreset), [fields, selectedPreset]);
  const khmerPrompt = useMemo(() => assembleMarketingPrompt(fields, selectedPreset), [fields, selectedPreset]);

  const greeting = "តើអ្នកចង់បង្កើតអ្វី? / What do you want to create? Just describe it in any language — e.g. \"Facebook post for our IV course targeting Cambodian nurses.\"";

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4">
        {t('mode.marketing')} — {t('app.subtitle')}
      </h2>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left column: Chat + Collapsible Wizard */}
        <div className="flex-1 lg:w-[60%] space-y-4">
          <QuickGenerateChat
            mode="marketing"
            greeting={greeting}
            currentFields={fields as any}
            glossary={glossary}
            onFieldsUpdate={handleFieldsUpdate}
            onReady={handleReady}
            loadedTemplateName={state?.templateName}
          />

          <Collapsible open={wizardOpen} onOpenChange={setWizardOpen}>
            <CollapsibleTrigger className="flex items-center gap-2 w-full px-3 py-2 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors text-sm font-medium text-muted-foreground">
              <Settings2 className="w-4 h-4" />
              <span>Advanced — edit details / កែសម្រួលលម្អិត</span>
              <span className="ml-auto">
                {wizardOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-3">
              <MarketingWizard initialFields={fields} onFieldsChange={setFields} hidePromptPanel />
            </CollapsibleContent>
          </Collapsible>
        </div>

        {/* Right column: Generated prompt */}
        {promptReady && (
          <div className="lg:w-[40%] lg:sticky lg:top-0 lg:self-start lg:max-h-screen lg:overflow-y-auto">
            <MarketingPromptPanel
              englishPrompt={englishPrompt}
              khmerPrompt={khmerPrompt}
              fields={fields}
              translationUnavailable={false}
              hasPolishedContent={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}
