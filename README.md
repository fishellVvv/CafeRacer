# CafeRacer

**Trabajo Fin de Grado** · **Desarrollo de Aplicaciones Web**

**Alumno:** Víctor García Vigil  
**Tutor:** José Manuel Prieto Gordo  
**Curso:** 2026  
**Estado:** En desarrollo

## Descripción

CafeRacer es el proyecto desarrollado como Trabajo Fin de Grado del ciclo de Desarrollo de Aplicaciones Web.

La aplicación plantea una plataforma web para una franquicia ficticia de establecimientos inspirados en la cultura café racer, scrambler y en la reinterpretación contemporánea del estética de las motos clásicas.

Los establecimientos se conciben como espacios de encuentro para moteros, combinando cafetería, aparcamiento, eventos, actividades, rutas y merchandising dentro de una experiencia de franquicia orientada a la cultura de la moto.

La plataforma dispondrá de una parte pública y de diferentes áreas privadas según el tipo de usuario.

## Objetivo académico

El objetivo del proyecto es diseñar, desarrollar, documentar y desplegar una aplicación web completa que permita demostrar de forma integrada competencias propias del ciclo de Desarrollo de Aplicaciones Web.

Entre ellas:

- desarrollo frontend responsive;
- programación del lado servidor;
- comunicación cliente-servidor mediante API;
- diseño y gestión de bases de datos relacionales;
- autenticación de usuarios;
- autorización mediante roles;
- validación de datos;
- aplicación de reglas de negocio;
- seguridad;
- pruebas;
- despliegue;
- control de versiones.

## Funcionalidades principales

CafeRacer contempla cuatro perfiles principales:

- **Visitante:** acceso a la información pública de la franquicia.
- **Socio:** acceso a servicios exclusivos mediante membresía.
- **Gestor de establecimiento:** gestión operativa limitada al establecimiento asignado.
- **Administrador general:** gestión global de la plataforma.

Entre las funcionalidades previstas se encuentran:

- consulta de establecimientos y sus servicios;
- geolocalización del establecimiento CafeRacer más cercano;
- catálogo de rutas para motos;
- descarga de archivos GPX para socios;
- salidas organizadas por CafeRacer;
- eventos;
- reserva de plazas de aparcamiento;
- sistema interno de créditos;
- catálogo informativo de merchandising;
- gestión diferenciada mediante roles.

El comercio electrónico completo, los pagos online y otras funcionalidades avanzadas quedan fuera del alcance inicial del TFG.

## Tecnologías previstas

La arquitectura y las tecnologías definitivas se documentarán durante el desarrollo.

Como línea base inicial se plantea:

- HTML;
- CSS;
- JavaScript;
- Vite;
- Node.js;
- Express;
- PostgreSQL.

Podrán incorporarse librerías o herramientas auxiliares cuando exista una necesidad concreta y su utilización quede justificada.

## Documentación

La documentación estable del proyecto se encuentra en [`docs/`](./docs/).

Actualmente incluye:

- [`01_contexto_y_alcance.md`](./docs/01_contexto_y_alcance.md) — definición funcional, contexto y límites de CafeRacer.

La documentación evolucionará junto con el proyecto e incluirá requisitos, actores y permisos, RFTP, casos de uso, arquitectura, modelo de datos, planificación, pruebas, despliegue y registro de decisiones.

## Desarrollo

El proyecto recibió autorización del tutor para comenzar su desarrollo el **27 de septiembre de 2026**.

El repositorio se utilizará para mantener trazabilidad entre la definición funcional, la documentación, la implementación y la evolución real del TFG.

El desarrollo seguirá, en la medida de lo posible, la relación:

`Requisito → Función → Tarea → Prueba → Código / commit`

## Estado del proyecto

Actualmente el proyecto se encuentra en fase inicial de análisis y definición funcional.

La primera versión del contexto y alcance ya ha sido definida y servirá como base para concretar actores, permisos, requisitos y arquitectura antes de comenzar la implementación principal.
