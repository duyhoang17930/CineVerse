const dataMode = import.meta.env.VITE_CINEVERSE_DATA_MODE

export const fixtureMode =
  import.meta.env.DEV && (dataMode === undefined || dataMode === 'fixtures')
export const apiMode = dataMode === 'api'
