# 09 · Contratos de API

## Estado del documento

**Estado:** PLAN DOCUMENTAL DE 13 BLOQUES — API-B01–API-B12 DEFINIDOS DOCUMENTALMENTE — API-B13 REVISADO Y CERRADO DOCUMENTALMENTE — API-01–API-290 CONFIRMADAS — ALCANCES LOCALES DE I02, I03.1–I03.4, I04.1–I04.7 E I05.1/I05.4 IMPLEMENTADOS Y VERIFICADOS; PRIMER DESPLIEGUE FUNCIONAL ACREDITADO EN I06.5, TODAVÍA EN CURSO; INTEGRACIÓN Y VERIFICACIONES RESTANTES PENDIENTES.

**Inicio documental:** 01/11/2026.

Este documento es la entrada principal a las convenciones generales y los contratos HTTP de la API de CafeRacer, de acuerdo con los requisitos funcionales, los permisos, el modelo de datos, la arquitectura y las interfaces previamente definidos. Conserva la información general, el mapa, el seguimiento y el registro de decisiones; el desarrollo de los bloques con contenido definido se encuentra en `docs/api/`.

La definición de los doce bloques funcionales se ha desarrollado progresivamente y API-B13 revisa su coherencia transversal. Las revisiones posteriores se vincularán a los incrementos y decisiones expresamente aprobadas.

La existencia de un contrato documentado no acreditará su implementación ni la ejecución satisfactoria de sus pruebas.

