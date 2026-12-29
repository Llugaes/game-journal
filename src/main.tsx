import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { LoftCase } from './components/LoftCase'
import './cabinet.css'
import './styles.css'
import './reader.css'
import './archive.css'
import './share.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {document.documentElement.dataset.caseEmbed === 'loft' ? <LoftCase /> : <App />}
  </StrictMode>
)
