# 09 · Contratos de API

## Estado del documento

**Estado:** PLAN DOCUMENTAL DE 13 BLOQUES — API-B01 EN DEFINICIÓN — API-B02–API-B13 PENDIENTES — API-01–API-43 CONFIRMADAS — IMPLEMENTACIÓN Y PRUEBAS PENDIENTES.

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

La organización confirmada distribuye los contratos en 13 bloques temáticos. El mapa permite consultar el progreso general; el seguimiento de API-B01 muestra el avance interno del bloque en curso.

### 4.1. Identificadores y estados documentales

`API-B01`–`API-B13` identifican bloques de contratos; `API-B01.1`–`API-B01.7` identifican los apartados del primero. Son independientes de las decisiones `API-01`–`API-43` y de los bloques de dedicación temporal `B01`–`B08` de [planificación y seguimiento](08_planificacion_y_seguimiento.md#5-estimación-de-dedicación-por-bloques-de-trabajo).

Este mapa es planificación documental de contratos: no añade estimaciones temporales ni modifica los bloques históricos o las horas de `08`.

Los estados de bloques y apartados son:

- **PENDIENTE:** no se ha iniciado su definición.
- **EN DEFINICIÓN:** existen acuerdos, pero quedan decisiones o elementos necesarios por concretar.
- **DEFINIDO DOCUMENTALMENTE:** se han cerrado los acuerdos que corresponden al alcance de ese bloque o apartado.

Estos estados son distintos del estado CONFIRMADO de una decisión y del estado de implementación o de pruebas. Definir documentalmente un apartado no acredita código implementado ni pruebas ejecutadas.

### 4.2. Mapa general de bloques

Las referencias principales remiten al [resumen de requisitos del RFTP](03_requisitos_rftp.md#2-resumen-de-requisitos), al [inventario de casos de uso](04_casos_de_uso.md#4-inventario-general-de-casos-de-uso), al [registro de arquitectura](06_arquitectura.md#11-registro-de-decisiones-técnicas) y, cuando corresponda, al [inventario de interfaces](07_navegacion_e_interfaces.md#3-inventario-de-interfaces-y-trazabilidad). Los bloques comparten referencias transversales sin crear nuevos requisitos, permisos o funcionalidades.

| ID | Bloque | Alcance resumido | Referencias principales | Estado documental | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B01 | Convenciones generales y consulta pública de establecimientos | Convenciones transversales y primer incremento de listado y ficha pública | R05F02; CU-01; IF-02/IF-03; AT-06–AT-08 y AT-17 | EN DEFINICIÓN | [API-B01](#5-api-b01--convenciones-generales-y-consulta-pública-de-establecimientos) |
| API-B02 | Usuarios, autenticación y seguridad | Cuentas, perfiles, sesiones, permisos y protección CSRF | R01 y R02; CU-06–CU-08 y CU-24; AT-08, AT-09 y AT-19 | PENDIENTE | Sin sección de desarrollo |
| API-B03 | Membresías | Solicitudes, confirmación y vigencia de membresías | R03; CU-09 y CU-25; AT-09 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B04 | Créditos | Saldos, movimientos, transferencias y ajustes previstos | R04; CU-10, CU-22 y CU-26; AT-04 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B05 | Gestión y localización de establecimientos | Información operativa, administración de locales y proximidad | R05F03–R05F06; CU-02, CU-16 y CU-23; AT-07 y AT-08 | PENDIENTE | Sin sección de desarrollo |
| API-B06 | Rutas y archivos GPX | Consulta, gestión, publicación y descarga protegida de rutas | R06; CU-03, CU-15, CU-19 y CU-27; AT-10 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B07 | Eventos y salidas organizadas | Consulta y gestión de actividades, publicación y cancelación | R07 y R08; CU-04, CU-17 y CU-18; AT-07 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B08 | Aparcamiento | Consulta de disponibilidad y gestión de bloques | R09; CU-13 y CU-20; AT-09 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B09 | Reservas | Creación, consulta y cancelación de reservas y gestión de participantes | R10; CU-11–CU-14 y CU-21; AT-09 y AT-21 | PENDIENTE | Sin sección de desarrollo |
| API-B10 | Merchandising | Catálogo informativo y gestión centralizada | R11; CU-05 y CU-28; AT-07 y AT-10 | PENDIENTE | Sin sección de desarrollo |
| API-B11 | Archivos e imágenes | Contratos transversales de archivos y recursos gráficos existentes | R05–R08 y R11; CU-15, CU-19 y CU-28; AT-10 | PENDIENTE | Sin sección de desarrollo |
| API-B12 | Trazabilidad y consultas de resumen | Registro común y resúmenes existentes de IF-33/IF-34 con sus permisos | R12 y funciones de IF-33/IF-34; CU-29; AT-06 y AT-20 | PENDIENTE | Sin sección de desarrollo |
| API-B13 | Revisión y cierre documental | Revisión conjunta de contratos, trazabilidad y coherencia | Transversal a R01–R12 y CU-01–CU-29; AT-07, AT-08 y AT-17 | PENDIENTE | Sin sección de desarrollo |

API-B02–API-B13 permanecen pendientes y no disponen todavía de secciones de contratos. Su apertura posterior conservará el alcance y las decisiones existentes, sin anticipar endpoints.

API-B02 conserva como pendientes los contratos HTTP de sesión, entrega y envío del token CSRF, respuestas de acceso restringido y recuperación ante expiración o cambio de sesión, conforme a AT-09 y AT-19.

### 4.3. Seguimiento interno de API-B01

| ID | Apartado | Estado documental | Decisiones confirmadas relacionadas | Cuestiones pendientes | Desarrollo |
| --- | --- | --- | --- | --- | --- |
| API-B01.1 | Identidad y nomenclatura | DEFINIDO DOCUMENTALMENTE | API-01–API-04 | Ninguna dentro del alcance de identidad y nomenclatura | [API-B01.1](#api-b011--identidad-y-nomenclatura) |
| API-B01.2 | Tipos y formatos JSON | DEFINIDO DOCUMENTALMENTE | API-05, API-07, API-11, API-14 y API-24–API-28 | Convenciones generales cerradas; detalles particulares de cada módulo en su bloque | [API-B01.2](#api-b012--tipos-y-formatos-json) |
| API-B01.3 | Semántica HTTP | DEFINIDO DOCUMENTALMENTE | API-29–API-31; referencias a API-06, API-18 y API-20 | Convenciones generales cerradas; usos específicos por contrato y cabeceras por mecanismo | [API-B01.3](#api-b013--semántica-http) |
| API-B01.4 | Validación y errores | DEFINIDO DOCUMENTALMENTE | API-19–API-23 y API-32–API-37; relación con API-16–API-18 | Dominio estable pendiente; errores particulares, tipos específicos e implementación en sus bloques | [API-B01.4](#api-b014--validación-y-errores) |
| API-B01.5 | Consultas de colecciones | DEFINIDO DOCUMENTALMENTE | API-38–API-43; ampliación de API-07 | Convenciones generales y listado inicial definidos; detalles de colecciones futuras en sus bloques | [API-B01.5](#api-b015--consultas-de-colecciones) |
| API-B01.6 | Contratos de establecimientos | EN DEFINICIÓN | API-06, API-08–API-10, API-12, API-13 y API-15–API-18; referencia a API-43 | Detalles específicos por contrato, ejemplos y verificación en API-B01.7 | [API-B01.6](#api-b016--contratos-de-establecimientos) |
| API-B01.7 | Trazabilidad y verificación | EN DEFINICIÓN | Referencias a API-01–API-43 y AT-17 | Cobertura de pruebas del incremento, ejemplos definitivos y revisión de cierre | [API-B01.7](#api-b017--trazabilidad-y-verificación) |

API-B01 permanece **EN DEFINICIÓN**. Solo podrá declararse su cierre cuando estén resueltos o delimitados justificadamente todos sus apartados y se haya realizado su revisión de coherencia. El estado de cada apartado se actualizará con los acuerdos y comprobaciones documentales correspondientes, conservando por separado las evidencias de implementación y de pruebas.

---

## 5. API-B01 · Convenciones generales y consulta pública de establecimientos

**Estado documental:** EN DEFINICIÓN.

API-01–API-43 permanecen CONFIRMADAS. El bloque reúne sus desarrollos principales y los pendientes transversales y del primer incremento; no acredita implementación ni pruebas ejecutadas.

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

Las representaciones acordadas para el primer incremento se desarrollan en [API-B01.6](#api-b016--contratos-de-establecimientos). Sus detalles todavía abiertos y los esquemas de operaciones posteriores permanecen pendientes.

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

**Estado documental:** EN DEFINICIÓN.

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

Las operaciones y representaciones acordadas se desarrollan en este apartado, aplicando API-05 y API-14–API-23 para identificadores, coordenadas, disponibilidad de servicios, respuestas HTTP, validación y errores. El comportamiento inicial del listado se concreta en [API-43](#api-43--listado-público-de-establecimientos), dentro de las convenciones de consultas de colecciones ya definidas en API-B01.5. Las cuestiones pendientes del incremento se relacionan a continuación.

La selección y el diseño a nivel de alcance no acreditan código implementado ni pruebas ejecutadas. La finalización posterior de este incremento parcial tampoco implicará que todos los requisitos e interfaces relacionados estén completamente implementados o probados.

Las convenciones generales de validación y errores están definidas en [API-B01.4](#api-b014--validación-y-errores) y las de consultas de colecciones, en [API-B01.5](#api-b015--consultas-de-colecciones); los detalles específicos se concretarán por contrato. La cobertura de pruebas, los ejemplos y la revisión de cierre permanecen pendientes en [API-B01.7](#api-b017--trazabilidad-y-verificación).

Los acuerdos API-14–API-23 resuelven la representación de coordenadas, la inclusión de servicios, las respuestas correctas y los errores de identificador o recurso no disponible de estas consultas. Las concreciones pendientes de validación y errores no se sustituyen por catálogos o contratos de otros módulos.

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

Las tres propiedades siguientes son obligatorias:

| Propiedad | Tipo JSON | Origen |
| --- | --- | --- |
| `id` | string decimal, conforme a API-05 | `establishments.est_id` |
| `tradeName` | string | `establishments.est_trade_name` |
| `address` | string | `establishments.est_address` |

No se incorporarán otros campos al resumen sin una decisión posterior.

#### API-10 · Campos de EstablishmentDetail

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

Las propiedades opcionales estarán presentes y utilizarán `null` cuando no exista un valor, conforme a API-11. La obligación de ambas coordenadas en establecimientos activos conserva la regla de [5.3.5 del modelo de datos](05_modelo_de_datos.md#535-establecimientos-y-servicios); su representación como números JSON se concreta en [API-14](#api-14--representación-de-coordenadas-geográficas).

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

### API-B01.7 · Trazabilidad y verificación

**Estado documental:** EN DEFINICIÓN.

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

Para el primer incremento, la referencia de partida son las tareas y pruebas de [R05F02](03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos), incluidas R05F02T01–R05F02T03. La cobertura concreta debe delimitarse según el alcance parcial de API-B01.6; estas referencias no atribuyen cobertura completa ni ejecución.

**PENDIENTE:** concretar la cobertura de pruebas del primer incremento, sus criterios de aceptación y ejemplos definitivos, y realizar la revisión de cierre y coherencia documental. Los ejemplos ilustrativos existentes no sustituyen ese trabajo.

---

## 6. Registro general de decisiones y aspectos pendientes

**Estado:** API-01–API-43 CONFIRMADAS — CONTRATOS DEL PRIMER INCREMENTO DOCUMENTADOS CON PENDIENTES — IMPLEMENTACIÓN Y PRUEBAS PENDIENTES.

Este apartado registra las decisiones aprobadas durante el diseño de contratos y los aspectos cuya resolución se haya pospuesto. El desarrollo principal de cada acuerdo figura una sola vez en los apartados de API-B01. Las referencias del registro remiten a ese desarrollo.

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
| API-09 | Campos de EstablishmentSummary | [API-09](#api-09--campos-de-establishmentsummary) | `establishments`, API-04, API-05 e IF-02 | CONFIRMADO |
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

La selección y el alcance parcial del primer incremento se recogen en el apartado [API-B01.6](#api-b016--contratos-de-establecimientos), con su trazabilidad a R05F02, CU-01 e IF-02/IF-03.

Cada decisión deberá identificar su alcance, justificación y relación con los condicionantes existentes cuando corresponda.

Las propuestas pendientes no se presentarán como acuerdos confirmados.

Los cambios posteriores deberán conservar la coherencia con los documentos de requisitos, permisos, modelo de datos, arquitectura y navegación.

**PENDIENTE:** completar las convenciones todavía abiertas de API-B01 y las concreciones de [Cobertura parcial y aspectos pendientes](#cobertura-parcial-y-aspectos-pendientes) que afecten al recorrido antes de implementarlo. API-01–API-43 no cierran el diseño completo de contratos ni acreditan implementación o pruebas.

---

## 7. Seguimiento y evolución

El documento evolucionará junto con la implementación incremental.

Al cerrar cada conjunto de contratos se comprobará su coherencia con las decisiones anteriores y se identificarán las pruebas y tareas relacionadas.

Las modificaciones derivadas de incidencias, verificaciones o cambios expresamente aprobados se incorporarán sin alterar silenciosamente el alcance original.

La planificación y las desviaciones temporales se mantendrán en [08 · Planificación y seguimiento](08_planificacion_y_seguimiento.md), evitando duplicar su contenido.

La documentación de contratos servirá como referencia para la implementación y como fuente para sintetizar y justificar el diseño de la API en la memoria académica.

**Siguiente trabajo:** continuar la definición de API-B01 según su [seguimiento interno](#43-seguimiento-interno-de-api-b01), concretando o delimitando justificadamente los pendientes de API-B01.6 y API-B01.7 y preparando su revisión de coherencia. API-B01.1–API-B01.5 están definidos documentalmente; API-B02–API-B13 permanecen pendientes. El dominio concreto de las URI de problema permanece pendiente según API-37.
