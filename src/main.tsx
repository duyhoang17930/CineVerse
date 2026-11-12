import React from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { AuthLinkLanding } from './AuthLinkLanding'
import { apiMode, fixtureMode } from './api/mode'
import './styles.css'

const apiConfigured = Boolean(import.meta.env.VITE_PUBLIC_API_BASE_URL?.trim())
const productionUiAccepted = import.meta.env.VITE_CINEVERSE_UI_ACCEPTED === 'true'
const appAvailable =
  fixtureMode || (apiMode && apiConfigured && (import.meta.env.DEV || productionUiAccepted))
const authLink =
  window.location.pathname === '/auth/callback' || window.location.pathname === '/auth/recovery'

function ApiUnavailable() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f7f8] px-5 py-16 text-center text-[#202027]">
      <section className="max-w-lg rounded-3xl bg-white p-8 shadow-xl sm:p-12">
        <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-[#fff0e3] text-brand">
          <span className="text-2xl font-black">CV</span>
        </div>
        <p className="mt-6 text-xs font-black uppercase tracking-[.2em] text-brand">
          CineVerse Cinema
        </p>
        <h1 className="mt-3 text-2xl font-black sm:text-3xl">
          Dá»‹ch vá»¥ Ä‘ang Ä‘Æ°á»£c káº¿t ná»‘i
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#65656e]">
          CineVerse chÆ°a thá»ƒ táº£i dá»¯ liá»‡u ráº¡p. Vui lÃ²ng thá»­ láº¡i sau.
        </p>
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {authLink ? <AuthLinkLanding /> : appAvailable ? <App /> : <ApiUnavailable />}
  </React.StrictMode>,
)
