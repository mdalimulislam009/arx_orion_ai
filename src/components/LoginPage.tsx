import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import {type FormEvent, useState} from 'react';
import type {AuthSession} from '../types/wingo';
import {NumberOrb} from './NumberOrb';

interface LoginPageProps {
  onSuccess: (session: AuthSession) => void;
}

const OWNER_TELEGRAM_URL = 'https://t.me/TOP_OWNER_ABIR_VAI';
const BRAND_LOGO_URL = 'https://i.ibb.co.com/MygXnkkh/file-000000000fbc8208b723c2450ce95058.png';
const FALLBACK_LOGO_URL = '/src/assets/images/brand_emblem_abstract_1797745065368.jpg';

const INCLUDED_FEATURES = [
  '2-second live sync across WinGo 30s & 1m cycles',
  'Big/Small & top-2 number signals from 1,000-draw memory',
  'Automatic Win, Loss & Jackpot animated result alerts',
  'Draggable 3D game iframe overlay & 5-Bet 2x planner',
];

export function LoginPage({onSuccess}: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shake, setShake] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);

  const triggerError = (msg: string) => {
    setError(msg);
    setShake(true);
    setTimeout(() => setShake(false), 380);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    const cleanKey = licenseKey.trim();

    if (!cleanUser || !cleanKey) {
      triggerError('Enter both your username and paid license key.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({username: cleanUser, key: cleanKey}),
      });
      const data = (await res.json()) as {
        token?: string;
        expiresAt?: number;
        tier?: string;
        username?: string;
        keyExpiresAt?: number | null;
        error?: string;
      };

      if (!res.ok || !data.token || !data.expiresAt) {
        triggerError(data.error ?? 'Invalid username or license key.');
        return;
      }

      onSuccess({
        token: data.token,
        expiresAt: data.expiresAt,
        tier: data.tier ?? 'VIP License',
        username: data.username ?? cleanUser,
        keyExpiresAt: data.keyExpiresAt ?? null,
      });
    } catch {
      triggerError('Unable to reach the license server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden arx-ambient-canvas text-white flex items-center justify-center p-4 sm:p-8 lg:p-12">
      {/* 3D Mint & Crimson Glass Prism Backdrop */}
      {!heroFailed && (
        <img
          src="/src/assets/images/mint_red_glass_hero_1797748107049.jpg"
          alt="3D frosted obsidian glass prisms with mint and crimson light"
          referrerPolicy="no-referrer"
          onError={() => setHeroFailed(true)}
          className="fixed inset-0 h-full w-full object-cover object-center opacity-50 scale-105 pointer-events-none"
        />
      )}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-gradient-to-br from-[#05090B]/92 via-[#071112]/62 to-[#1A070D]/90 pointer-events-none"
      />

      <div className="relative z-10 w-full max-w-6xl grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Paid Edition Showcase */}
        <div className="lg:col-span-7 space-y-7 text-center lg:text-left">
          <div className="inline-flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl p-[1.5px] bg-gradient-to-br from-[#2EE6B8] via-[#0B1718] to-[#FF3B5C] shadow-[0_12px_32px_rgba(46,230,184,0.28),0_6px_20px_rgba(255,59,92,0.22)] shrink-0 overflow-hidden">
              <img
                src={emblemFailed ? FALLBACK_LOGO_URL : BRAND_LOGO_URL}
                alt="ARX Orion Logo"
                referrerPolicy="no-referrer"
                onError={() => setEmblemFailed(true)}
                className="h-full w-full rounded-[14px] object-cover bg-[#05090B]"
              />
            </div>
            <div className="text-left">
              <div className="text-xl sm:text-2xl text-gold-gradient amon-display">
                ARX ORION WINGO AI
              </div>
              <div className="mt-0.5 text-xs text-slate-300/85 tracking-wide">
                Paid Member Suite · Mint Red 3D Edition
              </div>
            </div>
          </div>

          <h1
            className="text-4xl sm:text-5xl xl:text-[54px] font-bold leading-[1.06] tracking-tight text-white text-balance"
            style={{fontFamily: 'var(--font-display)'}}>
            Private licensed access for serious WinGo players.
          </h1>

          <p className="text-sm sm:text-base leading-relaxed text-slate-300 max-w-xl mx-auto lg:mx-0">
            Verify your active key issued by our Telegram admin to unlock real-time WinGo 30s and 1m forecasts, live history analytics, and the floating game overlay.
          </p>

          {/* Glossy Number Ball Showcase */}
          <div className="flex items-center justify-center lg:justify-start gap-3">
            {[0, 3, 5, 7, 8].map((d) => (
              <NumberOrb key={d} digit={d} size="md" />
            ))}
          </div>

          {/* Clean Hairline Feature List (Zero Pill Clutter) */}
          <div className="max-w-lg mx-auto lg:mx-0 divide-y divide-white/[0.08] border-y border-white/[0.08] text-left">
            {INCLUDED_FEATURES.map((item) => (
              <div key={item} className="py-3 flex items-center gap-3 text-xs sm:text-sm text-slate-200/90">
                <ShieldCheck className="h-4 w-4 text-[#2EE6B8] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto lg:mx-0">
            <div className="glass-sub rounded-xl p-3.5 text-left">
              <div className="text-lg sm:text-xl font-mono font-bold text-white tabular-nums">
                1,000
              </div>
              <div className="text-[11px] text-slate-400">Draw History</div>
            </div>
            <div className="glass-sub rounded-xl p-3.5 text-left">
              <div className="text-lg sm:text-xl font-mono font-bold text-gold-gradient tabular-nums">
                5-Bet 2x
              </div>
              <div className="text-[11px] text-slate-400">Profit System</div>
            </div>
            <div className="glass-sub rounded-xl p-3.5 text-left">
              <div className="text-lg sm:text-xl font-mono font-bold text-[#2EE6B8] tabular-nums">
                2 sec
              </div>
              <div className="text-[11px] text-slate-400">Auto Sync</div>
            </div>
          </div>
        </div>

        {/* Right Ultra-Premium 3D Glass License Login Card */}
        <div className="lg:col-span-5">
          <div className="glass-panel-gold rounded-[28px] overflow-hidden">
            {/* Subtle top Mint-to-Crimson accent sheen */}
            <div className="h-[3px] w-full bg-gradient-to-r from-[#2EE6B8] via-[#99FFE4] to-[#FF3B5C]" />

            <div className="p-7 sm:p-9">
              {/* Centered Premium Brand Logo Header */}
              <div className="flex flex-col items-center text-center">
                <div className="h-16 w-16 rounded-2xl p-[2px] bg-gradient-to-br from-[#2EE6B8] via-[#99FFE4]/60 to-[#FF3B5C] shadow-[0_12px_34px_-8px_rgba(46,230,184,0.45),0_8px_24px_-8px_rgba(255,59,92,0.38)] flex items-center justify-center mb-4 overflow-hidden">
                  {!emblemFailed ? (
                    <img
                      src={BRAND_LOGO_URL}
                      alt="ARX Orion AI"
                      referrerPolicy="no-referrer"
                      onError={() => setEmblemFailed(true)}
                      className="h-full w-full rounded-[14px] object-cover bg-[#05090B]"
                    />
                  ) : (
                    <div className="h-full w-full rounded-[14px] bg-[#081213] flex items-center justify-center">
                      <Lock className="h-6 w-6 text-[#99FFE4]" />
                    </div>
                  )}
                </div>

                <h2 className="text-2xl sm:text-[26px] text-gold-gradient amon-display leading-tight">
                  ARX ORION AI ACCESS
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-slate-300/85 max-w-xs">
                  Paid Predictor License Portal · Enter your registered username and active key
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className={`mt-7 space-y-4 ${shake ? 'animate-shake' : ''}`}
                noValidate>
                <div>
                  <label
                    htmlFor="login-username-input"
                    className="block text-xs font-medium text-slate-200 mb-1.5">
                    Member username
                  </label>
                  <div className="relative">
                    <User
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#2EE6B8]/80"
                    />
                    <input
                      id="login-username-input"
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Enter your username"
                      autoComplete="username"
                      autoFocus
                      className="w-full h-12 rounded-xl bg-black/45 border border-white/[0.14] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#2EE6B8] focus:ring-2 focus:ring-[#2EE6B8]/25 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="license-key-input"
                    className="block text-xs font-medium text-slate-200 mb-1.5">
                    Paid license key
                  </label>
                  <div className="relative">
                    <KeyRound
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#FF5C77]/85"
                    />
                    <input
                      id="license-key-input"
                      type={showKey ? 'text' : 'password'}
                      value={licenseKey}
                      onChange={(e) => {
                        setLicenseKey(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Enter your license key"
                      autoComplete="off"
                      className="w-full h-12 rounded-xl bg-black/45 border border-white/[0.14] pl-10 pr-11 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#FF3B5C] focus:ring-2 focus:ring-[#FF3B5C]/25 transition-colors font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((prev) => !prev)}
                      aria-label={showKey ? 'Hide license key' : 'Show license key'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white cursor-pointer">
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {error && (
                    <p role="alert" className="mt-2 text-xs text-[#FF4D6A]">
                      {error}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-12 mt-1 rounded-xl btn-mint-red disabled:opacity-60 text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap">
                  <span>{isSubmitting ? 'Verifying license...' : 'Login to ARX Orion'}</span>
                  {!isSubmitting && <ArrowRight className="h-4 w-4 shrink-0" />}
                </button>
              </form>

              {/* Divider */}
              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-white/[0.1]" />
                <span className="text-[11px] text-slate-400 whitespace-nowrap">
                  Need a paid license?
                </span>
                <div className="h-px flex-1 bg-white/[0.1]" />
              </div>

              {/* Dedicated Telegram Admin Button */}
              <a
                href={OWNER_TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-12 rounded-xl bg-gradient-to-r from-[#FF3B5C]/20 via-[#0E1B1E]/85 to-[#2EE6B8]/20 hover:from-[#FF3B5C]/30 hover:to-[#2EE6B8]/30 border border-[#2EE6B8]/40 hover:border-[#2EE6B8]/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-center gap-2.5 text-sm font-semibold text-white transition-all whitespace-nowrap">
                <Send className="h-4 w-4 text-[#2EE6B8] shrink-0" />
                <span>Telegram Admin</span>
                <span className="text-xs font-mono text-[#99FFE4]/90 hidden sm:inline">
                  @TOP_OWNER_ABIR_VAI
                </span>
              </a>

              <p className="mt-5 text-center text-[11px] text-slate-400">
                Server-verified license access · Instant account activation
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
