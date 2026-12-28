import React, { useEffect, useState } from 'react';
import { Check, ImagePlus, Loader2, Save, Trash2 } from 'lucide-react';
import { uploadFileToR2 } from '../../lib/r2';
import { updateSiteSettings } from '../../lib/store';
import type { SiteSettings } from '../../types';

interface LogoSettingsTabProps {
  settings: SiteSettings;
}

export function LogoSettingsTab({ settings }: LogoSettingsTabProps) {
  const [brandTitle, setBrandTitle] = useState(settings.brandTitle);
  const [brandSubtitle, setBrandSubtitle] = useState(settings.brandSubtitle);
  const [uploading, setUploading] = useState(false);
  const [savingText, setSavingText] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setBrandTitle(settings.brandTitle);
    setBrandSubtitle(settings.brandSubtitle);
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setNotice('');
    try {
      const r2Url = await uploadFileToR2(file, 'logos');
      await updateSiteSettings({ logoUrl: r2Url });
      setNotice('Logo ကို Cloudflare R2 တွင် သိမ်းဆည်းပြီး Website ပင်မစာမျက်နှာတွင် Update ပြုလုပ်ပြီးပါပြီ။');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    setUploading(true);
    setNotice('');
    try {
      await updateSiteSettings({ logoUrl: '' });
      setNotice('Logo ကို ဖယ်ရှားပြီး Blank ပြန်ထားပြီးပါပြီ။');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveText = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingText(true);
    setNotice('');
    try {
      await updateSiteSettings({
        brandTitle: brandTitle.trim() || 'မြန်မာ ဘာဘာ အကယ်ဒမီ',
        brandSubtitle: brandSubtitle.trim(),
      });
      setNotice('ခေါင်းစဉ်စာသားများ သိမ်းဆည်းပြီးပါပြီ။');
    } finally {
      setSavingText(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-black">Logo နှင့် Website ဆက်တင်</h2>
        <p className="mt-1 text-xs text-neutral-500">
          ပင်မစာမျက်နှာ အလယ်ဗဟိုတွင် ပြသမည့် Logo ကို ကြိုက်နှစ်သက်ရာပုံ Upload တင်နိုင်ပါသည်။ (Cloudflare R2 တွင် သိမ်းဆည်းပြီး URL ကို Firebase တွင် ချိတ်ဆက်ထားပါသည်)
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-black bg-neutral-50 px-4 py-3 text-xs font-medium text-black">
          <Check className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* Logo Upload Card */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-6">
        <h3 className="text-sm font-bold text-black">ပင်မ Logo (အလယ်ဗဟို)</h3>

        <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-white p-8">
          {settings.logoUrl ? (
            <img
              src={settings.logoUrl}
              alt="Site Logo"
              className="max-h-36 max-w-[260px] object-contain"
            />
          ) : (
            <div className="text-center text-xs text-neutral-400">
              လောလောဆယ် Logo မထည့်ရသေးပါ (Blank ထားထားပါသည်)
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
            <span>{settings.logoUrl ? 'Logo အသစ်ပြောင်းတင်မည်' : 'Logo Upload တင်မည်'}</span>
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
              <span>Logo ဖယ်ရှားမည် (Blank ထားမည်)</span>
            </button>
          )}
        </div>
      </div>

      {/* Brand Title Settings */}
      <form
        onSubmit={handleSaveText}
        className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-4"
      >
        <h3 className="text-sm font-bold text-black">Website ခေါင်းစဉ်စာသား</h3>
        <div>
          <label className="block text-xs font-semibold text-neutral-700">
            ပင်မခေါင်းစဉ်
          </label>
          <input
            type="text"
            value={brandTitle}
            onChange={(e) => setBrandTitle(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-700">
            ခေါင်းစဉ်ခွဲ (Subtitle)
          </label>
          <input
            type="text"
            value={brandSubtitle}
            onChange={(e) => setBrandSubtitle(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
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
          <span>စာသား သိမ်းဆည်းမည်</span>
        </button>
      </form>
    </div>
  );
}
