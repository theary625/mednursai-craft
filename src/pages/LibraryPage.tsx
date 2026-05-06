import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, BookOpen } from 'lucide-react';
import { MODES } from '@/types/wizard';
import { useNavigate } from 'react-router-dom';

export default function LibraryPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<string>('all');

  const { data: prompts = [], isLoading } = useQuery({
    queryKey: ['prompts', user?.id],
    queryFn: async () => {
      const { data: profile } = await supabase
        .from('profiles')
        .select('current_team_id')
        .eq('user_id', user!.id)
        .single();

      if (!profile?.current_team_id) return [];

      const { data, error } = await supabase
        .from('prompts')
        .select('*')
        .eq('team_id', profile.current_team_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  const filtered = prompts.filter(p => {
    const matchesSearch = !search || p.output_string.toLowerCase().includes(search.toLowerCase()) || p.mode.includes(search.toLowerCase());
    const matchesMode = modeFilter === 'all' || p.mode === modeFilter;
    return matchesSearch && matchesMode;
  });

  return (
    <div className="p-4 md:p-6 space-y-4">
      <h2 className="text-xl font-semibold">{t('library.title')}</h2>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t('library.search')}
            className="pl-9"
          />
        </div>
        <Select value={modeFilter} onValueChange={setModeFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by mode" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Modes</SelectItem>
            {MODES.map(m => (
              <SelectItem key={m.key} value={m.key}>{t(`mode.${m.key}`)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Card key={i} className="animate-pulse">
              <CardHeader><div className="h-4 bg-muted rounded w-2/3" /></CardHeader>
              <CardContent><div className="h-16 bg-muted rounded" /></CardContent>
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>{t('library.noResults')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(prompt => (
            <Card
              key={prompt.id}
              className="cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => navigate(`/?mode=${prompt.mode}&load=${prompt.id}`)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <Badge variant="secondary" className="text-xs">
                    {t(`mode.${prompt.mode}`)}
                  </Badge>
                  {prompt.is_template && (
                    <Badge variant="outline" className="text-xs">{t('library.template')}</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground line-clamp-3">{prompt.output_string}</p>
                <div className="flex gap-1 mt-2 flex-wrap">
                  {(prompt.tags || []).map((tag: string) => (
                    <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
