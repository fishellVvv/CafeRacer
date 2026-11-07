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

Se utilizan React Router 8.5.1 en modo declarativo y TanStack Query 5.106.1. `src/main.jsx` monta los proveedores de `src/app/Providers.jsx`, con un `QueryClient` estable y `BrowserRouter`; `src/App.jsx` conserva `/` y el fallback `*` y añade el listado `/establecimientos` de I01.3 bajo el layout público. La ruta de inicio conserva la pantalla técnica temporal. Las URL desconocidas muestran una página no encontrada con un `Link` de regreso al inicio.

El código se agrupa por funcionalidades en `src/features/`, con preparación técnica en `home/` y `diagnostics/`, y consulta pública en `establishments/`. El diagnóstico consulta `GET /api/v1/health` con TanStack Query y `fetch`, conserva `Accept: application/json` y valida mínimamente la respuesta. La señal de cancelación de la consulta se transmite a `fetch`. El diagnóstico conserva su política local; I01.3 concreta por separado la del listado, sin cambiar las opciones globales. Durante el desarrollo, el proxy de Vite redirige `/api` a `http://localhost:3000`.

I00.3 se organiza en dos unidades lógicas de Git: infraestructura técnica del frontend, publicada mediante `9f11410`, y base visual y componentes de interfaz, con decisiones documentales publicadas en `8dc0357` y base CSS en `9322cc3`. La consolidación posterior completa los fundamentos y conserva la presentación provisional de las vistas técnicas; su revisión visual y cierre global siguen pendientes. I00.3 no implementó pantallas funcionales. I01.3 añade posteriormente el listado; el despliegue y su fallback siguen pendientes.

## Base visual inicial

`src/index.css` importa seis archivos de tokens por responsabilidad en `src/styles/tokens/`, junto con `fonts.css`, `reset.css` y `base.css`. El tema es exclusivamente oscuro y utiliza colores sólidos. Los estilos visuales de las dos vistas técnicas se comparten mediante `src/styles/TechnicalPage.module.css`, en una ubicación neutral; los encabezados y botones no reciben presentación visual global. Se mantienen contenido, rutas y comportamiento del diagnóstico HTTP.

