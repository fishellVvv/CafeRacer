# CafeRacer

**Trabajo Fin de Grado** · **Desarrollo de Aplicaciones Web**

**Alumno:** Víctor García Vigil  
**Tutor:** José Manuel Prieto Gordo  
**Curso:** 2026  
**Estado:** Implementación verificada por incrementos hasta I06.4 en sus alcances locales. I06.5 cerrado en su alcance técnico mínimo, con PostgreSQL en Neon y despliegue funcional en Vercel Production.

## Descripción

CafeRacer es un proyecto de aplicación web para el Trabajo Fin de Grado del ciclo de Desarrollo de Aplicaciones Web.

El proyecto plantea una plataforma para una franquicia ficticia de establecimientos inspirados en la cultura café racer, scrambler y en la reinterpretación contemporánea de la estética de las motos clásicas.

Los establecimientos se conciben como espacios de encuentro para moteros, combinando cafetería, aparcamiento, eventos, actividades, rutas y merchandising dentro de una experiencia de franquicia orientada a la cultura de la moto.

La plataforma cuenta con una zona pública y diferentes áreas privadas según los permisos de cada usuario.

## Objetivo académico

El objetivo del proyecto es diseñar, desarrollar, documentar y desplegar una aplicación web completa que permita demostrar de forma integrada competencias propias del ciclo de Desarrollo de Aplicaciones Web.

Entre ellas:

- Desarrollo frontend responsive
- Programación del lado servidor
- Comunicación cliente-servidor mediante API
- Diseño y gestión de bases de datos relacionales
- Autenticación de usuarios
- Autorización mediante roles
- Validación de datos
- Aplicación de reglas de negocio
- Seguridad
- Pruebas
- Despliegue
- Control de versiones

## Funcionalidades principales

CafeRacer contempla cinco actores funcionales:

- **Visitante:** consulta de la información pública de la franquicia y sus establecimientos
- **Usuario registrado:** acceso a funcionalidades privadas, créditos y servicios que requieren autenticación
- **Socio con membresía activa:** acceso a ventajas y servicios exclusivos de la membresía CafeRacer
- **Gestor de establecimiento:** gestión operativa de los recursos correspondientes a su establecimiento
- **Administrador general:** gestión global de la plataforma

El registro de usuarios es gratuito. La membresía es opcional y se diferencia del rol administrativo de cada cuenta.

El alcance funcional incluye:

- Consulta de establecimientos y sus servicios
- Localización del establecimiento CafeRacer más cercano mediante geolocalización autorizada
- Registro, autenticación y gestión del perfil de usuario
- Membresías mensuales, trimestrales, semestrales y anuales
- Sistema interno de créditos, asignaciones y recompensas
- Catálogo público de rutas para motos
- Descarga de archivos GPX para socios con membresía activa
- Organización de salidas en moto vinculadas a rutas
- Publicación y gestión de eventos
- Reservas de eventos, salidas organizadas y plazas de aparcamiento
- Catálogo informativo de merchandising
- Administración de establecimientos y recursos según los permisos de cada rol
- Trazabilidad de operaciones relevantes e historiales funcionales

Las reservas están sujetas a las condiciones de acceso, disponibilidad, capacidad y créditos correspondientes.

El catálogo de merchandising tiene carácter informativo y lo gestiona el administrador general.

El comercio electrónico completo, los pagos online, los pedidos y otras funcionalidades avanzadas quedan fuera del alcance inicial del TFG.

## Arquitectura y tecnologías confirmadas

CafeRacer sigue una arquitectura cliente-servidor con backend monolítico modular:

- **Frontend:** React SPA con JavaScript y JSX, Vite, React Router, hooks y Context; TanStack Query y `fetch` para datos de la API; HTML semántico, CSS Modules y tokens mediante propiedades CSS.
- **Backend:** Node.js 24 LTS, ES Modules y Express 5; API HTTP orientada a REST con intercambio principalmente JSON, validación con Zod y errores conforme a RFC 9457.
- **Datos:** PostgreSQL 18, SQL directo y parametrizado mediante `pg`, sin ORM; migraciones versionadas con Dbmate.
- **Infraestructura:** primer despliegue funcional en Vercel Services, con distribución estática y backend mediante Functions, conectado a Neon PostgreSQL 18.6. Las galerías y el GPX se comprobaron con Vercel Blob privado de Development. Su integración en Production sigue sin acreditar.

