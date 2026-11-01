# 09 · Contratos de API

## Estado del documento

**Estado:** API-01–API-04 CONFIRMADAS — PRIMER INCREMENTO SELECCIONADO Y DISEÑADO A NIVEL DE ALCANCE — CONTRATOS DETALLADOS, IMPLEMENTACIÓN Y PRUEBAS PENDIENTES.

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

---

## 4. Convenciones generales de la API

**Estado:** API-01–API-04 CONFIRMADAS — RESTO DE CONVENCIONES Y CONTRATOS PENDIENTES.

Este apartado recoge las convenciones transversales confirmadas y los aspectos pendientes de definición para las operaciones de CafeRacer.

### 4.1. Organización de rutas y métodos HTTP

#### 4.1.1. API-01 · Versionado de rutas

Las rutas de la API utilizarán el prefijo `/api/v1`. Este versionado es independiente de la versión de la aplicación y de sus rutas de navegación.

Una nueva versión solo se planteará cuando existan cambios incompatibles que justifiquen mantener contratos diferentes.

#### 4.1.2. API-02 · Idioma de los recursos

Los nombres técnicos de los recursos de la API estarán en inglés. Las rutas de navegación para el usuario y la documentación explicativa se mantendrán en español.

El idioma de la API será independiente de una eventual internacionalización de la aplicación.

#### 4.1.3. API-03 · Recursos en plural

Los nombres de las colecciones de recursos utilizarán sustantivos en plural. Se mantendrá la coherencia semántica con el modelo de datos existente cuando corresponda.

**Ejemplo ilustrativo:** `/api/v1/establishments` muestra la aplicación conjunta de API-01–API-03; no constituye todavía un contrato formal de consulta.

**PENDIENTE:** inventario de rutas concretas, nombres definitivos de parámetros y correspondencia entre operaciones y métodos HTTP.

### 4.2. Identificadores y tipos de datos intercambiados

**PENDIENTE:** representación segura de identificadores PostgreSQL `BIGINT` en JavaScript y JSON, y convenciones de intercambio para fechas, importes, créditos y demás tipos pertinentes.

### 4.3. Solicitudes y respuestas JSON

#### 4.3.1. API-04 · Nomenclatura de propiedades JSON

Las propiedades de los objetos JSON intercambiados mediante la API utilizarán `camelCase` y nombres en inglés.

El modelo de datos PostgreSQL conservará los nombres `snake_case` y los prefijos de columnas ya definidos. La transformación entre nombres de base de datos y propiedades del contrato se resolverá en el backend.

El código JavaScript/JSX seguirá las convenciones habituales de `camelCase` para variables y propiedades.

**Ejemplo ilustrativo:** la columna `est_trade_name` podrá exponerse como `tradeName`; este ejemplo no fija un esquema JSON ni los campos definitivos de una respuesta.

**PENDIENTE:** esquemas JSON, estructuras de recursos y colecciones, campos opcionales y tratamiento de valores ausentes.

### 4.4. Validación de entradas

**PENDIENTE:** criterios comunes para los esquemas Zod, parámetros, cuerpos de solicitud, conversiones de tipos, campos desconocidos y presentación de errores de validación.

### 4.5. Errores y códigos HTTP

**PENDIENTE:** catálogo de errores, tipos de problema, extensiones y correspondencia entre situaciones funcionales y códigos HTTP, respetando RFC 9457 y AT-08.

### 4.6. Autenticación, autorización y CSRF

**PENDIENTE:** contratos HTTP de sesión, entrega y envío del token CSRF, respuestas de acceso restringido y recuperación ante expiración o cambio de sesión, conforme a AT-09 y AT-19.

### 4.7. Consultas de colecciones

**PENDIENTE:** convenciones de paginación, ordenación y filtrado, que se aplicarán cuando correspondan a las consultas funcionales previstas.

### 4.8. Conflictos, concurrencia y operaciones repetidas

**PENDIENTE:** tratamiento HTTP de conflictos de negocio, peticiones duplicadas, reintentos y respuestas inciertas, respetando AT-21 y las reglas transaccionales del modelo de datos.

---

## 5. Primer incremento funcional vertical

**Estado:** SELECCIONADO Y DISEÑADO A NIVEL DE ALCANCE — NO IMPLEMENTADO NI PROBADO.

El primer incremento funcional vertical será la **consulta pública de establecimientos**.

Referencias principales:

