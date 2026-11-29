import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { AppProviders } from './providers/AppProviders'
import { Layout } from './layout/Layout'

import '@/app/styles/index.css'
import "@radix-ui/themes/styles.css"
import { AppRouter } from './routing'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
      <AppProviders>
        <Layout>
          <AppRouter />
        </Layout>
      </AppProviders>
  </StrictMode>
)
