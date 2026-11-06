# CafeRacer · Frontend

Workspace del frontend de CafeRacer, desarrollado con React, JavaScript/JSX y Vite sobre Node.js 24.x. Las dependencias se gestionan desde la raíz del repositorio mediante npm workspaces.

## Comandos

Ejecutar desde la raíz del repositorio:

- `npm run dev` o `npm run dev:frontend`: iniciar Vite para el frontend.
- `npm run dev:backend`: iniciar el backend en otra terminal.
- `npm run lint`: revisar frontend y backend con ESLint.
- `npm run lint --workspace=frontend`: revisar únicamente este workspace.
- `npm run build`: generar el frontend en `frontend/dist/`.
- `npm test`: ejecutar una vez las pruebas automatizadas del frontend.
- `npm run test:watch --workspace=frontend`: ejecutar las pruebas en modo interactivo durante el desarrollo.

## Preparación parcial de I00.3

Se utilizan React Router 8.5.1 en modo declarativo y TanStack Query 5.106.1. `src/main.jsx` monta los proveedores de `src/app/Providers.jsx`, con un `QueryClient` estable y `BrowserRouter`; `src/App.jsx` declara `/` y el fallback `*`. La ruta de inicio conserva la pantalla técnica temporal. Las URL desconocidas muestran una página no encontrada con un `Link` de regreso al inicio.

El código se agrupa en `src/features/home/` y `src/features/diagnostics/`. El diagnóstico consulta `GET /api/v1/health` con TanStack Query y `fetch`, conserva `Accept: application/json` y valida mínimamente la respuesta. La señal de cancelación de la consulta se transmite a `fetch`. Solo esta consulta desactiva reintentos y revalidación al recuperar el foco; las políticas de consultas funcionales se concretarán con sus incrementos. Durante el desarrollo, el proxy de Vite redirige `/api` a `http://localhost:3000`.

I00.3 se organiza en dos unidades lógicas de Git: infraestructura técnica del frontend, que incluye esta configuración y las pruebas iniciales, y base visual y componentes de interfaz. La segunda unidad sigue pendiente: tokens, CSS Modules y adaptación visual se incorporarán antes del cierre global de I00.3. Las pantallas funcionales, el despliegue y su fallback no están implementados.

## Pruebas iniciales

Vitest 5.1.0 comparte `vite.config.js` con Vite y utiliza jsdom 29.1.1, compatible con Node.js 24.x. React Testing Library, sus utilidades DOM, `user-event` y los matchers de `jest-dom` permiten comprobar comportamiento visible. `src/test/setup.js` limpia el DOM y restaura los dobles de prueba después de cada caso; los tests se sitúan junto al código probado y aíslan la caché de consultas.

Los 17 casos de `App.test.jsx`, `features/diagnostics/ApiHealthStatus.test.jsx` y `features/diagnostics/health.test.js` cubren inicio, rutas desconocidas, regreso mediante `Link`, historial atrás/adelante, carga, éxito, errores HTTP/red/JSON y cancelación al desmontar. Utilizan los proveedores reales de navegación y respuestas HTTP controladas dentro de las pruebas; no requieren Express ni PostgreSQL. La interceptación del enlace y el historial se comprueban en DOM simulado: no equivalen a una prueba E2E ni acreditan ausencia de recargas en navegador real. La comunicación HTTP real por proxy se verificó en la preparación anterior; la comprobación interactiva en navegador real continúa pendiente, sin resultado manual aportado por el usuario para esta unidad. La documentación estable y los resultados se encuentran en [docs/](../docs/00_indice.md).
