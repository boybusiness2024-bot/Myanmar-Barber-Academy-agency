import React, { useEffect, useState } from 'react';
import { Check, Loader2, Shield, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { generateId } from '../../lib/crypto';
import {
  createAdminAccount,
  deleteAdminAccount,
  subscribeAdmins,
  updateAdminAccount,
} from '../../lib/store';
import {
  ALL_ADMIN_PERMISSIONS,
  type AdminAccount,
  type AdminPermission,
} from '../../types';

export function AdminsRbacTab() {
  const { adminSession } = useAuth();
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<AdminPermission[]>([
    'view_applications',
    'approve_applications',
  ]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    return subscribeAdmins(setAdmins);
  }, []);

  const toggleCreatePerm = (perm: AdminPermission) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!username.trim() || !password.trim() || !displayName.trim()) {
      setError('Username, Password နှင့် အမည်တို့ကို ပြည့်စုံစွာ ဖြည့်ပါ။');
      return;
    }
    setCreating(true);
    try {
      await createAdminAccount(
        {
          id: generateId('admin'),
          username: username.trim().toLowerCase(),
          displayName: displayName.trim(),
          email: email.trim().toLowerCase() || undefined,
          role: 'admin',
          permissions: selectedPerms,
          active: true,
          createdAt: new Date().toISOString(),
          createdBy: adminSession?.email || adminSession?.displayName || 'Super Admin',
        },
        password
      );
      setUsername('');
      setPassword('');
      setDisplayName('');
      setEmail('');
      setNotice('Admin အကောင့်အသစ် ဖန်တီးပြီး Permission များ သတ်မှတ်ပြီးပါပြီ။');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin ဖန်တီးမှု မအောင်မြင်ပါ။');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleExistingPerm = async (
    admin: AdminAccount,
    perm: AdminPermission
  ) => {
    const nextPerms = admin.permissions.includes(perm)
      ? admin.permissions.filter((p) => p !== perm)
      : [...admin.permissions, perm];
    await updateAdminAccount(admin.id, { permissions: nextPerms });
  };

  const handleToggleActive = async (admin: AdminAccount) => {
    await updateAdminAccount(admin.id, { active: !admin.active });
  };

  const handleDelete = async (id: string) => {
    await deleteAdminAccount(id);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-[11px] font-semibold text-white">
          <Shield className="h-3 w-3" />
          <span>Super Admin Only</span>
        </div>
        <h2 className="mt-2 text-xl font-bold text-black">
          Admin ခန့်အပ်ခြင်း နှင့် Permission စီမံခန့်ခွဲခြင်း
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Super Admin သည် Full Permission ရှိပြီး အခြား Admin များအား ခန့်အပ်ခြင်းနှင့် လုပ်ပိုင်ခွင့် (Permission) တစ်ခုချင်းစီကို အဖွင့်/အပိတ် သတ်မှတ်ပေးနိုင်ပါသည်။
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-black bg-neutral-50 px-4 py-3 text-xs font-medium text-black">
          <Check className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* Create New Admin Form */}
      <form
        onSubmit={handleCreateAdmin}
        className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-5"
      >
        <h3 className="flex items-center gap-2 text-sm font-bold text-black">
          <UserPlus className="h-4 w-4" />
          <span>Admin အသစ် ခန့်အပ်ရန်</span>
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-neutral-700">
              Admin အမည် (Display Name) *
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="ဥပမာ - HR Admin 1"
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700">
              Login Username *
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ဥပမာ - hr_admin1"
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700">
              Login Password *
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700">
              Gmail (Optional)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gmail.com"
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
        </div>

        {/* Permission Checkboxes */}
        <div>
          <div className="text-xs font-bold text-neutral-700">
            ပေးအပ်မည့် Permission များ ရွေးချယ်ပါ
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ALL_ADMIN_PERMISSIONS.map((p) => {
              const checked = selectedPerms.includes(p.key);
              return (
                <label
                  key={p.key}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                    checked
                      ? 'border-black bg-neutral-50'
                      : 'border-neutral-200 bg-white hover:border-neutral-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCreatePerm(p.key)}
                    className="mt-0.5 h-4 w-4 accent-black"
                  />
                  <div>
                    <div className="text-xs font-semibold text-black">{p.label}</div>
                    <div className="text-[11px] text-neutral-500">{p.description}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center gap-2 rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Admin ခန့်အပ်မည်</span>
        </button>
      </form>

      {/* Existing Admins List */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          ခန့်အပ်ထားသော Admin များ ({admins.length})
        </h3>

        {admins.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 p-8 text-center text-xs text-neutral-500">
            အခြား Admin များ မခန့်အပ်ရသေးပါ။
          </div>
        ) : (
          admins.map((adm) => (
            <div
              key={adm.id}
              className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-black">
                      {adm.displayName}
                    </span>
                    <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-neutral-600">
                      @{adm.username}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        adm.active
                          ? 'bg-black text-white'
                          : 'bg-neutral-200 text-neutral-600'
                      }`}
                    >
                      {adm.active ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  {adm.email && (
                    <div className="mt-0.5 text-xs text-neutral-500">{adm.email}</div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(adm)}
                    className="rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-medium text-black hover:border-black cursor-pointer"
                  >
                    {adm.active ? 'ပိတ်ထားမည်' : 'ပြန်ဖွင့်မည်'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(adm.id)}
                    className="rounded-full border border-neutral-200 p-1.5 text-neutral-500 hover:border-red-600 hover:text-red-600 cursor-pointer"
                    title="Admin ဖျက်မည်"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Live Toggleable Permissions */}
              <div className="flex flex-wrap gap-2 border-t border-neutral-100 pt-3">
                {ALL_ADMIN_PERMISSIONS.map((p) => {
                  const enabled = adm.permissions.includes(p.key);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => handleToggleExistingPerm(adm, p.key)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        enabled
                          ? 'border-black bg-black text-white'
                          : 'border-neutral-200 bg-white text-neutral-500 hover:border-black hover:text-black'
                      }`}
                    >
                      {enabled ? '✓ ' : '+ '}
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
