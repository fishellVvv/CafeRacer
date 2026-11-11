# CafeRacer

**Trabajo Fin de Grado** · **Desarrollo de Aplicaciones Web**

**Alumno:** Víctor García Vigil  
**Tutor:** José Manuel Prieto Gordo  
**Curso:** 2026  
**Estado:** Definición y diseño documental consolidados · Bases técnicas y recorrido público de I01 implementados · Alcances de I02, I03.1–I03.4, I04.1–I04.7 e I05.1/I05.4 implementados y cerrados localmente · Neon materializado y primer despliegue funcional en Vercel Production comprobado manualmente · I06.5 en curso, con pendientes de verificación global

## Descripción

CafeRacer es un proyecto de aplicación web para el Trabajo Fin de Grado del ciclo de Desarrollo de Aplicaciones Web.

El proyecto plantea una plataforma para una franquicia ficticia de establecimientos inspirados en la cultura café racer, scrambler y en la reinterpretación contemporánea de la estética de las motos clásicas.

Los establecimientos se conciben como espacios de encuentro para moteros, combinando cafetería, aparcamiento, eventos, actividades, rutas y merchandising dentro de una experiencia de franquicia orientada a la cultura de la moto.

La plataforma contará con una zona pública y diferentes áreas privadas según los permisos de cada usuario.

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

El registro de usuarios será gratuito. La membresía será opcional y se diferenciará del rol administrativo de cada cuenta.

Las funcionalidades previstas incluyen:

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

Las reservas estarán sujetas a las condiciones de acceso, disponibilidad, capacidad y créditos correspondientes.

El catálogo de merchandising tendrá carácter informativo y será gestionado de forma centralizada por el administrador general.

El comercio electrónico completo, los pagos online, los pedidos y otras funcionalidades avanzadas quedan fuera del alcance inicial del TFG.

## Arquitectura y tecnologías confirmadas

CafeRacer seguirá una arquitectura cliente-servidor con backend monolítico modular:

- **Frontend:** React SPA con JavaScript y JSX, Vite, React Router, hooks y Context; TanStack Query y `fetch` para datos de la API; HTML semántico, CSS Modules y tokens mediante propiedades CSS.
- **Backend:** Node.js 24 LTS, ES Modules y Express 5; API HTTP orientada a REST con intercambio principalmente JSON, validación con Zod y errores conforme a RFC 9457.
- **Datos:** PostgreSQL 18, SQL directo y parametrizado mediante `pg`, sin ORM; migraciones versionadas con Dbmate.
- **Infraestructura:** primer despliegue funcional en Vercel Services, con distribución estática y backend mediante Functions, conectado a Neon PostgreSQL 18.6. Vercel Blob privado sigue pendiente; se conservan los planes gratuitos y sus límites documentados.

