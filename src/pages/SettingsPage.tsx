import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Plus, Trash2, Pencil, Check, X } from 'lucide-react';

export default function SettingsPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Get current team
  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('*').eq('user_id', user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  const teamId = profile?.current_team_id;

  // Brand presets
  const { data: presets = [] } = useQuery({
    queryKey: ['brand_presets', teamId],
    queryFn: async () => {
      const { data } = await supabase.from('brand_presets').select('*').eq('team_id', teamId!);
      return data || [];
    },
    enabled: !!teamId,
  });

  // Glossary
  const { data: glossary = [] } = useQuery({
    queryKey: ['glossary', teamId],
    queryFn: async () => {
      const { data } = await supabase.from('glossary').select('*').eq('team_id', teamId!).order('khmer_term');
      return data || [];
    },
    enabled: !!teamId,
  });

  // Team members
  const { data: members = [] } = useQuery({
    queryKey: ['team_members', teamId],
    queryFn: async () => {
      const { data } = await supabase.from('team_members').select('*').eq('team_id', teamId!);
      return data || [];
    },
    enabled: !!teamId,
  });

  // Add preset
  const [newPreset, setNewPreset] = useState({ name: '', voice_description: '', tone: '', style: '' });
  const addPreset = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('brand_presets').insert({ ...newPreset, team_id: teamId! });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brand_presets'] });
      setNewPreset({ name: '', voice_description: '', tone: '', style: '' });
      toast.success('Preset added');
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Add glossary entry
  const [newGlossary, setNewGlossary] = useState({ khmer_term: '', english_translation: '', never_translate: false });
  const addGlossaryEntry = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('glossary').insert({ ...newGlossary, team_id: teamId! });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['glossary'] });
      setNewGlossary({ khmer_term: '', english_translation: '', never_translate: false });
      toast.success('Entry added');
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Edit glossary entry
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRow, setEditRow] = useState({ khmer_term: '', english_translation: '', never_translate: false });

  const startEdit = (g: typeof glossary[0]) => {
    setEditingId(g.id);
    setEditRow({ khmer_term: g.khmer_term, english_translation: g.english_translation, never_translate: g.never_translate });
  };

  const updateGlossaryEntry = useMutation({
    mutationFn: async () => {
      if (!editingId) return;
      const { error } = await supabase.from('glossary').update(editRow).eq('id', editingId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['glossary'] });
      setEditingId(null);
      toast.success('Entry updated');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deletePreset = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('brand_presets').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['brand_presets'] }),
  });

  const deleteGlossaryEntry = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('glossary').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['glossary'] }),
  });

  return (
    <div className="p-4 md:p-6 space-y-4">
      <h2 className="text-xl font-semibold">{t('settings.title')}</h2>

      <Tabs defaultValue="presets">
        <TabsList>
          <TabsTrigger value="presets">{t('settings.brandPresets')}</TabsTrigger>
          <TabsTrigger value="glossary">{t('settings.glossary')}</TabsTrigger>
          <TabsTrigger value="team">{t('settings.team')}</TabsTrigger>
        </TabsList>

        <TabsContent value="presets" className="space-y-4 mt-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Add Preset</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Input placeholder="Name" value={newPreset.name} onChange={e => setNewPreset(p => ({ ...p, name: e.target.value }))} />
              <Textarea placeholder="Voice Description" value={newPreset.voice_description} onChange={e => setNewPreset(p => ({ ...p, voice_description: e.target.value }))} />
              <div className="flex gap-2">
                <Input placeholder="Tone" value={newPreset.tone} onChange={e => setNewPreset(p => ({ ...p, tone: e.target.value }))} />
                <Input placeholder="Style" value={newPreset.style} onChange={e => setNewPreset(p => ({ ...p, style: e.target.value }))} />
              </div>
              <Button onClick={() => addPreset.mutate()} disabled={!newPreset.name} size="sm">
                <Plus className="w-3 h-3 mr-1" /> Add
              </Button>
            </CardContent>
          </Card>

          <div className="space-y-2">
            {presets.map(p => (
              <Card key={p.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium text-sm">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{p.tone} · {p.style}</p>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => deletePreset.mutate(p.id)}>
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="glossary" className="space-y-4 mt-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Add Glossary Entry</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input placeholder="ខ្មែរ (Khmer)" className="font-khmer" value={newGlossary.khmer_term} onChange={e => setNewGlossary(g => ({ ...g, khmer_term: e.target.value }))} />
                <Input placeholder="English" value={newGlossary.english_translation} onChange={e => setNewGlossary(g => ({ ...g, english_translation: e.target.value }))} />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={newGlossary.never_translate}
                    onCheckedChange={v => setNewGlossary(g => ({ ...g, never_translate: v }))}
                  />
                  <Label className="text-xs text-muted-foreground">Never translate (preserve exactly)</Label>
                </div>
                <Button onClick={() => addGlossaryEntry.mutate()} disabled={!newGlossary.khmer_term || !newGlossary.english_translation} size="sm">
                  <Plus className="w-3 h-3 mr-1" /> Add
                </Button>
              </div>
            </CardContent>
          </Card>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-khmer">ខ្មែរ</TableHead>
                <TableHead>English</TableHead>
                <TableHead className="w-24">Protect</TableHead>
                <TableHead className="w-20"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {glossary.map(g => (
                <TableRow key={g.id}>
                  {editingId === g.id ? (
                    <>
                      <TableCell>
                        <Input
                          className="font-khmer h-8 text-sm"
                          value={editRow.khmer_term}
                          onChange={e => setEditRow(r => ({ ...r, khmer_term: e.target.value }))}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 text-sm"
                          value={editRow.english_translation}
                          onChange={e => setEditRow(r => ({ ...r, english_translation: e.target.value }))}
                        />
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={editRow.never_translate}
                          onCheckedChange={v => setEditRow(r => ({ ...r, never_translate: v }))}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => updateGlossaryEntry.mutate()}>
                            <Check className="w-3 h-3 text-primary" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingId(null)}>
                            <X className="w-3 h-3 text-muted-foreground" />
                          </Button>
                        </div>
                      </TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell className="font-khmer">{g.khmer_term}</TableCell>
                      <TableCell>{g.english_translation}</TableCell>
                      <TableCell>
                        {g.never_translate && (
                          <Badge variant="secondary" className="text-[10px]">🔒 Keep</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(g)}>
                            <Pencil className="w-3 h-3" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => deleteGlossaryEntry.mutate(g.id)}>
                            <Trash2 className="w-3 h-3 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="team" className="space-y-4 mt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User ID</TableHead>
                <TableHead>Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map(m => (
                <TableRow key={m.id}>
                  <TableCell className="text-xs font-mono">{m.user_id}</TableCell>
                  <TableCell><span className="capitalize">{m.role}</span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
      </Tabs>
    </div>
  );
}
