import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  FileSliders,
  Image as ImageIcon,
  LogOut,
  Shield,
  Users,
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

type TabKey = 'analytics' | 'applicants' | 'form' | 'logo' | 'admins';

export function AdminDashboardPage() {
  const { adminSession, logoutAdmin, hasPermission } = useAuth();
  const navigate = useNavigate();

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [fields, setFields] = useState<FormField[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const navItems: {
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    perm: AdminPermission;
  }[] = [
    { key: 'analytics', label: 'Analytics', icon: BarChart3, perm: 'view_analytics' },
    { key: 'applicants', label: 'လျှောက်ထားသူများ', icon: Users, perm: 'view_applications' },
    { key: 'form', label: 'Form ပြင်ဆင်ရန်', icon: FileSliders, perm: 'manage_form_fields' },
    { key: 'logo', label: 'Logo & ဆက်တင်', icon: ImageIcon, perm: 'manage_logo' },
    { key: 'admins', label: 'Admins & RBAC', icon: Shield, perm: 'manage_admins' },
  ];

  const allowedNav = navItems.filter((item) => hasPermission(item.perm));
  const [activeTab, setActiveTab] = useState<TabKey>(
    () => allowedNav[0]?.key || 'applicants'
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

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-sm font-bold tracking-tight text-black hover:opacity-70"
            >
              မြန်မာ ဘာဘာ အကယ်ဒမီ
            </Link>
            <span className="rounded-full bg-black px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
              {adminSession.role === 'super_admin' ? 'Super Admin' : 'Admin'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-neutral-600 sm:inline">
              {adminSession.displayName}
            </span>
            <button
              onClick={() => {
                logoutAdmin();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold text-black hover:border-black cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>ထွက်မည်</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        {/* Sidebar Navigation */}
        <aside className="w-full shrink-0 lg:w-56">
          <nav className="flex flex-row gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
            {allowedNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-black text-white'
                      : 'text-neutral-700 hover:bg-neutral-100 hover:text-black'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Tab View */}
        <main className="min-w-0 flex-1">
          {allowedNav.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200 p-10 text-center text-sm text-neutral-600">
              သင့်အကောင့်တွင် Permission မသတ်မှတ်ရသေးပါ။ Super Admin ထံ ဆက်သွယ်ပါ။
            </div>
          ) : (
            <>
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
            </>
          )}
        </main>
      </div>
    </div>
  );
}
