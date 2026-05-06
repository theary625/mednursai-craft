import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Plus, Trash2, Search, Loader2, Check, X } from 'lucide-react';

interface GlossaryEntry {
  id: string;
  khmer_term: string;
  english_translation: string;
  never_translate: boolean;
  team_id: string;
  created_at: string;
}

export default function GlossarySettings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [editingCell, setEditingCell] = useState<{ id: string; field: 'khmer_term' | 'english_translation' } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [newRow, setNewRow] = useState<{ khmer_term: string; english_translation: string } | null>(null);
  const editRef = useRef<HTMLInputElement>(null);

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('current_team_id').eq('user_id', user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  const teamId = profile?.current_team_id;

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['glossary', teamId],
    queryFn: async () => {
      const { data } = await supabase
        .from('glossary')
        .select('*')
        .eq('team_id', teamId!)
        .order('khmer_term');
      return (data || []) as GlossaryEntry[];
    },
    enabled: !!teamId,
  });

  const filtered = useMemo(() => {
    if (!search.trim()) return entries;
    const q = search.toLowerCase();
    return entries.filter(e =>
      e.khmer_term.toLowerCase().includes(q) || e.english_translation.toLowerCase().includes(q)
    );
  }, [entries, search]);

  useEffect(() => {
    if (editingCell && editRef.current) editRef.current.focus();
  }, [editingCell]);

  const updateMutation = useMutation({
    mutationFn: async ({ id, field, value }: { id: string; field: string; value: any }) => {
      const payload: Record<string, any> = { [field]: value };
      const { error } = await supabase.from('glossary').update(payload as any).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['glossary'] });
      setEditingCell(null);
      toast.success('Updated');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const insertMutation = useMutation({
    mutationFn: async (row: { khmer_term: string; english_translation: string }) => {
      if (!row.khmer_term.trim() || !row.english_translation.trim()) throw new Error('Both fields are required');
      const { error } = await supabase.from('glossary').insert({
        team_id: teamId!,
        khmer_term: row.khmer_term.trim(),
        english_translation: row.english_translation.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['glossary'] });
      setNewRow(null);
      toast.success('Term added');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('glossary').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['glossary'] });
      setDeleteTarget(null);
      toast.success('Term deleted');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const startEdit = (id: string, field: 'khmer_term' | 'english_translation', currentValue: string) => {
    setEditingCell({ id, field });
    setEditValue(currentValue);
  };

  const commitEdit = () => {
    if (!editingCell) return;
    const trimmed = editValue.trim();
    if (!trimmed) {
      toast.error('Value cannot be empty');
      return;
    }
    updateMutation.mutate({ id: editingCell.id, field: editingCell.field, value: trimmed });
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setEditValue('');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 className="text-lg font-semibold">Glossary</h3>
        <Button size="sm" onClick={() => setNewRow({ khmer_term: '', english_translation: '' })}>
          <Plus className="w-3 h-3 mr-1" /> Add term
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search Khmer or English..."
          className="pl-9"
        />
      </div>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40%]">Khmer term</TableHead>
              <TableHead className="w-[40%]">English translation</TableHead>
              <TableHead className="w-[10%] text-center">Keep as-is</TableHead>
              <TableHead className="w-[10%]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {newRow && (
              <TableRow className="bg-primary/5">
                <TableCell>
                  <Input
                    value={newRow.khmer_term}
                    onChange={e => setNewRow(prev => prev ? { ...prev, khmer_term: e.target.value } : null)}
                    placeholder="ពាក្យខ្មែរ"
                    className="font-khmer h-8 text-sm"
                    autoFocus
                  />
                </TableCell>
                <TableCell>
                  <Input
                    value={newRow.english_translation}
                    onChange={e => setNewRow(prev => prev ? { ...prev, english_translation: e.target.value } : null)}
                    placeholder="English translation"
                    className="h-8 text-sm"
                  />
                </TableCell>
                <TableCell />
                <TableCell>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => insertMutation.mutate(newRow)}
                      disabled={insertMutation.isPending}
                    >
                      <Check className="w-3.5 h-3.5 text-green-600" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setNewRow(null)}>
                      <X className="w-3.5 h-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
            {filtered.map(entry => (
              <TableRow key={entry.id}>
                <TableCell
                  className="cursor-pointer font-khmer"
                  onClick={() => startEdit(entry.id, 'khmer_term', entry.khmer_term)}
                >
                  {editingCell?.id === entry.id && editingCell.field === 'khmer_term' ? (
                    <Input
                      ref={editRef}
                      value={editValue}
                      onChange={e => setEditValue(e.target.value)}
                      onBlur={commitEdit}
                      onKeyDown={e => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') cancelEdit(); }}
                      className="h-7 text-sm font-khmer"
                    />
                  ) : (
                    <span className="text-sm">{entry.khmer_term}</span>
                  )}
                </TableCell>
                <TableCell
                  className="cursor-pointer"
                  onClick={() => startEdit(entry.id, 'english_translation', entry.english_translation)}
                >
                  {editingCell?.id === entry.id && editingCell.field === 'english_translation' ? (
                    <Input
                      ref={editRef}
                      value={editValue}
                      onChange={e => setEditValue(e.target.value)}
                      onBlur={commitEdit}
                      onKeyDown={e => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') cancelEdit(); }}
                      className="h-7 text-sm"
                    />
                  ) : (
                    <span className="text-sm">{entry.english_translation}</span>
                  )}
                </TableCell>
                <TableCell className="text-center">
                  <Checkbox
                    checked={entry.never_translate}
                    onCheckedChange={(checked) =>
                      updateMutation.mutate({ id: entry.id, field: 'never_translate', value: !!checked })
                    }
                  />
                </TableCell>
                <TableCell>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setDeleteTarget(entry.id)}>
                    <Trash2 className="w-3.5 h-3.5 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && !newRow && (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-muted-foreground text-sm">
                  {search ? 'No matching terms' : 'No glossary entries yet. Add your first term.'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        {entries.length} term{entries.length !== 1 ? 's' : ''} total
      </p>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete glossary term?</AlertDialogTitle>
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
