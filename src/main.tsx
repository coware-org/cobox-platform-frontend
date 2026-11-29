import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import './index.css'
import App from './App.tsx'
import { store } from './store'
import { AppProviders, Auth0ProviderWithNavigate, Auth0TokenBridge } from './app/providers'
import { ErrorBoundary } from '@/components/shared'
import { Auth0ConfigError, readAuth0Config } from './config/auth0Config'

const root = createRoot(document.getElementById('root')!)

let auth0Config: ReturnType<typeof readAuth0Config> | null = null
try {
  auth0Config = readAuth0Config(import.meta.env)
} catch (error) {
  if (!(error instanceof Auth0ConfigError)) throw error
  console.error(error.message)
  root.render(
    <main role="alert" style={{ fontFamily: 'sans-serif', padding: '2rem', maxWidth: 640 }}>
      <h1>Configuración incompleta</h1>
      <p>La aplicación no puede iniciar sesión porque faltan variables de entorno: {error.missing.join(', ')}.</p>
      <p>Revisa .env.example y la configuración del despliegue.</p>
    </main>,
  )
}

if (auth0Config) root.render(
  <StrictMode>
    <ErrorBoundary>
      <Provider store={store}>
        <AppProviders>
          <BrowserRouter>
            <Auth0ProviderWithNavigate
              domain={auth0Config.domain}
              clientId={auth0Config.clientId}
              audience={auth0Config.audience}
            >
              <Auth0TokenBridge>
                <App />
              </Auth0TokenBridge>
            </Auth0ProviderWithNavigate>
          </BrowserRouter>
        </AppProviders>
      </Provider>
    </ErrorBoundary>
  </StrictMode>,
)