El recorrido público de I01 y la identidad de I02 se amplían en I03.1–I03.8 con la consulta y gestión de contenidos. I04 incorpora membresías y créditos e I05 integra reservas, participantes, cancelaciones y reintegros. I06.1–I06.4 incorporan imágenes y GPX, auditoría, consultas y dashboards, y desactivación completa de cuentas. El alcance comprobado de cada incremento figura en el [seguimiento de implementación](./docs/08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación).

El [primer despliegue funcional de CafeRacer](https://caferacer-omega.vercel.app) correspondiente a `aa6184f` permitió comprobar un recorrido React–HTTP–Neon en Production. El cierre mínimo de I06.5 recoge además cuatro migraciones aplicadas en Neon, la CI ordinaria satisfactoria en GitHub Actions y comprobaciones puntuales de Preview y acceso administrativo. La primera invocación automática del cron de membresías devolvió HTTP 200 según la inspección manual del panel de Vercel. Se desconoce si había créditos pendientes o si se produjo algún abono. Véase el [estado técnico de I06.5](./docs/11_entorno_local.md#121-estado-técnico-mínimo-de-i065-y-anotación-de-cron).

Las migraciones Dbmate son la fuente de verdad del esquema. [`backend/db/schema.sql`](./backend/db/schema.sql) se genera automáticamente y se versiona como representación del resultado; no debe editarse manualmente. Su regeneración desde pruebas se describe en el [procedimiento local](./docs/11_entorno_local.md#41-generación-y-versionado-de-schemasql); la política de permisos permanece separada.

## Entorno local y workspaces

Se utiliza Node.js 24.x y un único lockfile para los workspaces npm `frontend` y `backend`. En una copia nueva, ejecutar `npm ci` desde la raíz para reproducir las dependencias. La configuración privada de PostgreSQL y el aprovisionamiento local se describen en [entorno local](./docs/11_entorno_local.md); los archivos `.env` no se versionan.

| Workspace | Organización actual |
| --- | --- |
| [`frontend/`](./frontend/) | React/Vite; proveedores en `src/app/`, funcionalidades en `src/features/` y layout público en `src/app/App/PublicLayout/`. Estilos globales y tokens en `src/styles/`, CSS Modules junto a las vistas y recursos estáticos en `public/`. Pruebas de componentes junto al código, E2E en `tests/e2e/` y artefactos temporales en `test-results/` |
| [`backend/`](./backend/) | Express y PostgreSQL; código en `src/`, con `app.js` separado del arranque en `server.js`; migraciones, esquema, permisos y semillas en `db/`; pruebas HTTP e integración en `tests/` |

El frontend presenta la portada en `/` y la consulta de establecimientos en `/establecimientos`, con proximidad opcional calculada localmente mediante Haversine y sin envío ni almacenamiento de coordenadas personales. La ficha de establecimiento, las rutas, la Agenda y el merchandising disponen de consultas públicas. Los accesos privados incorporan las reservas y la descarga autorizada de GPX. React Router y TanStack Query coordinan la navegación y las consultas mediante `fetch` y su señal de cancelación. El tema oscuro, los tokens y CSS Modules se detallan en [arquitectura](./docs/06_arquitectura.md#310-base-visual-inicial-de-i003). Antonio y Manrope se sirven localmente con su [documentación de procedencia y licencias](./frontend/public/fonts/README.md).

### Arranque y comandos

Ejecutar desde la raíz del repositorio:

```powershell
npm run dev
```

La configuración privada del backend incluye ahora `SESSION_SECRET` y `APP_ORIGIN`, además de PostgreSQL; puede prepararse desde [backend/.env.example](./backend/.env.example). El arranque valida el secreto y la política de origen/cookies. Las tablas técnicas de sesiones y limitación de solicitudes deben estar migradas y tener sus permisos aplicados según la [guía de sesiones y CSRF](./docs/11_entorno_local.md#10-sesiones-postgresql-y-csrf-primera-etapa-de-i02).

Este comando utiliza `concurrently` para iniciar Vite y Express desde una sola terminal. El proxy de desarrollo redirige `/api` a `http://localhost:3000`; el puerto del backend, configurable con `PORT`, debe coincidir con ese destino. Vite muestra en la terminal la URL del frontend. El arranque no aplica migraciones ni carga datos.

| Comando | Finalidad |
| --- | --- |
| `npm run dev:frontend` | Iniciar solo Vite |
| `npm run dev:backend` | Iniciar solo Express, cargando `backend/.env` y observando cambios |
| `npm run lint` | Revisar ambos workspaces con ESLint |
| `npm run lint --workspace=frontend` | Revisar solo el frontend |
| `npm run build` | Generar el frontend en `frontend/dist/` |
| `npm run preview --workspace=frontend` | Servir localmente el frontend ya compilado |
| `npm test` | Ejecutar las pruebas ordinarias de ambos workspaces, sin activar PostgreSQL |
| `npm run test --workspace=frontend` | Ejecutar solo las pruebas ordinarias del frontend |
| `npm run test --workspace=backend` | Ejecutar solo las pruebas ordinarias del backend |
| `npm run test:watch --workspace=frontend` | Ejecutar Vitest en modo interactivo |
| `npm run test:e2e --workspace=frontend` | Ejecutar Playwright; requiere la activación y el entorno indicados abajo |

Las pruebas ordinarias utilizan Vitest; React Testing Library y jsdom comprueban componentes con cachés aisladas y respuestas controladas, y Supertest comprueba HTTP de Express. Las pruebas con PostgreSQL real se activan expresamente mediante `CAFERACER_POSTGRES_INTEGRATION=1`; usan exclusivamente `caferacer_test` y limpieza selectiva de fixtures. Ejecutar secuencialmente las suites que comparten esa base, siguiendo la guía; no activar la variable para una ejecución indiscriminada en paralelo. Playwright utiliza Chrome instalado y contextos temporales. Los requisitos, comandos completos, evidencias y límites están en el [procedimiento de integración aislada](./docs/11_entorno_local.md#9-integración-pública-aislada-de-i015).

El cargador y las guardas del [catálogo ficticio](./docs/11_entorno_local.md#51-establecimientos-aprobados-de-demostración) siguen disponibles; la integración pública utiliza exclusivamente la base aislada de pruebas. Los resultados e incidencias relevantes se resumen en la bitácora.

La organización sigue las [convenciones físicas confirmadas](./docs/06_arquitectura.md#convenciones-físicas-confirmadas). Vitest y Playwright muestran sus resultados directamente, sin informes personalizados; los artefactos temporales se excluyen de Git mediante `test-results/`. La [política de evidencias](./docs/12_auditoria_de_evidencias.md) conserva pruebas y entradas versionadas y permite recuperar resultados históricos desde Git.

## Documentación

La documentación técnica y funcional estable del proyecto se encuentra en [`docs/`](./docs/).

El punto de entrada y estado general de la documentación se mantiene en:

- [`00_indice.md`](./docs/00_indice.md) — índice, estado y relación entre los documentos del proyecto

Actualmente la documentación principal incluye:

- [`01_contexto_y_alcance.md`](./docs/01_contexto_y_alcance.md) — contexto, objetivos, alcance funcional y límites del proyecto
- [`02_actores_y_permisos.md`](./docs/02_actores_y_permisos.md) — actores, roles, permisos y reglas de autorización
- [`03_requisitos_rftp.md`](./docs/03_requisitos_rftp.md) — requisitos, funciones, tareas y pruebas previstas
- [`04_casos_de_uso.md`](./docs/04_casos_de_uso.md) — 29 casos de uso documentados y sus diagramas UML
- [`05_modelo_de_datos.md`](./docs/05_modelo_de_datos.md) — diseño documental cerrado de los modelos conceptual, lógico-relacional y físico, revisión de normalización e integridad y diagramas
- [`06_arquitectura.md`](./docs/06_arquitectura.md) — AT-01–AT-21, infraestructura y alcance de las verificaciones locales y del despliegue
- [`07_navegacion_e_interfaces.md`](./docs/07_navegacion_e_interfaces.md) — inventario de 34 interfaces, navegación y diseño representativo en Figma; 12 maquetas de escritorio, cuatro móviles y 41 componentes de diseño
- [Planificación y evaluación del esfuerzo](./docs/08_planificacion_y_seguimiento.md) — fases, estimaciones, dependencias y seguimiento de I00–I06.5
- [`09_contratos_api.md`](./docs/09_contratos_api.md) — API-B01–API-B12, cierre documental de API-B13 y alcance verificado de los contratos
- [`10_bitacora_de_desarrollo.md`](./docs/10_bitacora_de_desarrollo.md) — ejecución, resultados y límites por incremento hasta el cierre técnico mínimo de I06.5
- [Entorno PostgreSQL local](./docs/11_entorno_local.md) — aprovisionamiento, conexiones privadas, migraciones, permisos, datos ficticios e integración pública aislada

Los diagramas y sus fuentes editables se almacenan en [`docs/diagrams/`](./docs/diagrams/). La arquitectura incluye el [diagrama UML de componentes](./docs/diagrams/architecture/components.svg) ([fuente editable](./docs/diagrams/architecture/components.drawio)) y el [diagrama UML de despliegue y comunicaciones](./docs/diagrams/architecture/deployment.svg) ([fuente editable](./docs/diagrams/architecture/deployment.drawio)), ambos elaborados y revisados documentalmente.

La documentación constituye la referencia interna estable del desarrollo y evolucionará conforme se adopten decisiones técnicas y se implementen las funcionalidades.

La [segunda entrega parcial](./docs/08_planificacion_y_seguimiento.md#11-referencias-académicas-oficiales) se realizó el 20/11/2026 e incluyó la memoria en PDF, el código fuente en ZIP y la dirección de la aplicación desplegada.

## Desarrollo

El proyecto recibió autorización del tutor para comenzar su desarrollo el **27 de septiembre de 2026**.

El trabajo seguirá un proceso iterativo: **definición → documentación → diseño → implementación → pruebas → revisión → actualización documental → commit y publicación por el usuario**

La trazabilidad se mantendrá mediante la relación: **Requisito → Función → Tarea → Prueba → Código → Commit**

El usuario ejecuta manualmente `git add`, `git commit` y `git push`, utilizando mensajes basados en Conventional Commits. Estas operaciones no forman parte del trabajo de los agentes.

Las instrucciones operativas para agentes que trabajen sobre el repositorio se encuentran en [`AGENTS.md`](./AGENTS.md).

Antes de implementar o modificar funcionalidades deberán revisarse los documentos estables relacionados en `docs/`.

## Estado del proyecto

La definición funcional principal de CafeRacer se encuentra consolidada.

Actualmente se han completado:

- contexto, alcance y límites del proyecto
- definición de actores, roles y permisos
- RFTP con los doce requisitos principales, sus funciones, tareas y pruebas previstas
- inventario y especificación de 29 casos de uso
- diagramas UML de casos de uso, con fuente editable Draw.io y exportaciones SVG
- diseño documental del modelo de datos cerrado y revisado, con 23 tablas, 210 columnas y 51 claves foráneas tras la ampliación de `files`
- diagramas conceptual E/R y lógico-relacional, con fuentes Draw.io y exportaciones SVG
- diseño documental de arquitectura cerrado y revisado, con 21 decisiones técnicas confirmadas
- diagramas UML de componentes y despliegue, con fuentes Draw.io y exportaciones SVG
- diseño general de navegación y 34 interfaces funcionales, con mapas editables y SVG
- diseño visual representativo en [Figma](./design/figma/CafeRacer.fig), con [12 maquetas de escritorio](./design/interfaces/desktop/), [cuatro adaptaciones móviles](./design/interfaces/mobile/) y biblioteca de 41 componentes reutilizables y variantes
- contratos API-B01–API-B12 definidos documentalmente y API-B13 revisado y cerrado, con API-01–API-290 confirmadas

La revisión integral cierra la fase de **diseño documental de arquitectura**. Los detalles pendientes se clasifican por fase en el apartado 12 de `docs/06_arquitectura.md`.

El [seguimiento por incremento](./docs/08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) distingue la implementación local, las comprobaciones en Production y los límites del cierre de I06.5. La [bitácora](./docs/10_bitacora_de_desarrollo.md#3-registro-cronológico-de-sesiones) conserva las ejecuciones y sus incidencias.

El **diseño previo de navegación e interfaces** está cerrado y aprobado por el autor el 01/11/2026 en [navegación e interfaces](./docs/07_navegacion_e_interfaces.md). Las 16 maquetas representan 12 interfaces distintas y las ocho familias funcionales; no sustituyen el inventario de 34 interfaces. Tipografías y tokens de Figma son referencias de diseño, sujetas a comprobación y ajustes al implementar. Ambos mapas están aprobados definitivamente en su composición y contenido actuales. Permanecen abiertos los siguientes trabajos.

- Revisión visual detallada de las interfaces, recursos gráficos definitivos y comprobación de responsive y accesibilidad.
- Verificación transversal de seguridad y del protocolo global de concurrencia de AT-21.
- Integración productiva de archivos y comprobación de los recorridos que solo disponen de evidencia local.

Las funciones, tareas y pruebas del RFTP representan trabajo planificado. No deben interpretarse como funcionalidades ya implementadas ni como pruebas ejecutadas.
