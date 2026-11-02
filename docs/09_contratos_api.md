# 09 · Contratos de API

## Estado del documento

**Estado:** PLAN DOCUMENTAL DE 13 BLOQUES — API-B01–API-B05 DEFINIDOS DOCUMENTALMENTE — API-B06–API-B13 PENDIENTES — API-01–API-161 CONFIRMADAS — IMPLEMENTACIÓN Y PRUEBAS PENDIENTES.

**Inicio documental:** 01/11/2026.

Este documento recogerá las convenciones generales y los contratos HTTP de la API de CafeRacer, de acuerdo con los requisitos funcionales, los permisos, el modelo de datos, la arquitectura y las interfaces previamente definidos.

Su elaboración será progresiva y estará vinculada a los incrementos funcionales de implementación. Las decisiones se incorporarán conforme sean analizadas y confirmadas, sin anticipar contratos de módulos que todavía no sea necesario desarrollar.

La existencia de un contrato documentado no acreditará su implementación ni la ejecución satisfactoria de sus pruebas.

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
- [08 · Planificación y seguimiento](08_planificacion_y_seguimiento.md): calendario, prioridades y seguimiento del desarrollo.

Las decisiones consolidadas en estas fuentes prevalecerán sobre las nuevas propuestas. Cualquier modificación de una decisión anterior requerirá su análisis y aprobación expresa.

### 1.3. Alcance y límites

El documento cubrirá las convenciones transversales de la API y los contratos de las operaciones correspondientes a los incrementos funcionales que se vayan implementando.

No se pretende completar exhaustivamente el inventario de endpoints antes de comenzar la programación.

Los contratos restantes se definirán antes de implementar los módulos correspondientes, utilizando las mismas convenciones generales.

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

La organización confirmada distribuye los contratos en 13 bloques temáticos. El mapa permite consultar el progreso general; los seguimientos internos conservan los siete apartados de API-B01, los ocho de API-B02, los siete de API-B03 y los seis de API-B04 y de API-B05.

### 4.1. Identificadores y estados documentales

`API-B01`–`API-B13` identifican bloques de contratos; `API-B01.1`–`API-B01.7`, `API-B02.1`–`API-B02.8`, `API-B03.1`–`API-B03.7`, `API-B04.1`–`API-B04.6` y `API-B05.1`–`API-B05.6` identifican los apartados de los cinco primeros. Son independientes de las decisiones `API-01`–`API-161` y de los bloques de dedicación temporal `B01`–`B08` de [planificación y seguimiento](08_planificacion_y_seguimiento.md#5-estimación-de-dedicación-por-bloques-de-trabajo).

Este mapa es planificación documental de contratos: no añade estimaciones temporales ni modifica los bloques históricos o las horas de `08`.

Los estados de bloques y apartados son:

- **PENDIENTE:** no se ha iniciado su definición.
- **EN DEFINICIÓN:** existen acuerdos, pero quedan decisiones o elementos necesarios por concretar.
- **DEFINIDO DOCUMENTALMENTE:** se han cerrado los acuerdos que corresponden al alcance de ese bloque o apartado.

Estos estados son distintos del estado CONFIRMADO de una decisión y del estado de implementación o de pruebas. Definir documentalmente un apartado no acredita código implementado ni pruebas ejecutadas.

### 4.2. Mapa general de bloques

Las referencias principales remiten al [resumen de requisitos del RFTP](03_requisitos_rftp.md#2-resumen-de-requisitos), al [inventario de casos de uso](04_casos_de_uso.md#4-inventario-general-de-casos-de-uso), al [registro de arquitectura](06_arquitectura.md#11-registro-de-decisiones-técnicas) y, cuando corresponda, al [inventario de interfaces](07_navegacion_e_interfaces.md#3-inventario-de-interfaces-y-trazabilidad). Los bloques comparten referencias transversales sin crear nuevos requisitos, permisos o funcionalidades.

El mapa refleja el progreso actual. Las revisiones fechadas de cierre de API-B01, API-B02, API-B03, API-B04 y API-B05 conservan el contexto de su revisión; el avance posterior de otros bloques se consulta aquí.

| ID | Bloque | Alcance resumido | Referencias principales | Estado documental | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B01 | Convenciones generales y consulta pública de establecimientos | Convenciones transversales y primer incremento de listado y ficha pública | R05F02; CU-01; IF-02/IF-03; AT-06–AT-08 y AT-17 | DEFINIDO DOCUMENTALMENTE | [API-B01](#5-api-b01--convenciones-generales-y-consulta-pública-de-establecimientos) |
| API-B02 | Usuarios, autenticación y seguridad | Cuentas, perfiles, sesiones, permisos y protección CSRF | R01 y R02; CU-06–CU-08 y CU-24; AT-08, AT-09 y AT-19 | DEFINIDO DOCUMENTALMENTE | [API-B02](#api-b02--usuarios-autenticación-y-seguridad); ocho apartados definidos y revisión en API-86 |
| API-B03 | Membresías | Solicitudes, confirmación y vigencia de membresías | R03; CU-09 y CU-25; AT-09 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B03](#api-b03--membresías); siete apartados definidos y [revisión integral](#resultado-de-la-revisión-integral-de-api-b03) |
| API-B04 | Sistema de créditos | Consultas, ajustes, transferencias, asignaciones y coordinación con reservas | R04; CU-10, CU-22 y CU-26; AT-04 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B04](#api-b04--sistema-de-créditos); seis apartados definidos y [revisión integral](#resultado-de-la-revisión-integral-de-api-b04) |
| API-B05 | Gestión y localización de establecimientos | Información operativa, administración de locales y proximidad | R05F03–R05F06; CU-02, CU-16 y CU-23; AT-07, AT-08 y AT-21 | DEFINIDO DOCUMENTALMENTE | [API-B05](#api-b05--gestión-y-localización-de-establecimientos); seis apartados definidos y [revisión integral](#resultado-de-la-revisión-integral-de-api-b05) |
| API-B06 | Rutas y archivos GPX | Consulta, gestión, publicación y descarga protegida de rutas | R06; CU-03, CU-15, CU-19 y CU-27; AT-10 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B07 | Eventos y salidas organizadas | Consulta y gestión de actividades, publicación y cancelación | R07 y R08; CU-04, CU-17 y CU-18; AT-07 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B08 | Aparcamiento | Consulta de disponibilidad y gestión de bloques | R09; CU-13 y CU-20; AT-09 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B09 | Reservas | Creación, consulta y cancelación de reservas y gestión de participantes | R10; CU-11–CU-14 y CU-21; AT-09 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B10 | Merchandising | Catálogo informativo y gestión centralizada | R11; CU-05 y CU-28; AT-07 y AT-10 | PENDIENTE | Sin sección de desarrollo |
| API-B11 | Archivos e imágenes | Contratos transversales de archivos y recursos gráficos existentes | R05–R08 y R11; CU-15, CU-19 y CU-28; AT-10 | PENDIENTE | Sin sección de desarrollo |
| API-B12 | Trazabilidad y consultas de resumen | Registro común y resúmenes existentes de IF-33/IF-34 con sus permisos | R12 y funciones de IF-33/IF-34; CU-29; AT-06 y AT-20 | PENDIENTE | Sin sección de desarrollo |
| API-B13 | Revisión y cierre documental | Revisión conjunta de contratos, trazabilidad y coherencia | Transversal a R01–R12 y CU-01–CU-29; AT-07, AT-08 y AT-17 | PENDIENTE | Sin sección de desarrollo |

API-B04 y API-B05, con sus seis apartados respectivos, están definidos documentalmente; sus seguimientos se recogen en 4.6 y 4.7. API-B06–API-B13 siguen pendientes y todavía no disponen de secciones de contratos. Su apertura posterior conservará el alcance y las decisiones existentes, sin anticipar endpoints.

API-B02 reúne API-49–API-87 en sus ocho apartados definidos documentalmente. Su [seguimiento interno](#44-seguimiento-interno-de-api-b02) y API-86 conservan las concreciones técnicas, dependencias y evidencias pendientes, conforme a la arquitectura.

### 4.3. Seguimiento interno de API-B01

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B01.1 | Identidad y nomenclatura | DEFINIDO DOCUMENTALMENTE | API-01–API-04 | Ninguna dentro del alcance de identidad y nomenclatura | [API-B01.1](#api-b011--identidad-y-nomenclatura) |
| API-B01.2 | Tipos y formatos JSON | DEFINIDO DOCUMENTALMENTE | API-05, API-07, API-11, API-14 y API-24–API-28 | Convenciones generales cerradas; detalles particulares de cada módulo en su bloque | [API-B01.2](#api-b012--tipos-y-formatos-json) |
| API-B01.3 | Semántica HTTP | DEFINIDO DOCUMENTALMENTE | API-29–API-31; referencias a API-06, API-18 y API-20 | Convenciones generales cerradas; usos específicos por contrato y cabeceras por mecanismo | [API-B01.3](#api-b013--semántica-http) |
| API-B01.4 | Validación y errores | DEFINIDO DOCUMENTALMENTE | API-19–API-23 y API-32–API-37; relación con API-16–API-18 | Dominio estable pendiente; errores particulares, tipos específicos e implementación en sus bloques | [API-B01.4](#api-b014--validación-y-errores) |
| API-B01.5 | Consultas de colecciones | DEFINIDO DOCUMENTALMENTE | API-38–API-43; ampliación de API-07 | Convenciones generales y listado inicial definidos; detalles de colecciones futuras en sus bloques | [API-B01.5](#api-b015--consultas-de-colecciones) |
| API-B01.6 | Contratos de establecimientos | DEFINIDO DOCUMENTALMENTE | API-06, API-08–API-10, API-12, API-13, API-15–API-18 y API-44/API-45; referencias a API-43 y a la ampliación posterior API-157 | Sin pendientes internos del alcance documentado; implementación y pruebas pendientes | [API-B01.6](#api-b016--contratos-de-establecimientos) |
| API-B01.7 | Trazabilidad y verificación | DEFINIDO DOCUMENTALMENTE | API-46–API-48; referencias a API-01–API-48 y AT-17 | Revisión documental realizada; preparación efectiva, código, ejecución y evidencias pendientes | [API-B01.7](#api-b017--trazabilidad-y-verificación) |

API-B01 queda **DEFINIDO DOCUMENTALMENTE** tras resolver o delimitar justificadamente sus apartados y completar la [revisión integral de coherencia](#revisión-integral-y-cierre-documental-de-api-b01). El cierre corresponde al alcance documental confirmado, no a toda la función R05F02 ni a funcionalidades implementadas. Las evidencias futuras de implementación y de pruebas se registrarán por separado.

### 4.4. Seguimiento interno de API-B02

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B02.1 | Identidad y representaciones | DEFINIDO DOCUMENTALMENTE | API-49–API-52; concreciones de AdminUser en API-68 y SessionUser en API-82 | Concreciones justificadas de validación y parámetros de Argon2id; implementación y pruebas | [API-B02.1](#api-b021--identidad-y-representaciones) |
| API-B02.2 | Sesiones y CSRF | DEFINIDO DOCUMENTALMENTE | API-53–API-57; concreciones de ciclo de vida en API-75–API-79 | Configuración, integración efectiva y verificación de sesiones y CSRF | [API-B02.2](#api-b022--sesiones-y-csrf) |
| API-B02.3 | Registro y autenticación | DEFINIDO DOCUMENTALMENTE | API-58–API-61; mitigaciones y recuperación en API-79–API-81 | Umbrales y mecanismo compartido de limitación; implementación y pruebas | [API-B02.3](#api-b023--registro-y-autenticación) |
| API-B02.4 | Perfil propio | DEFINIDO DOCUMENTALMENTE | API-62–API-64; API-52 y R01F02–R01F03 | Concreciones de validación, implementación y pruebas | [API-B02.4](#api-b024--perfil-propio) |
| API-B02.5 | Cambio de correo y contraseña | DEFINIDO DOCUMENTALMENTE | API-65–API-67 y API-76; R01F03–R01F04 | Integración con la invalidación compartida de sesiones; implementación y verificación | [API-B02.5](#api-b025--cambio-de-correo-y-contraseña) |
| API-B02.6 | Administración de cuentas y roles | DEFINIDO DOCUMENTALMENTE | API-68–API-74 y API-87; D04, CU-24 y R10F05 | Coordinación transaccional con API-B04/API-B09/API-B12; mecanismo concurrente y preparación inicial segura por concretar y verificar | [API-B02.6](#api-b026--administración-de-cuentas-y-roles) |
| API-B02.7 | Ciclo de vida, seguridad y recuperación | DEFINIDO DOCUMENTALMENTE | API-75–API-81; AT-09, AT-14, AT-19–AT-21 | Coordinación de plazos, actividad, invalidación, recuperación, limitación y protección de datos por implementar y verificar | [API-B02.7](#api-b027--ciclo-de-vida-seguridad-y-recuperación) |
| API-B02.8 | Trazabilidad y verificación | DEFINIDO DOCUMENTALMENTE | API-82–API-86; R01, R02, R10, R12 y AT-17 | Revisión documental realizada; preparación efectiva, implementación, ejecución y evidencias pendientes | [API-B02.8](#api-b028--trazabilidad-y-verificación) |

API-B02 queda **DEFINIDO DOCUMENTALMENTE** junto con sus ocho apartados tras la [revisión integral de API-86](#resultado-de-la-revisión-integral-de-api-b02). Se conservan las dependencias y concreciones posteriores, sin atribuir implementación ni pruebas ejecutadas al cierre.

### 4.5. Seguimiento interno de API-B03

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B03.1 | Modalidades, precios y representaciones | DEFINIDO DOCUMENTALMENTE | API-88 y API-89 | Configuración de tarifas en el backend, implementación y verificación; sin nuevas entidades | [API-B03.1](#api-b031--modalidades-precios-y-representaciones) |
| API-B03.2 | Consulta de membresía propia y cálculo informativo | DEFINIDO DOCUMENTALMENTE | API-90–API-93; concreciones de API-95/API-99 | Representación completada en API-108/API-109; implementación y pruebas | [API-B03.2](#api-b032--consulta-de-membresía-propia-y-cálculo-informativo) |
| API-B03.3 | Creación, modificación y nueva aceptación de solicitudes | DEFINIDO DOCUMENTALMENTE | API-94–API-100; R03F01–R03F04 y CU-09/CU-25 | Validación del protocolo global de bloqueos; implementación y verificación | [API-B03.3](#api-b033--creación-modificación-y-nueva-aceptación-de-solicitudes) |
| API-B03.4 | Consulta administrativa y confirmación | DEFINIDO DOCUMENTALMENTE | API-101–API-107; R03F02/R03F03; CU-25 e IF-28 | Créditos y trazabilidad en API-B04/API-B12; validación transaccional, implementación y verificación | [API-B03.4](#api-b034--consulta-administrativa-y-confirmación) |
| API-B03.5 | Cálculo de periodos, renovaciones y caducidad | DEFINIDO DOCUMENTALMENTE | API-108–API-114; R03F03–R03F05 y API-91/API-92 | Créditos en API-B04; validación transaccional, implementación y pruebas | [API-B03.5](#api-b035--cálculo-de-periodos-renovaciones-y-caducidad) |
| API-B03.6 | Integridad, concurrencia y coordinación con créditos | DEFINIDO DOCUMENTALMENTE | API-115–API-121; modelo de datos, AT-21 y R04 | Protocolo global y reintentos por validar; contratos de API-B04/API-B12; implementación y pruebas | [API-B03.6](#api-b036--integridad-concurrencia-y-coordinación-con-créditos) |
| API-B03.7 | Ejemplos HTTP, trazabilidad, verificación y cierre | DEFINIDO DOCUMENTALMENTE | Revisión de API-88–API-121; R03, CU-09/CU-25 y AT-17 | Implementación y ejecución de las pruebas previstas; dependencias de API-B04/API-B09/API-B12 | [API-B03.7](#api-b037--ejemplos-http-trazabilidad-verificación-y-cierre) |

API-B03 queda **DEFINIDO DOCUMENTALMENTE** junto con sus siete apartados tras la [revisión integral del 02/11/2026](#resultado-de-la-revisión-integral-de-api-b03). Se conservan API-88–API-121 sin decisiones adicionales. API-95 concreta el cálculo informativo, API-99 la solicitud pendiente y API-108/API-109 la representación de membresía y periodos. Los estados documentales no acreditan implementación ni pruebas ejecutadas.

---

### 4.6. Seguimiento interno de API-B04

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B04.1 | Cuentas, saldos e historial | DEFINIDO DOCUMENTALMENTE | API-122–API-126; R04F01 y CU-10/CU-22/CU-26 | Implementación y pruebas de contratos, autorización y privacidad | [API-B04.1](#api-b041--cuentas-saldos-e-historial) |
| API-B04.2 | Ajustes administrativos | DEFINIDO DOCUMENTALMENTE | API-127–API-130; R04F03/R04F04 y CU-26 | Implementación y pruebas de confirmación, permisos y atomicidad | [API-B04.2](#api-b042--ajustes-administrativos) |
| API-B04.3 | Transferencias promocionales | DEFINIDO DOCUMENTALMENTE | API-131–API-135; R04F05 y CU-22 | Concreciones contra abuso, implementación y validación concurrente, incluida recuperación de resultados históricos | [API-B04.3](#api-b043--transferencias-promocionales) |
| API-B04.4 | Asignación por membresía | DEFINIDO DOCUMENTALMENTE | API-136–API-139; R04F02 y API-118/API-119 | Configuración de cron, seguridad, cuotas, recuperación e implementación y pruebas | [API-B04.4](#api-b044--asignación-por-membresía) |
| API-B04.5 | Consumos y devoluciones | DEFINIDO DOCUMENTALMENTE | API-140–API-142; R04F06/R04F07 y API-B09 | Contratos HTTP de reservas en API-B09; implementación y pruebas transaccionales | [API-B04.5](#api-b045--consumos-y-devoluciones) |
| API-B04.6 | Integridad, trazabilidad y cierre | DEFINIDO DOCUMENTALMENTE | API-143/API-144; revisión de API-122–API-144; R04F08 y R12 | API-B09/API-B12; configuración, implementación y verificación real de AT-17/AT-21 | [API-B04.6](#api-b046--integridad-trazabilidad-y-cierre) |

API-B04 queda **DEFINIDO DOCUMENTALMENTE** junto con sus seis apartados tras la [revisión integral del 02/11/2026](#resultado-de-la-revisión-integral-de-api-b04), conservando API-122–API-144. Este estado no acredita implementación, configuración ni pruebas ejecutadas. API-B01–API-B03 conservan sus cierres documentales.

---

### 4.7. Seguimiento interno de API-B05

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B05.1 | Consultas administrativas | DEFINIDO DOCUMENTALMENTE | API-145–API-146 | Implementación y pruebas de consultas, permisos y representaciones | [API-B05.1](#api-b051--consultas-administrativas) |
| API-B05.2 | Creación y edición | DEFINIDO DOCUMENTALMENTE | API-147–API-148 | Implementación y pruebas de validación y creación atómica | [API-B05.2](#api-b052--creación-y-edición) |
| API-B05.3 | Gestión operativa y servicios | DEFINIDO DOCUMENTALMENTE | API-149–API-153 | Catálogo de demostración, implementación y pruebas de servicios y permisos | [API-B05.3](#api-b053--gestión-operativa-y-servicios) |
| API-B05.4 | Desactivación y reactivación | DEFINIDO DOCUMENTALMENTE | API-154–API-156 | Implementación y verificación de coordinación con reservas y auditoría | [API-B05.4](#api-b054--desactivación-y-reactivación) |
| API-B05.5 | Localización por proximidad | DEFINIDO DOCUMENTALMENTE | API-157–API-159 | Implementación y pruebas de geolocalización, cálculo, privacidad y alternativas manuales | [API-B05.5](#api-b055--localización-por-proximidad) |
| API-B05.6 | Integridad, trazabilidad y cierre | DEFINIDO DOCUMENTALMENTE | API-160–API-161 | Validación de AT-21, implementación y ejecución de escenarios previstos | [API-B05.6](#api-b056--integridad-trazabilidad-y-cierre) |

API-B05 queda **DEFINIDO DOCUMENTALMENTE** junto con sus seis apartados tras la [revisión integral del 03/11/2026](#resultado-de-la-revisión-integral-de-api-b05). API-145–API-161 completan el alcance confirmado sin acreditar implementación o pruebas. API-157 amplía expresamente API-09 y los ejemplos públicos; se conserva el contexto histórico de la revisión original de B01. API-B01–API-B04 mantienen sus cierres y API-B06–API-B13 siguen pendientes.

---

## 5. API-B01 · Convenciones generales y consulta pública de establecimientos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-01–API-48 permanecen CONFIRMADAS. El bloque reúne sus desarrollos principales, el alcance del primer incremento y los pendientes externos o de implementación expresamente delimitados; no acredita implementación ni pruebas ejecutadas.

### API-B01.1 · Identidad y nomenclatura

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-01 · Versionado de rutas

Las rutas de la API utilizarán el prefijo `/api/v1`. Este versionado es independiente de la versión de la aplicación y de sus rutas de navegación.

Una nueva versión solo se planteará cuando existan cambios incompatibles que justifiquen mantener contratos diferentes.

#### API-02 · Idioma de los recursos

Los nombres técnicos de los recursos de la API estarán en inglés. Las rutas de navegación para el usuario y la documentación explicativa se mantendrán en español.

El idioma de la API será independiente de una eventual internacionalización de la aplicación.

#### API-03 · Recursos en plural

Los nombres de las colecciones de recursos utilizarán sustantivos en plural. Se mantendrá la coherencia semántica con el modelo de datos existente cuando corresponda.

**Ejemplo ilustrativo:** `/api/v1/establishments` muestra la aplicación conjunta de API-01–API-03. Las operaciones de consulta confirmadas se desarrollan en [API-06](#api-06--operaciones-de-consulta-pública-de-establecimientos).

#### API-04 · Nomenclatura de propiedades JSON

Las propiedades de los objetos JSON intercambiados mediante la API utilizarán `camelCase` y nombres en inglés.

El modelo de datos PostgreSQL conservará los nombres `snake_case` y los prefijos de columnas ya definidos. La transformación entre nombres de base de datos y propiedades del contrato se resolverá en el backend.

El código JavaScript/JSX seguirá las convenciones habituales de `camelCase` para variables y propiedades.

**Ejemplo ilustrativo:** la columna `est_trade_name` podrá exponerse como `tradeName`; este ejemplo no fija un esquema JSON ni los campos definitivos de una respuesta.

### API-B01.2 · Tipos y formatos JSON

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado define las convenciones generales para identificadores BIGINT, colecciones, datos opcionales, coordenadas, fechas, instantes, importes y cantidades. Los detalles particulares de cada módulo se resolverán en su bloque, sin reabrir estas convenciones ni presentar su cierre documental como implementación o pruebas.

#### API-05 · Representación de identificadores BIGINT

Los identificadores PostgreSQL `BIGINT` se intercambiarán en JSON como cadenas de texto decimales. Esta convención se aplica también a los identificadores de entidades relacionadas o anidadas.

Se conservará su precisión en el backend y el frontend, evitando conversiones a `Number` que puedan perder información. No se modifica el tipo `BIGINT` del modelo de datos.

**Ejemplo ilustrativo:** `{"id": "12"}`.

El formato y rango de los identificadores aceptados se concretan en [API-19](#api-19--formato-y-rango-de-identificadores).

#### API-07 · Estructura de respuestas JSON

Las respuestas correctas de colecciones utilizarán un objeto contenedor con la propiedad `items`, cuyo valor será un array. Una colección vacía se representará mediante `{"items": []}`.

Las consultas individuales devolverán directamente el objeto del recurso, sin contenedor adicional.

Los errores conservarán el formato RFC 9457 establecido en AT-08, independiente de estas estructuras. La estructura base de API-07 no incorpora propiedades de paginación, recuentos ni metadatos adicionales. Su ampliación para respuestas paginadas se desarrolla en [API-42](#api-42--respuestas-paginadas); las colecciones no paginadas conservan esta estructura base.

#### API-11 · Datos opcionales ausentes

Las propiedades opcionales definidas en un contrato JSON deberán estar presentes. Cuando no exista un valor, se representará mediante `null`.

Esta regla no implica añadir propiedades ajenas al contrato público. Las colecciones vacías utilizan arrays vacíos, no `null`.

**Ejemplo ilustrativo:** `"contactPhone": null`.

Las representaciones acordadas para el primer incremento se desarrollan en [API-B01.6](#api-b016--contratos-de-establecimientos). Sus concreciones de implementación y los esquemas de operaciones posteriores permanecen pendientes.

#### API-14 · Representación de coordenadas geográficas

`latitude` y `longitude` se representarán como números JSON. El backend realizará la conversión necesaria.

PostgreSQL conservará `NUMERIC(9,6)` y sus restricciones. Los establecimientos activos deberán conservar ambas coordenadas válidas, conforme a [5.3.5 del modelo de datos](05_modelo_de_datos.md#535-establecimientos-y-servicios).

#### API-24 · Fechas de calendario

Las columnas `DATE` se intercambiarán como cadenas JSON `YYYY-MM-DD`. Representan fechas de calendario sin hora ni zona horaria y se validarán fechas reales.

Se conserva la interpretación de calendario del [modelo de datos](05_modelo_de_datos.md#52-tipos-de-datos-y-convenciones-generales).

#### API-25 · Instantes de fecha y hora

Las columnas `TIMESTAMPTZ` se intercambiarán como cadenas RFC 3339. Las respuestas se normalizarán a UTC, con sufijo `Z`.

Las peticiones aceptarán una indicación explícita de zona mediante `Z` o desplazamiento UTC. No se admitirán marcas temporales sin zona horaria explícita.

Se incluirán los segundos; podrán existir fracciones de segundo, sin fijar todavía una precisión universal.

Se conservará `Europe/Madrid` para las reglas de calendario y presentación definidas en el modelo. Los casos ambiguos de cambios de horario se concretarán en los módulos correspondientes.

`openingHours` seguirá siendo texto descriptivo; no se crea un modelo de horarios.

#### API-26 · Importes monetarios

Los importes en euros se intercambiarán como cadenas decimales con exactamente dos posiciones, por ejemplo `"49.90"`. Se utilizará punto decimal, sin separadores de miles ni símbolo de moneda.

Se conservará la representación exacta correspondiente a `NUMERIC(12,2)`. No se utilizarán cálculos monetarios con coma flotante binaria como mecanismo de precisión.

Las restricciones particulares de precios e importes seguirán en sus respectivos módulos, conforme al modelo de datos.

#### API-27 · Créditos y cantidades enteras

Los créditos, capacidades, unidades, posiciones y duraciones expresadas en minutos se intercambiarán como números JSON enteros.

Se conservarán las restricciones de los campos PostgreSQL `INTEGER`. Las condiciones de positividad, admisión de cero y nulabilidad dependerán del modelo y de cada contrato.

#### API-28 · Magnitudes decimales no monetarias

Las distancias, porcentajes, coordenadas y demás magnitudes no monetarias utilizarán números JSON cuando su rango y precisión permitan una representación segura.

Se conservarán las unidades, los límites y las precisiones establecidas en PostgreSQL. Se mantiene [API-14 sobre coordenadas](#api-14--representación-de-coordenadas-geográficas), sin modificarla.

No se incorporarán conversiones implícitas ni restricciones funcionales nuevas.

### API-B01.3 · Semántica HTTP

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado agrupa la semántica de métodos HTTP, cabeceras, respuestas correctas y convenciones generales. Los acuerdos existentes sobre GET se conservan en [API-06](#api-06--operaciones-de-consulta-pública-de-establecimientos) y los de respuestas correctas en [API-18](#api-18--respuestas-correctas-de-consultas-públicas), dentro de API-B01.6, sin duplicar su desarrollo. La cabecera de los errores se conserva en [API-20](#api-20--estructura-común-de-errores-http).

Las convenciones generales quedan definidas mediante API-29–API-31, respetando AT-07, RFC 9110 y las decisiones ya tomadas. El inventario de rutas de futuros módulos, los usos específicos por contrato y las cabeceras vinculadas a mecanismos concretos se resolverán en sus bloques; no son convenciones generales nuevamente pendientes.

#### API-29 · Métodos HTTP

| Método | Uso |
| --- | --- |
| `GET` | Consultar recursos sin modificarlos |
| `POST` | Crear recursos o ejecutar acciones de negocio |
| `PATCH` | Aplicar modificaciones parciales |
| `PUT` | Reemplazar completamente una representación cuando corresponda |
| `DELETE` | Eliminar recursos solamente cuando esté permitido |

Se admiten acciones explícitas con `POST` para operaciones complejas de negocio. El uso de `DELETE` no autoriza la eliminación de registros históricos protegidos.

#### API-30 · Códigos HTTP de éxito

| Código HTTP | Significado |
| --- | --- |
| `200 OK` | Operación completada que devuelve contenido |
| `201 Created` | Creación correcta de un recurso |
| `204 No Content` | Operación completada sin cuerpo de respuesta |

Las creaciones utilizarán `Location` cuando exista una URI identificable para el recurso creado. El uso específico de `200` o `204` en modificaciones y acciones de negocio se decidirá por contrato.

Las consultas de establecimientos conservan el `200` ya confirmado en [API-18](#api-18--respuestas-correctas-de-consultas-públicas).

#### API-31 · Tipos de contenido y cabeceras básicas

| Intercambio | Tipo de contenido |
| --- | --- |
| Cuerpos JSON de petición | `application/json` |
| Respuestas correctas JSON | `application/json` |
| Errores RFC 9457 | `application/problem+json` |

Las respuestas `204` no tendrán cuerpo ni `Content-Type`.

El frontend utilizará `Accept: application/json` en solicitudes habituales, conservando la capacidad de interpretar respuestas de error `application/problem+json`.

GPX, imágenes y operaciones especiales utilizarán sus tipos correspondientes, definidos en bloques posteriores. Las cabeceras específicas de autenticación, CSRF, caché y seguridad se concretarán con sus mecanismos correspondientes.

### API-B01.4 · Validación y errores

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado reúne Zod, validación de identificadores, RFC 9457, códigos HTTP, tipos de problema, errores estructurados y fallos técnicos. Sus convenciones se relacionan con [API-16](#api-16--establecimientos-inexistentes-o-inactivos), [API-17](#api-17--identificadores-inválidos) y [API-18](#api-18--respuestas-correctas-de-consultas-públicas), que concretan las respuestas de establecimientos en API-B01.6.

El cierre corresponde a las convenciones generales. Los errores particulares de cada operación, sus tipos específicos y las concreciones de implementación se mantendrán pendientes en los bloques funcionales correspondientes. El dominio concreto de los tipos de problema sigue pendiente según API-37.

#### API-19 · Formato y rango de identificadores

Se aceptarán enteros decimales positivos entre `1` y `9223372036854775807`, ambos incluidos. No se admitirán signos, ceros iniciales, decimales ni caracteres no numéricos.

La validación utilizará Zod sin conversiones inseguras a `Number`. La representación conservará los acuerdos de API-05. Su aplicación a la consulta individual y la distinción entre identificadores inválidos y recursos no disponibles se recogen en [API-17](#api-17--identificadores-inválidos).

#### API-20 · Estructura común de errores HTTP

Las respuestas de error utilizarán `Content-Type: application/problem+json`, conforme a RFC 9457 y AT-08. Incluirán `type`, `title`, `status` y `detail`; `status` será coherente con el código HTTP real.

La identificación de `type`, incluido `about:blank` para errores HTTP genéricos, se desarrolla en [API-23](#api-23--identificación-de-tipos-de-problema). `instance`, extensiones y tipos específicos se utilizarán cuando aporten valor.

Los mensajes legibles estarán inicialmente en español; los identificadores técnicos serán estables e independientes del idioma. No se expondrán consultas SQL, trazas, secretos ni información interna sensible.

#### API-21 · Errores de validación estructurados

Los errores de validación podrán incluir la extensión `errors`, como array de incidencias. Cada incidencia tendrá las siguientes propiedades:

| Propiedad | Finalidad |
| --- | --- |
| `source` | Origen de la incidencia: `body`, `path` o `query` |
| `field` | Campo afectado |
| `code` | Identificador técnico de la incidencia |
| `detail` | Explicación legible de la incidencia |

El backend transformará los errores de Zod a esta representación común, dentro del formato de [API-20](#api-20--estructura-común-de-errores-http).

El catálogo inicial de códigos y la identificación de campos se concretan en [API-34](#api-34--catálogo-inicial-de-códigos-de-validación) y [API-35](#api-35--identificación-de-campos-anidados). Los esquemas estrictos y las conversiones de tipos se concretan en [API-32](#api-32--propiedades-desconocidas) y [API-33](#api-33--conversiones-de-tipos); los esquemas particulares de entradas se documentarán en su contrato.

#### API-22 · Diferenciación entre 400, 422 y 409

| Código HTTP | Situación |
| --- | --- |
| `400 Bad Request` | Peticiones mal formadas, identificadores de URL inválidos y parámetros de consulta incorrectos |
| `422 Unprocessable Content` | Cuerpos JSON sintácticamente correctos cuyos datos incumplan reglas de validación |
| `409 Conflict` | Conflictos con el estado actual de los recursos, cuando corresponda |

La asignación específica de conflictos de negocio se definirá por operación. Se mantiene el formato de error de API-20 y API-21 cuando corresponda.

#### API-23 · Identificación de tipos de problema

Se utilizará `about:blank` para errores HTTP genéricos. Los errores específicos de negocio que requieran tratamiento diferenciado podrán tener URI de tipo propias y estables.

Sus identificadores técnicos estarán en inglés y no dependerán del idioma de los mensajes.

La estructura de URI y el dominio pendiente se recogen en [API-37](#api-37--estructura-de-uri-para-tipos-de-problema). El tratamiento general de errores técnicos inesperados se concreta en [API-36](#api-36--errores-técnicos-inesperados). Los tipos específicos de negocio se definirán por operación cuando sean necesarios.

#### API-32 · Propiedades desconocidas

Los cuerpos JSON se validarán mediante esquemas estrictos. Se rechazarán las propiedades desconocidas, incluidos los objetos anidados, salvo excepciones expresamente documentadas.

Los errores correspondientes utilizarán `422 Unprocessable Content` y podrán identificarse mediante la extensión `errors` de API-21.

Se utilizarán las capacidades de Zod para esta validación, sin añadir mecanismos innecesarios.

#### API-33 · Conversiones de tipos

No se realizarán conversiones automáticas indiscriminadas de tipos en los cuerpos JSON. Los valores recibidos deberán respetar el tipo establecido en el contrato.

Las conversiones necesarias para parámetros de ruta y consulta, recibidos como texto, serán explícitas y validadas. Se respetarán los formatos acordados en API-05, API-19 y API-24–API-28.

Las excepciones deberán definirse expresamente en el contrato correspondiente.

#### API-34 · Catálogo inicial de códigos de validación

Se confirman estos identificadores técnicos estables:

| Código | Significado |
| --- | --- |
| `required` | Dato obligatorio ausente |
| `invalid_type` | Tipo incorrecto |
| `invalid_format` | Formato inválido |
| `invalid_value` | Valor no permitido |
| `out_of_range` | Número o fecha fuera de límites |
| `too_short` | Texto o colección demasiado corta |
| `too_long` | Texto o colección demasiado larga |
| `unknown_field` | Propiedad desconocida |

El contrato público no dependerá directamente de los códigos internos de Zod. Los identificadores serán independientes del idioma de los mensajes y el catálogo podrá ampliarse justificadamente para nuevas necesidades.

#### API-35 · Identificación de campos anidados

Para errores originados en el cuerpo JSON, `errors[].field` utilizará JSON Pointer, conforme a [RFC 6901](https://www.rfc-editor.org/rfc/rfc6901.html).

**Ejemplos ilustrativos:** `/email`, `/profile/name` y `/participants/1/email`. La cadena vacía `""` identificará el documento JSON completo cuando corresponda.

Los errores de parámetros `path` y `query` utilizarán el nombre del parámetro, como `id` o `page`. Estos ejemplos no definen parámetros nuevos de ningún contrato.

Se mantiene la estructura de incidencias de API-21: `source`, `field`, `code` y `detail`.

#### API-36 · Errores técnicos inesperados

| Código HTTP | Situación |
| --- | --- |
| `500 Internal Server Error` | Fallos inesperados del servidor |
| `503 Service Unavailable` | Indisponibilidad temporal del servicio identificada |

Se conservarán [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html) y `about:blank` para estos errores HTTP genéricos. No se expondrán consultas SQL, trazas, secretos ni detalles internos de infraestructura.

El diagnóstico se registrará internamente conforme a [AT-20 y Pino](06_arquitectura.md#44-at-20--registros-técnicos-y-diagnóstico-de-errores), separado de la auditoría funcional. `503` podrá incorporar `Retry-After` cuando corresponda.

No se supondrá que las operaciones sensibles pueden repetirse automáticamente tras un fallo: se respetarán las garantías de [AT-21](06_arquitectura.md#54-at-21--transacciones-concurrencia-e-idempotencia) sobre efectos confirmados y resultados inciertos.

#### API-37 · Estructura de URI para tipos de problema

Los tipos específicos de problemas de negocio utilizarán el patrón `https://{dominio-estable}/problems/{problem-slug}`. Los identificadores serán estables, en inglés y `kebab-case`.

Las URI serán absolutas y utilizarán HTTPS. Se favorecerán URI consultables que permitan acceder a documentación del problema. Los errores HTTP genéricos conservarán `about:blank`.

**PENDIENTE:** el dominio concreto, hasta seleccionar una referencia estable. `example.com` solo podrá utilizarse en ejemplos ilustrativos. No se creará todavía un catálogo exhaustivo de errores de los módulos futuros.

#### Concreciones por operación e implementación

**PENDIENTE:** tratamiento HTTP específico por operación de conflictos de negocio, peticiones duplicadas, reintentos y respuestas inciertas, respetando API-22, AT-21 y las reglas transaccionales del modelo de datos.

Estos detalles se resolverán en los bloques funcionales y en su implementación, sin reabrir las convenciones generales definidas en API-B01.4.

### API-B01.5 · Consultas de colecciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Las convenciones generales de consulta y el comportamiento inicial del listado público de establecimientos quedan definidos mediante API-38–API-43. Los detalles específicos de colecciones futuras se resolverán en sus bloques funcionales, sin añadir filtros, ordenaciones o parámetros ajenos a los requisitos confirmados.

#### API-38 · Parámetros de consulta

Los parámetros de consulta utilizarán nombres técnicos en inglés y `camelCase`. Cada endpoint aceptará únicamente los parámetros definidos expresamente en su contrato.

Los parámetros desconocidos, repetidos indebidamente o con valores inválidos devolverán `400 Bad Request`. Zod validará los parámetros antes de ejecutar la consulta.

No se permitirán filtros ni ordenaciones arbitrarias.

#### API-39 · Ordenación

Toda colección tendrá un orden predeterminado y determinista. Cuando admita ordenación configurable, se utilizará `sort`.

`sort=field` indicará orden ascendente; `sort=-field`, descendente. Solo podrán utilizarse campos autorizados por el contrato.

Se utilizará el identificador como criterio final de desempate.

#### API-40 · Filtros y búsqueda

Los filtros utilizarán parámetros de consulta explícitos, definidos por operación. Los diferentes filtros se combinarán mediante AND por defecto.

Las colecciones con búsqueda textual utilizarán `search`. Cada contrato definirá los campos consultados y las reglas de coincidencia.

No se incorporarán filtros ajenos a los requisitos confirmados.

#### API-41 · Paginación

Cuando una colección necesite paginación, se utilizará paginación por número de página, mediante los parámetros `page` y `pageSize`.

| Parámetro | Convención |
| --- | --- |
| `page` | Primera página: `1`; valor predeterminado: `1` |
| `pageSize` | Valor predeterminado: `20`; tamaño máximo: `100` |

Ambos parámetros deberán ser enteros positivos válidos; los valores incorrectos producirán `400 Bad Request`.

No se aplicará paginación obligatoriamente a todas las colecciones.

#### API-42 · Respuestas paginadas

Las respuestas paginadas conservarán `items` y añadirán `pagination`, que contendrá `page`, `pageSize` y `hasNextPage`. No será obligatorio calcular el total de registros o páginas.

Una página válida sin resultados devolverá `200 OK` e `items: []`. Las colecciones no paginadas conservarán la estructura definida en [API-07](#api-07--estructura-de-respuestas-json), sin `pagination`.

Esta decisión amplía la estructura base de API-07 para los contratos que utilicen paginación, sin alterar su significado original ni imponerla a las demás colecciones.

**Ejemplo ilustrativo:**

```json
{
  "items": [],
  "pagination": {
    "page": 2,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

#### API-43 · Listado público de establecimientos

`GET /api/v1/establishments` devolverá todos los establecimientos activos. La ordenación predeterminada será alfabética por `tradeName`, sin distinguir mayúsculas y minúsculas, con `id` como criterio final de desempate.

No se admitirán inicialmente filtros, búsqueda, ordenación configurable ni paginación. Se conservará `{"items": [...]}`.

La búsqueda por proximidad permanece fuera del primer incremento y se tratará en API-B05. Se conserva la trazabilidad con R05F02, CU-01 e IF-02/IF-03 y el alcance parcial de [API-B01.6](#api-b016--contratos-de-establecimientos).

### API-B01.6 · Contratos de establecimientos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Las decisiones técnicas de las dos consultas quedan concretadas con API-44 y API-45 y revisadas conjuntamente en API-B01.7. No se acredita implementación ni ejecución de pruebas.

#### Alcance del primer incremento funcional vertical

**Estado:** SELECCIONADO Y DISEÑADO A NIVEL DE ALCANCE — NO IMPLEMENTADO NI PROBADO.

El primer incremento funcional vertical será la **consulta pública de establecimientos**.

Referencias principales:

- Requisito: [R05F02 · Consulta pública de establecimientos](03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos).
- Caso de uso: [CU-01 · Consultar información de la franquicia y establecimientos](04_casos_de_uso.md#cu-01--consultar-información-de-la-franquicia-y-establecimientos).
- Interfaces: IF-02 e IF-03 del [inventario del área pública](07_navegacion_e_interfaces.md#32-inventario-del-área-pública--cu-01cu-06).

Alcance inicial confirmado:

- Consulta del listado de establecimientos activos.
- Consulta de la ficha individual de un establecimiento activo, con sus servicios integrados en la misma respuesta.
- Integración real entre React, Express y PostgreSQL.
- Uso de datos persistidos, con preparación reproducible de los datos de prueba.
- Pruebas correspondientes al recorrido implementado.

La consulta será pública, sin requerir autenticación ni membresía, y respetará la exclusión de establecimientos inactivos del listado y de las fichas disponibles, conforme a R05F02 y CU-01.

#### Exclusiones del primer incremento

- Geolocalización y búsqueda del establecimiento más cercano.
- Gestión administrativa de establecimientos.
- Integración de imágenes con Vercel Blob.
- Registro, autenticación y funcionalidades privadas.

#### Cobertura parcial y aspectos pendientes

Este alcance no equivale a la cobertura completa de R05F02, CU-01 ni de IF-02 e IF-03. R05F02 incluye información y recursos cuya implementación completa no queda acreditada por este incremento; IF-02 e IF-03 también relacionan geolocalización y accesos privados que permanecen fuera de su alcance inicial. Las exclusiones no eliminan esos contenidos ni funcionalidades del proyecto.

Las operaciones y representaciones acordadas se desarrollan en este apartado, aplicando API-05 y API-14–API-23 para identificadores, coordenadas, disponibilidad de servicios, respuestas HTTP, validación y errores. El comportamiento inicial del listado se concreta en [API-43](#api-43--listado-público-de-establecimientos); la ordenación de servicios y los errores de estas consultas, en API-44 y API-45. Se conservan las exclusiones del incremento.

La selección y el diseño a nivel de alcance no acreditan código implementado ni pruebas ejecutadas. La finalización posterior de este incremento parcial tampoco implicará que todos los requisitos e interfaces relacionados estén completamente implementados o probados.

Las convenciones generales de validación y errores están definidas en [API-B01.4](#api-b014--validación-y-errores) y las de consultas de colecciones, en [API-B01.5](#api-b015--consultas-de-colecciones). Los ejemplos, la cobertura prevista, los escenarios y la revisión de coherencia se recogen en [API-B01.7](#api-b017--trazabilidad-y-verificación); su implementación y ejecución permanecen pendientes.

Los acuerdos API-14–API-23 resuelven la representación de coordenadas, la inclusión de servicios, las respuestas correctas y los errores de identificador o recurso no disponible de estas consultas; API-45 concreta sus errores específicos. Las concreciones de implementación y los contratos de otros módulos conservan sus propios pendientes.

La integración de imágenes con Vercel Blob conserva la exclusión indicada en las [exclusiones del primer incremento](#exclusiones-del-primer-incremento). Los acuerdos anteriores no acreditan endpoints, persistencia ni interfaces implementados, ni pruebas ejecutadas.

#### API-06 · Operaciones de consulta pública de establecimientos

Se confirman las siguientes operaciones del primer incremento:

| Operación | Finalidad | Representación de respuesta correcta | Interfaz |
| --- | --- | --- | --- |
| `GET /api/v1/establishments` | Listado público de establecimientos activos | Colección de `EstablishmentSummary` bajo `items`, conforme a API-07 | IF-02 |
| `GET /api/v1/establishments/{id}` | Información pública de un establecimiento activo | Objeto `EstablishmentDetail` directo, conforme a API-07 | IF-03 |

La ordenación y las condiciones de consulta del listado se concretan en [API-43](#api-43--listado-público-de-establecimientos).

Ambas operaciones son accesibles sin autenticación, no modifican datos y excluyen los establecimientos inactivos.

Su trazabilidad principal corresponde a R05F02, CU-01 e IF-02/IF-03, con las referencias y el alcance parcial del apartado [API-B01.6](#api-b016--contratos-de-establecimientos). Se aplican las convenciones generales de API-01–API-05, API-07 y API-11.

La notación `{id}` identifica el recurso seleccionado. Su formato y rango se validarán conforme a [API-19](#api-19--formato-y-rango-de-identificadores). Las respuestas de error aplicarán API-20 y API-21 cuando corresponda.

#### API-08 · Representaciones de establecimientos

Se establecen dos representaciones públicas:

- `EstablishmentSummary`: información común necesaria para tarjetas y listados.
- `EstablishmentDetail`: reutiliza conceptualmente los campos de `EstablishmentSummary` y añade información pública para la ficha individual.

La representación pública no equivale a exponer todas las columnas de PostgreSQL. La reutilización es conceptual: no es necesario introducir una infraestructura compleja de serialización ni se decide todavía la organización concreta de módulos o archivos de código, conforme a AT-06.

#### API-09 · Campos de EstablishmentSummary

Las cinco propiedades siguientes son obligatorias en el resumen público de establecimientos activos:

| Propiedad | Tipo JSON | Origen |
| --- | --- | --- |
| `id` | string decimal, conforme a API-05 | `establishments.est_id` |
| `tradeName` | string | `establishments.est_trade_name` |
| `address` | string | `establishments.est_address` |
| `latitude` | number, conforme a API-14 | `establishments.est_latitude` |
| `longitude` | number, conforme a API-14 | `establishments.est_longitude` |

**Ampliación posterior del 03/11/2026, API-157:** se añaden `latitude` y `longitude` al resumen original de tres campos para el cálculo de proximidad en React. No se incorporarán otros campos sin una decisión posterior; esta ampliación no convierte la revisión original de B01 del 02/11/2026 en una revisión de proximidad.

#### API-10 · Campos de EstablishmentDetail

Además de los cinco campos de `EstablishmentSummary`, incluirá los siguientes datos de `establishments`:

| Propiedad | Origen | Condición |
| --- | --- | --- |
| `description` | `est_description` | Opcional |
| `openingHours` | `est_opening_hours` | Opcional |
| `contactPhone` | `est_contact_phone` | Opcional |
| `contactEmail` | `est_contact_email` | Opcional |
| `operationalNotices` | `est_operational_notices` | Opcional |

Las propiedades opcionales estarán presentes y utilizarán `null` cuando no exista un valor, conforme a API-11. Las coordenadas se heredan de API-09 tras la ampliación API-157; el detalle conserva sus once propiedades, sin duplicarlas. La obligación de ambas coordenadas en establecimientos activos conserva la regla de [5.3.5 del modelo de datos](05_modelo_de_datos.md#535-establecimientos-y-servicios); su representación como números JSON se concreta en [API-14](#api-14--representación-de-coordenadas-geográficas).

La propiedad `services` se incorpora mediante API-12 y API-13. No se incluirán automáticamente `active` ni campos administrativos en este contrato público.

#### API-12 · Servicios integrados en EstablishmentDetail

`EstablishmentDetail` incluirá la propiedad `services`, cuyo valor será un array de servicios concretos asociados al establecimiento. Si no existen servicios, se devolverá `"services": []`.

La ficha obtendrá los servicios en la misma respuesta, sin requerir una segunda petición. No se crearán endpoints independientes de servicios para este primer incremento.

#### API-13 · Representación de servicios y tipos

Cada elemento de `services` tendrá las siguientes propiedades:

| Propiedad | Tipo o estructura | Origen |
| --- | --- | --- |
| `id` | string decimal, conforme a API-05 | `establishment_services.esv_id` |
| `type` | objeto | Relación con `service_types` |
| `name` | string o null | `establishment_services.esv_name` |
| `description` | string o null | `establishment_services.esv_description` |
| `available` | boolean | `establishment_services.esv_available` |

El objeto `type` contendrá:

| Propiedad | Tipo JSON | Origen |
| --- | --- | --- |
| `id` | string decimal, conforme a API-05 | `service_types.stp_id` |
| `name` | string | `service_types.stp_name` |

Se mantiene la diferencia entre el tipo común del servicio y el servicio concreto de cada establecimiento. Las propiedades `name` y `description` del servicio concreto conservarán su presencia con `null` cuando no tengan valor, conforme a API-11.

No se introducen restricciones de unicidad adicionales: el modelo no exige un único servicio por tipo ni por nombre dentro de un establecimiento. El significado de `available` y la inclusión de servicios disponibles o no se concretan en [API-15](#api-15--inclusión-de-servicios-según-disponibilidad).

#### API-15 · Inclusión de servicios según disponibilidad

`EstablishmentDetail.services` incluirá todos los servicios asociados, disponibles o no. `available: true` significa disponible y `available: false`, no disponible.

La interfaz mostrará su estado. No se filtrarán los servicios por disponibilidad en la consulta pública de la ficha.

#### API-16 · Establecimientos inexistentes o inactivos

`GET /api/v1/establishments/{id}` devolverá `404 Not Found` cuando el establecimiento no exista o esté inactivo. La respuesta pública no permitirá distinguir ambos supuestos y el error respetará RFC 9457, conforme a API-20.

#### API-17 · Identificadores inválidos

Los identificadores inválidos según API-19 producirán `400 Bad Request`. Los identificadores válidos que no correspondan a un establecimiento público disponible producirán `404 Not Found`, conforme a API-16.

La validación se realizará con Zod antes de consultar PostgreSQL.

#### API-18 · Respuestas correctas de consultas públicas

- `GET /api/v1/establishments` devolverá `200 OK`, tanto con resultados como sin ellos. Las colecciones vacías conservarán `{"items": []}`, conforme a API-07.
- `GET /api/v1/establishments/{id}` devolverá `200 OK` y `EstablishmentDetail` cuando encuentre un establecimiento activo.

No se utilizará `204 No Content` para estas consultas.

#### API-44 · Ordenación de servicios

La propiedad `EstablishmentDetail.services` tendrá un orden determinista:

1. Nombre del tipo de servicio (`type.name`), alfabéticamente, sin distinguir mayúsculas y minúsculas.
2. Nombre propio del servicio (`name`), dentro de cada tipo.
3. Los servicios cuyo `name` sea `null` aparecerán al final de su tipo.
4. Identificador del servicio (`id`) como criterio final de desempate.

Se conservará un único array `services`, sin agrupaciones adicionales. La disponibilidad operativa (`available`) no modificará el orden ni excluirá servicios, conforme a API-15.

No se introducirán restricciones de unicidad ajenas al modelo de datos.

#### API-45 · Errores específicos de las consultas públicas

Las convenciones generales se aplicarán a `GET /api/v1/establishments` y `GET /api/v1/establishments/{id}` con el siguiente comportamiento:

| Situación | Respuesta |
| --- | --- |
| Identificador mal formado | `400 Bad Request` |
| Identificador fuera del rango permitido | `400 Bad Request`, código `out_of_range` |
| Parámetro de consulta no admitido | `400 Bad Request` |
| Establecimiento inexistente | `404 Not Found` |
| Establecimiento inactivo | `404 Not Found`, sin diferenciar públicamente ambos supuestos |
| Fallo técnico inesperado | `500 Internal Server Error` |
| Indisponibilidad temporal identificada | `503 Service Unavailable` |

Los errores de validación utilizarán, cuando corresponda, la extensión `errors` de API-21:

- `source: "path"` y `field: "id"` para identificadores de ruta.
- `source: "query"` y el nombre del parámetro para errores de consulta.
- Códigos técnicos del catálogo de API-34.
- Mensajes legibles en español.

Todas las respuestas de error respetarán RFC 9457 y API-20–API-23 y API-32–API-37. No revelarán el estado interno de los establecimientos inactivos ni información técnica sensible. Se conservan los códigos de validación y la semántica HTTP ya acordados, sin crear códigos particulares adicionales.

### API-B01.7 · Trazabilidad y verificación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado organiza la relación con tareas y pruebas del RFTP, criterios de aceptación, ejemplos completos, comprobaciones previstas y revisión de coherencia documental. Las disposiciones transversales siguientes se aplicarán según el alcance de cada incremento.

Los contratos deberán permitir verificar tanto el intercambio HTTP como las restricciones funcionales y de seguridad correspondientes.

La planificación de pruebas se apoyará en las pruebas existentes del RFTP y en la estrategia técnica de AT-17.

Cuando corresponda, se contemplarán:

- Validación de entradas correctas e incorrectas.
- Códigos HTTP y estructuras JSON.
- Autenticación, autorización y protección CSRF.
- Restricciones de acceso a recursos propios y de establecimiento.
- Integridad referencial y reglas de negocio.
- Atomicidad, concurrencia y ausencia de efectos duplicados.
- Recuperación ante errores y resultados inciertos.
- Comportamiento de las interfaces consumidoras.

Las pruebas de integración que requieran garantías de PostgreSQL se ejecutarán sobre una base aislada real, sin considerar equivalentes las consultas simuladas.

Se mantendrá la cadena de trazabilidad: **Requisito → Función → Tarea → Prueba → Código → Commit**.

Los contratos actuarán como referencia técnica intermedia entre las funcionalidades documentadas y su implementación.

Se distinguirán las pruebas previstas, diseñadas, implementadas y efectivamente ejecutadas.

Para el primer incremento, la referencia de partida son las tareas y pruebas de [R05F02](03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos), incluidas R05F02T01–R05F02T03. API-47 delimita la cobertura prevista según el alcance parcial de API-B01.6; estas referencias no atribuyen cobertura completa de la función ni ejecución.

Los ejemplos, la cobertura prevista y los escenarios de verificación documental se concretan en API-46–API-48. Su definición no acredita pruebas implementadas, ejecutadas ni superadas.

#### API-46 · Ejemplos completos de contratos

Todos los datos siguientes son **ficticios e ilustrativos**. No se atribuyen registros a una base de datos existente ni se presentan respuestas obtenidas mediante ejecución. El escenario base contiene tres establecimientos activos con identificadores `"1"`, `"2"` y `"3"`; los casos de colección vacía y fallos son escenarios alternativos reproducibles. Los tipos de servicio ilustran el modelo, sin fijar el catálogo inicial definitivo.

`example.com` se utiliza únicamente como host y dominio de correo ilustrativos; no selecciona el dominio de despliegue ni el de los tipos de problema de API-37. Se muestran las peticiones y las cabeceras y cuerpos relevantes para el contrato, sin fijar otras cabeceras de transporte.

La ficha completa reúne también servicios disponibles y no disponibles, varios servicios del mismo tipo, tipos diferentes, nombres repetidos y nombres ausentes. Los demás ejemplos distinguen expresamente ausencia de datos, validación, recurso no disponible y fallos técnicos.

##### Ejemplo 1 · Listado con establecimientos activos

Escenario base actualizado el 03/11/2026 por API-157: se representan los cinco campos de EstablishmentSummary, incluidas las coordenadas numéricas. El orden sigue API-43.

Solicitud ilustrativa:

```http
GET /api/v1/establishments HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "id": "1",
      "tradeName": "Garaje Central",
      "address": "Calle del Motor, 12, Madrid",
      "latitude": 40.416775,
      "longitude": -3.70379
    },
    {
      "id": "2",
      "tradeName": "Motor Sur",
      "address": "Avenida del Taller, 8, Sevilla",
      "latitude": 37.389092,
      "longitude": -5.984459
    },
    {
      "id": "3",
      "tradeName": "Rueda Norte",
      "address": "Calle de la Ruta, 3, A Coruña",
      "latitude": 43.362344,
      "longitude": -8.41154
    }
  ]
}
```

##### Ejemplo 2 · Listado vacío

Escenario alternativo sin establecimientos activos. No se presupone que el escenario base esté vacío.

Solicitud ilustrativa:

```http
GET /api/v1/establishments HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": []
}
```

##### Ejemplo 3 · Ficha completa con servicios disponibles y no disponibles

Cubre la ficha completa y la combinación de disponibilidades. Los servicios comparten un único array: tipo sin distinguir mayúsculas, nombre, nombres null al final de su tipo e identificador como desempate. Los dos servicios Barra comparten tipo y nombre sin imponer unicidad; available no altera su posición.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/1 HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "1",
  "tradeName": "Garaje Central",
  "address": "Calle del Motor, 12, Madrid",
  "description": "Establecimiento ficticio de demostración.",
  "latitude": 40.416775,
  "longitude": -3.70379,
  "openingHours": "Lunes a sábado, de 09:00 a 20:00",
  "contactPhone": "+34910000001",
  "contactEmail": "central@example.com",
  "operationalNotices": "Acceso por la entrada principal.",
  "services": [
    {
      "id": "11",
      "type": {
        "id": "1",
        "name": "cafetería"
      },
      "name": "Barra",
      "description": "Servicio de barra.",
      "available": true
    },
    {
      "id": "12",
      "type": {
        "id": "1",
        "name": "cafetería"
      },
      "name": "Barra",
      "description": "Servicio temporalmente no disponible.",
      "available": false
    },
    {
      "id": "13",
      "type": {
        "id": "1",
        "name": "cafetería"
      },
      "name": "Terraza",
      "description": "Servicio en terraza.",
      "available": true
    },
    {
      "id": "14",
      "type": {
        "id": "1",
        "name": "cafetería"
      },
      "name": null,
      "description": null,
      "available": false
    },
    {
      "id": "15",
      "type": {
        "id": "2",
        "name": "Librería"
      },
      "name": "Lecturas",
      "description": "Selección informativa de libros.",
      "available": true
    }
  ]
}
```

##### Ejemplo 4 · Ficha con propiedades opcionales null

Los campos opcionales declarados siguen presentes con null. El servicio concreto también conserva name y description con null.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/2 HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "2",
  "tradeName": "Motor Sur",
  "address": "Avenida del Taller, 8, Sevilla",
  "description": null,
  "latitude": 37.389092,
  "longitude": -5.984459,
  "openingHours": null,
  "contactPhone": null,
  "contactEmail": null,
  "operationalNotices": null,
  "services": [
    {
      "id": "21",
      "type": {
        "id": "1",
        "name": "cafetería"
      },
      "name": null,
      "description": null,
      "available": false
    }
  ]
}
```

##### Ejemplo 5 · Ficha sin servicios

El array services está presente y vacío; el resto de la ficha conserva sus campos declarados.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/3 HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "3",
  "tradeName": "Rueda Norte",
  "address": "Calle de la Ruta, 3, A Coruña",
  "description": "Establecimiento ficticio sin servicios asociados.",
  "latitude": 43.362344,
  "longitude": -8.41154,
  "openingHours": null,
  "contactPhone": null,
  "contactEmail": "norte@example.com",
  "operationalNotices": null,
  "services": []
}
```

##### Ejemplo 6 · Identificador con formato incorrecto

El rechazo se produce por validación del identificador antes de consultar PostgreSQL.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/abc HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "Solicitud incorrecta",
  "status": 400,
  "detail": "El identificador no tiene un formato válido.",
  "errors": [
    {
      "source": "path",
      "field": "id",
      "code": "invalid_format",
      "detail": "El identificador debe respetar el formato decimal positivo del contrato."
    }
  ]
}
```

##### Ejemplo 7 · Identificador fuera de rango

La cadena decimal positiva supera el máximo de API-19 y utiliza el código out_of_range de API-45, sin convertir el identificador a Number.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/9223372036854775808 HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "Solicitud incorrecta",
  "status": 400,
  "detail": "El identificador está fuera del rango permitido.",
  "errors": [
    {
      "source": "path",
      "field": "id",
      "code": "out_of_range",
      "detail": "El identificador debe estar entre 1 y 9223372036854775807."
    }
  ]
}
```

##### Ejemplo 8 · Parámetro de consulta no admitido

page es un parámetro conocido de la convención general, pero API-43 no lo admite en este listado. El ejemplo no introduce paginación en establecimientos.

Solicitud ilustrativa:

```http
GET /api/v1/establishments?page=1 HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "Solicitud incorrecta",
  "status": 400,
  "detail": "La consulta contiene un parámetro no admitido.",
  "errors": [
    {
      "source": "query",
      "field": "page",
      "code": "unknown_field",
      "detail": "El parámetro page no está admitido en este listado."
    }
  ]
}
```

##### Ejemplo 9 · Establecimiento inexistente o inactivo: respuesta indistinguible

En los datos ficticios del escenario de verificación, 90 corresponde al caso inactivo y 99 al inexistente. Son alternativas de preparación de datos: ambas peticiones tienen exactamente la misma respuesta pública siguiente, sin informar del estado interno.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/90 HTTP/1.1
Host: example.com
Accept: application/json
```

Solicitud alternativa con idéntica respuesta pública:

```http
GET /api/v1/establishments/99 HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "No encontrado",
  "status": 404,
  "detail": "No se ha encontrado el establecimiento solicitado."
}
```

##### Ejemplo 10 · Fallo técnico inesperado

Escenario alternativo de fallo, no un resultado vacío. El diagnóstico interno se tratará conforme a AT-20 y no se incluye en la respuesta.

Solicitud ilustrativa:

```http
GET /api/v1/establishments HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 500 Internal Server Error
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "Error interno del servidor",
  "status": 500,
  "detail": "No ha sido posible completar la consulta por un fallo inesperado."
}
```

##### Ejemplo 11 · Indisponibilidad temporal identificada

Escenario alternativo de indisponibilidad temporal identificada. Retry-After conserva su carácter opcional de API-36; este ejemplo no fija una espera ni una política de reintentos.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/1 HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 503 Service Unavailable
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "Servicio no disponible",
  "status": 503,
  "detail": "El servicio no está disponible temporalmente."
}
```

#### API-47 · Matriz de trazabilidad y cobertura

La matriz recoge **cobertura prevista**, no implementación ni resultados ejecutados. `Completa` significa que el contenido de la prueba indicada está incluido en el alcance previsto; no declara completa la tarea, el requisito R05F02, CU-01 o las interfaces. `Parcial` identifica contenido excluido o una responsabilidad que el incremento no implementa; `Fuera del incremento` no atribuye cobertura.

La referencia funcional es [R05F02](03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos), [CU-01](04_casos_de_uso.md#cu-01--consultar-información-de-la-franquicia-y-establecimientos) y el [inventario de IF-02/IF-03](07_navegacion_e_interfaces.md#32-inventario-del-área-pública--cu-01cu-06). La preparación y persistencia de datos son soporte del recorrido y se distinguen de las dos operaciones públicas de solo consulta.

| Operación o responsabilidad técnica | Requisito / función RFTP | Caso de uso | Interfaz | Tarea RFTP | Pruebas previstas existentes | Cobertura prevista | Observaciones |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Preparación reproducible y persistencia de datos | R05 / R05F02 | CU-01 (soporte) | Sin interfaz; soporte de IF-02/IF-03 | R05F02T01 | R05F02T01P01 | Completa | Almacenar y recuperar los datos principales del establecimiento; responsabilidad de persistencia, no un endpoint administrativo. |
| Preparación de horarios y servicios concretos | R05 / R05F02 | CU-01 (soporte) | Sin interfaz; soporte de IF-03 | R05F02T01 | R05F02T01P02 | Parcial | Horarios descriptivos distintos y servicios del mismo tipo con nombre, descripción y disponibilidad están incluidos; imágenes fuera del incremento. |
| Persistencia del estado activo/inactivo | R05 / R05F02 | CU-01 (soporte) | Sin interfaz; soporte de IF-02/IF-03 | R05F02T01 | R05F02T01P03 | Completa | Distinguir ambos estados en datos preparados; no acredita una operación administrativa de desactivación. |
| Persistencia de coordenadas asociadas | R05 / R05F02 | CU-01 (soporte) | Sin interfaz; soporte de IF-03 | R05F02T01 | R05F02T01P04 | Completa | Coordenadas válidas y asociadas al establecimiento; no incluye obtención de la ubicación del visitante ni cálculo de proximidad. |
| GET /api/v1/establishments | R05 / R05F02 | CU-01 | IF-02 | R05F02T02 | R05F02T02P01 | Completa | Devolver todos los activos; orden y representación según API-43. |
| GET /api/v1/establishments/{id} | R05 / R05F02 | CU-01 | IF-03 | R05F02T02 | R05F02T02P02 | Parcial | Recuperar la información pública del contrato actual; la información completa de R05F02 incluye imágenes excluidas. |
| GET del listado tras cambiar el estado de los datos de prueba | R05 / R05F02 | CU-01 | IF-02 | R05F02T02 | R05F02T02P03 | Parcial | Verificar que el inactivo desaparece usando preparación controlada de datos; el flujo administrativo de desactivación queda fuera. |
| GET de ficha de establecimiento inactivo | R05 / R05F02 | CU-01 | IF-03 | R05F02T02 | R05F02T02P04 | Completa | No ofrecerlo como disponible; 404 indistinguible del inexistente según API-16 y API-45. |
| Listado público React conectado a la API | R05 / R05F02 | CU-01 | IF-02 | R05F02T03 | R05F02T03P01 | Completa | Mostrar establecimientos activos de los datos persistidos. |
| Selección en listado y presentación de ficha | R05 / R05F02 | CU-01 | IF-02/IF-03 | R05F02T03 | R05F02T03P02 | Parcial | Recorrido de IF-02 a IF-03 y campos del contrato; no acredita toda la información de la ficha de R05F02, incluidas sus imágenes. |
| Presentación de horarios, contacto y servicios integrados | R05 / R05F02 | CU-01 | IF-03 | R05F02T03 | R05F02T03P03 | Parcial | Incluye servicios, sus nombres, descripciones y disponibilidades; no incluye imágenes ni crea fichas independientes por servicio. |
| Navegación pública frente a un establecimiento inactivo | R05 / R05F02 | CU-01 | IF-02/IF-03 | R05F02T03 | R05F02T03P04 | Completa | Excluirlo del listado y no presentarlo como disponible al acceder directamente a la ficha. |
| Integración de imágenes: componente de pruebas con cobertura parcial | R05 / R05F02 | CU-01 | IF-02/IF-03 | R05F02T01 y R05F02T03 | Componente de R05F02T01P02 y R05F02T03P03 | Fuera del incremento | La exclusión de imágenes impide atribuir cobertura completa a esas pruebas. |
| Geolocalización y proximidad | R05 / R05F06 | CU-02 | IF-02/IF-03 | R05F06T01–R05F06T04 | Pruebas existentes de R05F06 no asumidas | Fuera del incremento | Consulta manual incluida; localización, distancias y tratamiento de ubicación se reservan a API-B05. |
| Registro, autenticación y funciones privadas | R01/R02 y requisitos del flujo privado | Casos privados según operación | No aplicable a la consulta pública | Tareas de los flujos privados no incluidas | Sin cobertura asignada en este incremento | Fuera del incremento | Las consultas públicas no requieren sesión; no se atribuye cobertura a registro, membresías, créditos, reservas o gestión privada. |

R05F02T02P02 y R05F02T03P02 se clasifican conservadoramente como parciales: recuperar o presentar la información del contrato actual no acredita toda la información pública de R05F02, que también contempla imágenes. R05F02T02P03 distingue el efecto consultable de cambiar el estado en los datos de prueba del flujo administrativo que lo modifica. La fila de imágenes delimita únicamente el componente excluido de las pruebas parciales; no crea una prueba adicional.

Las comprobaciones técnicas complementarias abarcarán estructuras y tipos JSON, cabeceras, validación previa a la consulta, ordenación y desempates, campos null, colecciones vacías, disponibilidad de servicios, códigos de error y ausencia de información sensible. Se relacionan con los contratos y las tareas existentes; no reciben identificadores RFTP nuevos ni se presentan como ejecutadas.

El recorrido de interfaz distinguirá carga, resultados, vacío, validación, recurso no disponible y fallo técnico conforme a [EI-01](07_navegacion_e_interfaces.md#101-ei-01--criterios-comunes-y-responsabilidades) y los estados de consulta del apartado 10 de `07`. Las funciones privadas y la proximidad conservan sus propias condiciones y quedan fuera de este incremento.

Se mantiene **Requisito → Función → Tarea → Prueba → Código → Commit**. **Código y commits de implementación: PENDIENTES** en todas las filas mientras no existan evidencias; los commits de documentación no acreditan implementación ni pruebas de aplicación.

#### API-48 · Datos de prueba y criterios de cierre

Los escenarios mínimos deberán poder prepararse y restablecerse de forma reproducible durante la implementación y las pruebas. Describen características necesarias, sin fijar todos los registros ficticios definitivos ni afirmar que ya estén cargados:

| Escenario mínimo | Comprobación prevista |
| --- | --- |
| Establecimientos activos e inactivos | El listado solo devuelve activos; la ficha inactiva y la inexistente comparten respuesta pública |
| Estado alternativo sin establecimientos activos | `200 OK` y `{"items": []}`; estado vacío de IF-02, distinto de un fallo |
| Campos opcionales informados y ausentes | Todas las propiedades acordadas están presentes; ausencia con `null` |
| Coordenadas válidas asociadas | Ambas coordenadas de los activos son números JSON válidos para los límites del modelo, sin geolocalizar al visitante |
| Varios servicios y tipos diferentes | Un único array `services` con objetos de API-13 y tipos comunes coherentes |
| Varios servicios del mismo tipo, con y sin nombre propio | No imponer unicidad adicional; situar los nombres `null` al final de su tipo |
| Servicios disponibles y no disponibles | Incluir ambos y comunicar el estado; disponibilidad sin efecto sobre orden o inclusión |
| Establecimientos con nombres que difieran por mayúsculas y empates | Comprobar orden por `tradeName` sin distinguir mayúsculas y desempate por `id`, según API-43 |
| Tipos y servicios que permitan comprobar el orden y sus empates | Comprobar API-44, incluidos nombres repetidos y desempate por identificador; no inventar unicidades |
| Identificadores válidos, inexistentes, mal formados y fuera de rango | Comprobar API-19 y API-45 sin conversiones inseguras a `Number` |
| Parámetros de consulta no admitidos | `400` con incidencias de consulta cuando corresponda, sin activar filtros ni paginación |
| Respuestas correctas y errores previstos | Comprobar `200`, `400`, `404`, `500` y `503`, tipos de contenido y cuerpos acordados |

El escenario ilustrativo de API-46 permite preparar tres activos, un caso inactivo y otro inexistente; la colección vacía utiliza un estado alternativo. Se completará con variantes de nombres y empates y con situaciones controladas de fallo durante la verificación futura. No se fija un procedimiento técnico de simulación de fallos ni se ejecutan operaciones administrativas o servicios externos en este documento.

**Criterios de aceptación previstos del recorrido:**

1. React, Express y PostgreSQL intercambian datos realmente persistidos con preparación reproducible; IF-02 permite seleccionar una ficha IF-03 sin requerir autenticación.
2. El listado y el detalle respetan exactamente sus campos, tipos, null, estructuras, servicios, disponibilidad y órdenes confirmados; las colecciones vacías conservan sus arrays y respuestas correctas.
3. La validación y los rechazos de identificadores y consultas respetan API-19 y API-45; la respuesta pública de inexistente e inactivo es indistinguible y no se exponen datos internos sensibles.
4. Los fallos técnicos usan las respuestas y el diagnóstico seguro acordados, sin convertirlos en resultados vacíos ni asumir reintentos seguros de operaciones sensibles.
5. La interfaz diferencia los estados ya definidos en `07` y conserva las exclusiones de imágenes, proximidad, administración y funciones privadas. La cobertura se registra conforme a API-47, sin declarar completo R05F02.

**Preparación y niveles de verificación pendientes de ejecución:**

- Integración HTTP, persistencia y preparación de datos: PostgreSQL 18 real, independiente y aislado de producción, conforme a [AT-17](06_arquitectura.md#92-at-17--estrategia-de-pruebas); Vitest y Supertest según sus responsabilidades. Las consultas simuladas no acreditan persistencia ni restricciones SQL.
- Componentes React: Vitest y React Testing Library comprobarán la presentación y las interacciones observables; estas comprobaciones no sustituyen la integración con PostgreSQL.
- Recorrido E2E: Playwright comprobará el recorrido seleccionado en navegador real; se diferenciará de las pruebas HTTP y de componentes.
- Quedan pendientes configuración, comandos, preparación efectiva de datos, código de aplicación y de pruebas, ejecución, resultados y sus referencias a código y commits. La concreción técnica del cotejamiento y las consultas deberá respetar los órdenes documentados.

**Criterio de cierre documental:** revisar conjuntamente los siete apartados, conservar las decisiones confirmadas, disponer de ejemplos coherentes y de la matriz de cobertura prevista y resolver o delimitar justificadamente los pendientes. El dominio de API-37, los contratos de otros bloques y la configuración o ejecución de implementación y pruebas no equivalen a un pendiente de definición del alcance documental de API-B01.

**Criterio posterior de finalización del incremento implementado:** acreditar los contratos y criterios de aceptación aplicables mediante código y resultados de las pruebas correspondientes, con trazabilidad verificable. El cierre de este documento no declara esas evidencias existentes.

##### Revisión integral y cierre documental de API-B01

**Fecha de revisión documental:** 02/11/2026.

**Resultado:** DEFINIDO DOCUMENTALMENTE para API-B01 y sus siete apartados. La revisión de esta versión contrasta los acuerdos con permisos, R05F02, CU-01, el modelo de establecimientos y servicios, AT-07, AT-08, AT-17 y los estados de IF-02/IF-03. Se han comprobado documentalmente los siguientes puntos:

| Apartado o criterio | Resultado de la revisión |
| --- | --- |
| API-B01.1 · Identidad y nomenclatura | Prefijo, idioma, recursos y propiedades coherentes; identificadores de decisiones conservados |
| API-B01.2 · Tipos y formatos JSON | Identificadores como cadenas decimales, coordenadas numéricas, opcionales presentes y arrays coherentes; no se añaden campos administrativos ni imágenes |
| API-B01.3 · Semántica HTTP | Solo las dos operaciones GET aprobadas en el incremento; códigos, cabeceras y cuerpos de ejemplo correspondientes |
| API-B01.4 · Validación y errores | Códigos del catálogo existente, incidencias path/query, rango sin pérdida de precisión y errores genéricos sin detalles sensibles; dominio de problemas delimitado como pendiente externo |
| API-B01.5 · Consultas de colecciones | Listado con items, sin pagination ni parámetros configurables; orden de establecimientos según API-43 |
| API-B01.6 · Contratos de establecimientos | Resumen y detalle concordantes, un único array services, disponibilidad conservada y orden de servicios según API-44; errores concretados en API-45 |
| API-B01.7 · Trazabilidad y verificación | Ejemplos ilustrativos coherentes y JSON válido; matriz enlazada a las doce pruebas existentes de R05F02T01–T03, con exclusiones y cobertura parcial justificadas |
| Coherencia y alcance | Sin contradicciones sustanciales detectadas con los permisos, datos y comportamiento confirmados; no se declara completa R05F02 ni se incorporan endpoints nuevos |
| Estado de ejecución | Solo se han realizado comprobaciones documentales, de enlaces, formato y contenido de ejemplos; no se acredita aplicación, base de datos, datos de prueba ni pruebas ejecutables implementados o probados |

La distinción de cobertura de API-47 conserva expresamente las partes excluidas de las pruebas: las imágenes y el flujo administrativo no pasan a estar implementados por preparar datos ni por consultar su efecto. Los casos de prueba y criterios de aceptación siguen previstos hasta que exista evidencia real.

| Categoría de pendiente | Delimitación posterior al cierre |
| --- | --- |
| Internos de definición de API-B01 | No se detectan pendientes imprescindibles de definición dentro del alcance confirmado tras esta revisión |
| Otros bloques documentales | En el cierre de API-B01, API-B02–API-B13 quedaron PENDIENTES; su estado actual se consulta en el mapa general. Autenticación y funciones privadas, proximidad, archivos e imágenes y revisión conjunta del resto de contratos se resolverán en sus bloques |
| Dominio de URI de problemas | Sigue pendiente en API-37 seleccionar una referencia estable; el patrón y las reglas ya están confirmados y no impiden este cierre |
| Configuración e implementación | Frontend y backend, DDL y migraciones, preparación efectiva de datos, consultas y cotejamiento compatibles con los órdenes aprobados y demás concreciones de herramientas e infraestructura permanecen pendientes |
| Ejecución y evidencias | Código de pruebas, PostgreSQL 18 aislado efectivamente preparado, pruebas HTTP, componentes y E2E, resultados y referencias a código y commits de implementación permanecen pendientes |

CU-01 conserva menciones previas de diseño de interfaces pendiente. El diseño posterior de `07` y los contratos de `09` concretan esos aspectos sin cambiar su definición funcional; no se interpretan como un pendiente interno de API-B01 ni se altera el caso de uso en esta revisión.

---

**Actualización posterior de B01 — 03/11/2026:** API-157 amplía el resumen público y su ejemplo de listado con coordenadas para proximidad. API-09 pasa de tres a cinco propiedades; API-10 hereda esas coordenadas y conserva el detalle original. La revisión del 02/11/2026 y sus exclusiones describen el primer incremento; el flujo de proximidad y su cobertura prevista se documentan en B05.5. Esta actualización documental no acredita ejecución ni altera los demás acuerdos de B01.

## API-B02 · Usuarios, autenticación y seguridad

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

El bloque desarrolla los contratos de cuentas, sesiones y seguridad dentro del alcance confirmado de [R01 y R02](03_requisitos_rftp.md#2-resumen-de-requisitos), [CU-06](04_casos_de_uso.md#cu-06--registrarse-en-caferacer), [CU-07](04_casos_de_uso.md#cu-07--gestionar-la-sesión-de-usuario), [CU-08](04_casos_de_uso.md#cu-08--consultar-y-modificar-el-perfil-propio) y [CU-24](04_casos_de_uso.md#cu-24--administrar-cuentas-y-roles-de-usuario). Sus interfaces relacionadas son IF-11, IF-12, IF-14 e IF-27 de `07` y el recorrido REC-02.

Se conservan la separación entre cuenta, membresía y rol de [actores y permisos](02_actores_y_permisos.md#1-modelo-general-de-acceso), la tabla `users` y las convenciones de API-B01. AT-07, AT-08, AT-09, AT-14, AT-19 y AT-20 condicionan los contratos; la [arquitectura](06_arquitectura.md) mantiene sus concreciones de configuración, implementación y verificación pendientes. Este desarrollo no incorpora recuperación de contraseñas olvidadas ni modifica los efectos de CU-24.

API-62–API-81 concretan perfil propio, cambios de credenciales, administración y ciclo de vida y seguridad. Las remisiones anteriores de API-52 a API-B02.6 y de API-56, API-60 y API-61 a API-B02.7 quedan desarrolladas en API-68 y API-75–API-81, conservando sus decisiones. API-87 incorpora la protección funcional aprobada de administradores generales. API-B02.8 reúne las concreciones JSON, ejemplos, matriz y escenarios de API-82–API-86; su revisión diferencia definición documental y futuras comprobaciones de AT-21 y AT-17.

### API-B02.1 · Identidad y representaciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-49 · Datos de registro

El registro público exigirá exactamente estos datos funcionales de entrada:

- `name`
- `lastName`
- `phone`
- `email`
- `password`

No aceptará como entrada pública roles, estado administrativo, establecimiento asignado, membresía ni otros campos internos. Se mantienen la validación mediante Zod de AT-08 y el rechazo de propiedades desconocidas de API-32.

#### API-50 · Validación de identidad y contacto

El correo se validará y almacenará sin espacios exteriores. Su comparación seguirá `lower(btrim(usr_email))`, conforme a [5.3.1 del modelo de datos](05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa), sin normalizaciones específicas de proveedores de correo.

El teléfono se representará como cadena, conservando prefijos y caracteres significativos. Los nombres admitirán caracteres Unicode y no podrán quedar en blanco.

Los detalles de longitud y formato no acordados quedan pendientes de concreción justificada; no se fijan límites arbitrarios.

#### API-51 · Política de contraseñas

La longitud será de 15 a 128 caracteres. No se exigirá combinar obligatoriamente mayúsculas, minúsculas, números y símbolos, ni se recortará, normalizará o modificará silenciosamente la contraseña.

El almacenamiento se realizará exclusivamente mediante Argon2id. No se expondrán ni registrarán contraseñas originales o hashes, conforme a [5.5 del modelo](05_modelo_de_datos.md#55-seguridad-y-control-de-acceso-a-los-datos) y AT-20.

La biblioteca y los parámetros concretos de Argon2id se seleccionarán y verificarán durante la implementación, respetando AT-09.

#### API-52 · Representaciones de usuario

Se diferencian tres representaciones:

| Representación | Contenido y finalidad |
| --- | --- |
| `AccountProfile` | Perfil propio con `id`, `name`, `lastName`, `phone` y `email` |
| `SessionUser` | Contexto mínimo de sesión con identificador, nombre, rol administrativo y establecimiento gestionado cuando corresponda |
| `AdminUser` | Información necesaria para administrar cuentas; campos detallados pendientes en API-B02.6 |

Los identificadores seguirán API-05. El rol utilizará los valores técnicos del modelo: ausencia de rol administrativo, o `establishment_manager` o `general_administrator`, sin introducir roles adicionales. Un gestor puede no tener establecimiento asignado; las condiciones para ejercer gestión siguen en [5.3.1 del modelo](05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa) y R02.

Estas representaciones no incluirán contraseñas, hashes, identificadores de sesión, tokens CSRF ni secretos. La respuesta de sesión no equivaldrá a conceder autorización sobre todos los recursos; cada operación privada mantendrá sus comprobaciones en el backend.

### API-B02.2 · Sesiones y CSRF

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-53 · Cookie de sesión

| Elemento | Configuración de producción |
| --- | --- |
| Nombre | `__Host-caferacer.sid` |
| Atributos | `HttpOnly`, `Secure`, `SameSite=Lax` y `Path=/` |
| `Domain` | Sin atributo `Domain` |

React y API compartirán origen conforme a AT-13. El desarrollo local tendrá configuración compatible con su entorno, sin debilitar la configuración de producción.

Se mantienen `express-session`, `connect-pg-simple` y PostgreSQL de [AT-09](06_arquitectura.md#61-at-09--autenticación-y-sesiones-gestionadas-por-el-servidor), sin incorporar JWT ni Redis.

#### API-54 · Obtención del token CSRF

`GET /api/v1/auth/csrf` devolverá `200 OK` con `{"csrfToken":"..."}`. Los puntos suspensivos representan el valor del token, no un token real ni un valor fijo.

Podrá establecer una sesión técnica anónima cuando sea necesario. Esa sesión no concederá autenticación ni permisos; el establecimiento del contexto técnico para CSRF no representará una modificación funcional de negocio por una consulta GET.

El token estará asociado a la sesión y persistido del lado servidor. React lo mantendrá temporalmente en memoria, sin conservarlo en almacenamiento persistente del navegador, conforme a [AT-19](06_arquitectura.md#62-at-19--protección-frente-a-csrf).

#### API-55 · Protección de mutaciones

`POST`, `PUT`, `PATCH` y `DELETE` exigirán la cabecera `X-CSRF-Token`, incluidas las operaciones de registro, login y logout.

El token ausente, inválido o no correspondiente a la sesión producirá `403 Forbidden`. El rechazo se realizará antes de ejecutar efectos funcionales, mediante RFC 9457 y sin exponer tokens ni secretos.

Se conservarán la comprobación de origen y las defensas complementarias confirmadas en AT-19. Las excepciones requerirán justificación expresa y garantías equivalentes.

#### API-56 · Regeneración de sesión

Tras un login correcto se regenerará el identificador de sesión. El token CSRF anterior dejará de ser válido y se emitirá un token asociado a la nueva sesión.

React obtendrá el token actualizado antes de ejecutar nuevas mutaciones y evitará reutilizar estados privados anteriores, conforme a AT-09, AT-14 y AT-19.

La duración de sesiones, la invalidación por cambios de credenciales o administración y la recuperación ante fallos se tratarán en API-B02.7.

#### API-57 · Consulta del estado de autenticación

`GET /api/v1/auth/session` devolverá:

| Situación | Respuesta |
| --- | --- |
| Sesión autenticada y cuenta activa | `200 OK`, `authenticated: true` y `user: SessionUser` |
| Sin sesión autenticada válida | `200 OK`, `authenticated: false` y `user: null` |

`SessionUser` remite a la representación de API-52. No se expondrán motivos internos sensibles ni credenciales. Se impedirán cachés compartidas o persistentes que puedan revelar el contexto de otra identidad, manteniendo las garantías de AT-14.

La autorización seguirá comprobándose en el backend para cada operación privada; consultar el contexto no concede permisos adicionales.

### API-B02.3 · Registro y autenticación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-58 · Registro público

`POST /api/v1/users` recibirá un cuerpo JSON con los cinco campos de API-49 y aplicará la protección CSRF de API-55.

La creación correcta devolverá `201 Created` y una respuesta con el identificador de la nueva cuenta como cadena decimal, conforme a API-05. La cuenta quedará inicialmente activa, sin membresía ni rol administrativo. El registro no iniciará sesión automáticamente.

La cabecera `Location` solo se utilizará si existe una URI de recurso definida para este fin, conforme a API-30. Esta decisión no define un endpoint público de consulta de usuario.

La trazabilidad funcional corresponde a R01F01, CU-06 e IF-11; los errores se concretan en API-61.

#### API-59 · Inicio de sesión

`POST /api/v1/auth/login` recibirá un cuerpo JSON con `email` y `password`, con protección CSRF conforme a API-55.

Con credenciales válidas y cuenta activa devolverá `200 OK` con un objeto que contiene `user: SessionUser`, según API-52. Se establecerá la sesión autenticada y se regenerará su identificador conforme a API-56.

Iniciar sesión no otorgará membresías ni roles. La trazabilidad corresponde a R02F01, R02F03, CU-07 e IF-12; los rechazos seguirán API-61.

#### API-60 · Cierre de sesión

`POST /api/v1/auth/logout` requerirá sesión autenticada y token CSRF válido. Invalidará la sesión del lado servidor y retirará la cookie de sesión.

Devolverá `204 No Content`, sin cuerpo. React descartará el contexto de identidad, el token CSRF anterior y los datos privados temporales, conforme a AT-09 y AT-14.

El tratamiento de sesiones ya caducadas y la recuperación ante errores se concretarán en API-B02.7. La trazabilidad funcional corresponde a R02F02, CU-07 y la acción integrada de cierre de sesión de `07`.

#### API-61 · Errores de registro y autenticación

Todas las respuestas de error seguirán RFC 9457 y las convenciones generales de API-B01.4:

| Situación | Respuesta |
| --- | --- |
| Datos del cuerpo JSON que incumplen el contrato | `422 Unprocessable Content` |
| Correo duplicado durante el registro | `409 Conflict` |
| Credenciales incorrectas, correo inexistente o cuenta desactivada durante el login | El mismo `401 Unauthorized` y el mismo mensaje público genérico |
| Token CSRF rechazado | `403 Forbidden` |

La distinción entre un JSON malformado y los datos inválidos de un cuerpo JSON interpretable conserva la semántica de API-22; no se cambia el `400 Bad Request` previsto para el primer caso.

El backend seguirá diferenciando internamente los motivos del rechazo, comprobando el estado de cuenta y aplicando el diagnóstico seguro de AT-20. El login no revelará si un correo existe, si la contraseña es incorrecta o si la cuenta está desactivada.

**Ejemplo de mensaje público compatible:** «No se ha podido iniciar sesión con los datos facilitados».

El conflicto explícito por correo duplicado en el registro permanece confirmado. Sus mitigaciones frente a abusos y enumeración se abordarán en API-B02.7.

Esta decisión concreta la presentación de [IF-12 en 8.4 de navegación e interfaces](07_navegacion_e_interfaces.md#84-familia-4--registro-y-autenticación). La diferenciación funcional de cuentas desactivadas en operaciones privadas, los estados de sesión expirada y acceso denegado y los efectos de CU-24 se conservan. R02 y CU-07 mantienen sus restricciones funcionales: credenciales válidas y cuenta activa para autenticarse, y bloqueo de operaciones privadas de cuentas desactivadas incluso con sesión previa.

### API-B02.4 · Perfil propio

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

La referencia funcional es R01F02–R01F03, CU-08 e IF-14. Se conserva `AccountProfile` de API-52.

#### API-62 · Consulta del perfil propio

`GET /api/v1/users/me` requerirá sesión autenticada y cuenta activa. Devolverá `200 OK` con `AccountProfile`.

El usuario se identificará mediante la sesión del servidor, no mediante un identificador de usuario enviado por el cliente. La ausencia de autenticación válida producirá `401 Unauthorized`; no se expondrá información privada de otros usuarios.

#### API-63 · Edición del perfil propio

`PATCH /api/v1/users/me` permitirá modificar exclusivamente `name`, `lastName` y `phone`. Admitirá actualizaciones parciales con al menos una propiedad, aplicando un esquema estricto y las convenciones de API-B01.

Una modificación correcta devolverá `200 OK` con el `AccountProfile` actualizado. Esta operación no permitirá modificar correo, contraseña, rol, estado administrativo, asignación, membresía ni créditos.

#### API-64 · Validación y protección del perfil

Los campos editables cumplirán API-50 y no admitirán valores `null`. Las propiedades desconocidas o no autorizadas serán rechazadas. Los datos JSON inválidos según el contrato producirán `422 Unprocessable Content`, conservando la distinción de API-22 para JSON malformado.

Las mutaciones exigirán sesión válida y protección CSRF conforme a API-55. Las respuestas personales no se conservarán en cachés compartidas; API-81 concreta la cabecera aplicable. Se utilizarán las convenciones de errores RFC 9457.

### API-B02.5 · Cambio de correo y contraseña

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Las operaciones específicas de credenciales se separan de la edición ordinaria de perfil. Su trazabilidad corresponde a R01F03–R01F04, CU-08 e IF-14. La recuperación de una contraseña olvidada mantiene su situación pendiente de decisión según R01 y no forma parte de estas operaciones.

#### API-65 · Cambio de correo electrónico

`POST /api/v1/users/me/email-change` recibirá un cuerpo JSON con:

| Propiedad | Contenido |
| --- | --- |
| `currentPassword` | Contraseña actual |
| `newEmail` | Nuevo correo electrónico |

Exigirá autenticación y CSRF, comprobará la contraseña actual y validará el nuevo correo conforme a API-50. Su unicidad se garantizará mediante las restricciones reales de PostgreSQL, además de las comprobaciones de aplicación, conforme a [5.3.1 del modelo](05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa). No requerirá confirmación mediante correo electrónico.

Devolverá `200 OK` con el `AccountProfile` actualizado. Tras completar correctamente el cambio se aplicará la invalidación de sesiones de API-76, incluida la sesión actual; devolver el perfil actualizado no mantendrá autenticada esa sesión.

#### API-66 · Cambio de contraseña

`POST /api/v1/users/me/password-change` recibirá un cuerpo JSON con:

| Propiedad | Contenido |
| --- | --- |
| `currentPassword` | Contraseña actual |
| `newPassword` | Nueva contraseña |

Exigirá autenticación y CSRF, verificará la contraseña actual y validará la nueva conforme a API-51. Almacenará el nuevo hash Argon2id sin conservar la contraseña original.

Una modificación correcta devolverá `204 No Content`, sin cuerpo, y aplicará API-76 tras completar correctamente el cambio.

#### API-67 · Errores y garantías de cambio de credenciales

| Situación | Respuesta |
| --- | --- |
| Contraseña actual incorrecta | `403 Forbidden` |
| Datos de entrada inválidos según el contrato | `422 Unprocessable Content` |
| Correo duplicado | `409 Conflict` |
| Ausencia de autenticación válida | `401 Unauthorized` |
| Token CSRF inválido | `403 Forbidden`, con tratamiento específico y seguro conforme a API-55 y API-79 |

Se conserva API-22 para distinguir JSON malformado de datos inválidos. Las respuestas seguirán RFC 9457 y no expondrán contraseñas, hashes ni secretos.

Estas operaciones no se reintentarán automáticamente ante resultados inciertos, conforme a AT-14 y AT-21; la recuperación controlada se desarrolla en API-79.

### API-B02.6 · Administración de cuentas y roles

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

La referencia funcional es R01F05, R02F03–R02F04, CU-24 e IF-27, con los efectos de [R10F05T02](03_requisitos_rftp.md#r10f05t02--gestionar-las-reservas-al-desactivar-una-cuenta). API-74 recoge las condiciones comunes de autorización y errores de estas operaciones.

#### API-68 · Representación administrativa de usuario

`AdminUser` contendrá exclusivamente las siguientes propiedades:

| Propiedad | Tipo JSON |
| --- | --- |
| `id` | string decimal, conforme a API-05 |
| `name` | string |
| `lastName` | string |
| `phone` | string |
| `email` | string |
| `active` | boolean |
| `administrativeRole` | `establishment_manager`, `general_administrator` o null |
| `managedEstablishmentId` | string decimal, conforme a API-05, o null |

Las dos últimas propiedades admitirán `null` conforme al modelo de datos y conservarán su presencia según API-11. Se respetan los roles y asignaciones de [D04 y 5.3.1 del modelo](05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa).

No incluirá contraseñas, hashes, tokens ni información de membresía o créditos ajena a este contrato.

#### API-69 · Listado administrativo de usuarios

`GET /api/v1/admin/users` será exclusivo del administrador general y devolverá una colección paginada de `AdminUser`, con `items` y `pagination` conforme a API-42.

Admitirá `page` y `pageSize` según API-41: página inicial `1`, valores predeterminados `page=1` y `pageSize=20`, y tamaño máximo `pageSize=100`. Se mantienen sus validaciones de enteros positivos. El orden será determinista por `id` ascendente.

Este contrato inicial no admitirá filtros ni búsqueda configurable adicionales. La ordenación queda fijada por el contrato, sin añadir parámetros arbitrarios de consulta.

#### API-70 · Detalle administrativo de usuario

`GET /api/v1/admin/users/{id}` será exclusivo del administrador general. Devolverá `200 OK` con `AdminUser`.

Los identificadores seguirán API-19. Un usuario inexistente producirá `404 Not Found`.

#### API-71 · Activación y desactivación

Se definen estas operaciones exclusivas del administrador general:

- `POST /api/v1/admin/users/{id}/activate`
- `POST /api/v1/admin/users/{id}/deactivate`

Una operación correcta devolverá `200 OK` con `AdminUser`. Solicitar el estado que ya tiene la cuenta producirá `409 Conflict`, sin repetir efectos.

No se eliminarán físicamente cuentas ni históricos. La desactivación deberá ejecutar los efectos completos de API-73.

#### API-72 · Rol y asignación administrativa

`PATCH /api/v1/admin/users/{id}/administration` será exclusivo del administrador general. Recibirá conjuntamente `administrativeRole` y `managedEstablishmentId`, admitiendo los valores `null` autorizados.

El cambio de rol y asignación será atómico y respetará D04: un único rol administrativo y, como máximo, un establecimiento asignado al gestor. El rol utilizará los valores de API-68; un administrador general no tendrá asignación de establecimiento y una cuenta sin rol tampoco podrá tenerla, conforme a [5.3.1 del modelo](05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa). Un gestor podrá quedar temporalmente sin asignación, pero no ejercerá gestión local mientras carezca de ella. Se mantiene que un establecimiento admite varios gestores.

Devolverá `200 OK` con `AdminUser` actualizado. Los permisos posteriores se basarán en los valores actuales del servidor y el cambio de rol o asignación aplicará API-77.

#### API-73 · Efectos de la desactivación

La desactivación de una cuenta:

- Impedirá inmediatamente sus operaciones privadas.
- Conservará la cuenta, sus datos y sus históricos.
- Cancelará sus reservas futuras confirmadas.
- Devolverá los créditos efectivamente consumidos por esas reservas.
- Aplicará las operaciones implicadas de manera transaccional: confirmación o reversión conjunta.
- Conservará la trazabilidad funcional obligatoria de R12.
- Invalidará las sesiones conforme a API-77.

La reactivación no restaurará automáticamente reservas canceladas. Se conservan las garantías de [5.4.10 del modelo](05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones) y AT-21: no se simplifica la desactivación a cambiar un indicador ni se permiten efectos funcionales parciales.

Esta operación depende de API-B04 para créditos y devoluciones, API-B09 para reservas y cancelaciones y API-B12 para la trazabilidad funcional. Esos bloques permanecen pendientes de sus contratos completos; estas dependencias no los desarrollan ni anticipan sus endpoints. La coordinación con nuevas reservas y la auditoría obligatoria mantendrá las garantías del modelo, incluida la confirmación o reversión conjunta y la prevención de devoluciones duplicadas.

#### API-74 · Autorización y errores administrativos

Todas las operaciones administrativas de cuentas y roles exigirán cuenta activa y rol `general_administrator`. Las mutaciones mantendrán la protección CSRF de API-55.

| Situación | Respuesta |
| --- | --- |
| Sin autenticación válida | `401 Unauthorized` |
| Rol insuficiente | `403 Forbidden` |
| Usuario inexistente | `404 Not Found` |
| Datos incorrectos según el contrato | `422 Unprocessable Content`, según API-22 |
| Conflicto con la regla concreta | `409 Conflict`, según API-22; incluye el estado ya aplicado de API-71 |

Se aplicará validación estricta con Zod y autorización efectiva en el backend, sin confiar en identificadores, roles o permisos proporcionados por el cliente como autoridad. Se mantienen API-19 para identificadores de ruta y API-38/API-41 para parámetros de consulta; sus errores `400` no se convierten en errores de cuerpo `422`.

Las respuestas de error seguirán RFC 9457. Los errores de acceso y recuperación se aplicarán según API-78 y API-79.

La protección de administradores generales queda confirmada en [API-87](#api-87--protección-de-administradores-generales), que completa estas operaciones sin alterar sus restantes condiciones.

#### API-87 · Protección de administradores generales

Esta decisión funcional confirmada completa los contratos de API-B02.6 y la [administración general de cuentas](02_actores_y_permisos.md#62-usuarios):

1. Un administrador general no podrá desactivar su propia cuenta mediante una operación administrativa.
2. Tampoco podrá retirarse o sustituirse a sí mismo el rol `general_administrator`.
3. Estas operaciones sobre una cuenta con rol de administrador general únicamente podrán realizarlas otro administrador general activo, distinto del usuario afectado.
4. CafeRacer deberá conservar siempre al menos un administrador general activo tras cualquier operación administrativa.
5. Las comprobaciones garantizarán ese resultado incluso ante operaciones concurrentes, con protección transaccional adecuada según AT-21.
6. El rechazo por incumplir esta protección producirá `409 Conflict`, con respuesta RFC 9457.
7. No se eliminarán físicamente cuentas ni históricos.
8. La restricción no impedirá actualizar el perfil ordinario ni cambiar la contraseña mediante los procedimientos personales autorizados.

Con un único administrador A, se rechazan su desactivación propia y la retirada propia del rol. Con dos administradores activos A y B, A puede desactivar o retirar el rol de B conservando su propio estado y rol. Si intentan desactivarse mutuamente de forma concurrente, no podrán finalizar ambas operaciones dejando cero administradores activos; no se fija cuál debe prevalecer.

Una modificación rechazada no producirá efectos parciales, invalidaciones indebidas de sesión ni registros de operación completada. La protección se vincula a R01F05T02 y R02F04T02 y a CU-24, sin nuevos identificadores RFTP ni cambios en el modelo relacional. El mecanismo transaccional concreto sigue pendiente de implementación y verificación.

La preparación del primer administrador general queda pendiente de concretar mediante un procedimiento inicial seguro; el registro público no permitirá asignar roles administrativos.

### API-B02.7 · Ciclo de vida, seguridad y recuperación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado concreta las remisiones de API-56, API-60 y API-61 sin alterar sus decisiones ni incorporar recuperación de contraseñas olvidadas.

#### API-75 · Duración y persistencia de sesión

| Límite | Política confirmada |
| --- | --- |
| Inactividad máxima | **14 días** |
| Duración absoluta máxima | **30 días desde la autenticación** |

La actividad real del usuario autenticado podrá renovar el plazo de inactividad. Las peticiones automáticas de React en segundo plano no prolongarán por sí solas ese plazo. Alcanzar cualquiera de los límites exigirá autenticarse nuevamente.

La sesión será persistente al cerrar y reabrir el navegador mientras no haya expirado ni sido invalidada. Los límites se comprobarán del lado servidor, sin depender únicamente de la cookie o de React. La duración absoluta no se reiniciará mediante una simple renovación técnica de la sesión.

La implementación distinguirá la duración de la cookie, el plazo de inactividad y el límite absoluto. Su coordinación efectiva deberá ser verificable, con una solución proporcionada al proyecto; la concreción técnica no acredita mecanismos configurados ni ejecutados.

#### API-76 · Invalidación por cambios de credenciales

Tras un cambio correcto de correo o contraseña se invalidarán las sesiones autenticadas de esa cuenta, incluida la sesión actual. Se requerirá un nuevo inicio de sesión.

La invalidación se aplicará sobre almacenamiento compartido del servidor, no únicamente sobre el estado de React. La integración concreta con `connect-pg-simple` deberá verificarse antes de implementar.

#### API-77 · Invalidación por cambios administrativos

Desactivar una cuenta o cambiar su rol o establecimiento asignado invalidará sus sesiones. Se requerirá nueva autenticación para obtener un nuevo contexto.

El backend seguirá comprobando estado y permisos actuales en cada petición protegida, incluso antes de que concluya cualquier limpieza técnica de sesiones. No se considerará suficiente ocultar acciones en React.

#### API-78 · Errores de acceso y autorización

| Código | Aplicación |
| --- | --- |
| `401 Unauthorized` | Ausencia, expiración o pérdida de autenticación válida |
| `403 Forbidden` | Usuario autenticado sin autorización suficiente o rechazo CSRF |
| `404 Not Found` | Podrá utilizarse cuando corresponda para no revelar la existencia de recursos protegidos |

Los mensajes serán seguros según el contexto y seguirán RFC 9457. El login conservará la respuesta genérica de API-61: el estado funcional de cuenta desactivada no obliga a revelar ese motivo al iniciar sesión.

La consulta informativa de estado de autenticación conserva las respuestas `200 OK` de API-57; no se convierte en una operación privada que exija una sesión previa.

#### API-79 · Recuperación controlada

Ante expiración de sesión o rechazo CSRF, React descartará los datos privados que ya no deban conservarse y recuperará de manera controlada el contexto de sesión o el token cuando corresponda.

No repetirá automáticamente mutaciones sensibles cuyo resultado sea incierto. Las operaciones sensibles deberán solicitarse de nuevo expresamente. Una respuesta de error no implicará por sí sola que una operación anterior no haya producido efectos.

Se mantendrán AT-14, AT-19 y AT-21, diferenciando la recuperación del contexto de la repetición de una operación funcional.

#### API-80 · Limitación de solicitudes

Registro e inicio de sesión tendrán controles de limitación de solicitudes. Se considerarán criterios independientes por origen y por cuenta o correo de destino cuando corresponda.

Los excesos producirán `429 Too Many Requests`. Los mensajes no permitirán descubrir si una cuenta existe o está desactivada; el rechazo de autenticación mantiene API-61 y el conflicto por correo duplicado del registro sigue confirmado.

Los umbrales concretos, ventanas temporales y mecanismo compartido se definirán y verificarán al implementar. No se incorpora CAPTCHA como requisito inicial ni se presume un proveedor externo adicional.

#### API-81 · Caché y protección de datos sensibles

Las respuestas con información de sesión, token CSRF, perfiles y datos administrativos utilizarán `Cache-Control: no-store`.

Se prohíbe registrar en logs técnicos o auditoría funcional:

- Contraseñas originales.
- Hashes de contraseña.
- Identificadores o cookies de sesión.
- Tokens CSRF.
- Secretos de autenticación.

El diagnóstico técnico seguirá AT-20, con minimización de información sensible, manteniendo su separación de la auditoría funcional.

#### Concreciones técnicas pendientes de implementación

- Configurar y comprobar la persistencia de la cookie y del almacenamiento de sesiones, la coordinación de los dos límites temporales y la identificación de actividad real frente a peticiones automáticas, sin fijar aquí un protocolo adicional.
- Verificar la integración compartida de invalidación por credenciales y cambios administrativos con `connect-pg-simple`, y materializar la recuperación y limpieza segura en React.
- Concretar umbrales, ventanas y mecanismo compartido de limitación de solicitudes, además de configurar y comprobar cabeceras de caché y exclusión de secretos en logs y auditoría.
- Implementar y verificar la coordinación transaccional de cuentas, reservas, créditos y trazabilidad según el modelo y AT-21. El orden global de bloqueos conserva su estado de propuesta pendiente de validación.
- Preparar las herramientas y entornos y ejecutar las pruebas pertinentes según AT-17, con PostgreSQL 18 aislado cuando corresponda. API-B02.8 recoge la definición documental de trazabilidad y verificación; no existen aquí evidencias de implementación ni resultados de pruebas ejecutadas.

### API-B02.8 · Trazabilidad y verificación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado completa representaciones, ejemplos, trazabilidad y criterios de revisión de B02. Solo documenta contratos y verificaciones previstas; no acredita código ni pruebas ejecutadas.

#### API-82 · Representaciones JSON definitivas

`SessionUser` contendrá exactamente estas propiedades, presentes también cuando su valor sea `null`:

| Propiedad | Tipo JSON |
| --- | --- |
| `id` | string decimal BIGINT, conforme a API-05 |
| `name` | string con el nombre del usuario |
| `administrativeRole` | `establishment_manager`, `general_administrator` o null |
| `managedEstablishmentId` | string decimal BIGINT o null |

La ausencia de rol o asignación se representará expresamente mediante `null`, respetando D04 y las restricciones del modelo. Se conservan sin campos adicionales `AccountProfile` de API-52 y `AdminUser` de API-68.

La creación correcta de `POST /api/v1/users` devolverá `201 Created` con un objeto que contiene únicamente `id`; `{"id":"25"}` es un ejemplo ilustrativo. No presupone login automático ni un endpoint público de consulta de cuentas. El login conserva el objeto con `user: SessionUser`; el estado de sesión conserva `authenticated` y `user` de API-57.

No se expondrán credenciales, hashes, identificadores de sesión, tokens ni datos administrativos adicionales en estas representaciones. La entrega del token CSRF y la cookie conservan sus canales específicos de API-53 y API-54.

#### API-83 · Ejemplos HTTP completos

Todos los datos, contraseñas, cookies y tokens siguientes son **ficticios e ilustrativos**; no son secretos reales, registros cargados ni respuestas obtenidas mediante ejecución. `example.com` no fija un dominio real de despliegue ni el dominio de problemas de API-37. Los valores de sesión se muestran solo para explicar el intercambio por cookie, no como campos de las representaciones JSON.

Los ejemplos iniciales enlazan CSRF anónimo, registro y login de Eva. Los demás declaran variantes independientes: no se reutiliza como válida una sesión invalidada por cambio de credenciales o administración. Los contextos autenticados de cada variante deberán prepararse de nuevo. Las cookies de producción son HttpOnly, Secure, SameSite=Lax, Path=/ y sin Domain; Expires ilustra persistencia sin cerrar su configuración técnica ni reiniciar el límite absoluto. No se fijan otras cabeceras de transporte.

##### Ejemplo B02-01 · CSRF inicial

Inicio del escenario público: la sesión técnica anónima no autentica ni concede permisos. La fecha Expires solo ilustra una cookie persistente; no fija su coordinación definitiva con los límites de API-75.

Solicitud ilustrativa:

```http
GET /api/v1/auth/csrf HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store
Set-Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=Mon, 16 Nov 2026 12:00:00 GMT

{
  "csrfToken": "csrf-anonimo-ilustrativo"
}
```

##### Ejemplo B02-02 · Estado de sesión anónima

La cookie técnica del ejemplo anterior no representa una identidad autenticada.

Solicitud ilustrativa:

```http
GET /api/v1/auth/session HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "authenticated": false,
  "user": null
}
```

##### Ejemplo B02-03 · Registro público

Escenario de alta: el correo está disponible y la cuenta ficticia recibe el identificador 25. La sesión sigue sin autenticar; no se inventa una URI pública de cuenta ni una cabecera Location.

Solicitud ilustrativa:

```http
POST /api/v1/users HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000025",
  "email": "eva@example.com",
  "password": "Clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "25"
}
```

##### Ejemplo B02-04 · Inicio de sesión y regeneración

Tras el alta, las credenciales válidas de Eva establecen una sesión autenticada con identificador distinto. El token anónimo deja de ser válido. La respuesta de login contiene únicamente user; el token nuevo se obtiene en el ejemplo siguiente.

Solicitud ilustrativa:

```http
POST /api/v1/auth/login HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "email": "eva@example.com",
  "password": "Clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store
Set-Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=Mon, 16 Nov 2026 12:05:00 GMT

{
  "user": {
    "id": "25",
    "name": "Eva",
    "administrativeRole": null,
    "managedEstablishmentId": null
  }
}
```

##### Ejemplo B02-05 · CSRF tras autenticarse

Petición posterior al login, usando la cookie regenerada. React sustituye el token anterior por este valor antes de otra mutación. No se añade un token a SessionUser.

Solicitud ilustrativa:

```http
GET /api/v1/auth/csrf HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "csrfToken": "csrf-eva-nuevo-ilustrativo"
}
```

##### Ejemplo B02-06 · Estado de sesión autenticada

El servidor confirma identidad y cuenta activa; esta respuesta no concede permisos administrativos ni membresía.

Solicitud ilustrativa:

```http
GET /api/v1/auth/session HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "authenticated": true,
  "user": {
    "id": "25",
    "name": "Eva",
    "administrativeRole": null,
    "managedEstablishmentId": null
  }
}
```

##### Ejemplo B02-07 · Consulta del perfil propio

Escenario autenticado de Eva; la identidad procede de su sesión, sin identificador de otro usuario en la solicitud.

Solicitud ilustrativa:

```http
GET /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "25",
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000025",
  "email": "eva@example.com"
}
```

##### Ejemplo B02-08 · Edición parcial del perfil

Variante independiente del perfil base: solo cambia phone y se devuelve AccountProfile completo.

Solicitud ilustrativa:

```http
PATCH /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
Content-Type: application/json

{
  "phone": "+34910000055"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "25",
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000055",
  "email": "eva@example.com"
}
```

##### Ejemplo B02-09 · Cambio de correo

Variante independiente con contraseña actual válida y correo disponible. Tras el éxito se invalidan todas las sesiones de Eva, incluida la actual; devolver el perfil no mantiene la autenticación.

Solicitud ilustrativa:

```http
POST /api/v1/users/me/email-change HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
Content-Type: application/json

{
  "currentPassword": "Clave ficticia de ejemplo 2026",
  "newEmail": "eva.nuevo@example.com"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "25",
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000025",
  "email": "eva.nuevo@example.com"
}
```

##### Ejemplo B02-10 · Cambio de contraseña

Otra variante autenticada del perfil base, no continuación con la sesión invalidada del ejemplo anterior. Tras el éxito se invalidan todas sus sesiones y se requiere nuevo login.

Solicitud ilustrativa:

```http
POST /api/v1/users/me/password-change HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
Content-Type: application/json

{
  "currentPassword": "Clave ficticia de ejemplo 2026",
  "newPassword": "Otra clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 204 No Content
Cache-Control: no-store
```

##### Ejemplo B02-11 · Listado administrativo paginado

Escenario administrativo independiente: Ana (1) y Bruno (2) son administradores generales activos; Eva (25) está activa y Noa (26) inactiva. Noa no tiene reservas futuras en esta variante. El orden numérico por id es ascendente, con pageSize solicitado 20 y sin siguiente página.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users?page=1&pageSize=20 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "1",
      "name": "Ana",
      "lastName": "Vega",
      "phone": "+34910000001",
      "email": "ana@example.com",
      "active": true,
      "administrativeRole": "general_administrator",
      "managedEstablishmentId": null
    },
    {
      "id": "2",
      "name": "Bruno",
      "lastName": "Lago",
      "phone": "+34910000002",
      "email": "bruno@example.com",
      "active": true,
      "administrativeRole": "general_administrator",
      "managedEstablishmentId": null
    },
    {
      "id": "25",
      "name": "Eva",
      "lastName": "Ríos",
      "phone": "+34910000025",
      "email": "eva@example.com",
      "active": true,
      "administrativeRole": null,
      "managedEstablishmentId": null
    },
    {
      "id": "26",
      "name": "Noa",
      "lastName": "Soto",
      "phone": "+34910000026",
      "email": "noa@example.com",
      "active": false,
      "administrativeRole": null,
      "managedEstablishmentId": null
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

##### Ejemplo B02-12 · Detalle administrativo

Ana consulta la misma cuenta 26 inactiva del escenario administrativo.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users/26 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "26",
  "name": "Noa",
  "lastName": "Soto",
  "phone": "+34910000026",
  "email": "noa@example.com",
  "active": false,
  "administrativeRole": null,
  "managedEstablishmentId": null
}
```

##### Ejemplo B02-13 · Activación de cuenta

Variante administrativa que parte de Noa inactiva. Se devuelve el nuevo estado sin restaurar reservas canceladas.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/26/activate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-ana-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "26",
  "name": "Noa",
  "lastName": "Soto",
  "phone": "+34910000026",
  "email": "noa@example.com",
  "active": true,
  "administrativeRole": null,
  "managedEstablishmentId": null
}
```

##### Ejemplo B02-14 · Desactivación de cuenta

Variante que parte de Noa activa y sin reservas futuras. La respuesta solo representa la cuenta; si existiesen reservas futuras, el éxito exigiría también todos los efectos de API-73, no demostrados por este ejemplo.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/26/deactivate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-ana-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "26",
  "name": "Noa",
  "lastName": "Soto",
  "phone": "+34910000026",
  "email": "noa@example.com",
  "active": false,
  "administrativeRole": null,
  "managedEstablishmentId": null
}
```

##### Ejemplo B02-15 · Cambio de rol y asignación

Variante que parte de Noa activa y sin rol. Ana la asigna como gestora del establecimiento ficticio 10, que existe. Se envían ambas propiedades, el cambio es atómico y se invalidan las sesiones afectadas según API-77.

Solicitud ilustrativa:

```http
PATCH /api/v1/admin/users/26/administration HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-ana-ilustrativo
Content-Type: application/json

{
  "administrativeRole": "establishment_manager",
  "managedEstablishmentId": "10"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "26",
  "name": "Noa",
  "lastName": "Soto",
  "phone": "+34910000026",
  "email": "noa@example.com",
  "active": true,
  "administrativeRole": "establishment_manager",
  "managedEstablishmentId": "10"
}
```

##### Ejemplo B02-16 · Cierre de sesión

Escenario autenticado de Eva independiente de los cambios de credenciales. La sesión se invalida en el servidor; React descarta identidad, token y datos privados. La respuesta termina en las cabeceras, sin JSON ni cuerpo.

Solicitud ilustrativa:

```http
POST /api/v1/auth/logout HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 204 No Content
Cache-Control: no-store
Set-Cookie: __Host-caferacer.sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0
```

##### Ejemplo B02-17 · Validación del cuerpo: 422

Se rechaza null en un campo editable. La sesión y el token son válidos; no se modifica el perfil.

Solicitud ilustrativa:

```http
PATCH /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
Content-Type: application/json

{
  "name": null
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Datos no válidos",
  "status": 422,
  "detail": "Los datos enviados no cumplen el contrato.",
  "errors": [
    {
      "source": "body",
      "field": "/name",
      "code": "invalid_type",
      "detail": "El nombre debe ser una cadena y no admite null."
    }
  ]
}
```

##### Ejemplo B02-18 · Correo duplicado: 409

Escenario alternativo de registro: `eva@example.com` ya pertenece a una cuenta. El conflicto explícito de API-61 permanece confirmado, con mitigaciones de API-80.

Solicitud ilustrativa:

```http
POST /api/v1/users HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000025",
  "email": "eva@example.com",
  "password": "Clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "No se puede registrar una cuenta con el correo facilitado."
}
```

##### Ejemplo B02-19 · Login rechazado: 401 genérico

Esta petición representa una contraseña incorrecta. Las variantes con correo inexistente o cuenta desactivada devolverán exactamente el mismo código, cabeceras y cuerpo público; los motivos solo se diferencian internamente de forma segura.

Solicitud ilustrativa:

```http
POST /api/v1/auth/login HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "email": "eva@example.com",
  "password": "Contraseña ficticia incorrecta"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No autorizado",
  "status": 401,
  "detail": "No se ha podido iniciar sesión con los datos facilitados."
}
```

##### Ejemplo B02-20 · Acceso privado sin autenticación: 401

No se envía una cookie autenticada. El mensaje no expone información privada.

Solicitud ilustrativa:

```http
GET /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No autorizado",
  "status": 401,
  "detail": "Es necesario iniciar sesión para acceder a este recurso."
}
```

##### Ejemplo B02-21 · Permisos insuficientes: 403

Eva está autenticada y activa, pero no tiene rol administrativo.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Acceso denegado",
  "status": 403,
  "detail": "No dispone de autorización para esta operación."
}
```

##### Ejemplo B02-22 · Rechazo CSRF: 403

Se aporta un token ficticio incorrecto; la variante con token ausente o de otra sesión también se rechaza antes de efectos funcionales. El problema identifica con seguridad el contexto CSRF sin revelar el valor esperado. No se fija un código técnico nuevo ni una URI de problema definitiva.

Solicitud ilustrativa:

```http
PATCH /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-incorrecto-ilustrativo
Content-Type: application/json

{
  "phone": "+34910000055"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Verificación de seguridad rechazada",
  "status": 403,
  "detail": "La comprobación CSRF ha fallado. Recupere el contexto de seguridad antes de solicitar de nuevo la operación."
}
```

##### Ejemplo B02-23 · Cuenta inexistente: 404

Ana está autorizada y el identificador 999 es válido, pero no existe en este escenario.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users/999 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No encontrado",
  "status": 404,
  "detail": "No se ha encontrado la cuenta solicitada."
}
```

##### Ejemplo B02-24 · Limitación de solicitudes: 429

Variante de login con límites superados. No se fija un umbral, ventana o espera Retry-After ni se revela si el correo existe.

Solicitud ilustrativa:

```http
POST /api/v1/auth/login HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "email": "eva@example.com",
  "password": "Clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Demasiadas solicitudes",
  "status": 429,
  "detail": "Se ha superado el límite de solicitudes. Inténtelo de nuevo más tarde."
}
```

##### Ejemplo B02-25 · Protección de administradores: 409

Ana intenta desactivar su propia cuenta. Se rechaza tanto si es la única administradora como si hay otros. No cambian cuenta, reservas, créditos ni sesiones y no se registra una operación completada. Retirarse o sustituirse el rol genera el mismo tipo de conflicto de API-87, no un éxito parcial.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/1/deactivate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-ana-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "La operación incumple la protección de administradores generales."
}
```

#### API-84 · Matriz de trazabilidad

La matriz relaciona contenido del contrato con **cobertura prevista**, no resultados. `Completa` significa que el contenido de las pruebas citadas está dentro de B02; no declara completa toda la tarea, requisito o aplicación. `Parcial` delimita componentes pendientes o responsabilidades compartidas; `Fuera del alcance` no atribuye cobertura funcional al bloque. Los rangos P01–P04, por ejemplo, remiten exclusivamente a las pruebas existentes de la misma tarea.

| Operación o responsabilidad | Requisito / función / tarea RFTP | Pruebas previstas existentes | Caso de uso / interfaz | Entidades y arquitectura | Cobertura prevista | Límites |
| --- | --- | --- | --- | --- | --- | --- |
| Persistencia de identidad y hash; registro | R01 / R01F01 / [R01F01T01](03_requisitos_rftp.md#r01f01t01--definir-la-persistencia-de-las-cuentas-de-usuario) | R01F01T01P01–P04 | CU-06 / IF-11 | users; AT-08/AT-09 | Completa | Datos obligatorios, estado activo, unicidad real y contraseña segura; no equivale a consultar el perfil. |
| POST users: validación y alta | R01 / R01F01 / [R01F01T02](03_requisitos_rftp.md#r01f01t02--implementar-la-lógica-de-registro) | R01F01T02P01–P04 | CU-06 / IF-11 | users; AT-07–AT-09 | Completa | Alta, ausencias, formato y duplicados; no acepta propiedades administrativas. |
| Formulario de registro | R01 / R01F01 / [R01F01T03](03_requisitos_rftp.md#r01f01t03--implementar-la-interfaz-de-registro) | R01F01T03P01–P03 | CU-06 / IF-11 | users; AT-14 | Completa | Campos, resultado y validación; sin login automático. |
| GET users/me y perfil visible | R01 / R01F02 / [R01F02T01](03_requisitos_rftp.md#r01f02t01--implementar-la-consulta-de-los-datos-del-perfil) | R01F02T01P01–P02 | CU-08 / IF-14 | users; AT-09/AT-14 | Completa | Identidad del servidor y minimización de datos. |
| Consulta del perfil en React | R01 / R01F02 / [R01F02T02](03_requisitos_rftp.md#r01f02t02--implementar-la-interfaz-del-perfil) | R01F02T02P01–P02 | CU-08 / IF-14 | users; AT-14 | Completa | Datos propios coincidentes con persistencia. |
| PATCH users/me | R01 / R01F03 / [R01F03T01](03_requisitos_rftp.md#r01f03t01--implementar-la-modificación-de-los-datos-generales-del-perfil) | R01F03T01P01–P03 | CU-08 / IF-14 | users; AT-08/AT-19 | Completa | Nombre, apellidos y teléfono; rechazo de campos ajenos. |
| Cambio específico de correo | R01 / R01F03 / [R01F03T02](03_requisitos_rftp.md#r01f03t02--implementar-el-cambio-de-correo-electrónico) | R01F03T02P01–P04 | CU-08 / IF-14 | users; AT-09/AT-19/AT-21 | Completa | Contraseña actual, formato y unicidad; sin verificación externa del buzón. |
| Edición de perfil y correo en React | R01 / R01F03 / [R01F03T03](03_requisitos_rftp.md#r01f03t03--implementar-la-interfaz-de-edición-del-perfil) | R01F03T03P01–P03 | CU-08 / IF-14 | users; AT-14 | Completa | Cambios autorizados y errores sin actualizaciones incorrectas. |
| Cambio específico de contraseña | R01 / R01F04 / [R01F04T01](03_requisitos_rftp.md#r01f04t01--implementar-la-modificación-segura-de-la-contraseña) | R01F04T01P01–P04 | CU-08 / IF-14 | users; AT-09 | Completa | Contraseña actual, nueva credencial y almacenamiento seguro. |
| Formulario de cambio de contraseña | R01 / R01F04 / [R01F04T02](03_requisitos_rftp.md#r01f04t02--implementar-la-interfaz-de-cambio-de-contraseña) | R01F04T02P01–P02 | CU-08 / IF-14 | users; AT-14 | Completa | Resultado y rechazo de contraseña actual incorrecta. |
| Listado y detalle administrativos | R01 / R01F05 / [R01F05T01](03_requisitos_rftp.md#r01f05t01--implementar-la-consulta-administrativa-de-cuentas) | R01F05T01P01–P02 | CU-24 / IF-27 | users; AT-08/AT-09 | Completa | AdminUser con acceso exclusivo, sin exposición pública de cuentas. |
| Activación/desactivación administrativa | R01 / R01F05 / [R01F05T02](03_requisitos_rftp.md#r01f05t02--implementar-la-activación-y-desactivación-de-cuentas) | R01F05T02P01–P04 | CU-24 / IF-27 | users, reservas, créditos, operation_records; AT-21 | Parcial | Estado y conservación documentados; efectos completos de desactivación dependen de API-B04/B09/B12 sin implementar ni probar. |
| Interfaz de estado de cuentas | R01 / R01F05 / [R01F05T03](03_requisitos_rftp.md#r01f05t03--implementar-la-interfaz-administrativa-de-cuentas) | R01F05T03P01–P03 | CU-24 / IF-27 | users; AT-14/AT-21 | Parcial | Presentación de resultado; no acredita la desactivación completa mientras falten sus dependencias. |
| Autenticación de credenciales | R02 / R02F01 / [R02F01T01](03_requisitos_rftp.md#r02f01t01--implementar-la-autenticación-de-credenciales) | R02F01T01P01–P04 | CU-07 / IF-12 | users, sesiones técnicas; AT-09 | Completa | Cuenta activa y credenciales válidas; rechazos públicos indistinguibles. |
| Contexto autenticado de servidor | R02 / R02F01 / [R02F01T02](03_requisitos_rftp.md#r02f01t02--crear-el-contexto-de-usuario-autenticado) | R02F01T02P01–P03 | CU-07 / IF-12 | users, sesiones técnicas; AT-09/AT-19 | Completa | Identidad fiable, sesión válida y control de acceso; no permisos universales. |
| Inicio de sesión en React | R02 / R02F01 / [R02F01T03](03_requisitos_rftp.md#r02f01t03--implementar-la-interfaz-de-inicio-de-sesión) | R02F01T03P01–P03 | CU-07 / IF-12 | users; AT-14 | Completa | Acceso autorizado y rechazo seguro sin revelar cuenta desactivada. |
| Invalidación y logout | R02 / R02F02 / [R02F02T01](03_requisitos_rftp.md#r02f02t01--implementar-el-cierre-de-la-sesión-autenticada) | R02F02T01P01–P02 | CU-07 / acción compartida | sesiones técnicas; AT-09/AT-19 | Completa | Invalidación efectiva y nuevas peticiones privadas sin autenticar. |
| Acción de cierre y limpieza en React | R02 / R02F02 / [R02F02T02](03_requisitos_rftp.md#r02f02t02--implementar-la-acción-de-cierre-de-sesión-en-la-interfaz) | R02F02T02P01–P02 | CU-07 / cabecera compartida | sesiones técnicas; AT-14 | Completa | Dejar de presentar el contexto privado y sus acciones. |
| Cuenta activa en operaciones protegidas | R02 / R02F03 / [R02F03T01](03_requisitos_rftp.md#r02f03t01--incorporar-la-comprobación-de-cuenta-activa-a-las-operaciones-protegidas) | R02F03T01P01–P03 | CU-07/CU-24 / IF-12/IF-27 | users; AT-09 | Completa | Control posterior incluso con sesión previa; fixture inactiva no demuestra el flujo completo de desactivación. |
| Representación de rol y asignación | R02 / R02F04 / [R02F04T01](03_requisitos_rftp.md#r02f04t01--representar-los-roles-y-asignaciones-administrativas) | R02F04T01P01–P04 | CU-24 / IF-27 | users, establishments; AT-08 | Completa | D04: cero o un rol, cero o un local por gestor y varios gestores por local; membresía independiente, sin implementar su ciclo. |
| Cambio y retirada de rol | R02 / R02F04 / [R02F04T02](03_requisitos_rftp.md#r02f04t02--implementar-la-asignación-y-retirada-de-roles) | R02F04T02P01–P03 | CU-24 / IF-27 | users; AT-09/AT-21 | Completa | Contenido de las pruebas de rol; criterios complementarios de API-87 vinculados a esta tarea sin nuevos IDs. Auditoría tratada aparte. |
| Asignación y autorización de gestores | R02 / R02F04 / [R02F04T03](03_requisitos_rftp.md#r02f04t03--implementar-la-asignación-de-gestores-a-establecimientos) | R02F04T03P01–P03 | CU-24 / IF-27 | users, establishments; AT-09/AT-21 | Parcial | Asignación incluida; comprobar todo el ámbito sobre recursos del local anterior y nuevo exige sus bloques funcionales. |
| Interfaz administrativa de roles | R02 / R02F04 / [R02F04T04](03_requisitos_rftp.md#r02f04t04--implementar-la-interfaz-administrativa-de-roles-y-gestores) | R02F04T04P01–P03 | CU-24 / IF-27 | users; AT-14 | Completa | Asignación, retirada y opciones autorizadas del ámbito de cuentas. |
| Autorización por rol | R02 / R02F05 / [R02F05T01](03_requisitos_rftp.md#r02f05t01--implementar-el-control-de-acceso-por-rol) | R02F05T01P01–P03 | CU-24 / IF-27 | users; AT-09 | Parcial | Operaciones administrativas B02 incluidas; el conjunto de operaciones de otros módulos queda fuera. |
| Acceso por membresía | R02 / R02F05 / [R02F05T02](03_requisitos_rftp.md#r02f05t02--implementar-el-control-de-acceso-por-membresía) | R02F05T02P01–P04 | Casos privados correspondientes / fuera de IF-27 | memberships y recursos; AT-09 | Fuera del alcance | No se obtiene membresía por autenticarse o tener rol; contratos y ventajas en sus bloques. |
| Propiedad de recursos del establecimiento | R02 / R02F05 / [R02F05T03](03_requisitos_rftp.md#r02f05t03--implementar-la-restricción-de-los-gestores-por-establecimiento) | R02F05T03P01–P03 | Casos de gestión local / fuera de IF-27 | establishments y recursos; AT-09 | Fuera del alcance | B02 define la asignación, no las operaciones sobre recursos locales ni su pertenencia histórica. |
| Opciones visibles y autorización efectiva | R02 / R02F05 / [R02F05T04](03_requisitos_rftp.md#r02f05t04--adaptar-la-interfaz-a-los-permisos-del-usuario) | R02F05T04P01–P04 | CU-07/CU-24 / IF-12/IF-27 | users; AT-09/AT-14 | Parcial | Opciones de cuenta y administración; herramientas y datos del resto de módulos pendientes. |
| Recursos privados propios | R02 / R02F06 / [R02F06T01](03_requisitos_rftp.md#r02f06t01--comprobar-la-propiedad-de-los-recursos-privados-de-usuario) | R02F06T01P01–P03 | CU-08 / IF-14 | users y otros recursos; AT-09 | Parcial | Perfil propio por sesión incluido; reservas y demás recursos privados en sus bloques. |
| Peticiones directas y manipulación | R02 / R02F06 / [R02F06T02](03_requisitos_rftp.md#r02f06t02--proteger-las-operaciones-frente-a-manipulación-del-cliente) | R02F06T02P01–P04 | CU-08/CU-24 / IF-14/IF-27 | users; AT-08/AT-09/AT-19 | Parcial | Mismas garantías de B02 en web y API; no acredita todos los recursos privados del proyecto. |
| Efectos completos de desactivación | R10 / R10F05 / [R10F05T02](03_requisitos_rftp.md#r10f05t02--gestionar-las-reservas-al-desactivar-una-cuenta) | R10F05T02P01–P06 | CU-24 / IF-27 | users, reservations, credit_accounts, credit_movements; AT-21 | Parcial | API-73 define el contrato; API-B04/B09/B12 deben implementarse y probarse para acreditar cancelación, reintegros y reversión conjunta. |
| Minimización en auditoría de cuentas | R12 / R12F01 / [R12F01T02](03_requisitos_rftp.md#r12f01t02--limitar-la-información-registrada-a-los-datos-necesarios) | R12F01T02P02–P03 | CU-24 / IF-27 (origen) | operation_records; AT-20 | Parcial | Prohibición de secretos documentada; auditoría funcional de API-B12 pendiente. |
| Auditoría de desactivaciones y roles | R12 / R12F02 / [R12F02T01](03_requisitos_rftp.md#r12f02t01--registrar-las-operaciones-administrativas-relevantes) | R12F02T01P01–P02 | CU-24 / IF-27 (origen) | operation_records; AT-20/AT-21 | Parcial | Dependencia obligatoria API-B12; no completa las demás operaciones auditadas del RFTP. |
| Rechazos y diagnóstico seguro | R12 / R12F02 / [R12F02T03](03_requisitos_rftp.md#r12f02t03--identificar-las-operaciones-automáticas-y-separar-los-errores-técnicos) | R12F02T03P03–P05 | CU-24 / IF-27 (origen) | operation_records y logs técnicos; AT-20 | Parcial | No registrar rechazo como éxito; diagnóstico seguro y auditoría real todavía pendientes. |
| Consistencia de operación y auditoría | R12 / R12F04 / [R12F04T01](03_requisitos_rftp.md#r12f04t01--mantener-la-consistencia-entre-la-operación-y-su-registro) | R12F04T01P01–P07 | CU-24 / IF-27 (origen) | users, reservas, créditos, operation_records; AT-21 | Parcial | Atomicidad, rechazo, reintegros y registro único exigen integración de API-B04/B09/B12. |

La identidad persistida y la consulta del perfil son responsabilidades distintas; una sesión válida no sustituye la cuenta activa ni la autorización. El rol administrativo no es membresía y asignar un gestor no transfiere la propiedad de recursos. La desactivación no se reduce al estado de cuenta: su cobertura permanece parcial mientras API-B04, API-B09 y API-B12 sigan sin implementar y probar. Las filas de R12 no duplican una implementación del registro común.

Los criterios complementarios de protección administrativa se vinculan a R01F05T02 y R02F04T02, sin inventar IDs de prueba. Las comprobaciones técnicas de contratos, CSRF, plazos, caché, limitación y concurrencia complementan esas referencias, sin presentarse como pruebas ejecutadas.

Se conserva **Requisito → Función → Tarea → Prueba → Código → Commit**. Código, commits de implementación y resultados de pruebas ejecutadas: **PENDIENTES** en todas las filas. Un commit documental no acredita implementación.

#### API-85 · Escenarios de verificación

Los datos se prepararán y restablecerán de forma reproducible en los entornos de AT-17, sin utilizar datos personales reales. Los escenarios describen lo necesario y no acreditan fixtures cargadas, simulaciones implementadas ni resultados obtenidos.

| Área | Escenarios mínimos y criterio previsto |
| --- | --- |
| Identidad y persistencia | Registro válido; ausencia individual de los cinco datos, formatos incorrectos y propiedades administrativas rechazadas. Correo duplicado con espacios exteriores o distinto uso de mayúsculas y dos altas concurrentes: la unicidad real de PostgreSQL conserva una sola cuenta y el conflicto correcto. Argon2id sin contraseña original ni hash en respuestas, logs o auditoría. |
| Autenticación | Credenciales válidas y cuenta activa; contraseña incorrecta, correo inexistente y cuenta desactivada con exactamente el mismo rechazo público. Contexto anónimo CSRF sin autenticación ni permisos; estado de sesión anónimo y autenticado con los campos de API-82. |
| Regeneración y cierre | Tras login, identificador regenerado y token sustituido; el anterior no autoriza mutaciones. Logout invalida en servidor, retira cookie y limpia contexto y datos privados; respuestas 204 sin cuerpo. |
| Plazos y persistencia | Instantes anteriores, iguales y posteriores a 14 días de inactividad y 30 días desde autenticación, con control del tiempo verificable. Actividad real puede renovar inactividad, consultas automáticas no; renovación técnica no reinicia límite absoluto. Cerrar y reabrir navegador conserva una sesión válida y nunca revive una expirada o invalidada. |
| Invalidación compartida | Varias sesiones de una cuenta: cambio de correo o contraseña invalida todas, incluida la actual; cambio de rol, asignación o desactivación invalida las afectadas. Comprobar permisos actuales incluso antes de limpiar almacenamiento. Verificar la integración real con connect-pg-simple. |
| CSRF y origen | Token válido, ausente, incorrecto y de otra sesión en las mutaciones aprobadas; comprobación de origen y defensas de AT-19. Rechazar antes de efectos funcionales sin revelar el token esperado; no excluir registro, login o logout. |
| Recuperación | Expiración o rechazo CSRF: limpiar datos no autorizados, recuperar contexto o token de forma controlada y exigir nueva solicitud expresa. Una respuesta perdida no permite asumir ausencia de efectos ni repetir automáticamente una mutación sensible. |
| Perfil y credenciales | Consultar y editar solo datos propios; PATCH parcial no vacío, sin null ni campos ajenos. Cambio de correo y contraseña verifica contraseña actual, formato, unicidad o política correspondiente e invalida sesiones; sin recuperación de contraseña olvidada confirmada. |
| Administración | Administrador activo autorizado; visitante, usuario o gestor rechazados. AdminUser exacto, paginación y orden numérico por id, valores inválidos y recurso inexistente. Roles y asignaciones D04; un gestor sin local no ejerce gestión y la asignación no cambia la pertenencia de recursos. |
| Desactivación y dependencias | Cuenta sin reservas y cuenta con reservas futuras confirmadas, incluidas gratuitas y con créditos. Conservar históricos, devolver consumos reales sin duplicarlos y coordinar nuevas reservas. Fallo en cancelación, reintegro o auditoría: reversión conjunta. Se verificará con API-B04/B09/B12 implementados; no se atribuye cobertura completa ahora. |
| Protección administrativa | Único administrador A: desactivación propia y retirada o sustitución propia del rol rechazadas. A y B activos: actuación válida de A sobre B conserva al menos A. Desactivaciones mutuas o retirada de roles concurrentes, también combinadas: nunca cero administradores activos. Un rechazo no produce cambios parciales, invalidación indebida ni auditoría de éxito. Perfil ordinario y contraseña personales siguen autorizados. |
| Limitación y datos sensibles | Límites de registro y login por origen y destino conforme al mecanismo futuro; 429 seguro sin enumeración. Cache-Control: no-store en sesión, CSRF, perfil y administración. Ausencia de credenciales, hashes, cookies o IDs de sesión, tokens y secretos en logs y auditoría; respuestas tardías no reponen datos de otra identidad. |

**Niveles de verificación previstos, diferenciados según AT-17:**

- Unitarias con Vitest: validaciones y decisiones aislables, sin atribuirles garantías de persistencia o concurrencia.
- Integración HTTP con Vitest y Supertest: solicitudes, respuestas, cookies, CSRF y autorización de Express; cuando intervenga persistencia, utilizar PostgreSQL 18 real y aislado, esquema Dbmate y datos restablecibles.
- Persistencia, transacciones y concurrencia PostgreSQL: conexiones y operaciones realmente solapadas para unicidad, protección de administradores, reservas, créditos y auditoría. Las consultas simuladas no acreditan estas garantías; el mecanismo y el orden global de bloqueos siguen pendientes de concreción y validación.
- Componentes React con Vitest y React Testing Library: formularios y estados observables de IF-11/IF-12/IF-14/IF-27, mensajes seguros y limpieza de contexto; no sustituyen la integración de servidor y base de datos.
- E2E con Playwright: recorridos reales de registro, login, perfil, cierre y administración, incluida persistencia al reabrir navegador según configuración futura. No sustituyen pruebas HTTP ni de concurrencia.

La preparación del primer administrador requiere un procedimiento inicial seguro todavía pendiente. Podrán prepararse administradores ficticios en pruebas controladas sin habilitar asignación de roles en el registro público. Configuración, comandos, código de pruebas, ejecución y evidencias siguen pendientes.

#### API-86 · Revisión integral y cierre documental

El cierre exige revisar API-49–API-85 y API-87 conjuntamente con las convenciones API-01–API-48, conservar las decisiones anteriores y comprobar representaciones, operaciones, validación, errores, cookies, CSRF, plazos, invalidación, administración y protección concurrente. Deben concordar ejemplos, matriz RFTP, escenarios y fuentes funcionales, con cobertura parcial de las dependencias expresamente delimitada.

| Apartado o criterio | Comprobación documental |
| --- | --- |
| API-B02.1 · Identidad y representaciones | Cinco datos públicos, validación y política acordadas; AccountProfile y AdminUser conservados y SessionUser concretado sin campos adicionales |
| API-B02.2 · Sesiones y CSRF | Cookie segura, sesión técnica sin permisos, token sincronizado y mutaciones protegidas; identidad no equivale a autorización |
| API-B02.3 · Registro y autenticación | Registro sin login automático; login regenera y conserva rechazo genérico; logout invalida y responde sin cuerpo |
| API-B02.4 · Perfil propio | Identidad del servidor, datos propios y edición estricta sin campos administrativos |
| API-B02.5 · Credenciales | Operaciones específicas con contraseña actual, unicidad o política de contraseña e invalidación de todas las sesiones |
| API-B02.6 · Administración | Roles y cardinalidades D04, errores, protección de API-87 y desactivación transaccional con dependencias conservadas |
| API-B02.7 · Ciclo de vida y seguridad | Solo 14 días de inactividad y 30 días absolutos; persistencia, invalidación, recuperación sin repetición automática, limitación y minimización |
| API-B02.8 · Trazabilidad y verificación | Ejemplos de todas las operaciones y errores solicitados, referencias RFTP existentes, cobertura prevista y niveles de prueba diferenciados |
| Alcance y evidencias | Sin código, migraciones o pruebas de aplicación realizados por este cierre; documentación no acredita configuración ni ejecución |

**Pendientes posteriores delimitados:** dominio estable de URI de problemas de API-37; biblioteca y parámetros de Argon2id; configuración de infraestructura, cookies y sesiones; mecanismo de identificación de actividad, invalidación compartida, limitación y sus umbrales; coordinación transaccional y validación del orden de bloqueos; preparación inicial segura del primer administrador; implementación, pruebas y evidencias. La recuperación de contraseñas olvidadas sigue pendiente de decisión funcional. API-B03–API-B13 mantienen sus contratos pendientes, incluidos API-B04/B09/B12 para los efectos completos de desactivación.

##### Resultado de la revisión integral de API-B02

**Fecha de revisión documental:** 02/11/2026.

**Resultado de la revisión documental:** DEFINIDO DOCUMENTALMENTE para API-B02 y sus ocho apartados. No se detectan contradicciones sustanciales ni pendientes imprescindibles de definición dentro del alcance confirmado tras contrastar las decisiones, fuentes funcionales, D04, arquitectura, representaciones, ejemplos, referencias RFTP y escenarios. API-87 está integrada en permisos, R01F05T02/R02F04T02, CU-24 e IF-27, manteniendo los identificadores y pruebas RFTP existentes.

Se han comprobado documentalmente sintaxis JSON, correspondencia de operaciones, campos, cabeceras, errores, referencias, enlaces y estados de seguimiento. Estas comprobaciones no son ejecución de los contratos ni pruebas de seguridad, base de datos, componentes o E2E. Las filas parciales de desactivación y auditoría no pasan a completas por este cierre. Los pendientes anteriores corresponden a concreciones técnicas, preparación inicial, otros bloques o evidencias futuras; se registrarán por separado y no se declaran resueltos.

---

## API-B03 · Membresías

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

El bloque parte de [1.3 de contexto y alcance](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), [R03](03_requisitos_rftp.md#r03--membresía-caferacer), [CU-09](04_casos_de_uso.md#cu-09--solicitar-o-renovar-una-membresía) y [CU-25](04_casos_de_uso.md#cu-25--confirmar-activaciones-y-renovaciones-de-membresía). Mantiene la separación entre cuenta, membresía y rol de [actores y permisos](02_actores_y_permisos.md#12-membresía), las tablas `memberships`, `membership_requests` y `membership_periods` y las reglas de aceptación y confirmación del modelo.

La consulta y solicitud propias corresponden a IF-15 y la etapa administrativa a IF-28, según [REC-03](07_navegacion_e_interfaces.md#53-rec-03--solicitud-y-renovación-de-membresía). Publicar las modalidades no crea una interfaz pública nueva para solicitar membresías. Se aplican AT-07, AT-08, AT-09 y AT-14, junto con las convenciones de API-B01 y API-B02.

Se conserva expresamente la dependencia con API-B04 para créditos y la coordinación transaccional de [5.4.1 del modelo](05_modelo_de_datos.md#541-confirmación-de-membresías) y AT-21: la confirmación deberá coordinar solicitud, membresía, periodo, saldo, movimientos y auditoría, con confirmación o reversión conjunta. Esta intervención no define los contratos completos de esos efectos ni acredita su implementación.

Las concreciones JSON remitidas por API-91/API-92 se desarrollan en API-95 y API-99 para condiciones y solicitud pendiente, sin modificar sus decisiones. La representación de membresía y periodos se concreta en API-108/API-109 y el protocolo administrativo en API-B03.4.

### API-B03.1 · Modalidades, precios y representaciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-88 · Consulta pública de modalidades

`GET /api/v1/membership-plans` será de acceso público, sin exigir autenticación. Devolverá `200 OK` con las cuatro modalidades confirmadas en una colección `items`, sin paginación, conforme a API-07.

El orden será fijo: mensual, trimestral, semestral y anual. Cada elemento utilizará la representación de API-89. No se introducen tablas, entidades ni interfaces nuevas; IF-15 seguirá siendo la interfaz privada para solicitar o renovar membresías.

#### API-89 · Representación de modalidades

Cada elemento contendrá las siguientes propiedades:

| Propiedad | Tipo y significado |
| --- | --- |
| `code` | string con el código técnico de modalidad |
| `months` | entero JSON con la duración en meses |
| `totalPriceEur` | string decimal de dos posiciones con el precio total en euros, según API-26 |
| `monthlyPriceEur` | string decimal de dos posiciones con el equivalente mensual en euros, según API-26 |

| `code` | `months` | `totalPriceEur` | `monthlyPriceEur` |
| --- | ---: | --- | --- |
| `monthly` | 1 | `"10.00"` | `"10.00"` |
| `quarterly` | 3 | `"27.00"` | `"9.00"` |
| `semiannual` | 6 | `"48.00"` | `"8.00"` |
| `annual` | 12 | `"84.00"` | `"7.00"` |

Los códigos y duraciones coinciden con los dominios de [5.3.2 del modelo](05_modelo_de_datos.md#532-membresías-y-solicitudes); las tarifas conservan exactamente las de `01`. No se añadirán identificadores numéricos a las modalidades. La nomenclatura respeta API-B01.

Los importes son informativos y no representan cobros ni pagos reales. El backend determinará los importes aplicables; un precio enviado por el cliente al crear o modificar solicitudes no será autoridad de cálculo. Los contratos de esas mutaciones se concretan en API-96 y API-97.

### API-B03.2 · Consulta de membresía propia y cálculo informativo

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado fija las consultas y su significado funcional. Las representaciones se concretan en API-95, API-99 y API-108/API-109, sin añadir datos persistentes.

#### API-90 · Consulta de membresía propia

`GET /api/v1/memberships/me` requerirá sesión autenticada y cuenta activa. Utilizará la identidad de la sesión del servidor, sin aceptar identificadores de otro usuario, y permitirá conocer la situación de membresía y la solicitud pendiente propias.

La respuesta `200 OK` se concreta en API-108 y API-109. Deberá representar correctamente estos escenarios:

1. Sin membresía ni solicitud.
2. Sin membresía confirmada, pero con solicitud pendiente.
3. Membresía activa, con o sin renovación pendiente.
4. Membresía expirada, con o sin solicitud pendiente.

La ausencia de membresía es una situación funcional válida, no un error. La consulta no modificará membresías, solicitudes, condiciones ni periodos. Su referencia principal es [R03F04](03_requisitos_rftp.md#r03f04--consulta-y-vigencia-de-la-membresía), CU-09 e IF-15.

#### API-91 · Representación del estado y periodos

Se separan conceptualmente tres componentes, cuya representación JSON se concreta en API-108 y API-109:

| Componente | Información necesaria y límites |
| --- | --- |
| Membresía del usuario, cuando exista | Existencia de la membresía y situación de vigencia derivada; no equivale a la existencia de una solicitud |
| Periodos confirmados | Modalidad y fechas que permiten determinar la vigencia; conservar los periodos históricos en el modelo no obliga a exponer todo su historial en esta consulta |
| Solicitud pendiente, cuando exista | Su existencia, modalidad y situación, diferenciadas de un periodo confirmado y de la vigencia actual |

Se mantienen las cardinalidades del modelo:

- Cero o una membresía por usuario.
- Varios periodos históricos posibles.
- Como máximo una solicitud pendiente.
- Una solicitud pendiente no genera por sí misma un periodo confirmado.
- Una renovación confirmada incorpora un periodo a la membresía existente.

La condición de membresía activa se calculará a partir de los periodos confirmados. No se añadirá una columna ni un estado persistente para representar `active` o `expired`, ni una modalidad actual almacenada al margen de los periodos.

Se respetarán el inicio inclusivo y el fin exclusivo en `Europe/Madrid`, sin acceso a beneficios antes de la primera confirmación efectiva. El rol administrativo seguirá siendo independiente de la membresía. Al expirar se conservarán cuenta, datos, créditos, historial y reservas anteriores, conforme a R03 y al contexto funcional.

La respuesta proporcionará lo necesario para IF-15: modalidad, vigencia, fechas y situación de la solicitud pendiente. API-108 y API-109 concretan las propiedades y ausencias; API-99 define la solicitud pendiente. La conservación histórica no exige exponer periodos adicionales.

#### API-92 · Consulta informativa de condiciones

Se define `GET /api/v1/memberships/me/quote?plan=semiannual`. Requerirá sesión autenticada y cuenta activa. El parámetro `plan` aceptará exclusivamente `monthly`, `quarterly`, `semiannual` o `annual`.

Devolverá `200 OK` con las condiciones estimadas. El servidor calculará la modalidad, fecha de referencia, vencimiento previsto e importe informativo, utilizando su calendario y los datos reales del usuario. No se definen parámetros para enviar fechas, cantidades, precios o estados de membresía desde React como autoridad de cálculo.

El cálculo distinguirá primera activación, renovación de una membresía todavía activa y renovación de una expirada. Aplicará las reglas ya confirmadas en [1.3 de contexto](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), R03 y el modelo, sin alterar sus ejemplos:

- Para activación inicial o tras caducar, la referencia de contratación determina el tramo del día 15 inclusive frente al día 16: hasta el 15, el mes en curso cuenta como el primero; desde el 16, se incluye su tramo proporcional más los meses completos de la modalidad.
- El vencimiento será exclusivo en el primer día de un mes, con calendario `Europe/Madrid`.
- La activación efectiva comienza al confirmar, sin acceso a beneficios antes de ese momento. Para el importe informativo se cuenta completo el día local de confirmación, sin días anteriores.
- Si la membresía sigue activa al confirmar la renovación, se añadirán meses completos al vencimiento vigente por el precio total de la modalidad, sin tramo proporcional adicional. Si ya expiró, se aplicarán las reglas de activación inicial.
- Cuando corresponda, el importe proporcional utilizará los días facturables del primer mes sobre sus días naturales y el equivalente mensual, más los meses completos incluidos. El cálculo será decimal, sin redondeos monetarios intermedios; solo el resultado final se redondeará a dos decimales, conforme a API-26.
- No se producirán pagos reales.

Esta consulta no creará ni modificará solicitudes, no constituirá aceptación de condiciones, no concederá beneficios ni modificará la vigencia. El cálculo mostrado no es un importe definitivo de una confirmación futura: esta dependerá de las condiciones aceptadas y de la situación real al confirmar.

El versionado, la aceptación y el recálculo de solicitudes pendientes se concretan en API-97/API-98, respetando los campos definidos en `membership_requests`. Un cambio de mes conserva la solicitud y exige recálculo y nueva aceptación antes de confirmar, sin convertir este GET en esa actualización o aceptación. API-95 define los nombres y la estructura JSON de las condiciones estimadas.

#### API-93 · Seguridad y límites de las consultas

API-88 será pública. API-90 y API-92 exigirán sesión válida y cuenta activa, con autorización efectiva del backend según R02 y AT-09. La ausencia de autenticación válida en las consultas privadas producirá `401 Unauthorized`.

Los parámetros de consulta inválidos producirán `400 Bad Request`. Se rechazarán parámetros desconocidos o duplicados conforme a las convenciones de API-B01, con validación de entradas mediante Zod según AT-08. Los errores utilizarán RFC 9457.

Las respuestas privadas utilizarán `Cache-Control: no-store`, manteniendo la protección de contexto de AT-14 y API-81. No se expondrán datos de membresía de otros usuarios. Las consultas GET no ejecutarán modificaciones funcionales; los cálculos utilizarán el calendario y los datos del servidor.

### API-B03.3 · Creación, modificación y nueva aceptación de solicitudes

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado concreta las condiciones informativas de API-92 y la solicitud pendiente de API-90/API-91. Se mantienen R03F01–R03F04, CU-09/CU-25, IF-15/IF-28 y los campos existentes de [4.1.3 del modelo](05_modelo_de_datos.md#413-membership_requests). La envoltura de la membresía y sus periodos se concreta en API-108/API-109, sin exponer un historial adicional.

#### API-94 · Recurso de solicitudes de membresía

Se confirma el recurso `/api/v1/membership-requests`, distinto de las consultas de membresía propia y cálculo informativo de API-90 y API-92. Cada solicitud representa una petición de activación o renovación que requiere confirmación administrativa.

La identidad del solicitante procederá de la sesión autenticada y cada solicitud pertenecerá a un único usuario. Podrán conservarse varias solicitudes `confirmed` históricas, pero como máximo una `pending` por usuario. Las confirmadas no podrán modificarse.

Crear o modificar una solicitud no creará una membresía, no modificará periodos confirmados ni concederá beneficios. No se incorporan eliminación, cancelación, rechazo administrativo ni estados adicionales. Las operaciones confirmadas de este apartado son POST de creación y PATCH de modificación o nueva aceptación; el recurso no implica nuevos endpoints de consulta individual.

#### API-95 · Representación de las condiciones informativas

La respuesta `200 OK` de `GET /api/v1/memberships/me/quote?plan=semiannual`, definida en API-92, será un objeto directo con estas propiedades obligatorias y no nulas:

| Propiedad | Tipo y significado |
| --- | --- |
| `plan` | string con uno de los cuatro códigos de API-89 |
| `months` | entero JSON con la duración de esa modalidad |
| `totalPriceEur` | string decimal de dos posiciones con su tarifa total |
| `monthlyPriceEur` | string decimal de dos posiciones con su equivalente mensual |
| `referenceDate` | fecha local de referencia del cálculo, `YYYY-MM-DD` |
| `endDate` | fecha exclusiva de finalización estimada, `YYYY-MM-DD` |
| `estimatedAmountEur` | string decimal de dos posiciones con el importe informativo estimado |

Se aplican API-24, API-26 y los dominios de modalidad y duración del modelo. Las fechas y cantidades son resultados calculados por el servidor, no parámetros de autoridad elegidos por React. El cálculo distingue los tres contextos de API-92 sin añadir un estado persistente ni un campo de contexto adicional.

**Ejemplo JSON ilustrativo**, conforme a las condiciones semestrales del 15/10/2026 de `01`; no es una respuesta obtenida por ejecución:

```json
{
  "plan": "semiannual",
  "months": 6,
  "totalPriceEur": "48.00",
  "monthlyPriceEur": "8.00",
  "referenceDate": "2026-10-15",
  "endDate": "2027-04-01",
  "estimatedAmountEur": "44.39"
}
```

Este GET no crea solicitudes ni versiones persistidas, no registra aceptación, no modifica periodos ni concede beneficios. Tampoco fija un importe contractual definitivo. Una confirmación posterior dentro del mismo mes puede reducir los días facturables: se conserva el caso de solicitud el 15/10/2026 y confirmación el 16/10/2026 de [1.3 de contexto](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), sin exigir nueva aceptación por esa diferencia ordinaria. La estimación mostrada y el importe posteriormente confirmado son hechos distintos.

#### API-96 · Creación de una solicitud

`POST /api/v1/membership-requests` estará disponible para usuarios autenticados con cuenta activa y aplicará CSRF conforme a API-55.

El cuerpo JSON será estricto y contendrá exactamente:

| Propiedad | Contenido obligatorio |
| --- | --- |
| `plan` | Código de modalidad de API-89 |
| `acceptedConditions` | Objeto estricto con `months`, `totalPriceEur`, `monthlyPriceEur`, `referenceDate`, `endDate` y `estimatedAmountEur` mostrados al usuario, con los tipos y valores no nulos de API-95 |

`plan` se envía una sola vez; junto con las seis propiedades de `acceptedConditions` identifica las condiciones mostradas. El envío representa la solicitud y la aceptación expresa de esas condiciones, no una mera selección de modalidad. No se permite una solicitud inicial sin aceptación ni se añade un indicador que permita omitirla.

**Ejemplo ilustrativo del cuerpo**, correspondiente al cálculo anterior:

```json
{
  "plan": "semiannual",
  "acceptedConditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  }
}
```

El frontend transmite los valores que el usuario ha visto y aceptado únicamente como evidencia que debe comprobar el servidor. No fija precios, fechas o estados por autoridad propia; se conserva API-89. No se introducen tokens de contratación, identificadores temporales persistidos ni servicios externos.

El backend realizará la operación transaccionalmente:

1. Identificar al usuario mediante la sesión y comprobar la cuenta activa.
2. Comprobar que no exista otra solicitud pendiente, conservando además la garantía concurrente del índice único parcial del modelo.
3. Validar la modalidad y la estructura y tipos de las condiciones recibidas.
4. Recalcular las condiciones aplicables con los datos y el calendario del servidor.
5. Comprobar que las condiciones aceptadas coinciden con las que corresponde ofrecer en ese momento; una discrepancia producirá `409 Conflict`, sin crear la solicitud.
6. Registrar la misma información calculada por el servidor: solicitud `pending`, modalidad, tarifas históricas, versión positiva de condiciones, versión aceptada coincidente, aceptación y fechas pertinentes. El servidor asignará `mrq_requested_at`, `mrq_accepted_at` y la referencia local correspondiente; no aceptará esos hechos como instantes impuestos por el cliente.
7. Devolver `201 Created` con `PendingMembershipRequest` de API-99.

La creación no añade autenticación adicional ni ejecuta confirmación administrativa automática, cobro o asignación de beneficios. `Location` solo se utilizará cuando exista una URI individual de consulta realmente definida; este apartado no define otra operación para justificar esa cabecera.

#### API-97 · Modificación de una solicitud pendiente

`PATCH /api/v1/membership-requests/{id}` permitirá al titular cambiar la modalidad o aceptar nuevamente las condiciones de su solicitud mientras continúe `pending`. Exigirá sesión autenticada, cuenta activa y CSRF; el identificador seguirá API-19 y se comprobarán titularidad y estado desde el backend.

El cuerpo será estricto y exigirá conjuntamente `plan`, `acceptedConditions` con el mismo esquema de API-96 y `conditionsVersion`, entero JSON positivo con la versión actual que el cliente leyó en la solicitud. Este último valor es una precondición de actualización, no una versión aceptada ni un contador que el cliente pueda asignar al registro.

**Ejemplo ilustrativo independiente:** el titular de una solicitud cuya versión actual es 2 elige la modalidad semestral y acepta las condiciones mostradas el 15/10/2026. No representa la ejecución posterior del POST anterior.

```json
{
  "plan": "semiannual",
  "conditionsVersion": 2,
  "acceptedConditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  }
}
```

Se reutilizará la misma fila e identificador de `membership_requests`, sin crear otra solicitud. Dentro de la operación transaccional se comprobará la versión recibida, se recalcularán y compararán las condiciones ofrecidas y aceptadas y se actualizarán los datos pertinentes del modelo. Cada PATCH aceptado recalcula condiciones y avanza su versión a un valor posterior; el servidor registra la aceptación de esa nueva versión, su instante y la referencia de la nueva aceptación. `mrq_conditions_updated_at` no será posterior a la aceptación de la versión vigente. Esto permite que una petición con la versión anterior no sobrescriba otra aceptación más reciente, también al aceptar nuevamente la misma modalidad.

El resultado correcto será `200 OK` con la representación actualizada de API-99. Al completar correctamente el POST o PATCH, la versión aceptada coincidirá con la vigente y las condiciones recién aceptadas no requerirán nueva aceptación en ese momento; un cambio posterior podrá invalidarlas conforme a API-98.

No se permitirá modificar directamente identificadores de usuario, estado, confirmador, fecha de confirmación, importe definitivo o periodos de membresía. Las propiedades desconocidas se rechazarán también dentro de `acceptedConditions`. Las solicitudes confirmadas conservarán sus condiciones históricas y no serán editables.

#### API-98 · Nueva aceptación de condiciones

Se utilizará el mismo PATCH de API-97 y se conservará siempre el identificador de la solicitud pendiente. La lectura informativa de API-92 seguirá sin alterar el estado persistido; el versionado y la aceptación se gestionarán al actualizar la solicitud y se validarán después al confirmar administrativamente.

| Situación | Tratamiento confirmado |
| --- | --- |
| Cambio de mes natural en `Europe/Madrid` desde la solicitud o última aceptación | Las condiciones anteriores dejan de ser confirmables. El servidor calcula las del nuevo mes, el usuario las ve y acepta expresamente mediante PATCH y esa aceptación establece la nueva referencia local. Otro cambio de mes exige repetir el procedimiento. |
| Membresía activa al solicitar renovación que expira antes de confirmar | Se aplican las reglas existentes de renovación expirada. Si cambian las condiciones económicas o el periodo ofrecidos y aceptados, la misma solicitud continúa pendiente y requiere nuevas condiciones y aceptación antes de confirmar, aunque sea dentro del mismo mes. |
| Reducción ordinaria de días facturables por confirmar más tarde dentro del mismo mes | No exige por sí sola nueva aceptación ni sustituye la referencia aceptada. Se conservan las reglas y los ejemplos de `01`, incluido el paso del 15/10/2026 al 16/10/2026. |

La expiración indicada no introduce otro estado de solicitud ni cambia la regla funcional de renovación expirada de R03F03. La administración no podrá confirmar condiciones económicas o periodos distintos de los ofrecidos y aceptados; se distingue esa alteración de la variación ordinaria prevista del importe al confirmar.

Se conserva la semántica existente de [5.1.3](05_modelo_de_datos.md#513-membership_requests) y [5.3.2 del modelo](05_modelo_de_datos.md#532-membresías-y-solicitudes):

| Campo persistido existente | Uso en esta definición |
| --- | --- |
| `mrq_conditions_version` | Versión positiva de las condiciones vigentes, avanzando al recalcular mediante una actualización aceptada |
| `mrq_accepted_version` | Versión aceptada; no puede superar la vigente y debe corresponder a las condiciones vigentes al confirmar |
| `mrq_conditions_updated_at` | Instante del recálculo persistido, no de una lectura GET |
| `mrq_accepted_at` | Instante servidor de aceptación expresa, vinculado a la versión aceptada |
| `mrq_reference_date` | Referencia local de solicitud inicial o nueva aceptación, conforme al calendario funcional |
| `mrq_estimated_amount_eur` | Importe informativo estimado mostrado y aceptado; no tiene que coincidir con el importe posteriormente confirmado |

La versión y el instante de aceptación estarán ambos presentes o ambos ausentes según el modelo. Durante la espera pueden quedar temporalmente desactualizados: conservarlos no habilita para confirmar condiciones distintas. Se exige aceptación vigente del mes local de confirmación; compartir un número de versión no basta si cambió el mes o se alteraron las condiciones por la expiración descrita.

API-103–API-106 concretan la comprobación administrativa y confirmación transaccional; API-115–API-121, las garantías de coordinación concurrente y créditos, con implementación y validación técnica pendientes. No se añaden columnas, tablas ni estados para representar estas circunstancias.

#### API-99 · Representación de una solicitud

`PendingMembershipRequest` será el objeto común de las respuestas correctas de POST y PATCH. Todas sus propiedades estarán presentes; las ausencias expresamente admitidas utilizarán `null` conforme a API-11.

| Propiedad | Tipo y origen o significado |
| --- | --- |
| `id` | string decimal BIGINT de `mrq_id`, según API-05 |
| `plan` | Código de `mrq_plan`, según API-89 |
| `status` | `"pending"`, de `mrq_status`; esta representación no amplía el dominio persistido |
| `requestedAt` | Instante de `mrq_requested_at`, según API-25 |
| `conditionsVersion` | Entero JSON positivo de `mrq_conditions_version` |
| `acceptedVersion` | Entero JSON positivo de `mrq_accepted_version` o null |
| `conditionsUpdatedAt` | Instante de `mrq_conditions_updated_at` o null |
| `acceptedAt` | Instante de `mrq_accepted_at` o null |
| `conditions` | Objeto con los seis datos de condiciones persistidos que se detallan a continuación |
| `requiresAcceptance` | boolean derivado de versiones, aceptación, calendario y situación de membresía; no es una columna nueva |

El objeto `conditions` contendrá exactamente:

| Propiedad | Origen y tipo |
| --- | --- |
| `months` | Entero JSON de `mrq_plan_months` |
| `totalPriceEur` | string decimal de dos posiciones de `mrq_plan_price_eur` |
| `monthlyPriceEur` | string decimal de dos posiciones de `mrq_monthly_price_eur` |
| `referenceDate` | Fecha `YYYY-MM-DD` de `mrq_reference_date` o null |
| `endDate` | Fecha `YYYY-MM-DD` de `mrq_end_date` o null |
| `estimatedAmountEur` | string decimal de dos posiciones de `mrq_estimated_amount_eur` o null |

Las tarifas y duración se corresponden con la modalidad; fechas e instantes respetan API-24/API-25 y los importes API-26. Se preserva la nulabilidad del modelo para solicitudes pendientes. Las respuestas de una creación o actualización aceptada llevan sus condiciones y aceptación completas; la nulabilidad permite representar las ausencias admitidas por el modelo, no crear solicitudes iniciales sin aceptación.

**Ejemplo JSON ilustrativo de creación**, con datos ficticios, no persistidos ni obtenidos mediante ejecución:

```json
{
  "id": "40",
  "plan": "semiannual",
  "status": "pending",
  "requestedAt": "2026-10-15T08:00:00Z",
  "conditionsVersion": 1,
  "acceptedVersion": 1,
  "conditionsUpdatedAt": null,
  "acceptedAt": "2026-10-15T08:00:00Z",
  "conditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  },
  "requiresAcceptance": false
}
```

`requiresAcceptance` será verdadero si falta aceptación vigente, si la versión aceptada no corresponde a las condiciones vigentes, si cambió el mes local o si la expiración durante una renovación pendiente altera las condiciones económicas o el periodo aceptados. No se determinará por la mera diferencia entre la estimación persistida y el importe resultante de confirmar días después dentro del mismo mes: esa variación ordinaria no exige nueva aceptación.

Esta representación se reutilizará bajo la propiedad `pendingRequest` de la consulta propia de API-90/API-91; si no existe solicitud pendiente, esa propiedad será `null`. Los datos de `conditions` son los persistidos de la solicitud, que pueden estar desactualizados y acompañados de `requiresAcceptance: true`; no se sustituyen silenciosamente por una nueva estimación durante GET. API-95 proporciona las condiciones que se podrán mostrar para una nueva aceptación, sin persistirlas. La representación de la membresía y los periodos se concreta en API-108/API-109, sin exponer un historial adicional.

No se expondrán datos personales innecesarios, contraseñas, tokens ni identificadores de sesión, ni el confirmador o importes definitivos ajenos a esta representación pendiente.

#### API-100 · Errores, autorización y concurrencia

Todas las mutaciones exigirán sesión válida, cuenta activa y protección CSRF de API-55. Se mantienen validación estricta con Zod, RFC 9457, `Cache-Control: no-store` para estas respuestas privadas y las convenciones de API-B01.

| Situación | Respuesta |
| --- | --- |
| Sin autenticación válida | `401 Unauthorized` |
| Rechazo CSRF u otro acceso no autorizado | `403 Forbidden`, con tratamiento seguro y sin revelar secretos |
| Solicitud inexistente o no accesible para el titular | `404 Not Found`, sin revelar datos de otros usuarios |
| Identificador de ruta o parámetros de consulta inválidos | `400 Bad Request`, según API-19/API-38 |
| Cuerpo JSON interpretable pero inválido | `422 Unprocessable Content`; incluye propiedades desconocidas y tipos incorrectos |
| Segunda solicitud pendiente, solicitud ya confirmada, versión obsoleta o condiciones aceptadas distintas de las aplicables | `409 Conflict` |

Se conserva el `400` de API-22 para JSON malformado, distinto de un cuerpo interpretable que incumple el esquema. Para recursos ajenos se aplica el `404` específico de la tabla; la regla general de `403` no permite revelar su existencia.

La operación transaccional revalidará identidad, titularidad, estado, versión y condiciones relevantes. El control previo de una solicitud pendiente se complementará con el índice único parcial de [5.3.2 del modelo](05_modelo_de_datos.md#532-membresías-y-solicitudes): dos creaciones simultáneas no podrán generar dos solicitudes pendientes. Las modificaciones y confirmaciones de una misma solicitud deberán coordinarse conforme a AT-21 y [5.4.1 del modelo](05_modelo_de_datos.md#541-confirmación-de-membresías), sin resultados contradictorios ni sobrescritura de una aceptación más reciente por una versión obsoleta. Las garantías de coordinación se concretan en API-116/API-117; el protocolo global y los bloqueos concretos requieren implementación y validación según AT-21, sin confirmar un protocolo SQL adicional.

Un conflicto no aplicará parcialmente la mutación ni registrará una aceptación que no corresponda. El frontend podrá recuperar la solicitud y su versión mediante la consulta propia ya definida de API-90, consultar condiciones actualizadas con API-92/API-95 y ofrecer una nueva acción expresa. No se añade un GET individual de solicitudes para esa recuperación ni se repetirán automáticamente mutaciones sensibles de resultado incierto, conforme a AT-14, AT-19 y AT-21.

El protocolo de confirmación administrativa se define en API-103–API-106. Se conservan las dependencias con API-B04 y los límites funcionales: sin pagos, estados nuevos, cancelación de solicitudes ni cambios en el modelo relacional.

### API-B03.4 · Consulta administrativa y confirmación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-101–API-107 concretan la consulta y confirmación administrativa de R03F02/R03F03, CU-25 e IF-28. Resuelven las remisiones al protocolo administrativo pendientes en API-98 y API-100; se conservan aquellas decisiones y las dependencias posteriores de coordinación, implementación y verificación.

#### API-101 · Listado administrativo de solicitudes

`GET /api/v1/admin/membership-requests` será exclusivo de `general_administrator` autenticado y con cuenta activa. Devolverá únicamente las solicitudes `pending`, sin alterar solicitudes, versiones ni condiciones.

La respuesta será `200 OK` con `items` y `pagination` según API-41 y API-42. Solo se admitirán `page` y `pageSize`: valores predeterminados `1` y `20`, respectivamente, y tamaño máximo `100`. No habrá filtros, búsqueda ni ordenación configurable. El orden será `mrq_requested_at` ascendente y, como desempate estable, `mrq_id` ascendente. Una página válida sin resultados devolverá `items: []` y metadatos de paginación válidos.

#### API-102 · Representación administrativa de solicitudes

Cada elemento de `items` incluirá todas las propiedades y nulabilidad de `PendingMembershipRequest` de API-99, incluida `conditionsUpdatedAt`, y añadirá exactamente esta propiedad:

| Propiedad | Contenido |
| --- | --- |
| `applicant.id` | Identificador del usuario, string decimal según API-05 |
| `applicant.name` | Nombre del solicitante |
| `applicant.lastName` | Apellidos del solicitante |
| `applicant.email` | Correo electrónico del solicitante |

El objeto `applicant` contendrá únicamente esos cuatro campos y se expondrá solo en esta consulta administrativa autorizada. No se añadirá un detalle administrativo independiente ni se expondrán datos personales adicionales en consultas públicas.

`requiresAcceptance` se derivará del estado actual del servidor conforme a API-98 y API-99. Las solicitudes con aceptación desactualizada por cambio de mes o por expiración de una renovación que altere las condiciones seguirán en el listado como pendientes, pero no podrán confirmarse válidamente. IF-28 podrá mostrar la información y comunicar la disponibilidad o el rechazo de la confirmación sin nuevas pantallas.

#### API-103 · Confirmación administrativa

`POST /api/v1/admin/membership-requests/{id}/confirm` exigirá `general_administrator` autenticado, cuenta activa y protección CSRF. El identificador seguirá API-19. El cuerpo JSON contendrá exactamente un entero JSON positivo `conditionsVersion`:

```json
{
  "conditionsVersion": 2
}
```

Es la versión revisada por el administrador y una precondición que debe coincidir con la versión actual; no la asigna el cliente ni sustituye la aceptación del solicitante. Se rechazarán propiedades desconocidas. El administrador no aportará como autoridad modalidad, precio, fechas, importe definitivo, créditos, identificadores de membresía o periodo ni estado: el backend los obtendrá de la solicitud, su titular y las reglas aplicables.

La confirmación correcta devolverá `200 OK` con API-105. No habrá confirmación automática, pagos reales ni procesamiento de cobros.

#### API-104 · Comprobaciones finales de confirmación

Al ejecutar la operación se releerán y verificarán, con los datos actuales y la coordinación transaccional de AT-21, sin confiar únicamente en el estado mostrado por React:

1. Administrador autenticado, activo y autorizado; solicitud existente y todavía `pending`; y cuenta titular existente y activa.
2. Modalidad y condiciones persistidas válidas; `conditionsVersion` recibido igual a la versión vigente y `mrq_accepted_version` correspondiente a ella.
3. Aceptación válida para el mes local de confirmación en `Europe/Madrid` y ausencia de una expiración durante la renovación pendiente que exija nuevas condiciones y aceptación según API-98.
4. Calendario e importe conformes a R03, CU-25 y [1.3 de contexto](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), y posibilidad de completar la operación sin duplicar periodos, créditos o registros funcionales obligatorios.

En una primera activación, el inicio será la fecha local de confirmación y se conservará el instante exacto; ese día contará completo y no se incluirán días anteriores. El fin exclusivo será el primer día de un mes, determinado por modalidad y referencia aceptada. Una renovación activa añadirá meses completos desde el fin exclusivo vigente, sin perder cobertura, por el precio total de la modalidad y sin tramo proporcional adicional. Una renovación expirada aplicará las reglas de primera activación desde la confirmación, conservando la misma membresía y su historial; si cambiaron las condiciones ofrecidas y aceptadas exigirá nueva aceptación válida.

La reducción ordinaria de días facturables al confirmar más tarde dentro del mismo mes no exige por sí sola nueva aceptación: el importe definitivo no tiene que coincidir con la estimación aceptada. Las fórmulas y ejemplos se conservan en la fuente enlazada.

#### API-105 · Resultado de la confirmación

La respuesta `200 OK` contendrá un objeto JSON mínimo correspondiente a la operación confirmada completamente:

| Propiedad | Tipo y significado |
| --- | --- |
| `requestId` | string decimal: solicitud confirmada, según API-05 |
| `membershipId` | string decimal: membresía correspondiente, según API-05 |
| `periodId` | string decimal: nuevo periodo, según API-05 |
| `plan` | Código de modalidad confirmada, según API-89 |
| `startDate` | Fecha inicial inclusiva `YYYY-MM-DD`, según API-24 |
| `endDate` | Fecha final exclusiva `YYYY-MM-DD`, según API-24 |
| `confirmedAmountEur` | Importe informativo definitivo, string decimal de dos posiciones según API-26 |
| `creditsAssigned` | Entero JSON no negativo: créditos asignados inmediatamente por esta operación, según API-27 |

`creditsAssigned` podrá ser cero, por ejemplo al ampliar anticipadamente solo meses posteriores. No representa el saldo o total histórico ni anticipa asignaciones futuras. El resumen no incluirá el historial de movimientos ni datos personales innecesarios; no se añade otro endpoint para consultarlo. No se enviará éxito si falla alguno de los efectos obligatorios.

#### API-106 · Atomicidad, errores y concurrencia

La confirmación coordinará en una transacción la actualización de `membership_requests` a `confirmed`, la creación de `memberships` en la primera activación, la inserción de `membership_periods`, las asignaciones inmediatas de créditos y, cuando proceda, saldo y movimientos, junto con el registro funcional obligatorio de R12. Todos los efectos se confirmarán conjuntamente o se revertirán por completo.

Se respetarán una membresía como máximo por usuario; una solicitud confirmada por periodo y un único periodo por solicitud confirmada; titularidad coincidente; periodos sin solapamiento; asignaciones sin duplicados; conservación histórica de tarifas, versiones, aceptación e importes; y ausencia de membresías o periodos incompletos tras confirmar. Dos confirmaciones simultáneas de la misma solicitud no podrán generar dos periodos ni repetir créditos. Si un PATCH modifica la solicitud durante la revisión, la versión anterior no servirá para confirmarla. Las comprobaciones y bloqueos deberán conservar su validez frente a operaciones concurrentes; API-116 conserva el orden global propuesto y la validación pendiente del mecanismo SQL y de los bloqueos concretos conforme a AT-21.

Los errores seguirán API-B01 y RFC 9457:

| Situación | Respuesta |
| --- | --- |
| Sin autenticación válida | `401 Unauthorized` |
| Rol insuficiente o rechazo CSRF | `403 Forbidden` |
| Solicitud inexistente | `404 Not Found` |
| Identificador inválido o JSON malformado | `400 Bad Request`, según API-19 y API-22 |
| JSON interpretable que incumple el esquema | `422 Unprocessable Content` |
| Solicitud ya confirmada, versión obsoleta, aceptación no vigente o conflicto con las condiciones | `409 Conflict` |

El rechazo por condiciones desactualizadas conservará la solicitud pendiente y no concederá parcialmente beneficios, créditos ni periodos. No se reintentará automáticamente una mutación sensible de resultado incierto. Las respuestas administrativas privadas utilizarán `Cache-Control: no-store`.

#### API-107 · Límites y dependencias del apartado

Estas decisiones definen las operaciones administrativas, su autorización, representación y comportamiento funcional. API-B03.5 concreta periodos, renovaciones, vigencia y caducidad. API-115–API-121 concretan integridad, coordinación concurrente y garantías transaccionales. Permanecen pendientes API-B04 para los contratos completos de créditos, saldos y movimientos, y API-B12 para trazabilidad funcional. Sus contratos completos no se desarrollan aquí.

No se incorporan pagos, renovaciones automáticas, rechazo, cancelación o eliminación de solicitudes, estados distintos de `pending` y `confirmed`, detalle administrativo independiente, cambio de modalidad al confirmar ni nuevas tablas o columnas.

### API-B03.5 · Cálculo de periodos, renovaciones y caducidad

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-108–API-114 completan la representación de API-90/API-91 y concretan las reglas ya confirmadas en [1.3 de contexto](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), R03, CU-09/CU-25 y [5.3.3 del modelo](05_modelo_de_datos.md#533-periodos-y-propuesta-de-exclusión-temporal). No modifican sus tarifas, calendarios ni condiciones de aceptación.

#### API-108 · Representación de la membresía propia

La respuesta `200 OK` de `GET /api/v1/memberships/me` contendrá exactamente dos propiedades principales:

| Propiedad | Tipo y significado |
| --- | --- |
| `membership` | Objeto de la membresía confirmada, o `null` si todavía no existe |
| `pendingRequest` | `PendingMembershipRequest` de API-99 cuando exista una solicitud pendiente; `null` en otro caso |

Cuando `membership` no sea `null`, contendrá exactamente:

| Propiedad | Tipo y significado |
| --- | --- |
| `id` | Identificador BIGINT como string decimal, según API-05 |
| `active` | boolean calculado por el backend según la cobertura real de API-110 |
| `currentPeriod` | `MembershipPeriod` vigente al consultar, o `null` |
| `latestPeriod` | `MembershipPeriod` confirmado con fin más tardío, según API-109 |

Sin membresía ni solicitud ambas propiedades principales serán `null`; una primera solicitud pendiente informará solo `pendingRequest`. Una membresía activa tendrá `active: true`; una expirada tendrá `active: false` y `currentPeriod: null`. Tanto una activa como una expirada pueden coexistir con una solicitud pendiente. Si hay una renovación anticipada confirmada, `currentPeriod` y `latestPeriod` pueden ser distintos. Una solicitud pendiente nunca concede beneficios ni modifica los periodos confirmados.

La consulta seguirá siendo privada, requerirá autenticación y cuenta activa, y utilizará `Cache-Control: no-store`, conforme a API-90 y API-93. No se almacenará un estado de vigencia ni una modalidad actual independiente de los periodos.

#### API-109 · Representación de periodos

`MembershipPeriod` procederá de `membership_periods` y contendrá exactamente:

| Propiedad | Tipo y origen o significado |
| --- | --- |
| `id` | `mpe_id` como string decimal BIGINT, según API-05 |
| `plan` | `mpe_plan`, código confirmado de API-89 |
| `startDate` | `mpe_start_date`, fecha inicial inclusiva `YYYY-MM-DD`, según API-24 |
| `endDate` | `mpe_end_date`, fecha final exclusiva `YYYY-MM-DD`, según API-24 |

`currentPeriod` es el periodo confirmado que cubre el momento de consulta según API-110. `latestPeriod` es el de vencimiento más tardío: puede coincidir con el actual, ser una renovación futura consecutiva o conservar el último de una membresía expirada; no implica necesariamente vigencia. El modelo exige periodos sin solapamiento para una misma membresía; la materialización y prueba de la exclusión física permanecen pendientes. La consulta no devuelve automáticamente todo el historial ni añade un endpoint de historial.

Ejemplo JSON ilustrativo, no obtenido mediante ejecución, para una consulta en noviembre de 2026 tras confirmar anticipadamente una renovación:

```json
{
  "membership": {
    "id": "12",
    "active": true,
    "currentPeriod": {
      "id": "31",
      "plan": "monthly",
      "startDate": "2026-11-05",
      "endDate": "2026-12-01"
    },
    "latestPeriod": {
      "id": "32",
      "plan": "quarterly",
      "startDate": "2026-12-01",
      "endDate": "2027-03-01"
    }
  },
  "pendingRequest": null
}
```

#### API-110 · Determinación de la vigencia

El backend calculará `active` a partir de la cobertura confirmada en `Europe/Madrid`, con intervalo de fechas `[startDate, endDate)`: inicio inclusivo y fin exclusivo, siempre el primer día de un mes. Los cambios de horario no alteran las fechas civiles. No se concederán beneficios antes del instante efectivo de la primera confirmación administrativa, aunque su día local cuente completo para importes y créditos.

Al finalizar un periodo cesará su cobertura; si otro comienza exactamente en ese fin exclusivo, la cobertura continuará sin interrupción. La expiración se calculará sin modificación administrativa ni tarea programada. El backend comprobará también la vigencia al autorizar cada operación que la requiera, sin confiar exclusivamente en una respuesta anterior de React. Una solicitud `pending` no altera la cobertura.

#### API-111 · Primera activación

La confirmación de API-103–API-106 crea la única membresía del usuario y su primer periodo, vinculado a la solicitud confirmada. El inicio efectivo será la fecha local de confirmación y se conservará su instante exacto; modalidad y referencia aceptada determinarán el vencimiento. El día de confirmación contará completo para importes y créditos, sin días anteriores ni beneficios previos a la confirmación.

Se conservan las reglas de contratación de los días 1–15 y desde el 16 y los ejemplos de octubre de 2026 de [1.3 de contexto](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), R03 y CU-25. Los efectos de créditos y trazabilidad se coordinarán según API-106 y el modelo; no se crea otra operación HTTP.

#### API-112 · Renovación anticipada

Si al confirmar continúa activa la membresía, se conservará esta y se añadirá un nuevo periodo desde el vencimiento de la cobertura previamente confirmada, incluso cuando ya existan varios periodos consecutivos. Se incorporarán los meses completos de la modalidad seleccionada, por su precio total y sin tramo proporcional adicional; no se perderán días pendientes ni se solaparán periodos.

Los periodos históricos y su modalidad no se modifican ni se amplían físicamente y no se crea otra membresía. El nuevo inicio puede ser futuro: entonces `currentPeriod` seguirá siendo el vigente y `latestPeriod` el nuevo periodo confirmado. No se asignarán automáticamente créditos de meses futuros antes de que corresponda según R04; sus garantías de coordinación se concretan en API-118/API-119 y los contratos completos de créditos quedan en API-B04.

#### API-113 · Renovación de membresía expirada

Se reutilizará la membresía existente y se creará un nuevo periodo desde la fecha local de confirmación, con vencimiento calculado como en la primera activación. No se recuperará retroactivamente el tiempo sin cobertura ni se facturarán o acreditarán días anteriores; se conservarán los periodos y el historial. La modalidad podrá diferir de la anterior.

Según API-98, el cambio del mes local desde la última aceptación exige una nueva aceptación; también la exige la expiración durante una renovación pendiente si altera las condiciones económicas o el periodo ofrecidos y aceptados. La reducción ordinaria del importe definitivo por confirmar más tarde dentro del mismo mes no la exige por sí sola. No se añaden estados persistentes de reactivación ni entidades.

#### API-114 · Caducidad y conservación de derechos

Al expirar se conservarán la cuenta activa, salvo desactivación administrativa independiente, los datos personales, la membresía y sus periodos, el historial, el saldo acumulado y las reservas anteriores. Las reservas exclusivas confirmadas válidamente mientras estaba activa no se cancelarán automáticamente ni se devolverán créditos por la mera expiración. No podrán iniciarse nuevas operaciones que exijan membresía activa hasta recuperar esa condición.

La expiración no elimina datos. El backend aplicará API-110 junto con R02 y R03F05; los contratos de créditos, rutas, salidas y reservas quedan en API-B04, API-B06, API-B07 y API-B09.

**Verificaciones documentales previstas:** los escenarios se relacionan con las pruebas existentes de [R03F02](03_requisitos_rftp.md#r03f02--activación-de-la-membresía), [R03F03](03_requisitos_rftp.md#r03f03--renovación-de-la-membresía), [R03F04](03_requisitos_rftp.md#r03f04--consulta-y-vigencia-de-la-membresía) y [R03F05](03_requisitos_rftp.md#r03f05--aplicación-de-los-efectos-de-la-membresía):

| Escenario previsto | Referencias existentes |
| --- | --- |
| Inicio efectivo, fin exclusivo, ausencia de beneficios previos y solicitud pendiente | R03F02T01P01, R03F04T01P03/P05 y R03F05T01P03 |
| Continuidad de periodos consecutivos y renovación con distinta modalidad | R03F03T02P01–P05 y R03F04T01P01/P02/P05 |
| Renovación expirada y conservación de historial | R03F03T03P01–P03 y R03F05T02P03 |
| Confirmación en días distintos del mismo mes; cambio de mes y nueva aceptación | R03F02T01P08–P10 |
| Días 29, 30 y 31, febrero bisiesto y no bisiesto, y cambios de horario | R03F02T01P11/P12 y R03F04T01P05 |
| Conservación de cuenta, datos, saldo y reservas tras expirar | R03F05T02P01–P05 |

Son relaciones documentales con pruebas previstas, no pruebas de aplicación ejecutadas. Los ejemplos y la revisión documental conjunta se recogen en API-B03.7; las pruebas de aplicación permanecen pendientes.

### API-B03.6 · Integridad, concurrencia y coordinación con créditos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-115–API-121 concretan las garantías de API-B03.3–API-B03.5 conforme a D03, R03, R04F02, R12 y [AT-21](06_arquitectura.md#54-at-21--transacciones-concurrencia-e-idempotencia). Atienden las remisiones anteriores a este apartado, conservando la validación pendiente del protocolo global de bloqueos y de su implementación. No añaden operaciones HTTP ni desarrollan los contratos completos de créditos o auditoría.

#### API-115 · Integridad de solicitudes, membresías y periodos

Tras cada operación confirmada se mantendrán las invariantes de [4.3.1](05_modelo_de_datos.md#431-membresías-y-confirmación-de-solicitudes), [5.3.2](05_modelo_de_datos.md#532-membresías-y-solicitudes) y [5.3.3 del modelo](05_modelo_de_datos.md#533-periodos-y-propuesta-de-exclusión-temporal):

| Invariante | Responsabilidad documentada |
| --- | --- |
| Como máximo una membresía por usuario y una solicitud `pending` por usuario | Unicidad de `memberships.mbr_usr_id` e índice único parcial de solicitudes pendientes |
| Cada solicitud confirmada origina exactamente un periodo y cada periodo procede de una única solicitud confirmada | FK obligatoria y unicidad de `membership_periods.mpe_mrq_id` limitan las referencias y duplicados; el servicio transaccional comprueba el estado y la existencia del periodo requerido |
| Una solicitud pendiente no tiene periodo confirmado; solicitud, membresía y periodo corresponden al mismo usuario | Comprobaciones coordinadas entre tablas del servicio transaccional; las FK por sí solas no acreditan estas condiciones |
| Toda membresía creada tiene al menos un periodo confirmado | Creación conjunta de membresía y primer periodo; una unicidad no garantiza su existencia |
| Periodos sin solapamientos; se admiten periodos consecutivos con fin exclusivo e inicio inclusivo coincidentes | Restricciones de fechas y propuesta de exclusión temporal GiST con `btree_gist`; comprobación coordinada del servicio |
| Modalidades y estados válidos, fechas coherentes y condiciones históricas conservadas | Dominios y comprobaciones de fila del modelo, junto con selección de tarifas, validación de aceptación y protección de históricos por el servicio |

Se conservan esas restricciones documentadas sin añadir otras. La disponibilidad de `btree_gist`, la materialización de la exclusión temporal y sus pruebas siguen pendientes; no se atribuye a la propuesta una garantía ya ejecutada.

#### API-116 · Coordinación transaccional de membresías

Se aplicará el aislamiento inicial `READ COMMITTED`, con una única conexión `pg` adquirida y compartida durante toda la transacción funcional, bloqueos explícitos de filas cuando corresponda y revalidación de identidad, titularidad, permisos, estados, versiones y condiciones después de adquirir los bloqueos necesarios. Los cambios obligatorios se confirmarán o revertirán conjuntamente, conforme a AT-21 y [5.4.1 del modelo](05_modelo_de_datos.md#541-confirmación-de-membresías).

La confirmación coordinará solicitud pendiente, membresía existente o su creación, nuevo periodo, cuenta personal de créditos, movimientos y saldos correspondientes y registro funcional obligatorio. Esta enumeración de efectos no establece un orden de bloqueo.

Se conserva expresamente la [propuesta común de 5.4.11](05_modelo_de_datos.md#5411-propuesta-común-de-orden-de-bloqueos-y-dependencias): establecimientos y usuarios; rutas y productos; solicitudes y membresías; eventos, salidas, bloques y reservas; cuentas de créditos; y archivos. Dentro de cada nivel, la propuesta ordena por tabla y PK ascendente, y las cuentas por `cac_id` ascendente. Solo afecta a las filas necesarias; los periodos se modifican tras coordinar su raíz y el registro común se inserta al final, antes de confirmar. El orden global sigue siendo una **propuesta técnica pendiente de validación**, no un protocolo adoptado definitivamente ni demostrado.

Se mantiene la garantía ya acordada de [4.3.3 del modelo](05_modelo_de_datos.md#433-asignaciones-por-membresía): adquirir el bloqueo de la cuenta personal antes de consultar cobertura y acumulado de créditos, y mantenerlo hasta confirmar o revertir. Coordinar antes la raíz de membresía no autoriza a anticipar esas lecturas. El saldo también se releerá bajo bloqueo según [5.4.3](05_modelo_de_datos.md#543-saldo-movimiento-y-concurrencia-en-una-cuenta). No se fijan instrucciones SQL ni niveles de bloqueo o aislamiento adicionales.

#### API-117 · Conflictos entre operaciones simultáneas

Las operaciones volverán a comprobar el estado persistido bajo la coordinación correspondiente:

| Operaciones concurrentes | Garantía requerida |
| --- | --- |
| Dos creaciones de solicitudes pendientes del mismo usuario | No se crean dos solicitudes pendientes; la comprobación previa se complementa con el índice único parcial |
| Dos modificaciones de una solicitud | Una versión anterior no sobrescribe una aceptación posterior |
| Modificación y confirmación | No se confirman una versión obsoleta ni condiciones sin aceptación vigente |
| Dos confirmaciones administrativas | La solicitud solo origina un periodo y los créditos correspondientes una vez |
| Confirmación y operaciones de créditos relacionadas | Bloqueo de cuenta, lecturas actualizadas y coordinación de saldo, movimientos y acumulado impiden abonos duplicados o resultados inconsistentes |

Los conflictos funcionales se comunicarán mediante `409 Conflict`, según API-B01, API-100 y API-106. Por ejemplo, ante dos confirmaciones simultáneas de una misma solicitud, solo una podrá completarse válidamente; la otra reconocerá el estado ya confirmado y no generará nuevos efectos, sin presuponer cuál prevalece. Una operación revertida no quedará registrada como completada en la auditoría funcional. No se añaden mecanismos de idempotencia ni estados intermedios.

#### API-118 · Coordinación de créditos por mes natural

Se conservan R04F02, [4.3.3](05_modelo_de_datos.md#433-asignaciones-por-membresía) y [5.4.5 del modelo](05_modelo_de_datos.md#545-asignaciones-mensuales-y-coordinación-con-reservas). Bajo el bloqueo de cuenta exigido por API-116, para cada usuario y mes natural se procederá a:

1. Identificar todos los periodos confirmados que aporten cobertura al mes.
2. Obtener la unión de sus días cubiertos dentro del mes, respetando inicio inclusivo y fin exclusivo y contando cada día una sola vez.
3. Calcular `1200 × días cubiertos / días naturales del mes`.
4. Redondear el total una sola vez al entero más cercano, con los medios hacia arriba.
5. Consultar los abonos por membresía ya registrados para ese usuario y mes, con independencia del periodo asociado a cada movimiento y del saldo disponible.
6. Restar esos abonos del total calculado y generar únicamente un abono adicional si la diferencia es positiva.

La base es de **1.200 créditos enteros por mes completamente cubierto**. Se conserva el ejemplo de octubre de 2026: del 16 al 31, ambos incluidos, corresponden 619 créditos. Consumos, ajustes y transferencias de otros tipos no forman parte del acumulado de asignaciones por membresía; tampoco se sumarán prorrateos redondeados de forma independiente.

La cobertura no se limita al periodo asociado a un movimiento. Ese periodo se elegirá entre los que aportan cobertura al mes, por mayor `mpe_start_date` y, a igualdad, menor `mpe_id`, según el criterio confirmado del modelo. No habrá unicidad por usuario–mes ni periodo–mes que impida varios abonos legítimos por ampliación. La prevención de duplicados corresponde al bloqueo de cuenta, la lectura actualizada del acumulado y la transacción, sin desarrollar aquí la consulta completa de movimientos de API-B04.

#### API-119 · Asignaciones durante la confirmación

Se distinguen los efectos inmediatos de la confirmación:

| Situación | Tratamiento de créditos |
| --- | --- |
| Primera activación | Calcular la cobertura del mes local de confirmación y conceder inmediatamente el proporcional correspondiente, contando completo ese día y sin acreditar días anteriores |
| Renovación anticipada | Incorporar el nuevo periodo; si solo amplía meses futuros, no adelantar sus créditos y permitir `creditsAssigned: 0` |
| Renovación tras expirar | Calcular la nueva cobertura desde la confirmación, considerando lo ya asignado por membresía en ese mes y abonando solo la diferencia positiva |

Ampliar la cobertura de un mes ya acreditado no generará un segundo abono completo ni perderá la diferencia adicional procedente. No se registrarán movimientos ficticios de cero créditos. `creditsAssigned` conserva el significado de API-105: cantidad asignada inmediatamente por esta operación, sin representar el saldo total ni asignaciones futuras.

Los créditos de meses posteriores se asignarán cuando corresponda según R04. El proceso periódico y sus contratos quedan en API-B04; no se fija otro mecanismo técnico de ejecución.

#### API-120 · Atomicidad de créditos y auditoría

Solicitud confirmada, membresía, periodo, cuenta personal, movimientos necesarios, saldo resultante y registro funcional obligatorio formarán parte de la misma transacción PostgreSQL. Si falla cualquier efecto obligatorio se revertirá la operación completa, conforme a API-106 y [R12F04](03_requisitos_rftp.md#r12f04--integridad-y-protección-de-la-trazabilidad).

No podrán quedar confirmadas una solicitud sin periodo, una membresía nueva sin primer periodo, un periodo con asignación inmediata obligatoria omitida, un incremento de saldo sin su movimiento, un movimiento sin saldo consistente ni una operación sin su auditoría requerida. Tampoco persistirá una auditoría de operación completada si se revierte la transacción funcional.

La auditoría funcional persistida se distingue de los registros técnicos de diagnóstico de AT-20. Se reutilizan las definiciones del modelo sin duplicar tipos de operación ni movimientos; sus representaciones y endpoints completos corresponden a API-B04 y API-B12. Estas garantías siguen pendientes de implementación y pruebas reales.

#### API-121 · Reintentos, duplicados y resultados ambiguos

Se mantiene la estrategia de AT-21:

| Situación | Tratamiento |
| --- | --- |
| Conflicto técnico transitorio | Podrá justificar reintentos controlados y limitados desde el backend, repitiendo la transacción completa con nuevas lecturas y validaciones; se contemplan `40001` y `40P01`, con límites y esperas concretos pendientes |
| Error de negocio | Devolver el error HTTP previsto, sin efectos parciales ni reintentos automáticos indiscriminados |
| Petición repetida o confirmación incierta | Consultar el estado persistido antes de repetir; utilizar identificador estable, estado y versiones de la solicitud cuando permitan reconocer con seguridad el resultado |

Una transacción revertida no tiene los efectos de una operación completada cuya respuesta HTTP se perdió. En este último caso, una solicitud ya confirmada no generará otro periodo ni créditos; intentar confirmarla de nuevo mantiene el `409 Conflict` acordado. No se promete recuperar automáticamente una respuesta anterior idéntica ni una garantía universal de ejecución exactamente una vez, ni se añaden tablas o tokens de idempotencia.

El cliente no repetirá automáticamente una mutación sensible de resultado incierto. El listado de solicitudes pendientes, por sí solo, no demuestra todos los resultados históricos de confirmación ni basta para decidir una repetición segura; no se añade un endpoint de recuperación.

**Límites y dependencias:** API-B04 conserva los contratos completos de créditos y la asignación periódica; API-B09, las reservas relacionadas; API-B12, la auditoría y sus consultas; y API-B03.7, los ejemplos HTTP, trazabilidad, escenarios y cierre documental. La validación del orden global, límites de reintentos y mecanismos concretos por operación, junto con implementación y pruebas reales de integridad y concurrencia, continúa pendiente conforme a AT-17 y AT-21. No se añaden infraestructura, bibliotecas, entidades, columnas, estados o endpoints ni se alteran calendarios o tarifas.

### API-B03.7 · Ejemplos HTTP, trazabilidad, verificación y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado revisa API-88–API-121 sin crear decisiones adicionales. Todos los ejemplos siguientes son ilustrativos: datos ficticios y respuestas construidas documentalmente, sin API ejecutada ni información persistida. `example.com`, las cookies y los tokens son referencias ficticias; no son credenciales válidas ni fijan el dominio pendiente de API-37. Se reutilizan `about:blank` y los errores existentes, sin nuevos tipos de problema.

#### Ejemplos HTTP de membresías

Los ejemplos B03-01–B03-13 describen hitos ficticios de Nora Vega (usuario 60) y Bruno Lago (61), con sus propias sesiones y un administrador general activo. Las variantes B03-14–B03-18 señalan su contexto temporal. Las consultas privadas exigen cuenta activa; las mutaciones añaden CSRF. La obtención de sesión y token corresponde a API-B02. No se incluyen secretos, cabeceras Location sin recurso individual definido ni operaciones de detalle o historial adicionales.

##### Ejemplo B03-01 · Modalidades públicas

Consulta pública conforme a API-88/API-89; no requiere sesión.

Solicitud ilustrativa:

```http
GET /api/v1/membership-plans HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "code": "monthly",
      "months": 1,
      "totalPriceEur": "10.00",
      "monthlyPriceEur": "10.00"
    },
    {
      "code": "quarterly",
      "months": 3,
      "totalPriceEur": "27.00",
      "monthlyPriceEur": "9.00"
    },
    {
      "code": "semiannual",
      "months": 6,
      "totalPriceEur": "48.00",
      "monthlyPriceEur": "8.00"
    },
    {
      "code": "annual",
      "months": 12,
      "totalPriceEur": "84.00",
      "monthlyPriceEur": "7.00"
    }
  ]
}
```

##### Ejemplo B03-02 · Usuario sin membresía

Nora consulta antes de su primera solicitud, el 15/10/2026; las ausencias son una respuesta correcta de API-108.

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "membership": null,
  "pendingRequest": null
}
```

##### Ejemplo B03-03 · Condiciones informativas

El 15/10/2026 Nora consulta una primera activación semestral: 17/31 × 8 + 5 × 8 = 44,39 €. El GET no persiste versiones ni aceptación (API-95).

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me/quote?plan=semiannual HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "plan": "semiannual",
  "months": 6,
  "totalPriceEur": "48.00",
  "monthlyPriceEur": "8.00",
  "referenceDate": "2026-10-15",
  "endDate": "2027-04-01",
  "estimatedAmountEur": "44.39"
}
```

##### Ejemplo B03-04 · Creación con aceptación expresa

Nora acepta las condiciones anteriores el 15/10/2026. El servidor crea la solicitud 80, sin membresía ni beneficios (API-96/API-99). No se añade Location porque no hay una consulta individual de solicitudes definida.

Solicitud ilustrativa:

```http
POST /api/v1/membership-requests HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-nora-ilustrativo
Content-Type: application/json

{
  "plan": "semiannual",
  "acceptedConditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  }
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "80",
  "plan": "semiannual",
  "status": "pending",
  "requestedAt": "2026-10-15T08:00:00Z",
  "conditionsVersion": 1,
  "acceptedVersion": 1,
  "conditionsUpdatedAt": null,
  "acceptedAt": "2026-10-15T08:00:00Z",
  "conditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  },
  "requiresAcceptance": false
}
```

##### Ejemplo B03-05 · Consulta con solicitud pendiente

Después de la creación, la solicitud 80 permanece pendiente; todavía no existe membresía (API-99/API-108).

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "membership": null,
  "pendingRequest": {
    "id": "80",
    "plan": "semiannual",
    "status": "pending",
    "requestedAt": "2026-10-15T08:00:00Z",
    "conditionsVersion": 1,
    "acceptedVersion": 1,
    "conditionsUpdatedAt": null,
    "acceptedAt": "2026-10-15T08:00:00Z",
    "conditions": {
      "months": 6,
      "totalPriceEur": "48.00",
      "monthlyPriceEur": "8.00",
      "referenceDate": "2026-10-15",
      "endDate": "2027-04-01",
      "estimatedAmountEur": "44.39"
    },
    "requiresAcceptance": false
  }
}
```

##### Ejemplo B03-06 · Primera confirmación y créditos

El administrador confirma la solicitud 80 el 16/10/2026 a las 08:00:00Z. No cambió el mes ni las condiciones ofrecidas: la variación ordinaria reduce el importe a 16/31 × 8 + 5 × 8 = 44,13 €, sin nueva aceptación. Se crean membresía 20 y periodo 70; 1200 × 16/31 redondeado corresponde a 619 créditos (API-103–API-106 y API-118/API-119).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/80/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 1
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "requestId": "80",
  "membershipId": "20",
  "periodId": "70",
  "plan": "semiannual",
  "startDate": "2026-10-16",
  "endDate": "2027-04-01",
  "confirmedAmountEur": "44.13",
  "creditsAssigned": 619
}
```

##### Ejemplo B03-07 · Modificación de modalidad pendiente

El 20/11/2026 Nora ya tiene otra solicitud, 81, de renovación mensual pendiente y versión 1. Mediante PATCH elige la semestral y acepta las condiciones calculadas desde el vencimiento confirmado, 01/04/2027. La misma solicitud avanza a versión 2 (API-97); no se altera el periodo 70.

Solicitud ilustrativa:

```http
PATCH /api/v1/membership-requests/81 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-nora-ilustrativo
Content-Type: application/json

{
  "plan": "semiannual",
  "conditionsVersion": 1,
  "acceptedConditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-11-20",
    "endDate": "2027-10-01",
    "estimatedAmountEur": "48.00"
  }
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "81",
  "plan": "semiannual",
  "status": "pending",
  "requestedAt": "2026-11-20T09:00:00Z",
  "conditionsVersion": 2,
  "acceptedVersion": 2,
  "conditionsUpdatedAt": "2026-11-20T09:05:00Z",
  "acceptedAt": "2026-11-20T09:05:00Z",
  "conditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-11-20",
    "endDate": "2027-10-01",
    "estimatedAmountEur": "48.00"
  },
  "requiresAcceptance": false
}
```

##### Ejemplo B03-08 · Listado administrativo y aceptación desactualizada

El 20/11/2026, antes de las siguientes actuaciones, se listan dos solicitudes pending por fecha ascendente. La 82 de Bruno conserva sus condiciones de octubre y requiere nueva aceptación por cambio de mes; el GET no las sustituye ni incrementa versiones. La 81 de Nora tiene aceptación vigente. Los datos applicant son exclusivos de la administración autorizada (API-101/API-102).

Solicitud ilustrativa:

```http
GET /api/v1/admin/membership-requests?page=1&pageSize=20 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "82",
      "plan": "monthly",
      "status": "pending",
      "requestedAt": "2026-10-15T09:00:00Z",
      "conditionsVersion": 1,
      "acceptedVersion": 1,
      "conditionsUpdatedAt": null,
      "acceptedAt": "2026-10-15T09:00:00Z",
      "conditions": {
        "months": 1,
        "totalPriceEur": "10.00",
        "monthlyPriceEur": "10.00",
        "referenceDate": "2026-10-15",
        "endDate": "2026-11-01",
        "estimatedAmountEur": "5.48"
      },
      "requiresAcceptance": true,
      "applicant": {
        "id": "61",
        "name": "Bruno",
        "lastName": "Lago",
        "email": "bruno@example.com"
      }
    },
    {
      "id": "81",
      "plan": "semiannual",
      "status": "pending",
      "requestedAt": "2026-11-20T09:00:00Z",
      "conditionsVersion": 2,
      "acceptedVersion": 2,
      "conditionsUpdatedAt": "2026-11-20T09:05:00Z",
      "acceptedAt": "2026-11-20T09:05:00Z",
      "conditions": {
        "months": 6,
        "totalPriceEur": "48.00",
        "monthlyPriceEur": "8.00",
        "referenceDate": "2026-11-20",
        "endDate": "2027-10-01",
        "estimatedAmountEur": "48.00"
      },
      "requiresAcceptance": false,
      "applicant": {
        "id": "60",
        "name": "Nora",
        "lastName": "Vega",
        "email": "nora@example.com"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

##### Ejemplo B03-09 · Aceptación desactualizada: 409

Variante del 20/11/2026 anterior a la nueva aceptación de Bruno: la versión recibida coincide con la persistida, pero su aceptación pertenece a octubre. Se rechaza confirmar 82 y se conserva pending, sin efectos parciales (API-98/API-104/API-106).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/82/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 1
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "La solicitud requiere una nueva aceptación de las condiciones vigentes."
}
```

##### Ejemplo B03-10 · Nueva aceptación de la misma solicitud

Bruno consulta sus condiciones actualizadas y las acepta el 20/11/2026 a las 10:00:00Z. Conserva modalidad mensual e identificador 82; el servidor avanza la versión a 2. Desde el día 20 se incluyen 11 días de noviembre más diciembre completo: 11/30 × 10 + 10 = 13,67 €, con fin exclusivo 01/01/2027. Este PATCH no confirma la membresía (API-97/API-98).

Solicitud ilustrativa:

```http
PATCH /api/v1/membership-requests/82 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-bruno-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-bruno-ilustrativo
Content-Type: application/json

{
  "plan": "monthly",
  "conditionsVersion": 1,
  "acceptedConditions": {
    "months": 1,
    "totalPriceEur": "10.00",
    "monthlyPriceEur": "10.00",
    "referenceDate": "2026-11-20",
    "endDate": "2027-01-01",
    "estimatedAmountEur": "13.67"
  }
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "82",
  "plan": "monthly",
  "status": "pending",
  "requestedAt": "2026-10-15T09:00:00Z",
  "conditionsVersion": 2,
  "acceptedVersion": 2,
  "conditionsUpdatedAt": "2026-11-20T10:00:00Z",
  "acceptedAt": "2026-11-20T10:00:00Z",
  "conditions": {
    "months": 1,
    "totalPriceEur": "10.00",
    "monthlyPriceEur": "10.00",
    "referenceDate": "2026-11-20",
    "endDate": "2027-01-01",
    "estimatedAmountEur": "13.67"
  },
  "requiresAcceptance": false
}
```

##### Ejemplo B03-11 · Versión administrativa obsoleta: 409

Antes de confirmar 81, un administrador intenta usar la versión 1 revisada antes del PATCH de Nora. La versión actual es 2; se rechaza sin cambiar la solicitud (API-103/API-117).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 1
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "La versión revisada ya no coincide con la versión actual de la solicitud."
}
```

##### Ejemplo B03-12 · Confirmación anticipada sin adelantar créditos

El 20/11/2026, tras revisar la versión 2, el administrador confirma 81. Añade seis meses desde el 01/04/2027; conserva membresía 20 y periodo 70 y crea el 71. La tarifa es 48,00 € y no amplía cobertura del mes actual: creditsAssigned es cero sin movimiento ficticio de cero (API-105/API-112/API-119).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 2
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "requestId": "81",
  "membershipId": "20",
  "periodId": "71",
  "plan": "semiannual",
  "startDate": "2027-04-01",
  "endDate": "2027-10-01",
  "confirmedAmountEur": "48.00",
  "creditsAssigned": 0
}
```

##### Ejemplo B03-13 · Periodo vigente y último periodo confirmado

Después de confirmar 81 y aún en noviembre de 2026, Nora tiene cobertura actual en el periodo 70 y una renovación futura en el 71. No tiene solicitud pendiente. latestPeriod no equivale a currentPeriod (API-108/API-109).

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "membership": {
    "id": "20",
    "active": true,
    "currentPeriod": {
      "id": "70",
      "plan": "semiannual",
      "startDate": "2026-10-16",
      "endDate": "2027-04-01"
    },
    "latestPeriod": {
      "id": "71",
      "plan": "semiannual",
      "startDate": "2027-04-01",
      "endDate": "2027-10-01"
    }
  },
  "pendingRequest": null
}
```

##### Ejemplo B03-14 · Consulta privada sin autenticación: 401

Petición sin sesión autenticada; no revela información personal (API-93).

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No autorizado",
  "status": 401,
  "detail": "Es necesario iniciar sesión para acceder a este recurso."
}
```

##### Ejemplo B03-15 · Listado sin rol administrativo: 403

Nora está autenticada y activa, pero carece de rol general_administrator (API-101/API-106).

Solicitud ilustrativa:

```http
GET /api/v1/admin/membership-requests HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Acceso denegado",
  "status": 403,
  "detail": "No dispone de autorización para esta operación."
}
```

##### Ejemplo B03-16 · Confirmación sin token CSRF: 403

Variante independiente, situada antes del ejemplo B03-12: administrador autenticado y activo, pero sin X-CSRF-Token. Se rechaza antes de efectos funcionales, sin revelar el token esperado (API-55/API-106).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
Content-Type: application/json

{
  "conditionsVersion": 2
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Verificación de seguridad rechazada",
  "status": 403,
  "detail": "La comprobación CSRF ha fallado. Recupere el contexto de seguridad antes de solicitar de nuevo la operación."
}
```

##### Ejemplo B03-17 · Tipo de versión inválido: 422

Variante independiente anterior a B03-12, con sesión administrativa y token válidos. El JSON es interpretable, pero conditionsVersion es una cadena; no se convierte automáticamente a entero (API-21/API-33/API-103/API-106).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": "2"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Datos no válidos",
  "status": 422,
  "detail": "Los datos enviados no cumplen el contrato.",
  "errors": [
    {
      "source": "body",
      "field": "/conditionsVersion",
      "code": "invalid_type",
      "detail": "La versión debe ser un entero JSON positivo."
    }
  ]
}
```

##### Ejemplo B03-18 · Solicitud ya confirmada: 409

Variante posterior a B03-12: una petición repetida sobre 81 reconoce que ya está confirmed y no crea otro periodo, créditos ni auditoría adicional de una nueva confirmación. No devuelve automáticamente la respuesta anterior. Esto ilustra el rechazo contractual y no prescribe reintentos del cliente ante respuestas perdidas (API-106/API-121).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 2
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "La solicitud ya ha sido confirmada."
}
```

#### Matriz de trazabilidad de API-B03

La matriz relaciona contratos con trabajo y pruebas **previstos** en [RFTP](03_requisitos_rftp.md). No acredita implementación ni ejecución. Las referencias a tareas de interfaz o cálculo dan cobertura funcional a la operación; no equivalen por sí solas a pruebas HTTP completas. Las consultas y solicitudes propias corresponden a [CU-09](04_casos_de_uso.md#cu-09--solicitar-o-renovar-una-membresía); la confirmación administrativa, a [CU-25](04_casos_de_uso.md#cu-25--confirmar-activaciones-y-renovaciones-de-membresía). Se conservan los permisos de [02](02_actores_y_permisos.md) y [REC-03](07_navegacion_e_interfaces.md#53-rec-03--solicitud-y-renovación-de-membresía).

| Operación | Decisiones | Funciones RFTP | Caso de uso | Actor y permiso | Interfaces | Tareas y pruebas existentes relacionadas |
| --- | --- | --- | --- | --- | --- | --- |
| `GET /api/v1/membership-plans` | API-88/API-89 | R03F01 | CU-09 | Acceso público; solicitar requiere cuenta activa | IF-15 como consumidor; no crea pantalla pública | R03F01T04; R03F01T04P04 para modalidades y tarifas; cobertura HTTP específica por verificar |
| `GET /api/v1/memberships/me` | API-90/API-91, API-93, API-99, API-108–API-110 y API-114 | R03F04/R03F05; R02F06 | CU-09 | Usuario autenticado, cuenta activa, identidad propia | IF-13/IF-15 | R03F04T01, R03F04T02, R03F04T03; R03F04T02P01, R03F04T02P02, R03F04T02P03, R03F04T02P04 |
| `GET /api/v1/memberships/me/quote?plan=semiannual` | API-92/API-93 y API-95 | R03F01/R03F02/R03F03 | CU-09; reglas de CU-25 | Usuario autenticado y cuenta activa; cálculo propio sin efectos | IF-15 | R03F01T04 y R03F02T01; R03F01T04P04, R03F02T01P06, R03F02T01P07, R03F02T01P08 como base de cálculo; verificar además el contrato HTTP sin persistencia |
| `POST /api/v1/membership-requests` | API-94, API-96, API-98–API-100 y API-115–API-117 | R03F01/R03F03; R02F06 | CU-09 | Usuario autenticado y activo; identidad de sesión y CSRF | IF-15 | R03F01T02 y R03F01T04; R03F01T02P01, R03F01T02P04, R03F01T02P05, R03F01T02P06, R03F01T02P07; R03F03T01P01 y R03F03T01P02 para renovaciones |
| `PATCH /api/v1/membership-requests/{id}` | API-97–API-100 y API-115–API-117 | R03F01/R03F03; R02F06 | CU-09 | Titular autenticado y activo; solicitud pendiente, versión y CSRF | IF-15 | R03F01T03, R03F01T04 y R03F03T01; R03F01T03P01, R03F01T03P03, R03F01T03P04, R03F01T04P05, R03F03T01P04 |
| `GET /api/v1/admin/membership-requests` | API-101/API-102 | R03F02; R02F05 | CU-25 | Administrador general autenticado y activo | IF-28 | R03F02T02 y R03F02T03; R03F02T02P01, R03F02T02P02, R03F02T03P01; paginación y representación por verificar mediante HTTP |
| `POST /api/v1/admin/membership-requests/{id}/confirm` | API-103–API-106 y API-111–API-121 | R03F02/R03F03; integración parcial R04F02, R12F02/R12F04 | CU-25 | Administrador general autenticado y activo; versión vigente, aceptación y CSRF | IF-28; resultado en IF-15, créditos en IF-16 | R03F02T01, R03F03T02, R03F03T03, R04F02T02, R12F04T01; R03F02T01P08, R03F02T01P10, R03F03T02P05, R03F03T03P03, R04F02T02P04, R12F02T01P03, R12F04T01P02, R12F04T01P03, R12F04T01P07 |

Las operaciones privadas comparten R02F01T02, R02F03T01 y R02F06T02: R02F01T02P02, R02F01T02P03, R02F03T01P02 y R02F06T02P01 comprueban autenticación, identidad y cuenta activa; las administrativas añaden R02F05T01 y R02F05T01P01, R02F05T01P02 y R02F05T01P03. La titularidad de PATCH se relaciona con R02F06T01P03. CSRF y los contratos HTTP requieren las verificaciones previstas de AT-17/AT-19, sin atribuirles identificadores de prueba RFTP nuevos.

La integración de créditos y auditoría es parcial respecto a sus requisitos completos: API-B04 desarrollará saldos, movimientos y asignación periódica; API-B09, reservas y efectos relacionados; API-B12, auditoría funcional y consultas. La matriz no declara cerrados esos bloques ni los requisitos completos R04 o R12.

#### Escenarios de verificación previstos de API-B03

Todos los escenarios siguientes están **PENDIENTES DE IMPLEMENTACIÓN Y EJECUCIÓN**. Se reutilizan las pruebas existentes; cuando una referencia funcional no cubre por sí sola la forma HTTP o una carrera concurrente, se indica la comprobación adicional prevista por AT-17/AT-21, sin crear identificadores ni presentar resultados superados.

| Escenario y resultado esperado | Referencias existentes y alcance previsto |
| --- | --- |
| Primera activación entre los días 1–15: fecha de confirmación como inicio y calendario de la referencia aceptada | R03F02T01P01, R03F02T01P02 y R03F02T01P06; API-104/API-111 |
| Contratación desde el día 16: tramo proporcional más meses completos | R03F02T01P03 y R03F02T01P07; reglas y ejemplos de 1.3 de contexto |
| Diferencia ordinaria entre estimación y confirmación posterior del mismo mes, sin exigir otra aceptación | R03F02T01P08 y R03F02T01P11; ejemplos B03-03/B03-06 y API-98 |
| Cambio de mes: conservar solicitud, recalcular y aceptar de nuevo antes de confirmar | R03F01T02P07, R03F01T04P05, R03F02T01P09 y R03F02T01P10; ejemplos B03-08–B03-10 |
| Renovación anticipada, incluso con modalidad diferente, desde el final de toda la cobertura confirmada | R03F03T02P01, R03F03T02P02, R03F03T02P04 y R03F03T02P05; API-112 y ejemplos B03-07/B03-12 |
| Renovación expirada sin recuperar días anteriores ni crear otra membresía | R03F03T03P01 y R03F03T03P02; API-113 |
| Expiración durante solicitud pendiente: nueva aceptación si altera condiciones o periodo, incluso dentro del mismo mes | R03F03T03P03 como escenario base, con las precisiones funcionales de CU-09 FA-07 y CU-25 FA-08; completar verificación de API-98/API-113 conforme a AT-17 |
| Periodos consecutivos sin interrupción; currentPeriod vigente y latestPeriod futuro o histórico según corresponda | R03F03T02P01, R03F04T01P01, R03F04T01P02 y R03F04T01P05 como base; completar representación HTTP de API-108/API-109, sin inventar prueba RFTP específica |
| Inicio inclusivo y fin exclusivo, sin beneficios antes del instante efectivo de primera confirmación | R03F04T01P05 y R03F02T01P11; API-110 |
| Días 29, 30 y 31, febrero bisiesto y no bisiesto y cambios de horario en Europe/Madrid | R03F02T01P12 y R03F04T01P05; conservar fechas civiles e importe con redondeo final |
| Solicitud pendiente sin beneficios y máximo de una pendiente por usuario | R03F01T02P04, R03F01T02P05 y R03F04T01P03; comprobar también dos POST simultáneos con PostgreSQL real conforme a AT-21 |
| Dos PATCH o PATCH y confirmación concurrentes: versión anterior sin sobrescrituras ni confirmación indebida | R03F01T03P03, R03F01T03P04 y R03F03T01P04 como base funcional; ejecución solapada y precondiciones de API-117 pendientes según AT-17/AT-21 |
| Dos confirmaciones simultáneas: un periodo por solicitud y ausencia de efectos repetidos | R03F02T01P04, R12F04T01P06 y R04F08T03P01 como base; carrera concreta de API-117 por verificar con conexiones independientes |
| Mes natural completo o parcial: 1.200 créditos o proporcional, incluidos los 619 créditos de octubre de 2026 | R04F02T01P01, R04F02T01P03, R04F02T01P05 y R04F02T02P02; API-118/API-119 |
| Ampliación, reactivación y reintentos: solo diferencia positiva del total mensual redondeado, sin duplicados | R04F02T04P01, R04F02T04P05, R04F02T04P06, R04F02T05P02, R04F02T05P03 y R04F08T03P01; integración parcial con API-B04 |
| Renovación solo de meses futuros: creditsAssigned cero, sin adelantar asignaciones ni crear movimiento de cero | R04F02T04P02 y R04F02T03P01 como base; completar verificación HTTP y transaccional de API-119; proceso periódico pendiente en API-B04 |
| Fallo en periodo, movimiento, saldo o auditoría: reversión completa sin operación funcional falsamente completada | R04F08T02P03, R12F04T01P02, R12F04T01P03 y R12F04T01P07; probar fallos reales e invariantes de API-120 en PostgreSQL |
| Expiración: cuenta, datos, historial, saldo y reservas conservados; sin cancelación o devolución por mera expiración | R03F05T02P01, R03F05T02P02, R03F05T02P03, R03F05T02P04 y R03F05T02P05; reservas exclusivas según 02 y API-114, con dependencia de API-B09 |
| Sesión, cuenta activa, rol y titularidad efectivos en backend; consulta pública sin sesión | R02F01T02P02, R02F03T01P02, R02F05T01P01, R02F05T01P02, R02F05T01P03 y R02F06T01P03; contratos y ejemplos públicos/privados por verificar con HTTP |
| CSRF válido, ausente, incorrecto o de otra sesión; rechazo antes de efectos | Verificaciones de AT-19/AT-17 y autorización de R02F06T02; no existe un identificador RFTP dedicado a cada variante CSRF |
| Cuerpos estrictos, tipos, identificadores y parámetros: 400/422/409 y RFC 9457 coherentes | R02F06T02P04 como base de igualdad entre interfaz y API; completar validación HTTP de API-B01/API-100/API-106 con AT-17; no se atribuye a esa prueba toda la validación de esquemas |
| Respuesta perdida frente a transacción revertida: consultar estado persistido y no repetir automáticamente efectos | R12F04T01P06 y R04F08T03P01 como base contra duplicados; tratamiento técnico de API-121 por verificar según AT-21, sin suponer que el listado pendiente demuestra todo el historial |

Las referencias funcionales anteriores no sustituyen las pruebas de integración con PostgreSQL 18 ni demuestran bloqueos, visibilidad tras esperas, restricciones físicas o ausencia de interbloqueos. Tampoco una comprobación sintáctica de ejemplos JSON demuestra que la aplicación responda como ellos.

#### Dependencias y concreciones posteriores de API-B03

| Ámbito | Responsabilidad pendiente |
| --- | --- |
| API-B04 | Contratos completos de créditos, consultas de saldo y movimientos, asignaciones periódicas y su ejecución técnica |
| API-B09 | Contratos de reservas y efectos coordinados sobre créditos y membresía |
| API-B12 | Contratos y consultas de auditoría funcional, manteniendo el registro obligatorio en la transacción de confirmación |
| AT-17/AT-21 y modelo de datos | Materializar y validar restricciones, incluida la propuesta GiST y btree_gist; validar el protocolo global de bloqueos, lecturas, reintentos controlados, límites y esperas y recuperación de resultados ambiguos; ejecutar pruebas reales con PostgreSQL y operaciones concurrentes |
| Configuración e implementación | Preparar esquema mediante Dbmate, servicios con conexión pg compartida, sesiones, autorización, CSRF, seguridad y errores; no se consideran configurados ni ejecutados |

El cierre de B03 cubre sus contratos y garantías documentadas. La propuesta de orden global de bloqueos conserva su estado pendiente de validación. No se asumen ejecuciones exactamente una vez, reintentos sensibles automáticos ni una consulta histórica adicional para resolver resultados inciertos.

#### Resultado de la revisión integral de API-B03

**Fecha de revisión documental:** 02/11/2026.

**Resultado de la revisión documental:** DEFINIDO DOCUMENTALMENTE para API-B03 y sus siete apartados. El contraste de API-88–API-121 con contexto, permisos, RFTP, CU-09/CU-25, modelo, arquitectura e interfaces no identifica contradicciones materiales ni decisiones funcionales esenciales sin resolver dentro del alcance confirmado. Se conservan las 121 decisiones existentes; las actividades de cierre no se numeran como decisiones nuevas.

Se han corregido remisiones documentales que todavía presentaban como pendientes las mutaciones, representaciones y coordinación ya desarrolladas en apartados posteriores. No cambian las reglas ni los contratos aprobados. Se mantienen las diferencias entre estimación aceptada e importe confirmado, entre solicitud pendiente y periodo confirmado y entre periodo vigente y último periodo confirmado. El fin es exclusivo y siempre el día 1; no se anticipan beneficios a la confirmación efectiva. La auditoría funcional comparte la transacción y se distingue del diagnóstico técnico.

Se han revisado documentalmente los 18 ejemplos HTTP, propiedades y tipos JSON, códigos de respuesta, cabeceras, fechas, tarifas, importes, versiones, aceptación, permisos, cardinalidades, créditos acumulados y ausencia de duplicados, además de enlaces, referencias y estados de seguimiento. La matriz de siete operaciones y los 22 escenarios utilizan tareas y pruebas existentes o indican expresamente su cobertura parcial y verificaciones previstas de AT-17/AT-19/AT-21. No se han implementado ni ejecutado pruebas de aplicación, PostgreSQL, seguridad o concurrencia, ni observado respuestas HTTP reales.

API-B01 y API-B02 conservan sus cierres; API-B04–API-B13 siguen pendientes. Las dependencias y verificaciones técnicas anteriores corresponden a otros bloques, configuración, implementación y pruebas; no se declaran satisfechas por este cierre.

Se mantienen exclusivamente `pending` y `confirmed` como estados de solicitud del modelo. No se incorporan cancelación o rechazo administrativo de solicitudes, pagos reales, pasarelas, renovaciones automáticas ni nuevas entidades o columnas.

---

## API-B04 · Sistema de créditos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este bloque desarrolla R04F01–R04F08 y sus relaciones con R02 y R12, [CU-10](04_casos_de_uso.md#cu-10--consultar-saldo-e-historial-de-créditos), [CU-22](04_casos_de_uso.md#cu-22--gestionar-créditos-promocionales-del-establecimiento) y [CU-26](04_casos_de_uso.md#cu-26--realizar-ajustes-administrativos-de-créditos). Mantiene las cuentas y movimientos de [4.1.8/4.1.9 del modelo](05_modelo_de_datos.md#418-credit_accounts), las convenciones de API-B01, las sesiones y CSRF de API-B02 y la coordinación con membresías de API-B03. IF-16, IF-25 e IF-29 y los resúmenes IF-13/IF-33 reutilizan estas operaciones.

API-122–API-144 están confirmadas y API-B04.1–API-B04.6 quedan definidos documentalmente. El cierre incluye los contratos, garantías y verificaciones previstas, manteniendo configuración, implementación y pruebas reales pendientes.

### API-B04.1 · Cuentas, saldos e historial

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-122 · Operaciones de consulta

Se separan saldo e historial para permitir consultas ligeras desde los resúmenes. Las seis operaciones correctas devolverán `200 OK`:

| Operación | Cuenta y ámbito autorizado |
| --- | --- |
| `GET /api/v1/credits/me` | Saldo personal de la identidad autenticada |
| `GET /api/v1/credits/me/movements` | Historial de esa cuenta personal |
| `GET /api/v1/establishments/{id}/credits` | Saldo promocional del establecimiento autorizado |
| `GET /api/v1/establishments/{id}/credits/movements` | Historial de esa cuenta promocional |
| `GET /api/v1/admin/users/{id}/credits` | Saldo personal del usuario identificado, para administración general |
| `GET /api/v1/admin/users/{id}/credits/movements` | Historial de ese usuario, para administración general |

Las rutas de establecimiento se reutilizan para gestor y administrador general conforme a sus permisos; no se duplican por rol. El backend resuelve la cuenta desde el titular de la ruta o la sesión, sin aceptar otra cuenta impuesta por el cliente. Las consultas de saldo no añaden parámetros; las de movimientos se limitan a API-125.

#### API-123 · Representación del saldo

La respuesta contendrá únicamente `balance`, entero JSON no negativo según API-27:

```json
{
  "balance": 1250
}
```

El ejemplo es ilustrativo, no una respuesta ejecutada. Una cuenta recién creada tiene saldo cero y se crea junto con su titular según [5.4.2 del modelo](05_modelo_de_datos.md#542-creación-de-titulares-establecimientos-y-servicios). La consulta no crea cuentas ni movimientos ficticios. No se incorporan equivalencias monetarias, caducidad ni valoraciones.

#### API-124 · Representación de movimientos

`CreditMovement` será la representación común de un movimiento confirmado. Todas sus propiedades estarán presentes; los datos opcionales ausentes se representarán con `null` según API-11:

| Propiedad | Tipo y origen o significado |
| --- | --- |
| `id` | string decimal BIGINT de `cmv_id`, según API-05 |
| `occurredAt` | Instante de `cmv_occurred_at`, RFC 3339 normalizado a UTC según API-25 |
| `operationType` | Código de `cmv_operation_type` confirmado en el modelo |
| `direction` | `credit` o `debit`, de `cmv_direction` |
| `amount` | Entero JSON estrictamente positivo de `cmv_amount` |
| `balanceAfter` | Entero JSON no negativo de `cmv_balance_after`; saldo de la cuenta consultada tras ese movimiento |
| `concept` | Texto obligatorio no blanco de `cmv_concept` |
| `origin` | `human` o `system`, de `cmv_origin` |
| `reasonType` | `correction`, `promotion` u `other` de `cmv_reason_type`, o `null` cuando no esté informado |
| `comment` | Texto de `cmv_comment`, o `null` cuando no esté informado |
| `details` | Objeto común de referencias pertinentes que se concreta a continuación, o `null` si no corresponde ninguna |

Se conservan los códigos y sentidos de [5.3.7 del modelo](05_modelo_de_datos.md#537-operaciones-origen-y-referencias-de-movimientos):

| `operationType` | `direction` |
| --- | --- |
| `membership_allocation` | `credit` |
| `admin_increase` | `credit` |
| `admin_decrease` | `debit` |
| `promotional_transfer` | `debit` o `credit`, uno en cada cuenta |
| `reservation_consumption` | `debit` |
| `reservation_refund` | `credit` |

`reasonType` y `comment` serán obligatorios y no blancos en los ajustes administrativos; en los demás tipos conservarán la nulabilidad y los valores existentes del modelo. Los ajustes y transferencias tendrán origen `human`; las demás operaciones conservarán el origen efectivo, sin convertir toda devolución en humana.

Cuando `details` no sea `null`, contendrá las siguientes propiedades, usando `null` en las no aplicables. Esta concreción de nombres representa referencias existentes, sin añadir datos persistentes ni modelos independientes por clase de movimiento:

| Propiedad de `details` | Fuente y aplicación |
| --- | --- |
| `membershipPeriodId` | string decimal de `cmv_mpe_id`, obligatorio en asignaciones por membresía |
| `allocationMonth` | Fecha `YYYY-MM-DD` del primer día del mes de `cmv_allocation_month`, obligatoria en asignaciones; no se deduce del instante del movimiento |
| `reservationId` | string decimal de `cmv_rsv_id`, obligatorio en consumos y devoluciones de reserva |
| `originalConsumptionId` | string decimal de `cmv_cmv_original_consumption_id`, obligatorio en devoluciones |
| `transferOperationId` | string UUID v4 de `cmv_transfer_operation_id`, obligatorio en transferencias |
| `establishmentId` | string decimal del establecimiento de origen de una transferencia, derivado de la titularidad de su cuenta promocional |
| `recipientId` | string decimal del beneficiario de una transferencia, derivado de la titularidad de su cuenta personal |

En ajustes administrativos `details` será `null`; en los otros tipos se informarán solo sus referencias aplicables, dejando las restantes propiedades a `null`. Las referencias de una transferencia se obtienen de sus dos movimientos y cuentas coordinados. No se expondrán indiscriminadamente columnas internas, responsables, correos ni datos personales adicionales. Consultar el historial promocional no permite obtener el saldo personal del beneficiario: `balanceAfter` siempre corresponde al movimiento de la cuenta cuyo historial se está consultando, nunca al movimiento contrapuesto ajeno.

Esta representación permite consultar movimientos ya existentes; no define aquí contratos de asignación periódica, consumos ni devoluciones.

#### API-125 · Historial paginado

Las tres consultas de movimientos admitirán únicamente `page` y `pageSize`, con `page=1` y `pageSize=20` por defecto, máximo `100`, y validación de enteros positivos de API-41. El orden será `occurredAt` descendente, con `id` descendente como desempate, coherente con el índice de historial del modelo.

La respuesta utilizará `items` con `CreditMovement` y `pagination` con `page`, `pageSize` y `hasNextPage`, según API-42. Una página válida sin movimientos devolverá `200 OK` y `items: []`. No habrá filtros, búsqueda, exportaciones ni ordenación configurable.

#### API-126 · Autorización y errores

Todas estas consultas requieren autenticación y cuenta activa del actor, sin exigir membresía activa:

| Actor | Consultas permitidas |
| --- | --- |
| Usuario registrado | Exclusivamente su cuenta personal mediante `me` |
| Gestor | Su cuenta personal y la cuenta promocional del establecimiento realmente asignado |
| Administrador general | Su cuenta personal, las cuentas promocionales de cualquier establecimiento y las cuentas personales por las rutas administrativas autorizadas |

Se aplican `401 Unauthorized` sin autenticación válida, `403 Forbidden` por autorización insuficiente, `404 Not Found` por recurso inexistente y `400 Bad Request` por identificadores o parámetros incorrectos, mediante RFC 9457. Los identificadores siguen API-19 y se rechazan parámetros desconocidos o repetidos indebidamente según API-38. Las respuestas privadas utilizarán `Cache-Control: no-store`. Las consultas son de solo lectura y no conceden facultades de ajuste o transferencia.

### API-B04.2 · Ajustes administrativos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-127 · Operaciones de ajuste administrativo

Las cuatro operaciones serán exclusivas del administrador general autenticado y activo:

- `POST /api/v1/admin/users/{id}/credits/increases`
- `POST /api/v1/admin/users/{id}/credits/decreases`
- `POST /api/v1/admin/establishments/{id}/credits/increases`
- `POST /api/v1/admin/establishments/{id}/credits/decreases`

Incremento y reducción son operaciones diferenciadas. El backend resuelve la cuenta desde el usuario o establecimiento identificado en la ruta; el cliente no escoge directamente una cuenta interna.

#### API-128 · Datos de entrada de ajustes

El cuerpo JSON común será estricto, con exactamente `amount`, `reasonType` y `comment`:

```json
{
  "amount": 250,
  "reasonType": "correction",
  "comment": "Rectificación de una asignación incorrecta."
}
```

El ejemplo es ilustrativo. `amount` será entero JSON estrictamente positivo; `reasonType` admitirá únicamente `correction`, `promotion` u `other`; y `comment` será texto obligatorio no blanco. No se aceptarán campos para imponer saldo, responsable, sentido ni edición de un movimiento histórico. El backend determina el responsable desde la sesión, el sentido según la operación y el saldo resultante, conservando el concepto obligatorio del modelo.

#### API-129 · Confirmación y respuesta de ajustes

IF-29 pedirá confirmación explícita antes del POST definitivo, mostrando destinatario, operación, cantidad, motivo y comentario. Cancelarla no enviará ninguna petición de ajuste. Un ajuste completado devolverá `201 Created` con `CreditMovement`, incluido `balanceAfter`, y tipo `admin_increase`/`credit` o `admin_decrease`/`debit` según corresponda.

El POST definitivo, recibido y validado por el backend después de la revisión y confirmación expresa del administrador en la interfaz, constituye la confirmación necesaria para ejecutar el ajuste. Así se concreta la exigencia funcional de CU-26 y [5.3.7 del modelo](05_modelo_de_datos.md#537-operaciones-origen-y-referencias-de-movimientos), sin otro endpoint, propiedad adicional ni protocolo de confirmación independiente. Se conserva el cuerpo estricto de API-128 y la autorización, CSRF y coordinación transaccional de API-130.

#### API-130 · Validación, permisos e integridad de ajustes

Se requieren sesión válida, cuenta activa del administrador, rol general y CSRF según API-55. **El administrador general puede ajustar cuentas de titulares desactivados**: la desactivación del titular no impide la intervención administrativa ni elimina sus datos o movimientos. Esta facultad no permite al titular desactivado utilizar funcionalidades privadas.

| Situación | Respuesta |
| --- | --- |
| Sin sesión válida | `401 Unauthorized` |
| Sin rol general autorizado o rechazo CSRF | `403 Forbidden` |
| Identificador inválido | `400 Bad Request` |
| Titular inexistente | `404 Not Found` |
| Cuerpo JSON interpretable que incumple el esquema | `422 Unprocessable Content` |
| Saldo insuficiente en una reducción | `409 Conflict` |

Se conserva el `400` de API-22 para JSON malformado y el formato RFC 9457. La operación autoriza, bloquea la cuenta, relee el saldo vigente, revalida, actualiza saldo y registra movimiento y auditoría obligatoria atómicamente según [5.4.3 del modelo](05_modelo_de_datos.md#543-saldo-movimiento-y-concurrencia-en-una-cuenta). Un fallo revierte todo y ninguna reducción genera saldo negativo. Los movimientos confirmados son inmutables; una corrección requiere otro movimiento compensatorio autorizado.

Las respuestas privadas utilizarán `Cache-Control: no-store`. No se reintentarán automáticamente ajustes de resultado incierto. AT-21 mantiene la conexión `pg` compartida, el aislamiento inicial `READ COMMITTED`, revalidación bajo bloqueo y reintentos técnicos controlados; la materialización, el protocolo global, los límites y esperas y las pruebas reales siguen pendientes conforme a AT-17.

### API-B04.3 · Transferencias promocionales

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-131 · Identificación del beneficiario

`GET /api/v1/establishments/{id}/credits/recipients?email=...` identificará por correo electrónico exacto a un usuario registrado. El correo sigue las convenciones de identidad de API-B02; no se ofrece coincidencia parcial, búsqueda general, listado ni paginación de usuarios. La respuesta correcta contendrá únicamente `id` como string decimal BIGINT, `name` y `lastName` como textos.

La consulta solo corresponde al gestor autenticado y activo autorizado sobre ese establecimiento. Se aplicarán minimización de datos y medidas de limitación contra enumeración y uso abusivo; sus umbrales y configuración deben concretarse y verificarse, sin incorporar infraestructura adicional ni acceso a las consultas administrativas de usuarios. Es una consulta privada sin efectos y con `Cache-Control: no-store`.

#### API-132 · Creación de transferencias

`POST /api/v1/establishments/{id}/credits/transfers` recibirá un cuerpo JSON estricto con exactamente estas cuatro propiedades:

```json
{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "concept": "Recompensa por participación en una actividad"
}
```

El ejemplo es ilustrativo, no una petición ejecutada. `transferOperationId` será una cadena obligatoria con formato UUID v4 válido, reutilizada al recuperar o reintentar la misma intención según API-135. `recipientId` seguirá el formato decimal de API-19, `amount` será entero JSON positivo y no superior al saldo promocional disponible para una transferencia nueva y `concept` será texto obligatorio no blanco. Se rechazarán propiedades desconocidas, tipos incorrectos y UUID ausentes o inválidos conforme a API-134.

El establecimiento de la ruta determina el origen sujeto a autorización; el gestor solo puede usar el asignado y el beneficiario debe ser un usuario registrado válido, sin exigir membresía activa. No se permiten transferencias entre usuarios o entre establecimientos, ni crear créditos mediante esta operación. El backend determina cuentas, permisos, saldos y movimientos.

#### API-133 · Resultado y privacidad de transferencias

Una transferencia nueva confirmada devolverá `201 Created`. Una petición repetida con el mismo UUID y los mismos datos, cuya transferencia ya esté confirmada, devolverá `200 OK` sin nuevos movimientos, cambios de saldo ni auditoría adicional. Reutilizar el UUID con datos diferentes devolverá `409 Conflict`, conforme a API-135.

Las respuestas correctas `201` y `200` contendrán el mismo objeto JSON de resultado, con exactamente estas propiedades:

| Propiedad | Tipo y significado |
| --- | --- |
| `transferOperationId` | string UUID v4 que identifica la transferencia confirmada |
| `recipientId` | Identificador BIGINT del beneficiario como string decimal, según API-05 |
| `amount` | Cantidad transferida, entero JSON positivo según API-27 |
| `occurredAt` | Instante histórico de la transferencia, obtenido del cargo promocional y normalizado a UTC según API-25 |
| `balanceAfter` | Saldo promocional histórico tras ese cargo, entero JSON no negativo de su `cmv_balance_after` |

En una repetición se recupera el resultado persistido de la transferencia identificada; `balanceAfter` no es el saldo actual del establecimiento ni se recalcula desde él. `occurredAt` conserva el instante original. Se mantienen la autorización actual y la privacidad del beneficiario: no se expone su saldo personal.

La transferencia genera dos movimientos `promotional_transfer`: cargo promocional y abono personal, de igual cantidad y con el mismo UUID. Cada uno se consultará después solo mediante su historial autorizado; reconocer una repetición no genera otra pareja.

#### API-134 · Permisos e integridad de transferencias

La operación corresponde al gestor autorizado sobre el establecimiento asignado, con sesión válida, cuenta activa y CSRF. El administrador general conserva consultas globales y ajustes de API-B04.1/API-B04.2; su rol no concede una facultad adicional de transferencia.

La transacción comprobará autorización, bloqueará las dos cuentas por `cac_id` ascendente y revalidará permisos y saldo tras adquirir ambos bloqueos. Descontará del establecimiento y abonará al usuario exactamente la misma cantidad; registrará ambos movimientos con sus respectivos saldos, el UUID común y exactamente un registro obligatorio de auditoría, cuyo principal será el cargo promocional según [5.4.4 del modelo](05_modelo_de_datos.md#544-transferencias-promocionales). Todo se confirma o revierte conjuntamente.

Se conservan XOR de titulares, FK, cantidades positivas, saldos no negativos y el índice identificador–sentido de [5.3.8](05_modelo_de_datos.md#538-identificador-de-transferencia-e-índices-de-movimientos). El índice impide duplicar cada sentido, pero no sustituye la autorización, la igualdad de cantidades ni la existencia y confirmación de la pareja completa.

Los errores seguirán RFC 9457 y las convenciones existentes: `401` sin autenticación válida, `403` por autorización insuficiente o CSRF, `400` por identificadores o parámetros inválidos o JSON malformado, `404` por recurso o beneficiario inexistente, `422` por cuerpo interpretable inválido y `409` por saldo insuficiente o conflicto de operación. Las respuestas privadas utilizarán `Cache-Control: no-store`. Estas garantías requieren implementación y validación real de concurrencia conforme a AT-17/AT-21.

#### API-135 · Idempotencia mediante UUID v4 reutilizable

Se confirma el UUID v4 generado por el cliente para cada intención nueva de transferencia, enviado con la solicitud y validado por el backend, que lo utilizará como `cmv_transfer_operation_id` de ambos movimientos. Esta decisión sustituye puntualmente la generación interna anterior mediante `gen_random_uuid()`; no cambia el tipo nativo UUID, la versión, índices, pareja de movimientos ni auditoría única del modelo.

Ante el mismo UUID, el backend contrastará establecimiento, beneficiario, cantidad y concepto, preservando los permisos actuales. Si todos coinciden con una transferencia confirmada, la reconocerá sin otro cargo, abono ni auditoría de una transferencia adicional. Si los datos difieren responderá `409 Conflict`; detectar la mera existencia del UUID no basta. Las peticiones concurrentes con igual UUID no podrán confirmar dos transferencias, utilizando restricciones y transacciones existentes y consultando el estado persistido cuando corresponda.

El frontend conserva el mismo UUID al recuperar o reintentar una intención de resultado incierto. Dos UUID distintos representan intenciones distintas; no hay garantía universal de ejecución exactamente una vez. El cliente solo propone la identidad: nunca fija permisos, saldos ni efectos confirmados. No se añaden tablas ni columnas de idempotencia.

`transferOperationId` se enviará como string UUID v4 obligatorio en la raíz del cuerpo JSON estricto de API-132. Una transferencia nueva confirmada devolverá `201 Created`; la repetición reconocida con datos iguales, `200 OK` con el resultado histórico de API-133, sin nuevos movimientos, modificaciones de saldo ni auditoría adicional. La reutilización con datos distintos devolverá `409 Conflict`. Se conservan las comprobaciones de equivalencia, autorización actual y concurrencia; su implementación y verificación real conforme a AT-21 permanecen pendientes.

### API-B04.4 · Asignación por membresía

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-136 · Ejecución automática

Se confirma una tarea diaria mediante Vercel Cron Jobs con programación `0 1 * * *`, a las 01:00 UTC. Según los [límites de Hobby](https://vercel.com/docs/cron-jobs/usage-and-pricing), la invocación puede producirse dentro de la hora 01:00–01:59 UTC, sin precisión al segundo; corresponde a 02:00–02:59 en invierno y 03:00–03:59 en verano en `Europe/Madrid`, después del comienzo del día local.

La tarea procesará asignaciones mensuales, detectará pendientes y recuperará ejecuciones anteriores fallidas sin depender de que el usuario acceda a CafeRacer. Vercel no reintenta automáticamente una invocación fallida; la siguiente ejecución diaria será el mecanismo ordinario de recuperación. La [gestión de Cron Jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs) también exige contemplar invocaciones omitidas, repetidas o solapadas. No se incorporan colas, Redis, tablas de ejecuciones ni otros servicios de programación.

#### API-137 · Asignación de créditos

El proceso diario y la confirmación administrativa reutilizarán la misma lógica de negocio y persistencia de API-118/API-119, [R04F02](03_requisitos_rftp.md#r04f02--asignación-de-créditos-por-membresía) y [4.3.3 del modelo](05_modelo_de_datos.md#433-asignaciones-por-membresía). Se conserva la base de 1.200 créditos por mes completo, la unión de días de cobertura confirmada en `Europe/Madrid` con inicio inclusivo y fin exclusivo, el redondeo único al entero más cercano con medios hacia arriba y el descuento de los abonos ya registrados para ese usuario y mes. Solo una diferencia positiva genera movimiento; nunca un movimiento de cero ni asignaciones anticipadas de meses futuros.

La asignación inmediata procedente de primera activación, renovación o reactivación seguirá dentro de la confirmación administrativa de API-B03, sin esperar al cron. Cada abono conserva `membership_allocation`, periodo asociado por el criterio determinista del modelo, mes natural cubierto, cantidad y saldo resultante. No se crea un segundo cálculo ni se confunde el mes de cobertura de `cmv_allocation_month` con el instante de registro de `cmv_occurred_at`.

#### API-138 · Recuperación y concurrencia de asignaciones

Cada ejecución comprobará el mes local actual y los meses anteriores con cobertura confirmada y créditos pendientes. La cobertura del mes histórico determina lo que corresponde recuperar; una membresía hoy expirada no elimina una asignación legítima pendiente de aquel mes. No se fija un corte que haga perder definitivamente los créditos de una ejecución omitida o interrumpida, ni se anticipan meses futuros.

Conforme a AT-21 y [5.4.5 del modelo](05_modelo_de_datos.md#545-asignaciones-mensuales-y-coordinación-con-reservas), cada abono adquiere el bloqueo de la cuenta personal antes de consultar cobertura y acumulados, relee y revalida tras adquirirlo, calcula la diferencia positiva y confirma conjuntamente movimiento y saldo, o revierte el abono completo. Se coordina con confirmaciones administrativas y otras operaciones sobre la cuenta. Se mantienen la conexión `pg` compartida y el aislamiento inicial `READ COMMITTED`; el protocolo global de bloqueos sigue propuesto y pendiente de validación.

Repetir una asignación completa no genera otro movimiento. Una interrupción conserva los abonos ya confirmados y la siguiente ejecución reconoce sus acumulados y recupera únicamente lo que reste; no se presenta el conjunto de usuarios como una sola transacción ya demostrada. Se permiten varios abonos legítimos por usuario y mes al ampliarse cobertura, sin unicidad usuario–mes, cuenta–mes o periodo–mes ni nuevas entidades de control. La ausencia de duplicados ante ejecuciones repetidas o solapadas deberá probarse con PostgreSQL real.

#### API-139 · Acceso protegido del proceso

Se concreta la ruta técnica `GET /api/internal/cron/membership-credits`, separada de los recursos públicos `/api/v1`. Vercel invoca el cron mediante GET sobre producción según su [mecanismo de invocación](https://vercel.com/docs/cron-jobs#how-cron-jobs-work). Esta es una excepción expresa y limitada a la semántica ordinaria de consultas GET de API-B01: desencadena el proceso técnico, no una lectura funcional de usuario.

La [documentación de Express en Vercel](https://vercel.com/docs/frameworks/backend/express#run-scheduled-tasks) admite programar una ruta de Express. La ruta propuesta puede atenderse en el backend ya previsto por AT-03/AT-11, conservando AT-04 y AT-12 para persistencia y AT-13 para el mismo origen y la exclusión de `/api/*` del fallback de React. Esta compatibilidad documental no acredita el enrutamiento real; debe verificarse que la petición llega a Express sin redirección, caché ni sustitución por la SPA. No se requiere otro framework o servicio.

La autorización usará el secreto de entorno `CRON_SECRET` y `Authorization: Bearer ...`, conforme a la [protección de Cron Jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs). Se validará antes de cualquier efecto. Una cabecera ausente o incorrecta se rechazará; la ausencia de configuración del secreto también impedirá ejecutar. No bastan una sesión de usuario, un rol administrativo ni el User-Agent. No hay dependencia de sesiones ni token CSRF: esta excepción no se extiende a mutaciones de la API de usuarios.

| Resultado técnico | Respuesta |
| --- | --- |
| Revisión y procesamiento terminados sin fallo detectado, incluso sin abonos pendientes | `204 No Content`, sin cuerpo ni Content-Type |
| Autorización ausente o inválida | `401 Unauthorized` |
| Proceso no disponible, incluido secreto no configurado | `503 Service Unavailable`, sin revelar la causa interna |
| Fallo inesperado durante el procesamiento | `500 Internal Server Error` |

Los errores seguirán RFC 9457 y API-36, con mensajes genéricos; no se publican saldos, usuarios, secretos, trazas ni detalles de configuración. Las respuestas tendrán `Cache-Control: no-store`; el diagnóstico se registrará conforme a AT-20, separado de los movimientos y la auditoría funcional. No se responderá éxito ante un fallo conocido, aunque ya hubiera abonos confirmados que la siguiente ejecución deba reconocer.

Se compartirá la lógica transaccional de API-137/API-138. Configuración real, despliegue, `CRON_SECRET`, cuotas, duración máxima, capacidad de recuperar el trabajo pendiente y pruebas de seguridad y ejecución permanecen pendientes. No se crean `vercel.json`, variables ni archivos ejecutables en este cierre documental.

### API-B04.5 · Consumos y devoluciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-140 · Consumo de créditos

El consumo es un efecto interno de la confirmación válida de una reserva con coste positivo de evento, salida organizada o aparcamiento. El backend comprobará autorización, condiciones de acceso, disponibilidad, coste y saldo personal suficiente; disponer de créditos no sustituye las condiciones de membresía o acceso del recurso.

La reserva, su `reservation_consumption`, el descuento del saldo y la trazabilidad exigida formarán una operación atómica según [5.4.8 del modelo](05_modelo_de_datos.md#548-confirmación-de-una-reserva-y-créditos). Una reserva gratuita no genera consumo. Los contratos HTTP de creación corresponden a API-B09; no se crea un endpoint independiente para consumir créditos.

#### API-141 · Devolución de créditos

Una cancelación válida con derecho a reintegro generará `reservation_refund` por exactamente la cantidad del consumo original, en la misma cuenta que soportó el cargo y con referencias a la reserva y al movimiento original. Un consumo ya devuelto no podrá devolverse otra vez. La devolución y la cancelación correspondiente se confirmarán o revertirán en la misma transacción.

No se alteran consumos históricos ni se recalculan con precios actuales. Las gratuitas no generan devolución. Se conservan los permisos y plazos de R10 y [5.4.9/5.4.10 del modelo](05_modelo_de_datos.md#549-cancelación-individual-y-plazos), sin añadir endpoints independientes de devolución ni anticipar contratos de cancelación de API-B09.

#### API-142 · Integridad y coordinación con reservas

Se mantienen `cmv_rsv_id` para identificar la reserva y `cmv_cmv_original_consumption_id` para identificar el consumo original de una devolución. Los índices parciales de [5.3.8](05_modelo_de_datos.md#538-identificador-de-transferencia-e-índices-de-movimientos) limitan a un consumo y una devolución ordinarios por reserva y como máximo una devolución por consumo original.

Las referencias, el precio histórico y la cuenta deben coincidir con la reserva y el cargo original; FK e índices no sustituyen las comprobaciones entre filas. Cambiar posteriormente un precio no altera movimientos anteriores. AT-21 exige bloqueos, lecturas actuales y revalidación para impedir efectos inconsistentes o duplicados. Las respuestas, errores y reglas HTTP específicos de reservas siguen en API-B09.

### API-B04.6 · Integridad, trazabilidad y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-143 · Integridad global de créditos

Se consolidan las invariantes de R04F08, `credit_accounts`, `credit_movements` y [5.4.3–5.4.5 del modelo](05_modelo_de_datos.md#543-saldo-movimiento-y-concurrencia-en-una-cuenta): ningún saldo confirmado negativo; cada cambio de saldo con sus movimientos; históricos inmutables y correcciones mediante movimientos compensatorios; transferencias con dos movimientos contrapuestos de igual cantidad; asignaciones sin duplicados indebidos; y consumos y devoluciones coherentes con sus reservas originales.

La concurrencia no podrá vulnerarlas. Se reutilizan restricciones de PostgreSQL y coordinación de AT-21, sin un libro mayor paralelo, tablas, tipos de movimientos o mecanismos alternativos de saldo. Materialización de restricciones, visibilidad tras esperas, reintentos y validación del protocolo global de bloqueos permanecen pendientes de implementación y pruebas reales.

#### API-144 · Auditoría y trazabilidad de créditos

`credit_movements` es el historial funcional de cargos y abonos de cada cuenta, consultable según API-126. `operation_records` es la trazabilidad común exigida por R12 y solo el administrador general puede consultarla; sus endpoints pertenecen a API-B12. Ambos se distinguen del diagnóstico técnico de fallos de AT-20.

Una actuación administrativa compuesta generará un único registro común cuando R12 lo exija, conforme a [5.4.13 del modelo](05_modelo_de_datos.md#5413-auditoría-única-permisos-e-inmutabilidad): una transferencia tiene dos movimientos y una auditoría; una confirmación de membresía con asignación coordina sus efectos y la auditoría de esa actuación, sin duplicarla por cada efecto interno; y una cancelación con devolución coordina la cancelación, los movimientos y la auditoría exigida.

Si falla el registro común obligatorio se revierte la operación, y una operación revertida no queda auditada como completada. Las asignaciones automáticas conservan su origen `system` y su historial sin crear copias innecesarias ni otra obligación de auditoría administrativa por cada efecto interno. No se añaden tipos de registro ni consultas de auditoría en API-B04.

#### Ejemplos HTTP de API-B04

Todos los ejemplos B04-01–B04-27 son ilustrativos, con datos ficticios, sin API ejecutada ni persistencia real. Forman un contexto independiente de los ejemplos de B02/B03. Eva es el usuario 25, el gestor está autenticado y asignado al establecimiento 7 y el administrador general mantiene cuenta activa y rol autorizado. Las variantes de error explicitan su contexto. `example.com`, cookies, tokens CSRF y el valor Bearer son referencias ficticias; no son secretos válidos ni fijan configuraciones de producción.

Las rutas personales utilizan la identidad de sesión y las administrativas requieren su permiso específico. Solo la ruta técnica usa Bearer y prescinde de sesión y CSRF; esa excepción no se aplica a los POST de ajustes o transferencias. No se incluyen cabeceras Location para recursos sin consulta individual definida.

##### Ejemplo B04-01 · Saldo personal

Eva (usuario 25), autenticada y activa, consulta su saldo el 02/11/2026 antes de los ajustes siguientes. No necesita membresía activa.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "balance": 1250
}
```

##### Ejemplo B04-02 · Historial personal paginado

En ese momento solo consta el abono inicial 1000, con saldo resultante 1250. reasonType y comment son obligatorios por tratarse de un ajuste; details es null.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me/movements?page=1&pageSize=20 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "1000",
      "occurredAt": "2026-11-01T08:00:00Z",
      "operationType": "admin_increase",
      "direction": "credit",
      "amount": 1250,
      "balanceAfter": 1250,
      "concept": "Incremento administrativo",
      "origin": "human",
      "reasonType": "promotion",
      "comment": "Campaña de bienvenida.",
      "details": null
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

##### Ejemplo B04-03 · Saldo promocional del establecimiento

Un gestor autenticado y activo con establecimiento 7 asignado consulta su saldo promocional.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "balance": 1000
}
```

##### Ejemplo B04-04 · Historial promocional

Antes de los ajustes de este día, el historial del establecimiento 7 contiene el abono inicial 2000. El administrador general puede reutilizar esta misma ruta para consultas autorizadas.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits/movements?page=1&pageSize=20 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "2000",
      "occurredAt": "2026-11-01T08:05:00Z",
      "operationType": "admin_increase",
      "direction": "credit",
      "amount": 1000,
      "balanceAfter": 1000,
      "concept": "Incremento administrativo",
      "origin": "human",
      "reasonType": "promotion",
      "comment": "Dotación promocional inicial.",
      "details": null
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

##### Ejemplo B04-05 · Consulta administrativa de saldo personal

El administrador general consulta la cuenta de Eva, sin que el gestor obtenga esta facultad.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users/25/credits HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "balance": 1250
}
```

##### Ejemplo B04-06 · Consulta administrativa de movimientos personales

La representación coincide con el historial personal autorizado, conservando sus permisos y privacidad.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users/25/credits/movements?page=1&pageSize=20 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "1000",
      "occurredAt": "2026-11-01T08:00:00Z",
      "operationType": "admin_increase",
      "direction": "credit",
      "amount": 1250,
      "balanceAfter": 1250,
      "concept": "Incremento administrativo",
      "origin": "human",
      "reasonType": "promotion",
      "comment": "Campaña de bienvenida.",
      "details": null
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

##### Ejemplo B04-07 · Incremento personal

El administrador revisa y confirma en IF-29 y envía el POST definitivo: 1250 + 250 = 1500. No hay otra propiedad de confirmación.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/25/credits/increases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 250,
  "reasonType": "correction",
  "comment": "Rectificación de una asignación incorrecta."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "1001",
  "occurredAt": "2026-11-02T09:00:00Z",
  "operationType": "admin_increase",
  "direction": "credit",
  "amount": 250,
  "balanceAfter": 1500,
  "concept": "Incremento administrativo",
  "origin": "human",
  "reasonType": "correction",
  "comment": "Rectificación de una asignación incorrecta.",
  "details": null
}
```

##### Ejemplo B04-08 · Reducción personal

Nuevo ajuste expresamente confirmado: 1500 − 100 = 1400. Los movimientos anteriores permanecen inmutables.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/25/credits/decreases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 100,
  "reasonType": "correction",
  "comment": "Corrección de un abono anterior."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "1002",
  "occurredAt": "2026-11-02T09:10:00Z",
  "operationType": "admin_decrease",
  "direction": "debit",
  "amount": 100,
  "balanceAfter": 1400,
  "concept": "Reducción administrativa",
  "origin": "human",
  "reasonType": "correction",
  "comment": "Corrección de un abono anterior.",
  "details": null
}
```

##### Ejemplo B04-09 · Incremento promocional

Ajuste exclusivo del administrador general: 1000 + 500 = 1500. El gestor no crea estos fondos.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/7/credits/increases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 500,
  "reasonType": "promotion",
  "comment": "Ampliación de la campaña."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "2001",
  "occurredAt": "2026-11-02T09:20:00Z",
  "operationType": "admin_increase",
  "direction": "credit",
  "amount": 500,
  "balanceAfter": 1500,
  "concept": "Incremento administrativo",
  "origin": "human",
  "reasonType": "promotion",
  "comment": "Ampliación de la campaña.",
  "details": null
}
```

##### Ejemplo B04-10 · Reducción promocional

Ajuste confirmado independiente: 1500 − 200 = 1300.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/7/credits/decreases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 200,
  "reasonType": "other",
  "comment": "Regularización del saldo promocional."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "2002",
  "occurredAt": "2026-11-02T09:30:00Z",
  "operationType": "admin_decrease",
  "direction": "debit",
  "amount": 200,
  "balanceAfter": 1300,
  "concept": "Reducción administrativa",
  "origin": "human",
  "reasonType": "other",
  "comment": "Regularización del saldo promocional.",
  "details": null
}
```

##### Ejemplo B04-11 · Beneficiario por correo exacto

El gestor del establecimiento 7 identifica a Eva por el correo exacto normalizado. Solo se devuelven id, name y lastName, sin saldo personal.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits/recipients?email=eva%40example.com HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "25",
  "name": "Eva",
  "lastName": "Ramos"
}
```

##### Ejemplo B04-12 · Transferencia nueva

El gestor envía una intención nueva. Se cargan 150 al establecimiento (1300 → 1150) y se abonan a Eva (1400 → 1550), con dos movimientos y una auditoría común. No se devuelve el saldo personal.

Solicitud ilustrativa:

```http
POST /api/v1/establishments/7/credits/transfers HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "concept": "Recompensa por participación en una actividad"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "occurredAt": "2026-11-02T10:00:00Z",
  "balanceAfter": 1150
}
```

##### Ejemplo B04-13 · Transferencia repetida reconocida

Variante posterior: un ajuste independiente y autorizado de 40 deja el saldo actual promocional en 1190. Reenviar el UUID y los datos originales devuelve 200 con el instante y saldo histórico 1150 del cargo identificado; no genera otra pareja, saldo ni auditoría adicional.

Solicitud ilustrativa:

```http
POST /api/v1/establishments/7/credits/transfers HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "concept": "Recompensa por participación en una actividad"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "occurredAt": "2026-11-02T10:00:00Z",
  "balanceAfter": 1150
}
```

##### Ejemplo B04-14 · Saldo actual tras otras operaciones

La consulta de saldo actual devuelve 1190, diferenciándolo del balanceAfter histórico 1150 de B04-13.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "balance": 1190
}
```

##### Ejemplo B04-15 · UUID reutilizado con datos distintos: 409

Variante posterior: el mismo UUID intenta ahora transferir 151. La identidad existente no basta para aceptar datos diferentes; no se aplica ningún efecto.

Solicitud ilustrativa:

```http
POST /api/v1/establishments/7/credits/transfers HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 151,
  "concept": "Recompensa por participación en una actividad"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "El identificador de transferencia ya corresponde a otros datos de operación."
}
```

##### Ejemplo B04-16 · Reducción sin saldo suficiente: 409

Eva tiene 1550 y el administrador intenta reducir 2000 tras confirmar la intención en interfaz. El rechazo no altera saldo, movimientos ni auditoría de una operación completada.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/25/credits/decreases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 2000,
  "reasonType": "correction",
  "comment": "Corrección solicitada."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "El saldo disponible es insuficiente para la reducción."
}
```

##### Ejemplo B04-17 · Consulta sin autenticación: 401

Petición sin sesión válida; no revela datos de ninguna cuenta.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No autorizado",
  "status": 401,
  "detail": "Es necesario iniciar sesión para acceder a este recurso."
}
```

##### Ejemplo B04-18 · Establecimiento ajeno: 403

El gestor tiene asignado el establecimiento 7, no el 8. La ruta recibida no concede autorización.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/8/credits HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Acceso denegado",
  "status": 403,
  "detail": "No dispone de autorización para esta operación."
}
```

##### Ejemplo B04-19 · Ajuste sin CSRF: 403

Variante de seguridad con administrador autenticado y activo pero sin token: se rechaza antes de modificar datos.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/25/credits/increases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
Content-Type: application/json

{
  "amount": 250,
  "reasonType": "correction",
  "comment": "Rectificación solicitada."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Verificación de seguridad rechazada",
  "status": 403,
  "detail": "La comprobación CSRF ha fallado."
}
```

##### Ejemplo B04-20 · UUID que no es v4: 422

La versión del UUID incumple el cuerpo estricto de API-132. Sesión, ámbito y CSRF son válidos; el JSON es interpretable y no se ejecuta la transferencia.

Solicitud ilustrativa:

```http
POST /api/v1/establishments/7/credits/transfers HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "transferOperationId": "550e8400-e29b-11d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "concept": "Recompensa por participación en una actividad"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Datos no válidos",
  "status": 422,
  "detail": "Los datos enviados no cumplen el contrato.",
  "errors": [
    {
      "source": "body",
      "field": "/transferOperationId",
      "code": "invalid_format",
      "detail": "El identificador debe tener formato UUID v4 válido."
    }
  ]
}
```

##### Ejemplo B04-21 · Beneficiario inexistente: 404

Consulta exacta restringida al gestor autorizado, con resultado vacío de identidad. No se devuelve un listado ni se amplían los campos del beneficiario.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits/recipients?email=ausente%40example.com HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No encontrado",
  "status": 404,
  "detail": "No se encuentra un beneficiario válido para esta operación."
}
```

##### Ejemplo B04-22 · Proceso diario autorizado: 204

CRON_SECRET está configurado y el secreto técnico ficticio de la cabecera coincide. El proceso concluye sin fallo detectado, incluso si no hay diferencias pendientes; no devuelve datos de usuarios.

Solicitud ilustrativa:

```http
GET /api/internal/cron/membership-credits HTTP/1.1
Host: example.com
Accept: application/json
Authorization: Bearer secreto-cron-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 204 No Content
Cache-Control: no-store
```

##### Ejemplo B04-23 · Proceso sin autorización: 401

Variante con secreto de entorno configurado y sin cabecera válida. Una cookie de usuario tampoco sustituiría la autorización técnica. No se ejecutan asignaciones.

Solicitud ilustrativa:

```http
GET /api/internal/cron/membership-credits HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No autorizado",
  "status": 401,
  "detail": "La petición no está autorizada."
}
```

##### Ejemplo B04-24 · Proceso no disponible: 503

Variante con CRON_SECRET no configurado: se rechaza de forma segura antes de efectos. El mensaje HTTP no revela esa causa ni el valor del secreto.

Solicitud ilustrativa:

```http
GET /api/internal/cron/membership-credits HTTP/1.1
Host: example.com
Accept: application/json
Authorization: Bearer secreto-cron-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 503 Service Unavailable
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Servicio no disponible",
  "status": 503,
  "detail": "El proceso no está disponible temporalmente."
}
```

##### Ejemplo B04-25 · Interrupción técnica: 500

Variante de ejecución autorizada con fallo inesperado: se revierte el abono en curso, sin deshacer abonos anteriores ya confirmados. Se registra diagnóstico técnico y la siguiente ejecución reconoce acumulados para recuperar lo pendiente. No se presume un reintento automático de Vercel.

Solicitud ilustrativa:

```http
GET /api/internal/cron/membership-credits HTTP/1.1
Host: example.com
Accept: application/json
Authorization: Bearer secreto-cron-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 500 Internal Server Error
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Error interno",
  "status": 500,
  "detail": "No se ha podido completar el proceso."
}
```

##### Ejemplo B04-26 · Paginación incorrecta: 400

page=0 incumple API-41/API-125. La validación del parámetro de consulta se diferencia del 422 del cuerpo JSON.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me/movements?page=0 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Petición no válida",
  "status": 400,
  "detail": "El parámetro page debe ser un entero positivo.",
  "errors": [
    {
      "source": "query",
      "field": "page",
      "code": "out_of_range",
      "detail": "La primera página es 1."
    }
  ]
}
```

##### Ejemplo B04-27 · Consumo y devolución como efectos internos

Estado ilustrativo posterior: una reserva válida consumió 40 del saldo personal 1550 y una cancelación con derecho a devolución reintegró exactamente esos 40. El historial muestra ambos efectos, aunque el precio actual del recurso cambie. Se consulta la página con dos elementos más recientes; hay movimientos anteriores. No se documentan ni invocan aquí las peticiones de reserva o cancelación de API-B09.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me/movements?page=1&pageSize=2 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "1005",
      "occurredAt": "2026-11-02T12:00:00Z",
      "operationType": "reservation_refund",
      "direction": "credit",
      "amount": 40,
      "balanceAfter": 1550,
      "concept": "Devolución de reserva",
      "origin": "human",
      "reasonType": null,
      "comment": null,
      "details": {
        "membershipPeriodId": null,
        "allocationMonth": null,
        "reservationId": "300",
        "originalConsumptionId": "1004",
        "transferOperationId": null,
        "establishmentId": null,
        "recipientId": null
      }
    },
    {
      "id": "1004",
      "occurredAt": "2026-11-02T11:00:00Z",
      "operationType": "reservation_consumption",
      "direction": "debit",
      "amount": 40,
      "balanceAfter": 1510,
      "concept": "Consumo de reserva",
      "origin": "human",
      "reasonType": null,
      "comment": null,
      "details": {
        "membershipPeriodId": null,
        "allocationMonth": null,
        "reservationId": "300",
        "originalConsumptionId": null,
        "transferOperationId": null,
        "establishmentId": null,
        "recipientId": null
      }
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 2,
    "hasNextPage": true
  }
}
```

#### Matriz de trazabilidad de API-B04

La matriz relaciona operaciones o garantías con [R04 y R12 del RFTP](03_requisitos_rftp.md), [casos de uso](04_casos_de_uso.md) e [interfaces](07_navegacion_e_interfaces.md). Todas las tareas y pruebas citadas son existentes y están previstas; las referencias funcionales no acreditan por sí solas los contratos HTTP, Cron Jobs ni la concurrencia. Las verificaciones técnicas complementarias corresponden a AT-17/AT-19/AT-21 y se describen sin inventar identificadores RFTP.

| Operación o garantía | Decisiones | Requisitos y funciones | Casos de uso | Actor y permiso | Interfaces | Tareas y pruebas existentes relacionadas |
| --- | --- | --- | --- | --- | --- | --- |
| Saldo e historial personales mediante `credits/me` | API-122–API-126 | R04F01; R02F06 | CU-10 | Usuario autenticado y activo, identidad propia | IF-13/IF-16 | R04F01T02, R04F01T03; R04F01T02P01, R04F01T02P02, R04F01T02P03 |
| Saldo e historial promocionales por establecimiento | API-122–API-126 | R04F01/R04F04; R02F05 | CU-22/CU-26 | Gestor del establecimiento asignado o administrador general activo | IF-25/IF-29/IF-33 | R04F04T04; R04F04T04P01, R04F04T04P02, R04F04T04P03 |
| Saldo e historial personales por ruta administrativa | API-122/API-126 | R04F01/R04F03; R02F05 | CU-26 | Administrador general activo | IF-29 | R04F01T01 y R02F05T01; R02F05T01P01, R02F05T01P02, R02F05T01P03; representación HTTP por verificar con AT-17 |
| Incremento administrativo personal | API-127–API-130 | R04F03; R12F04 | CU-26 | Administrador general activo, confirmación expresa y CSRF | IF-29 | R04F03T01, R04F03T03; R04F03T01P01, R04F03T01P02, R04F03T03P03, R04F03T03P04 |
| Reducción administrativa personal | API-127–API-130 | R04F03; R12F04 | CU-26 | Administrador general activo, confirmación expresa, CSRF y saldo suficiente | IF-29 | R04F03T02; R04F03T02P01, R04F03T02P02, R04F03T02P03, R04F03T02P05 |
| Incremento promocional | API-127–API-130 | R04F04 | CU-26 | Administrador general activo; no es facultad del gestor | IF-29 | R04F04T01, R04F04T03; R04F04T01P01, R04F04T01P04, R04F04T03P03 |
| Reducción promocional | API-127–API-130 | R04F04 | CU-26 | Administrador general activo y saldo suficiente | IF-29 | R04F04T02, R04F04T03; R04F04T02P01, R04F04T02P02, R04F04T02P03 |
| Identificación exacta del beneficiario | API-131 | R04F05; R02F05 | CU-22 | Gestor activo autorizado sobre el establecimiento | IF-25 | R04F05T03; R04F05T03P01, R04F05T03P03; correo exacto y protección contra abuso por verificar con AT-17 |
| Transferencia nueva y reconocimiento de repetida | API-132–API-135 | R04F05; R12F04 | CU-22 | Gestor activo, ámbito real y CSRF; sin acceso al saldo personal ajeno | IF-25 | R04F05T01, R04F05T02; R04F05T01P01, R04F05T01P02, R04F05T01P06, R04F05T02P03; idempotencia HTTP y carreras complementarias según AT-21 |
| Asignación inmediata en confirmación de membresía | API-118/API-119, API-137/API-138 | R03F02/R03F03; R04F02 | CU-09/CU-25; consulta en CU-10 | Confirmación por administrador general; efecto transaccional interno | IF-15/IF-28/IF-16 | R04F02T02; R04F02T02P01, R04F02T02P02, R04F02T02P03, R04F02T02P04 |
| Asignación diaria y recuperación | API-136–API-139 | R04F02/R04F08 | Soporte de CU-09/CU-25; resultado consultable por CU-10 | Proceso automático con secreto técnico; sin sesión o CSRF de usuario | Sin pantalla de ejecución; resultado en IF-16 | R04F02T03, R04F02T04; R04F02T03P01, R04F02T03P04, R04F02T04P05, R04F02T04P06; cron y recuperación histórica requieren verificación complementaria de AT-17/AT-21 |
| Consumo interno al confirmar reservas | API-140/API-142 | R04F06; R10 | CU-11/CU-12/CU-13 | Usuario autorizado, cuenta activa y membresía cuando proceda | IF-07/IF-08/IF-18; historial IF-16 | R04F06T01, R04F06T02; R04F06T01P01, R04F06T01P03, R04F06T02P01, R04F06T02P02; contrato de reservas pendiente en API-B09 |
| Devolución interna al cancelar válidamente | API-141/API-142 | R04F07; R10 | CU-14/CU-21; cancelaciones de recursos relacionadas | Titular o administrador/gestor en su ámbito y plazo autorizado | IF-17/IF-24; historial IF-16 | R04F07T01, R04F07T02, R04F07T03; R04F07T01P01, R04F07T01P04, R04F07T02P02, R04F07T03P01; contratos HTTP pendientes en API-B09 |
| Integridad, historial y auditoría común | API-143/API-144 | R04F08; R12F02/R12F03/R12F04 | CU-10/CU-22/CU-25/CU-26 y operaciones de reservas relacionadas | Historial por cuenta autorizada; registro común solo para administrador general | IF-16/IF-25/IF-29; auditoría en API-B12 | R04F08T01, R04F08T02, R12F04T01; R04F08T01P01, R04F08T02P03, R12F04T01P02, R12F04T01P07, R12F03T01P04, R12F03T01P05 |

La protección de autenticación, cuenta activa, rol y titularidad mantiene R02F01T02, R02F03T01, R02F05T01 y R02F06T01. La ruta de cron tiene autorización técnica distinta y no utiliza esos permisos de usuario. API-B09 conserva los contratos de reservas y API-B12 las consultas de auditoría; citar sus dependencias no declara cerrados esos bloques ni todos los requisitos R10/R12.

#### Escenarios de verificación previstos de API-B04

Todos los escenarios siguientes están **PENDIENTES DE IMPLEMENTACIÓN Y EJECUCIÓN**. Las pruebas RFTP dan la base funcional; las formas HTTP, programación, seguridad, fallos y concurrencia se comprobarán además según AT-17/AT-19/AT-21, con PostgreSQL real cuando corresponda.

| Escenario y resultado esperado | Referencias existentes y comprobaciones complementarias previstas |
| --- | --- |
| Consultar saldo e historial propios, con cuenta activa y sin exigir membresía | R04F01T02P01, R04F01T02P02 y R02F03T01P02; verificar rutas, paginación y ausencia de efectos GET ordinarios |
| Rechazar consultas privadas ajenas o sin rol suficiente | R04F01T02P03, R04F04T04P03 y R02F05T01P03; completar comprobación HTTP de 401/403/404 y privacidad |
| Ajustar también titulares desactivados sin habilitar su acceso privado | R04F03T01P01 y R02F03T01P02 como base; concreción aprobada de API-130, sin identificador RFTP nuevo |
| Cancelar la confirmación del ajuste sin enviar POST; POST definitivo como confirmación | R04F03T03P03, R04F03T03P04 y R04F04T03P03; verificar interfaz y contrato de API-129 |
| Incrementos y reducciones válidos con entero positivo, motivo, comentario y movimiento coherente | R04F03T01P01, R04F03T01P05, R04F03T02P01, R04F04T01P01 y R04F04T02P01; comprobar rechazo de propiedades desconocidas y tipos inválidos |
| Reducción o transferencia con saldo insuficiente, sin negativos ni efectos parciales | R04F03T02P02, R04F04T02P02, R04F05T01P03 y R04F08T02P01 |
| Transferencia correcta, incluidos beneficiarios sin membresía, con dos movimientos iguales y una auditoría | R04F05T01P01, R04F05T01P02, R04F05T01P06 y R12F04T01P07 |
| Repetir UUID y datos iguales: 200 sin efectos, con instante y saldo promocional históricos | R04F05T01P06 y R12F04T01P06 como base; comprobar específicamente API-133/API-135 tras otros movimientos que cambien el saldo actual |
| Reutilizar UUID con establecimiento, beneficiario, cantidad o concepto distintos: 409 | R04F05T01P06 como base de identidad común; casos HTTP de API-135 pendientes de verificar con AT-17/AT-21 |
| Dos transferencias concurrentes con igual UUID: una sola pareja confirmada y permisos revalidados | R04F05T01P06 y R04F08T02P02 como base; ejecutar transacciones independientes y realmente solapadas según AT-21 |
| Asignación completa y proporcional: 1200 créditos por mes y 619 del 16 al 31 de octubre de 2026 | R04F02T01P01, R04F02T01P03, R04F02T01P05 y R04F02T02P02 |
| Mes actual cubierto, fin exclusivo y ausencia de anticipos de meses futuros | R04F02T03P01, R04F02T03P02, R04F02T03P03 y R04F02T04P02; verificar calendario local y fecha de cobertura, no mes del registro |
| Ampliaciones y reactivaciones: varios abonos legítimos, total redondeado una sola vez y solo diferencia positiva | R04F02T04P01, R04F02T04P05, R04F02T05P02 y R04F02T05P03; sin unicidad que impida ampliaciones ni movimiento de cero |
| Proceso diario repetido o interrumpido: recuperar mes actual e históricos pendientes sin duplicar abonos confirmados | R04F02T03P04 y R04F08T03P01 como base; recuperación histórica y fallos entre abonos requieren comprobación complementaria de API-138 según AT-17/AT-21 |
| Proceso diario concurrente con confirmación de membresía u otra asignación | R04F02T04P06 y R04F08T02P03; probar bloqueo de cuenta anterior a lecturas, acumulado tras espera y reversión del abono fallido |
| Cron sin secreto configurado, cabecera ausente o incorrecta; sin dependencia de sesión y CSRF | API-139 y criterios técnicos de AT-17/AT-18/AT-20; no existe prueba RFTP dedicada al secreto de cron; rechazar antes de efectos y excluir secretos de respuestas y logs |
| Horario de cron, cambios de horario local, rutas reales y límites de Vercel Hobby | API-136/API-139 y AT-11/AT-12/AT-17; comprobar franja UTC y calendario Europe/Madrid, producción, enrutamiento sin fallback y capacidad de completar recuperación sin perder deudas por duración |
| Consumo positivo atómico con reserva; reserva gratuita sin movimiento | R04F06T01P01, R04F06T02P01, R04F06T02P02 y modelo 5.4.8; forma HTTP de creación pendiente en API-B09 |
| Devolución en la cuenta original y por el coste histórico, aunque cambie el precio actual | R04F07T01P01, R04F07T01P02, R04F07T01P04 y R04F07T03P01; respetar condiciones de R10 sin rediseñarlas |
| Intentos de duplicar consumo o devolución ordinarios | R04F07T02P02, R04F08T03P02 y R04F08T03P03; verificar índices y servicio transaccional con PostgreSQL |
| Fallos intermedios en saldo, movimiento, reserva o auditoría: reversión completa de la operación afectada | R04F05T01P06, R04F06T02P01, R04F06T02P02, R12F04T01P02 y R12F04T01P03 |
| Historial inmutable, compensaciones nuevas y acceso al registro común restringido | R04F08T01P01, R04F08T01P02, R04F08T01P03, R12F03T01P04 y R12F03T01P05; consultas de auditoría pendientes en API-B12 |
| Auditoría única por actuación compuesta, sin duplicarla por efectos internos ni mezclar diagnóstico técnico | R12F04T01P06, R12F04T01P07 y R12F02T03P03; comprobar principales del modelo y ausencia de auditoría funcional de operaciones revertidas |

Los escenarios funcionales no sustituyen pruebas del protocolo global de bloqueos, visibilidad tras esperas, interbloqueos, reintentos o límites de ejecución. La validación documental no demuestra las garantías reales de PostgreSQL, de Vercel ni de la aplicación.

#### Resultado de la revisión integral de API-B04

**Fecha de revisión documental:** 02/11/2026.

**Resultado documental:** DEFINIDO DOCUMENTALMENTE para API-B04 y sus seis apartados. El contraste de API-122–API-144 con permisos, R04/R12, CU-09/CU-10/CU-22/CU-25/CU-26 y reservas, modelo, arquitectura e interfaces no identifica contradicciones materiales ni decisiones esenciales sin resolver dentro del alcance confirmado. API-01–API-135 se conservan; las nuevas decisiones se limitan a API-136–API-144.

Se mantienen las 12 operaciones REST de B04.1–B04.3 y se concreta una única ruta técnica de cron compatible documentalmente con Express en Vercel. La excepción a GET y al contexto de sesión/CSRF está delimitada en API-139; no cambia las operaciones de usuario. El proceso diario comparte cálculo y transacciones con membresías y recupera créditos históricos pendientes sin nuevas tablas. Consumos y devoluciones permanecen efectos internos de reservas, sin nuevos endpoints de API-B09. Se preservan los seis tipos de movimiento, los enteros, BIGINT como cadenas, UTC para instantes, calendario local, UUID v4, nulabilidad, permisos y privacidad. La repetición de transferencias conserva 200 y su resultado histórico, sin cambios de saldo ni auditoría adicional.

Los 27 ejemplos HTTP, la matriz de 14 relaciones y los 23 escenarios se han revisado documentalmente: cuerpos JSON, rutas, cabeceras, respuestas, secuencias de saldos, identificadores y referencias existentes. Las comprobaciones de formato, enlaces y trazabilidad no son respuestas HTTP observadas ni pruebas de aplicación, seguridad, PostgreSQL o cron ejecutadas.

**Pendientes posteriores delimitados:** configuración y despliegue efectivos de cron y CRON_SECRET, cuotas y límites de duración, capacidad real de recuperación, concreciones de seguridad y limitación contra abuso, materialización de restricciones y verificación de transacciones, reintentos y concurrencia conforme a AT-17/AT-21, incluido el protocolo global de bloqueos que continúa propuesto. API-B09 conserva contratos y efectos completos de reservas y API-B12 las consultas de auditoría. API-B05–API-B13 siguen pendientes. No se han creado configuraciones, secretos, servicios, migraciones, código ni pruebas de aplicación.

---

## API-B05 · Gestión y localización de establecimientos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-145–API-161 desarrollan R05F03–R05F06, [CU-02](04_casos_de_uso.md#cu-02--localizar-el-establecimiento-más-cercano), [CU-16](04_casos_de_uso.md#cu-16--gestionar-información-operativa-del-establecimiento) y [CU-23](04_casos_de_uso.md#cu-23--administrar-establecimientos), con IF-02/IF-03, IF-19 e IF-26. Se conservan establecimientos, servicios concretos, catálogo común y cuenta promocional del modelo, permisos de `02`, AT-21 y las convenciones de B01/B02. La gestión de imágenes y archivos se mantiene en API-B11, sin endpoints de imágenes en B05.

### API-B05.1 · Consultas administrativas

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-145 · Listado administrativo

`GET /api/v1/admin/establishments` exige administrador general autenticado y activo. Devuelve `200 OK` con `items` de objetos con exactamente `id` como string decimal BIGINT, `tradeName` y `address` como textos no nulos y `active` como boolean. Incluye locales activos e inactivos; una colección vacía conserva `items: []`.

Se ordena por `tradeName` alfabéticamente sin distinguir mayúsculas, con `id` ascendente como desempate, coherente con API-43. No admite filtros, búsqueda, ordenación configurable ni paginación. Es una consulta privada de solo lectura y no sustituye el listado público de B01.

#### API-146 · Detalle administrativo

`GET /api/v1/admin/establishments/{id}` es exclusivo del administrador general autenticado y activo y permite recuperar también locales inactivos. Devuelve `200 OK` con `AdminEstablishment`, objeto de exactamente estas propiedades:

| Propiedad | Tipo y significado |
| --- | --- |
| `id` | string decimal BIGINT de `est_id`, según API-05 |
| `tradeName`, `address` | Textos obligatorios no blancos de `est_trade_name` y `est_address` |
| `description` | Texto de `est_description` o `null` |
| `latitude`, `longitude` | Números JSON finitos según API-14; ambos presentes en locales activos y conjuntamente anulables en inactivos |
| `openingHours`, `contactPhone`, `contactEmail`, `operationalNotices` | Textos de los campos operativos existentes o `null`; el horario es descriptivo, sin estructura nueva |
| `active` | boolean de `est_active` |
| `services` | Array de servicios concretos con la representación de API-13 y el orden de API-44; `[]` cuando no existan |

Son los campos públicos de `EstablishmentDetail` más `active`, con nulabilidad de coordenadas adaptada al local inactivo. Las propiedades están presentes y las ausencias usan `null`. En cada servicio, `type.id` permite identificar el tipo para la edición, sin duplicarlo en otra propiedad de respuesta. No se exponen cuentas, saldos o datos personales ajenos ni se crea mantenimiento de tipos. Las relaciones de imágenes se conservan en el modelo, con contratos pendientes de API-B11, sin añadir campos de archivo a estas representaciones.

### API-B05.2 · Creación y edición

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-147 · Creación de establecimientos

`POST /api/v1/admin/establishments` exige administrador general autenticado y activo y CSRF. Su cuerpo JSON será estricto:

| Propiedad | Entrada |
| --- | --- |
| `tradeName`, `address` | Textos obligatorios no blancos |
| `active` | boolean obligatorio; no se presupone un estado inicial |
| `description` | Texto opcional o `null` |
| `latitude`, `longitude` | Números JSON o `null`, con validación conjunta; obligatorios y no nulos si `active` es verdadero |
| `openingHours`, `contactPhone`, `contactEmail`, `operationalNotices` | Textos iniciales opcionales o `null`, conforme al modelo |
| `services` | Array opcional de entradas de creación de API-150; omitirlo no crea servicios; no admite `null` |

Los textos opcionales omitidos y las coordenadas ausentes permitidas se representan como `null`; no se inventan valores de negocio. Se aplican [5.3.5 del modelo](05_modelo_de_datos.md#535-establecimientos-y-servicios) y API-14: ambas coordenadas nulas o ambas presentes, latitud en [−90, 90] y longitud en [−180, 180], sin valores especiales ni conversiones indiscriminadas de cadenas. La precisión física `NUMERIC(9,6)` y su conversión deberán verificarse al implementar, sin sustituir la validación de entrada. Los contactos informados se validarán conforme al modelo, sin unicidad de correo de contacto ni longitudes arbitrarias nuevas.

Se crean establecimiento, cuenta promocional con saldo cero y servicios iniciales en una única transacción, según [5.4.2](05_modelo_de_datos.md#542-creación-de-titulares-establecimientos-y-servicios). Cada servicio inicial exige `typeId` existente y `available` explícito, con nombre y descripción opcionales; no recibe identificador desde el cliente. Un fallo revierte todo. La respuesta será `201 Created` con `AdminEstablishment`; `Location` podrá identificar el detalle administrativo definido en API-146. No se registran movimientos ficticios de apertura.

#### API-148 · Edición administrativa

`PATCH /api/v1/admin/establishments/{id}` exige administrador general autenticado y activo y CSRF. Admite parcialmente las propiedades de datos de API-147, excluyendo `active` y `services`; tampoco acepta `id`. Los campos omitidos conservan su valor y los opcionales admiten `null` según el modelo. `tradeName` y `address`, si se informan, siguen siendo textos no blancos y no admiten `null`. La configuración de servicios se realiza mediante API-150 y el estado mediante API-154/API-155.

Se valida el resultado combinado con los datos persistidos: no se puede dejar una sola coordenada informada ni un local activo sin ambas coordenadas válidas. Un cambio parcial de coordenadas no exime de esa coherencia final. Identidad, relaciones, servicios, cuenta e históricos se conservan. Devuelve `200 OK` con `AdminEstablishment` actualizado.

### API-B05.3 · Gestión operativa y servicios

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-149 · Catálogo común de tipos

`GET /api/v1/admin/service-types` exige administrador general autenticado y activo. Devuelve `200 OK` con `items` de objetos con exactamente `id` como string decimal BIGINT y `name` como texto no blanco, reutilizando el tipo de API-13. El orden será alfabético por `name` sin distinguir mayúsculas, con `id` ascendente como desempate. No admite parámetros configurables ni paginación.

Es una consulta del catálogo `service_types`; no se añaden operaciones de mantenimiento. Su composición inicial continúa pendiente para los datos de demostración según [4.1.6 del modelo](05_modelo_de_datos.md#416-service_types); los nombres de los ejemplos no fijan ese catálogo.

#### API-150 · Configuración estructural de servicios

Son exclusivas del administrador general autenticado y activo, con CSRF:

- `POST /api/v1/admin/establishments/{id}/services`: crea un servicio y devuelve `201 Created` con el objeto de servicio de API-13.
- `PATCH /api/v1/admin/establishments/{id}/services/{serviceId}`: edita parcialmente uno existente y devuelve `200 OK` con ese objeto actualizado.

| Propiedad | Creación | Edición parcial |
| --- | --- | --- |
| `typeId` | string decimal BIGINT obligatorio de un tipo existente | Opcional; si se informa debe identificar un tipo existente |
| `name`, `description` | Textos opcionales o `null`; omitidos se representan como `null` | Omitidos conservan valor; admiten `null` |
| `available` | boolean obligatorio, explícito y sin valor inicial supuesto | boolean opcional, no admite `null` |

Los cuerpos son estrictos, sin `id` o identificador de establecimiento impuestos desde el cuerpo. Se comprueba existencia del tipo y pertenencia del servicio al local de la ruta; un tipo no válido para la entrada produce `422`, sin crear o modificar el servicio. Se permiten varios servicios del mismo tipo y nombres repetidos. Los servicios iniciales de API-147 utilizan este mismo esquema de creación, aplicando sus efectos una sola vez en la transacción de alta. No hay eliminación física; `available` no equivale a una plaza o reserva de aparcamiento.

#### API-151 · Consulta operativa

`GET /api/v1/establishments/{id}/operational-info` exige gestor autenticado y activo con ese establecimiento asignado, o administrador general autenticado y activo en cualquier local. Devuelve `200 OK` con `OperationalInfo`, objeto de exactamente `openingHours`, `contactPhone`, `contactEmail`, `operationalNotices` y `services`.

Los cuatro datos operativos son textos o `null`; `services` reutiliza el array de API-13/API-44, incluidos servicios disponibles y no disponibles. Sus nombres, descripciones y tipos se muestran para identificar los servicios existentes, sin conceder al gestor edición estructural. No se añaden columnas ni se expone el estado administrativo como campo editable de esta operación.

#### API-152 · Edición operativa

`PATCH /api/v1/establishments/{id}/operational-info` mantiene los permisos de API-151 y exige CSRF. Su cuerpo estricto admite exclusivamente `openingHours`, `contactPhone`, `contactEmail` y `operationalNotices`, textos opcionales con `null` cuando no tengan valor. Los omitidos se conservan. Se rechazan campos estructurales, `active`, `services` y propiedades desconocidas.

El servidor comprueba la asignación efectiva, no un establecimiento indicado libremente desde React. Devuelve `200 OK` con `OperationalInfo` actualizado. Las imágenes operativas de R05F04 siguen en API-B11; esta operación no introduce sus endpoints ni modifica el ámbito funcional de IF-19.

#### API-153 · Disponibilidad de servicios

`PATCH /api/v1/establishments/{id}/services/{serviceId}/availability` mantiene la autorización de gestor asignado o administrador general, con cuenta activa y CSRF. El cuerpo contendrá exactamente:

```json
{
  "available": false
}
```

El ejemplo es ilustrativo. `available` es boolean obligatorio y no admite `null`; el servidor verifica la pertenencia del servicio y solo modifica ese campo. Devuelve `200 OK` con el servicio actualizado de API-13. No permite alterar `typeId`, `name` o `description`, ni sustituye las reglas de bloques, plazas y reservas de aparcamiento.

### API-B05.4 · Desactivación y reactivación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-154 · Desactivación

`POST /api/v1/admin/establishments/{id}/deactivate` es exclusivo del administrador general autenticado y activo, con CSRF, sin cuerpo de negocio. Debe comprobar que no existan reservas futuras confirmadas de eventos, salidas organizadas o aparcamiento. Si existen devuelve `409 Conflict` sin cambios, mediante la coordinación con nuevas reservas de AT-21 y [5.4.2/5.4.7–5.4.10 del modelo](05_modelo_de_datos.md#542-creación-de-titulares-establecimientos-y-servicios).

Una desactivación correcta devuelve `200 OK` con exactamente `{"active": false}`. Conserva recursos, servicios, cuenta promocional, saldo e históricos; excluye el establecimiento del catálogo y de proximidad e impide nuevas reservas. No cancela reservas ni devuelve créditos automáticamente.

#### API-155 · Reactivación

`POST /api/v1/admin/establishments/{id}/activate` mantiene el acceso administrativo, cuenta activa y CSRF, sin cuerpo de negocio. Exige ambas coordenadas válidas. Si el local inactivo carece de ellas, el conflicto con su estado actual produce `409 Conflict` según API-22: deben completarse mediante API-148 antes de activar; no es un error estructural de un cuerpo inexistente.

Devuelve `200 OK` con exactamente `{"active": true}` y recupera el acceso al catálogo público y la comparación por proximidad. No restaura reservas canceladas ni altera los estados particulares de recursos conservados. Pedir un estado ya aplicado devuelve `409 Conflict`, tanto al activar como al desactivar.

#### API-156 · Seguridad y concurrencia del estado

Ambas acciones revalidan autenticación, cuenta activa del actor y rol general y exigen CSRF. El estado y la comprobación de nuevas reservas deben coordinarse transaccionalmente; una lectura previa aislada no impide una reserva concurrente. Los cambios confirmados requieren el registro común exigido por R12 y confirmación o reversión conjunta.

Un rechazo conserva datos, estado y recursos y no genera una auditoría de operación completada. Se mantienen la propuesta global de bloqueos pendiente de validación de AT-21 y las garantías del modelo. No se añade eliminación física de establecimientos.

### API-B05.5 · Localización por proximidad

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-157 · Obtención de ubicación

La proximidad se realizará en React. Solo una acción expresa en IF-02 solicitará geolocalización al navegador. Los locales se obtienen reutilizando `GET /api/v1/establishments`; `EstablishmentSummary` se amplía con `latitude` y `longitude`, números JSON obligatorios en los locales activos que devuelve esa consulta. Es una ampliación posterior autorizada de API-09, sin cambiar almacenamiento, permisos ni el orden de API-43.

No se crea una petición HTTP de proximidad ni se envían coordenadas del visitante al backend. La actualización de API-09, API-10 y los ejemplos públicos de API-46 se identifica como posterior a la revisión original de B01 del 02/11/2026; aquella fecha y su contexto no se reescriben como si hubieran aprobado esta ampliación.

#### API-158 · Cálculo y presentación

React calcula mediante Haversine la distancia geográfica aproximada entre la posición autorizada y cada establecimiento activo. Identifica el más cercano, presenta una distancia aproximada comprensible y permite abrir IF-03 desde IF-02. No calcula rutas, tráfico o tiempos de viaje ni requiere servicios cartográficos externos.

El flujo será: acción de proximidad → autorización del navegador y posición temporal utilizable → reutilización u obtención del listado público sin coordenadas personales en la petición → cálculo local y presentación → acceso opcional a la ficha pública existente. Los datos de proximidad son derivados de interfaz, no propiedades persistentes ni un nuevo cuerpo de respuesta de la API.

#### API-159 · Privacidad y excepciones

La funcionalidad es pública y no requiere sesión. El permiso se solicita únicamente al activar la búsqueda; la posición se utiliza temporalmente para esa consulta, sin enviarla al backend, persistirla o mantener un historial del visitante. No se incorpora seguimiento continuo.

Si se deniega el permiso, falla la obtención o no hay geolocalización utilizable, se mantiene el listado manual. Si no existen locales activos se informa sin inventar un resultado cercano. No se confunden distancia geográfica aproximada y navegación por carretera.

### API-B05.6 · Integridad, trazabilidad y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

#### API-160 · Validación, autorización y errores

Se aplican Zod, sesiones y CSRF de API-B01/API-B02 y validación de identidad, rol, asignación real y pertenencia de servicios en el backend. Los cuerpos JSON son estrictos, sin conversiones indiscriminadas; los PATCH requieren al menos una propiedad admitida. Textos obligatorios no blancos, opcionales con nulabilidad del modelo, boolean explícito de disponibilidad y coordenadas se validan antes de persistir. Identificadores de rutas y `typeId` conservan API-19. Las consultas privadas de B05 no admiten parámetros configurables; los desconocidos o repetidos indebidamente se rechazan según API-38.

| Situación | Respuesta |
| --- | --- |
| Sin autenticación válida en operación privada | `401 Unauthorized` |
| Rol o ámbito insuficiente; rechazo CSRF en mutación | `403 Forbidden` |
| Establecimiento inexistente o servicio inexistente/ajeno al establecimiento de la ruta | `404 Not Found` en el contexto autorizado; las fichas públicas mantienen API-16 para inactivos |
| Identificadores de ruta o parámetros de consulta inválidos; JSON malformado | `400 Bad Request` |
| Cuerpo interpretable inválido, propiedades prohibidas o desconocidas, tipo de servicio inválido o coordenadas incoherentes de una escritura | `422 Unprocessable Content` |
| Reservas futuras que impiden desactivar, estado ya aplicado o falta de coordenadas persistidas para activar | `409 Conflict`, conforme a API-154/API-155 y API-22 |

Los errores respetan RFC 9457 y API-20/API-21, sin tipos de problema nuevos ni exposición de datos internos. Las respuestas privadas llevan `Cache-Control: no-store`. API-36 conserva los fallos técnicos seguros. No se reintentan automáticamente mutaciones de resultado incierto y la interfaz no sustituye permisos o comprobaciones transaccionales.

#### API-161 · Integridad y trazabilidad de establecimientos

Se crea atómicamente establecimiento, cuenta promocional y servicios iniciales, conservando relaciones e históricos. Las desactivaciones se coordinan con reservas concurrentes y no aplican los efectos distintos de desactivar una cuenta de usuario. R12 exige una auditoría común de la actuación administrativa cuando corresponda, sin duplicarla por cada efecto interno; un fallo del registro obligatorio revierte la operación según [5.4.13 del modelo](05_modelo_de_datos.md#5413-auditoría-única-permisos-e-inmutabilidad).

La proximidad no escribe ni genera registros de posiciones. Se reutilizan el modelo y AT-21 sin tablas o mecanismos paralelos; la materialización de restricciones y la validación real de transacciones, bloqueos, concurrencia y seguridad siguen pendientes según AT-17. La cuenta y movimientos promocionales conservan los contratos de B04, las reservas los de B09 y las imágenes los de B11; no se desarrollan aquí esos módulos.

#### Ejemplos HTTP de API-B05

Son ejemplos **ilustrativos, no ejecutados**, con datos ficticios y escenarios alternativos expresamente indicados. Los nombres y tipos usados no aprueban el catálogo de demostración. El alta y las ediciones usan el local 10; el local 11 representa el caso inactivo sin coordenadas. Las cookies y tokens son ficticios; se mantienen las convenciones de B02 y el host ilustrativo de API-46. Las cabeceras mostradas son las relevantes para el contrato. Todas las mutaciones privadas necesitan sesión activa, Origin y CSRF; las consultas privadas no requieren token CSRF.

Los servicios 50 y 51 pertenecen al local 10 y se muestran en orden de API-44. La configuración de servicios no representa reservas de aparcamiento. Las variantes de error no presuponen que la operación anterior haya alterado datos; cada nota indica la precondición.

##### Ejemplo B05-01 · Listado administrativo

Escenario con un local activo y otro inactivo; no se aplican filtros ni paginación.

Solicitud ilustrativa:

```http
GET /api/v1/admin/establishments HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "10",
      "tradeName": "Garaje del Este",
      "address": "Calle del Pistón, 10, Valencia",
      "active": true
    },
    {
      "id": "11",
      "tradeName": "Local en preparación",
      "address": "Calle del Motor, 20, Valencia",
      "active": false
    }
  ]
}
```

##### Ejemplo B05-02 · Detalle administrativo de un inactivo

El administrador puede editar el local 11; sus coordenadas son conjuntamente nulas y services está vacío.

Solicitud ilustrativa:

```http
GET /api/v1/admin/establishments/11 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "11",
  "tradeName": "Local en preparación",
  "address": "Calle del Motor, 20, Valencia",
  "description": null,
  "latitude": null,
  "longitude": null,
  "openingHours": null,
  "contactPhone": null,
  "contactEmail": null,
  "operationalNotices": null,
  "active": false,
  "services": []
}
```

##### Ejemplo B05-03 · Alta activa con servicios iniciales

Escenario de alta del local 10. El servicio inicial declara available. La cuenta promocional se abre a cero en la misma transacción, sin exponerla en esta respuesta.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "tradeName": "Garaje del Este",
  "address": "Calle del Pistón, 10, Valencia",
  "active": true,
  "latitude": 39.469907,
  "longitude": -0.376288,
  "openingHours": "Lunes a viernes, de 10:00 a 20:00",
  "contactEmail": "este@example.com",
  "services": [
    {
      "typeId": "3",
      "name": "Área de herramientas",
      "available": true
    }
  ]
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Location: /api/v1/admin/establishments/10

{
  "id": "10",
  "tradeName": "Garaje del Este",
  "address": "Calle del Pistón, 10, Valencia",
  "description": null,
  "latitude": 39.469907,
  "longitude": -0.376288,
  "openingHours": "Lunes a viernes, de 10:00 a 20:00",
  "contactPhone": null,
  "contactEmail": "este@example.com",
  "operationalNotices": null,
  "active": true,
  "services": [
    {
      "id": "50",
      "type": {
        "id": "3",
        "name": "Taller"
      },
      "name": "Área de herramientas",
      "description": null,
      "available": true
    }
  ]
}
```

##### Ejemplo B05-04 · Alta inactiva sin coordenadas

Escenario alternativo de creación del local 11. Se omiten las coordenadas y los operativos opcionales; no se crean servicios.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "tradeName": "Local en preparación",
  "address": "Calle del Motor, 20, Valencia",
  "active": false
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Location: /api/v1/admin/establishments/11

{
  "id": "11",
  "tradeName": "Local en preparación",
  "address": "Calle del Motor, 20, Valencia",
  "description": null,
  "latitude": null,
  "longitude": null,
  "openingHours": null,
  "contactPhone": null,
  "contactEmail": null,
  "operationalNotices": null,
  "active": false,
  "services": []
}
```

##### Ejemplo B05-05 · Edición administrativa parcial

Sobre el local 10 del alta: modifica descripción y aviso, conservando los campos omitidos, la cuenta y el servicio 50.

Solicitud ilustrativa:

```http
PATCH /api/v1/admin/establishments/10 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "description": "Punto de encuentro motorista.",
  "operationalNotices": "Acceso por la entrada lateral."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "10",
  "tradeName": "Garaje del Este",
  "address": "Calle del Pistón, 10, Valencia",
  "description": "Punto de encuentro motorista.",
  "latitude": 39.469907,
  "longitude": -0.376288,
  "openingHours": "Lunes a viernes, de 10:00 a 20:00",
  "contactPhone": null,
  "contactEmail": "este@example.com",
  "operationalNotices": "Acceso por la entrada lateral.",
  "active": true,
  "services": [
    {
      "id": "50",
      "type": {
        "id": "3",
        "name": "Taller"
      },
      "name": "Área de herramientas",
      "description": null,
      "available": true
    }
  ]
}
```

##### Ejemplo B05-06 · Catálogo común de tipos

Contenido ficticio de solo lectura, ordenado por nombre. No se aprueban sus datos iniciales ni se añade mantenimiento.

Solicitud ilustrativa:

```http
GET /api/v1/admin/service-types HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "4",
      "name": "Aparcamiento"
    },
    {
      "id": "3",
      "name": "Taller"
    }
  ]
}
```

##### Ejemplo B05-07 · Alta de servicio del mismo tipo

El local 10 ya tiene un Taller. Puede crearse otro sin unicidad por tipo o nombre; la disponibilidad se indica expresamente.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/10/services HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "typeId": "3",
  "name": "Mantenimiento rápido",
  "available": false
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "51",
  "type": {
    "id": "3",
    "name": "Taller"
  },
  "name": "Mantenimiento rápido",
  "description": null,
  "available": false
}
```

##### Ejemplo B05-08 · Edición estructural del servicio

El administrador edita el servicio 51 del local 10; solo cambia la descripción.

Solicitud ilustrativa:

```http
PATCH /api/v1/admin/establishments/10/services/51 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "description": "Herramientas bajo supervisión."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "51",
  "type": {
    "id": "3",
    "name": "Taller"
  },
  "name": "Mantenimiento rápido",
  "description": "Herramientas bajo supervisión.",
  "available": false
}
```

##### Ejemplo B05-09 · Consulta operativa del gestor asignado

El gestor está asignado al local 10 y consulta después de las ediciones. Los tipos, nombres y descripciones identifican los servicios y no conceden edición estructural.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/10/operational-info HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "openingHours": "Lunes a viernes, de 10:00 a 20:00",
  "contactPhone": null,
  "contactEmail": "este@example.com",
  "operationalNotices": "Acceso por la entrada lateral.",
  "services": [
    {
      "id": "50",
      "type": {
        "id": "3",
        "name": "Taller"
      },
      "name": "Área de herramientas",
      "description": null,
      "available": true
    },
    {
      "id": "51",
      "type": {
        "id": "3",
        "name": "Taller"
      },
      "name": "Mantenimiento rápido",
      "description": "Herramientas bajo supervisión.",
      "available": false
    }
  ]
}
```

##### Ejemplo B05-10 · Edición operativa y borrado de un opcional

El gestor asignado cambia horario y teléfono y retira el aviso con null; el correo y los servicios se conservan.

Solicitud ilustrativa:

```http
PATCH /api/v1/establishments/10/operational-info HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "openingHours": "Lunes a sábado, de 10:00 a 20:00",
  "contactPhone": "+34 600 123 456",
  "operationalNotices": null
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "openingHours": "Lunes a sábado, de 10:00 a 20:00",
  "contactPhone": "+34 600 123 456",
  "contactEmail": "este@example.com",
  "operationalNotices": null,
  "services": [
    {
      "id": "50",
      "type": {
        "id": "3",
        "name": "Taller"
      },
      "name": "Área de herramientas",
      "description": null,
      "available": true
    },
    {
      "id": "51",
      "type": {
        "id": "3",
        "name": "Taller"
      },
      "name": "Mantenimiento rápido",
      "description": "Herramientas bajo supervisión.",
      "available": false
    }
  ]
}
```

##### Ejemplo B05-11 · Cambio exclusivo de disponibilidad

El gestor asignado marca el servicio 50 no disponible; su configuración estructural se conserva.

Solicitud ilustrativa:

```http
PATCH /api/v1/establishments/10/services/50/availability HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "available": false
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "50",
  "type": {
    "id": "3",
    "name": "Taller"
  },
  "name": "Área de herramientas",
  "description": null,
  "available": false
}
```

##### Ejemplo B05-12 · Desactivación bloqueada por reservas

Escenario alternativo: el local 10 está activo y tiene una reserva futura confirmada. El conflicto no cancela la reserva ni produce cambios parciales.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/10/deactivate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "El establecimiento tiene reservas futuras confirmadas y no puede desactivarse."
}
```

##### Ejemplo B05-13 · Desactivación correcta

Escenario alternativo sin reservas futuras confirmadas: el local 10 pasa de activo a inactivo; conserva sus datos, recursos, servicios y cuenta. No hay cuerpo de negocio.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/10/deactivate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "active": false
}
```

##### Ejemplo B05-14 · Reactivación con coordenadas válidas

Sobre el local 10 inactivo que conserva sus coordenadas: vuelve al catálogo público, sin restaurar reservas canceladas o estados particulares de recursos.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/10/activate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "active": true
}
```

##### Ejemplo B05-15 · Estado ya aplicado

Tras la activación anterior, repetir activate devuelve conflicto. La misma regla se aplica a deactivate si ya está inactivo.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/10/activate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "El establecimiento ya se encuentra en el estado solicitado."
}
```

##### Ejemplo B05-16 · Reactivación sin coordenadas

El local 11 permanece inactivo con coordenadas nulas. Deben completarse mediante API-148; el conflicto corresponde a su estado persistido, no a un cuerpo JSON recibido.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/11/activate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "El establecimiento necesita coordenadas válidas antes de activarse."
}
```

##### Ejemplo B05-17 · Alta activa sin coordenadas

La ausencia de coordenadas en el cuerpo de un alta activa es validación 422. No se crea establecimiento, cuenta, servicio ni auditoría de alta completada.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "tradeName": "Garaje de prueba",
  "address": "Calle del Pistón, 30, Valencia",
  "active": true
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Contenido no válido",
  "status": 422,
  "detail": "Un establecimiento activo requiere latitude y longitude válidas.",
  "errors": [
    {
      "source": "body",
      "field": "/latitude",
      "code": "required",
      "detail": "Un establecimiento activo requiere latitude y longitude válidas."
    }
  ]
}
```

##### Ejemplo B05-18 · Gestor sin permiso administrativo

Un gestor intenta crear un establecimiento con un cuerpo válido. El backend rechaza el rol antes de efectos.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "tradeName": "Garaje del Este",
  "address": "Calle del Pistón, 10, Valencia",
  "active": true,
  "latitude": 39.469907,
  "longitude": -0.376288,
  "openingHours": "Lunes a viernes, de 10:00 a 20:00",
  "contactEmail": "este@example.com",
  "services": [
    {
      "typeId": "3",
      "name": "Área de herramientas",
      "available": true
    }
  ]
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Acceso denegado",
  "status": 403,
  "detail": "No tienes permiso para realizar esta operación."
}
```

##### Ejemplo B05-19 · Campo estructural en edición operativa

El gestor del local 10 intenta cambiar tradeName por la operación operativa; el cuerpo estricto lo rechaza.

Solicitud ilustrativa:

```http
PATCH /api/v1/establishments/10/operational-info HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "tradeName": "Nombre no permitido"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Contenido no válido",
  "status": 422,
  "detail": "Esta propiedad no está permitida en la edición operativa.",
  "errors": [
    {
      "source": "body",
      "field": "/tradeName",
      "code": "unknown_field",
      "detail": "Esta propiedad no está permitida en la edición operativa."
    }
  ]
}
```

##### Ejemplo B05-20 · Servicio ajeno al establecimiento

El gestor tiene acceso al local 10 pero el servicio 90 pertenece a otro local. La respuesta no revela su pertenencia real.

Solicitud ilustrativa:

```http
PATCH /api/v1/establishments/10/services/90/availability HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "available": false
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Recurso no disponible",
  "status": 404,
  "detail": "Servicio no disponible."
}
```

##### Ejemplo B05-21 · Servicio inicial sin disponibilidad explícita

El tipo 3 existe, pero la entrada anidada omite available: se rechaza toda el alta, sin asumir un valor inicial.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "tradeName": "Garaje del Este",
  "address": "Calle del Pistón, 10, Valencia",
  "active": true,
  "latitude": 39.469907,
  "longitude": -0.376288,
  "openingHours": "Lunes a viernes, de 10:00 a 20:00",
  "contactEmail": "este@example.com",
  "services": [
    {
      "typeId": "3"
    }
  ]
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Contenido no válido",
  "status": 422,
  "detail": "Debes indicar explícitamente la disponibilidad del servicio.",
  "errors": [
    {
      "source": "body",
      "field": "/services/0/available",
      "code": "required",
      "detail": "Debes indicar explícitamente la disponibilidad del servicio."
    }
  ]
}
```

##### Ejemplo B05-22 · Coordenada fuera de rango

No se admite latitud superior a 90; no se corrige silenciosamente ni se guarda el resto de la edición.

Solicitud ilustrativa:

```http
PATCH /api/v1/admin/establishments/10 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "latitude": 91
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Contenido no válido",
  "status": 422,
  "detail": "La latitud debe estar entre -90 y 90.",
  "errors": [
    {
      "source": "body",
      "field": "/latitude",
      "code": "out_of_range",
      "detail": "La latitud debe estar entre -90 y 90."
    }
  ]
}
```

##### Ejemplo B05-23 · Consulta privada sin sesión

La consulta administrativa exige sesión y cuenta activa; una petición anónima no obtiene datos.

Solicitud ilustrativa:

```http
GET /api/v1/admin/establishments HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Autenticación requerida",
  "status": 401,
  "detail": "Se requiere autenticación válida."
}
```

##### Ejemplo B05-24 · Identificador de ruta inválido

El identificador de establecimiento no es una cadena decimal BIGINT válida.

Solicitud ilustrativa:

```http
GET /api/v1/admin/establishments/abc HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Petición incorrecta",
  "status": 400,
  "detail": "El identificador de establecimiento no es válido.",
  "errors": [
    {
      "source": "path",
      "field": "id",
      "code": "invalid_format",
      "detail": "El identificador de establecimiento no es válido."
    }
  ]
}
```

##### Ejemplo B05-25 · Listado público ampliado para React

Escenario alternativo con un único local activo. Sin sesión, parámetros personales o paginación; API-157 añade coordenadas del local. El permiso de geolocalización y Haversine ocurren en el navegador y no generan otra petición HTTP.

Solicitud ilustrativa:

```http
GET /api/v1/establishments HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "id": "10",
      "tradeName": "Garaje del Este",
      "address": "Calle del Pistón, 10, Valencia",
      "latitude": 39.469907,
      "longitude": -0.376288
    }
  ]
}
```

##### Ejemplo B05-26 · Ficha pública de un inactivo

Escenario posterior a una desactivación del local 10. Como un inexistente, devuelve 404 sin revelar su estado administrativo.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/10 HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "Recurso no disponible",
  "status": 404,
  "detail": "Establecimiento no disponible."
}
```

##### Ejemplo B05-27 · Tipo de servicio inexistente

El administrador accede al local 10 pero typeId no pertenece al catálogo; el cuerpo se rechaza sin crear el servicio.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/10/services HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "typeId": "999",
  "available": true
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Contenido no válido",
  "status": 422,
  "detail": "El tipo de servicio indicado no es válido.",
  "errors": [
    {
      "source": "body",
      "field": "/typeId",
      "code": "invalid_value",
      "detail": "El tipo de servicio indicado no es válido."
    }
  ]
}
```

##### Ejemplo B05-28 · Mutación sin token CSRF

La sesión administrativa existe, pero la petición no lleva el token exigido; no cambia el estado.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/10/deactivate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Acceso denegado",
  "status": 403,
  "detail": "No se ha podido validar la protección CSRF."
}
```

#### Matriz de trazabilidad prevista de API-B05

Las siguientes relaciones reutilizan tareas y pruebas de [R05 del RFTP](03_requisitos_rftp.md#r05--franquicia-y-establecimientos). Son cobertura **prevista**, sin ejecución acreditada. La validación HTTP y las carreras concurrentes se completarán según AT-17/AT-21; las referencias funcionales no prueban por sí solas cada esquema o cabecera.

| Operación o recorrido | Decisiones | Funciones y caso de uso | Actor y permiso | Interfaces | Tareas y pruebas existentes relacionadas |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/admin/establishments` | API-145 | R05F03; CU-23 | Administrador general activo; incluye activos e inactivos | IF-26 | R05F03T03; R05F03T03P01 y R05F03T03P04 |
| `GET /api/v1/admin/establishments/{id}` | API-146 | R05F03; CU-23 | Administrador general activo | IF-26 | R05F03T02/R05F03T03; R05F03T03P03 y R05F03T03P04 como base de consulta y edición |
| `POST /api/v1/admin/establishments` | API-147 | R05F03; CU-23 | Administrador general activo y CSRF | IF-26 | R05F03T01/R05F03T03; R05F03T01P01–R05F03T01P05 y R05F03T03P02; atomicidad de cuenta y servicios por verificar con AT-21 |
| `PATCH /api/v1/admin/establishments/{id}` | API-148 | R05F03; CU-23 | Administrador general activo y CSRF; excluye estado y servicios | IF-26 | R05F03T02; R05F03T02P01, R05F03T02P02, R05F03T02P04, R05F03T02P05 y R05F03T03P03 |
| `GET /api/v1/admin/service-types` | API-149 | R05F03; CU-23 | Administrador general activo; solo lectura | IF-26, sin pantalla independiente de tipos | R05F03T02/R05F03T03; R05F03T02P03 como base de selección del tipo; contrato específico por verificar |
| `POST /api/v1/admin/establishments/{id}/services` y `PATCH /api/v1/admin/establishments/{id}/services/{serviceId}` | API-150 | R05F03; CU-23 | Administrador general activo y CSRF; servicio del local | IF-26 | R05F03T02; R05F03T02P03 y R05F03T02P05; creación anidada relacionada con R05F03T01P02 |
| `GET /api/v1/establishments/{id}/operational-info` | API-151 | R05F04; CU-16 | Gestor activo asignado o administrador general activo | IF-19; acceso contextual desde IF-33 | R05F04T02/R05F04T03; R05F04T03P01, R05F04T03P03 y R05F04T03P04 |
| `PATCH /api/v1/establishments/{id}/operational-info` | API-152 | R05F04; CU-16 | Gestor activo asignado o administrador general activo y CSRF | IF-19 | R05F04T01–R05F04T03; R05F04T01P01, R05F04T01P02, R05F04T01P03 solo en avisos, R05F04T01P05, R05F04T02P01–R05F04T02P04 y R05F04T03P02 |
| `PATCH /api/v1/establishments/{id}/services/{serviceId}/availability` | API-153 | R05F04; CU-16 | Gestor activo asignado o administrador general activo y CSRF; servicio del local | IF-19 | R05F04T01/R05F04T02; R05F04T01P04, R05F04T01P05 y R05F04T02P03 |
| `POST /api/v1/admin/establishments/{id}/deactivate` | API-154/API-156 | R05F05; CU-23 | Administrador general activo y CSRF; sin reservas futuras confirmadas | IF-26 | R05F05T02/R05F05T03/R05F05T05; R05F05T02P01–R05F05T02P06, R05F05T03P01, R05F05T03P03–R05F05T03P05 y R05F05T05P01/R05F05T05P02 |
| `POST /api/v1/admin/establishments/{id}/activate` | API-155/API-156 | R05F05; CU-23 | Administrador general activo y CSRF; coordenadas válidas | IF-26 | R05F05T03–R05F05T05; R05F05T03P02, R05F05T03P04, R05F05T04P04, R05F05T04P05 y R05F05T05P03/R05F05T05P04 |
| Efecto en `GET /api/v1/establishments` y `GET /api/v1/establishments/{id}` | API-154/API-155/API-157; API-09/API-16 | R05F02/R05F05; CU-01/CU-23 | Consulta pública solo de activos | IF-02/IF-03 | R05F02T01P04, R05F02T02P03/R05F02T02P04 y R05F05T04P01–R05F05T04P05; reservas nuevas corresponden a B09 |
| Acción de geolocalización y cálculo local con el listado público existente | API-157–API-159 | R05F06; CU-02 | Visitante sin sesión; acción expresa y permiso del navegador | IF-02, enlace a IF-03 | R05F06T01–R05F06T04; R05F06T01P01–R05F06T01P05, R05F06T02P01–R05F06T02P04, R05F06T03P01–R05F06T03P04 y R05F06T04P01–R05F06T04P03 |
| Validación, ámbitos, transacciones y auditoría de las operaciones anteriores | API-160/API-161 | R05F03–R05F05; integración R02/R12; CU-16/CU-23 | Rol vigente, asignación efectiva, CSRF y auditoría común | IF-19/IF-26 | R02F05T01P01–R02F05T01P03, R02F06T02P01, R05F04T02P02/R05F04T02P03, R12F04T01P02/R12F04T01P03/R12F04T01P07; pruebas técnicas según AT-17/AT-21 |

Las imágenes de R05F04T01P03 y R05F02 permanecen parcialmente fuera de B05, con contratos de archivo en B11. B05 no da por ejecutado ni íntegramente probado R05: mantiene la trazabilidad del alcance documentado sin duplicar su definición funcional. No se crean identificadores RFTP, pantallas, tipos de servicio aprobados ni permisos adicionales.

#### Escenarios de verificación previstos de API-B05

Todos están **PENDIENTES DE IMPLEMENTACIÓN Y EJECUCIÓN**. Los resultados siguientes son criterios previstos, no resultados de pruebas de aplicación.

| Escenario y resultado esperado | Base documental y verificación prevista |
| --- | --- |
| Listado administrativo con activos e inactivos, vacío, orden por nombre sin distinguir mayúsculas y desempate numérico por id | R05F03T03P01/R05F03T03P04; API-145 y AT-17 para forma HTTP, orden y ausencia de paginación |
| Detalle administrativo inactivo con ambas coordenadas null y servicios vacíos o configurados | R05F03T03P04; API-146; comprobar exactamente las doce propiedades y ausencia de saldos o datos personales ajenos |
| Alta activa con datos válidos, cuenta promocional a cero y servicios iniciales con available explícito | R05F03T01P01/R05F03T01P02; API-147 y modelo 5.4.2; verificar transacción real |
| Alta inactiva sin coordenadas y sin servicios; alta activa sin coordenadas rechazada con 422 | R05F03T01P03 como base; comprobar la condición del modelo y API-147, sin introducir estado inicial supuesto |
| Coordenadas en límites válidos, fuera de rango, de tipo incorrecto o con solo una informada | R05F03T02P02; API-14/API-147/API-148; verificar validación conjunta, precisión física y conversión al implementar |
| PATCH administrativo conserva omitidos y borra opcionales con null; no acepta id, active o services | R05F03T02P01–R05F03T02P04; API-148 y verificación de esquema según AT-17 |
| PATCH no deja activo sin coordenadas ni inactivo con pareja incoherente | R05F03T02P02 como base; validar resultado combinado y rechazar sin efectos parciales |
| Catálogo común solo de lectura, vacío o con tipos ordenados, sin mantenimiento ni catálogo inicial aprobado | R05F03T02P03 como base; API-149; verificar la colección HTTP sin inferir pruebas específicas inexistentes |
| Crear varios servicios del mismo tipo, con nombres repetidos o null, y mantener disponibles y no disponibles | R05F03T02P03/R05F04T01P04; API-13/API-44/API-150 y reglas del modelo |
| Rechazar tipo inexistente, available ausente o no boolean, propiedades desconocidas y textos blancos | R05F03T01P03/R05F03T02P03 como base; API-147/API-150/API-160; 422 y errores con JSON Pointer |
| Consulta y edición operativa del gestor asignado y del administrador general | R05F04T01P01/R05F04T01P02/R05F04T02P01/R05F04T03P01/R05F04T03P02; cinco propiedades de OperationalInfo |
| Gestor de otro local, identificador manipulado, usuario ordinario y gestor en administración rechazados | R05F03T01P04/R05F03T01P05/R05F03T02P05/R05F04T02P02–R05F04T02P04 y R05F05T03P04; 403 sin efectos |
| Edición operativa rechaza estructura; disponibilidad solo cambia available y exige pertenencia | R05F04T01P04/R05F04T01P05/R05F04T02P03; servicio ajeno o inexistente produce 404 sin revelar el local real |
| Falta de sesión o cuenta desactivada, permisos modificados durante la sesión y CSRF ausente o inválido | R02F06T02P01 y B02 como base; AT-17/AT-19 para 401/403 efectivos antes de mutaciones |
| Identificador fuera de rango o mal formado, parámetros desconocidos o repetidos y JSON malformado | API-19/API-22/API-38/API-160; 400; JSON interpretable con esquema inválido produce 422; comprobaciones técnicas de AT-17 |
| Cada categoría de reserva futura confirmada bloquea por separado; cancelada no bloquea por sí sola | R05F05T02P01–R05F05T02P04; 409 sin cambios y coordinación con B09 |
| Desactivar sin bloqueos conserva servicios, cuenta, créditos, recursos e historial; no cancela ni devuelve | R05F05T02P05/R05F05T02P06/R05F05T03P01/R05F05T03P03/R05F05T03P05; API-154 |
| Inactivo excluido de listado, ficha pública y proximidad; nuevas reservas rechazadas | R05F02T02P03/R05F02T02P04 y R05F05T04P01–R05F05T04P03; 404 público y efectos de reservas por verificar con B09 |
| Activar con coordenadas válidas restituye catálogo sin restaurar cancelaciones ni estados de recursos | R05F05T03P02/R05F05T04P04/R05F05T04P05; API-155 |
| Activar sin coordenadas persistidas o solicitar estado ya aplicado devuelve 409 | API-155/API-160; R05F05T03P02 como base funcional, completar variantes HTTP con AT-17 |
| Desactivación concurrente con una nueva reserva: revalidación coordinada impide confirmar una reserva con el local inactivo | R05F05T02P06/R05F05T04P03 como base; conexiones PostgreSQL independientes y protocolo AT-21 por validar |
| Fallo de servicio inicial, cuenta o auditoría obligatoria: reversión del alta completa y sin auditoría falsa o duplicada | Modelo 5.4.2/5.4.13, R12F04T01P02/R12F04T01P03/R12F04T01P07; comprobar fallos transaccionales reales |
| Ediciones y cambios de estado concurrentes revalidan coordenadas, pertenencia, permisos y estado final | API-148/API-156/API-161 y AT-21; comprobar bloqueos y lecturas efectivas, sin dar por validada la propuesta global |
| Acción expresa sin sesión solicita permiso; obtener posición no origina una petición HTTP de proximidad | R05F06T01P01/R05F06T01P02/R05F06T01P05; comprobar tráfico de red y que no contiene coordenadas personales |
| Haversine con posiciones conocidas identifica el activo más cercano y muestra distancia aproximada y acceso a IF-03 | R05F06T02P01/R05F06T02P02/R05F06T03P01/R05F06T03P02; cálculo local sin rutas, tráfico o tiempos |
| Desactivar el más cercano excluye el inactivo y permite seleccionar el siguiente activo | R05F06T02P03/R05F06T02P04/R05F06T03P04; listado público actualizado antes de presentar disponibilidad |
| Permiso denegado, error, navegador sin geolocalización o catálogo activo vacío mantienen consulta manual y estados comprensibles | R05F06T01P03/R05F06T01P04/R05F06T03P03; vacío según API-159, sin resultado inventado |
| Consultas sucesivas no envían, persisten ni registran coordenadas personales o trayectorias | R05F06T04P01–R05F06T04P03 y API-159; revisar red, almacenamiento y registros reales al implementar |
| Listado público con cinco propiedades y detalle con once conservan números de coordenadas y strings BIGINT | API-09/API-10/API-157; ejemplos de API-46 actualizados; comprobar esquema, privacidad y ausencia de cambios en el orden API-43 |

Los ejemplos JSON y la revisión documental no acreditan estos escenarios. La integración de HTTP y PostgreSQL 18, los componentes React y el recorrido en navegador se verificarán conforme a AT-17, con Vitest, Supertest, React Testing Library y Playwright según corresponda. Quedan pendientes preparación de datos reproducibles, implementación, comandos de ejecución, resultados y trazabilidad a código y commits del autor.

#### Resultado de la revisión integral de API-B05

**Fecha de revisión documental:** 03/11/2026.

**Resultado:** API-B05 y sus seis apartados **DEFINIDOS DOCUMENTALMENTE**, con API-145–API-161 confirmadas. La revisión contrasta permisos, R05F03–R05F06, CU-02/CU-16/CU-23, las interfaces afectadas, el modelo de establecimientos y servicios y AT-21. No quedan decisiones esenciales de contrato abiertas dentro del alcance autorizado.

| Ámbito revisado | Resultado documental |
| --- | --- |
| API-B05.1 | Consultas administrativas de activos e inactivos, resumen y detalle exactos, sin datos privados ajenos ni paginación inicial |
| API-B05.2 | Alta con active explícito, coordenadas condicionadas, servicios iniciales y cuenta a cero atómicos; PATCH parcial separado de estado y servicios |
| API-B05.3 | Catálogo solo de lectura; servicios sin unicidades nuevas; gestor limitado a operativos y disponibilidad de su local; administrador con ámbito global |
| API-B05.4 | Desactivación bloqueada por reservas futuras confirmadas; activación con coordenadas; estados ya aplicados en conflicto y conservación de recursos e históricos |
| API-B05.5 | Proximidad en React con acción expresa, Haversine y listado público ampliado; sin endpoint nuevo, coordenadas personales al backend ni historial |
| API-B05.6 | Validación estricta y errores comunes, autorización efectiva, auditoría única y coordinación AT-21; ejemplos y trazabilidad documentados |
| Coherencia con B01 | Ampliación expresa de API-09 por API-157, herencia en API-10 y ejemplos de API-46 actualizados; fecha y contexto originales de B01 conservados |
| Coherencia con B02–B04 | Sesiones, cuenta activa, CSRF, permisos y errores reutilizados; cuenta promocional inicial a cero sin movimientos ficticios ni alteración de los contratos de créditos |
| Modelo, alcance y privacidad | Sin tablas, campos persistentes, permisos, endpoints de imágenes o mantenimiento del catálogo adicionales; se conservan BIGINT, nulabilidad y datos operativos existentes |
| Evidencia y límites | Solo revisión documental; ejemplos ilustrativos y escenarios previstos, sin código, infraestructura, transacciones o pruebas de aplicación ejecutadas |

**Pendientes posteriores delimitados:** contenido inicial del catálogo para demostración; materialización y verificación de restricciones, precisión y conversiones, sesiones y seguridad, auditoría y transacciones con PostgreSQL real; validación de la propuesta global de bloqueos y reintentos de AT-21. B09 conserva los contratos completos de reservas, B11 los archivos e imágenes y B12 las consultas de auditoría y resumen. Las concreciones técnicas de validación no acordadas se justificarán conforme al modelo; no se fijan aquí longitudes arbitrarias o mecanismos concurrentes como ya probados.

**Estado general tras el cierre:** API-B01–API-B05 DEFINIDOS DOCUMENTALMENTE; API-B06–API-B13 PENDIENTES; API-01–API-161 CONFIRMADAS. Implementación y pruebas PENDIENTES. Los cierres anteriores conservan su contexto histórico y sus dependencias; el estado actual se refleja en el mapa y el índice.

---

## 6. Registro general de decisiones y aspectos pendientes

**Estado:** API-01–API-161 CONFIRMADAS — API-B01–API-B05 DEFINIDOS DOCUMENTALMENTE — IMPLEMENTACIÓN Y PRUEBAS PENDIENTES.

Este apartado registra las decisiones aprobadas durante el diseño de contratos y los aspectos cuya resolución se haya pospuesto. El desarrollo principal de cada acuerdo figura una sola vez en los apartados de API-B01–API-B05. Las referencias del registro remiten a ese desarrollo.

| Identificador | Decisión | Desarrollo | Condicionantes relacionados | Estado |
| --- | --- | --- | --- | --- |
| API-01 | Versionado de rutas | [API-01](#api-01--versionado-de-rutas) | AT-07 y AT-13 | CONFIRMADO |
| API-02 | Idioma de los recursos | [API-02](#api-02--idioma-de-los-recursos) | AT-07 y N-01 | CONFIRMADO |
| API-03 | Recursos en plural | [API-03](#api-03--recursos-en-plural) | AT-07 y convenciones del modelo de datos | CONFIRMADO |
| API-04 | Nomenclatura de propiedades JSON | [API-04](#api-04--nomenclatura-de-propiedades-json) | AT-06, AT-07 y convenciones del modelo de datos | CONFIRMADO |
| API-05 | Representación de identificadores BIGINT | [API-05](#api-05--representación-de-identificadores-bigint) | PK y FK del modelo de datos; N-01 | CONFIRMADO |
| API-06 | Operaciones de consulta pública de establecimientos | [API-06](#api-06--operaciones-de-consulta-pública-de-establecimientos) | R05F02, CU-01, IF-02/IF-03 y AT-07 | CONFIRMADO |
| API-07 | Estructura de respuestas JSON | [API-07](#api-07--estructura-de-respuestas-json) | AT-07 y AT-08 | CONFIRMADO |
| API-08 | Representaciones de establecimientos | [API-08](#api-08--representaciones-de-establecimientos) | AT-06, R05F02 e IF-02/IF-03 | CONFIRMADO |
| API-09 | Campos de EstablishmentSummary | [API-09](#api-09--campos-de-establishmentsummary) | `establishments`, API-04, API-05 e IF-02; ampliación posterior de coordenadas por API-157 | CONFIRMADO |
| API-10 | Campos de EstablishmentDetail | [API-10](#api-10--campos-de-establishmentdetail) | `establishments`, API-08, API-09 e IF-03 | CONFIRMADO |
| API-11 | Datos opcionales ausentes | [API-11](#api-11--datos-opcionales-ausentes) | AT-07 y datos opcionales del modelo | CONFIRMADO |
| API-12 | Servicios integrados en EstablishmentDetail | [API-12](#api-12--servicios-integrados-en-establishmentdetail) | R05F02, CU-01 e IF-03 | CONFIRMADO |
| API-13 | Representación de servicios y tipos | [API-13](#api-13--representación-de-servicios-y-tipos) | `establishment_services`, `service_types`, API-05 y API-11 | CONFIRMADO |
| API-14 | Representación de coordenadas geográficas | [API-14](#api-14--representación-de-coordenadas-geográficas) | `establishments` y restricciones de 5.3.5 del modelo | CONFIRMADO |
| API-15 | Inclusión de servicios según disponibilidad | [API-15](#api-15--inclusión-de-servicios-según-disponibilidad) | API-12, API-13, R05F02 e IF-03 | CONFIRMADO |
| API-16 | Establecimientos inexistentes o inactivos | [API-16](#api-16--establecimientos-inexistentes-o-inactivos) | API-06, CU-01 y AT-08 | CONFIRMADO |
| API-17 | Identificadores inválidos | [API-17](#api-17--identificadores-inválidos) | API-16, API-19 y AT-08 | CONFIRMADO |
| API-18 | Respuestas correctas de consultas públicas | [API-18](#api-18--respuestas-correctas-de-consultas-públicas) | API-06, API-07, R05F02 e IF-02/IF-03 | CONFIRMADO |
| API-19 | Formato y rango de identificadores | [API-19](#api-19--formato-y-rango-de-identificadores) | API-05, AT-08 y PK `BIGINT` del modelo | CONFIRMADO |
| API-20 | Estructura común de errores HTTP | [API-20](#api-20--estructura-común-de-errores-http) | AT-08 y RFC 9457 | CONFIRMADO |
| API-21 | Errores de validación estructurados | [API-21](#api-21--errores-de-validación-estructurados) | API-20 y AT-08 | CONFIRMADO |
| API-22 | Diferenciación entre 400, 422 y 409 | [API-22](#api-22--diferenciación-entre-400-422-y-409) | API-20, API-21, AT-07 y AT-08 | CONFIRMADO |
| API-23 | Identificación de tipos de problema | [API-23](#api-23--identificación-de-tipos-de-problema) | API-20, AT-08 y RFC 9457 | CONFIRMADO |
| API-24 | Fechas de calendario | [API-24](#api-24--fechas-de-calendario) | `DATE` y calendario del modelo de datos | CONFIRMADO |
| API-25 | Instantes de fecha y hora | [API-25](#api-25--instantes-de-fecha-y-hora) | `TIMESTAMPTZ`, `Europe/Madrid` y horarios descriptivos del modelo | CONFIRMADO |
| API-26 | Importes monetarios | [API-26](#api-26--importes-monetarios) | `NUMERIC(12,2)` y aritmética decimal del modelo | CONFIRMADO |
| API-27 | Créditos y cantidades enteras | [API-27](#api-27--créditos-y-cantidades-enteras) | Campos `INTEGER` y restricciones del modelo | CONFIRMADO |
| API-28 | Magnitudes decimales no monetarias | [API-28](#api-28--magnitudes-decimales-no-monetarias) | Tipos, unidades y precisiones del modelo; API-14 | CONFIRMADO |
| API-29 | Métodos HTTP | [API-29](#api-29--métodos-http) | AT-07 y conservación de históricos del modelo | CONFIRMADO |
| API-30 | Códigos HTTP de éxito | [API-30](#api-30--códigos-http-de-éxito) | AT-07 y API-18 | CONFIRMADO |
| API-31 | Tipos de contenido y cabeceras básicas | [API-31](#api-31--tipos-de-contenido-y-cabeceras-básicas) | AT-07, AT-08, API-20 y API-30 | CONFIRMADO |
| API-32 | Propiedades desconocidas | [API-32](#api-32--propiedades-desconocidas) | AT-08, API-21 y API-22 | CONFIRMADO |
| API-33 | Conversiones de tipos | [API-33](#api-33--conversiones-de-tipos) | AT-08, API-05, API-19 y API-24–API-28 | CONFIRMADO |
| API-34 | Catálogo inicial de códigos de validación | [API-34](#api-34--catálogo-inicial-de-códigos-de-validación) | AT-08, API-20 y API-21 | CONFIRMADO |
| API-35 | Identificación de campos anidados | [API-35](#api-35--identificación-de-campos-anidados) | API-21 y RFC 6901 | CONFIRMADO |
| API-36 | Errores técnicos inesperados | [API-36](#api-36--errores-técnicos-inesperados) | AT-08, AT-20, AT-21 y RFC 9457 | CONFIRMADO |
| API-37 | Estructura de URI para tipos de problema | [API-37](#api-37--estructura-de-uri-para-tipos-de-problema) | AT-07, API-20, API-23 y RFC 9457 | CONFIRMADO |
| API-38 | Parámetros de consulta | [API-38](#api-38--parámetros-de-consulta) | AT-07, AT-08, API-22 y API-33 | CONFIRMADO |
| API-39 | Ordenación | [API-39](#api-39--ordenación) | AT-07 y criterios de consulta por contrato | CONFIRMADO |
| API-40 | Filtros y búsqueda | [API-40](#api-40--filtros-y-búsqueda) | AT-07 y requisitos de consulta de cada operación | CONFIRMADO |
| API-41 | Paginación | [API-41](#api-41--paginación) | AT-07, AT-08 y API-38 | CONFIRMADO |
| API-42 | Respuestas paginadas | [API-42](#api-42--respuestas-paginadas) | API-07, API-18, API-30 y API-41 | CONFIRMADO |
| API-43 | Listado público de establecimientos | [API-43](#api-43--listado-público-de-establecimientos) | API-06, API-39, R05F02, CU-01 e IF-02/IF-03 | CONFIRMADO |
| API-44 | Ordenación de servicios | [API-44](#api-44--ordenación-de-servicios) | API-13, API-15 y modelo de servicios | CONFIRMADO |
| API-45 | Errores específicos de las consultas públicas | [API-45](#api-45--errores-específicos-de-las-consultas-públicas) | API-06, API-19–API-23 y API-32–API-37 | CONFIRMADO |
| API-46 | Ejemplos completos de contratos | [API-46](#api-46--ejemplos-completos-de-contratos) | API-05–API-18 y API-43–API-45 | CONFIRMADO |
| API-47 | Matriz de trazabilidad y cobertura | [API-47](#api-47--matriz-de-trazabilidad-y-cobertura) | R05F02T01–T03, CU-01, IF-02/IF-03 y AT-17 | CONFIRMADO |
| API-48 | Datos de prueba y criterios de cierre | [API-48](#api-48--datos-de-prueba-y-criterios-de-cierre) | R05F02, AT-17 y alcance parcial de API-B01.6 | CONFIRMADO |
| API-49 | Datos de registro | [API-49](#api-49--datos-de-registro) | R01F01, CU-06, IF-11 y API-32 | CONFIRMADO |
| API-50 | Validación de identidad y contacto | [API-50](#api-50--validación-de-identidad-y-contacto) | R01F01, R01F03 y 5.3.1 del modelo | CONFIRMADO |
| API-51 | Política de contraseñas | [API-51](#api-51--política-de-contraseñas) | R01F01, R01F04, AT-09 y AT-20 | CONFIRMADO |
| API-52 | Representaciones de usuario | [API-52](#api-52--representaciones-de-usuario) | API-05, R01F02, R01F05, R02 y CU-08/CU-24 | CONFIRMADO |
| API-53 | Cookie de sesión | [API-53](#api-53--cookie-de-sesión) | AT-09 y AT-13 | CONFIRMADO |
| API-54 | Obtención del token CSRF | [API-54](#api-54--obtención-del-token-csrf) | AT-09 y AT-19 | CONFIRMADO |
| API-55 | Protección de mutaciones | [API-55](#api-55--protección-de-mutaciones) | AT-08, AT-19 y API-20 | CONFIRMADO |
| API-56 | Regeneración de sesión | [API-56](#api-56--regeneración-de-sesión) | AT-09, AT-14 y AT-19 | CONFIRMADO |
| API-57 | Consulta del estado de autenticación | [API-57](#api-57--consulta-del-estado-de-autenticación) | R02, AT-09, AT-14 y API-52 | CONFIRMADO |
| API-58 | Registro público | [API-58](#api-58--registro-público) | R01F01, CU-06, IF-11 y API-49/API-55 | CONFIRMADO |
| API-59 | Inicio de sesión | [API-59](#api-59--inicio-de-sesión) | R02F01, R02F03, CU-07, IF-12 y API-56 | CONFIRMADO |
| API-60 | Cierre de sesión | [API-60](#api-60--cierre-de-sesión) | R02F02, CU-07, AT-09, AT-14 y API-55 | CONFIRMADO |
| API-61 | Errores de registro y autenticación | [API-61](#api-61--errores-de-registro-y-autenticación) | API-20–API-23, R01F01, R02F01/R02F03, IF-12 y AT-20 | CONFIRMADO |
| API-62 | Consulta del perfil propio | [API-62](#api-62--consulta-del-perfil-propio) | API-52, R01F02, CU-08 e IF-14 | CONFIRMADO |
| API-63 | Edición del perfil propio | [API-63](#api-63--edición-del-perfil-propio) | API-52, R01F03, CU-08 e IF-14 | CONFIRMADO |
| API-64 | Validación y protección del perfil | [API-64](#api-64--validación-y-protección-del-perfil) | API-22, API-50, API-55, API-81 y AT-08 | CONFIRMADO |
| API-65 | Cambio de correo electrónico | [API-65](#api-65--cambio-de-correo-electrónico) | API-50, API-76, R01F03, CU-08 y 5.3.1 del modelo | CONFIRMADO |
| API-66 | Cambio de contraseña | [API-66](#api-66--cambio-de-contraseña) | API-51, API-76, R01F04, CU-08 y AT-09 | CONFIRMADO |
| API-67 | Errores y garantías de cambio de credenciales | [API-67](#api-67--errores-y-garantías-de-cambio-de-credenciales) | API-20–API-22, API-55, API-79, AT-14 y AT-21 | CONFIRMADO |
| API-68 | Representación administrativa de usuario | [API-68](#api-68--representación-administrativa-de-usuario) | API-05, API-11, API-52, D04 y CU-24 | CONFIRMADO |
| API-69 | Listado administrativo de usuarios | [API-69](#api-69--listado-administrativo-de-usuarios) | API-41, API-42, R01F05, CU-24 e IF-27 | CONFIRMADO |
| API-70 | Detalle administrativo de usuario | [API-70](#api-70--detalle-administrativo-de-usuario) | API-19, API-68, R01F05 y CU-24 | CONFIRMADO |
| API-71 | Activación y desactivación | [API-71](#api-71--activación-y-desactivación) | API-73, R01F05, R02F03, CU-24 e IF-27 | CONFIRMADO |
| API-72 | Rol y asignación administrativa | [API-72](#api-72--rol-y-asignación-administrativa) | API-68, API-77, D04, R02F04 y CU-24 | CONFIRMADO |
| API-73 | Efectos de la desactivación | [API-73](#api-73--efectos-de-la-desactivación) | API-77, R10F05, R12, CU-24 y AT-21; API-B04/API-B09/API-B12 | CONFIRMADO |
| API-74 | Autorización y errores administrativos | [API-74](#api-74--autorización-y-errores-administrativos) | API-19, API-22, API-55, API-78, R02 y AT-08 | CONFIRMADO |
| API-75 | Duración y persistencia de sesión | [API-75](#api-75--duración-y-persistencia-de-sesión) | API-53, R02F01, CU-07, AT-09 y AT-14 | CONFIRMADO |
| API-76 | Invalidación por cambios de credenciales | [API-76](#api-76--invalidación-por-cambios-de-credenciales) | API-65, API-66, CU-08 y AT-09 | CONFIRMADO |
| API-77 | Invalidación por cambios administrativos | [API-77](#api-77--invalidación-por-cambios-administrativos) | API-72, API-73, R02F03–R02F04, CU-24 y AT-09 | CONFIRMADO |
| API-78 | Errores de acceso y autorización | [API-78](#api-78--errores-de-acceso-y-autorización) | API-20, API-55, API-57, API-61, R02 y AT-08 | CONFIRMADO |
| API-79 | Recuperación controlada | [API-79](#api-79--recuperación-controlada) | API-55, API-67, AT-14, AT-19 y AT-21 | CONFIRMADO |
| API-80 | Limitación de solicitudes | [API-80](#api-80--limitación-de-solicitudes) | API-58, API-59, API-61, R01F01, R02F01 y AT-09 | CONFIRMADO |
| API-81 | Caché y protección de datos sensibles | [API-81](#api-81--caché-y-protección-de-datos-sensibles) | API-52, API-54, API-57, API-68, AT-14 y AT-20 | CONFIRMADO |
| API-82 | Representaciones JSON definitivas | [API-82](#api-82--representaciones-json-definitivas) | API-05, API-52, API-57–API-59, API-68 y D04 | CONFIRMADO |
| API-83 | Ejemplos HTTP completos | [API-83](#api-83--ejemplos-http-completos) | API-01–API-82 y API-87 | CONFIRMADO |
| API-84 | Matriz de trazabilidad | [API-84](#api-84--matriz-de-trazabilidad) | R01, R02, R10, R12; CU-06–CU-08 y CU-24; IF-11/IF-12/IF-14/IF-27 | CONFIRMADO |
| API-85 | Escenarios de verificación | [API-85](#api-85--escenarios-de-verificación) | RFTP, API-75, API-87, AT-17, AT-19–AT-21 | CONFIRMADO |
| API-86 | Revisión integral y cierre documental | [API-86](#api-86--revisión-integral-y-cierre-documental) | API-01–API-85 y API-87; alcance y dependencias de API-B02 | CONFIRMADO |
| API-87 | Protección de administradores generales | [API-87](#api-87--protección-de-administradores-generales) | R01F05T02, R02F04T02, CU-24, IF-27 y AT-21 | CONFIRMADO |
| API-88 | Consulta pública de modalidades | [API-88](#api-88--consulta-pública-de-modalidades) | API-07, R03, CU-09 y modalidades de 1.3 de contexto | CONFIRMADO |
| API-89 | Representación de modalidades | [API-89](#api-89--representación-de-modalidades) | API-26, 1.3 de contexto y dominios de 5.3.2 del modelo | CONFIRMADO |
| API-90 | Consulta de membresía propia | [API-90](#api-90--consulta-de-membresía-propia) | R02, R03F04, CU-09, IF-15 y AT-09 | CONFIRMADO |
| API-91 | Representación del estado y periodos | [API-91](#api-91--representación-del-estado-y-periodos) | R03, CU-09, D03 y memberships/membership_requests/membership_periods | CONFIRMADO |
| API-92 | Consulta informativa de condiciones | [API-92](#api-92--consulta-informativa-de-condiciones) | R03F01–R03F03, CU-09/CU-25, API-26 y 1.3 de contexto | CONFIRMADO |
| API-93 | Seguridad y límites de las consultas | [API-93](#api-93--seguridad-y-límites-de-las-consultas) | API-38, API-81, R02, AT-08, AT-09 y AT-14 | CONFIRMADO |
| API-94 | Recurso de solicitudes de membresía | [API-94](#api-94--recurso-de-solicitudes-de-membresía) | R03F01/R03F03, CU-09 y membership_requests | CONFIRMADO |
| API-95 | Representación de las condiciones informativas | [API-95](#api-95--representación-de-las-condiciones-informativas) | API-24, API-26, API-89/API-92 y 1.3 de contexto | CONFIRMADO |
| API-96 | Creación de una solicitud | [API-96](#api-96--creación-de-una-solicitud) | R03F01, CU-09, API-55, API-95 y API-99 | CONFIRMADO |
| API-97 | Modificación de una solicitud pendiente | [API-97](#api-97--modificación-de-una-solicitud-pendiente) | R03F01/R03F03, CU-09, API-19, API-55 y API-96 | CONFIRMADO |
| API-98 | Nueva aceptación de condiciones | [API-98](#api-98--nueva-aceptación-de-condiciones) | R03F01–R03F03, CU-09/CU-25, 1.3 de contexto y modelo de datos | CONFIRMADO |
| API-99 | Representación de una solicitud | [API-99](#api-99--representación-de-una-solicitud) | API-05, API-11, API-24–API-26, API-90/API-91 y membership_requests | CONFIRMADO |
| API-100 | Errores, autorización y concurrencia | [API-100](#api-100--errores-autorización-y-concurrencia) | API-19, API-22, API-38, API-55, AT-14, AT-19 y AT-21 | CONFIRMADO |
| API-101 | Listado administrativo de solicitudes | [API-101](#api-101--listado-administrativo-de-solicitudes) | API-41/API-42; R03F02 y CU-25 | CONFIRMADO |
| API-102 | Representación administrativa de solicitudes | [API-102](#api-102--representación-administrativa-de-solicitudes) | API-98/API-99 e IF-28 | CONFIRMADO |
| API-103 | Confirmación administrativa | [API-103](#api-103--confirmación-administrativa) | API-19, API-55 y CU-25 | CONFIRMADO |
| API-104 | Comprobaciones finales de confirmación | [API-104](#api-104--comprobaciones-finales-de-confirmación) | API-98, R03F02/R03F03 y AT-21 | CONFIRMADO |
| API-105 | Resultado de la confirmación | [API-105](#api-105--resultado-de-la-confirmación) | API-05, API-24, API-26/API-27 y API-89 | CONFIRMADO |
| API-106 | Atomicidad, errores y concurrencia | [API-106](#api-106--atomicidad-errores-y-concurrencia) | API-B01, R12 y AT-21 | CONFIRMADO |
| API-107 | Límites y dependencias del apartado | [API-107](#api-107--límites-y-dependencias-del-apartado) | API-B03.5/API-B03.6, API-B04 y API-B12 | CONFIRMADO |
| API-108 | Representación de la membresía propia | [API-108](#api-108--representación-de-la-membresía-propia) | API-90/API-91, API-99 y R03F04 | CONFIRMADO |
| API-109 | Representación de periodos | [API-109](#api-109--representación-de-periodos) | API-05, API-24, API-89 y modelo de datos | CONFIRMADO |
| API-110 | Determinación de la vigencia | [API-110](#api-110--determinación-de-la-vigencia) | R03F04/R03F05 y modelo de datos | CONFIRMADO |
| API-111 | Primera activación | [API-111](#api-111--primera-activación) | API-103–API-106, R03F02 y CU-25 | CONFIRMADO |
| API-112 | Renovación anticipada | [API-112](#api-112--renovación-anticipada) | R03F03, R04F02 y CU-25 | CONFIRMADO |
| API-113 | Renovación de membresía expirada | [API-113](#api-113--renovación-de-membresía-expirada) | API-98, R03F03 y CU-25 | CONFIRMADO |
| API-114 | Caducidad y conservación de derechos | [API-114](#api-114--caducidad-y-conservación-de-derechos) | R02, R03F05 y API-110 | CONFIRMADO |
| API-115 | Integridad de solicitudes, membresías y periodos | [API-115](#api-115--integridad-de-solicitudes-membresías-y-periodos) | D03 y modelo de datos 4.3.1, 5.3.2 y 5.3.3 | CONFIRMADO |
| API-116 | Coordinación transaccional de membresías | [API-116](#api-116--coordinación-transaccional-de-membresías) | AT-21 y modelo de datos 4.3.3, 5.4.1 y 5.4.11 | CONFIRMADO |
| API-117 | Conflictos entre operaciones simultáneas | [API-117](#api-117--conflictos-entre-operaciones-simultáneas) | API-100, API-106 y AT-21 | CONFIRMADO |
| API-118 | Coordinación de créditos por mes natural | [API-118](#api-118--coordinación-de-créditos-por-mes-natural) | R04F02 y modelo de datos 4.3.3/5.4.5 | CONFIRMADO |
| API-119 | Asignaciones durante la confirmación | [API-119](#api-119--asignaciones-durante-la-confirmación) | API-105, API-111–API-113 y R04F02 | CONFIRMADO |
| API-120 | Atomicidad de créditos y auditoría | [API-120](#api-120--atomicidad-de-créditos-y-auditoría) | API-106, R12F04 y AT-20/AT-21 | CONFIRMADO |
| API-121 | Reintentos, duplicados y resultados ambiguos | [API-121](#api-121--reintentos-duplicados-y-resultados-ambiguos) | API-100, API-106 y AT-21 | CONFIRMADO |
| API-122 | Operaciones de consulta | [API-122](#api-122--operaciones-de-consulta) | R04F01; CU-10/CU-22/CU-26 | CONFIRMADO |
| API-123 | Representación del saldo | [API-123](#api-123--representación-del-saldo) | API-27 y modelo de datos 4.1.8/5.4.2 | CONFIRMADO |
| API-124 | Representación de movimientos | [API-124](#api-124--representación-de-movimientos) | API-05/API-11/API-25/API-27; modelo 4.1.9/5.3.7 | CONFIRMADO |
| API-125 | Historial paginado | [API-125](#api-125--historial-paginado) | API-41/API-42 y modelo de datos 5.3.8 | CONFIRMADO |
| API-126 | Autorización y errores | [API-126](#api-126--autorización-y-errores) | R02, R04F01 y actores y permisos | CONFIRMADO |
| API-127 | Operaciones de ajuste administrativo | [API-127](#api-127--operaciones-de-ajuste-administrativo) | R04F03/R04F04 y CU-26 | CONFIRMADO |
| API-128 | Datos de entrada de ajustes | [API-128](#api-128--datos-de-entrada-de-ajustes) | R04F03/R04F04 y modelo de datos 5.3.7 | CONFIRMADO |
| API-129 | Confirmación y respuesta de ajustes | [API-129](#api-129--confirmación-y-respuesta-de-ajustes) | CU-26, IF-29 y modelo 5.3.7; POST definitivo como confirmación | CONFIRMADO |
| API-130 | Validación, permisos e integridad de ajustes | [API-130](#api-130--validación-permisos-e-integridad-de-ajustes) | R02/R04, CU-26 y AT-21 | CONFIRMADO |
| API-131 | Identificación del beneficiario | [API-131](#api-131--identificación-del-beneficiario) | R04F05, CU-22 e IF-25 | CONFIRMADO |
| API-132 | Creación de transferencias | [API-132](#api-132--creación-de-transferencias) | R04F05 y API-135; cuerpo estricto con transferOperationId | CONFIRMADO |
| API-133 | Resultado y privacidad de transferencias | [API-133](#api-133--resultado-y-privacidad-de-transferencias) | CU-22 y modelo de datos 4.3.2; creación 201, repetición 200 y saldo histórico | CONFIRMADO |
| API-134 | Permisos e integridad de transferencias | [API-134](#api-134--permisos-e-integridad-de-transferencias) | R04F05, R12 y modelo de datos 5.4.4 | CONFIRMADO |
| API-135 | Idempotencia mediante UUID v4 reutilizable | [API-135](#api-135--idempotencia-mediante-uuid-v4-reutilizable) | Modelo de datos 5.3.8/5.4.4 y AT-21; UUID reutilizable, reconocimiento y conflicto | CONFIRMADO |
| API-136 | Ejecución automática | [API-136](#api-136--ejecución-automática) | R04F02, Vercel Cron Jobs y AT-11 | CONFIRMADO |
| API-137 | Asignación de créditos | [API-137](#api-137--asignación-de-créditos) | API-118/API-119, R04F02 y modelo 4.3.3 | CONFIRMADO |
| API-138 | Recuperación y concurrencia de asignaciones | [API-138](#api-138--recuperación-y-concurrencia-de-asignaciones) | R04F02/R04F08, modelo 5.4.5 y AT-21 | CONFIRMADO |
| API-139 | Acceso protegido del proceso | [API-139](#api-139--acceso-protegido-del-proceso) | AT-04, AT-11/AT-12, AT-18 y AT-20 | CONFIRMADO |
| API-140 | Consumo de créditos | [API-140](#api-140--consumo-de-créditos) | R04F06, R10 y modelo 5.4.8 | CONFIRMADO |
| API-141 | Devolución de créditos | [API-141](#api-141--devolución-de-créditos) | R04F07, R10 y modelo 5.4.9/5.4.10 | CONFIRMADO |
| API-142 | Integridad y coordinación con reservas | [API-142](#api-142--integridad-y-coordinación-con-reservas) | Modelo 5.3.8/5.4, AT-21 y API-B09 | CONFIRMADO |
| API-143 | Integridad global de créditos | [API-143](#api-143--integridad-global-de-créditos) | R04F08, modelo 5.4.3–5.4.5 y AT-21 | CONFIRMADO |
| API-144 | Auditoría y trazabilidad de créditos | [API-144](#api-144--auditoría-y-trazabilidad-de-créditos) | R12, modelo 5.4.13 y API-B12 | CONFIRMADO |
| API-145 | Listado administrativo | [API-145](#api-145--listado-administrativo) | R05F03, CU-23 e IF-26 | CONFIRMADO |
| API-146 | Detalle administrativo | [API-146](#api-146--detalle-administrativo) | API-10/API-13, modelo 5.3.5 e IF-26 | CONFIRMADO |
| API-147 | Creación de establecimientos | [API-147](#api-147--creación-de-establecimientos) | R05F03, modelo 5.4.2 y AT-21 | CONFIRMADO |
| API-148 | Edición administrativa | [API-148](#api-148--edición-administrativa) | R05F03 y modelo 5.3.5 | CONFIRMADO |
| API-149 | Catálogo común de tipos | [API-149](#api-149--catálogo-común-de-tipos) | service_types; modelo 4.1.6 | CONFIRMADO |
| API-150 | Configuración estructural de servicios | [API-150](#api-150--configuración-estructural-de-servicios) | R05F03, modelo 4.1.7 y API-147 | CONFIRMADO |
| API-151 | Consulta operativa | [API-151](#api-151--consulta-operativa) | R05F04, CU-16 e IF-19 | CONFIRMADO |
| API-152 | Edición operativa | [API-152](#api-152--edición-operativa) | R05F04 y permisos de gestor asignado | CONFIRMADO |
| API-153 | Disponibilidad de servicios | [API-153](#api-153--disponibilidad-de-servicios) | R05F04 y pertenencia del servicio | CONFIRMADO |
| API-154 | Desactivación | [API-154](#api-154--desactivación) | R05F05, CU-23 y AT-21 | CONFIRMADO |
| API-155 | Reactivación | [API-155](#api-155--reactivación) | R05F05 y coordenadas válidas | CONFIRMADO |
| API-156 | Seguridad y concurrencia del estado | [API-156](#api-156--seguridad-y-concurrencia-del-estado) | R02/R12, B02 y AT-21 | CONFIRMADO |
| API-157 | Obtención de ubicación | [API-157](#api-157--obtención-de-ubicación) | R05F06, CU-02, IF-02 y ampliación de API-09 | CONFIRMADO |
| API-158 | Cálculo y presentación | [API-158](#api-158--cálculo-y-presentación) | R05F06, CU-02 e IF-02/IF-03 | CONFIRMADO |
| API-159 | Privacidad y excepciones | [API-159](#api-159--privacidad-y-excepciones) | R05F06 y privacidad de ubicación | CONFIRMADO |
| API-160 | Validación, autorización y errores | [API-160](#api-160--validación-autorización-y-errores) | B01/B02, Zod y permisos efectivos | CONFIRMADO |
| API-161 | Integridad y trazabilidad de establecimientos | [API-161](#api-161--integridad-y-trazabilidad-de-establecimientos) | R05F03–R05F06, R12, modelo y AT-21 | CONFIRMADO |

La selección y el alcance parcial del primer incremento se recogen en el apartado [API-B01.6](#api-b016--contratos-de-establecimientos), con su trazabilidad a R05F02, CU-01 e IF-02/IF-03.

Cada decisión deberá identificar su alcance, justificación y relación con los condicionantes existentes cuando corresponda.

Las propuestas pendientes no se presentarán como acuerdos confirmados.

Los cambios posteriores deberán conservar la coherencia con los documentos de requisitos, permisos, modelo de datos, arquitectura y navegación.

**Pendientes posteriores delimitados:** los recogidos en la [revisión integral de cierre de API-B01](#revisión-integral-y-cierre-documental-de-api-b01), en API-86, en los seguimientos de [API-B03](#45-seguimiento-interno-de-api-b03), [API-B04](#46-seguimiento-interno-de-api-b04) y [API-B05](#47-seguimiento-interno-de-api-b05) y en API-B06–API-B13, además de implementación y ejecución de pruebas. API-B03 y sus siete apartados quedan definidos documentalmente; las representaciones y el protocolo administrativo están concretados, mientras la coordinación transaccional requiere implementación y validación del protocolo global de bloqueos y de los reintentos. La protección de administradores está confirmada en API-87; su mecanismo concurrente y la preparación inicial segura siguen pendientes de concreción y verificación. La recuperación de contraseñas olvidadas continúa pendiente de decisión funcional. No se declaran completos todos los contratos del proyecto ni evidencias de implementación o pruebas.

---

## 7. Seguimiento y evolución

El documento evolucionará junto con la implementación incremental.

Al cerrar cada conjunto de contratos se comprobará su coherencia con las decisiones anteriores y se identificarán las pruebas y tareas relacionadas.

Las modificaciones derivadas de incidencias, verificaciones o cambios expresamente aprobados se incorporarán sin alterar silenciosamente el alcance original.

La planificación y las desviaciones temporales se mantendrán en [08 · Planificación y seguimiento](08_planificacion_y_seguimiento.md), evitando duplicar su contenido.

La documentación de contratos servirá como referencia para la implementación y como fuente para sintetizar y justificar el diseño de la API en la memoria académica.

**Siguiente trabajo documental:** continuar con API-B06, manteniendo API-B06–API-B13 PENDIENTES y los cierres documentales de API-B01–API-B05. La ampliación de API-09 por API-157 está documentada con fecha posterior a la revisión original de B01. La ejecución efectiva de cron, las garantías transaccionales y las verificaciones de implementación permanecen pendientes. Las garantías de coordinación de membresías se recogen en API-115–API-121; el protocolo global de bloqueos y los límites de reintentos requieren validación posterior. El dominio concreto de API-37, la preparación inicial segura del primer administrador, las concreciones de configuración e implementación, las dependencias con créditos, reservas y trazabilidad y la preparación y ejecución de pruebas permanecen pendientes y diferenciados de los acuerdos documentados.
