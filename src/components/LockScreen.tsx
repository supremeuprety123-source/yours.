import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
import { Delete, RefreshCw } from 'lucide-react';

function BlueBook() {
  return (
    <div className="y-lock-book" aria-hidden>
      <div className="y-lock-book-glow" />
      <div className="y-lock-book-scene">
        <div className="y-lock-book-board" />
        <div className="y-lock-book-spine" />
        <div className="y-lock-page y-lock-page-a" />
        <div className="y-lock-page y-lock-page-b" />
        <div className="y-lock-page y-lock-page-c" />
        <span className="y-lock-book-mark">Y</span>
      </div>
      <style>{`
        .y-lock-book { position: relative; width: 118px; height: 92px; margin-bottom: 1.15rem; }
        .y-lock-book-glow {
          position: absolute; inset: 18px 8px -6px;
          background: radial-gradient(ellipse at center, rgba(168,223,255,0.45), transparent 68%);
          filter: blur(10px);
          animation: y-lock-glow 3.2s ease-in-out infinite;
        }
        .y-lock-book-scene {
          position: absolute; inset: 8px 10px 10px;
          perspective: 900px;
          transform-style: preserve-3d;
        }
        .y-lock-book-board {
          position: absolute; inset: 4px 2px 4px 10px;
          border-radius: 3px 10px 10px 3px;
          background: linear-gradient(165deg, #1a4d72 0%, #0c2238 55%, #163e5e 100%);
          border: 1px solid rgba(168,223,255,0.45);
          box-shadow: 0 14px 28px rgba(0,0,0,0.38), inset 0 0 0 1px rgba(168,223,255,0.12);
        }
        .y-lock-book-spine {
          position: absolute; left: 4px; top: 2px; bottom: 2px; width: 10px;
          border-radius: 4px 1px 1px 4px;
          background: linear-gradient(90deg, #7ec8f0, #e8f7ff 45%, #5aa6d4);
          box-shadow: 0 0 16px rgba(168,223,255,0.45);
        }
        .y-lock-page {
          position: absolute; left: 16px; top: 8px; width: 74px; height: 60px;
          border-radius: 1px 7px 7px 1px;
          transform-origin: left center;
          transform-style: preserve-3d;
          backface-visibility: hidden;
          animation: y-lock-flip 3.6s ease-in-out infinite;
        }
        .y-lock-page-a { background: linear-gradient(180deg, #f7fcff, #c5e7ff); animation-delay: 0s; }
        .y-lock-page-b { background: linear-gradient(180deg, #e4f4ff, #8ecff2); animation-delay: -1.2s; }
        .y-lock-page-c { background: linear-gradient(180deg, #d2ecff, #5eb6e4); animation-delay: -2.4s; }
        .y-lock-book-mark {
          position: absolute; right: 18px; top: 22px;
          font-size: 18px; font-weight: 650; letter-spacing: 0.04em;
          color: rgba(232,247,255,0.92);
          text-shadow: 0 0 12px rgba(168,223,255,0.7);
          pointer-events: none;
        }
        @keyframes y-lock-flip {
          0%, 8% { transform: rotateY(0deg); }
          38%, 70% { transform: rotateY(-168deg); }
          100% { transform: rotateY(-168deg); }
        }
        @keyframes y-lock-glow {
          0%, 100% { opacity: 0.55; }
          50% { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .y-lock-page, .y-lock-book-glow { animation: none; }
        }
      `}</style>
    </div>
  );
}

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
        <BlueBook />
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
