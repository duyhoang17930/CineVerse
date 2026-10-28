/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CINEVERSE_DATA_MODE?: 'fixtures' | 'api'
  readonly VITE_PUBLIC_API_BASE_URL?: string
  readonly VITE_CINEVERSE_UI_ACCEPTED?: 'true' | 'false'
}
