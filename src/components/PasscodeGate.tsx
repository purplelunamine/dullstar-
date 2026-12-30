import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

/**
 * Passcode configuration.
 * To change the PIN, replace PASSCODE_SHA256 with the SHA-256 hex digest of your new PIN.
 * Current default placeholder PIN: "1234"
 */
const PASSCODE_SHA256 = '052364afe8430c3830dc39169e090ac555dd583b35f7c4ce1a7d0a9907971a62';
const UNLOCK_STORAGE_KEY = 'site_passcode_unlocked';
const COOLDOWN_STORAGE_KEY = 'site_passcode_cooldown_until';
const FAILURE_DELAY_MS = 3000;

async function sha256Hex(value: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(value);
    const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback pure-JS SHA-256 for non-secure contexts without crypto.subtle
  const bytes = new TextEncoder().encode(value);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  const rotr = (n: number, b: number) => (n >>> b) | (n << (32 - b));

  for (let i = 0; i < paddedLen; i += 64) {
    for (let j = 0; j < 16; j++) {
      w[j] = view.getUint32(i + j * 4, false);
    }
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
      const s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[j] + w[j]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function readUnlocked(): boolean {
  try {
    return window.localStorage.getItem(UNLOCK_STORAGE_KEY) === PASSCODE_SHA256;
  } catch {
    return false;
  }
}

function saveUnlocked() {
  try {
    window.localStorage.setItem(UNLOCK_STORAGE_KEY, PASSCODE_SHA256);
    window.localStorage.removeItem(COOLDOWN_STORAGE_KEY);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function readCooldownRemaining(): number {
  try {
    const raw = window.localStorage.getItem(COOLDOWN_STORAGE_KEY);
    if (!raw) return 0;
    const until = Number(raw);
    if (!Number.isFinite(until)) return 0;
    return Math.max(0, until - Date.now());
  } catch {
    return 0;
  }
}

function saveCooldownUntil(untilMs: number) {
  try {
    window.localStorage.setItem(COOLDOWN_STORAGE_KEY, String(untilMs));
  } catch {
    // Ignore storage errors
  }
}

function clearCooldown() {
  try {
    window.localStorage.removeItem(COOLDOWN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function PasscodeGate({ children }: { children: React.ReactNode }) {
  const [unlocked, setUnlocked] = useState<boolean>(() => readUnlocked());
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(() => readCooldownRemaining() > 0);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  // Resume active cooldown if the user refreshes during the 3-second failure delay
  useEffect(() => {
    if (unlocked) return;
    const remaining = readCooldownRemaining();
    if (remaining <= 0) return;

    setIsVerifying(true);
    const timer = window.setTimeout(() => {
      clearCooldown();
      setIsVerifying(false);
      setError('Incorrect passcode. Please try again.');
      setShakeKey((k) => k + 1);
    }, remaining);

    return () => window.clearTimeout(timer);
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked) {
      document.title = 'Locked';
    }
  }, [unlocked]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying) return;

    const trimmed = pin.trim();
    if (!trimmed) {
      setError('Please enter a passcode.');
      setShakeKey((k) => k + 1);
      return;
    }

    setError(null);
    const digest = await sha256Hex(trimmed);

    if (digest === PASSCODE_SHA256) {
      saveUnlocked();
      setUnlocked(true);
      return;
    }

    // Wrong PIN: hold on a fake loading screen for 3 full seconds to discourage guessing
    const until = Date.now() + FAILURE_DELAY_MS;
    saveCooldownUntil(until);
    setIsVerifying(true);

    window.setTimeout(() => {
      clearCooldown();
      setIsVerifying(false);
      setPin('');
      setError('Incorrect passcode. Please try again.');
      setShakeKey((k) => k + 1);
    }, FAILURE_DELAY_MS);
  };

  if (unlocked) {
    return <>{children}</>;
  }

  return (
    <div className="fixed inset-0 z-[100] bg-black text-white flex items-center justify-center p-4 overflow-hidden select-none">
      {/* Subtle dark ambient glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(29,185,84,0.08),_transparent_55%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,_rgba(251,191,36,0.05),_transparent_50%)] pointer-events-none" />

      <AnimatePresence mode="wait">
        {isVerifying ? (
          <motion.div
            key="verifying"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full max-w-sm rounded-2xl bg-zinc-950/90 border border-white/10 p-8 sm:p-10 shadow-2xl backdrop-blur-xl flex flex-col items-center text-center gap-5"
          >
            <div className="w-14 h-14 rounded-full bg-zinc-900 border border-white/10 flex items-center justify-center">
              <Loader2 size={24} className="text-spotify-green animate-spin" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold tracking-tight text-white">Verifying passcode...</h1>
              <p className="text-xs text-zinc-400">Please wait while access is checked.</p>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key={`form-${shakeKey}`}
            onSubmit={handleSubmit}
            initial={shakeKey > 0 ? { x: -10 } : { opacity: 0, y: 12 }}
            animate={shakeKey > 0 ? { x: [0, -10, 10, -7, 7, -3, 3, 0] } : { opacity: 1, y: 0 }}
            transition={shakeKey > 0 ? { duration: 0.4 } : { duration: 0.25 }}
            className="relative z-10 w-full max-w-sm rounded-2xl bg-zinc-950/90 border border-white/10 p-7 sm:p-9 shadow-2xl backdrop-blur-xl space-y-6"
          >
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 rounded-full bg-zinc-900 border border-white/10 flex items-center justify-center shadow-inner">
                <Lock size={22} className="text-zinc-200" />
              </div>
              <div className="space-y-1">
                <h1 className="text-xl font-black tracking-tight text-white">Enter Passcode</h1>
                <p className="text-xs text-zinc-400">This site is locked. Enter the PIN to continue.</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="relative">
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter PIN"
                  aria-label="Passcode PIN"
                  className={`w-full rounded-xl bg-zinc-900 border px-4 py-3.5 pr-11 text-center text-base font-mono tracking-[0.3em] text-white placeholder:tracking-normal placeholder:font-sans placeholder:text-zinc-500 outline-none transition-colors ${
                    error
                      ? 'border-red-500/70 focus:border-red-400'
                      : 'border-white/10 focus:border-spotify-green'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? 'Hide passcode' : 'Show passcode'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {error && (
                <p className="text-xs font-medium text-red-400 text-center" role="alert">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-3 rounded-full bg-spotify-green hover:bg-spotify-green/90 active:scale-[0.98] disabled:opacity-50 text-black font-black text-sm tracking-wide transition-all cursor-pointer shadow-lg shadow-spotify-green/15"
            >
              Unlock
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
