import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './cabinet.css'
import './styles.css'
import './reader.css'
import './archive.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
