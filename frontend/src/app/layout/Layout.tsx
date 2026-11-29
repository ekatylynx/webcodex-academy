import type { ReactNode } from "react";

import { Header } from "@/widgets/header";

import './layout.css'

type Props = { children: ReactNode };

export function Layout({ children }: Props) {
  return (
    <div className="app">
      <Header />
      <main className="app-layout">
        {children}
      </main>
    </div>
  );
}
