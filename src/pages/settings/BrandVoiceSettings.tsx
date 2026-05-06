import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Star, Loader2 } from 'lucide-react';

interface PresetForm {
  name: string;
  description: string;
  tone_guidance: string;
  example_phrases: string;
  things_to_avoid: string;
  role_guidance: string;
}

const emptyForm: PresetForm = {
  name: '',
  description: '',
  tone_guidance: '',
  example_phrases: '',
  things_to_avoid: '',
  role_guidance: '',
};

export default function BrandVoiceSettings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<PresetForm>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('current_team_id').eq('user_id', user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  const teamId = profile?.current_team_id;

  const { data: presets = [], isLoading } = useQuery({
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

  const openNew = () => {
    setEditId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (p: typeof presets[0]) => {
    setEditId(p.id);
    setForm({
      name: p.name,
      description: p.description || '',
      tone_guidance: p.tone_guidance || '',
      example_phrases: (p.example_phrases || []).join('\n'),
      things_to_avoid: p.things_to_avoid || '',
      role_guidance: p.role_guidance || '',
    });
    setShowForm(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const phrases = form.example_phrases.split('\n').map(s => s.trim()).filter(Boolean);
      const payload = {
        team_id: teamId!,
        name: form.name.trim(),
        description: form.description.trim() || null,
        tone_guidance: form.tone_guidance.trim() || null,
        example_phrases: phrases,
        things_to_avoid: form.things_to_avoid.trim() || null,
        role_guidance: form.role_guidance.trim() || null,
      };
      if (editId) {
        const { error } = await supabase.from('brand_presets').update(payload).eq('id', editId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('brand_presets').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brand_presets'] });
      setShowForm(false);
      toast.success(editId ? 'Preset updated' : 'Preset created');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const target = presets.find(p => p.id === id);
      if (target?.is_default) {
        throw new Error('Cannot delete the default preset. Set another as default first.');
      }
      const { error } = await supabase.from('brand_presets').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brand_presets'] });
      setDeleteTarget(null);
      toast.success('Preset deleted');
    },
    onError: (err: any) => {
      toast.error(err.message);
      setDeleteTarget(null);
    },
  });

  const toggleDefault = useMutation({
    mutationFn: async (id: string) => {
      // Clear existing default
      await supabase.from('brand_presets').update({ is_default: false }).eq('team_id', teamId!);
      // Set new default
      const { error } = await supabase.from('brand_presets').update({ is_default: true }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brand_presets'] });
      toast.success('Default preset updated');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const updateField = (key: keyof PresetForm, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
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
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Brand Voice Presets</h3>
        <Button size="sm" onClick={openNew}>
          <Plus className="w-3 h-3 mr-1" /> New Preset
        </Button>
      </div>

      <div className="space-y-3">
        {presets.map(p => (
          <Card key={p.id} className="group">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-medium text-sm">{p.name}</h4>
                    {p.is_default && (
                      <Badge className="text-[10px] bg-amber-500/10 text-amber-600 border-amber-500/30">Default</Badge>
                    )}
                  </div>
                  {p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}
                  {p.tone_guidance && (
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      <span className="font-medium">Tone:</span> {p.tone_guidance}
                    </p>
                  )}
                  {p.example_phrases && p.example_phrases.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {p.example_phrases.slice(0, 3).map((ph: string, i: number) => (
                        <Badge key={i} variant="outline" className="text-[10px]">"{ph}"</Badge>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    title="Set as default"
                    onClick={() => toggleDefault.mutate(p.id)}
                  >
                    <Star className={`w-3.5 h-3.5 ${p.is_default ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground'}`} />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(p)}>
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setDeleteTarget(p.id)}>
                    <Trash2 className="w-3.5 h-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {presets.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">No presets yet. Create your first one.</p>
        )}
      </div>

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit Preset' : 'New Brand Voice Preset'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name *</Label>
              <Input value={form.name} onChange={e => updateField('name', e.target.value)} placeholder="e.g. Mednurse Compassionate" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={form.description} onChange={e => updateField('description', e.target.value)} placeholder="Short summary of this voice" />
            </div>
            <div className="space-y-2">
              <Label>Tone guidance</Label>
              <Textarea value={form.tone_guidance} onChange={e => updateField('tone_guidance', e.target.value)} placeholder="Describe the tone and style..." className="min-h-[80px]" />
            </div>
            <div className="space-y-2">
              <Label>Example phrases (one per line)</Label>
              <Textarea value={form.example_phrases} onChange={e => updateField('example_phrases', e.target.value)} placeholder="evidence-based practice&#10;clinical best practice" className="min-h-[80px]" />
            </div>
            <div className="space-y-2">
              <Label>Things to avoid</Label>
              <Textarea value={form.things_to_avoid} onChange={e => updateField('things_to_avoid', e.target.value)} placeholder="Slang, exaggeration..." className="min-h-[60px]" />
            </div>
            <div className="space-y-2">
              <Label>Role guidance</Label>
              <Textarea value={form.role_guidance} onChange={e => updateField('role_guidance', e.target.value)} placeholder="Senior clinical educator with 15+ years' experience" className="min-h-[60px]" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={!form.name.trim() || saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editId ? 'Save changes' : 'Create preset'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete preset?</AlertDialogTitle>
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
