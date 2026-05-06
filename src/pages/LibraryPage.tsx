import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Search, BookOpen, Copy, Trash2, CopyPlus, ExternalLink } from 'lucide-react';

import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import type { MarketingFields } from '@/lib/promptTemplates/marketing';
import { assembleMarketingPrompt } from '@/lib/promptTemplates/marketing';
import type { LongFormWritingFields } from '@/lib/promptTemplates/longFormWriting';
import { assembleLongFormWritingPrompt } from '@/lib/promptTemplates/longFormWriting';
import type { TextToImageFields } from '@/lib/promptTemplates/textToImage';
import { assembleTextToImagePrompt } from '@/lib/promptTemplates/textToImage';

type SortOption = 'recently_used' | 'recently_created' | 'alphabetical' | 'most_used';

export default function LibraryPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recently_created');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // Fetch user profile
  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('current_team_id, full_name, avatar_url')
        .eq('user_id', user!.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  // Fetch saved prompts (My Library)
  const { data: prompts = [], isLoading: loadingPrompts } = useQuery({
    queryKey: ['prompts', profile?.current_team_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prompts')
        .select('*')
        .eq('team_id', profile!.current_team_id!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.current_team_id,
  });

  // Fetch templates
  const { data: templates = [], isLoading: loadingTemplates } = useQuery({
    queryKey: ['templates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('templates')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prompts').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prompts'] });
      toast.success('Prompt deleted');
      setDeleteTarget(null);
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Duplicate mutation
  const duplicateMutation = useMutation({
    mutationFn: async (prompt: typeof prompts[0]) => {
      const { error } = await supabase.from('prompts').insert({
        team_id: prompt.team_id,
        created_by: user!.id,
        mode: prompt.mode,
        fields_json: prompt.fields_json,
        output_string: prompt.output_string,
        title: prompt.title ? `${prompt.title} (copy)` : null,
        tags: prompt.tags,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prompts'] });
      toast.success('Prompt duplicated');
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Collect all unique tags
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    [...prompts, ...templates].forEach(item => {
      (item.tags || []).forEach((tag: string) => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [prompts, templates]);

  // Filter & sort
  const filterAndSort = (items: any[], isTemplate: boolean) => {
    let filtered = items.filter(item => {
      const matchesMode = modeFilter === 'all' || item.mode === modeFilter;
      const matchesTag = tagFilter === 'all' || (item.tags || []).includes(tagFilter);
      if (!matchesMode || !matchesTag) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      const title = (item.title || '').toLowerCase();
      const topic = isTemplate
        ? (item.description || '').toLowerCase()
        : ((item.fields_json as any)?.topic || '').toLowerCase();
      const audience = ((item.fields_json as any)?.audience || '').toLowerCase();
      const tags = (item.tags || []).join(' ').toLowerCase();
      return title.includes(q) || topic.includes(q) || audience.includes(q) || tags.includes(q);
    });

    filtered.sort((a: any, b: any) => {
      switch (sortBy) {
        case 'recently_used':
          return (b.last_used_at || b.created_at).localeCompare(a.last_used_at || a.created_at);
        case 'recently_created':
          return b.created_at.localeCompare(a.created_at);
        case 'alphabetical':
          return (a.title || '').localeCompare(b.title || '');
        case 'most_used':
          return (b.usage_count || 0) - (a.usage_count || 0);
        default:
          return 0;
      }
    });

    return filtered;
  };

  const openInWizard = async (item: any, isTemplate: boolean) => {
    // Track usage for both prompts and templates
    if (!isTemplate && item.id) {
      await supabase
        .from('prompts')
        .update({ usage_count: (item.usage_count || 0) + 1, last_used_at: new Date().toISOString() })
        .eq('id', item.id);
      queryClient.invalidateQueries({ queryKey: ['prompts'] });
    }
    if (isTemplate && item.id) {
      await supabase
        .from('templates')
        .update({ usage_count: (item.usage_count || 0) + 1, last_used_at: new Date().toISOString() })
        .eq('id', item.id);
      queryClient.invalidateQueries({ queryKey: ['templates'] });
    }
    const fieldsJson = item.fields_json;
    const mode = item.mode || 'marketing';
    const route = mode === 'long-form-writing' ? '/modes/long-form-writing'
      : mode === 'text-to-image' ? '/modes/text-to-image'
      : '/modes/marketing';
    navigate(route, { state: { loadFields: fieldsJson, sourceId: isTemplate ? undefined : item.id } });
  };

  const copyPrompt = (item: any, isTemplate: boolean) => {
    let text = item.output_string;
    if (isTemplate || !text) {
      if (item.mode === 'long-form-writing') {
        text = assembleLongFormWritingPrompt(item.fields_json as LongFormWritingFields);
      } else if (item.mode === 'text-to-image') {
        text = assembleTextToImagePrompt(item.fields_json as TextToImageFields);
      } else {
        text = assembleMarketingPrompt(item.fields_json as MarketingFields);
      }
    }
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard!');
  };

  const deriveTitle = (item: any) => {
    if (item.title) return item.title;
    const topic = (item.fields_json as any)?.topic || '';
    return topic ? topic.slice(0, 60) : 'Untitled prompt';
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderCard = (item: any, isTemplate: boolean) => (
    <Card
      key={item.id}
      className="group cursor-pointer hover:border-primary/50 transition-colors relative"
      onClick={() => openInWizard(item, isTemplate)}
    >
      <CardHeader className="pb-2 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge
            variant="secondary"
            className={`text-xs ${
              item.mode === 'long-form-writing'
                ? 'bg-violet-500/10 text-violet-500'
                : item.mode === 'text-to-image'
                ? 'bg-emerald-500/10 text-emerald-500'
                : 'bg-primary/10 text-primary'
            }`}
          >
            {t(`mode.${item.mode === 'long-form-writing' ? 'longform' : item.mode}`)}
          </Badge>
          {(item.tags || []).slice(0, 3).map((tag: string) => (
            <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
          ))}
        </div>
        <h3 className="font-medium text-sm line-clamp-1">{deriveTitle(item)}</h3>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground line-clamp-2">
          {isTemplate
            ? item.description || (item.mode === 'long-form-writing'
              ? assembleLongFormWritingPrompt(item.fields_json as LongFormWritingFields).slice(0, 120)
              : item.mode === 'text-to-image'
              ? assembleTextToImagePrompt(item.fields_json as TextToImageFields).slice(0, 120)
              : assembleMarketingPrompt(item.fields_json as MarketingFields).slice(0, 120))
            : (item.output_string || '').slice(0, 120)
          }
        </p>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            {isTemplate ? (
              <>
                <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center">
                  <span className="text-[10px] font-bold text-primary">M</span>
                </div>
                <span>Mednurse Template</span>
              </>
            ) : (
              <>
                <Avatar className="w-5 h-5">
                  <AvatarImage src={profile?.avatar_url || ''} />
                  <AvatarFallback className="text-[10px]">
                    {(profile?.full_name || 'U')[0]}
                  </AvatarFallback>
                </Avatar>
                <span>{profile?.full_name || 'You'}</span>
              </>
            )}
          </div>
          <span>{formatDate(item.created_at)}</span>
        </div>

        {/* Hover actions */}
        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-card via-card to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex gap-2 justify-end">
          <Button size="sm" variant="default" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); openInWizard(item, isTemplate); }}>
            <ExternalLink className="w-3 h-3 mr-1" /> Open
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); copyPrompt(item, isTemplate); }}>
            <Copy className="w-3 h-3 mr-1" /> Copy
          </Button>
          {!isTemplate && (
            <>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); duplicateMutation.mutate(item); }}>
                <CopyPlus className="w-3 h-3" />
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); setDeleteTarget(item.id); }}>
                <Trash2 className="w-3 h-3" />
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const EmptyState = () => (
    <div className="text-center py-12 text-muted-foreground col-span-full">
      <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
      <p>No results found</p>
    </div>
  );

  const filteredPrompts = filterAndSort(prompts, false);
  const filteredTemplates = filterAndSort(templates, true);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <h2 className="text-xl font-semibold">{t('library.title')}</h2>

      <Tabs defaultValue="templates">
        <TabsList>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="my-library">My Library</TabsTrigger>
        </TabsList>

        {/* Shared filters */}
        <div className="flex flex-col sm:flex-row gap-3 mt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search title, topic, audience, tags..." className="pl-9" />
          </div>
          <Select value={modeFilter} onValueChange={setModeFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="Mode" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Modes</SelectItem>
              <SelectItem value="marketing">{t('mode.marketing')}</SelectItem>
              <SelectItem value="long-form-writing">{t('mode.longform')}</SelectItem>
              <SelectItem value="text-to-image">{t('mode.text-to-image')}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={tagFilter} onValueChange={setTagFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="Tag" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tags</SelectItem>
              {allTags.map(tag => <SelectItem key={tag} value={tag}>{tag}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={v => setSortBy(v as SortOption)}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="recently_created">Recently created</SelectItem>
              <SelectItem value="recently_used">Recently used</SelectItem>
              <SelectItem value="alphabetical">Alphabetical</SelectItem>
              <SelectItem value="most_used">Most used</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <TabsContent value="templates">
          {loadingTemplates ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => (
                <Card key={i} className="animate-pulse">
                  <CardHeader><div className="h-4 bg-muted rounded w-2/3" /></CardHeader>
                  <CardContent><div className="h-16 bg-muted rounded" /></CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTemplates.length === 0 ? <EmptyState /> : filteredTemplates.map(t => renderCard(t, true))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="my-library">
          {loadingPrompts ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => (
                <Card key={i} className="animate-pulse">
                  <CardHeader><div className="h-4 bg-muted rounded w-2/3" /></CardHeader>
                  <CardContent><div className="h-16 bg-muted rounded" /></CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPrompts.length === 0 ? <EmptyState /> : filteredPrompts.map(p => renderCard(p, false))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete prompt?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
