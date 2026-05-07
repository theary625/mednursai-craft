import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { MODES, type Mode } from '@/types/wizard';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarFooter, useSidebar,
} from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import {
  Megaphone, Zap, FileText, Mail, Image, Video, Heart, BookOpen, Languages,
  Headphones, Library, Settings, Wand2,
} from 'lucide-react';

const iconMap: Record<string, React.ElementType> = {
  Megaphone, Zap, FileText, Mail, Image, Video, Heart, BookOpen, Languages, Headphones, Wand2,
};

interface Props {
  currentMode: Mode;
  onModeChange: (mode: Mode) => void;
}

export default function AppSidebar({ currentMode, onModeChange }: Props) {
  const { t } = useLanguage();
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';
  const location = useLocation();

  return (
    <Sidebar collapsible="icon" className="border-r">
      <SidebarContent>
        <div className="p-4">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <span className="text-primary-foreground text-sm font-bold">M</span>
              </div>
              <div>
                <p className="text-sm font-bold text-foreground font-english">MednurseAI</p>
                <p className="text-[10px] text-muted-foreground">Studio</p>
              </div>
            </div>
          )}
          {collapsed && (
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center mx-auto">
              <span className="text-primary-foreground text-sm font-bold">M</span>
            </div>
          )}
        </div>

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs">{!collapsed ? 'Modes' : ''}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {MODES.map(m => {
                const Icon = iconMap[m.icon] || FileText;
                const isActive = (m.key === 'marketing' && location.pathname === '/modes/marketing') ||
                  (m.key === 'longform' && location.pathname === '/modes/long-form-writing') ||
                  (m.key === 'text-to-image' && location.pathname === '/modes/text-to-image') ||
                  (m.key === 'prompt-engineer' && location.pathname === '/modes/prompt-engineer') ||
                  (m.key !== 'marketing' && m.key !== 'longform' && m.key !== 'text-to-image' && m.key !== 'prompt-engineer' && location.pathname === '/' && currentMode === m.key);
                return (
                  <SidebarMenuItem key={m.key}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => onModeChange(m.key)}
                      className="cursor-pointer"
                    >
                      <Icon className="w-4 h-4" />
                      {!collapsed && <span className="text-sm">{t(`mode.${m.key}`)}</span>}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <Separator className="mx-3" />

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location.pathname === '/library'}>
                  <NavLink to="/library" className="flex items-center gap-2">
                    <Library className="w-4 h-4" />
                    {!collapsed && <span className="text-sm">{t('nav.library')}</span>}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location.pathname.startsWith('/settings')}>
                  <NavLink to="/settings/profile" className="flex items-center gap-2">
                    <Settings className="w-4 h-4" />
                    {!collapsed && <span className="text-sm">{t('nav.settings')}</span>}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
