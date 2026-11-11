import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, createRoutesFromElements, RouterProvider } from 'react-router'
import './index.css'
import { routeElements } from './app/App/routeElements.jsx'
import Providers from './app/Providers/Providers.jsx'

const router = createBrowserRouter(createRoutesFromElements(routeElements()))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
)
