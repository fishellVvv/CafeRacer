# CafeRacer

**Trabajo Fin de Grado** · **Desarrollo de Aplicaciones Web**

**Alumno:** Víctor García Vigil  
**Tutor:** José Manuel Prieto Gordo  
**Curso:** 2026  
**Estado:** Definición funcional consolidada · Diseños de datos y arquitectura cerrados documentalmente · Diseño previo de navegación e interfaces cerrado y aprobado · I00.1 e I00.2 versionados · Base frontend de I00.3 versionada, con revisión visual pendiente · API pública y listado/ficha React de I01.1–I01.5 implementados, con integración aislada y Chrome verificados en su alcance · Resto funcional y despliegue pendientes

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
- **Infraestructura prevista:** Vercel Hobby para distribución estática y ejecución del backend mediante Functions; Neon Free para PostgreSQL y Vercel Blob privado para archivos, sujetos a condiciones y cuotas gratuitas.

Las decisiones y sus detalles pendientes se recogen en [Arquitectura técnica](./docs/06_arquitectura.md). La preparación técnica de I00.1 y el esquema y permisos PostgreSQL locales de I00.2 están implementados y verificados. I00.3 incorpora navegación, proveedores, pruebas y fundamentos visuales, con revisión visual pendiente. El listado público de I01.1 está implementado en `89600e3`; su [registro de ejecución](./docs/10_bitacora_de_desarrollo.md#i011--api-de-listado-público-de-establecimientos) distingue PostgreSQL vacío y comprobaciones controladas. I01.2 añade la ficha pública con servicios, validación y errores; su [registro](./docs/10_bitacora_de_desarrollo.md#i012--api-de-ficha-individual-con-servicios-validación-y-errores) distingue la lectura real de una base vacía de los casos controlados. I01.3 incorpora el listado React en `/establecimientos`, con [resultados y límites](./docs/10_bitacora_de_desarrollo.md#i013--listado-público-react-de-establecimientos); I01.4 añade la [ficha React](./docs/10_bitacora_de_desarrollo.md#i014--ficha-pública-react-de-establecimiento) y el recorrido con el catálogo persistido mediante HTTP real y React en jsdom, sin modificar datos. I01.5 verifica después el [recorrido con PostgreSQL aislado y Chrome real](./docs/10_bitacora_de_desarrollo.md#i015--integración-y-pruebas-del-recorrido-público), con comandos y guardas en [entorno local](./docs/11_entorno_local.md#9-integración-pública-aislada-de-i015). Permanecen la revisión estética definitiva, accesibilidad completa, imágenes y la infraestructura remota, sin despliegue acreditado.

Las migraciones Dbmate son la fuente de verdad del esquema. [`backend/db/schema.sql`](./backend/db/schema.sql) se genera automáticamente y se versiona como representación del resultado; no debe editarse manualmente. Su regeneración desde pruebas se describe en el [procedimiento local](./docs/11_entorno_local.md#41-generación-y-versionado-de-schemasql); la política de permisos permanece separada.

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
- [`06_arquitectura.md`](./docs/06_arquitectura.md) — diseño documental de arquitectura cerrado y revisado, con AT-01–AT-21 y concreciones locales de I00.1 e I00.2; servicios y despliegue pendientes
- [`07_navegacion_e_interfaces.md`](./docs/07_navegacion_e_interfaces.md) — inventario de 34 interfaces, navegación y diseño representativo en Figma; 12 maquetas de escritorio, cuatro móviles y 41 componentes de diseño
- [Planificación y evaluación del esfuerzo](./docs/08_planificacion_y_seguimiento.md) — fases, estimaciones agregadas, dependencias, prioridades y seguimiento de los resultados locales de I00.1 e I00.2; dedicación real pendiente
- [`09_contratos_api.md`](./docs/09_contratos_api.md) — API-B01–API-B12 definidos documentalmente, API-01–API-290 confirmadas y revisión transversal cerrada en API-B13; implementación y pruebas pendientes
- [`10_bitacora_de_desarrollo.md`](./docs/10_bitacora_de_desarrollo.md) — registro de ejecución y evidencias por incremento; I00.1 e I00.2 registrados, con dedicación real pendiente
- [Entorno PostgreSQL local](./docs/11_entorno_local.md) — aprovisionamiento, conexiones privadas, migraciones, permisos y carga mínima validada de datos ficticios; revisión y cierre de I00.2 pendientes

Los diagramas y sus fuentes editables se almacenan en [`docs/diagrams/`](./docs/diagrams/). La arquitectura incluye el [diagrama UML de componentes](./docs/diagrams/architecture/components.svg) ([fuente editable](./docs/diagrams/architecture/components.drawio)) y el [diagrama UML de despliegue y comunicaciones](./docs/diagrams/architecture/deployment.svg) ([fuente editable](./docs/diagrams/architecture/deployment.drawio)), ambos elaborados y revisados documentalmente.

La documentación constituye la referencia interna estable del desarrollo y evolucionará conforme se adopten decisiones técnicas y se implementen las funcionalidades.

La memoria académica sigue la plantilla oficial del centro y está actualizada hasta la definición y el diseño previo a la implementación. Se revisará progresivamente para incorporar resultados reales, pruebas, evidencias y desviaciones, manteniendo la documentación estable como fuente principal de las decisiones funcionales y técnicas.

## Desarrollo

El proyecto recibió autorización del tutor para comenzar su desarrollo el **27 de septiembre de 2026**.

El trabajo seguirá un proceso iterativo: **definición → documentación → diseño → implementación → pruebas → revisión → commit → actualización documental**

La trazabilidad se mantendrá mediante la relación: **Requisito → Función → Tarea → Prueba → Código → Commit**

El usuario registrará y publicará los cambios mediante Git, utilizando mensajes de commit basados en Conventional Commits. Los agentes no realizarán staging, commits ni push sin autorización expresa.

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

La implementación ha comenzado con [I00.1](./docs/08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación): base React/Vite y Express, comunicación HTTP local y verificaciones técnicas satisfactorias. Las correcciones están aceptadas y publicadas en `3279a0b8`; la dedicación real sigue pendiente de confirmar. Las evidencias y la incidencia de desarrollo abierta se recogen en la [bitácora](./docs/10_bitacora_de_desarrollo.md#3-registro-cronológico-de-sesiones). I00.2 añade esquema y permisos en desarrollo y pruebas, validación SQL y ensayos focalizados de concurrencia. Esta preparación no acredita servicios de negocio completos, protocolo global de concurrencia ni despliegue.

El **diseño previo de navegación e interfaces** está cerrado y aprobado por el autor el 01/11/2026 en [navegación e interfaces](./docs/07_navegacion_e_interfaces.md). Las 16 maquetas representan 12 interfaces distintas y las ocho familias funcionales; no sustituyen el inventario de 34 interfaces. Tipografías y tokens de Figma son referencias de diseño, sujetas a comprobación y ajustes al implementar. Ambos mapas están aprobados definitivamente en su composición y contenido actuales. Los recursos gráficos definitivos, las concreciones de implementación y las pruebas siguen pendientes. El trabajo continuará con:

- concreción de la configuración y los detalles de implementación pendientes, conforme a la arquitectura y los [contratos de API](./docs/09_contratos_api.md)
- seguimiento de la planificación y actualización progresiva de la memoria
- implementación de las funcionalidades mediante incrementos acotados y comprobables
- ejecución y documentación de las pruebas
- despliegue
- elaboración y cierre progresivo de la memoria académica

Las funciones, tareas y pruebas del RFTP representan trabajo planificado. No deben interpretarse como funcionalidades ya implementadas ni como pruebas ejecutadas.
