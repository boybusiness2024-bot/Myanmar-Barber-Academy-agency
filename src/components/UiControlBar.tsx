import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Globe, Palette, Share2 } from 'lucide-react';
import { useUi } from '../contexts/UiPreferencesContext';

interface UiControlBarProps {
  /** Show Share button — strictly enabled on User pages ONLY, never in Admin Dashboard */
  showShare?: boolean;
  compact?: boolean;
}

const SHARE_URL =
  typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin + '/'
    : 'https://myanmar-barber-academy-agency.myanmar-barber-academy-agency.workers.dev/';

export function UiControlBar({ showShare = false, compact = false }: UiControlBarProps) {
  const { theme, toggleTheme, lang, setLang, t } = useUi();
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!shareOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setShareOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [shareOpen]);

  const copyWebsiteLink = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback copy for older mobile browsers
      const input = document.createElement('input');
      input.value = SHARE_URL;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleShareClick = async () => {
    const shareData = {
      title: 'Myanmar Barber Academy Agency',
      text:
        lang === 'my'
          ? 'Myanmar Barber Academy Agency တွင် ဘာဘာအလုပ်လျှောက်ထားနိုင်ပါပြီ။'
          : 'Apply for professional barber placements at Myanmar Barber Academy Agency.',
      url: SHARE_URL,
    };

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    setShareOpen((prev) => !prev);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      {/* Theme Switcher: Pure White <-> Light Warm Taupe Gray (Black Text) */}
      <button
        type="button"
        onClick={toggleTheme}
        title={t('common.switchTheme')}
        aria-label={t('common.switchTheme')}
        className={`btn-3d-pill inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white font-semibold text-black cursor-pointer ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-2.5 py-1.5 text-[11px] sm:px-3 sm:text-xs'
        }`}
      >
        <span
          className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-black/30 shadow-inner"
          style={{
            background:
              theme === 'white'
                ? 'linear-gradient(135deg, #ffffff 50%, #e3dbd1 50%)'
                : 'linear-gradient(135deg, #dfd6cb 50%, #ffffff 50%)',
          }}
        />
        <Palette className="hidden h-3 w-3 shrink-0 sm:inline" />
        <span className="whitespace-nowrap">
          {theme === 'white' ? t('common.themeWhite') : t('common.themeWarm')}
        </span>
      </button>

      {/* Language Switcher: EN / မြန်မာ */}
      <div
        className="btn-3d-pill inline-flex items-center rounded-full border border-neutral-300 bg-white p-0.5 text-[11px] font-bold"
        role="group"
        aria-label="Language"
      >
        <Globe className="ml-1.5 mr-1 hidden h-3 w-3 shrink-0 text-neutral-500 sm:inline" />
        <button
          type="button"
          onClick={() => setLang('en')}
          className={`rounded-full px-2 py-0.5 transition-all cursor-pointer ${
            lang === 'en'
              ? 'bg-black text-white shadow-xs'
              : 'text-neutral-600 hover:text-black'
          }`}
        >
          EN
        </button>
        <button
          type="button"
          onClick={() => setLang('my')}
          className={`rounded-full px-2 py-0.5 transition-all cursor-pointer ${
            lang === 'my'
              ? 'bg-black text-white shadow-xs'
              : 'text-neutral-600 hover:text-black'
          }`}
        >
          မြန်မာ
        </button>
      </div>

      {/* Share Button — User Interface Top-Right Corner ONLY */}
      {showShare && (
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={handleShareClick}
            title={t('common.share')}
            aria-label={t('common.share')}
            className="btn-3d-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer sm:px-3.5 sm:text-xs"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Share2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="whitespace-nowrap">
              {copied ? t('common.copied') : t('common.share')}
            </span>
          </button>

          {shareOpen && (
            <div className="card-elevated animate-scale-in absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl p-3.5 text-left">
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Myanmar Barber Academy Agency
              </div>
              <div className="mt-2 truncate rounded-xl border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-[11px] text-neutral-700">
                {SHARE_URL}
              </div>
              <div className="mt-2.5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    copyWebsiteLink();
                  }}
                  className="btn-3d-primary flex w-full items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? t('common.copied') : t('common.copyLink')}</span>
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(SHARE_URL)}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setShareOpen(false)}
                    className="btn-3d-secondary flex items-center justify-center rounded-full px-3 py-1.5 text-[11px] font-semibold text-black"
                  >
                    Facebook
                  </a>
                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(SHARE_URL)}&text=${encodeURIComponent('Myanmar Barber Academy Agency')}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setShareOpen(false)}
                    className="btn-3d-secondary flex items-center justify-center rounded-full px-3 py-1.5 text-[11px] font-semibold text-black"
                  >
                    Telegram
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
