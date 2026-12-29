import React, { useEffect, useState } from 'react';
import { Building2, Check, ImagePlus, Loader2, MapPin, Phone, Save, Trash2 } from 'lucide-react';
import { uploadFileToR2 } from '../../lib/r2';
import { updateSiteSettings } from '../../lib/store';
import { toSafeErrorMessage } from '../../lib/errors';
import type { SiteSettings } from '../../types';

interface LogoSettingsTabProps {
  settings: SiteSettings;
}

export function LogoSettingsTab({ settings }: LogoSettingsTabProps) {
  const [brandTitle, setBrandTitle] = useState(settings.brandTitle);
  const [brandSubtitle, setBrandSubtitle] = useState(settings.brandSubtitle);
  const [companyName, setCompanyName] = useState(
    settings.companyName ?? 'Myanmar Barber Academy Agency'
  );
  const [companyAddress, setCompanyAddress] = useState(
    settings.companyAddress ?? 'Dagon Center 1, Second Floor'
  );
  const [companyPhone, setCompanyPhone] = useState(
    settings.companyPhone ?? '09887288853'
  );
  const [termsTitle, setTermsTitle] = useState(
    settings.termsTitle || 'Applicant Terms & Conditions'
  );
  const [termsText, setTermsText] = useState(settings.termsText || '');
  const [uploading, setUploading] = useState(false);
  const [savingText, setSavingText] = useState(false);
  const [savingCompany, setSavingCompany] = useState(false);
  const [savingTerms, setSavingTerms] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setBrandTitle(settings.brandTitle);
    setBrandSubtitle(settings.brandSubtitle);
    setCompanyName(settings.companyName ?? 'Myanmar Barber Academy Agency');
    setCompanyAddress(settings.companyAddress ?? 'Dagon Center 1, Second Floor');
    setCompanyPhone(settings.companyPhone ?? '09887288853');
    setTermsTitle(settings.termsTitle || 'Applicant Terms & Conditions');
    setTermsText(settings.termsText || '');
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setNotice('');
    setError('');
    try {
      const uploadedUrl = await uploadFileToR2(file, 'logos');
      await updateSiteSettings({ logoUrl: uploadedUrl });
      setNotice('Logo uploaded and published to the landing page.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while uploading logo.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    setUploading(true);
    setNotice('');
    setError('');
    try {
      await updateSiteSettings({ logoUrl: '' });
      setNotice('Logo removed. Landing page logo area is now blank.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while removing logo.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSaveText = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingText(true);
    setNotice('');
    setError('');
    try {
      await updateSiteSettings({
        brandTitle: brandTitle.trim() || 'Myanmar Barber Academy',
        brandSubtitle: brandSubtitle.trim(),
      });
      setNotice('Brand headings updated successfully.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while saving settings.'));
    } finally {
      setSavingText(false);
    }
  };

  const handleSaveCompanyInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCompany(true);
    setNotice('');
    setError('');
    try {
      await updateSiteSettings({
        companyName: companyName.trim(),
        companyAddress: companyAddress.trim(),
        companyPhone: companyPhone.trim(),
      });
      setNotice('Company name, address, and contact phone updated on all user pages.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while saving company info.'));
    } finally {
      setSavingCompany(false);
    }
  };

  const handleSaveTerms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTerms(true);
    setNotice('');
    setError('');
    try {
      await updateSiteSettings({
        termsTitle: termsTitle.trim() || 'Applicant Terms & Conditions',
        termsText: termsText.trim(),
      });
      setNotice('Terms & Conditions updated. Applicants will see the new terms before confirming.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while saving terms.'));
    } finally {
      setSavingTerms(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6 animate-fade-in">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-black">
          Logo & Branding
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Upload a centered logo for the home page or customize your agency title and subtitle.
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

      <div className="card-elevated rounded-2xl p-6">
        <h3 className="text-sm font-bold text-black">Centered Brand Logo</h3>

        <div className="mt-4 flex min-h-[160px] flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50/40 p-8">
          {settings.logoUrl ? (
            <img
              src={settings.logoUrl}
              alt="Brand Logo"
              className="max-h-36 max-w-[260px] object-contain"
            />
          ) : (
            <div className="text-center text-xs text-neutral-400">
              No logo uploaded yet (currently blank on the landing page)
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 transition-colors">
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
            <span>{settings.logoUrl ? 'Replace Logo' : 'Upload Logo'}</span>
            <input
              type="file"
              accept="image/*"
              disabled={uploading}
              onChange={handleLogoUpload}
              className="hidden"
            />
          </label>

          {settings.logoUrl && (
            <button
              type="button"
              disabled={uploading}
              onClick={handleRemoveLogo}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:border-red-600 hover:text-red-600 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove Logo</span>
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSaveText} className="card-elevated space-y-4 rounded-2xl p-6">
        <h3 className="text-sm font-bold text-black">Landing Page Headings</h3>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
            Main Brand Title
          </label>
          <input
            type="text"
            value={brandTitle}
            onChange={(e) => setBrandTitle(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
            Subtitle
          </label>
          <input
            type="text"
            value={brandSubtitle}
            onChange={(e) => setBrandSubtitle(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={savingText}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          {savingText ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>Save Headings</span>
        </button>
      </form>

      {/* Company Name, Address & Contact Phone (Top of User Pages & Profile) */}
      <form onSubmit={handleSaveCompanyInfo} className="card-elevated space-y-4 rounded-2xl p-6">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-black">
            <Building2 className="h-4 w-4" />
            <span>Company Contact Info (Top of User Pages)</span>
          </h3>
          <p className="mt-1 text-xs text-neutral-500">
            Displayed at the top of the Home, Apply, and User Profile pages. Both Super Admin and Admins can update these details anytime.
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
            Company Name
          </label>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Myanmar Barber Academy Agency"
            className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              Company Address
            </label>
            <input
              type="text"
              value={companyAddress}
              onChange={(e) => setCompanyAddress(e.target.value)}
              placeholder="Dagon Center 1, Second Floor"
              className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              Admin Contact / Phone Number
            </label>
            <input
              type="text"
              value={companyPhone}
              onChange={(e) => setCompanyPhone(e.target.value)}
              placeholder="09887288853"
              className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
        </div>

        {/* Live Header Preview */}
        {(companyName.trim() || companyAddress.trim() || companyPhone.trim()) && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs text-neutral-700">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Live User Header Preview
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              {companyName.trim() && (
                <span className="inline-flex items-center gap-1.5 font-bold text-black">
                  <Building2 className="h-3.5 w-3.5" />
                  {companyName.trim()}
                </span>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {companyAddress.trim() && (
                  <span className="inline-flex items-center gap-1 text-neutral-600">
                    <MapPin className="h-3.5 w-3.5 text-black" />
                    {companyAddress.trim()}
                  </span>
                )}
                {companyPhone.trim() && (
                  <span className="inline-flex items-center gap-1 font-semibold text-black">
                    <Phone className="h-3.5 w-3.5 text-black" />
                    Admin Contact: {companyPhone.trim()}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={savingCompany}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          {savingCompany ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>Save Company Info</span>
        </button>
      </form>

      {/* Terms & Conditions Editor (shown in Applicant Submit Pop-up Modal) */}
      <form onSubmit={handleSaveTerms} className="card-elevated space-y-4 rounded-2xl p-6">
        <div>
          <h3 className="text-sm font-bold text-black">
            Applicant Terms & Conditions (Pre-Submit Pop-up)
          </h3>
          <p className="mt-1 text-xs text-neutral-500">
            Applicants must scroll to the bottom of this agreement and check the acknowledgement box before they can confirm and submit their CV form.
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
            Agreement Title
          </label>
          <input
            type="text"
            value={termsTitle}
            onChange={(e) => setTermsTitle(e.target.value)}
            placeholder="Applicant Terms & Conditions"
            className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
            Terms & Conditions Content
          </label>
          <textarea
            rows={10}
            value={termsText}
            onChange={(e) => setTermsText(e.target.value)}
            placeholder="Write the rules and terms applicants must read and agree to..."
            className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-3 text-sm leading-relaxed text-black focus:border-black focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={savingTerms}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          {savingTerms ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>Save Terms & Conditions</span>
        </button>
      </form>
    </div>
  );
}
