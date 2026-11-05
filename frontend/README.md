# CafeRacer · Frontend

Workspace del frontend de CafeRacer, desarrollado con React, JavaScript/JSX y Vite sobre Node.js 24.x. Las dependencias se gestionan desde la raíz del repositorio mediante npm workspaces.

## Comandos

Ejecutar desde la raíz del repositorio:

- `npm run dev` o `npm run dev:frontend`: iniciar Vite para el frontend.
- `npm run dev:backend`: iniciar el backend en otra terminal.
- `npm run lint`: revisar frontend y backend con ESLint.
- `npm run lint --workspace=frontend`: revisar únicamente este workspace.
- `npm run build`: generar el frontend en `frontend/dist/`.

## Estado de I00.1

La pantalla temporal consulta `GET /api/v1/health` mediante `fetch` y muestra el estado de la API. Durante el desarrollo, el proxy de Vite redirige `/api` a `http://localhost:3000`.

La navegación, TanStack Query, la base visual, los tokens y los CSS Modules corresponden a I00.3. La documentación estable y la planificación se encuentran en [docs/](../docs/00_indice.md).
