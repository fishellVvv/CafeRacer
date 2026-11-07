# CafeRacer · Frontend

Workspace del frontend de CafeRacer, desarrollado con React, JavaScript/JSX y Vite sobre Node.js 24.x. Las dependencias se gestionan desde la raíz del repositorio mediante npm workspaces.

## Comandos

Ejecutar desde la raíz del repositorio:

- `npm run dev` o `npm run dev:frontend`: iniciar Vite para el frontend.
- `npm run dev:backend`: iniciar el backend en otra terminal.
- `npm run lint`: revisar frontend y backend con ESLint.
- `npm run lint --workspace=frontend`: revisar únicamente este workspace.
- `npm run build`: generar el frontend en `frontend/dist/`.
- `npm test`: ejecutar una vez las pruebas automatizadas de ambos workspaces, sin exigir PostgreSQL.
- `npm run test:watch --workspace=frontend`: ejecutar las pruebas en modo interactivo durante el desarrollo.

## Preparación parcial de I00.3

Se utilizan React Router 8.5.1 en modo declarativo y TanStack Query 5.106.1. `src/main.jsx` monta los proveedores de `src/app/Providers.jsx`, con un `QueryClient` estable y `BrowserRouter`; `src/App.jsx` conserva `/` y el fallback `*` y añade el listado `/establecimientos` de I01.3 y la ficha `/establecimientos/:establecimientoId` de I01.4 bajo el layout público. La ruta de inicio conserva la pantalla técnica temporal. Las URL desconocidas muestran una página no encontrada con un `Link` de regreso al inicio.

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

`src/components/layout/PublicLayout.jsx` aporta cabecera, pie, región principal y enlace de salto al contenido. Solo enlaza Inicio y Establecimientos; no anticipa controles de autenticación ni secciones futuras. Las tarjetas muestran nombre y dirección y reservan espacio para ausencia de imagen. El nombre CafeRacer se presenta como texto hasta disponer del recurso del logotipo, sin recrearlo. La composición parte de IF-02 y de los tokens vigentes, con tarjetas verticales en móvil y horizontales desde `48rem`. Sus enlaces montan la ficha de I01.4; se conserva la composición del listado, cuya revisión estética definitiva está pendiente.

