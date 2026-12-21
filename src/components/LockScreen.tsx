import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
import { Delete, RefreshCw } from 'lucide-react';

export default function LockScreen() {
  const { profile, unlockAndSync } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    if (pin.length === 4 && !unlocking) {
      if (pin === profile?.pin) {
        setUnlocking(true);
        unlockAndSync().finally(() => setUnlocking(false));
      } else {
        setError(true);
        setTimeout(() => { setPin(''); setError(false); }, 600);
      }
    }
  }, [pin, profile, unlockAndSync, unlocking]);

  const handleKey = (key: string) => {
    if (unlocking) return;
    if (key === 'del') {
      setPin(p => p.slice(0, -1));
      return;
    }
    if (pin.length < 4 && !error) setPin(p => p + key);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 overflow-hidden">
      <div className="absolute inset-0 bg-transparent" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_-10%,rgba(168,223,255,0.14),transparent_55%)]" />
      <div className="absolute bottom-[-10%] left-1/2 -translate-x-1/2 h-72 w-72 rounded-full bg-[#A8DFFF]/[0.05] blur-3xl" />

      <div className="relative z-10 mb-12 flex flex-col items-center">
        <div className="y-mark y-breathe mb-5 h-[4.75rem] w-[4.75rem] text-3xl">Y</div>
        <h1 className="y-wordmark mt-1 text-[2rem]">Yours</h1>
        <p className="mt-2.5 text-sm text-[#8B9BB8]">
          {profile?.name ? `Welcome back, ${profile.name}` : 'Welcome back'}
        </p>
        <p className="mt-1 text-[11px] text-[#5A7094] max-w-[16rem] text-center">
          Enter your PIN to open this device
        </p>
      </div>

      {unlocking ? (
        <div className="relative z-10 flex flex-col items-center gap-3 mb-12">
          <RefreshCw size={22} className="text-[#A8DFFF] animate-spin" />
          <p className="text-sm text-[#8B9BB8]">Bringing your data up to date…</p>
        </div>
      ) : (
        <>
          <motion.div
            animate={error ? { x: [-10, 10, -10, 10, 0] } : { x: 0 }}
            transition={{ duration: 0.4 }}
            className="relative z-10 mb-9 flex gap-3.5"
          >
            {[0, 1, 2, 3].map(i => (
              <div
                key={i}
                className={`h-3.5 w-3.5 rounded-full border-2 transition-all duration-200 ${
                  error
                    ? 'border-[#FF8A9A] bg-[#FF8A9A] scale-110'
                    : pin.length > i
                    ? 'border-[#A8DFFF] bg-[#A8DFFF] shadow-[0_0_14px_rgba(168,223,255,0.55)] scale-110'
                    : 'border-[#24344E] bg-transparent'
                }`}
              />
            ))}
          </motion.div>
          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="relative z-10 mb-6 text-sm text-[#FF8A9A]"
              >
                Incorrect PIN
              </motion.p>
            )}
          </AnimatePresence>
        </>
      )}

      <input ref={inputRef} type="hidden" value={pin} readOnly />

      <div className="relative z-10 grid grid-cols-3 gap-3.5">
        {['1','2','3','4','5','6','7','8','9'].map(key => (
          <button
            key={key}
            onClick={() => handleKey(key)}
            disabled={unlocking}
            className="y-glass-key"
          >
            {key}
          </button>
        ))}
        <div className="h-[4.35rem] w-[4.35rem]" />
        <button
          onClick={() => handleKey('0')}
          disabled={unlocking}
          className="h-[4.35rem] w-[4.35rem] rounded-full border border-[rgba(210,230,255,0.08)] bg-[rgba(210,230,255,0.03)] text-xl font-medium text-[#F4F8FF] hover:border-[#A8DFFF]/30 hover:bg-[rgba(168,223,255,0.08)] active:scale-95 transition-all duration-150 disabled:opacity-40"
        >
          0
        </button>
        <button
          onClick={() => handleKey('del')}
          disabled={unlocking}
          className="h-[4.35rem] w-[4.35rem] rounded-full flex items-center justify-center text-[#8B9BB8] hover:text-[#F4F8FF] hover:bg-white/[0.04] transition-colors disabled:opacity-40"
        >
          <Delete size={22} />
        </button>
      </div>

      <p className="relative z-10 mt-14 text-[11px] tracking-[0.12em] uppercase text-[#5A7094]">
        Enter PIN
      </p>
    </div>
  );
}
