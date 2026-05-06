import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import type { Mode, WizardFields } from '@/types/wizard';
import { formatForMidjourney, formatForVeo, openInChatGPT, openInClaude } from '@/lib/promptBuilder';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Copy, ExternalLink, Sparkles, Save, Image, Video } from 'lucide-react';
import { useState } from 'react';

interface Props {
  prompt: string;
  mode: Mode;
  fields: WizardFields;
}

export default function GeneratedPromptPanel({ prompt, mode, fields }: Props) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);

  const copyToClipboard = (text: string, label?: string) => {
    navigator.clipboard.writeText(text);
    toast.success(label ? `Copied ${label}!` : t('action.copy'));
  };

  const handleSave = async () => {
    if (!user || !prompt.trim()) return;
    setSaving(true);
    try {
      // Get user's current team
      const { data: profile } = await supabase
        .from('profiles')
        .select('current_team_id')
        .eq('user_id', user.id)
        .single();

      if (!profile?.current_team_id) {
        toast.error('No team found');
        return;
      }

      const { error } = await supabase.from('prompts').insert({
        team_id: profile.current_team_id,
        created_by: user.id,
        mode,
        fields_json: fields as any,
        output_string: prompt,
        tags: [mode],
      });

      if (error) throw error;
      toast.success(t('action.save'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!prompt.trim()) {
    return (
      <div className="sticky bottom-0 border-t bg-card/95 backdrop-blur p-4">
        <p className="text-center text-muted-foreground text-sm">{t('prompt.empty')}</p>
      </div>
    );
  }

  return (
    <div className="sticky bottom-0 border-t bg-card/95 backdrop-blur">
      <div className="p-4 space-y-3 max-h-[40vh] overflow-y-auto">
        <h3 className="font-semibold text-sm text-primary">{t('prompt.generated')}</h3>
        
        <div className="bg-muted/50 rounded-md p-3">
          <p className="text-xs text-muted-foreground mb-1 font-semibold">{t('prompt.english')}</p>
          <pre className="text-sm whitespace-pre-wrap font-english">{prompt}</pre>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => copyToClipboard(prompt)}>
            <Copy className="w-3 h-3 mr-1" /> {t('action.copy')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => openInChatGPT(prompt)}>
            <ExternalLink className="w-3 h-3 mr-1" /> ChatGPT
          </Button>
          <Button size="sm" variant="outline" onClick={() => openInClaude(prompt)}>
            <ExternalLink className="w-3 h-3 mr-1" /> Claude
          </Button>
          <Button size="sm" variant="outline" onClick={() => copyToClipboard(formatForMidjourney(prompt), 'Midjourney')}>
            <Image className="w-3 h-3 mr-1" /> Midjourney
          </Button>
          <Button size="sm" variant="outline" onClick={() => copyToClipboard(formatForVeo(prompt), 'Veo')}>
            <Video className="w-3 h-3 mr-1" /> Veo
          </Button>
          <Button size="sm" variant="default" className="bg-primary">
            <Sparkles className="w-3 h-3 mr-1" /> {t('action.tryNow')}
          </Button>
          <Button size="sm" variant="secondary" onClick={handleSave} disabled={saving}>
            <Save className="w-3 h-3 mr-1" /> {t('action.save')}
          </Button>
        </div>
      </div>
    </div>
  );
}
