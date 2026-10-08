# CafeRacer

**Trabajo Fin de Grado** · **Desarrollo de Aplicaciones Web**

**Alumno:** Víctor García Vigil  
**Tutor:** José Manuel Prieto Gordo  
**Curso:** 2026  
**Estado:** Definición funcional completada · Diseño técnico pendiente

## Descripción

CafeRacer es una aplicación web desarrollada como Trabajo Fin de Grado del ciclo de Desarrollo de Aplicaciones Web.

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
- Membresías mensuales, trimestrales y anuales
- Sistema interno de créditos, asignaciones y recompensas
- Catálogo público de rutas para motos
- Descarga de archivos GPX para miembros activos
- Organización de salidas en moto vinculadas a rutas
- Publicación y gestión de eventos
- Reservas de eventos, salidas organizadas y plazas de aparcamiento
- Catálogo informativo de merchandising
- Administración de establecimientos y recursos según los permisos de cada rol
- Trazabilidad de operaciones relevantes e historiales funcionales

Las reservas estarán sujetas a las condiciones de acceso, disponibilidad, capacidad y créditos correspondientes.

El catálogo de merchandising tendrá carácter informativo y será gestionado de forma centralizada por el administrador general.

El comercio electrónico completo, los pagos online, los pedidos y otras funcionalidades avanzadas quedan fuera del alcance inicial del TFG.

## Tecnologías previstas

La arquitectura y las tecnologías definitivas se concretarán durante el diseño técnico del proyecto.

Como línea base inicial se plantea:

- HTML
- CSS
- JavaScript
- Vite
- Node.js
- Express
- PostgreSQL

Podrán incorporarse librerías y herramientas auxiliares cuando exista una necesidad concreta y su utilización quede justificada.

La selección tecnológica definitiva se documentará antes de su implementación.

## Documentación

La documentación técnica y funcional estable del proyecto se encuentra en [`docs/`](./docs/).

Actualmente incluye:

- [`01_contexto_y_alcance.md`](./docs/01_contexto_y_alcance.md) — contexto, objetivos, alcance funcional y límites del proyecto
- [`02_actores_y_permisos.md`](./docs/02_actores_y_permisos.md) — actores, roles, permisos y reglas de autorización
- [`03_requisitos_rftp.md`](./docs/03_requisitos_rftp.md) — requisitos, funciones, tareas y pruebas previstas

Esta documentación constituye la referencia interna del desarrollo y evolucionará conforme se adopten decisiones técnicas y se implementen las funcionalidades.

No debe confundirse con la memoria académica final del TFG, que se elaborará progresivamente a partir de las decisiones, implementaciones y resultados comprobados.

## Desarrollo

El proyecto recibió autorización del tutor para comenzar su desarrollo el **27 de septiembre de 2026**.

El desarrollo seguirá un proceso iterativo de definición, documentación, implementación, pruebas, revisión y actualización documental.

La trazabilidad se mantendrá mediante la relación: **Requisito → Función → Tarea → Prueba → Código → Commit**

Los cambios se registrarán mediante Git, utilizando mensajes de commit basados en la convención Conventional Commits.

La documentación se actualizará cuando se adopten decisiones relevantes o existan diferencias justificadas entre lo planificado y lo implementado.

## Estado del proyecto

La definición funcional principal de CafeRacer está completada.

Se han documentado los doce requisitos principales, identificados como **R01–R12**, con sus correspondientes funciones, tareas y pruebas previstas.

También se encuentran definidos los actores funcionales, sus permisos y las reglas de negocio principales.

El proyecto continúa en desarrollo y todavía quedan pendientes:

- Determinadas parametrizaciones y datos de demostración
- Definición de la arquitectura y selección tecnológica definitiva
- Diseño del modelo de datos relacional
- Diseño de la API y las interfaces
- Implementación de las funcionalidades
- Ejecución y documentación de las pruebas
- Despliegue de la aplicación
- Elaboración progresiva y cierre de la memoria académica

Las funciones, tareas y pruebas del RFTP representan el trabajo planificado. No deben interpretarse como funcionalidades ya implementadas ni como pruebas ejecutadas.

El siguiente objetivo del proyecto es abordar el diseño técnico y preparar una implementación progresiva que mantenga la coherencia con la documentación funcional aprobada.
