// Point d'entrée de la maquette D (servie par Vite sur /prototype-d/, hors de l'application).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles/tokens.css'
import './styles/components.css'
import './styles/layout.css'

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
