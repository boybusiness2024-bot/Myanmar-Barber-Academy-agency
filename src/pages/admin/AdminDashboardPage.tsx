import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  FileSliders,
  Image as ImageIcon,
  LogOut,
  Menu,
  Shield,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  DEFAULT_SITE_SETTINGS,
  subscribeAllApplications,
  subscribeFormFields,
  subscribeSiteSettings,
} from '../../lib/store';
import type {
  AdminPermission,
  ApplicationRecord,
  FormField,
  SiteSettings,
} from '../../types';
import { AnalyticsTab } from '../../components/admin/AnalyticsTab';
import { ApplicantsTab } from '../../components/admin/ApplicantsTab';
import { FormBuilderTab } from '../../components/admin/FormBuilderTab';
import { LogoSettingsTab } from '../../components/admin/LogoSettingsTab';
import { AdminsRbacTab } from '../../components/admin/AdminsRbacTab';
import { AdminProfileTab } from '../../components/admin/AdminProfileTab';

type TabKey = 'analytics' | 'applicants' | 'form' | 'logo' | 'admins' | 'profile';

export function AdminDashboardPage() {
  const { adminSession, loading: authLoading, logoutAdmin, hasPermission } = useAuth();
  const navigate = useNavigate();

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [dataError, setDataError] = useState('');
  const [fields, setFields] = useState<FormField[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: {
    key: TabKey;
    label: string;
    group: 'Management' | 'Configuration' | 'Account';
    icon: React.ComponentType<{ className?: string }>;
    perm?: AdminPermission;
  }[] = [
    { key: 'analytics', label: 'Analytics & Reports', group: 'Management', icon: BarChart3, perm: 'view_analytics' },
    { key: 'applicants', label: 'Applicants Directory', group: 'Management', icon: Users, perm: 'view_applications' },
    { key: 'form', label: 'Form Builder', group: 'Configuration', icon: FileSliders, perm: 'manage_form_fields' },
    { key: 'logo', label: 'Logo & Branding', group: 'Configuration', icon: ImageIcon, perm: 'manage_logo' },
    { key: 'admins', label: 'Admins & Permissions', group: 'Configuration', icon: Shield, perm: 'manage_admins' },
    { key: 'profile', label: 'My Profile & Password', group: 'Account', icon: UserIcon },
  ];

  const allowedNav = navItems.filter(
    (item) => !item.perm || hasPermission(item.perm)
  );
  const [activeTab, setActiveTab] = useState<TabKey>(
    () => allowedNav[0]?.key || 'profile'
  );

  useEffect(() => {
    if (!authLoading && !adminSession) {
      navigate('/admin/login', { replace: true });
    }
  }, [authLoading, adminSession, navigate]);

  useEffect(() => {
    if (allowedNav.length > 0 && !allowedNav.some((i) => i.key === activeTab)) {
      setActiveTab(allowedNav[0].key);
    }
  }, [allowedNav, activeTab]);

  useEffect(() => {
    if (authLoading || !adminSession) return;
    setDataError('');
    const unsubApps = subscribeAllApplications(
      (list) => {
        setApplications(list);
        setDataError('');
      },
      () => {
        setDataError(
          'Unable to load records right now. Please sign out and sign in again with your appointed Admin Gmail, or verify permissions with the Super Admin.'
        );
      }
    );
    const unsubFields = subscribeFormFields(setFields);
    const unsubSettings = subscribeSiteSettings(setSettings);
    return () => {
      unsubApps();
      unsubFields();
      unsubSettings();
    };
  }, [authLoading, adminSession]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm font-medium text-neutral-500">
        Loading...
      </div>
    );
  }

  if (!adminSession) return null;

  const activeNavMeta = allowedNav.find((i) => i.key === activeTab);
  const groups: ('Management' | 'Configuration' | 'Account')[] = [
    'Management',
    'Configuration',
    'Account',
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-white">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Brand Header */}
        <div className="shrink-0 border-b border-neutral-200/80 px-5 py-4">
          <div className="text-sm font-extrabold tracking-tight text-black">
            Myanmar Barber Academy
          </div>
          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-black px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            {adminSession.role === 'super_admin' ? 'Super Admin' : 'Admin'}
          </div>
        </div>

        {/* Grouped Left Navigation (independently scrollable if needed) */}
        <nav className="flex-1 space-y-5 overflow-y-auto p-3.5">
          {groups.map((groupName) => {
            const items = allowedNav.filter((i) => i.group === groupName);
            if (items.length === 0) return null;
            return (
              <div key={groupName}>
                <div className="px-3 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                  {groupName}
                </div>
                <div className="mt-1.5 space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        onClick={() => {
                          setActiveTab(item.key);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-black text-white shadow-xs'
                            : 'text-neutral-700 hover:bg-neutral-100 hover:text-black'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Fixed Bottom Account Controls */}
      <div className="shrink-0 border-t border-neutral-200/80 p-3.5 space-y-2.5 bg-white">
        <div className="flex items-center gap-3 rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-neutral-200 bg-white">
            {adminSession.photoUrl ? (
              <img
                src={adminSession.photoUrl}
                alt={adminSession.displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserIcon className="h-4 w-4 text-neutral-500" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-black">
              {adminSession.displayName}
            </div>
            <div className="truncate text-[10px] text-neutral-500">
              {adminSession.email || adminSession.username}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-black hover:border-black transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Website</span>
          </Link>
          <button
            onClick={() => {
              logoutAdmin();
              navigate('/');
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-black hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  // Applicants tab manages its own internal fixed toolbar + scrollable cards pane
  const isFullHeightPane = activeTab === 'applicants';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-neutral-50/60 text-black">
      {/* Fixed Left Sidebar (Desktop) */}
      <aside className="hidden h-full w-64 shrink-0 border-r border-neutral-200/90 bg-white lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile & Tablet Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3.5 rounded-full p-2 text-neutral-500 hover:bg-neutral-100 hover:text-black cursor-pointer"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Right Workspace Column — Independently Scrollable Sections */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar (Mobile & Tablet Navigation + Desktop Slim Context Bar) */}
        <header className="flex shrink-0 items-center justify-between border-b border-neutral-200/80 bg-white px-4 py-3 sm:px-6 lg:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-neutral-300 bg-white p-2 text-black hover:border-black cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold text-black">
                {activeNavMeta?.label || 'Admin Panel'}
              </div>
              <div className="text-[10px] font-medium text-neutral-500">
                Myanmar Barber Academy
              </div>
            </div>
          </div>
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-black hover:border-black"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </Link>
        </header>

        {/* Independent Scroll Container for Active Tab */}
        <main
          className={`min-h-0 flex-1 ${
            isFullHeightPane
              ? 'flex flex-col overflow-hidden px-4 py-4 sm:px-6 sm:py-5 lg:px-8'
              : 'overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7'
          }`}
        >
          <div
            className={`mx-auto w-full max-w-6xl ${
              isFullHeightPane ? 'flex min-h-0 flex-1 flex-col' : ''
            }`}
          >
            {dataError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {dataError}
              </div>
            )}
            {activeTab === 'analytics' && hasPermission('view_analytics') && (
              <AnalyticsTab applications={applications} />
            )}
            {activeTab === 'applicants' && hasPermission('view_applications') && (
              <ApplicantsTab applications={applications} />
            )}
            {activeTab === 'form' && hasPermission('manage_form_fields') && (
              <FormBuilderTab fields={fields} />
            )}
            {activeTab === 'logo' && hasPermission('manage_logo') && (
              <LogoSettingsTab settings={settings} />
            )}
            {activeTab === 'admins' && hasPermission('manage_admins') && (
              <AdminsRbacTab />
            )}
            {activeTab === 'profile' && <AdminProfileTab />}
          </div>
        </main>
      </div>
    </div>
  );
}
