import './tokens.css'
import './index.css'
import './suppress-defaultprops-error-message.ts'
import React from 'react'
import ReactDOM from 'react-dom/client'

const root = ReactDOM.createRoot(document.getElementById('root')!)

/* A build with VITE_MOCK_API answers the API from inside the page (src/mock-api), which has to be in place before
 * the app reads its API address, so the app loads after it. */
const start = async () => {
    if (import.meta.env.VITE_MOCK_API) {
        await import('./mock-api/install.ts')
    }
    const { App } = await import('./app/index.ts')
    if (import.meta.env.VITE_SUPRESS_STRICT_MODE) {
        root.render(<App />)
    } else {
        root.render(
            <React.StrictMode>
                <App />
            </React.StrictMode>
        )
    }
}

void start()
