import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Baby as BabyIcon,
  ClipboardCheck,
  Droplets,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldAlert,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { StatusBadge } from './UI';

export const AppLayout: React.FC = () => {
  const { user, isAdmin, isNurse, isApprovedNurse, logout } = useAuth();
  const { t, toggleLang } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: t('nav.overview'), icon: LayoutDashboard, end: true },
    { to: '/babies', label: t('nav.babies'), icon: BabyIcon },
    { to: '/ebm-inventory', label: t('nav.inventory'), icon: Droplets },
    { to: '/verifications', label: t('nav.verifications'), icon: ClipboardCheck },
    ...(isAdmin ? [{ to: '/admin/users', label: t('nav.adminUsers'), icon: Users }] : []),
    { to: '/profile', label: t('nav.profile'), icon: UserCircle2 },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const roleBadgeVariant =
    user?.role === 'Admin' ? 'indigo' : user?.role === 'Nurse' ? 'teal' : 'slate';
  const roleLabel = user?.role ? t(`role.${user.role}`) : '';

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
        <Link to="/" className="flex items-center gap-3" onClick={() => setMobileMenuOpen(false)}>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight text-white">
              {t('brand.name')}
            </span>
            <span className="font-arabic block text-xs text-teal-300">{t('brand.subtitle')}</span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label={t('common.close')}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-slate-800 p-4">
        <button
          type="button"
          onClick={toggleLang}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs font-semibold text-teal-300 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <Globe className="h-3.5 w-3.5" />
          {t('common.switchLang')}
        </button>

        <div className="rounded-xl bg-slate-800/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {user?.first_name || user?.last_name
                  ? `${user.first_name} ${user.last_name}`.trim()
                  : user?.username}
              </p>
              <p className="truncate text-xs text-slate-400">{user?.email}</p>
            </div>
            <StatusBadge label={roleLabel} variant={roleBadgeVariant} />
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('common.signOut')}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar (RTL/LTR aware via inset-y-0 start-0) */}
      <aside className="no-print hidden w-68 shrink-0 lg:fixed lg:inset-y-0 lg:start-0 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col lg:ps-68">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-slate-900">{t('brand.name')}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-slate-50"
            >
              <Globe className="h-3.5 w-3.5" />
              {t('common.switchLang')}
            </button>
            <StatusBadge label={roleLabel} variant={roleBadgeVariant} />
          </div>
        </header>

        {isNurse && !isApprovedNurse && (
          <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:px-8">
            <div className="mx-auto flex max-w-7xl items-center gap-2.5">
              <ShieldAlert className="h-4.5 w-4.5 shrink-0 text-amber-700" />
              <p>
                <strong>{t('layout.pendingNurseTitle')}</strong> {t('layout.pendingNurseBody')}
              </p>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
