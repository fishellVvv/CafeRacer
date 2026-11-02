# 09 · Contratos de API

## Estado del documento

**Estado:** API-01–API-23 CONFIRMADAS — CONTRATOS DE CONSULTA PÚBLICA DE ESTABLECIMIENTOS DOCUMENTADOS CON PENDIENTES — IMPLEMENTACIÓN Y PRUEBAS PENDIENTES.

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

**Estado:** API-01–API-05, API-07, API-11, API-14 Y API-19–API-23 CONFIRMADAS — RESTO DE CONVENCIONES Y DETALLES DE CONTRATO PENDIENTES.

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

**Ejemplo ilustrativo:** `/api/v1/establishments` muestra la aplicación conjunta de API-01–API-03. Las operaciones de consulta confirmadas se desarrollan en [6.1](#61-api-06--operaciones-de-consulta-pública-de-establecimientos).

**PENDIENTE:** completar el inventario de rutas y métodos de los incrementos posteriores y la validación de parámetros no cubierta por los acuerdos de 4.4. Las dos operaciones del primer incremento quedan confirmadas mediante API-06.

### 4.2. Identificadores y tipos de datos intercambiados

#### 4.2.1. API-05 · Representación de identificadores BIGINT

Los identificadores PostgreSQL `BIGINT` se intercambiarán en JSON como cadenas de texto decimales. Esta convención se aplica también a los identificadores de entidades relacionadas o anidadas.

Se conservará su precisión en el backend y el frontend, evitando conversiones a `Number` que puedan perder información. No se modifica el tipo `BIGINT` del modelo de datos.

**Ejemplo ilustrativo:** `{"id": "12"}`.

El formato y rango de los identificadores aceptados se concretan en [API-19](#441-api-19--formato-y-rango-de-identificadores).

**PENDIENTE:** convenciones de intercambio para fechas, importes, créditos y demás tipos no concretados todavía.

#### 4.2.2. API-14 · Representación de coordenadas geográficas

`latitude` y `longitude` se representarán como números JSON. El backend realizará la conversión necesaria.

PostgreSQL conservará `NUMERIC(9,6)` y sus restricciones. Los establecimientos activos deberán conservar ambas coordenadas válidas, conforme a [5.3.5 del modelo de datos](05_modelo_de_datos.md#535-establecimientos-y-servicios).

### 4.3. Solicitudes y respuestas JSON

#### 4.3.1. API-04 · Nomenclatura de propiedades JSON

Las propiedades de los objetos JSON intercambiados mediante la API utilizarán `camelCase` y nombres en inglés.

El modelo de datos PostgreSQL conservará los nombres `snake_case` y los prefijos de columnas ya definidos. La transformación entre nombres de base de datos y propiedades del contrato se resolverá en el backend.

El código JavaScript/JSX seguirá las convenciones habituales de `camelCase` para variables y propiedades.

**Ejemplo ilustrativo:** la columna `est_trade_name` podrá exponerse como `tradeName`; este ejemplo no fija un esquema JSON ni los campos definitivos de una respuesta.

#### 4.3.2. API-07 · Estructura de respuestas JSON

Las respuestas correctas de colecciones utilizarán un objeto contenedor con la propiedad `items`, cuyo valor será un array. Una colección vacía se representará mediante `{"items": []}`.

Las consultas individuales devolverán directamente el objeto del recurso, sin contenedor adicional.

Los errores conservarán el formato RFC 9457 establecido en AT-08, independiente de estas estructuras. No se incorporan todavía propiedades de paginación, recuentos ni metadatos adicionales.

#### 4.3.3. API-11 · Datos opcionales ausentes

Las propiedades opcionales definidas en un contrato JSON deberán estar presentes. Cuando no exista un valor, se representará mediante `null`.

Esta regla no implica añadir propiedades ajenas al contrato público. Las colecciones vacías utilizan arrays vacíos, no `null`.

**Ejemplo ilustrativo:** `"contactPhone": null`.

Las representaciones acordadas para el primer incremento se desarrollan en el apartado 6. Sus detalles todavía abiertos y los esquemas de operaciones posteriores permanecen pendientes.

### 4.4. Validación de entradas

#### 4.4.1. API-19 · Formato y rango de identificadores

Se aceptarán enteros decimales positivos entre `1` y `9223372036854775807`, ambos incluidos. No se admitirán signos, ceros iniciales, decimales ni caracteres no numéricos.

La validación utilizará Zod sin conversiones inseguras a `Number`. La representación conservará los acuerdos de API-05. Su aplicación a la consulta individual y la distinción entre identificadores inválidos y recursos no disponibles se recogen en [API-17](#612-api-17--identificadores-inválidos).

#### 4.4.2. API-21 · Errores de validación estructurados

Los errores de validación podrán incluir la extensión `errors`, como array de incidencias. Cada incidencia tendrá las siguientes propiedades:

| Propiedad | Finalidad |
| --- | --- |
| `source` | Origen de la incidencia: `body`, `path` o `query` |
| `field` | Campo afectado |
| `code` | Identificador técnico de la incidencia |
| `detail` | Explicación legible de la incidencia |

El backend transformará los errores de Zod a esta representación común, dentro del formato de [API-20](#451-api-20--estructura-común-de-errores-http).

**PENDIENTE:** catálogo definitivo de códigos de validación y representación detallada de campos anidados. También permanecen pendientes los esquemas concretos de entradas todavía no documentadas, la política de campos desconocidos y las conversiones de tipos no resueltas por los acuerdos existentes.

### 4.5. Errores y códigos HTTP

#### 4.5.1. API-20 · Estructura común de errores HTTP

Las respuestas de error utilizarán `Content-Type: application/problem+json`, conforme a RFC 9457 y AT-08. Incluirán `type`, `title`, `status` y `detail`; `status` será coherente con el código HTTP real.

La identificación de `type`, incluido `about:blank` para errores HTTP genéricos, se desarrolla en [API-23](#453-api-23--identificación-de-tipos-de-problema). `instance`, extensiones y tipos específicos se utilizarán cuando aporten valor.

Los mensajes legibles estarán inicialmente en español; los identificadores técnicos serán estables e independientes del idioma. No se expondrán consultas SQL, trazas, secretos ni información interna sensible.

#### 4.5.2. API-22 · Diferenciación entre 400, 422 y 409

| Código HTTP | Situación |
| --- | --- |
| `400 Bad Request` | Peticiones mal formadas, identificadores de URL inválidos y parámetros de consulta incorrectos |
| `422 Unprocessable Content` | Cuerpos JSON sintácticamente correctos cuyos datos incumplan reglas de validación |
| `409 Conflict` | Conflictos con el estado actual de los recursos, cuando corresponda |

La asignación específica de conflictos de negocio se definirá por operación. Se mantiene el formato de error de API-20 y API-21 cuando corresponda.

#### 4.5.3. API-23 · Identificación de tipos de problema

Se utilizará `about:blank` para errores HTTP genéricos. Los errores específicos de negocio que requieran tratamiento diferenciado podrán tener URI de tipo propias y estables.

Sus identificadores técnicos estarán en inglés y no dependerán del idioma de los mensajes.

**PENDIENTE:** dominio y estructura definitiva de esas URI, sin fijar URI concretas ni elaborar un catálogo exhaustivo de errores de negocio o contratos de módulos posteriores. La política completa de errores técnicos inesperados también permanece pendiente.

### 4.6. Autenticación, autorización y CSRF

**PENDIENTE:** contratos HTTP de sesión, entrega y envío del token CSRF, respuestas de acceso restringido y recuperación ante expiración o cambio de sesión, conforme a AT-09 y AT-19.

### 4.7. Consultas de colecciones

**PENDIENTE:** convenciones de paginación, ordenación y filtrado, que se aplicarán cuando correspondan a las consultas funcionales previstas.

### 4.8. Conflictos, concurrencia y operaciones repetidas

**PENDIENTE:** tratamiento HTTP específico por operación de conflictos de negocio, peticiones duplicadas, reintentos y respuestas inciertas, respetando API-22, AT-21 y las reglas transaccionales del modelo de datos.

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
- Consulta de la ficha individual de un establecimiento activo, con sus servicios integrados en la misma respuesta.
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

Las operaciones y representaciones acordadas se desarrollan en el apartado 6, aplicando API-05 y API-14–API-23 para identificadores, coordenadas, disponibilidad de servicios, respuestas HTTP, validación y errores. Los contratos conservan las cuestiones pendientes de [6.7](#67-aspectos-pendientes-de-los-contratos-del-primer-incremento); no se han definido ordenación, filtros ni paginación de establecimientos.

La selección y el diseño a nivel de alcance no acreditan código implementado ni pruebas ejecutadas. La finalización posterior de este incremento parcial tampoco implicará que todos los requisitos e interfaces relacionados estén completamente implementados o probados.

---

## 6. Contratos de operaciones por incremento funcional

**Estado:** API-06, API-08–API-10, API-12, API-13 Y API-15–API-18 CONFIRMADAS — CONTRATOS DEL PRIMER INCREMENTO DOCUMENTADOS CON PENDIENTES — NO IMPLEMENTADOS NI PROBADOS.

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

### 6.1. API-06 · Operaciones de consulta pública de establecimientos

Se confirman las siguientes operaciones del primer incremento:

| Operación | Finalidad | Representación de respuesta correcta | Interfaz |
| --- | --- | --- | --- |
| `GET /api/v1/establishments` | Listado público de establecimientos activos | Colección de `EstablishmentSummary` bajo `items`, conforme a API-07 | IF-02 |
| `GET /api/v1/establishments/{id}` | Información pública de un establecimiento activo | Objeto `EstablishmentDetail` directo, conforme a API-07 | IF-03 |

Ambas operaciones son accesibles sin autenticación, no modifican datos y excluyen los establecimientos inactivos.

Su trazabilidad principal corresponde a R05F02, CU-01 e IF-02/IF-03, con las referencias y el alcance parcial del [apartado 5](#5-primer-incremento-funcional-vertical). Se aplican las convenciones generales de API-01–API-05, API-07 y API-11.

La notación `{id}` identifica el recurso seleccionado. Su formato y rango se validarán conforme a [API-19](#441-api-19--formato-y-rango-de-identificadores). Las respuestas de error aplicarán API-20 y API-21 cuando corresponda.

#### 6.1.1. API-16 · Establecimientos inexistentes o inactivos

`GET /api/v1/establishments/{id}` devolverá `404 Not Found` cuando el establecimiento no exista o esté inactivo. La respuesta pública no permitirá distinguir ambos supuestos y el error respetará RFC 9457, conforme a API-20.

#### 6.1.2. API-17 · Identificadores inválidos

Los identificadores inválidos según API-19 producirán `400 Bad Request`. Los identificadores válidos que no correspondan a un establecimiento público disponible producirán `404 Not Found`, conforme a API-16.

La validación se realizará con Zod antes de consultar PostgreSQL.

#### 6.1.3. API-18 · Respuestas correctas de consultas públicas

- `GET /api/v1/establishments` devolverá `200 OK`, tanto con resultados como sin ellos. Las colecciones vacías conservarán `{"items": []}`, conforme a API-07.
- `GET /api/v1/establishments/{id}` devolverá `200 OK` y `EstablishmentDetail` cuando encuentre un establecimiento activo.

No se utilizará `204 No Content` para estas consultas.

### 6.2. API-08 · Representaciones de establecimientos

Se establecen dos representaciones públicas:

- `EstablishmentSummary`: información común necesaria para tarjetas y listados.
- `EstablishmentDetail`: reutiliza conceptualmente los campos de `EstablishmentSummary` y añade información pública para la ficha individual.

La representación pública no equivale a exponer todas las columnas de PostgreSQL. La reutilización es conceptual: no es necesario introducir una infraestructura compleja de serialización ni se decide todavía la organización concreta de módulos o archivos de código, conforme a AT-06.

### 6.3. API-09 · Campos de EstablishmentSummary

Las tres propiedades siguientes son obligatorias:

| Propiedad | Tipo JSON | Origen |
| --- | --- | --- |
| `id` | string decimal, conforme a API-05 | `establishments.est_id` |
| `tradeName` | string | `establishments.est_trade_name` |
| `address` | string | `establishments.est_address` |

No se incorporarán otros campos al resumen sin una decisión posterior.

### 6.4. API-10 · Campos de EstablishmentDetail

Además de los tres campos de `EstablishmentSummary`, incluirá los siguientes datos de `establishments`:

| Propiedad | Origen | Condición |
| --- | --- | --- |
| `description` | `est_description` | Opcional |
| `latitude` | `est_latitude` | Obligatoria en establecimientos activos |
| `longitude` | `est_longitude` | Obligatoria en establecimientos activos |
| `openingHours` | `est_opening_hours` | Opcional |
| `contactPhone` | `est_contact_phone` | Opcional |
| `contactEmail` | `est_contact_email` | Opcional |
| `operationalNotices` | `est_operational_notices` | Opcional |

Las propiedades opcionales estarán presentes y utilizarán `null` cuando no exista un valor, conforme a API-11. La obligación de ambas coordenadas en establecimientos activos conserva la regla de [5.3.5 del modelo de datos](05_modelo_de_datos.md#535-establecimientos-y-servicios); su representación como números JSON se concreta en [API-14](#422-api-14--representación-de-coordenadas-geográficas).

La propiedad `services` se incorpora mediante API-12 y API-13. No se incluirán automáticamente `active` ni campos administrativos en este contrato público.

### 6.5. API-12 · Servicios integrados en EstablishmentDetail

`EstablishmentDetail` incluirá la propiedad `services`, cuyo valor será un array de servicios concretos asociados al establecimiento. Si no existen servicios, se devolverá `"services": []`.

La ficha obtendrá los servicios en la misma respuesta, sin requerir una segunda petición. No se crearán endpoints independientes de servicios para este primer incremento.

#### 6.5.1. API-15 · Inclusión de servicios según disponibilidad

`EstablishmentDetail.services` incluirá todos los servicios asociados, disponibles o no. `available: true` significa disponible y `available: false`, no disponible.

La interfaz mostrará su estado. No se filtrarán los servicios por disponibilidad en la consulta pública de la ficha.

### 6.6. API-13 · Representación de servicios y tipos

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

No se introducen restricciones de unicidad adicionales: el modelo no exige un único servicio por tipo ni por nombre dentro de un establecimiento. El significado de `available` y la inclusión de servicios disponibles o no se concretan en [API-15](#651-api-15--inclusión-de-servicios-según-disponibilidad).

### 6.7. Aspectos pendientes de los contratos del primer incremento

- Ordenación, filtros y paginación de establecimientos, todavía no definidos.
- Catálogo definitivo de códigos de validación y representación detallada de campos anidados, según API-21.
- URI concretas para tipos de problema específicos, con dominio y estructura pendientes según API-23.
- Política completa de errores técnicos inesperados, pendiente en 4.5.

Los acuerdos API-14–API-23 resuelven la representación de coordenadas, la inclusión de servicios, las respuestas correctas y los errores de identificador o recurso no disponible de estas consultas. Las concreciones pendientes de validación y errores no se sustituyen por catálogos o contratos de otros módulos.

La integración de imágenes con Vercel Blob conserva la exclusión del primer incremento indicada en 5.2. Los acuerdos anteriores no acreditan endpoints, persistencia ni interfaces implementados, ni pruebas ejecutadas.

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

**Estado:** API-01–API-23 CONFIRMADAS — CONTRATOS DEL PRIMER INCREMENTO DOCUMENTADOS CON PENDIENTES — IMPLEMENTACIÓN Y PRUEBAS PENDIENTES.

Este apartado registra las decisiones aprobadas durante el diseño de contratos y los aspectos cuya resolución se haya pospuesto. El contenido de cada acuerdo se desarrolla en los apartados 4 y 6.

| Identificador | Decisión | Desarrollo | Condicionantes relacionados | Estado |
| --- | --- | --- | --- | --- |
| API-01 | Versionado de rutas | [4.1.1](#411-api-01--versionado-de-rutas) | AT-07 y AT-13 | CONFIRMADO |
| API-02 | Idioma de los recursos | [4.1.2](#412-api-02--idioma-de-los-recursos) | AT-07 y N-01 | CONFIRMADO |
| API-03 | Recursos en plural | [4.1.3](#413-api-03--recursos-en-plural) | AT-07 y convenciones del modelo de datos | CONFIRMADO |
| API-04 | Nomenclatura de propiedades JSON | [4.3.1](#431-api-04--nomenclatura-de-propiedades-json) | AT-06, AT-07 y convenciones del modelo de datos | CONFIRMADO |
| API-05 | Representación de identificadores BIGINT | [4.2.1](#421-api-05--representación-de-identificadores-bigint) | PK y FK del modelo de datos; N-01 | CONFIRMADO |
| API-06 | Operaciones de consulta pública de establecimientos | [6.1](#61-api-06--operaciones-de-consulta-pública-de-establecimientos) | R05F02, CU-01, IF-02/IF-03 y AT-07 | CONFIRMADO |
| API-07 | Estructura de respuestas JSON | [4.3.2](#432-api-07--estructura-de-respuestas-json) | AT-07 y AT-08 | CONFIRMADO |
| API-08 | Representaciones de establecimientos | [6.2](#62-api-08--representaciones-de-establecimientos) | AT-06, R05F02 e IF-02/IF-03 | CONFIRMADO |
| API-09 | Campos de EstablishmentSummary | [6.3](#63-api-09--campos-de-establishmentsummary) | `establishments`, API-04, API-05 e IF-02 | CONFIRMADO |
| API-10 | Campos de EstablishmentDetail | [6.4](#64-api-10--campos-de-establishmentdetail) | `establishments`, API-08, API-09 e IF-03 | CONFIRMADO |
| API-11 | Datos opcionales ausentes | [4.3.3](#433-api-11--datos-opcionales-ausentes) | AT-07 y datos opcionales del modelo | CONFIRMADO |
| API-12 | Servicios integrados en EstablishmentDetail | [6.5](#65-api-12--servicios-integrados-en-establishmentdetail) | R05F02, CU-01 e IF-03 | CONFIRMADO |
| API-13 | Representación de servicios y tipos | [6.6](#66-api-13--representación-de-servicios-y-tipos) | `establishment_services`, `service_types`, API-05 y API-11 | CONFIRMADO |
| API-14 | Representación de coordenadas geográficas | [4.2.2](#422-api-14--representación-de-coordenadas-geográficas) | `establishments` y restricciones de 5.3.5 del modelo | CONFIRMADO |
| API-15 | Inclusión de servicios según disponibilidad | [6.5.1](#651-api-15--inclusión-de-servicios-según-disponibilidad) | API-12, API-13, R05F02 e IF-03 | CONFIRMADO |
| API-16 | Establecimientos inexistentes o inactivos | [6.1.1](#611-api-16--establecimientos-inexistentes-o-inactivos) | API-06, CU-01 y AT-08 | CONFIRMADO |
| API-17 | Identificadores inválidos | [6.1.2](#612-api-17--identificadores-inválidos) | API-16, API-19 y AT-08 | CONFIRMADO |
| API-18 | Respuestas correctas de consultas públicas | [6.1.3](#613-api-18--respuestas-correctas-de-consultas-públicas) | API-06, API-07, R05F02 e IF-02/IF-03 | CONFIRMADO |
| API-19 | Formato y rango de identificadores | [4.4.1](#441-api-19--formato-y-rango-de-identificadores) | API-05, AT-08 y PK `BIGINT` del modelo | CONFIRMADO |
| API-20 | Estructura común de errores HTTP | [4.5.1](#451-api-20--estructura-común-de-errores-http) | AT-08 y RFC 9457 | CONFIRMADO |
| API-21 | Errores de validación estructurados | [4.4.2](#442-api-21--errores-de-validación-estructurados) | API-20 y AT-08 | CONFIRMADO |
| API-22 | Diferenciación entre 400, 422 y 409 | [4.5.2](#452-api-22--diferenciación-entre-400-422-y-409) | API-20, API-21, AT-07 y AT-08 | CONFIRMADO |
| API-23 | Identificación de tipos de problema | [4.5.3](#453-api-23--identificación-de-tipos-de-problema) | API-20, AT-08 y RFC 9457 | CONFIRMADO |

La selección y el alcance parcial del primer incremento se recogen en el [apartado 5](#5-primer-incremento-funcional-vertical), con su trazabilidad a R05F02, CU-01 e IF-02/IF-03.

Cada decisión deberá identificar su alcance, justificación y relación con los condicionantes existentes cuando corresponda.

Las propuestas pendientes no se presentarán como acuerdos confirmados.

Los cambios posteriores deberán conservar la coherencia con los documentos de requisitos, permisos, modelo de datos, arquitectura y navegación.

**PENDIENTE:** completar las convenciones todavía abiertas del apartado 4 y las concreciones de [6.7](#67-aspectos-pendientes-de-los-contratos-del-primer-incremento) que afecten al recorrido antes de implementarlo. API-01–API-23 no cierran el diseño completo de contratos ni acreditan implementación o pruebas.

---

## 9. Seguimiento y evolución

El documento evolucionará junto con la implementación incremental.

Al cerrar cada conjunto de contratos se comprobará su coherencia con las decisiones anteriores y se identificarán las pruebas y tareas relacionadas.

Las modificaciones derivadas de incidencias, verificaciones o cambios expresamente aprobados se incorporarán sin alterar silenciosamente el alcance original.

La planificación y las desviaciones temporales se mantendrán en [08 · Planificación y seguimiento](08_planificacion_y_seguimiento.md), evitando duplicar su contenido.

La documentación de contratos servirá como referencia para la implementación y como fuente para sintetizar y justificar el diseño de la API en la memoria académica.

**Siguiente trabajo:** concretar las cuestiones pendientes aplicables al primer incremento, especialmente ordenación, filtros o paginación y los detalles de validación y errores de 6.7, conservando los acuerdos API-01–API-23 antes de implementar el recorrido.
