import type { PropsWithChildren } from "react";

import { ThemeProvider } from "@/shared/lib/theme";
import { TanstackProviders } from "./TanstackProviders";
import { ToastProvider, Toaster } from '@/shared/ui/toast-notification'

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <TanstackProviders>
      <ThemeProvider>
        <ToastProvider>
          {children}
          <Toaster />
        </ToastProvider>
      </ThemeProvider>
    </TanstackProviders>

  );
}