Las decisiones se recogen en [Arquitectura técnica](./docs/06_arquitectura.md) y el alcance verificado en el [seguimiento de implementación](./docs/08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación). I01 incorpora listado y ficha públicos; I02, identidad, sesiones, perfil y administración de cuentas con IF-27 parcial. I04.1–I04.7 añaden consultas de créditos, solicitudes y confirmación de membresías, periodos, asignación inmediata, proceso diario, recuperación histórica, ajustes administrativos y transferencias promocionales con IF-25/IF-29 y servicios internos de consumo y devolución. I04.7 verifica conjuntamente su integridad y cierra el alcance local de I04, sin validar el protocolo global de bloqueos. I05.1 incorpora gestión y disponibilidad de aparcamiento e IF-18/IF-23 en su [alcance local cerrado](./docs/10_bitacora_de_desarrollo.md#i051--cierre-local-de-gestión-y-disponibilidad-de-aparcamiento), con 7 horas estimadas y sin dedicación real acreditada. I05.4 cierra localmente la confirmación y el consumo de aparcamiento desde IF-18, con consultas propias anticipadas de I05.5 y [evidencias por unidad](./docs/10_bitacora_de_desarrollo.md#i054--cierre-local-de-confirmación-de-reservas-de-aparcamiento). Se conservan sus 3 horas estimadas, sin atribuir dedicación real. Eventos/salidas, IF-17 completa, consultas administrativas/de participantes, cancelaciones/reintegros y verificación conjunta restante permanecen pendientes; no se declara completa API-B08 ni el sistema de reservas. Sus cierres locales no completan las funciones posteriores ni la revisión visual y accesibilidad globales. I04.5 anticipa únicamente el listado API-145 para IF-29, sin completar I03/API-B05/IF-26; su migración técnica sigue pendiente fuera de pruebas y no se acredita despliegue remoto de estas nuevas funcionalidades.

El [primer despliegue funcional](./docs/10_bitacora_de_desarrollo.md#i065--primer-despliegue-funcional-en-vercel), correspondiente a `aa6184f`, está READY en [CafeRacer](https://caferacer-omega.vercel.app), con comprobaciones manuales confirmadas por el usuario el 10/11/2026. I06.5 continúa en curso: cron en producción, aislamiento efectivo de Preview, CI y verificaciones globales siguen pendientes, al igual que la gestión posterior de la cuenta de prueba productiva. La portada se ha mostrado posteriormente publicada según captura comunicada por el autor en [I03.1](./docs/10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad); no acredita validación remota de proximidad ni del despliegue completo. El detalle operativo permanece en la [guía del entorno](./docs/11_entorno_local.md#12-preparación-del-backend-en-vercel-services).

Las migraciones Dbmate son la fuente de verdad del esquema. [`backend/db/schema.sql`](./backend/db/schema.sql) se genera automáticamente y se versiona como representación del resultado; no debe editarse manualmente. Su regeneración desde pruebas se describe en el [procedimiento local](./docs/11_entorno_local.md#41-generación-y-versionado-de-schemasql); la política de permisos permanece separada.

## Entorno local y workspaces

Se utiliza Node.js 24.x y un único lockfile para los workspaces npm `frontend` y `backend`. En una copia nueva, ejecutar `npm ci` desde la raíz para reproducir las dependencias. La configuración privada de PostgreSQL y el aprovisionamiento local se describen en [entorno local](./docs/11_entorno_local.md); los archivos `.env` no se versionan.

| Workspace | Organización actual |
| --- | --- |
| [`frontend/`](./frontend/) | React/Vite; proveedores en `src/app/`, funcionalidades en `src/features/` y layout público en `src/app/App/PublicLayout/`. Estilos globales y tokens en `src/styles/`, CSS Modules junto a las vistas y recursos estáticos en `public/`. Pruebas de componentes junto al código, E2E en `tests/e2e/` y artefactos temporales en `test-results/` |
| [`backend/`](./backend/) | Express y PostgreSQL; código en `src/`, con `app.js` separado del arranque en `server.js`; migraciones, esquema, permisos y semillas en `db/`; pruebas HTTP e integración en `tests/` |

El frontend presenta en `/` la portada estática IF-01, con navegación operativa y secciones futuras diferenciadas; `/establecimientos` incorpora el listado y la proximidad opcional, con acción expresa, Haversine local y sin envío o almacenamiento de coordenadas personales. El [cierre local de I03.1](./docs/10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad), publicado en `67fb446`, conserva sus 4 horas estimadas sin atribuir dedicación real. Las consultas públicas de rutas y las interfaces `/rutas` y `/rutas/:rutaId` se implementan y verifican localmente en I03.2, con [evidencias y límites](./docs/10_bitacora_de_desarrollo.md#i032--cierre-local-del-catálogo-y-fichas-públicas-de-rutas); gestión, imágenes y descarga GPX permanecen pendientes. La Agenda y las fichas públicas de eventos y salidas están implementadas localmente en I03.3, con [evidencias y límites](./docs/10_bitacora_de_desarrollo.md#i033--cierre-local-de-agenda-y-fichas-públicas-de-actividades); no se implementan reservas ni GPX en ese alcance. El catálogo y las fichas de merchandising están implementados localmente en I03.4, con [evidencias y límites](./docs/10_bitacora_de_desarrollo.md#i034--cierre-local-del-catálogo-y-fichas-públicas-de-merchandising); las fotografías reales dependen de API-B11. Se mantienen `/establecimientos/:establecimientoId` para la ficha y un estado para rutas desconocidas. React Router declarativo y TanStack Query coordinan navegación y consultas mediante `fetch` y su señal de cancelación. El tema oscuro, los tokens y CSS Modules se detallan en [arquitectura](./docs/06_arquitectura.md#310-base-visual-inicial-de-i003); Antonio y Manrope se sirven localmente, con [procedencia y licencias](./frontend/public/fonts/README.md).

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
- [`06_arquitectura.md`](./docs/06_arquitectura.md) — AT-01–AT-21 y concreciones locales de infraestructura, consulta pública e identidad propia; roles, administración y despliegue pendientes
- [`07_navegacion_e_interfaces.md`](./docs/07_navegacion_e_interfaces.md) — inventario de 34 interfaces, navegación y diseño representativo en Figma; 12 maquetas de escritorio, cuatro móviles y 41 componentes de diseño
- [Planificación y evaluación del esfuerzo](./docs/08_planificacion_y_seguimiento.md) — fases, estimaciones, dependencias y seguimiento de I00, I01 e I02 parcial; dedicación real pendiente
- [`09_contratos_api.md`](./docs/09_contratos_api.md) — API-B01–API-B12 definidos documentalmente y revisión transversal cerrada en API-B13; consulta pública e identidad propia implementadas parcialmente; resto funcional pendiente
- [`10_bitacora_de_desarrollo.md`](./docs/10_bitacora_de_desarrollo.md) — ejecución, resultados y límites por incremento; registros de I00, I01 e infraestructura de I02, con dedicación real pendiente
- [Entorno PostgreSQL local](./docs/11_entorno_local.md) — aprovisionamiento, conexiones privadas, migraciones, permisos, datos ficticios e integración pública aislada

Los diagramas y sus fuentes editables se almacenan en [`docs/diagrams/`](./docs/diagrams/). La arquitectura incluye el [diagrama UML de componentes](./docs/diagrams/architecture/components.svg) ([fuente editable](./docs/diagrams/architecture/components.drawio)) y el [diagrama UML de despliegue y comunicaciones](./docs/diagrams/architecture/deployment.svg) ([fuente editable](./docs/diagrams/architecture/deployment.drawio)), ambos elaborados y revisados documentalmente.

La documentación constituye la referencia interna estable del desarrollo y evolucionará conforme se adopten decisiones técnicas y se implementen las funcionalidades.

La memoria académica sigue la plantilla oficial del centro y está actualizada hasta la definición y el diseño previo a la implementación. Se revisará progresivamente para incorporar resultados reales, pruebas, evidencias y desviaciones, manteniendo la documentación estable como fuente principal de las decisiones funcionales y técnicas.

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
- diseño documental del modelo de datos cerrado y revisado, con 23 tablas, 206 columnas y 51 relaciones confirmadas
- diagramas conceptual E/R y lógico-relacional, con fuentes Draw.io y exportaciones SVG
- diseño documental de arquitectura cerrado y revisado, con 21 decisiones técnicas confirmadas
- diagramas UML de componentes y despliegue, con fuentes Draw.io y exportaciones SVG
- diseño general de navegación y 34 interfaces funcionales, con mapas editables y SVG
- diseño visual representativo en [Figma](./design/figma/CafeRacer.fig), con [12 maquetas de escritorio](./design/interfaces/desktop/), [cuatro adaptaciones móviles](./design/interfaces/mobile/) y biblioteca de 41 componentes reutilizables y variantes
- contratos API-B01–API-B12 definidos documentalmente y API-B13 revisado y cerrado, con API-01–API-290 confirmadas

La revisión integral cierra la fase de **diseño documental de arquitectura**. Los detalles pendientes se clasifican por fase en el apartado 12 de `docs/06_arquitectura.md`.

Los alcances implementados de I03.1–I03.4, I04 e I05 y el primer despliegue funcional se distinguen de los alcances pendientes en el [seguimiento](./docs/08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación). La [bitácora](./docs/10_bitacora_de_desarrollo.md#3-registro-cronológico-de-sesiones) conserva sus evidencias, incidencias y límites; no se atribuyen dedicación real, implementación completa ni cierre de I06.5 sin acreditación.

El **diseño previo de navegación e interfaces** está cerrado y aprobado por el autor el 01/11/2026 en [navegación e interfaces](./docs/07_navegacion_e_interfaces.md). Las 16 maquetas representan 12 interfaces distintas y las ocho familias funcionales; no sustituyen el inventario de 34 interfaces. Tipografías y tokens de Figma son referencias de diseño, sujetas a comprobación y ajustes al implementar. Ambos mapas están aprobados definitivamente en su composición y contenido actuales. Los recursos gráficos definitivos, las concreciones de implementación y las pruebas siguen pendientes. El trabajo continuará con:

- concreción de la configuración y los detalles de implementación pendientes, conforme a la arquitectura y los [contratos de API](./docs/09_contratos_api.md)
- seguimiento de la planificación y actualización progresiva de la memoria
- implementación de las funcionalidades mediante incrementos acotados y comprobables
- ejecución y documentación de las pruebas
- ampliación y verificación del despliegue, con los pendientes de I06.5
- elaboración y cierre progresivo de la memoria académica

Las funciones, tareas y pruebas del RFTP representan trabajo planificado. No deben interpretarse como funcionalidades ya implementadas ni como pruebas ejecutadas.
