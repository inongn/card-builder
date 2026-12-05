import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './styles/index.css'
import App from './App'
import { LocaleProvider } from './i18n'

registerSW({ immediate: true })

const FONT_FACES = [
  '400 1em "Google Sans"',
  '700 1em "Google Sans"',
  'italic 400 1em "Google Sans"',
  '400 1em "Google Sans Flex"',
  '400 1em "Material Icons"',
]
const FONT_TIMEOUT_MS = 3000

/**
 * mdui components (the extended FAB above all) measure their content when they connect. Mounting before the faces are
 * loaded makes them size against the fallback font, so the first render waits for the (precached, preloaded) fonts.
 * A timeout keeps a failed font request from blocking the app.
 */
function fontsReady(): Promise<unknown> {
  if (typeof document === 'undefined' || !document.fonts?.load) return Promise.resolve()
  const loaded = Promise.all(FONT_FACES.map(face => document.fonts.load(face, 'a'))).catch(() => {})
  return Promise.race([loaded, new Promise(resolve => setTimeout(resolve, FONT_TIMEOUT_MS))])
}

fontsReady().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <LocaleProvider>
        <App />
      </LocaleProvider>
    </StrictMode>,
  )
})
