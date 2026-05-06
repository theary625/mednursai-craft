import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { UserPlus, Copy, Trash2, Shield, Crown, User, Loader2 } from 'lucide-react';

const ROLE_ORDER: Record<string, number> = { owner: 0, admin: 1, member: 2 };
const ROLE_ICONS: Record<string, React.ElementType> = { owner: Crown, admin: Shield, member: User };

export default function TeamSettings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [inviteRole, setInviteRole] = useState('member');
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('current_team_id').eq('user_id', user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  const teamId = profile?.current_team_id;

  // Fetch team members with their profiles
  const { data: members = [], isLoading } = useQuery({
    queryKey: ['team_members_full', teamId],
    queryFn: async () => {
      const { data: memberRows } = await supabase
        .from('team_members')
        .select('*')
        .eq('team_id', teamId!);
      if (!memberRows) return [];

      // Fetch profiles for each member
      const userIds = memberRows.map(m => m.user_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url')
        .in('user_id', userIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      return memberRows.map(m => ({
        ...m,
        full_name: profileMap.get(m.user_id)?.full_name || '',
        avatar_url: profileMap.get(m.user_id)?.avatar_url || '',
      })).sort((a, b) => (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9) || a.full_name.localeCompare(b.full_name));
    },
    enabled: !!teamId,
  });

  const myRole = members.find(m => m.user_id === user?.id)?.role || 'member';
  const isOwnerOrAdmin = myRole === 'owner' || myRole === 'admin';

  const generateInvite = useMutation({
    mutationFn: async () => {
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const { error } = await supabase.from('team_invites').insert({
        team_id: teamId!,
        code,
        role_to_assign: inviteRole,
        expires_at: expiresAt,
        created_by: user!.id,
      });
      if (error) throw error;
      return code;
    },
    onSuccess: (code) => {
      setInviteCode(code);
      toast.success('Invite code generated');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const copyInviteLink = () => {
    if (!inviteCode) return;
    const url = `${window.location.origin}/join/${inviteCode}`;
    navigator.clipboard.writeText(url);
    toast.success('Invite link copied!');
  };

  const changeRole = useMutation({
    mutationFn: async ({ memberId, newRole }: { memberId: string; newRole: string }) => {
      const target = members.find(m => m.id === memberId);
      if (!target) throw new Error('Member not found');
      if (target.role === 'owner' && myRole !== 'owner') throw new Error('Only the owner can transfer ownership');
      if (newRole === 'owner') {
        // Transfer ownership: demote current owner, promote target
        await supabase.from('team_members').update({ role: 'admin' }).eq('team_id', teamId!).eq('user_id', user!.id);
        const { error } = await supabase.from('team_members').update({ role: 'owner' }).eq('id', memberId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('team_members').update({ role: newRole }).eq('id', memberId);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team_members_full'] });
      toast.success('Role updated');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const removeMember = useMutation({
    mutationFn: async (memberId: string) => {
      const target = members.find(m => m.id === memberId);
      if (target?.role === 'owner') throw new Error('Cannot remove the team owner');
      const { error } = await supabase.from('team_members').delete().eq('id', memberId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team_members_full'] });
      setRemoveTarget(null);
      toast.success('Member removed');
    },
    onError: (err: any) => {
      toast.error(err.message);
      setRemoveTarget(null);
    },
  });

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
        <h3 className="text-lg font-semibold">Team Members</h3>
        {isOwnerOrAdmin && (
          <Button size="sm" onClick={() => { setInviteCode(null); setInviteRole('member'); setShowInviteDialog(true); }}>
            <UserPlus className="w-3 h-3 mr-1" /> Invite Member
          </Button>
        )}
      </div>

      <div className="space-y-2">
        {members.map(m => {
          const RoleIcon = ROLE_ICONS[m.role] || User;
          const isMe = m.user_id === user?.id;
          const canManage = isOwnerOrAdmin && !isMe && m.role !== 'owner';
          const canTransferOwnership = myRole === 'owner' && !isMe;

          return (
            <Card key={m.id}>
              <CardContent className="p-3 flex items-center gap-3">
                <Avatar className="w-9 h-9">
                  <AvatarImage src={m.avatar_url || undefined} />
                  <AvatarFallback className="text-xs">{(m.full_name || '?')[0].toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {m.full_name || 'Unnamed'} {isMe && <span className="text-muted-foreground">(you)</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {(canManage || canTransferOwnership) ? (
                    <Select
                      value={m.role}
                      onValueChange={newRole => changeRole.mutate({ memberId: m.id, newRole })}
                    >
                      <SelectTrigger className="h-7 w-24 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {canTransferOwnership && <SelectItem value="owner">Owner</SelectItem>}
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="member">Member</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant="secondary" className="text-xs gap-1 capitalize">
                      <RoleIcon className="w-3 h-3" /> {m.role}
                    </Badge>
                  )}
                  {canManage && (
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setRemoveTarget(m.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-destructive" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Invite Dialog */}
      <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite a team member</DialogTitle>
          </DialogHeader>
          {inviteCode ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Share this link with the person you want to invite. It expires in 7 days.</p>
              <div className="flex gap-2">
                <Input value={`${window.location.origin}/join/${inviteCode}`} readOnly className="font-mono text-xs" />
                <Button size="sm" variant="outline" onClick={copyInviteLink}>
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Code: <span className="font-mono font-bold">{inviteCode}</span> · Role: <span className="capitalize">{inviteRole}</span>
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Role to assign</Label>
                <Select value={inviteRole} onValueChange={setInviteRole}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowInviteDialog(false)}>
              {inviteCode ? 'Done' : 'Cancel'}
            </Button>
            {!inviteCode && (
              <Button onClick={() => generateInvite.mutate()} disabled={generateInvite.isPending}>
                {generateInvite.isPending ? 'Generating...' : 'Generate Invite Code'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Confirmation */}
      <AlertDialog open={!!removeTarget} onOpenChange={() => setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove team member?</AlertDialogTitle>
            <AlertDialogDescription>
              They will lose access to this team. Their saved prompts will remain.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => removeTarget && removeMember.mutate(removeTarget)}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// Need Label for the invite dialog
import { Label } from '@/components/ui/label';
