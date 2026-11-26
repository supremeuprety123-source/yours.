import { type ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  message: string;
  action?: ReactNode;
}

export default function EmptyState({ icon, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      {icon && (
        <div className="y-mark mb-4 h-16 w-16 text-[#A8DFFF]">
          {icon}
        </div>
      )}
      <p className="text-sm text-[#8B9BB8] leading-relaxed max-w-[18rem]">{message}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
