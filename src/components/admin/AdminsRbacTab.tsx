import React, { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { generateId } from '../../lib/crypto';
import { toSafeErrorMessage } from '../../lib/errors';
import { auth, provisionAdminEmailPasswordAuth } from '../../lib/firebase';
import {
  resetAdminPasswordOnServer,
  sendAdminAppointedEmail,
  sendAdminPasswordResetEmail,
} from '../../lib/r2';
import {
  createAdminAccount,
  deleteAdminAccount,
  subscribeAdmins,
  syncAdminEmailIndex,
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
  // Default: grant ALL Admin permissions (Super Admin unchecks only what to restrict)
  const [selectedPerms, setSelectedPerms] = useState<AdminPermission[]>(
    ALL_ADMIN_PERMISSIONS.map((p) => p.key)
  );

  const [creating, setCreating] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    return subscribeAdmins((list) => {
      setAdmins(list);
      // Auto-sync existing admins into adminEmails/{email} index so they can sign in & read all data
      if (adminSession?.role === 'super_admin') {
        list.forEach((adm) => {
          if (adm.email) {
            syncAdminEmailIndex(adm).catch(() => {});
          }
        });
      }
    });
  }, [adminSession?.role]);

  const handleManualSync = async () => {
    setSyncing(true);
    setError('');
    setNotice('');
    try {
      let syncedCount = 0;
      for (const adm of admins) {
        if (adm.email) {
          await syncAdminEmailIndex(adm);
          syncedCount += 1;
        }
      }
      setNotice(`Synced access for ${syncedCount} admin account(s).`);
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while syncing admin access.'));
    } finally {
      setSyncing(false);
    }
  };

  const toggleCreatePerm = (perm: AdminPermission) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const selectAllCreatePerms = () => {
    setSelectedPerms(ALL_ADMIN_PERMISSIONS.map((p) => p.key));
  };

  const clearAllCreatePerms = () => {
    setSelectedPerms([]);
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!username.trim() || !password.trim() || !displayName.trim()) {
      setError('Please fill in Display Name, Username, and Password.');
      return;
    }
    if (password.trim().length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid Admin Gmail address so they can sign in and receive their appointment email.');
      return;
    }
    setCreating(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanUsername = username.trim().toLowerCase();
      const cleanName = displayName.trim();
      const cleanPassword = password.trim();

      await createAdminAccount(
        {
          id: generateId('admin'),
          username: cleanUsername,
          displayName: cleanName,
          email: cleanEmail,
          role: 'admin',
          permissions: selectedPerms,
          active: true,
          createdAt: new Date().toISOString(),
          createdBy: adminSession?.email || adminSession?.displayName || 'Super Admin',
        },
        cleanPassword
      );

      // Provision Email/Password login so Admin can sign in with Username/Email + Password too!
      const provisioned = await provisionAdminEmailPasswordAuth(cleanEmail, cleanPassword);
      if (!provisioned && auth?.currentUser) {
        const idToken = await auth.currentUser.getIdToken().catch(() => '');
        if (idToken) {
          await resetAdminPasswordOnServer({
            targetEmail: cleanEmail,
            newPassword: cleanPassword,
            idToken,
          }).catch(() => {});
        }
      }

      const permLabels = ALL_ADMIN_PERMISSIONS.filter((p) =>
        selectedPerms.includes(p.key)
      ).map((p) => p.label);

      const emailRes = await sendAdminAppointedEmail({
        toEmail: cleanEmail,
        applicantName: cleanName,
        adminEmail: adminSession?.email,
        adminUsername: cleanUsername,
        adminPassword: cleanPassword,
        adminPermissions: permLabels,
      });

      setUsername('');
      setPassword('');
      setDisplayName('');
      setEmail('');
      setNotice(
        emailRes.sent
          ? `New Admin "${cleanName}" appointed and welcome email sent to ${cleanEmail}.`
          : `New Admin "${cleanName}" appointed. (${emailRes.message})`
      );
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while creating admin.'));
    } finally {
      setCreating(false);
    }
  };

  const handleToggleExistingPerm = async (
    admin: AdminAccount,
    perm: AdminPermission
  ) => {
    setError('');
    try {
      const nextPerms = admin.permissions.includes(perm)
        ? admin.permissions.filter((p) => p !== perm)
        : [...admin.permissions, perm];
      await updateAdminAccount(admin.id, { permissions: nextPerms });
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while updating permissions.'));
    }
  };

  const handleGrantAll = async (admin: AdminAccount) => {
    setError('');
    try {
      await updateAdminAccount(admin.id, {
        permissions: ALL_ADMIN_PERMISSIONS.map((p) => p.key),
      });
      setNotice(`Granted all permissions to ${admin.displayName}.`);
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while updating permissions.'));
    }
  };

  const handleToggleActive = async (admin: AdminAccount) => {
    setError('');
    try {
      await updateAdminAccount(admin.id, { active: !admin.active });
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while updating status.'));
    }
  };

  const handleResetAdminPassword = async (admin: AdminAccount) => {
    const newPwd = resetPasswordVal.trim();
    if (newPwd.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (!admin.email) {
      setError('This admin does not have a Gmail address linked.');
      return;
    }
    if (!auth?.currentUser) {
      setError('Please sign in with the Super Admin Gmail account first to reset an admin password.');
      return;
    }

    setError('');
    setNotice('');
    setResetting(true);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const serverRes = await resetAdminPasswordOnServer({
        targetEmail: admin.email,
        newPassword: newPwd,
        idToken,
      });

      if (!serverRes.ok) {
        setError(
          serverRes.error ||
            'Could not update login password. Please sign in with Super Admin Gmail and try again.'
        );
        return;
      }

      // Keep Firestore record in sync
      await updateAdminAccount(admin.id, {}, newPwd);

      // Notify the Admin via Gmail with their new password
      const emailRes = await sendAdminPasswordResetEmail({
        toEmail: admin.email,
        applicantName: admin.displayName,
        adminEmail: adminSession?.email,
        adminUsername: admin.username,
        adminPassword: newPwd,
      });

      setResetId(null);
      setResetPasswordVal('');
      setShowResetPassword(false);
      setNotice(
        emailRes.sent
          ? `Password reset for "${admin.displayName}" and notification email sent to ${admin.email}.`
          : `Password reset for "${admin.displayName}". (${emailRes.message})`
      );
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while resetting password.'));
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await deleteAdminAccount(id);
      setNotice('Admin account removed.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while deleting admin.'));
    }
  };

  const categories = ['Applicants & Workflow', 'User Controls', 'Configuration'] as const;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
          <Shield className="h-3 w-3" />
          <span>Super Admin Control</span>
        </div>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-black">
          Admins & Role Permissions
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Appoint team admins and assign exact permissions—including CV review, interviews, hiring, editing, banning, and deleting applicants.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-black bg-neutral-50 px-4 py-3 text-xs font-semibold text-black">
          <Check className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* Create New Admin Form */}
      <form
        onSubmit={handleCreateAdmin}
        className="card-elevated space-y-5 rounded-2xl p-6"
      >
        <h3 className="flex items-center gap-2 text-sm font-bold text-black">
          <UserPlus className="h-4 w-4" />
          <span>Appoint New Admin</span>
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              Display Name *
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. HR Manager"
              className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              Login Username *
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. hr_admin"
              className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              Login Password *
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              Admin Gmail Address * (Login &amp; Invite Email)
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gmail.com"
              className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
        </div>

        {/* Grouped Granular Permissions */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wide text-neutral-700">
              Assign Permissions ({selectedPerms.length} selected)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllCreatePerms}
                className="text-xs font-semibold text-black underline underline-offset-4 cursor-pointer"
              >
                Select All
              </button>
              <span className="text-neutral-300">|</span>
              <button
                type="button"
                onClick={clearAllCreatePerms}
                className="text-xs font-medium text-neutral-500 hover:text-black cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          {categories.map((cat) => (
            <div key={cat} className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                {cat}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ALL_ADMIN_PERMISSIONS.filter((p) => p.category === cat).map((p) => {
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
                        <div className="text-xs font-bold text-black">{p.label}</div>
                        <div className="text-[11px] text-neutral-500">{p.description}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center gap-2 rounded-full bg-black px-6 py-3 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Create Admin Account</span>
        </button>
      </form>

      {/* Existing Appointed Admins */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-widest text-neutral-400">
            Appointed Admins ({admins.length})
          </h3>
          {admins.length > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={handleManualSync}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-black hover:border-black disabled:opacity-50 cursor-pointer"
            >
              {syncing && <Loader2 className="h-3 w-3 animate-spin" />}
              <span>Sync Admin Access</span>
            </button>
          )}
        </div>

        {admins.length === 0 ? (
          <div className="card-elevated rounded-2xl p-8 text-center text-xs text-neutral-500">
            No additional admins have been appointed yet.
          </div>
        ) : (
          admins.map((adm) => (
            <div
              key={adm.id}
              className="card-elevated space-y-4 rounded-2xl p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-black">
                      {adm.displayName}
                    </span>
                    <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-600">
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

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGrantAll(adm)}
                    className="rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-black hover:border-black cursor-pointer"
                  >
                    Grant All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetId(resetId === adm.id ? null : adm.id);
                      setResetPasswordVal('');
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-black hover:border-black cursor-pointer"
                  >
                    <KeyRound className="h-3 w-3" />
                    <span>Reset Password</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(adm)}
                    className="rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-black hover:border-black cursor-pointer"
                  >
                    {adm.active ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(adm.id)}
                    className="rounded-full border border-neutral-200 p-1.5 text-neutral-500 hover:border-red-600 hover:text-red-600 cursor-pointer"
                    title="Delete Admin"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {resetId === adm.id && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                  <div className="relative flex-1 min-w-[200px]">
                    <input
                      type={showResetPassword ? 'text' : 'password'}
                      value={resetPasswordVal}
                      onChange={(e) => setResetPasswordVal(e.target.value)}
                      placeholder="Enter new password (min 6 chars)"
                      className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 pr-9 text-xs text-black"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black cursor-pointer"
                      aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                    >
                      {showResetPassword ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={() => handleResetAdminPassword(adm)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                  >
                    {resetting && <Loader2 className="h-3 w-3 animate-spin" />}
                    <span>Save &amp; Email Password</span>
                  </button>
                </div>
              )}

              {/* Live One-Click Permission Toggles */}
              <div className="flex flex-wrap gap-2 border-t border-neutral-100 pt-3">
                {ALL_ADMIN_PERMISSIONS.map((p) => {
                  const enabled = adm.permissions.includes(p.key);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => handleToggleExistingPerm(adm, p.key)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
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