Los 134 tokens incorporan los 39 primitivos, 22 de los 23 semánticos históricos y las 23 medidas de Figma, además de las decisiones posteriores. Los prefijos de paleta son `--palette-slate-*`, `--palette-coffee-*`, `--palette-steel-*` y `--palette-rust-*`, correspondientes a Pizarra, Café, Acero y Teja, sin alias CSS españoles. `--color-action-primary-hover` conserva el aspecto del enlace mediante Coffee 100. Las tres alturas de referencia de tarjetas se expresan en `rem`, sin imponerlas a las interfaces. La [auditoría de cobertura y excepción de icon-outline](../docs/07_navegacion_e_interfaces.md#751-cobertura-de-los-fundamentos-y-excepciones) distingue variables históricas y propiedades CSS posteriores.

Se mantienen los colores de estados, espaciados en `rem`, contenedores de `82.5rem` y `42rem`, margen lateral fluido, tamaños de controles e iconos 12/20/28 px y radios. Antonio usa una escala fluida para titulares; Manrope conserva los tamaños de texto aprobados, incluidos `0.625rem` para las referencias de 10 px. No se crean componentes sin uso ni se instala Lucide. `StatusBadge neutral` conserva su correspondencia cromática pendiente.

Antonio y Manrope se sirven desde `public/fonts/`, con precarga, `font-display: swap`, rangos variables originales y licencias SIL OFL 1.1 conservadas. La [procedencia y condiciones de uso](public/fonts/README.md) incluyen archivos, revisión oficial y hashes. La aplicación no descarga fuentes de terceros en ejecución. Las comprobaciones estáticas y HTTP no acreditan carga visual, rendimiento ni CLS en navegador; estos puntos, responsive y accesibilidad siguen pendientes de revisión. El detalle de implementación se recoge en [arquitectura](../docs/06_arquitectura.md#310-base-visual-inicial-de-i003).

## Listado público de I01.3

`src/features/establishments/` separa acceso HTTP, página, tarjetas, estados y CSS Modules. `getEstablishments` usa `fetch` nativo con `Accept: application/json` y señal de cancelación, reconoce errores RFC 9457 sin trasladar sus mensajes a la interfaz y comprueba la colección y sus cinco campos. Conserva identificadores como strings, coordenadas numéricas y orden del servidor, sin filtros, proximidad ni datos ficticios en los componentes.

La consulta `['establishments', 'list']` conserva datos públicos en memoria con `staleTime: 60_000`, sin reintentos automáticos, sondeo ni recarga al recuperar el foco. Mantiene los valores predeterminados de montaje, reconexión y recogida de caché de TanStack Query; el reintento manual es un GET seguro y se bloquean activaciones duplicadas mientras se consulta. Los estados diferencian skeleton, éxito, vacío, fallo y actualización fallida con listado anterior identificado como tal.

`src/components/layout/PublicLayout.jsx` aporta cabecera, pie, región principal y enlace de salto al contenido. Solo enlaza Inicio y Establecimientos; no anticipa controles de autenticación ni secciones futuras. Las tarjetas muestran nombre y dirección y reservan espacio para ausencia de imagen. El nombre CafeRacer se presenta como texto hasta disponer del recurso del logotipo, sin recrearlo. La composición parte de IF-02 y de los tokens vigentes, con tarjetas verticales en móvil y horizontales desde `48rem`. Las tarjetas enlazan a la URL de detalle, que conserva el fallback de página no encontrada hasta I01.4; no existe ficha provisional.

Los dos archivos de pruebas del módulo añaden 46 casos focalizados con respuestas controladas; `npm test` ejecuta 63 pruebas en total. La función HTTP se ha comprobado realmente por un proxy Vite temporal contra Express y PostgreSQL vacío, sin modificar datos. El shell HTML no acredita renderizado: la revisión visual de escritorio/móvil, teclado en navegador, zoom, tecnologías de asistencia y CLS siguen pendientes por indisponibilidad del host de acceso al navegador. Los [resultados y límites](../docs/10_bitacora_de_desarrollo.md#i013--listado-público-react-de-establecimientos) se registran en la bitácora.

## Comprobación con el catálogo persistido

El catálogo aprobado de Sevilla, Málaga y Granada está cargado en desarrollo mediante un [procedimiento independiente](../docs/11_entorno_local.md#51-establecimientos-aprobados-de-demostración). `EstablishmentsPage.live.test.jsx` comprueba los recuentos de tres locales/nueve tipos/dieciocho servicios/tres cuentas, el listado ordenado, las tres fichas API y sus tarjetas React con respuestas genuinas a través de Vite y Express temporales, como `caferacer_app`, sin insertar ni actualizar datos. Requiere activación explícita mediante `CAFERACER_LIVE_DEMO=1` en el proceso; se omite por defecto para que la suite ordinaria no dependa de una base local. Los comandos PowerShell, resultados y límites se recogen en entorno local y bitácora. La comprobación en jsdom no acredita inspección visual ni completa I01.4/I01.5.

## Pruebas iniciales

Vitest 5.1.0 comparte `vite.config.js` con Vite y utiliza jsdom 29.1.1, compatible con Node.js 24.x. React Testing Library, sus utilidades DOM, `user-event` y los matchers de `jest-dom` permiten comprobar comportamiento visible. `src/test/setup.js` limpia el DOM y restaura los dobles de prueba después de cada caso; los tests se sitúan junto al código probado y aíslan la caché de consultas.

Los 17 casos iniciales de `App.test.jsx`, `features/diagnostics/ApiHealthStatus.test.jsx` y `features/diagnostics/health.test.js` cubren inicio, rutas desconocidas, regreso mediante `Link`, historial atrás/adelante, carga, éxito, errores HTTP/red/JSON y cancelación al desmontar. Utilizan los proveedores reales de navegación y respuestas HTTP controladas dentro de las pruebas; no requieren Express ni PostgreSQL. La interceptación del enlace y el historial se comprueban en DOM simulado: no equivalen a una prueba E2E ni acreditan ausencia de recargas en navegador real. La comunicación HTTP real por proxy se verificó en la preparación anterior; la comprobación interactiva en navegador real continúa pendiente, sin resultado manual aportado por el usuario para esta unidad. La documentación estable y los resultados se encuentran en [docs/](../docs/00_indice.md).