- Requisito: [R05F02 · Consulta pública de establecimientos](03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos).
- Caso de uso: [CU-01 · Consultar información de la franquicia y establecimientos](04_casos_de_uso.md#cu-01--consultar-información-de-la-franquicia-y-establecimientos).
- Interfaces: IF-02 e IF-03 del [inventario del área pública](07_navegacion_e_interfaces.md#32-inventario-del-área-pública--cu-01cu-06).

### 5.1. Alcance inicial confirmado

- Consulta del listado de establecimientos activos.
- Consulta de la ficha individual de un establecimiento activo.
- Integración real entre React, Express y PostgreSQL.
- Uso de datos persistidos, con preparación reproducible de los datos de prueba.
- Pruebas correspondientes al recorrido implementado.

La consulta será pública, sin requerir autenticación ni membresía, y respetará la exclusión de establecimientos inactivos del listado y de las fichas disponibles, conforme a R05F02 y CU-01.

### 5.2. Exclusiones del primer incremento

- Geolocalización y búsqueda del establecimiento más cercano.
- Gestión administrativa de establecimientos.
- Integración de imágenes con Vercel Blob.
- Registro, autenticación y funcionalidades privadas.

### 5.3. Cobertura parcial y aspectos pendientes

Este alcance no equivale a la cobertura completa de R05F02, CU-01 ni de IF-02 e IF-03. R05F02 incluye información y recursos cuya implementación completa no queda acreditada por este incremento; IF-02 e IF-03 también relacionan geolocalización y accesos privados que permanecen fuera de su alcance inicial. Las exclusiones no eliminan esos contenidos ni funcionalidades del proyecto.

Los contratos completos, esquemas JSON, nombres definitivos de parámetros, códigos de respuesta, estructuras de errores y convenciones de paginación siguen pendientes. También permanece pendiente la representación de identificadores PostgreSQL `BIGINT` en JavaScript y JSON, según 4.2.

La selección y el diseño a nivel de alcance no acreditan código implementado ni pruebas ejecutadas. La finalización posterior de este incremento parcial tampoco implicará que todos los requisitos e interfaces relacionados estén completamente implementados o probados.

---

## 6. Contratos de operaciones por incremento funcional

**Estado:** PENDIENTE DE DESARROLLO PROGRESIVO.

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

## 7. Pruebas y trazabilidad de contratos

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

---

## 8. Registro de decisiones y aspectos pendientes

**Estado:** API-01–API-04 CONFIRMADAS — PRIMER INCREMENTO SELECCIONADO A NIVEL DE ALCANCE — CONTRATOS DE OPERACIONES PENDIENTES.

Este apartado registra las decisiones aprobadas durante el diseño de contratos y los aspectos cuya resolución se haya pospuesto. El contenido de cada acuerdo se desarrolla en el apartado 4.

| Identificador | Decisión | Desarrollo | Condicionantes relacionados | Estado |
| --- | --- | --- | --- | --- |
| API-01 | Versionado de rutas | [4.1.1](#411-api-01--versionado-de-rutas) | AT-07 y AT-13 | CONFIRMADO |
| API-02 | Idioma de los recursos | [4.1.2](#412-api-02--idioma-de-los-recursos) | AT-07 y N-01 | CONFIRMADO |
| API-03 | Recursos en plural | [4.1.3](#413-api-03--recursos-en-plural) | AT-07 y convenciones del modelo de datos | CONFIRMADO |
| API-04 | Nomenclatura de propiedades JSON | [4.3.1](#431-api-04--nomenclatura-de-propiedades-json) | AT-06, AT-07 y convenciones del modelo de datos | CONFIRMADO |

La selección y el alcance parcial del primer incremento se recogen en el [apartado 5](#5-primer-incremento-funcional-vertical), con su trazabilidad a R05F02, CU-01 e IF-02/IF-03.

Cada decisión deberá identificar su alcance, justificación y relación con los condicionantes existentes cuando corresponda.

Las propuestas pendientes no se presentarán como acuerdos confirmados.

Los cambios posteriores deberán conservar la coherencia con los documentos de requisitos, permisos, modelo de datos, arquitectura y navegación.

**PENDIENTE:** completar las convenciones todavía abiertas del apartado 4 y definir progresivamente los contratos del apartado 6. API-01–API-04 no cierran el diseño de contratos ni resuelven el tratamiento de `BIGINT` en JSON.

---

## 9. Seguimiento y evolución

El documento evolucionará junto con la implementación incremental.

Al cerrar cada conjunto de contratos se comprobará su coherencia con las decisiones anteriores y se identificarán las pruebas y tareas relacionadas.

Las modificaciones derivadas de incidencias, verificaciones o cambios expresamente aprobados se incorporarán sin alterar silenciosamente el alcance original.

La planificación y las desviaciones temporales se mantendrán en [08 · Planificación y seguimiento](08_planificacion_y_seguimiento.md), evitando duplicar su contenido.

La documentación de contratos servirá como referencia para la implementación y como fuente para sintetizar y justificar el diseño de la API en la memoria académica.

**Siguiente trabajo:** resolver, una a una, las convenciones transversales pendientes y definir los contratos necesarios para el incremento de consulta pública de establecimientos antes de implementar sus operaciones.
