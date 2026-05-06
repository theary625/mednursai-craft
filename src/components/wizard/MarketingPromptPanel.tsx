import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Copy, ExternalLink, Save } from 'lucide-react';
import { useState, useMemo } from 'react';
import type { MarketingFields } from '@/lib/promptTemplates/marketing';

interface Props {
  prompt: string;
  fields: MarketingFields;
}

export default function MarketingPromptPanel({ prompt, fields }: Props) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => {
    const chars = prompt.length;
    const words = prompt.trim() ? prompt.trim().split(/\s+/).length : 0;
    return { chars, words };
  }, [prompt]);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(prompt);
    toast.success('Copied to clipboard!');
  };

  const openInChatGPT = () => {
    window.open(`https://chat.openai.com/?prompt=${encodeURIComponent(prompt)}`, '_blank');
  };

  const openInClaude = () => {
    window.open(`https://claude.ai/new?q=${encodeURIComponent(prompt)}`, '_blank');
  };

  const handleSave = async () => {
    if (!user || !prompt.trim()) return;
    setSaving(true);
    try {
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
        mode: 'marketing',
        fields_json: fields as any,
        output_string: prompt,
        tags: ['marketing'],
      });

      if (error) throw error;
      toast.success('Saved to Library!');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const isEmpty = !fields.topic && !fields.audience;

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="font-semibold text-sm text-primary">{t('prompt.generated')}</h3>

      {isEmpty ? (
        <p className="text-sm text-muted-foreground py-8 text-center">{t('prompt.empty')}</p>
      ) : (
        <>
          <div className="text-xs text-muted-foreground">
            {stats.words} words · {stats.chars} characters
          </div>

          <div className="bg-muted/50 rounded-md p-3 max-h-[50vh] overflow-y-auto">
            <pre className="text-sm whitespace-pre-wrap font-mono leading-relaxed">{prompt}</pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={copyToClipboard}>
              <Copy className="w-3 h-3 mr-1" /> {t('action.copy')}
            </Button>
            <Button size="sm" variant="outline" onClick={openInChatGPT}>
              <ExternalLink className="w-3 h-3 mr-1" /> ChatGPT
            </Button>
            <Button size="sm" variant="outline" onClick={openInClaude}>
              <ExternalLink className="w-3 h-3 mr-1" /> Claude
            </Button>
            <Button size="sm" variant="secondary" onClick={handleSave} disabled={saving}>
              <Save className="w-3 h-3 mr-1" /> {t('action.save')}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
