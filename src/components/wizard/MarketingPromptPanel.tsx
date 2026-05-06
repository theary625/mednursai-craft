import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Copy, ExternalLink, Save, X, RotateCcw, AlertTriangle, Play } from 'lucide-react';
import RunOutputPanel from '@/components/wizard/RunOutputPanel';
import { useRunPrompt } from '@/hooks/useRunPrompt';
import { useState, useMemo } from 'react';
import type { MarketingFields } from '@/lib/promptTemplates/marketing';

interface Props {
  englishPrompt: string;
  khmerPrompt: string;
  fields: MarketingFields;
  translationUnavailable: boolean;
  hasPolishedContent: boolean;
}

export default function MarketingPromptPanel({
  englishPrompt,
  khmerPrompt,
  fields,
  translationUnavailable,
  hasPolishedContent,
}: Props) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [saveTags, setSaveTags] = useState<string[]>([]);
  const [useRawInput, setUseRawInput] = useState(false);
  const [editedEnglish, setEditedEnglish] = useState<string | null>(null);
  const runner = useRunPrompt();

  // The active English prompt: edited > polished > raw
  const activeEnglish = editedEnglish !== null ? editedEnglish : (useRawInput ? khmerPrompt : englishPrompt);

  const stats = useMemo(() => {
    const chars = activeEnglish.length;
    const words = activeEnglish.trim() ? activeEnglish.trim().split(/\s+/).length : 0;
    return { chars, words };
  }, [activeEnglish]);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(activeEnglish);
    toast.success('Copied to clipboard!');
  };

  const openInChatGPT = () => {
    window.open(`https://chat.openai.com/?prompt=${encodeURIComponent(activeEnglish)}`, '_blank');
  };

  const openInClaude = () => {
    window.open(`https://claude.ai/new?q=${encodeURIComponent(activeEnglish)}`, '_blank');
  };

  const resetToAuto = () => {
    setEditedEnglish(null);
  };

  const openSaveDialog = () => {
    setSaveTitle('');
    setSaveTags(['marketing']);
    setTagInput('');
    setShowSaveDialog(true);
  };

  const addTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !saveTags.includes(tag) && saveTags.length < 3) {
      setSaveTags(prev => [...prev, tag]);
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setSaveTags(prev => prev.filter(t => t !== tag));
  };

  const handleSave = async () => {
    if (!user || !activeEnglish.trim()) return;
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

      const title = saveTitle.trim() || (fields.topic ? fields.topic.slice(0, 60) : null);

      const { error } = await supabase.from('prompts').insert({
        team_id: profile.current_team_id,
        created_by: user.id,
        mode: 'marketing',
        fields_json: fields as any,
        output_string: activeEnglish,
        title,
        tags: saveTags.length > 0 ? saveTags : ['marketing'],
      });

      if (error) throw error;
      toast.success('Saved to Library!');
      setShowSaveDialog(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const isEmpty = !fields.topic && !fields.audience;

  // Check if bilingual content differs (i.e. translation happened)
  const showBilingual = hasPolishedContent && englishPrompt !== khmerPrompt;

  return (
    <>
      <div className="rounded-lg border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm text-primary">{t('prompt.generated')}</h3>
          {translationUnavailable && (
            <Badge variant="outline" className="text-xs gap-1 text-amber-500 border-amber-500/50">
              <AlertTriangle className="w-3 h-3" /> Translation unavailable
            </Badge>
          )}
        </div>

        {isEmpty ? (
          <p className="text-sm text-muted-foreground py-8 text-center">{t('prompt.empty')}</p>
        ) : (
          <>
            <div className="text-xs text-muted-foreground">
              {stats.words} words · {stats.chars} characters
            </div>

            {/* Toggle row */}
            {showBilingual && (
              <div className="flex items-center gap-2 text-xs">
                <Switch
                  checked={useRawInput}
                  onCheckedChange={(v) => {
                    setUseRawInput(v);
                    setEditedEnglish(null);
                  }}
                />
                <span className="text-muted-foreground">Use raw input instead of polished</span>
              </div>
            )}

            {/* English section — editable */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-muted-foreground">English (used by the AI)</p>
                {editedEnglish !== null && (
                  <Button size="sm" variant="ghost" className="h-6 text-xs gap-1" onClick={resetToAuto}>
                    <RotateCcw className="w-3 h-3" /> Reset to auto
                  </Button>
                )}
              </div>
              <Textarea
                value={activeEnglish}
                onChange={e => setEditedEnglish(e.target.value)}
                className="min-h-[120px] max-h-[40vh] text-sm font-mono leading-relaxed bg-muted/50"
              />
            </div>

            {/* Khmer section */}
            {showBilingual && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground">Khmer (សម្រាប់អ្នក)</p>
                <div className="bg-muted/50 rounded-md p-3 max-h-[30vh] overflow-y-auto">
                  <pre className="text-sm whitespace-pre-wrap font-khmer leading-relaxed">{khmerPrompt}</pre>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => runner.run(activeEnglish, 'marketing')}
                disabled={runner.status === 'streaming' || !activeEnglish.trim()}
              >
                <Play className="w-3 h-3 mr-1" /> Try it now
              </Button>
              <Button size="sm" variant="outline" onClick={copyToClipboard}>
                <Copy className="w-3 h-3 mr-1" /> {t('action.copy')}
              </Button>
              <Button size="sm" variant="outline" onClick={openInChatGPT}>
                <ExternalLink className="w-3 h-3 mr-1" /> ChatGPT
              </Button>
              <Button size="sm" variant="outline" onClick={openInClaude}>
                <ExternalLink className="w-3 h-3 mr-1" /> Claude
              </Button>
              <Button size="sm" variant="secondary" onClick={openSaveDialog} disabled={saving}>
                <Save className="w-3 h-3 mr-1" /> {t('action.save')}
              </Button>
            </div>
          </>
        )}
      </div>

      {runner.status !== 'idle' && (
        <RunOutputPanel
          output={runner.output}
          status={runner.status}
          errorMessage={runner.errorMessage}
          runId={runner.runId}
          onCancel={runner.cancel}
          onRetry={() => runner.run(activeEnglish, 'marketing')}
        />
      )}

      {/* Save dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save to Library</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title (optional)</Label>
              <Input
                value={saveTitle}
                onChange={e => setSaveTitle(e.target.value)}
                placeholder={fields.topic ? fields.topic.slice(0, 60) : 'Untitled prompt'}
              />
              <p className="text-xs text-muted-foreground">Leave blank to auto-derive from topic</p>
            </div>
            <div className="space-y-2">
              <Label>Tags (up to 3)</Label>
              <div className="flex gap-2">
                <Input
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
                  placeholder="Add a tag..."
                  disabled={saveTags.length >= 3}
                />
                <Button type="button" size="sm" variant="outline" onClick={addTag} disabled={saveTags.length >= 3}>
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-1">
                {saveTags.map(tag => (
                  <Badge key={tag} variant="secondary" className="gap-1">
                    {tag}
                    <button onClick={() => removeTag(tag)} className="hover:text-destructive">
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
