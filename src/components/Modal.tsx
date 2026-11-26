import { type ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidth?: string;
}

export default function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }: ModalProps) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5">
      <div className="absolute inset-0 bg-[#05070E]/70 backdrop-blur-md" onClick={onClose} />
      <div
        className={`y-panel relative w-full ${maxWidth} max-h-[92dvh] sm:max-h-[88vh] overflow-y-auto rounded-t-[1.75rem] sm:rounded-[1.5rem] shadow-[0_30px_80px_-24px_rgba(0,0,0,0.75)]`}
        role="dialog"
        aria-modal
      >
        <div className="sm:hidden flex justify-center pt-3">
          <div className="h-1 w-11 rounded-full bg-white/20" />
        </div>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-[#0C1220]/70 backdrop-blur-xl px-5 py-4">
          <h2 className="text-[1.05rem] font-semibold text-white tracking-tight">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-[#8B9BB8] hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-5 pb-9 sm:pb-5">{children}</div>
      </div>
    </div>
  );
}
