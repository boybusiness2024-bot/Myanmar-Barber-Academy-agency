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
  const { adminSession, logoutAdmin, hasPermission } = useAuth();
  const navigate = useNavigate();

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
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
    if (!adminSession) {
      navigate('/admin/login', { replace: true });
    }
  }, [adminSession, navigate]);

  useEffect(() => {
    if (allowedNav.length > 0 && !allowedNav.some((i) => i.key === activeTab)) {
      setActiveTab(allowedNav[0].key);
    }
  }, [allowedNav, activeTab]);

  useEffect(() => {
    if (!adminSession) return;
    const unsubApps = subscribeAllApplications(setApplications);
    const unsubFields = subscribeFormFields(setFields);
    const unsubSettings = subscribeSiteSettings(setSettings);
    return () => {
      unsubApps();
      unsubFields();
      unsubSettings();
    };
  }, [adminSession]);

  if (!adminSession) return null;

  const groups: ('Management' | 'Configuration' | 'Account')[] = [
    'Management',
    'Configuration',
    'Account',
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand Header */}
        <div className="border-b border-neutral-200 px-5 py-5">
          <div className="text-sm font-extrabold tracking-tight text-black">
            Myanmar Barber Academy
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-black px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            {adminSession.role === 'super_admin' ? 'Super Admin' : 'Admin'}
          </div>
        </div>

        {/* Grouped Left Navigation */}
        <nav className="space-y-5 p-4">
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
                            ? 'bg-black text-white shadow-sm'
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

      {/* Bottom Account & Return Controls */}
      <div className="border-t border-neutral-200 p-4 space-y-2.5">
        <div className="flex items-center gap-3 rounded-xl bg-neutral-50 px-3 py-2.5">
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

  return (
    <div className="flex min-h-screen bg-white text-black">
      {/* Fixed Left Sidebar (Desktop) */}
      <aside className="hidden w-64 shrink-0 border-r border-neutral-200 bg-white lg:block sticky top-0 h-screen overflow-y-auto">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-full p-2 text-neutral-500 hover:bg-neutral-100 hover:text-black cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-neutral-300 p-2 text-black hover:border-black cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold text-black">Admin Panel</span>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-black"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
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
        </main>
      </div>
    </div>
  );
}