Los dos archivos de pruebas iniciales del módulo añadieron 46 casos focalizados con respuestas controladas a las 17 pruebas técnicas anteriores. La función HTTP se comprobó inicialmente por un proxy Vite temporal contra Express y PostgreSQL vacío, sin modificar datos. El shell HTML no acredita renderizado: la revisión visual de escritorio/móvil, teclado en navegador, zoom, tecnologías de asistencia y CLS siguen pendientes por indisponibilidad del host de acceso al navegador. Los [resultados históricos y límites](../docs/10_bitacora_de_desarrollo.md#i013--listado-público-react-de-establecimientos) se conservan en la bitácora.

## Ficha pública de I01.4

`EstablishmentDetailPage` consulta `GET /api/v1/establishments/:id` mediante `getEstablishment`; conserva el identificador string, valida las once propiedades y los servicios y separa cada ficha en la caché `['establishments', 'detail', id]`. Reutiliza la política local del listado, transmite la cancelación y ofrece retorno por `Link`. Distingue carga, errores `400`/`404`, fallos técnicos con reintento y actualización fallida con datos anteriores; un `400`/`404` posterior oculta el contenido en caché. Los mensajes públicos no reproducen detalles internos de errores.

Los componentes de detalle, servicios y estados usan CSS Modules y los tokens existentes. La composición adapta IF-03 a datos reales de la API, con presentación, servicios e información práctica, sin imágenes definitivas, mapas, agenda ni aparcamiento. Omite bloques nulos y etiquetas vacías; mantiene todos los servicios y su orden, usa el tipo cuando no hay nombre propio e indica textualmente la indisponibilidad. No rediseña IF-02 ni modifica proveedores, backend o dependencias.

Se añaden 35 pruebas del cliente HTTP y 19 de la página, con dobles controlados, y se adapta la navegación de IF-02. En I01.4 se ejecutaron 117 pruebas satisfactorias del frontend y se omitieron las dos lecturas reales optativas; el estado posterior se recoge en el apartado de I01.5. La nueva comprobación real de IF-03 se activa de forma independiente, desde la raíz en PowerShell:

```powershell
$env:CAFERACER_LIVE_DETAIL = '1'
try {
  npm run test --workspace=frontend -- src/features/establishments/EstablishmentDetailPage.live.test.jsx
} finally {
  Remove-Item Env:CAFERACER_LIVE_DETAIL
}
```

Requiere el catálogo aprobado de tres locales en `caferacer_dev` y la configuración privada local existente del backend y Dbmate. Comprueba destino, rol y coincidencia de host/puerto antes de consultar; utiliza `caferacer_app`, solo lecturas y servidores temporales que cierra al terminar. Recorre listado → tres fichas → listado, valida un `400` y un `404` real y compara recuentos/huellas de las 23 tablas antes y después. Escribe únicamente su [evidencia propia](tests/evidence/establishment-detail-live.results.json), sin ejecutar semillas ni modificar sus evidencias históricas. En la ejecución histórica de I01.4, `CAFERACER_LIVE_DETAIL=1` dio 118 pruebas satisfactorias del frontend y omitió la prueba histórica del catálogo. El renderizado se realiza en jsdom con HTTP genuino; no acredita revisión visual en navegador ni la batería aislada de I01.5. Los [resultados actuales](../docs/10_bitacora_de_desarrollo.md#i014--ficha-pública-react-de-establecimiento) detallan las limitaciones.

## Comprobación con el catálogo persistido

El catálogo aprobado de Sevilla, Málaga y Granada está cargado en desarrollo mediante un [procedimiento independiente](../docs/11_entorno_local.md#51-establecimientos-aprobados-de-demostración). `EstablishmentsPage.live.test.jsx` comprueba los recuentos de tres locales/nueve tipos/dieciocho servicios/tres cuentas, el listado ordenado, las tres fichas API y sus tarjetas React con respuestas genuinas a través de Vite y Express temporales, como `caferacer_app`, sin insertar ni actualizar datos. Requiere activación explícita mediante `CAFERACER_LIVE_DEMO=1` en el proceso; se omite por defecto para que la suite ordinaria no dependa de una base local. Los comandos PowerShell, resultados y límites se recogen en entorno local y bitácora. La comprobación en jsdom no acredita inspección visual ni completa I01.4/I01.5.

## Pruebas iniciales

Vitest 5.1.0 comparte `vite.config.js` con Vite y utiliza jsdom 29.1.1, compatible con Node.js 24.x. React Testing Library, sus utilidades DOM, `user-event` y los matchers de `jest-dom` permiten comprobar comportamiento visible. `src/test/setup.js` limpia el DOM y restaura los dobles de prueba después de cada caso; los tests se sitúan junto al código probado y aíslan la caché de consultas.

Los 17 casos iniciales de `App.test.jsx`, `features/diagnostics/ApiHealthStatus.test.jsx` y `features/diagnostics/health.test.js` cubren inicio, rutas desconocidas, regreso mediante `Link`, historial atrás/adelante, carga, éxito, errores HTTP/red/JSON y cancelación al desmontar. Utilizan los proveedores reales de navegación y respuestas HTTP controladas dentro de las pruebas; no requieren Express ni PostgreSQL. La interceptación del enlace y el historial se comprueban en DOM simulado: no equivalen a una prueba E2E ni acreditan ausencia de recargas en navegador real. La comunicación HTTP real por proxy se verificó en la preparación anterior; la comprobación interactiva en navegador real continúa pendiente, sin resultado manual aportado por el usuario para esta unidad. La documentación estable y los resultados se encuentran en [docs/](../docs/00_indice.md).

## Integración aislada y navegador de I01.5

`EstablishmentsPage.postgres.test.jsx` añade cuatro pruebas React con HTTP genuino sobre `caferacer_test`: vacío real, listado → ficha BIGINT → listado en caché, datos opcionales/servicios ausentes y rechazo indistinguible de inactivos/inexistentes. Reutiliza los estados técnicos, reintentos, cancelación y cambios entre IDs ya cubiertos con dobles; no duplica esas baterías ni induce fallos en PostgreSQL. El backend incorpora Vitest y Supertest, y `npm test` desde la raíz revisa ambos workspaces: 134 pruebas ordinarias satisfactorias y 16 omitidas deliberadamente. La activación de integración da 148 satisfactorias y omite las dos lecturas históricas de desarrollo.

`e2e/establishments.spec.js` y `playwright.config.js` comprueban el recorrido en Chrome real con Playwright 1.65.0, contextos temporales y viewports 1440 × 900 y 390 × 844. Los dos casos ejecutados verifican datos persistidos, servicios indisponibles, nulos, errores directos, semántica básica, enlace de salto por teclado, fuentes y ausencia de desbordamiento. La navegación listado → ficha → listado conserva el documento y reutiliza la caché. El modo de desarrollo mantiene StrictMode: sus cancelaciones/remontajes iniciales pueden producir solicitudes repetidas; la comprobación de caché mide el retorno sin nuevas lecturas y no afirma una única petición para todos los montajes.

La configuración de destino, fixtures confirmadas y limpieza selectiva es común con las pruebas HTTP del backend, sin sustituir el pool real ni usar desarrollo. El [procedimiento local](../docs/11_entorno_local.md#9-integración-pública-aislada-de-i015) contiene requisitos, comandos de activación y límites de recuperación; no ejecutar estas pruebas en paralelo con otros escritores de la base. `npm run test:e2e --workspace=frontend` requiere activación explícita mediante `CAFERACER_POSTGRES_INTEGRATION=1` y Chrome instalado; los informes temporales se ignoran. Se conservan [evidencia React](tests/evidence/establishments-postgres.results.json), [evidencia Chrome](tests/evidence/establishments-browser.results.json) y dos capturas de fixtures. No modifica las semillas ni evidencias I00–I01.4, datos de desarrollo, componentes de producto o CSS. Revisión estética definitiva, auditoría WCAG completa, CLS y otros navegadores permanecen pendientes; no se atribuyen verificaciones manuales al usuario.
