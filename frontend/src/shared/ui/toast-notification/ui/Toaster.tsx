// shared/ui/toast/ui/Toaster.tsx
import * as RadixToast from '@radix-ui/react-toast';
import { useToast } from '../model/ToastContext';
import { Toast } from '../ui/ToastNotification';
import './index.css';

export function Toaster() {
  const { toasts, dismiss } = useToast();

  return (
    <RadixToast.Provider swipeDirection="right">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={dismiss} />
      ))}

      <RadixToast.Viewport className="viewport" />
    </RadixToast.Provider>
  );
}