**Seguimiento de ejecución:** `89600e3` implementa `GET /api/v1/establishments` con los mecanismos comunes iniciales de validación, errores y logging. La [bitácora de I01.1](10_bitacora_de_desarrollo.md#i011--api-de-listado-público-de-establecimientos) distingue HTTP real sobre una base vacía y comprobaciones con dobles del pool. I01.2 incorpora el detalle con servicios, validación y errores conforme a su [registro](10_bitacora_de_desarrollo.md#i012--api-de-ficha-individual-con-servicios-validación-y-errores), versionado en `280a0ae`. I01.3 añade el [listado React parcial](10_bitacora_de_desarrollo.md#i013--listado-público-react-de-establecimientos) e I01.4, la [ficha React](10_bitacora_de_desarrollo.md#i014--ficha-pública-react-de-establecimiento). La comprobación puntual del catálogo persistido acredita tres fichas activas y sus servicios, navegación en jsdom y errores HTTP reales `400`/`404`; I01.5 incorpora después la [integración aislada y dos recorridos Chrome](10_bitacora_de_desarrollo.md#i015--integración-y-pruebas-del-recorrido-público), verificando inactivos, empates y variantes con SQL real. La cobertura mantiene las exclusiones de API-47 y no completa R05F02. No se modifican los contratos ni las decisiones confirmadas.

## Índice

- [1. Objetivos, alcance y documentación de referencia](#1-objetivos-alcance-y-documentación-de-referencia)
- [2. Condicionantes técnicos y funcionales confirmados](#2-condicionantes-técnicos-y-funcionales-confirmados)
- [3. Método de definición de contratos](#3-método-de-definición-de-contratos)
- [4. Planificación y seguimiento documental](#4-planificación-y-seguimiento-documental)
- [5. Bloques de contratos](#5-bloques-de-contratos)
- [6. Registro general de decisiones y aspectos pendientes](#6-registro-general-de-decisiones-y-aspectos-pendientes)
- [7. Seguimiento y evolución](#7-seguimiento-y-evolución)

---

## 1. Objetivos, alcance y documentación de referencia

### 1.1. Objetivos

El objetivo principal es definir los contratos necesarios para comunicar el frontend React con el backend Express de manera consistente, segura y verificable.

En particular, se pretende:

- Establecer convenciones comunes para las operaciones HTTP.
- Definir las solicitudes, respuestas y validaciones de cada operación.
- Concretar las condiciones de autenticación, autorización y protección CSRF.
- Establecer el tratamiento de errores, conflictos y resultados inciertos.
- Respetar las reglas de negocio, integridad y concurrencia del modelo de datos.
- Mantener la trazabilidad entre requisitos, casos de uso, interfaces, entidades, contratos y pruebas.
- Facilitar una implementación incremental sin introducir complejidad innecesaria.

### 1.2. Documentación de referencia

Las decisiones de este documento deberán ser coherentes con las siguientes fuentes:

- [AGENTS.md](../AGENTS.md): instrucciones operativas y criterios de trabajo.
- [00 · Índice](00_indice.md): organización y estado de la documentación.
- [01 · Contexto y alcance](01_contexto_y_alcance.md): límites y funcionalidades del proyecto.
- [02 · Actores y permisos](02_actores_y_permisos.md): modelo de acceso y restricciones.
- [03 · Requisitos RFTP](03_requisitos_rftp.md): requisitos, funciones, tareas y pruebas previstas.
- [04 · Casos de uso](04_casos_de_uso.md): operaciones funcionales, precondiciones y resultados.
- [05 · Modelo de datos](05_modelo_de_datos.md): entidades, restricciones, transacciones y reglas de integridad.
- [06 · Arquitectura técnica](06_arquitectura.md): decisiones AT-01–AT-21.
- [07 · Navegación e interfaces](07_navegacion_e_interfaces.md): pantallas, recorridos, estados y accesos.
- [Planificación y evaluación del esfuerzo](08_planificacion_y_seguimiento.md): fases, estimaciones, dependencias y evaluación de resultados.

Las decisiones consolidadas en estas fuentes prevalecerán sobre las nuevas propuestas. Cualquier modificación de una decisión anterior requerirá su análisis y aprobación expresa.

### 1.3. Alcance y límites

El documento cubrirá las convenciones transversales de la API y los contratos de las operaciones correspondientes a los incrementos funcionales que se vayan implementando.

La definición inicial reúne los contratos del alcance confirmado de los doce bloques funcionales; API-B13 documenta su revisión transversal previa al cierre. Las necesidades posteriores se definirán antes de implementar cambios, utilizando las mismas convenciones.

El diseño no incorporará nuevos requisitos, actores, permisos, entidades ni funcionalidades fuera del alcance confirmado de CafeRacer.

La estructura interna del código, la configuración de infraestructura y los detalles exclusivos de implementación se resolverán en sus fases correspondientes, salvo cuando condicionen directamente un contrato HTTP.

---

## 2. Condicionantes técnicos y funcionales confirmados

Las siguientes decisiones ya están establecidas en la documentación anterior y condicionan el diseño de los contratos.

| Referencia           | Decisión confirmada                                                                                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AT-02, AT-03 y AT-06 | Backend Node.js y Express 5, organizado como monolito modular con separación de responsabilidades HTTP, negocio y persistencia.                                  |
| AT-04 y AT-05        | Acceso a PostgreSQL mediante `pg` y SQL directo; migraciones mediante Dbmate.                                                                                    |
| AT-07                | API HTTP orientada a REST, con intercambio principalmente JSON y semántica HTTP estándar.                                                                        |
| AT-08                | Validación de entradas mediante Zod y gestión centralizada de errores con RFC 9457.                                                                              |
| AT-09                | Autenticación mediante sesiones de servidor, con `express-session`, persistencia PostgreSQL y contraseñas protegidas con Argon2id.                               |
| AT-13 y AT-14        | Frontend React SPA y API bajo el mismo origen; comunicación mediante `fetch` y gestión de datos con TanStack Query.                                              |
| AT-17                | Pruebas incrementales mediante Vitest, Supertest, React Testing Library y Playwright, con PostgreSQL 18 aislado cuando corresponda.                              |
| AT-19                | Protección CSRF mediante tokens sincronizados con las sesiones y enviados en cabeceras HTTP.                                                                     |
| AT-21                | Transacciones PostgreSQL, aislamiento inicial `READ COMMITTED`, bloqueos explícitos y tratamiento controlado de concurrencia, duplicados y resultados inciertos. |
| N-01–N-05            | Navegación organizada por áreas y recursos, con identificadores numéricos basados en las claves primarias `BIGINT` existentes.                                   |

La autorización efectiva corresponde al backend y deberá respetar el estado de cuenta, la membresía, los roles administrativos, la titularidad de los recursos y las restricciones por establecimiento.

Las reglas de integridad, concurrencia y transacciones se encuentran definidas en el modelo de datos y en AT-21. El orden global de bloqueos propuesto en el [apartado 5.4.11 del modelo](05_modelo_de_datos.md#5411-propuesta-común-de-orden-de-bloqueos-y-dependencias) permanece pendiente de validación.

Estos condicionantes no se reinterpretarán como decisiones nuevas de esta fase. Los detalles que todavía permanezcan abiertos se concretarán cuando resulten necesarios.

---

## 3. Método de definición de contratos

El diseño seguirá una estrategia incremental vinculada a las funcionalidades existentes.

Antes de desarrollar un conjunto de operaciones se identificarán sus dependencias, los requisitos y casos de uso afectados, las interfaces consumidoras, las entidades implicadas y las restricciones correspondientes.

Para cada decisión se distinguirán los siguientes estados:

- **CONFIRMADO:** decisión analizada y aprobada que pasa a formar parte de la referencia estable.
- **PROPUESTA:** solución planteada, pendiente de aprobación.
- **PENDIENTE:** aspecto todavía no resuelto o que se concretará en una fase posterior.
- **IMPLEMENTADO Y PROBADO:** estado que únicamente podrá atribuirse cuando existan evidencias de código y resultados de pruebas ejecutadas.

Las decisiones se incorporarán progresivamente, evitando rediseñar aspectos ya consolidados.

La implementación de cada incremento podrá revelar necesidades de concreción. Estas se documentarán antes de introducir comportamientos incompatibles con los contratos establecidos.

### 3.1. Contenido de los contratos

Cada conjunto de contratos se incorporará cuando se haya confirmado su alcance y antes de implementar las operaciones correspondientes.

Para cada operación se documentará, en la medida necesaria:

- Identificador documental y finalidad de la operación.
- Método HTTP y ruta.
- Requisitos RFTP, casos de uso e interfaces relacionados.
- Actor autorizado y condiciones de acceso.
- Parámetros, cuerpo de solicitud y validaciones.
- Estructura de respuesta y códigos HTTP.
- Errores y conflictos previstos.
- Reglas de negocio y entidades implicadas.
- Condiciones transaccionales, concurrencia e idempotencia, cuando correspondan.
- Pruebas previstas y criterios de aceptación.

Las operaciones relacionadas podrán compartir esquemas y convenciones, evitando duplicar definiciones comunes.

No se incorporarán endpoints sin una necesidad funcional identificada en la documentación existente.

---

## 4. Planificación y seguimiento documental

La organización confirmada distribuye los contratos en 13 bloques temáticos. El mapa permite consultar el progreso general; los seguimientos internos conservan los siete apartados de API-B01, los ocho de API-B02, los siete de API-B03 y los seis de API-B04, API-B05, API-B06, API-B07, API-B08, API-B09, API-B10 y API-B11.

### 4.1. Identificadores y estados documentales

`API-B01`–`API-B13` identifican bloques de contratos; `API-B01.1`–`API-B01.7`, `API-B02.1`–`API-B02.8`, `API-B03.1`–`API-B03.7`, `API-B04.1`–`API-B04.6`, `API-B05.1`–`API-B05.6`, `API-B06.1`–`API-B06.6`, `API-B07.1`–`API-B07.6`, `API-B08.1`–`API-B08.6`, `API-B09.1`–`API-B09.6`, `API-B10.1`–`API-B10.6`, `API-B11.1`–`API-B11.6` y `API-B12.1`–`API-B12.4` identifican los apartados de los doce primeros. Son independientes de las decisiones `API-01`–`API-290` y de los bloques de esfuerzo documental `B01`–`B09` de [estimación del diseño previo](08_planificacion_y_seguimiento.md#3-estimación-del-esfuerzo-de-diseño-previo).

Este mapa es planificación documental de contratos: no añade estimaciones temporales ni modifica los bloques históricos o las horas de `08`.

Los estados de bloques y apartados son:

- **PENDIENTE:** no se ha iniciado su definición.
- **EN DEFINICIÓN:** existen acuerdos, pero quedan decisiones o elementos necesarios por concretar.
- **DEFINIDO DOCUMENTALMENTE:** se han cerrado los acuerdos que corresponden al alcance de ese bloque o apartado.
- **REVISADO Y CERRADO DOCUMENTALMENTE:** estado de API-B13 como informe transversal, tras resolver las correcciones aprobadas y verificar el resultado; no añade contratos funcionales.

Estos estados son distintos del estado CONFIRMADO de una decisión y del estado de implementación o de pruebas. Definir documentalmente un apartado no acredita código implementado ni pruebas ejecutadas.

### 4.2. Mapa general de bloques

Las referencias principales remiten al [resumen de requisitos del RFTP](03_requisitos_rftp.md#2-resumen-de-requisitos), al [inventario de casos de uso](04_casos_de_uso.md#4-inventario-general-de-casos-de-uso), al [registro de arquitectura](06_arquitectura.md#11-registro-de-decisiones-técnicas) y, cuando corresponda, al [inventario de interfaces](07_navegacion_e_interfaces.md#3-inventario-de-interfaces-y-trazabilidad). Los bloques comparten referencias transversales sin crear nuevos requisitos, permisos o funcionalidades.

El mapa refleja el progreso actual. Las revisiones fechadas de cierre de API-B01, API-B02, API-B03, API-B04, API-B05, API-B06, API-B07, API-B08, API-B09, API-B10 y API-B11 conservan el contexto de su revisión; el avance posterior de otros bloques se consulta aquí.

| ID | Bloque | Alcance resumido | Referencias principales | Estado documental | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B01 | Convenciones generales y consulta pública de establecimientos | Convenciones transversales y primer incremento de listado y ficha pública | R05F02; CU-01; IF-02/IF-03; AT-06–AT-08 y AT-17 | DEFINIDO DOCUMENTALMENTE | [API-B01](api/b01_convenciones_generales_y_consulta_publica.md#api-b01--convenciones-generales-y-consulta-pública-de-establecimientos) |
| API-B02 | Usuarios, autenticación y seguridad | Cuentas, perfiles, sesiones, permisos y protección CSRF | R01 y R02; CU-06–CU-08 y CU-24; AT-08, AT-09 y AT-19 | DEFINIDO DOCUMENTALMENTE | [API-B02](api/b02_usuarios_autenticacion_y_seguridad.md#api-b02--usuarios-autenticación-y-seguridad); ocho apartados definidos; identidad propia implementada y administración pendiente |
| API-B03 | Membresías | Solicitudes, confirmación y vigencia de membresías | R03; CU-09 y CU-25; AT-09 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B03](api/b03_membresias.md#api-b03--membresías); siete apartados definidos y [revisión integral](api/b03_membresias.md#resultado-de-la-revisión-integral-de-api-b03) |
| API-B04 | Sistema de créditos | Consultas, ajustes, transferencias, asignaciones y coordinación con reservas | R04; CU-10, CU-22 y CU-26; AT-04 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B04](api/b04_sistema_de_creditos.md#api-b04--sistema-de-créditos); seis apartados definidos y [revisión integral](api/b04_sistema_de_creditos.md#resultado-de-la-revisión-integral-de-api-b04) |
| API-B05 | Gestión y localización de establecimientos | Información operativa, administración de locales y proximidad | R05F03–R05F06; CU-02, CU-16 y CU-23; AT-07, AT-08 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B05](api/b05_gestion_y_localizacion_de_establecimientos.md#api-b05--gestión-y-localización-de-establecimientos); seis apartados definidos y [revisión integral](api/b05_gestion_y_localizacion_de_establecimientos.md#resultado-de-la-revisión-integral-de-api-b05) |
| API-B06 | Rutas y archivos GPX | Consulta, gestión, publicación y descarga protegida de rutas | R06; CU-03, CU-15, CU-19 y CU-27; AT-07, AT-08, AT-10 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B06](api/b06_rutas_y_archivos_gpx.md); seis apartados definidos y [revisión integral](api/b06_rutas_y_archivos_gpx.md#resultado-de-la-revisión-integral-de-api-b06) |
| API-B07 | Eventos y salidas organizadas | Agenda, gestión de actividades, publicación, retirada y cancelación | R07 y R08; CU-04, CU-17 y CU-18; IF-06/IF-07/IF-08/IF-20/IF-21; AT-07, AT-08, AT-17 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B07](api/b07_eventos_y_salidas_organizadas.md); seis apartados definidos y [revisión integral](api/b07_eventos_y_salidas_organizadas.md#resultado-de-la-revisión-integral-de-api-b07) |
| API-B08 | Aparcamiento | Disponibilidad privada, gestión, solapamientos, protección y cancelación completa de bloques | R09; R04/R10/R12; CU-13/CU-20; IF-18/IF-23; AT-07, AT-08, AT-17 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B08](api/b08_aparcamiento.md); seis apartados definidos y [alcance local de I05.1](api/b08_aparcamiento.md#estado-de-implementación-al-cierre-de-i051), sin cancelación completa ni cierre funcional del bloque |
| API-B09 | Sistema de reservas | Confirmación propia, consultas paginadas, participantes y cancelaciones individuales y automáticas | R10; R02/R03/R04/R07/R08/R09/R12; CU-11–CU-14/CU-21; IF-07/IF-08/IF-17/IF-18/IF-24; AT-07, AT-08, AT-09, AT-17 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B09](api/b09_reservas.md); seis apartados definidos y [revisión integral](api/b09_reservas.md#resultado-de-la-revisión-integral-de-api-b09) |
| API-B10 | Merchandising | Catálogo público, búsqueda, administración global, precios, publicación e integridad de imágenes | R11/R12; CU-05/CU-28; IF-09/IF-10/IF-31; AT-07, AT-08, AT-10, AT-17 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B10](api/b10_merchandising.md); seis apartados definidos y [revisión integral](api/b10_merchandising.md#resultado-de-la-revisión-integral-de-api-b10) |
| API-B11 | Archivos e imágenes | Carga privada, comprobantes, galerías, entrega controlada, sustitución y limpieza técnica | R05–R08/R11/R12; CU-15/CU-16/CU-17/CU-18/CU-19/CU-23/CU-27/CU-28; AT-10, AT-11, AT-17, AT-18, AT-20 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B11](api/b11_archivos_e_imagenes.md); seis apartados definidos y [revisión integral](api/b11_archivos_e_imagenes.md#resultado-de-la-revisión-integral-de-api-b11) |
| API-B12 | Trazabilidad y consultas de resumen | Registro común y resúmenes existentes de IF-33/IF-34 con sus permisos | R12 y funciones de IF-33/IF-34; CU-29; AT-06 y AT-20 | DEFINIDO DOCUMENTALMENTE | [API-B12](api/b12_trazabilidad_y_resumenes.md) |
| API-B13 | Revisión y cierre documental | Auditoría transversal, resoluciones aprobadas y verificación documental | Transversal a R01–R12 y CU-01–CU-29; AT-07, AT-08 y AT-17 | REVISADO Y CERRADO DOCUMENTALMENTE | [API-B13](api/b13_revision_y_cierre.md) |

API-B04 y API-B05, con sus seis apartados respectivos, están definidos documentalmente; sus seguimientos se recogen en 4.6 y 4.7. API-B06 y sus seis apartados están definidos documentalmente; su seguimiento se recoge en 4.8. API-B07 y sus seis apartados están definidos documentalmente; su seguimiento se recoge en 4.9 y su desarrollo en el archivo del bloque. API-B08 y sus seis apartados están definidos documentalmente; su seguimiento se recoge en 4.10. API-B09 y sus seis apartados están definidos documentalmente; su seguimiento se recoge en 4.11. API-B10 y sus seis apartados están definidos documentalmente; su seguimiento se recoge en 4.12. API-B11 y sus seis apartados están definidos documentalmente; su seguimiento se recoge en 4.13. API-B12 y sus cuatro apartados están definidos documentalmente; su seguimiento se recoge en 4.14. API-B13 recoge el cierre transversal y sus resoluciones aprobadas en 4.15.

API-B02 reúne API-49–API-87 en sus ocho apartados definidos documentalmente. Su [seguimiento interno](#44-seguimiento-interno-de-api-b02) distingue la implementación actual de registro, sesiones, perfil, credenciales y API-80 de los pendientes administrativos y de integración. El avance se contrasta con código y commits en la [planificación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación); no se atribuye al cierre documental de API-86.

### 4.3. Seguimiento interno de API-B01

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B01.1 | Identidad y nomenclatura | DEFINIDO DOCUMENTALMENTE | API-01–API-04 | Ninguna dentro del alcance de identidad y nomenclatura | [API-B01.1](api/b01_convenciones_generales_y_consulta_publica.md#api-b011--identidad-y-nomenclatura) |
| API-B01.2 | Tipos y formatos JSON | DEFINIDO DOCUMENTALMENTE | API-05, API-07, API-11, API-14 y API-24–API-28 | Convenciones generales cerradas; detalles particulares de cada módulo en su bloque | [API-B01.2](api/b01_convenciones_generales_y_consulta_publica.md#api-b012--tipos-y-formatos-json) |
| API-B01.3 | Semántica HTTP | DEFINIDO DOCUMENTALMENTE | API-29–API-31; referencias a API-06, API-18 y API-20 | Convenciones generales cerradas; usos específicos por contrato y cabeceras por mecanismo | [API-B01.3](api/b01_convenciones_generales_y_consulta_publica.md#api-b013--semántica-http) |
| API-B01.4 | Validación y errores | DEFINIDO DOCUMENTALMENTE | API-19–API-23 y API-32–API-37; relación con API-16–API-18 | Dominio estable pendiente; errores particulares, tipos específicos e implementación en sus bloques | [API-B01.4](api/b01_convenciones_generales_y_consulta_publica.md#api-b014--validación-y-errores) |
| API-B01.5 | Consultas de colecciones | DEFINIDO DOCUMENTALMENTE | API-38–API-43; ampliación de API-07 | Convenciones generales y listado inicial definidos; detalles de colecciones futuras en sus bloques | [API-B01.5](api/b01_convenciones_generales_y_consulta_publica.md#api-b015--consultas-de-colecciones) |
| API-B01.6 | Contratos de establecimientos | DEFINIDO DOCUMENTALMENTE | API-06, API-08–API-10, API-12, API-13, API-15–API-18 y API-44/API-45; referencias a API-43 y a la ampliación posterior API-157 | Sin pendientes internos del diseño; integración pública aislada I01.5 verificada; revisión estética y accesibilidad completa pendientes | [API-B01.6](api/b01_convenciones_generales_y_consulta_publica.md#api-b016--contratos-de-establecimientos) |
| API-B01.7 | Trazabilidad y verificación | DEFINIDO DOCUMENTALMENTE | API-46–API-48; referencias a API-01–API-48 y AT-17 | Cobertura prevista conservada; pruebas ejecutadas y límites registrados en I01.5 | [API-B01.7](api/b01_convenciones_generales_y_consulta_publica.md#api-b017--trazabilidad-y-verificación) |

API-B01 queda **DEFINIDO DOCUMENTALMENTE** tras resolver o delimitar justificadamente sus apartados y completar la [revisión integral de coherencia](api/b01_convenciones_generales_y_consulta_publica.md#revisión-integral-y-cierre-documental-de-api-b01). El cierre corresponde al alcance documental confirmado, no a toda la función R05F02 ni a funcionalidades implementadas. Las evidencias futuras de implementación y de pruebas se registrarán por separado.

### 4.4. Seguimiento interno de API-B02

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B02.1 | Identidad y representaciones | DEFINIDO DOCUMENTALMENTE | API-49–API-52; concreciones de AdminUser en API-68 y SessionUser en API-82 | Representaciones y validación implementadas y verificadas localmente | [API-B02.1](api/b02_usuarios_autenticacion_y_seguridad.md#api-b021--identidad-y-representaciones) |
| API-B02.2 | Sesiones y CSRF | DEFINIDO DOCUMENTALMENTE | API-53–API-57; concreciones de ciclo de vida en API-75–API-79 | Sesiones autenticadas, CSRF y API-57 implementados; despliegue e integración restante pendientes | [API-B02.2](api/b02_usuarios_autenticacion_y_seguridad.md#api-b022--sesiones-y-csrf) |
| API-B02.3 | Registro y autenticación | DEFINIDO DOCUMENTALMENTE | API-58–API-61; mitigaciones y recuperación en API-79–API-81 | Registro, login/logout y API-80 verificados conjuntamente; entorno remoto pendiente | [API-B02.3](api/b02_usuarios_autenticacion_y_seguridad.md#api-b023--registro-y-autenticación) |
| API-B02.4 | Perfil propio | DEFINIDO DOCUMENTALMENTE | API-62–API-64; API-52 y R01F02–R01F03 | Consulta/edición API/React verificada localmente | [API-B02.4](api/b02_usuarios_autenticacion_y_seguridad.md#api-b024--perfil-propio) |
| API-B02.5 | Cambio de correo y contraseña | DEFINIDO DOCUMENTALMENTE | API-65–API-67 y API-76; R01F03–R01F04 | Cambios API/React, invalidación compartida y recuperación controlada verificados | [API-B02.5](api/b02_usuarios_autenticacion_y_seguridad.md#api-b025--cambio-de-correo-y-contraseña) |
| API-B02.6 | Administración de cuentas y roles | DEFINIDO DOCUMENTALMENTE | API-68–API-74 y API-87; D04, CU-24 y R10F05 | Consultas, roles, activación y desactivación completa verificadas localmente; asignación inicial manual y validación global pendientes | [API-B02.6](api/b02_usuarios_autenticacion_y_seguridad.md#api-b026--administración-de-cuentas-y-roles) |
| API-B02.7 | Ciclo de vida, seguridad y recuperación | DEFINIDO DOCUMENTALMENTE | API-75–API-81; AT-09, AT-14, AT-19–AT-21 | Plazos, invalidación implementada, REC-02 acotado, caché y API-80 verificados; API-73, módulos futuros y entorno remoto pendientes | [API-B02.7](api/b02_usuarios_autenticacion_y_seguridad.md#api-b027--ciclo-de-vida-seguridad-y-recuperación) |
| API-B02.8 | Trazabilidad y verificación | DEFINIDO DOCUMENTALMENTE | API-82–API-86; R01, R02, R10, R12 y AT-17 | I02.6 cierra la verificación local del alcance implementado; no completa ámbitos aplazados | [API-B02.8](api/b02_usuarios_autenticacion_y_seguridad.md#api-b028--trazabilidad-y-verificación) |

API-B02 queda **DEFINIDO DOCUMENTALMENTE** junto con sus ocho apartados tras la [revisión integral de API-86](api/b02_usuarios_autenticacion_y_seguridad.md#resultado-de-la-revisión-integral-de-api-b02). Se conservan las dependencias y concreciones posteriores, sin atribuir implementación ni pruebas ejecutadas al cierre.

El [estado de implementación de I02](api/b02_usuarios_autenticacion_y_seguridad.md#estado-de-implementación-al-cierre-de-i02) distingue los contratos ejecutados en ese cierre; la [desactivación completa posterior](api/b02_usuarios_autenticacion_y_seguridad.md#estado-de-implementación-al-cierre-local-de-i064) se verifica en I06.4. La [bitácora de I02.6](10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad) recoge la ejecución efectiva, separada del cierre documental histórico.

### 4.5. Seguimiento interno de API-B03

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B03.1 | Modalidades, precios y representaciones | DEFINIDO DOCUMENTALMENTE | API-88 y API-89; implementado y verificado localmente en I04.2, sin nuevas entidades | Despliegue | [API-B03.1](api/b03_membresias.md#api-b031--modalidades-precios-y-representaciones) |
| API-B03.2 | Consulta de membresía propia y cálculo informativo | DEFINIDO DOCUMENTALMENTE | API-90–API-93; concreciones de API-95/API-99 y API-108/API-109 implementadas y verificadas localmente en I04.2; recorrido principal integrado en I04.3 | Despliegue | [API-B03.2](api/b03_membresias.md#api-b032--consulta-de-membresía-propia-y-cálculo-informativo) |
| API-B03.3 | Creación, modificación y nueva aceptación de solicitudes | DEFINIDO DOCUMENTALMENTE | API-94–API-100; POST/PATCH verificados en I04.2 y coordinación concurrente con confirmación en I04.3 | Protocolo global para operaciones futuras y despliegue | [API-B03.3](api/b03_membresias.md#api-b033--creación-modificación-y-nueva-aceptación-de-solicitudes) |
| API-B03.4 | Consulta administrativa y confirmación | DEFINIDO DOCUMENTALMENTE | API-101–API-107; listado, confirmación, créditos inmediatos, auditoría e IF-28 implementados y verificados localmente en I04.3 | Aprobación visual definitiva y despliegue | [Estado de I04.3](api/b03_membresias.md#estado-de-implementación-al-cierre-de-i043) |
| API-B03.5 | Cálculo de periodos, renovaciones y caducidad | DEFINIDO DOCUMENTALMENTE | API-108–API-114; cálculo, creación y consulta de periodos y vigencia verificados en I04.2/I04.3, sin estados persistentes nuevos | Autorizaciones de módulos funcionales posteriores de R03F05 y despliegue | [API-B03.5](api/b03_membresias.md#api-b035--cálculo-de-periodos-renovaciones-y-caducidad) |
| API-B03.6 | Integridad, concurrencia y coordinación con créditos | DEFINIDO DOCUMENTALMENTE | API-115–API-121; transacción compartida, bloqueos, revalidación, saldo/movimientos y auditoría verificados con PostgreSQL real en I04.3; coordinación con asignación automática verificada en I04.4 | Operaciones futuras; no acredita el protocolo global completo | [API-B03.6](api/b03_membresias.md#api-b036--integridad-concurrencia-y-coordinación-con-créditos) |
| API-B03.7 | Ejemplos HTTP, trazabilidad, verificación y cierre | DEFINIDO DOCUMENTALMENTE | Revisión de API-88–API-121; R03, CU-09/CU-25 y AT-17; cierres locales de I04.2/I04.3 con resultados efectivos en bitácora | Escenarios de módulos futuros, dependencias de API-B04/API-B09/API-B12 y despliegue | [API-B03.7](api/b03_membresias.md#api-b037--ejemplos-http-trazabilidad-verificación-y-cierre) |

API-B03 queda **DEFINIDO DOCUMENTALMENTE** junto con sus siete apartados tras la [revisión integral del 02/11/2026](api/b03_membresias.md#resultado-de-la-revisión-integral-de-api-b03). Se conservan API-88–API-121 sin decisiones adicionales. API-95 concreta el cálculo informativo, API-99 la solicitud pendiente y API-108/API-109 la representación de membresía y periodos. Los estados documentales no acreditan implementación ni pruebas ejecutadas.

El [estado de I04.2](api/b03_membresias.md#estado-de-implementación-al-cierre-de-i042) delimita las cinco operaciones personales, IF-15 y el resumen IF-13. El [cierre local de I04.3](10_bitacora_de_desarrollo.md#i043--cierre-local-de-confirmación-de-membresías) añade las dos operaciones administrativas, IF-28, periodos, créditos inmediatos y auditoría; verifica coordinación con POST/PATCH y el recorrido principal React–HTTP–PostgreSQL, diferenciándolo de las variantes React con HTTP simulado. No completa I04.4 ni autorizaciones de módulos futuros.

---

### 4.6. Seguimiento interno de API-B04

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B04.1 | Cuentas, saldos e historial | DEFINIDO DOCUMENTALMENTE | API-122–API-126; R04F01 y CU-10/CU-22/CU-26; seis consultas implementadas y verificadas localmente en I04.1 | IF-25/IF-29 verificadas localmente en I04.5; despliegue y verificación remota restantes pendientes | [Estado de implementación](api/b04_sistema_de_creditos.md#estado-de-implementación-al-cierre-de-i041) |
| API-B04.2 | Ajustes administrativos | DEFINIDO DOCUMENTALMENTE | API-127–API-130; R04F03/R04F04 y CU-26; cuatro ajustes e IF-29 implementados y verificados localmente en I04.5 | Despliegue y verificación remota de ajustes | [API-B04.2](api/b04_sistema_de_creditos.md#api-b042--ajustes-administrativos) |
| API-B04.3 | Transferencias promocionales | DEFINIDO DOCUMENTALMENTE | API-131–API-135; R04F05 y CU-22; búsqueda limitada, transferencia idempotente e IF-25 verificadas localmente en I04.5 | Migración 20261110133000 fuera de caferacer_test y despliegue de transferencias | [API-B04.3](api/b04_sistema_de_creditos.md#api-b043--transferencias-promocionales) |
| API-B04.4 | Asignación por membresía | DEFINIDO DOCUMENTALMENTE | API-136–API-139; servicio mensual, recuperación histórica, proceso diario y ruta técnica Bearer implementados y verificados localmente en I04.4; asignación inmediata de I04.3 conservada | Enrutamiento Vite/Express desplegado y verificado para las rutas del recorrido de I06.5; CRON_SECRET remoto, programación `0 1 * * *` y ejecución real del proceso pendientes | [Estado de I04.4](api/b04_sistema_de_creditos.md#estado-de-implementación-al-cierre-de-i044) |
| API-B04.5 | Consumos y devoluciones | DEFINIDO DOCUMENTALMENTE | API-140–API-142; servicios internos de consumo/devolución verificados localmente en I04.6, R04F06/R04F07 | Consumo integrado localmente con aparcamiento en I05.4; cancelaciones, otros tipos y coordinación global pendientes | [Estado de I04.6](api/b04_sistema_de_creditos.md#estado-de-implementación-al-cierre-de-i046) |
| API-B04.6 | Integridad, trazabilidad y cierre | DEFINIDO DOCUMENTALMENTE | API-143/API-144; lecturas, asignaciones, ajustes, transferencias y servicios internos de reserva verificados localmente en I04.1–I04.7; cierre conjunto y concurrencia entre operaciones distintas verificados, con origen, saldo, movimientos y rollback reales | Integración con I05/API-B09, API-B12, protocolo global completo y verificaciones remotas fuera del primer recorrido de I06.5 pendientes | [Estado de I04.7](api/b04_sistema_de_creditos.md#estado-de-implementación-al-cierre-de-i047) |

API-B04 queda **DEFINIDO DOCUMENTALMENTE** junto con sus seis apartados tras la [revisión integral del 02/11/2026](api/b04_sistema_de_creditos.md#resultado-de-la-revisión-integral-de-api-b04), conservando API-122–API-144. Este estado no acredita implementación, configuración ni pruebas ejecutadas. API-B01–API-B03 conservan sus cierres documentales.

El [cierre local de I04.4](10_bitacora_de_desarrollo.md#i044--cierre-local-de-asignación-mensual-y-recuperación), sobre `fa2a208`, acredita el procesamiento mensual y diario, recuperación y endpoint técnico con HTTP/PostgreSQL reales. El [primer despliegue funcional de I06.5](10_bitacora_de_desarrollo.md#i065--primer-despliegue-funcional-en-vercel) acredita posteriormente el enrutamiento React/Express para las rutas comprobadas. No acredita Vercel Cron Jobs configurado o ejecutado en producción. El [cierre local de I04.5](10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales) acredita posteriormente ajustes, transferencias e IF-25/IF-29; los servicios internos de consumo/devolución quedan verificados localmente en [I04.6](10_bitacora_de_desarrollo.md#i046--cierre-local-de-servicios-de-consumo-y-devolución), con integración funcional pendiente de I05. La migración técnica `20261110133000` está aplicada solo en `caferacer_test`; no se atribuye despliegue remoto a las nuevas operaciones. El [cierre local de I04.7 e I04](10_bitacora_de_desarrollo.md#i047--verificación-conjunta-y-cierre-local-de-i04), sobre `8ad5623`, añade cuatro pruebas de concurrencia mixta y reutiliza las evidencias anteriores; no completa la integración de I05, el protocolo global de bloqueos ni las verificaciones de infraestructura de I06.

---

### 4.7. Seguimiento interno de API-B05

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B05.1 | Consultas administrativas | DEFINIDO DOCUMENTALMENTE | API-145 anticipada en I04.5; API-146 implementada y verificada localmente en I03.5 | Despliegue productivo pendiente | [API-B05.1](api/b05_gestion_y_localizacion_de_establecimientos.md#api-b051--consultas-administrativas) |
| API-B05.2 | Creación y edición | DEFINIDO DOCUMENTALMENTE | API-147–API-148 implementadas y verificadas localmente en I03.5, con cuenta y auditoría transaccionales | Despliegue productivo pendiente | [API-B05.2](api/b05_gestion_y_localizacion_de_establecimientos.md#api-b052--creación-y-edición) |
| API-B05.3 | Gestión operativa y servicios | DEFINIDO DOCUMENTALMENTE | API-149–API-153 e IF-19/IF-26 verificadas localmente en I03.5 | Imágenes incorporadas en I06.1; accesibilidad global pendiente | [API-B05.3](api/b05_gestion_y_localizacion_de_establecimientos.md#api-b053--gestión-operativa-y-servicios) |
| API-B05.4 | Desactivación y reactivación | DEFINIDO DOCUMENTALMENTE | API-154–API-156 verificadas localmente; concurrencia con confirmación de aparcamiento acreditada | Integración de confirmaciones de eventos/salidas y AT-21 global pendientes | [API-B05.4](api/b05_gestion_y_localizacion_de_establecimientos.md#api-b054--desactivación-y-reactivación) |
| API-B05.5 | Localización por proximidad | DEFINIDO DOCUMENTALMENTE | API-157–API-159; implementadas y verificadas localmente en I03.1 | Recursos gráficos, revisión global, accesibilidad completa y verificación remota pendientes | [API-B05.5](api/b05_gestion_y_localizacion_de_establecimientos.md#api-b055--localización-por-proximidad) |
| API-B05.6 | Integridad, trazabilidad y cierre | DEFINIDO DOCUMENTALMENTE | Validación, permisos y auditoría transaccional del alcance local I03.5 verificados | Validación global de AT-21 y operaciones dependientes pendientes | [API-B05.6](api/b05_gestion_y_localizacion_de_establecimientos.md#api-b056--integridad-trazabilidad-y-cierre) |

API-B05 queda **DEFINIDO DOCUMENTALMENTE** junto con sus seis apartados tras la [revisión integral del 03/11/2026](api/b05_gestion_y_localizacion_de_establecimientos.md#resultado-de-la-revisión-integral-de-api-b05). El [estado posterior de I03.1](api/b05_gestion_y_localizacion_de_establecimientos.md#estado-de-implementación-al-cierre-de-i031) acredita proximidad local y el [cierre de I03.5](api/b05_gestion_y_localizacion_de_establecimientos.md#estado-de-implementación-al-cierre-de-i035) acredita gestión local con sus dependencias pendientes. API-157 amplía expresamente API-09 y los ejemplos públicos; se conserva el contexto histórico de la revisión original de B01. API-B01–API-B04 mantienen sus cierres; API-B06 y API-B07 conservan su cierre y API-B13 recoge el cierre transversal.

---

### 4.8. Seguimiento interno de API-B06

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B06.1 | Consultas públicas de rutas | DEFINIDO DOCUMENTALMENTE | API-162–API-167; R06F01/R06F02 y CU-03; implementadas y verificadas localmente en I03.2 | Imágenes y descarga GPX incorporadas en I06.1; accesibilidad global y despliegue pendientes | [API-B06.1](api/b06_rutas_y_archivos_gpx.md#api-b061--consultas-públicas-de-rutas) |
| API-B06.2 | Creación, edición y validación del recorrido | DEFINIDO DOCUMENTALMENTE | API-168–API-172; R06F01/R06F03/R06F04 y CU-19/CU-27; núcleo verificado localmente en I03.6 | Imágenes y GPX incorporados en I06.1; coordinación global pendiente | [API-B06.2](api/b06_rutas_y_archivos_gpx.md#api-b062--creación-edición-y-validación-del-recorrido) |
| API-B06.3 | Gestión de rutas por establecimientos | DEFINIDO DOCUMENTALMENTE | API-173–API-176; R06F03 y CU-19; gestión local verificada en I03.6 | Imágenes y GPX incorporados en I06.1; verificación productiva pendiente | [API-B06.3](api/b06_rutas_y_archivos_gpx.md#api-b063--gestión-de-rutas-por-establecimientos) |
| API-B06.4 | Administración central y publicación | DEFINIDO DOCUMENTALMENTE | API-177–API-180; R06F04 y CU-27; gestión, transiciones y transferencia verificadas localmente en I03.6 | Coordinación con futuras operaciones de salidas y AT-21 global pendientes | [API-B06.4](api/b06_rutas_y_archivos_gpx.md#api-b064--administración-central-y-publicación) |
| API-B06.5 | Archivos GPX | DEFINIDO DOCUMENTALMENTE | API-181–API-184; R06F05 y CU-15 | Incorporación, sustitución y descargas autorizadas implementadas y probadas localmente en I06.1; Production pendiente | [API-B06.5](api/b06_rutas_y_archivos_gpx.md#api-b065--archivos-gpx) |
| API-B06.6 | Integridad, trazabilidad y cierre | DEFINIDO DOCUMENTALMENTE | API-185/API-186; R06/R12; auditoría y garantías transaccionales verificadas parcialmente en I03.6 | Archivos incorporados en I06.1; coordinación global restante con salidas y AT-21 pendientes | [API-B06.6](api/b06_rutas_y_archivos_gpx.md#api-b066--integridad-trazabilidad-y-cierre) |

API-B06 y sus seis apartados quedan **DEFINIDOS DOCUMENTALMENTE** tras la [revisión integral del 03/11/2026](api/b06_rutas_y_archivos_gpx.md#resultado-de-la-revisión-integral-de-api-b06), con API-162–API-186 confirmadas. Se conservan API-01–API-172 y las dependencias delimitadas con salidas, reservas, archivos y trazabilidad. El cierre original comprueba coherencia documental. El [estado posterior de I03.2](api/b06_rutas_y_archivos_gpx.md#estado-de-implementación-al-cierre-de-i032) acredita exclusivamente las consultas públicas y sus pruebas locales; el [estado posterior de I03.6](api/b06_rutas_y_archivos_gpx.md#estado-de-implementación-al-cierre-local-de-i036) acredita la gestión local; imágenes y GPX se incorporan en el [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx). La coordinación global y el despliegue conservan sus pendientes.

---

### 4.9. Seguimiento interno de API-B07

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B07.1 | Agenda y consultas públicas | DEFINIDO DOCUMENTALMENTE | API-187–API-189; R07F02/R08F02 y CU-04; implementadas y verificadas localmente en I03.3 | Cancelaciones individuales incorporadas en I05.6; imágenes y GPX en I06.1; accesibilidad global y despliegue pendientes | [API-B07.1](api/b07_eventos_y_salidas_organizadas.md#api-b071--agenda-y-consultas-públicas) |
| API-B07.2 | Datos y validaciones | DEFINIDO DOCUMENTALMENTE | API-190–API-192; R07F01/R08F01 | Gestión local implementada en I03.7; confirmaciones posteriores en I05.2/I05.3 y cruces verificados localmente en I05.7 | [API-B07.2](api/b07_eventos_y_salidas_organizadas.md#api-b072--datos-y-validaciones) |
| API-B07.3 | Gestión de eventos | DEFINIDO DOCUMENTALMENTE | API-193–API-195; R07F03/R07F04 y CU-17 | Gestión y protección verificadas localmente; confirmación en I05.2 y coordinación global pendiente | [API-B07.3](api/b07_eventos_y_salidas_organizadas.md#api-b073--gestión-de-eventos) |
| API-B07.4 | Gestión de salidas | DEFINIDO DOCUMENTALMENTE | API-196–API-198; R08F03/R08F04 y CU-18 | Gestión, elegibilidad y reasignación verificadas localmente; confirmación en I05.3 y coordinación global pendiente | [API-B07.4](api/b07_eventos_y_salidas_organizadas.md#api-b074--gestión-de-salidas) |
| API-B07.5 | Publicación, retirada y cancelación | DEFINIDO DOCUMENTALMENTE | API-199–API-202; R07F05/R08F05 | Transiciones y cancelación verificadas localmente; cruces concretos verificados en I05.7 y coordinación global pendiente | [API-B07.5](api/b07_eventos_y_salidas_organizadas.md#api-b075--publicación-retirada-y-cancelación) |
| API-B07.6 | Integridad, trazabilidad y cierre | DEFINIDO DOCUMENTALMENTE | API-203/API-204; revisión de API-187–API-204; R04/R10/R12 | Auditoría transaccional local implementada; API-B09/API-B11/API-B12 y validación global de AT-21 pendientes | [API-B07.6](api/b07_eventos_y_salidas_organizadas.md#api-b076--integridad-trazabilidad-y-cierre) |

API-B07 incorpora API-187–API-204, ejemplos HTTP compactos, trazabilidad y escenarios previstos en la [revisión integral del 03/11/2026](api/b07_eventos_y_salidas_organizadas.md#resultado-de-la-revisión-integral-de-api-b07). API-B07 y sus seis apartados quedan DEFINIDOS DOCUMENTALMENTE, incluida la elegibilidad de rutas aclarada en API-197. Se preservan API-01–API-186. El [estado posterior de I03.3](api/b07_eventos_y_salidas_organizadas.md#estado-de-implementación-al-cierre-de-i033) acredita consultas públicas locales; la [gestión posterior de I03.7](api/b07_eventos_y_salidas_organizadas.md#estado-de-implementación-al-cierre-local-de-i037) está verificada localmente; confirmaciones incorporadas en I05.2/I05.3; las cancelaciones individuales se incorporan en I05.6; dependencias y despliegue siguen pendientes.

---

### 4.10. Seguimiento interno de API-B08

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B08.1 | Consulta privada de disponibilidad | DEFINIDO DOCUMENTALMENTE | API-205–API-207; consulta y representación implementadas y verificadas localmente en I05.1; R09F02 y consulta previa de CU-13 | Confirmación y consumo integrados localmente en I05.4 según API-B09; despliegue pendiente | [API-B08.1](api/b08_aparcamiento.md#api-b081--consulta-privada-de-disponibilidad) |
| API-B08.2 | Datos, fechas y solapamientos | DEFINIDO DOCUMENTALMENTE | API-208–API-210; validación y GiST existente verificadas en I05.1 con PostgreSQL real; R09F01 | Integración con nuevas confirmaciones y protocolo global de AT-21 | [API-B08.2](api/b08_aparcamiento.md#api-b082--datos-fechas-y-solapamientos) |
| API-B08.3 | Gestión de bloques por establecimiento | DEFINIDO DOCUMENTALMENTE | API-211–API-213; listado, detalle, alta y autorización implementados/verificados en I05.1; R09F03 y CU-20 parcial | Operaciones posteriores de reservas/participantes y despliegue pendientes | [API-B08.3](api/b08_aparcamiento.md#api-b083--gestión-de-bloques-por-establecimiento) |
| API-B08.4 | Edición y protección por reservas | DEFINIDO DOCUMENTALMENTE | API-214–API-216; edición, protección y reasignación implementadas/verificadas en I05.1 con confirmadas de fixture y espera real; R09F04 y R10F05 parcial | Integración con el servicio de confirmación de I05.4, sin atribuir a las fixtures ese flujo | [API-B08.4](api/b08_aparcamiento.md#api-b084--edición-y-protección-por-reservas) |
| API-B08.5 | Cancelación completa e historial | DEFINIDO DOCUMENTALMENTE | API-217–API-219; R09F05, R10F05 y R04F07 | Cancelación completa y reintegros implementados y verificados localmente en I05.6; AT-21 global y despliegue pendientes | [API-B08.5](api/b08_aparcamiento.md#api-b085--cancelación-completa-e-historial) |
| API-B08.6 | Integridad, concurrencia y cierre | DEFINIDO DOCUMENTALMENTE | API-220/API-221 con cobertura local parcial en I05.1: transacción, revalidación, exclusión, errores y auditoría de altas/ediciones; API-222 documental | API-B12, protocolo global de AT-21 y despliegue pendientes; cancelación completa y reintentos incorporados en I05.6; API-B08 no se declara completa | [Estado de I05.1](api/b08_aparcamiento.md#estado-de-implementación-al-cierre-de-i051) |

API-B08 y sus seis apartados quedan **DEFINIDOS DOCUMENTALMENTE** tras la [revisión integral del 03/11/2026](api/b08_aparcamiento.md#resultado-de-la-revisión-integral-de-api-b08), con API-205–API-222 confirmadas. De sus seis operaciones, I05.1 implementa y verifica localmente cinco: disponibilidad, listado, detalle, alta y edición. Backend `059d5e6` e interfaces `42ef9b7` quedan trazados en el [estado de implementación](api/b08_aparcamiento.md#estado-de-implementación-al-cierre-de-i051) y su bitácora. I05.4 incorpora confirmación y consumo; I05.6 añade cancelación completa y reintegros. Se conservan API-01–API-204 y los cierres de B01–B07; API-B08 no se declara funcionalmente completa ni desplegada, y la validación global de AT-21 sigue pendiente.

---

### 4.11. Seguimiento interno de API-B09

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B09.1 | Confirmación y representación de reservas | DEFINIDO DOCUMENTALMENTE | API-223–API-225; R10F01/R10F02 y CU-11–CU-13 | Confirmación propia de los tres tipos implementada y cruces verificados localmente en I05.7 | [API-B09.1](api/b09_reservas.md#api-b091--confirmación-y-representación-de-reservas) |
| API-B09.2 | Condiciones de acceso y confirmación | DEFINIDO DOCUMENTALMENTE | API-226–API-228; R02/R03/R04/R07/R08/R09/R10 | Acceso y condiciones de los tres tipos verificadas localmente; validación global pendiente | [API-B09.2](api/b09_reservas.md#api-b092--condiciones-de-acceso-y-confirmación) |
| API-B09.3 | Consulta de reservas propias | DEFINIDO DOCUMENTALMENTE | API-229–API-231; R10F03 y CU-14 | Consultas de los tres tipos e IF-17 implementadas; cancelación voluntaria incorporada en I05.6 | [API-B09.3](api/b09_reservas.md#api-b093--consulta-de-reservas-propias) |
| API-B09.4 | Consulta administrativa y participantes | DEFINIDO DOCUMENTALMENTE | API-232–API-234; R10F03 y CU-21 | Consultas e IF-24 verificadas localmente; cancelación administrativa incorporada en I05.6 | [API-B09.4](api/b09_reservas.md#api-b094--consulta-administrativa-y-participantes) |
| API-B09.5 | Cancelación individual y efectos | DEFINIDO DOCUMENTALMENTE | API-235–API-237; R10F04 y R04F07 | Cancelaciones, plazos, reintegros y reversión implementados y verificados localmente en I05.6 | [API-B09.5](api/b09_reservas.md#api-b095--cancelación-individual-y-efectos) |
| API-B09.6 | Integridad, concurrencia, auditoría y cierre | DEFINIDO DOCUMENTALMENTE | API-238–API-240; R10F05/R12; revisión de API-223–API-240 | Cobertura local de los tres tipos, cancelaciones y cruces de I05.7; API-B12, AT-21 global y despliegue pendientes | [API-B09.6](api/b09_reservas.md#api-b096--integridad-concurrencia-auditoría-y-cierre) |

API-B09 y sus seis apartados quedan **DEFINIDOS DOCUMENTALMENTE** tras la [revisión integral del 03/11/2026](api/b09_reservas.md#resultado-de-la-revisión-integral-de-api-b09), con API-223–API-240 confirmadas. Se documentan nueve operaciones, ejemplos HTTP compactos, matriz de trazabilidad y escenarios previstos de acceso, plazos, privacidad, créditos y concurrencia. Se conservan API-01–API-222 y los cierres de B01–B08. El [estado posterior de implementación de I05.4](api/b09_reservas.md#estado-de-implementación-al-cierre-de-i054) acredita confirmación, consumo y consultas propias de aparcamiento con IF-18; el [cierre local de I05.2](api/b09_reservas.md#estado-de-implementación-al-cierre-local-de-i052) añade eventos e IF-07; el [cierre local de I05.3](api/b09_reservas.md#estado-de-implementación-al-cierre-local-de-i053) incorpora salidas e IF-08; el [cierre de I05.5](api/b09_reservas.md#estado-de-implementación-al-cierre-local-de-i055) añade las consultas administrativas y las vistas IF-17/IF-24; I05.6 incorpora cancelaciones individuales e [I05.7](api/b09_reservas.md#estado-de-implementación-al-cierre-local-de-i057) verifica cruces concretos; siguen pendientes despliegue y validación global de AT-21.

---

### 4.12. Seguimiento interno de API-B10

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B10.1 | Catálogo y búsqueda pública | DEFINIDO DOCUMENTALMENTE | API-241–API-243; R11F04 y CU-05; consultas implementadas y verificadas localmente en I03.4 | Imágenes reales incorporadas en I06.1; revisión global y despliegue pendientes | [API-B10.1](api/b10_merchandising.md#api-b101--catálogo-y-búsqueda-pública) |
| API-B10.2 | Fichas públicas y representación | DEFINIDO DOCUMENTALMENTE | API-244–API-246; R11F04 e IF-10; ficha y referencias verificadas localmente en I03.4 | Entrega de imágenes incorporada en I06.1; revisión global y despliegue pendientes | [API-B10.2](api/b10_merchandising.md#api-b102--fichas-públicas-y-representación) |
| API-B10.3 | Datos, categorías, precios y validaciones | DEFINIDO DOCUMENTALMENTE | API-247–API-249; R11F01 | Precisión decimal y estados verificados en I03.8; imágenes incorporadas en I06.1; verificación productiva pendiente | [API-B10.3](api/b10_merchandising.md#api-b103--datos-categorías-precios-y-validaciones) |
| API-B10.4 | Gestión administrativa del catálogo | DEFINIDO DOCUMENTALMENTE | API-250–API-252; R11F02 y CU-28 | Gestión incorporada en I03.8 e imágenes en I06.1; verificación productiva pendiente | [API-B10.4](api/b10_merchandising.md#api-b104--gestión-administrativa-del-catálogo) |
| API-B10.5 | Publicación, retirada y protección de imágenes | DEFINIDO DOCUMENTALMENTE | API-253–API-255; R11F03 y modelo 5.4.12 | Transiciones verificadas localmente; carga y validación incorporadas en I06.1; verificación productiva pendiente | [API-B10.5](api/b10_merchandising.md#api-b105--publicación-retirada-y-protección-de-imágenes) |
| API-B10.6 | Seguridad, integridad y cierre | DEFINIDO DOCUMENTALMENTE | API-256–API-258; R11F05/R12; revisión de API-241–API-258 | Auditoría transaccional local implementada; API-B11/API-B12 y validación global de AT-21 pendientes | [API-B10.6](api/b10_merchandising.md#api-b106--seguridad-integridad-y-cierre) |

API-B10 y sus seis apartados quedan **DEFINIDOS DOCUMENTALMENTE** tras la [revisión integral del 03/11/2026](api/b10_merchandising.md#resultado-de-la-revisión-integral-de-api-b10), con API-241–API-258 confirmadas. Se documentan ocho operaciones, representaciones públicas y administrativas, ejemplos HTTP compactos, trazabilidad y escenarios previstos. Se conservan API-01–API-240 y los cierres de B01–B09. El [estado posterior de I03.4](api/b10_merchandising.md#estado-de-implementación-al-cierre-de-i034) acredita consultas públicas y referencias locales; la [gestión administrativa posterior de I03.8](api/b10_merchandising.md#estado-de-implementación-al-cierre-local-de-i038) y su auditoría están verificadas localmente; entrega y gestión de imágenes se incorporan en el [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx). Las consultas de auditoría, la validación global de AT-21 y el despliegue siguen pendientes.

---

### 4.13. Seguimiento interno de API-B11

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B11.1 | Tipos de archivo, formatos y validación | DEFINIDO DOCUMENTALMENTE | API-259–API-261; R06F05/R11F01 y modelo files | Implementación y pruebas locales en I06.1; límites efectivos de plataforma pendientes | [API-B11.1](api/b11_archivos_e_imagenes.md#api-b111--tipos-de-archivo-formatos-y-validación) |
| API-B11.2 | Carga privada y legitimidad | DEFINIDO DOCUMENTALMENTE | API-262–API-264; permisos de R05–R08/R11 | Carga privada implementada; Development comprobado manualmente según comunicación del usuario; Production pendiente | [API-B11.2](api/b11_archivos_e_imagenes.md#api-b112--carga-privada-y-legitimidad) |
| API-B11.3 | Asociaciones y galerías de imágenes | DEFINIDO DOCUMENTALMENTE | API-265–API-267; modelo 5.3.17 y B05/B06/B07/B10 | Galerías de los cinco recursos implementadas y probadas localmente en I06.1; verificación productiva pendiente | [API-B11.3](api/b11_archivos_e_imagenes.md#api-b113--asociaciones-y-galerías-de-imágenes) |
| API-B11.4 | Entrega controlada de imágenes y GPX | DEFINIDO DOCUMENTALMENTE | API-268–API-270; R06F05 y API-181–API-184 | Entrega implementada y probada localmente en I06.1; comprobación productiva completa pendiente | [API-B11.4](api/b11_archivos_e_imagenes.md#api-b114--entrega-controlada-de-imágenes-y-gpx) |
| API-B11.5 | Sustitución, reutilización y limpieza | DEFINIDO DOCUMENTALMENTE | API-271–API-273; modelo 5.4.14 | Mantenimiento registrado e inspección implementados; borrado físico real sin acreditar y eliminación de huérfanos bloqueada | [API-B11.5](api/b11_archivos_e_imagenes.md#api-b115--sustitución-reutilización-y-limpieza) |
| API-B11.6 | Seguridad, concurrencia, auditoría y cierre | DEFINIDO DOCUMENTALMENTE | API-274–API-276; R12; revisión de API-259–API-276 | Comprobantes y garantías locales implementados y probados; API-B12, AT-21 global y verificación productiva pendientes | [API-B11.6](api/b11_archivos_e_imagenes.md#api-b116--seguridad-concurrencia-auditoría-y-cierre) |

API-B11 y sus seis apartados quedan **DEFINIDOS DOCUMENTALMENTE** tras la [revisión integral del 03/11/2026](api/b11_archivos_e_imagenes.md#resultado-de-la-revisión-integral-de-api-b11), con API-259–API-276 confirmadas. Se conservan los máximos de 4 MiB, comprobantes de 60 minutos y margen de limpieza de 24 horas. API-275 concreta el transporte GPX con X-Association-Proof, manteniendo el cuerpo de API-181. Se preservan API-01–API-258 y los cierres de B01–B10. El [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx) incorpora la implementación y las pruebas de archivos, imágenes, GPX y mantenimiento; separa evidencia automatizada y comprobaciones manuales comunicadas de Development. No acredita API-B11 íntegramente verificada: borrado físico real, eliminación de huérfanos, Production y verificaciones transversales conservan sus límites.

---

### 4.14. Seguimiento interno de API-B12

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B12.1 | Consulta del registro común | DEFINIDO DOCUMENTALMENTE | API-277–API-278; R12 y CU-29 | Consultas, permisos y paginación implementados y probados localmente en I06.3; verificación íntegra en Production pendiente | [API-B12.1](api/b12_trazabilidad_y_resumenes.md#api-b121--consulta-del-registro-común) |
| API-B12.2 | Representación y privacidad | DEFINIDO DOCUMENTALMENTE | API-279–API-282; R12 y CU-29 | Escritura y minimización consolidadas en I06.2; representaciones y autorización de consulta incorporadas en I06.3; validación transversal pendiente | [API-B12.2](api/b12_trazabilidad_y_resumenes.md#api-b122--representación-y-privacidad) |
| API-B12.3 | Consultas de resumen | DEFINIDO DOCUMENTALMENTE | API-283–API-286; R04/R07/R08/R09/R10 e IF-33; R01/R03/R05/R06/R12 e IF-34 | Dashboards y consistencia implementados y probados localmente en I06.3; revisión visual restante y Production pendientes | [API-B12.3](api/b12_trazabilidad_y_resumenes.md#api-b123--consultas-de-resumen) |
| API-B12.4 | Integridad y revisión transversal | DEFINIDO DOCUMENTALMENTE | API-287–API-290; R12 y CU-29; registro común transaccional utilizado en I02 y ampliado con confirm_membership en I04.3 | Garantías locales de I06.2 y consultas/resúmenes de I06.3 con evidencia delimitada; AT-21 global y Production pendientes | [API-B12.4](api/b12_trazabilidad_y_resumenes.md#api-b124--integridad-y-revisión-transversal) |

API-B12 y sus cuatro apartados conservan su estado **DEFINIDO DOCUMENTALMENTE**, con API-277–API-290 confirmadas. El [cierre local de I06.2](10_bitacora_de_desarrollo.md#i062--cierre-local-del-mecanismo-común-de-auditoría) consolida escritura, minimización e inmutabilidad; el [estado posterior de I06.3](api/b12_trazabilidad_y_resumenes.md#estado-de-implementación-al-cierre-local-de-i063) incorpora las cuatro consultas y sus interfaces, con pruebas ejecutadas, evidencias reutilizadas y comprobaciones manuales comunicadas diferenciadas. La verificación íntegra en Production y las comprobaciones transversales permanecen pendientes; no se acredita API-B12 completo.

---

### 4.15. Seguimiento interno de API-B13

**Estado:** REVISADO Y CERRADO DOCUMENTALMENTE. El [informe transversal](api/b13_revision_y_cierre.md) recoge la auditoría, las correcciones aprobadas de API-102/API-183/API-270, la conservación de API-154 y las comprobaciones posteriores. No añade decisiones numeradas ni un bloque funcional. Las verificaciones posteriores resultan satisfactorias; el dictamen cierra el diseño confirmado, con implementación, infraestructura efectiva, despliegue y pruebas de aplicación pendientes.

---

## 5. Bloques de contratos

Los bloques con contenido definido se desarrollan en archivos independientes de `docs/api/`. Cada archivo conserva sus contratos, ejemplos HTTP, trazabilidad, escenarios y revisiones documentales; los seguimientos internos y el registro general permanecen en este documento.

- [API-B01 · Convenciones generales y consulta pública de establecimientos](api/b01_convenciones_generales_y_consulta_publica.md)
- [API-B02 · Usuarios, autenticación y seguridad](api/b02_usuarios_autenticacion_y_seguridad.md)
- [API-B03 · Membresías](api/b03_membresias.md)
- [API-B04 · Sistema de créditos](api/b04_sistema_de_creditos.md)
- [API-B05 · Gestión y localización de establecimientos](api/b05_gestion_y_localizacion_de_establecimientos.md)
- [API-B06 · Rutas y archivos GPX](api/b06_rutas_y_archivos_gpx.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos
- [API-B07 · Eventos y salidas organizadas](api/b07_eventos_y_salidas_organizadas.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos
- [API-B08 · Aparcamiento](api/b08_aparcamiento.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos, [alcance local de I05.1 cerrado](api/b08_aparcamiento.md#estado-de-implementación-al-cierre-de-i051) y [cancelación completa local](api/b08_aparcamiento.md#estado-de-implementación-al-cierre-local-de-i056)
- [API-B09 · Sistema de reservas](api/b09_reservas.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos
- [API-B10 · Merchandising](api/b10_merchandising.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos
- [API-B11 · Archivos e imágenes](api/b11_archivos_e_imagenes.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos
- [API-B12 · Trazabilidad y consultas de resumen](api/b12_trazabilidad_y_resumenes.md): DEFINIDO DOCUMENTALMENTE; cuatro apartados definidos
- [API-B13 · Revisión y cierre documental](api/b13_revision_y_cierre.md): informe transversal; REVISADO Y CERRADO DOCUMENTALMENTE

API-B01–API-B12 y sus apartados conservan su cierre documental. API-B13 dispone de un informe transversal de revisión, sin contratos ni decisiones numeradas adicionales. Esta distribución conserva los estados documentales, las decisiones y sus pendientes de implementación y pruebas.

---

## 6. Registro general de decisiones y aspectos pendientes

**Estado:** API-01–API-290 CONFIRMADAS — API-B01–API-B12 DEFINIDOS DOCUMENTALMENTE — API-B13 REVISADO Y CERRADO DOCUMENTALMENTE — IMPLEMENTACIÓN, INFRAESTRUCTURA EFECTIVA, DESPLIEGUE Y PRUEBAS DE APLICACIÓN PENDIENTES.

Este apartado registra las decisiones aprobadas durante el diseño de contratos y los aspectos cuya resolución se haya pospuesto. El desarrollo principal de cada acuerdo figura una sola vez en los apartados de API-B01–API-B12. Las referencias del registro remiten a ese desarrollo.

| Identificador | Decisión | Desarrollo | Condicionantes relacionados | Estado |
| --- | --- | --- | --- | --- |
| API-01 | Versionado de rutas | [API-01](api/b01_convenciones_generales_y_consulta_publica.md#api-01--versionado-de-rutas) | AT-07 y AT-13 | CONFIRMADO |
| API-02 | Idioma de los recursos | [API-02](api/b01_convenciones_generales_y_consulta_publica.md#api-02--idioma-de-los-recursos) | AT-07 y N-01 | CONFIRMADO |
| API-03 | Recursos en plural | [API-03](api/b01_convenciones_generales_y_consulta_publica.md#api-03--recursos-en-plural) | AT-07 y convenciones del modelo de datos | CONFIRMADO |
| API-04 | Nomenclatura de propiedades JSON | [API-04](api/b01_convenciones_generales_y_consulta_publica.md#api-04--nomenclatura-de-propiedades-json) | AT-06, AT-07 y convenciones del modelo de datos | CONFIRMADO |
| API-05 | Representación de identificadores BIGINT | [API-05](api/b01_convenciones_generales_y_consulta_publica.md#api-05--representación-de-identificadores-bigint) | PK y FK del modelo de datos; N-01 | CONFIRMADO |
| API-06 | Operaciones de consulta pública de establecimientos | [API-06](api/b01_convenciones_generales_y_consulta_publica.md#api-06--operaciones-de-consulta-pública-de-establecimientos) | R05F02, CU-01, IF-02/IF-03 y AT-07 | CONFIRMADO |
| API-07 | Estructura de respuestas JSON | [API-07](api/b01_convenciones_generales_y_consulta_publica.md#api-07--estructura-de-respuestas-json) | AT-07 y AT-08 | CONFIRMADO |
| API-08 | Representaciones de establecimientos | [API-08](api/b01_convenciones_generales_y_consulta_publica.md#api-08--representaciones-de-establecimientos) | AT-06, R05F02 e IF-02/IF-03 | CONFIRMADO |
| API-09 | Campos de EstablishmentSummary | [API-09](api/b01_convenciones_generales_y_consulta_publica.md#api-09--campos-de-establishmentsummary) | `establishments`, API-04, API-05 e IF-02; ampliación posterior de coordenadas por API-157 | CONFIRMADO |
| API-10 | Campos de EstablishmentDetail | [API-10](api/b01_convenciones_generales_y_consulta_publica.md#api-10--campos-de-establishmentdetail) | `establishments`, API-08, API-09 e IF-03 | CONFIRMADO |
| API-11 | Datos opcionales ausentes | [API-11](api/b01_convenciones_generales_y_consulta_publica.md#api-11--datos-opcionales-ausentes) | AT-07 y datos opcionales del modelo | CONFIRMADO |
| API-12 | Servicios integrados en EstablishmentDetail | [API-12](api/b01_convenciones_generales_y_consulta_publica.md#api-12--servicios-integrados-en-establishmentdetail) | R05F02, CU-01 e IF-03 | CONFIRMADO |
| API-13 | Representación de servicios y tipos | [API-13](api/b01_convenciones_generales_y_consulta_publica.md#api-13--representación-de-servicios-y-tipos) | `establishment_services`, `service_types`, API-05 y API-11 | CONFIRMADO |
| API-14 | Representación de coordenadas geográficas | [API-14](api/b01_convenciones_generales_y_consulta_publica.md#api-14--representación-de-coordenadas-geográficas) | `establishments` y restricciones de 5.3.5 del modelo | CONFIRMADO |
| API-15 | Inclusión de servicios según disponibilidad | [API-15](api/b01_convenciones_generales_y_consulta_publica.md#api-15--inclusión-de-servicios-según-disponibilidad) | API-12, API-13, R05F02 e IF-03 | CONFIRMADO |
| API-16 | Establecimientos inexistentes o inactivos | [API-16](api/b01_convenciones_generales_y_consulta_publica.md#api-16--establecimientos-inexistentes-o-inactivos) | API-06, CU-01 y AT-08 | CONFIRMADO |
| API-17 | Identificadores inválidos | [API-17](api/b01_convenciones_generales_y_consulta_publica.md#api-17--identificadores-inválidos) | API-16, API-19 y AT-08 | CONFIRMADO |
| API-18 | Respuestas correctas de consultas públicas | [API-18](api/b01_convenciones_generales_y_consulta_publica.md#api-18--respuestas-correctas-de-consultas-públicas) | API-06, API-07, R05F02 e IF-02/IF-03 | CONFIRMADO |
| API-19 | Formato y rango de identificadores | [API-19](api/b01_convenciones_generales_y_consulta_publica.md#api-19--formato-y-rango-de-identificadores) | API-05, AT-08 y PK `BIGINT` del modelo | CONFIRMADO |
| API-20 | Estructura común de errores HTTP | [API-20](api/b01_convenciones_generales_y_consulta_publica.md#api-20--estructura-común-de-errores-http) | AT-08 y RFC 9457 | CONFIRMADO |
| API-21 | Errores de validación estructurados | [API-21](api/b01_convenciones_generales_y_consulta_publica.md#api-21--errores-de-validación-estructurados) | API-20 y AT-08 | CONFIRMADO |
| API-22 | Diferenciación entre 400, 422 y 409 | [API-22](api/b01_convenciones_generales_y_consulta_publica.md#api-22--diferenciación-entre-400-422-y-409) | API-20, API-21, AT-07 y AT-08 | CONFIRMADO |
| API-23 | Identificación de tipos de problema | [API-23](api/b01_convenciones_generales_y_consulta_publica.md#api-23--identificación-de-tipos-de-problema) | API-20, AT-08 y RFC 9457 | CONFIRMADO |
| API-24 | Fechas de calendario | [API-24](api/b01_convenciones_generales_y_consulta_publica.md#api-24--fechas-de-calendario) | `DATE` y calendario del modelo de datos | CONFIRMADO |
| API-25 | Instantes de fecha y hora | [API-25](api/b01_convenciones_generales_y_consulta_publica.md#api-25--instantes-de-fecha-y-hora) | `TIMESTAMPTZ`, `Europe/Madrid` y horarios descriptivos del modelo | CONFIRMADO |
| API-26 | Importes monetarios | [API-26](api/b01_convenciones_generales_y_consulta_publica.md#api-26--importes-monetarios) | `NUMERIC(12,2)` y aritmética decimal del modelo | CONFIRMADO |
| API-27 | Créditos y cantidades enteras | [API-27](api/b01_convenciones_generales_y_consulta_publica.md#api-27--créditos-y-cantidades-enteras) | Campos `INTEGER` y restricciones del modelo | CONFIRMADO |
| API-28 | Magnitudes decimales no monetarias | [API-28](api/b01_convenciones_generales_y_consulta_publica.md#api-28--magnitudes-decimales-no-monetarias) | Tipos, unidades y precisiones del modelo; API-14 | CONFIRMADO |
| API-29 | Métodos HTTP | [API-29](api/b01_convenciones_generales_y_consulta_publica.md#api-29--métodos-http) | AT-07 y conservación de históricos del modelo | CONFIRMADO |
| API-30 | Códigos HTTP de éxito | [API-30](api/b01_convenciones_generales_y_consulta_publica.md#api-30--códigos-http-de-éxito) | AT-07 y API-18 | CONFIRMADO |
| API-31 | Tipos de contenido y cabeceras básicas | [API-31](api/b01_convenciones_generales_y_consulta_publica.md#api-31--tipos-de-contenido-y-cabeceras-básicas) | AT-07, AT-08, API-20 y API-30 | CONFIRMADO |
| API-32 | Propiedades desconocidas | [API-32](api/b01_convenciones_generales_y_consulta_publica.md#api-32--propiedades-desconocidas) | AT-08, API-21 y API-22 | CONFIRMADO |
| API-33 | Conversiones de tipos | [API-33](api/b01_convenciones_generales_y_consulta_publica.md#api-33--conversiones-de-tipos) | AT-08, API-05, API-19 y API-24–API-28 | CONFIRMADO |
| API-34 | Catálogo inicial de códigos de validación | [API-34](api/b01_convenciones_generales_y_consulta_publica.md#api-34--catálogo-inicial-de-códigos-de-validación) | AT-08, API-20 y API-21 | CONFIRMADO |
| API-35 | Identificación de campos anidados | [API-35](api/b01_convenciones_generales_y_consulta_publica.md#api-35--identificación-de-campos-anidados) | API-21 y RFC 6901 | CONFIRMADO |
| API-36 | Errores técnicos inesperados | [API-36](api/b01_convenciones_generales_y_consulta_publica.md#api-36--errores-técnicos-inesperados) | AT-08, AT-20, AT-21 y RFC 9457 | CONFIRMADO |
| API-37 | Estructura de URI para tipos de problema | [API-37](api/b01_convenciones_generales_y_consulta_publica.md#api-37--estructura-de-uri-para-tipos-de-problema) | AT-07, API-20, API-23 y RFC 9457 | CONFIRMADO |
| API-38 | Parámetros de consulta | [API-38](api/b01_convenciones_generales_y_consulta_publica.md#api-38--parámetros-de-consulta) | AT-07, AT-08, API-22 y API-33 | CONFIRMADO |
| API-39 | Ordenación | [API-39](api/b01_convenciones_generales_y_consulta_publica.md#api-39--ordenación) | AT-07 y criterios de consulta por contrato | CONFIRMADO |
| API-40 | Filtros y búsqueda | [API-40](api/b01_convenciones_generales_y_consulta_publica.md#api-40--filtros-y-búsqueda) | AT-07 y requisitos de consulta de cada operación | CONFIRMADO |
| API-41 | Paginación | [API-41](api/b01_convenciones_generales_y_consulta_publica.md#api-41--paginación) | AT-07, AT-08 y API-38 | CONFIRMADO |
| API-42 | Respuestas paginadas | [API-42](api/b01_convenciones_generales_y_consulta_publica.md#api-42--respuestas-paginadas) | API-07, API-18, API-30 y API-41 | CONFIRMADO |
| API-43 | Listado público de establecimientos | [API-43](api/b01_convenciones_generales_y_consulta_publica.md#api-43--listado-público-de-establecimientos) | API-06, API-39, R05F02, CU-01 e IF-02/IF-03 | CONFIRMADO |
| API-44 | Ordenación de servicios | [API-44](api/b01_convenciones_generales_y_consulta_publica.md#api-44--ordenación-de-servicios) | API-13, API-15 y modelo de servicios | CONFIRMADO |
| API-45 | Errores específicos de las consultas públicas | [API-45](api/b01_convenciones_generales_y_consulta_publica.md#api-45--errores-específicos-de-las-consultas-públicas) | API-06, API-19–API-23 y API-32–API-37 | CONFIRMADO |
| API-46 | Ejemplos completos de contratos | [API-46](api/b01_convenciones_generales_y_consulta_publica.md#api-46--ejemplos-completos-de-contratos) | API-05–API-18 y API-43–API-45 | CONFIRMADO |
| API-47 | Matriz de trazabilidad y cobertura | [API-47](api/b01_convenciones_generales_y_consulta_publica.md#api-47--matriz-de-trazabilidad-y-cobertura) | R05F02T01–T03, CU-01, IF-02/IF-03 y AT-17 | CONFIRMADO |
| API-48 | Datos de prueba y criterios de cierre | [API-48](api/b01_convenciones_generales_y_consulta_publica.md#api-48--datos-de-prueba-y-criterios-de-cierre) | R05F02, AT-17 y alcance parcial de API-B01.6 | CONFIRMADO |
| API-49 | Datos de registro | [API-49](api/b02_usuarios_autenticacion_y_seguridad.md#api-49--datos-de-registro) | R01F01, CU-06, IF-11 y API-32 | CONFIRMADO |
| API-50 | Validación de identidad y contacto | [API-50](api/b02_usuarios_autenticacion_y_seguridad.md#api-50--validación-de-identidad-y-contacto) | R01F01, R01F03 y 5.3.1 del modelo | CONFIRMADO |
| API-51 | Política de contraseñas | [API-51](api/b02_usuarios_autenticacion_y_seguridad.md#api-51--política-de-contraseñas) | R01F01, R01F04, AT-09 y AT-20 | CONFIRMADO |
| API-52 | Representaciones de usuario | [API-52](api/b02_usuarios_autenticacion_y_seguridad.md#api-52--representaciones-de-usuario) | API-05, R01F02, R01F05, R02 y CU-08/CU-24 | CONFIRMADO |
| API-53 | Cookie de sesión | [API-53](api/b02_usuarios_autenticacion_y_seguridad.md#api-53--cookie-de-sesión) | AT-09 y AT-13 | CONFIRMADO |
| API-54 | Obtención del token CSRF | [API-54](api/b02_usuarios_autenticacion_y_seguridad.md#api-54--obtención-del-token-csrf) | AT-09 y AT-19 | CONFIRMADO |
| API-55 | Protección de mutaciones | [API-55](api/b02_usuarios_autenticacion_y_seguridad.md#api-55--protección-de-mutaciones) | AT-08, AT-19 y API-20 | CONFIRMADO |
| API-56 | Regeneración de sesión | [API-56](api/b02_usuarios_autenticacion_y_seguridad.md#api-56--regeneración-de-sesión) | AT-09, AT-14 y AT-19 | CONFIRMADO |
| API-57 | Consulta del estado de autenticación | [API-57](api/b02_usuarios_autenticacion_y_seguridad.md#api-57--consulta-del-estado-de-autenticación) | R02, AT-09, AT-14 y API-52 | CONFIRMADO |
| API-58 | Registro público | [API-58](api/b02_usuarios_autenticacion_y_seguridad.md#api-58--registro-público) | R01F01, CU-06, IF-11 y API-49/API-55 | CONFIRMADO |
| API-59 | Inicio de sesión | [API-59](api/b02_usuarios_autenticacion_y_seguridad.md#api-59--inicio-de-sesión) | R02F01, R02F03, CU-07, IF-12 y API-56 | CONFIRMADO |
| API-60 | Cierre de sesión | [API-60](api/b02_usuarios_autenticacion_y_seguridad.md#api-60--cierre-de-sesión) | R02F02, CU-07, AT-09, AT-14 y API-55 | CONFIRMADO |
| API-61 | Errores de registro y autenticación | [API-61](api/b02_usuarios_autenticacion_y_seguridad.md#api-61--errores-de-registro-y-autenticación) | API-20–API-23, R01F01, R02F01/R02F03, IF-12 y AT-20 | CONFIRMADO |
| API-62 | Consulta del perfil propio | [API-62](api/b02_usuarios_autenticacion_y_seguridad.md#api-62--consulta-del-perfil-propio) | API-52, R01F02, CU-08 e IF-14 | CONFIRMADO |
| API-63 | Edición del perfil propio | [API-63](api/b02_usuarios_autenticacion_y_seguridad.md#api-63--edición-del-perfil-propio) | API-52, R01F03, CU-08 e IF-14 | CONFIRMADO |
| API-64 | Validación y protección del perfil | [API-64](api/b02_usuarios_autenticacion_y_seguridad.md#api-64--validación-y-protección-del-perfil) | API-22, API-50, API-55, API-81 y AT-08 | CONFIRMADO |
| API-65 | Cambio de correo electrónico | [API-65](api/b02_usuarios_autenticacion_y_seguridad.md#api-65--cambio-de-correo-electrónico) | API-50, API-76, R01F03, CU-08 y 5.3.1 del modelo | CONFIRMADO |
| API-66 | Cambio de contraseña | [API-66](api/b02_usuarios_autenticacion_y_seguridad.md#api-66--cambio-de-contraseña) | API-51, API-76, R01F04, CU-08 y AT-09 | CONFIRMADO |
| API-67 | Errores y garantías de cambio de credenciales | [API-67](api/b02_usuarios_autenticacion_y_seguridad.md#api-67--errores-y-garantías-de-cambio-de-credenciales) | API-20–API-22, API-55, API-79, AT-14 y AT-21 | CONFIRMADO |
| API-68 | Representación administrativa de usuario | [API-68](api/b02_usuarios_autenticacion_y_seguridad.md#api-68--representación-administrativa-de-usuario) | API-05, API-11, API-52, D04 y CU-24 | CONFIRMADO |
| API-69 | Listado administrativo de usuarios | [API-69](api/b02_usuarios_autenticacion_y_seguridad.md#api-69--listado-administrativo-de-usuarios) | API-41, API-42, R01F05, CU-24 e IF-27 | CONFIRMADO |
| API-70 | Detalle administrativo de usuario | [API-70](api/b02_usuarios_autenticacion_y_seguridad.md#api-70--detalle-administrativo-de-usuario) | API-19, API-68, R01F05 y CU-24 | CONFIRMADO |
| API-71 | Activación y desactivación | [API-71](api/b02_usuarios_autenticacion_y_seguridad.md#api-71--activación-y-desactivación) | API-73, R01F05, R02F03, CU-24 e IF-27 | CONFIRMADO |
| API-72 | Rol y asignación administrativa | [API-72](api/b02_usuarios_autenticacion_y_seguridad.md#api-72--rol-y-asignación-administrativa) | API-68, API-77, D04, R02F04 y CU-24 | CONFIRMADO |
| API-73 | Efectos de la desactivación | [API-73](api/b02_usuarios_autenticacion_y_seguridad.md#api-73--efectos-de-la-desactivación) | API-77, R10F05, R12, CU-24 y AT-21; API-B04/API-B09/API-B12 | CONFIRMADO |
| API-74 | Autorización y errores administrativos | [API-74](api/b02_usuarios_autenticacion_y_seguridad.md#api-74--autorización-y-errores-administrativos) | API-19, API-22, API-55, API-78, R02 y AT-08 | CONFIRMADO |
| API-75 | Duración y persistencia de sesión | [API-75](api/b02_usuarios_autenticacion_y_seguridad.md#api-75--duración-y-persistencia-de-sesión) | API-53, R02F01, CU-07, AT-09 y AT-14 | CONFIRMADO |
| API-76 | Invalidación por cambios de credenciales | [API-76](api/b02_usuarios_autenticacion_y_seguridad.md#api-76--invalidación-por-cambios-de-credenciales) | API-65, API-66, CU-08 y AT-09 | CONFIRMADO |
| API-77 | Invalidación por cambios administrativos | [API-77](api/b02_usuarios_autenticacion_y_seguridad.md#api-77--invalidación-por-cambios-administrativos) | API-72, API-73, R02F03–R02F04, CU-24 y AT-09 | CONFIRMADO |
| API-78 | Errores de acceso y autorización | [API-78](api/b02_usuarios_autenticacion_y_seguridad.md#api-78--errores-de-acceso-y-autorización) | API-20, API-55, API-57, API-61, R02 y AT-08 | CONFIRMADO |
| API-79 | Recuperación controlada | [API-79](api/b02_usuarios_autenticacion_y_seguridad.md#api-79--recuperación-controlada) | API-55, API-67, AT-14, AT-19 y AT-21 | CONFIRMADO |
| API-80 | Limitación de solicitudes | [API-80](api/b02_usuarios_autenticacion_y_seguridad.md#api-80--limitación-de-solicitudes) | API-58, API-59, API-61, R01F01, R02F01 y AT-09 | CONFIRMADO |
| API-81 | Caché y protección de datos sensibles | [API-81](api/b02_usuarios_autenticacion_y_seguridad.md#api-81--caché-y-protección-de-datos-sensibles) | API-52, API-54, API-57, API-68, AT-14 y AT-20 | CONFIRMADO |
| API-82 | Representaciones JSON definitivas | [API-82](api/b02_usuarios_autenticacion_y_seguridad.md#api-82--representaciones-json-definitivas) | API-05, API-52, API-57–API-59, API-68 y D04 | CONFIRMADO |
| API-83 | Ejemplos HTTP completos | [API-83](api/b02_usuarios_autenticacion_y_seguridad.md#api-83--ejemplos-http-completos) | API-01–API-82 y API-87 | CONFIRMADO |
| API-84 | Matriz de trazabilidad | [API-84](api/b02_usuarios_autenticacion_y_seguridad.md#api-84--matriz-de-trazabilidad) | R01, R02, R10, R12; CU-06–CU-08 y CU-24; IF-11/IF-12/IF-14/IF-27 | CONFIRMADO |
| API-85 | Escenarios de verificación | [API-85](api/b02_usuarios_autenticacion_y_seguridad.md#api-85--escenarios-de-verificación) | RFTP, API-75, API-87, AT-17, AT-19–AT-21 | CONFIRMADO |
| API-86 | Revisión integral y cierre documental | [API-86](api/b02_usuarios_autenticacion_y_seguridad.md#api-86--revisión-integral-y-cierre-documental) | API-01–API-85 y API-87; alcance y dependencias de API-B02 | CONFIRMADO |
| API-87 | Protección de administradores generales | [API-87](api/b02_usuarios_autenticacion_y_seguridad.md#api-87--protección-de-administradores-generales) | R01F05T02, R02F04T02, CU-24, IF-27 y AT-21 | CONFIRMADO |
| API-88 | Consulta pública de modalidades | [API-88](api/b03_membresias.md#api-88--consulta-pública-de-modalidades) | API-07, R03, CU-09 y modalidades de 1.3 de contexto | CONFIRMADO |
| API-89 | Representación de modalidades | [API-89](api/b03_membresias.md#api-89--representación-de-modalidades) | API-26, 1.3 de contexto y dominios de 5.3.2 del modelo | CONFIRMADO |
| API-90 | Consulta de membresía propia | [API-90](api/b03_membresias.md#api-90--consulta-de-membresía-propia) | R02, R03F04, CU-09, IF-15 y AT-09 | CONFIRMADO |
| API-91 | Representación del estado y periodos | [API-91](api/b03_membresias.md#api-91--representación-del-estado-y-periodos) | R03, CU-09, D03 y memberships/membership_requests/membership_periods | CONFIRMADO |
| API-92 | Consulta informativa de condiciones | [API-92](api/b03_membresias.md#api-92--consulta-informativa-de-condiciones) | R03F01–R03F03, CU-09/CU-25, API-26 y 1.3 de contexto | CONFIRMADO |
| API-93 | Seguridad y límites de las consultas | [API-93](api/b03_membresias.md#api-93--seguridad-y-límites-de-las-consultas) | API-38, API-81, R02, AT-08, AT-09 y AT-14 | CONFIRMADO |
| API-94 | Recurso de solicitudes de membresía | [API-94](api/b03_membresias.md#api-94--recurso-de-solicitudes-de-membresía) | R03F01/R03F03, CU-09 y membership_requests | CONFIRMADO |
| API-95 | Representación de las condiciones informativas | [API-95](api/b03_membresias.md#api-95--representación-de-las-condiciones-informativas) | API-24, API-26, API-89/API-92 y 1.3 de contexto | CONFIRMADO |
| API-96 | Creación de una solicitud | [API-96](api/b03_membresias.md#api-96--creación-de-una-solicitud) | R03F01, CU-09, API-55, API-95 y API-99 | CONFIRMADO |
| API-97 | Modificación de una solicitud pendiente | [API-97](api/b03_membresias.md#api-97--modificación-de-una-solicitud-pendiente) | R03F01/R03F03, CU-09, API-19, API-55 y API-96 | CONFIRMADO |
| API-98 | Nueva aceptación de condiciones | [API-98](api/b03_membresias.md#api-98--nueva-aceptación-de-condiciones) | R03F01–R03F03, CU-09/CU-25, 1.3 de contexto y modelo de datos | CONFIRMADO |
| API-99 | Representación de una solicitud | [API-99](api/b03_membresias.md#api-99--representación-de-una-solicitud) | API-05, API-11, API-24–API-26, API-90/API-91 y membership_requests | CONFIRMADO |
| API-100 | Errores, autorización y concurrencia | [API-100](api/b03_membresias.md#api-100--errores-autorización-y-concurrencia) | API-19, API-22, API-38, API-55, AT-14, AT-19 y AT-21 | CONFIRMADO |
| API-101 | Listado administrativo de solicitudes | [API-101](api/b03_membresias.md#api-101--listado-administrativo-de-solicitudes) | API-41/API-42; R03F02 y CU-25 | CONFIRMADO |
| API-102 | Representación administrativa de solicitudes | [API-102](api/b03_membresias.md#api-102--representación-administrativa-de-solicitudes) | API-98/API-99 y API-108–API-110; CU-25/IF-28; ampliación de membership aprobada en B13 | CONFIRMADO |
| API-103 | Confirmación administrativa | [API-103](api/b03_membresias.md#api-103--confirmación-administrativa) | API-19, API-55 y CU-25 | CONFIRMADO |
| API-104 | Comprobaciones finales de confirmación | [API-104](api/b03_membresias.md#api-104--comprobaciones-finales-de-confirmación) | API-98, R03F02/R03F03 y AT-21 | CONFIRMADO |
| API-105 | Resultado de la confirmación | [API-105](api/b03_membresias.md#api-105--resultado-de-la-confirmación) | API-05, API-24, API-26/API-27 y API-89 | CONFIRMADO |
| API-106 | Atomicidad, errores y concurrencia | [API-106](api/b03_membresias.md#api-106--atomicidad-errores-y-concurrencia) | API-B01, R12 y AT-21 | CONFIRMADO |
| API-107 | Límites y dependencias del apartado | [API-107](api/b03_membresias.md#api-107--límites-y-dependencias-del-apartado) | API-B03.5/API-B03.6, API-B04 y API-B12 | CONFIRMADO |
| API-108 | Representación de la membresía propia | [API-108](api/b03_membresias.md#api-108--representación-de-la-membresía-propia) | API-90/API-91, API-99 y R03F04 | CONFIRMADO |
| API-109 | Representación de periodos | [API-109](api/b03_membresias.md#api-109--representación-de-periodos) | API-05, API-24, API-89 y modelo de datos | CONFIRMADO |
| API-110 | Determinación de la vigencia | [API-110](api/b03_membresias.md#api-110--determinación-de-la-vigencia) | R03F04/R03F05 y modelo de datos | CONFIRMADO |
| API-111 | Primera activación | [API-111](api/b03_membresias.md#api-111--primera-activación) | API-103–API-106, R03F02 y CU-25 | CONFIRMADO |
| API-112 | Renovación anticipada | [API-112](api/b03_membresias.md#api-112--renovación-anticipada) | R03F03, R04F02 y CU-25 | CONFIRMADO |
| API-113 | Renovación de membresía expirada | [API-113](api/b03_membresias.md#api-113--renovación-de-membresía-expirada) | API-98, R03F03 y CU-25 | CONFIRMADO |
| API-114 | Caducidad y conservación de derechos | [API-114](api/b03_membresias.md#api-114--caducidad-y-conservación-de-derechos) | R02, R03F05 y API-110 | CONFIRMADO |
| API-115 | Integridad de solicitudes, membresías y periodos | [API-115](api/b03_membresias.md#api-115--integridad-de-solicitudes-membresías-y-periodos) | D03 y modelo de datos 4.3.1, 5.3.2 y 5.3.3 | CONFIRMADO |
| API-116 | Coordinación transaccional de membresías | [API-116](api/b03_membresias.md#api-116--coordinación-transaccional-de-membresías) | AT-21 y modelo de datos 4.3.3, 5.4.1 y 5.4.11 | CONFIRMADO |
| API-117 | Conflictos entre operaciones simultáneas | [API-117](api/b03_membresias.md#api-117--conflictos-entre-operaciones-simultáneas) | API-100, API-106 y AT-21 | CONFIRMADO |
| API-118 | Coordinación de créditos por mes natural | [API-118](api/b03_membresias.md#api-118--coordinación-de-créditos-por-mes-natural) | R04F02 y modelo de datos 4.3.3/5.4.5 | CONFIRMADO |
| API-119 | Asignaciones durante la confirmación | [API-119](api/b03_membresias.md#api-119--asignaciones-durante-la-confirmación) | API-105, API-111–API-113 y R04F02 | CONFIRMADO |
| API-120 | Atomicidad de créditos y auditoría | [API-120](api/b03_membresias.md#api-120--atomicidad-de-créditos-y-auditoría) | API-106, R12F04 y AT-20/AT-21 | CONFIRMADO |
| API-121 | Reintentos, duplicados y resultados ambiguos | [API-121](api/b03_membresias.md#api-121--reintentos-duplicados-y-resultados-ambiguos) | API-100, API-106 y AT-21 | CONFIRMADO |
| API-122 | Operaciones de consulta | [API-122](api/b04_sistema_de_creditos.md#api-122--operaciones-de-consulta) | R04F01; CU-10/CU-22/CU-26 | CONFIRMADO |
| API-123 | Representación del saldo | [API-123](api/b04_sistema_de_creditos.md#api-123--representación-del-saldo) | API-27 y modelo de datos 4.1.8/5.4.2 | CONFIRMADO |
| API-124 | Representación de movimientos | [API-124](api/b04_sistema_de_creditos.md#api-124--representación-de-movimientos) | API-05/API-11/API-25/API-27; modelo 4.1.9/5.3.7 | CONFIRMADO |
| API-125 | Historial paginado | [API-125](api/b04_sistema_de_creditos.md#api-125--historial-paginado) | API-41/API-42 y modelo de datos 5.3.8 | CONFIRMADO |
| API-126 | Autorización y errores | [API-126](api/b04_sistema_de_creditos.md#api-126--autorización-y-errores) | R02, R04F01 y actores y permisos | CONFIRMADO |
| API-127 | Operaciones de ajuste administrativo | [API-127](api/b04_sistema_de_creditos.md#api-127--operaciones-de-ajuste-administrativo) | R04F03/R04F04 y CU-26 | CONFIRMADO |
| API-128 | Datos de entrada de ajustes | [API-128](api/b04_sistema_de_creditos.md#api-128--datos-de-entrada-de-ajustes) | R04F03/R04F04 y modelo de datos 5.3.7 | CONFIRMADO |
| API-129 | Confirmación y respuesta de ajustes | [API-129](api/b04_sistema_de_creditos.md#api-129--confirmación-y-respuesta-de-ajustes) | CU-26, IF-29 y modelo 5.3.7; POST definitivo como confirmación | CONFIRMADO |
| API-130 | Validación, permisos e integridad de ajustes | [API-130](api/b04_sistema_de_creditos.md#api-130--validación-permisos-e-integridad-de-ajustes) | R02/R04, CU-26 y AT-21 | CONFIRMADO |
| API-131 | Identificación del beneficiario | [API-131](api/b04_sistema_de_creditos.md#api-131--identificación-del-beneficiario) | R04F05, CU-22 e IF-25 | CONFIRMADO |
| API-132 | Creación de transferencias | [API-132](api/b04_sistema_de_creditos.md#api-132--creación-de-transferencias) | R04F05 y API-135; cuerpo estricto con transferOperationId | CONFIRMADO |
| API-133 | Resultado y privacidad de transferencias | [API-133](api/b04_sistema_de_creditos.md#api-133--resultado-y-privacidad-de-transferencias) | CU-22 y modelo de datos 4.3.2; creación 201, repetición 200 y saldo histórico | CONFIRMADO |
| API-134 | Permisos e integridad de transferencias | [API-134](api/b04_sistema_de_creditos.md#api-134--permisos-e-integridad-de-transferencias) | R04F05, R12 y modelo de datos 5.4.4 | CONFIRMADO |
| API-135 | Idempotencia mediante UUID v4 reutilizable | [API-135](api/b04_sistema_de_creditos.md#api-135--idempotencia-mediante-uuid-v4-reutilizable) | Modelo de datos 5.3.8/5.4.4 y AT-21; UUID reutilizable, reconocimiento y conflicto | CONFIRMADO |
| API-136 | Ejecución automática | [API-136](api/b04_sistema_de_creditos.md#api-136--ejecución-automática) | R04F02, Vercel Cron Jobs y AT-11 | CONFIRMADO |
| API-137 | Asignación de créditos | [API-137](api/b04_sistema_de_creditos.md#api-137--asignación-de-créditos) | API-118/API-119, R04F02 y modelo 4.3.3 | CONFIRMADO |
| API-138 | Recuperación y concurrencia de asignaciones | [API-138](api/b04_sistema_de_creditos.md#api-138--recuperación-y-concurrencia-de-asignaciones) | R04F02/R04F08, modelo 5.4.5 y AT-21 | CONFIRMADO |
| API-139 | Acceso protegido del proceso | [API-139](api/b04_sistema_de_creditos.md#api-139--acceso-protegido-del-proceso) | AT-04, AT-11/AT-12, AT-18 y AT-20 | CONFIRMADO |
| API-140 | Consumo de créditos | [API-140](api/b04_sistema_de_creditos.md#api-140--consumo-de-créditos) | R04F06, R10 y modelo 5.4.8 | CONFIRMADO |
| API-141 | Devolución de créditos | [API-141](api/b04_sistema_de_creditos.md#api-141--devolución-de-créditos) | R04F07, R10 y modelo 5.4.9/5.4.10 | CONFIRMADO |
| API-142 | Integridad y coordinación con reservas | [API-142](api/b04_sistema_de_creditos.md#api-142--integridad-y-coordinación-con-reservas) | Modelo 5.3.8/5.4, AT-21 y API-B09 | CONFIRMADO |
| API-143 | Integridad global de créditos | [API-143](api/b04_sistema_de_creditos.md#api-143--integridad-global-de-créditos) | R04F08, modelo 5.4.3–5.4.5 y AT-21 | CONFIRMADO |
| API-144 | Auditoría y trazabilidad de créditos | [API-144](api/b04_sistema_de_creditos.md#api-144--auditoría-y-trazabilidad-de-créditos) | R12, modelo 5.4.13 y API-B12 | CONFIRMADO |
| API-145 | Listado administrativo | [API-145](api/b05_gestion_y_localizacion_de_establecimientos.md#api-145--listado-administrativo) | R05F03, CU-23 e IF-26 | CONFIRMADO |
| API-146 | Detalle administrativo | [API-146](api/b05_gestion_y_localizacion_de_establecimientos.md#api-146--detalle-administrativo) | API-10/API-13, modelo 5.3.5 e IF-26 | CONFIRMADO |
| API-147 | Creación de establecimientos | [API-147](api/b05_gestion_y_localizacion_de_establecimientos.md#api-147--creación-de-establecimientos) | R05F03, modelo 5.4.2 y AT-21 | CONFIRMADO |
| API-148 | Edición administrativa | [API-148](api/b05_gestion_y_localizacion_de_establecimientos.md#api-148--edición-administrativa) | R05F03 y modelo 5.3.5 | CONFIRMADO |
| API-149 | Catálogo común de tipos | [API-149](api/b05_gestion_y_localizacion_de_establecimientos.md#api-149--catálogo-común-de-tipos) | service_types; modelo 4.1.6 | CONFIRMADO |
| API-150 | Configuración estructural de servicios | [API-150](api/b05_gestion_y_localizacion_de_establecimientos.md#api-150--configuración-estructural-de-servicios) | R05F03, modelo 4.1.7 y API-147 | CONFIRMADO |
| API-151 | Consulta operativa | [API-151](api/b05_gestion_y_localizacion_de_establecimientos.md#api-151--consulta-operativa) | R05F04, CU-16 e IF-19 | CONFIRMADO |
| API-152 | Edición operativa | [API-152](api/b05_gestion_y_localizacion_de_establecimientos.md#api-152--edición-operativa) | R05F04 y permisos de gestor asignado | CONFIRMADO |
| API-153 | Disponibilidad de servicios | [API-153](api/b05_gestion_y_localizacion_de_establecimientos.md#api-153--disponibilidad-de-servicios) | R05F04 y pertenencia del servicio | CONFIRMADO |
| API-154 | Desactivación | [API-154](api/b05_gestion_y_localizacion_de_establecimientos.md#api-154--desactivación) | R05F05, CU-23 y AT-21 | CONFIRMADO |
| API-155 | Reactivación | [API-155](api/b05_gestion_y_localizacion_de_establecimientos.md#api-155--reactivación) | R05F05 y coordenadas válidas | CONFIRMADO |
| API-156 | Seguridad y concurrencia del estado | [API-156](api/b05_gestion_y_localizacion_de_establecimientos.md#api-156--seguridad-y-concurrencia-del-estado) | R02/R12, B02 y AT-21 | CONFIRMADO |
| API-157 | Obtención de ubicación | [API-157](api/b05_gestion_y_localizacion_de_establecimientos.md#api-157--obtención-de-ubicación) | R05F06, CU-02, IF-02 y ampliación de API-09 | CONFIRMADO |
| API-158 | Cálculo y presentación | [API-158](api/b05_gestion_y_localizacion_de_establecimientos.md#api-158--cálculo-y-presentación) | R05F06, CU-02 e IF-02/IF-03 | CONFIRMADO |
| API-159 | Privacidad y excepciones | [API-159](api/b05_gestion_y_localizacion_de_establecimientos.md#api-159--privacidad-y-excepciones) | R05F06 y privacidad de ubicación | CONFIRMADO |
| API-160 | Validación, autorización y errores | [API-160](api/b05_gestion_y_localizacion_de_establecimientos.md#api-160--validación-autorización-y-errores) | B01/B02, Zod y permisos efectivos | CONFIRMADO |
| API-161 | Integridad y trazabilidad de establecimientos | [API-161](api/b05_gestion_y_localizacion_de_establecimientos.md#api-161--integridad-y-trazabilidad-de-establecimientos) | R05F03–R05F06, R12, modelo y AT-21 | CONFIRMADO |
| API-162 | Operaciones de consulta pública | [API-162](api/b06_rutas_y_archivos_gpx.md#api-162--operaciones-de-consulta-pública) | R06F02, CU-03, IF-04/IF-05 y AT-07 | CONFIRMADO |
| API-163 | Representación RouteSummary | [API-163](api/b06_rutas_y_archivos_gpx.md#api-163--representación-routesummary) | Modelo 4.1.10/5.1.10; API-05/API-11/API-27/API-28 | CONFIRMADO |
| API-164 | Representación RouteDetail | [API-164](api/b06_rutas_y_archivos_gpx.md#api-164--representación-routedetail) | R06F01/R06F02, CU-03, IF-05 y dependencia de imágenes en API-B11 | CONFIRMADO |
| API-165 | Representación pública de puntos | [API-165](api/b06_rutas_y_archivos_gpx.md#api-165--representación-pública-de-puntos) | Modelo 4.1.11/5.1.11/5.3.9; API-05/API-27 | CONFIRMADO |
| API-166 | Condiciones del listado | [API-166](api/b06_rutas_y_archivos_gpx.md#api-166--condiciones-del-listado) | API-07/API-38–API-42 y R06F02 | CONFIRMADO |
| API-167 | Visibilidad y errores de consulta | [API-167](api/b06_rutas_y_archivos_gpx.md#api-167--visibilidad-y-errores-de-consulta) | R06F02, CU-03; API-19–API-22 y AT-08 | CONFIRMADO |
| API-168 | Datos editables de rutas | [API-168](api/b06_rutas_y_archivos_gpx.md#api-168--datos-editables-de-rutas) | R06F01, CU-19/CU-27; modelo 5.1.10 y API-27/API-28 | CONFIRMADO |
| API-169 | Datos de entrada de los puntos | [API-169](api/b06_rutas_y_archivos_gpx.md#api-169--datos-de-entrada-de-los-puntos) | Modelo 5.1.11/5.3.9; API-05/API-14/API-19/API-165 | CONFIRMADO |
| API-170 | Sustitución completa del recorrido | [API-170](api/b06_rutas_y_archivos_gpx.md#api-170--sustitución-completa-del-recorrido) | R06F03, CU-19/CU-27; API-07/API-22, modelo 5.4.6 y AT-21 | CONFIRMADO |
| API-171 | Integridad de recorridos completos e incompletos | [API-171](api/b06_rutas_y_archivos_gpx.md#api-171--integridad-de-recorridos-completos-e-incompletos) | R06F01/R06F04; modelo 5.3.9/5.4.6 | CONFIRMADO |
| API-172 | Validaciones y protección de modificaciones | [API-172](api/b06_rutas_y_archivos_gpx.md#api-172--validaciones-y-protección-de-modificaciones) | R06F03/R06F04, CU-19/CU-27 y AT-08/AT-21 | CONFIRMADO |
| API-173 | Consulta de rutas del establecimiento | [API-173](api/b06_rutas_y_archivos_gpx.md#api-173--consulta-de-rutas-del-establecimiento) | R06F03, CU-19 e IF-22; origen y responsabilidad vigente | CONFIRMADO |
| API-174 | Creación de rutas locales | [API-174](api/b06_rutas_y_archivos_gpx.md#api-174--creación-de-rutas-locales) | R06F03, CU-19, API-168 y modelo 5.4.6 | CONFIRMADO |
| API-175 | Edición local y puntos | [API-175](api/b06_rutas_y_archivos_gpx.md#api-175--edición-local-y-puntos) | API-168/API-170/API-172; R06F03 y CU-19 | CONFIRMADO |
| API-176 | Responsabilidad y autorización local | [API-176](api/b06_rutas_y_archivos_gpx.md#api-176--responsabilidad-y-autorización-local) | R02/R06F03, CU-19 y permisos de 02 | CONFIRMADO |
| API-177 | Consulta y representación administrativa | [API-177](api/b06_rutas_y_archivos_gpx.md#api-177--consulta-y-representación-administrativa) | API-163/API-164, R06F04, CU-27 e IF-30 | CONFIRMADO |
| API-178 | Creación y edición administrativa | [API-178](api/b06_rutas_y_archivos_gpx.md#api-178--creación-y-edición-administrativa) | R06F04, CU-27 y API-168/API-172 | CONFIRMADO |
| API-179 | Publicación y retirada | [API-179](api/b06_rutas_y_archivos_gpx.md#api-179--publicación-y-retirada) | R06F04, CU-27 y API-171; transiciones y conflictos de estado | CONFIRMADO |
| API-180 | Transferencia y conservación de responsabilidad | [API-180](api/b06_rutas_y_archivos_gpx.md#api-180--transferencia-y-conservación-de-responsabilidad) | Modelo 5.3.9/5.4.6 y AT-21; responsabilidad central irreversible | CONFIRMADO |
| API-181 | Incorporación y sustitución | [API-181](api/b06_rutas_y_archivos_gpx.md#api-181--incorporación-y-sustitución) | R06F05, CU-19/CU-27 y dependencia de API-B11 | CONFIRMADO |
| API-182 | Validación y almacenamiento seguro | [API-182](api/b06_rutas_y_archivos_gpx.md#api-182--validación-y-almacenamiento-seguro) | AT-10 y modelo 5.3.15/5.4.14; carga y legitimidad en API-B11 | CONFIRMADO |
| API-183 | Descarga desde ruta publicada | [API-183](api/b06_rutas_y_archivos_gpx.md#api-183--descarga-desde-ruta-publicada) | R06F05; CU-15/CU-27; IF-05/IF-30; acceso ordinario y revisión administrativa aprobada en B13 | CONFIRMADO |
| API-184 | Descarga desde salida organizada | [API-184](api/b06_rutas_y_archivos_gpx.md#api-184--descarga-desde-salida-organizada) | R06F05/R06F06, CU-15 y acceso de salidas en API-B07 | CONFIRMADO |
| API-185 | Integridad y coordinación de operaciones | [API-185](api/b06_rutas_y_archivos_gpx.md#api-185--integridad-y-coordinación-de-operaciones) | Modelo 5.4.6/5.4.14, AT-21 y API-B09/API-B11 | CONFIRMADO |
| API-186 | Errores, auditoría y verificación | [API-186](api/b06_rutas_y_archivos_gpx.md#api-186--errores-auditoría-y-verificación) | API-B01/API-B02, R12, modelo 5.4.13 y AT-17/AT-20 | CONFIRMADO |
| API-187 | Consulta de la agenda unificada | [API-187](api/b07_eventos_y_salidas_organizadas.md#api-187--consulta-de-la-agenda-unificada) | R07F02/R08F02, CU-04, IF-06 y P-04 | CONFIRMADO |
| API-188 | Representación común | [API-188](api/b07_eventos_y_salidas_organizadas.md#api-188--representación-común) | R07/R08, modelo de actividades y API-05/API-25 | CONFIRMADO |
| API-189 | Fichas y disponibilidad públicas | [API-189](api/b07_eventos_y_salidas_organizadas.md#api-189--fichas-y-disponibilidad-públicas) | R07F02/R08F02, CU-04, API-B06 y API-B09 | CONFIRMADO |
| API-190 | Datos de entrada de eventos | [API-190](api/b07_eventos_y_salidas_organizadas.md#api-190--datos-de-entrada-de-eventos) | R07F01/R07F03 y modelo 5.3.10 | CONFIRMADO |
| API-191 | Datos de entrada de salidas | [API-191](api/b07_eventos_y_salidas_organizadas.md#api-191--datos-de-entrada-de-salidas) | R08F01/R08F03 y API-B06 | CONFIRMADO |
| API-192 | Reglas y validaciones comunes | [API-192](api/b07_eventos_y_salidas_organizadas.md#api-192--reglas-y-validaciones-comunes) | AT-08, API-B01 y modelo 5.3.10 | CONFIRMADO |
| API-193 | Consultas privadas | [API-193](api/b07_eventos_y_salidas_organizadas.md#api-193--consultas-privadas) | R07F03, CU-17 e IF-20 | CONFIRMADO |
| API-194 | Creación y edición | [API-194](api/b07_eventos_y_salidas_organizadas.md#api-194--creación-y-edición) | R07F03, CU-17, API-B02 y AT-08 | CONFIRMADO |
| API-195 | Modalidades y protección | [API-195](api/b07_eventos_y_salidas_organizadas.md#api-195--modalidades-y-protección) | R07F03/R07F04 y modelo 5.4.7 | CONFIRMADO |
| API-196 | Consultas privadas | [API-196](api/b07_eventos_y_salidas_organizadas.md#api-196--consultas-privadas) | R08F03, CU-18 e IF-21 | CONFIRMADO |
| API-197 | Creación, edición y selección de rutas | [API-197](api/b07_eventos_y_salidas_organizadas.md#api-197--creación-edición-y-selección-de-rutas) | R06/R08, CU-18 y API-B06 | CONFIRMADO |
| API-198 | Protección y reasignación administrativa | [API-198](api/b07_eventos_y_salidas_organizadas.md#api-198--protección-y-reasignación-administrativa) | R07F04/R08F04, permisos y modelo de reservas | CONFIRMADO |
| API-199 | Operaciones de publicación y retirada | [API-199](api/b07_eventos_y_salidas_organizadas.md#api-199--operaciones-de-publicación-y-retirada) | R07F05/R08F05, CU-17/CU-18 y API-B02 | CONFIRMADO |
| API-200 | Transiciones de publicación | [API-200](api/b07_eventos_y_salidas_organizadas.md#api-200--transiciones-de-publicación) | R07F05/R08F05 y modelo 5.3.10 | CONFIRMADO |
| API-201 | Retirada | [API-201](api/b07_eventos_y_salidas_organizadas.md#api-201--retirada) | R07F05/R08F05 y conservación histórica | CONFIRMADO |
| API-202 | Cancelación | [API-202](api/b07_eventos_y_salidas_organizadas.md#api-202--cancelación) | R07F05/R08F05, modelo 5.4.10 y AT-21 | CONFIRMADO |
| API-203 | Cancelación completa y reservas | [API-203](api/b07_eventos_y_salidas_organizadas.md#api-203--cancelación-completa-y-reservas) | R04/R10, API-140–API-142 y AT-21 | CONFIRMADO |
| API-204 | Seguridad, errores, auditoría y revisión | [API-204](api/b07_eventos_y_salidas_organizadas.md#api-204--seguridad-errores-auditoría-y-revisión) | R12, API-B01/API-B02, modelo 5.4.13 y AT-17/AT-21 | CONFIRMADO |
| API-205 | Consulta de disponibilidad | [API-205](api/b08_aparcamiento.md#api-205--consulta-de-disponibilidad) | R09F02, CU-13, IF-18 y API-B02 | CONFIRMADO |
| API-206 | Selección y orden de bloques | [API-206](api/b08_aparcamiento.md#api-206--selección-y-orden-de-bloques) | R09F01/R09F02 y calendario Europe/Madrid | CONFIRMADO |
| API-207 | Representación ParkingAvailabilityBlock | [API-207](api/b08_aparcamiento.md#api-207--representación-parkingavailabilityblock) | R09F02, R10, API-05/API-25/API-27 y modelo de reservas | CONFIRMADO |
| API-208 | Datos de creación y edición | [API-208](api/b08_aparcamiento.md#api-208--datos-de-creación-y-edición) | R09F01, CU-20 y modelo parking_blocks | CONFIRMADO |
| API-209 | Solapamientos | [API-209](api/b08_aparcamiento.md#api-209--solapamientos) | R09F01T03, modelo 5.3.11 y AT-21 | CONFIRMADO |
| API-210 | Validaciones y límites | [API-210](api/b08_aparcamiento.md#api-210--validaciones-y-límites) | AT-08, API-B01 y R09F01 | CONFIRMADO |
| API-211 | Consultas privadas de gestión | [API-211](api/b08_aparcamiento.md#api-211--consultas-privadas-de-gestión) | R09F03, CU-20 e IF-23 | CONFIRMADO |
| API-212 | Creación de bloques | [API-212](api/b08_aparcamiento.md#api-212--creación-de-bloques) | R09F03, CU-20 y API-B02 | CONFIRMADO |
| API-213 | Autorización y ámbito | [API-213](api/b08_aparcamiento.md#api-213--autorización-y-ámbito) | R02/R09F03, permisos y API-B02 | CONFIRMADO |
| API-214 | Edición parcial | [API-214](api/b08_aparcamiento.md#api-214--edición-parcial) | R09F04, CU-20 y AT-08 | CONFIRMADO |
| API-215 | Protección de reservas confirmadas | [API-215](api/b08_aparcamiento.md#api-215--protección-de-reservas-confirmadas) | R09F04/R10F05 y modelo 5.4.7 | CONFIRMADO |
| API-216 | Reasignación administrativa | [API-216](api/b08_aparcamiento.md#api-216--reasignación-administrativa) | R09F03/R09F04, permisos y referencias históricas | CONFIRMADO |
| API-217 | Operación de cancelación | [API-217](api/b08_aparcamiento.md#api-217--operación-de-cancelación) | R09F05, CU-20 y modelo 5.4.10 | CONFIRMADO |
| API-218 | Cancelación irreversible | [API-218](api/b08_aparcamiento.md#api-218--cancelación-irreversible) | R09F05, conservación histórica y modelo 5.3.11 | CONFIRMADO |
| API-219 | Reservas y reintegros | [API-219](api/b08_aparcamiento.md#api-219--reservas-y-reintegros) | R04/R10, API-140–API-142 y AT-21 | CONFIRMADO |
| API-220 | Coordinación transaccional | [API-220](api/b08_aparcamiento.md#api-220--coordinación-transaccional) | Modelo 5.3.11/5.4.7/5.4.10/5.4.11 y AT-21 | CONFIRMADO |
| API-221 | Seguridad, errores y auditoría | [API-221](api/b08_aparcamiento.md#api-221--seguridad-errores-y-auditoría) | API-B01/API-B02, R12 y modelo 5.4.13 | CONFIRMADO |
| API-222 | Revisión integral | [API-222](api/b08_aparcamiento.md#api-222--revisión-integral) | R09, CU-13/CU-20, IF-18/IF-23, AT-17 y API-B09/API-B12 | CONFIRMADO |
| API-223 | Endpoints de confirmación | [API-223](api/b09_reservas.md#api-223--endpoints-de-confirmación) | R10F01/R10F02, CU-11–CU-13 y titularidad de sesión | CONFIRMADO |
| API-224 | Solicitud y respuesta | [API-224](api/b09_reservas.md#api-224--solicitud-y-respuesta) | R10F02, AT-21 y convenciones B01/B02 | CONFIRMADO |
| API-225 | ReservationDetail | [API-225](api/b09_reservas.md#api-225--reservationdetail) | Modelo reservations, referencia histórica y R10F01 | CONFIRMADO |
| API-226 | Requisitos de acceso | [API-226](api/b09_reservas.md#api-226--requisitos-de-acceso) | R02/R03/R10, CU-11–CU-13 y API-110/API-114 | CONFIRMADO |
| API-227 | Disponibilidad y plazos | [API-227](api/b09_reservas.md#api-227--disponibilidad-y-plazos) | R07/R08/R09/R10, B07/B08 y modelo 5.4.8 | CONFIRMADO |
| API-228 | Capacidad, duplicidad y créditos | [API-228](api/b09_reservas.md#api-228--capacidad-duplicidad-y-créditos) | R10F02, API-140–API-142 y modelo 5.4.7/5.4.8 | CONFIRMADO |
| API-229 | Listado y detalle | [API-229](api/b09_reservas.md#api-229--listado-y-detalle) | R10F03, CU-14 e IF-17 | CONFIRMADO |
| API-230 | Orden y paginación | [API-230](api/b09_reservas.md#api-230--orden-y-paginación) | API-41/API-42 y orden de reservas | CONFIRMADO |
| API-231 | Titularidad y cancelación disponible | [API-231](api/b09_reservas.md#api-231--titularidad-y-cancelación-disponible) | R10F03/R10F04, CU-14 y modelo 5.4.9 | CONFIRMADO |
| API-232 | Listado común por establecimiento | [API-232](api/b09_reservas.md#api-232--listado-común-por-establecimiento) | R10F03, CU-21 e IF-24 | CONFIRMADO |
| API-233 | Detalle administrativo y participante | [API-233](api/b09_reservas.md#api-233--detalle-administrativo-y-participante) | R10F03, CU-21, mínimo acceso y B02 | CONFIRMADO |
| API-234 | Autorización y establecimiento histórico | [API-234](api/b09_reservas.md#api-234--autorización-y-establecimiento-histórico) | Permisos, modelo histórico y B07/B08 | CONFIRMADO |
| API-235 | Cancelación voluntaria | [API-235](api/b09_reservas.md#api-235--cancelación-voluntaria) | R10F04, CU-14 y modelo 5.4.9 | CONFIRMADO |
| API-236 | Cancelación administrativa individual | [API-236](api/b09_reservas.md#api-236--cancelación-administrativa-individual) | R10F04, CU-21, permisos y fin del servicio | CONFIRMADO |
| API-237 | Efectos de cancelación individual | [API-237](api/b09_reservas.md#api-237--efectos-de-cancelación-individual) | R04F07, API-141/API-142 y AT-21 | CONFIRMADO |
| API-238 | Cancelaciones automáticas y conservación | [API-238](api/b09_reservas.md#api-238--cancelaciones-automáticas-y-conservación) | R10F05, API-73/API-114 y cancelaciones B07/B08 | CONFIRMADO |
| API-239 | Integridad y concurrencia | [API-239](api/b09_reservas.md#api-239--integridad-y-concurrencia) | Modelo 5.3.8/5.3.12/5.4.7–5.4.11 y AT-21 | CONFIRMADO |
| API-240 | Seguridad, errores, auditoría y revisión | [API-240](api/b09_reservas.md#api-240--seguridad-errores-auditoría-y-revisión) | R02/R10/R12, B01/B02 y AT-17/AT-21 | CONFIRMADO |
| API-241 | Consulta del catálogo | [API-241](api/b10_merchandising.md#api-241--consulta-del-catálogo) | R11F04, CU-05 e IF-09 | CONFIRMADO |
| API-242 | Búsqueda y categoría | [API-242](api/b10_merchandising.md#api-242--búsqueda-y-categoría) | R11F04T02 y API-38/API-40 | CONFIRMADO |
| API-243 | Ordenación y resumen público | [API-243](api/b10_merchandising.md#api-243--ordenación-y-resumen-público) | R11F04, API-05/API-26 y asociaciones de imagen | CONFIRMADO |
| API-244 | Consulta individual | [API-244](api/b10_merchandising.md#api-244--consulta-individual) | R11F04/R11F05, CU-05 y API-19 | CONFIRMADO |
| API-245 | Detalle y galería | [API-245](api/b10_merchandising.md#api-245--detalle-y-galería) | R11F04, modelo 5.3.17 e IF-10 | CONFIRMADO |
| API-246 | Precio y disponibilidad presencial | [API-246](api/b10_merchandising.md#api-246--precio-y-disponibilidad-presencial) | R11F04T04, IF-10 y API-26 | CONFIRMADO |
| API-247 | Campos editables | [API-247](api/b10_merchandising.md#api-247--campos-editables) | R11F01, modelo merchandise_products y B11 | CONFIRMADO |
| API-248 | Categorías y precios | [API-248](api/b10_merchandising.md#api-248--categorías-y-precios) | R11F01 y modelo NUMERIC(12,2) | CONFIRMADO |
| API-249 | Validación por estado | [API-249](api/b10_merchandising.md#api-249--validación-por-estado) | R11F01/R11F02 y modelo 5.3.14/5.4.12 | CONFIRMADO |
| API-250 | Listado administrativo | [API-250](api/b10_merchandising.md#api-250--listado-administrativo) | R11F02, CU-28, IF-31 y API-B02 | CONFIRMADO |
| API-251 | Detalle administrativo | [API-251](api/b10_merchandising.md#api-251--detalle-administrativo) | R11F02, representación común y privacidad de archivos | CONFIRMADO |
| API-252 | Creación y edición | [API-252](api/b10_merchandising.md#api-252--creación-y-edición) | R11F02, CU-28, API-B02 y AT-08 | CONFIRMADO |
| API-253 | Operaciones de estado | [API-253](api/b10_merchandising.md#api-253--operaciones-de-estado) | R11F03, CU-28 y transiciones del modelo | CONFIRMADO |
| API-254 | Validación de publicación | [API-254](api/b10_merchandising.md#api-254--validación-de-publicación) | R11F01/R11F03, imagen válida y modelo 5.4.12 | CONFIRMADO |
| API-255 | Retirada y republicación | [API-255](api/b10_merchandising.md#api-255--retirada-y-republicación) | R11F03 y conservación de productos y archivos | CONFIRMADO |
| API-256 | Coordinación con imágenes | [API-256](api/b10_merchandising.md#api-256--coordinación-con-imágenes) | Modelo 5.3.15/5.3.17/5.4.12, AT-10 y API-B11 | CONFIRMADO |
| API-257 | Seguridad y errores | [API-257](api/b10_merchandising.md#api-257--seguridad-y-errores) | R11F05, API-B01/API-B02 y caché | CONFIRMADO |
| API-258 | Integridad, trazabilidad y revisión | [API-258](api/b10_merchandising.md#api-258--integridad-trazabilidad-y-revisión) | R11/R12, CU-05/CU-28, AT-17/AT-21 y API-B11/API-B12 | CONFIRMADO |
| API-259 | Representación y persistencia de archivos | [API-259](api/b11_archivos_e_imagenes.md#api-259--representación-y-persistencia-de-archivos) | Modelo files, AT-10 y AT-18 | CONFIRMADO |
| API-260 | Formatos y límites | [API-260](api/b11_archivos_e_imagenes.md#api-260--formatos-y-límites) | R06F05/R11F01, 4 MiB y AT-11 | CONFIRMADO |
| API-261 | Validación efectiva | [API-261](api/b11_archivos_e_imagenes.md#api-261--validación-efectiva) | Modelo 5.3.15, AT-08/AT-10 y validación real | CONFIRMADO |
| API-262 | Endpoint de carga | [API-262](api/b11_archivos_e_imagenes.md#api-262--endpoint-de-carga) | Permisos R05–R08/R11 y flujo sobre recurso existente | CONFIRMADO |
| API-263 | Autorización y comprobante | [API-263](api/b11_archivos_e_imagenes.md#api-263--autorización-y-comprobante) | API-B02, legitimidad y comprobante firmado | CONFIRMADO |
| API-264 | Resultado de carga | [API-264](api/b11_archivos_e_imagenes.md#api-264--resultado-de-carga) | Metadatos files y representación BIGINT | CONFIRMADO |
| API-265 | Gestión común de galerías | [API-265](api/b11_archivos_e_imagenes.md#api-265--gestión-común-de-galerías) | Permisos y galerías B05/B06/B07/B10 | CONFIRMADO |
| API-266 | Cuerpo y resultado de galería | [API-266](api/b11_archivos_e_imagenes.md#api-266--cuerpo-y-resultado-de-galería) | Modelo 5.3.17/5.4.12 y esquema de asociaciones | CONFIRMADO |
| API-267 | Autorización y reutilización | [API-267](api/b11_archivos_e_imagenes.md#api-267--autorización-y-reutilización) | Responsabilidad efectiva y reutilización autorizada | CONFIRMADO |
| API-268 | Entrega de imágenes | [API-268](api/b11_archivos_e_imagenes.md#api-268--entrega-de-imágenes) | Visibilidad de recursos y asociación contextual | CONFIRMADO |
| API-269 | Privacidad y caché | [API-269](api/b11_archivos_e_imagenes.md#api-269--privacidad-y-caché) | AT-10, autorización por solicitud y no-store | CONFIRMADO |
| API-270 | Entrega GPX | [API-270](api/b11_archivos_e_imagenes.md#api-270--entrega-gpx) | API-181–API-184; CU-15/CU-27; IF-05/IF-08/IF-30; revisión administrativa de API-183 integrada en B13 | CONFIRMADO |
| API-271 | Inmutabilidad y sustitución | [API-271](api/b11_archivos_e_imagenes.md#api-271--inmutabilidad-y-sustitución) | Modelo 5.4.14 y protección GPX de rutas | CONFIRMADO |
| API-272 | Desvinculación | [API-272](api/b11_archivos_e_imagenes.md#api-272--desvinculación) | Modelo 5.4.12/5.4.14, B06 y B10 | CONFIRMADO |
| API-273 | Limpieza con margen mínimo de 24 horas | [API-273](api/b11_archivos_e_imagenes.md#api-273--limpieza-con-margen-mínimo-de-24-horas) | Margen de 24 horas, modelo files y recuperación técnica | CONFIRMADO |
| API-274 | Seguridad y errores | [API-274](api/b11_archivos_e_imagenes.md#api-274--seguridad-y-errores) | API-B01/API-B02 y errores de carga, asociación y entrega | CONFIRMADO |
| API-275 | Comprobantes, concurrencia y recuperación | [API-275](api/b11_archivos_e_imagenes.md#api-275--comprobantes-concurrencia-y-recuperación) | Vigencia de 60 minutos, X-Association-Proof, AT-18/AT-21 | CONFIRMADO |
| API-276 | Auditoría y cierre | [API-276](api/b11_archivos_e_imagenes.md#api-276--auditoría-y-cierre) | R05–R08/R11/R12, AT-17/AT-20 y API-B12 | CONFIRMADO |
| API-277 | Consulta del historial | [API-277](api/b12_trazabilidad_y_resumenes.md#api-277--consulta-del-historial) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |
| API-278 | Consulta individual | [API-278](api/b12_trazabilidad_y_resumenes.md#api-278--consulta-individual) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |
| API-279 | Representación mínima | [API-279](api/b12_trazabilidad_y_resumenes.md#api-279--representación-mínima) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |
| API-280 | OperationRecordSummary | [API-280](api/b12_trazabilidad_y_resumenes.md#api-280--operationrecordsummary) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |
| API-281 | OperationRecordDetail | [API-281](api/b12_trazabilidad_y_resumenes.md#api-281--operationrecorddetail) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |
| API-282 | Minimización y protección | [API-282](api/b12_trazabilidad_y_resumenes.md#api-282--minimización-y-protección) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |
| API-283 | Dashboard del establecimiento | [API-283](api/b12_trazabilidad_y_resumenes.md#api-283--dashboard-del-establecimiento) | R04F01/R07F03/R08F03/R09F03/R10F03; CU-17/CU-18/CU-20/CU-21/CU-22; IF-33 | CONFIRMADO |
| API-284 | Contenido de IF-33 | [API-284](api/b12_trazabilidad_y_resumenes.md#api-284--contenido-de-if-33) | R04F01/R07F03/R08F03/R09F03/R10F03; CU-17/CU-18/CU-20/CU-21/CU-22; IF-33 | CONFIRMADO |
| API-285 | Dashboard de administración general | [API-285](api/b12_trazabilidad_y_resumenes.md#api-285--dashboard-de-administración-general) | R01F05/R03F02/R05F03/R06F04/R12F03; CU-23/CU-24/CU-25/CU-27/CU-29; IF-34 | CONFIRMADO |
| API-286 | Contenido de IF-34 | [API-286](api/b12_trazabilidad_y_resumenes.md#api-286--contenido-de-if-34) | R01F05/R03F02/R05F03/R06F04/R12F03; CU-23/CU-24/CU-25/CU-27/CU-29; IF-34 | CONFIRMADO |
| API-287 | Cobertura de auditoría | [API-287](api/b12_trazabilidad_y_resumenes.md#api-287--cobertura-de-auditoría) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |
| API-288 | Protección e inmutabilidad | [API-288](api/b12_trazabilidad_y_resumenes.md#api-288--protección-e-inmutabilidad) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |
| API-289 | Consistencia de dashboards | [API-289](api/b12_trazabilidad_y_resumenes.md#api-289--consistencia-de-dashboards) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |
| API-290 | Verificación prevista y cierre | [API-290](api/b12_trazabilidad_y_resumenes.md#api-290--verificación-prevista-y-cierre) | R12, CU-29 e IF-32–IF-34 | CONFIRMADO |

La selección y el alcance parcial del primer incremento se recogen en el apartado [API-B01.6](api/b01_convenciones_generales_y_consulta_publica.md#api-b016--contratos-de-establecimientos), con su trazabilidad a R05F02, CU-01 e IF-02/IF-03.

Cada decisión deberá identificar su alcance, justificación y relación con los condicionantes existentes cuando corresponda.

Las propuestas pendientes no se presentarán como acuerdos confirmados.

Los cambios posteriores deberán conservar la coherencia con los documentos de requisitos, permisos, modelo de datos, arquitectura y navegación.

**Pendientes posteriores delimitados:** los recogidos en la [revisión integral de cierre de API-B01](api/b01_convenciones_generales_y_consulta_publica.md#revisión-integral-y-cierre-documental-de-api-b01), en API-86, en los seguimientos de [API-B03](#45-seguimiento-interno-de-api-b03), [API-B04](#46-seguimiento-interno-de-api-b04), [API-B05](#47-seguimiento-interno-de-api-b05), [API-B06](#48-seguimiento-interno-de-api-b06), [API-B07](#49-seguimiento-interno-de-api-b07), [API-B08](#410-seguimiento-interno-de-api-b08), [API-B09](#411-seguimiento-interno-de-api-b09), [API-B10](#412-seguimiento-interno-de-api-b10), [API-B11](#413-seguimiento-interno-de-api-b11) y [API-B12](#414-seguimiento-interno-de-api-b12) y en los pendientes legítimos de API-B13, además de implementación y ejecución de pruebas. API-B03 y sus siete apartados quedan definidos documentalmente; las representaciones y el protocolo administrativo están concretados, mientras la coordinación transaccional requiere implementación y validación del protocolo global de bloqueos y de los reintentos. La protección de administradores está confirmada en API-87; su mecanismo concurrente y la preparación inicial segura siguen pendientes de concreción y verificación. La recuperación de contraseñas olvidadas continúa pendiente de decisión funcional. La revisión de API-B13 delimita el cierre del diseño confirmado, separado de la implementación y las pruebas.

**Revisiones posteriores confirmadas en API-B13 — 03/11/2026:** API-102 incorpora el contexto administrativo de membresía y API-183/API-270 la revisión directa de GPX por administrador general. Se integran en sus definiciones existentes, conservando API-01–API-290 y los cierres históricos; [B13](api/b13_revision_y_cierre.md) recoge alcance, resoluciones y verificaciones.

### Cuestión revisada y cerrada: respuesta de API-154

**Revisión aprobada en API-B13, 03/11/2026:** se mantiene por decisión expresa el contrato vigente de [API-154](api/b05_gestion_y_localizacion_de_establecimientos.md#api-154--desactivación): `200 OK` con exactamente `{"active": false}`, y su [ejemplo B05-13](api/b05_gestion_y_localizacion_de_establecimientos.md#ejemplo-b05-13--desactivación-correcta). Es una representación válida y compatible con la respuesta mínima de API-155. La alternativa de devolver la representación administrativa completa no demuestra una incompatibilidad funcional. La cuestión queda cerrada sin cambiar respuestas ni crear una decisión numerada.

---

## 7. Seguimiento y evolución

El documento evolucionará junto con la implementación incremental.

Al cerrar cada conjunto de contratos se comprobará su coherencia con las decisiones anteriores y se identificarán las pruebas y tareas relacionadas.

Las modificaciones derivadas de incidencias, verificaciones o cambios expresamente aprobados se incorporarán sin alterar silenciosamente el alcance original.

La planificación del esfuerzo y las desviaciones se mantienen en [08 · Planificación y evaluación del esfuerzo](08_planificacion_y_seguimiento.md), evitando duplicar su contenido.

La documentación de contratos servirá como referencia para la implementación y como fuente para sintetizar y justificar el diseño de la API en la memoria académica.

**Seguimiento posterior:** API-B01–API-B12 conservan su definición y API-B13 recoge el cierre transversal. Las concreciones de configuración, implementación y pruebas permanecen diferenciadas del diseño. Las dependencias de B06 con salidas, reservas, archivos y trazabilidad están delimitadas; su materialización y pruebas siguen pendientes. La ampliación de API-09 por API-157 está documentada con fecha posterior a la revisión original de B01. La ejecución efectiva de cron, las garantías transaccionales y las verificaciones de implementación permanecen pendientes. Las garantías de coordinación de membresías se recogen en API-115–API-121; el protocolo global de bloqueos y los límites de reintentos requieren validación posterior. El dominio concreto de API-37, la preparación inicial segura del primer administrador, las concreciones de configuración e implementación, las dependencias con créditos, reservas y trazabilidad y la preparación y ejecución de pruebas permanecen pendientes y diferenciados de los acuerdos documentados.
