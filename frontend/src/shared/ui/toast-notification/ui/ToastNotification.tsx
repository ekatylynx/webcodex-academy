// shared/ui/toast/ui/Toast.tsx
import * as RadixToast from '@radix-ui/react-toast';
import type { ToastItem } from '../model/ToastContext';
import './index.css';

interface ToastProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  return (
    <RadixToast.Root
      className={`${"toast"} ${[toast.type]}`}
      duration={toast.duration ?? 4000}
      onOpenChange={(open) => {
        if (!open) onDismiss(toast.id);
      }}
    >
      <RadixToast.Title className="toast-title">
        {toast.title}
      </RadixToast.Title>

      {toast.description && (
        <RadixToast.Description className="toast-description">
          {toast.description}
        </RadixToast.Description>
      )}

      <RadixToast.Close className="toast-close-btn" aria-label="Закрыть">
        ×
      </RadixToast.Close>
    </RadixToast.Root>
  );
}
