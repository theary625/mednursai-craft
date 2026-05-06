import { NavLink, Outlet, useLocation, Navigate } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { User, Palette, BookOpen, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

const tabs = [
  { path: '/settings/profile', labelKey: 'settings.profile', icon: User },
  { path: '/settings/brand-voice', labelKey: 'settings.brandVoice', icon: Palette },
  { path: '/settings/glossary', labelKey: 'settings.glossary', icon: BookOpen },
  { path: '/settings/team', labelKey: 'settings.team', icon: Users },
];

export default function SettingsLayout() {
  const { t } = useLanguage();
  const location = useLocation();

  // Redirect bare /settings to /settings/profile
  if (location.pathname === '/settings') {
    return <Navigate to="/settings/profile" replace />;
  }

  return (
    <div className="p-4 md:p-6 h-full flex flex-col">
      <h2 className="text-xl font-semibold mb-4">{t('settings.title')}</h2>

      <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
        {/* Sub-nav: horizontal tabs on mobile, vertical sidebar on desktop */}
        <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible md:w-48 shrink-0">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = location.pathname === tab.path;
            return (
              <NavLink
                key={tab.path}
                to={tab.path}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t(tab.labelKey)}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Active sub-page */}
        <div className="flex-1 min-w-0 overflow-y-auto">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
