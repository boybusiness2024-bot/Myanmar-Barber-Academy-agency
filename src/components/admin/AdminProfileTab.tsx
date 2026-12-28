import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  Save,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { uploadFileToR2 } from '../../lib/r2';
import { toSafeErrorMessage } from '../../lib/errors';

export function AdminProfileTab() {
  const { adminSession, updateCurrentAdminProfile, connectAdminGmail } = useAuth();
  const [displayName, setDisplayName] = useState(adminSession?.displayName || '');
  const [photoPreview, setPhotoPreview] = useState(adminSession?.photoUrl || '');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [connectingGmail, setConnectingGmail] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  if (!adminSession) return null;

  const handleConnectGmail = async () => {
    setError('');
    setNotice('');
    setConnectingGmail(true);
    try {
      const linkedEmail = await connectAdminGmail();
      setNotice(`Successfully connected to Gmail (${linkedEmail}). You can now sign in with one click using Gmail.`);
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while connecting Gmail.'));
    } finally {
      setConnectingGmail(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      let nextPhoto = photoPreview;
      if (photoFile) {
        nextPhoto = await uploadFileToR2(photoFile, 'profiles');
      }
      await updateCurrentAdminProfile({
        displayName: displayName.trim() || adminSession.displayName,
        photoUrl: nextPhoto,
      });
      setPhotoFile(null);
      setNotice('Profile settings updated successfully.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while updating profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (newPassword.trim().length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSavingPass(true);
    try {
      await updateCurrentAdminProfile({ newPassword: newPassword.trim() });
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Password changed successfully.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while updating password.'));
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6 animate-fade-in">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-black">
          My Account & Security
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Update your display name, profile picture, and login password ({adminSession.role === 'super_admin' ? 'Super Admin' : 'Admin'}).
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-black bg-neutral-50 px-4 py-3 text-xs font-semibold text-black">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Profile Photo & Name */}
      <form onSubmit={handleSaveProfile} className="card-elevated rounded-2xl p-6 space-y-5">
        <h3 className="text-sm font-bold text-black">Profile Details</h3>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-neutral-200 bg-neutral-50">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserIcon className="h-7 w-7 text-neutral-400" />
            )}
          </div>
          <div className="flex-1 space-y-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black px-4 py-1.5 text-xs font-semibold text-black hover:bg-black hover:text-white transition-colors">
              <Camera className="h-3.5 w-3.5" />
              <span>Change Profile Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setPhotoFile(f);
                    setPhotoPreview(URL.createObjectURL(f));
                  }
                }}
                className="hidden"
              />
            </label>
            <div className="text-xs text-neutral-500">
              Username: <strong className="text-black">{adminSession.username}</strong>
              {adminSession.email ? ` • ${adminSession.email}` : ''}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
            Display Name
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>Save Profile</span>
        </button>
      </form>

      {/* Connect to Gmail Card (for both Common Admin & Super Admin) */}
      <div className="card-elevated rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-black" />
              <h3 className="text-sm font-bold text-black">Connect to Gmail</h3>
              {adminSession.email ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  Connected
                </span>
              ) : (
                <span className="rounded-full border border-neutral-300 bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold text-neutral-600">
                  Not Connected
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500">
              {adminSession.email
                ? `Connected Gmail: ${adminSession.email} — You can sign in directly with Gmail and recover forgotten passwords.`
                : 'Connect your Gmail account for one-click Admin sign-in and password recovery.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleConnectGmail}
            disabled={connectingGmail}
            className="inline-flex items-center gap-2 rounded-full border border-black bg-white px-5 py-2.5 text-xs font-semibold text-black hover:bg-black hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
          >
            {connectingGmail ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Link2 className="h-3.5 w-3.5" />
            )}
            <span>
              {adminSession.email ? 'Change Connected Gmail' : 'Connect to Gmail'}
            </span>
          </button>
        </div>
      </div>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="card-elevated rounded-2xl p-6 space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-black">
          <KeyRound className="h-4 w-4" />
          <span>Change Password</span>
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              New Password
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              Confirm Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPass}
          className="inline-flex items-center gap-2 rounded-full border border-black bg-white px-6 py-2.5 text-xs font-semibold text-black hover:bg-black hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
        >
          {savingPass && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Update Password</span>
        </button>
      </form>
    </div>
  );
}
