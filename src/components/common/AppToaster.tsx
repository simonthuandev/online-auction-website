import React from 'react';
import { Toaster } from 'sonner';

/**
 * Global Sonner toaster styled to DESIGN.md hairline aesthetic.
 */
export const AppToaster: React.FC = () => {
  return (
    <Toaster
      position="bottom-right"
      visibleToasts={4}
      closeButton
      toastOptions={{
        unstyled: false,
        classNames: {
          toast:
            'bg-surface text-ink border border-hairline rounded-xl shadow-md font-sans text-sm',
          title: 'font-semibold text-ink text-sm',
          description: 'text-muted text-xs leading-relaxed',
          closeButton:
            'bg-surface border border-hairline text-muted hover:text-ink',
          success: 'border-emerald-border',
          error: 'border-danger-border',
          warning: 'border-amber-border',
        },
      }}
    />
  );
};
