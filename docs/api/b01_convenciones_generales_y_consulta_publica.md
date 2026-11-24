# API-B01 · Convenciones generales y consulta pública de establecimientos

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

## Índice del bloque

- [API-B01.1 · Identidad y nomenclatura](#api-b011--identidad-y-nomenclatura)
- [API-B01.2 · Tipos y formatos JSON](#api-b012--tipos-y-formatos-json)
- [API-B01.3 · Semántica HTTP](#api-b013--semántica-http)
- [API-B01.4 · Validación y errores](#api-b014--validación-y-errores)
- [API-B01.5 · Consultas de colecciones](#api-b015--consultas-de-colecciones)
- [API-B01.6 · Contratos de establecimientos](#api-b016--contratos-de-establecimientos)
- [API-B01.7 · Trazabilidad y verificación](#api-b017--trazabilidad-y-verificación)

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-01–API-48 permanecen CONFIRMADAS. El bloque reúne sus desarrollos principales, el alcance del primer incremento y los pendientes externos o de implementación expresamente delimitados; su definición contractual no acredita ejecución. El seguimiento de [I01.1](../10_bitacora_de_desarrollo.md#i011--api-de-listado-público-de-establecimientos) e [I01.2](../10_bitacora_de_desarrollo.md#i012--api-de-ficha-individual-con-servicios-validación-y-errores) registra la implementación parcial del listado y la ficha en backend, diferenciando lecturas de PostgreSQL vacío de dobles controlados. I01.3 e I01.4 incorporaron las vistas React. [I01.5](../10_bitacora_de_desarrollo.md#i015--integración-y-pruebas-del-recorrido-público) verificó el recorrido público con PostgreSQL aislado y Chrome.

## API-B01.1 · Identidad y nomenclatura

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-01 · Versionado de rutas

Las rutas de la API utilizarán el prefijo `/api/v1`. Este versionado es independiente de la versión de la aplicación y de sus rutas de navegación.

Una nueva versión solo se planteará cuando existan cambios incompatibles que justifiquen mantener contratos diferentes.

### API-02 · Idioma de los recursos

Los nombres técnicos de los recursos de la API estarán en inglés. Las rutas de navegación para el usuario y la documentación explicativa se mantendrán en español.

El idioma de la API será independiente de una eventual internacionalización de la aplicación.

### API-03 · Recursos en plural

Los nombres de las colecciones de recursos utilizarán sustantivos en plural. Se mantendrá la coherencia semántica con el modelo de datos existente cuando corresponda.

**Ejemplo ilustrativo:** `/api/v1/establishments` muestra la aplicación conjunta de API-01–API-03. Las operaciones de consulta confirmadas se desarrollan en [API-06](#api-06--operaciones-de-consulta-pública-de-establecimientos).

### API-04 · Nomenclatura de propiedades JSON

Las propiedades de los objetos JSON intercambiados mediante la API utilizarán `camelCase` y nombres en inglés.

El modelo de datos PostgreSQL conservará los nombres `snake_case` y los prefijos de columnas ya definidos. La transformación entre nombres de base de datos y propiedades del contrato se resolverá en el backend.

El código JavaScript/JSX seguirá las convenciones habituales de `camelCase` para variables y propiedades.

**Ejemplo ilustrativo:** la columna `est_trade_name` podrá exponerse como `tradeName`; este ejemplo no fija un esquema JSON ni los campos definitivos de una respuesta.

## API-B01.2 · Tipos y formatos JSON

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado define las convenciones generales para identificadores BIGINT, colecciones, datos opcionales, coordenadas, fechas, instantes, importes y cantidades. Los detalles particulares de cada módulo se resolverán en su bloque, sin reabrir estas convenciones ni presentar su cierre documental como implementación o pruebas.

### API-05 · Representación de identificadores BIGINT

Los identificadores PostgreSQL `BIGINT` se intercambiarán en JSON como cadenas de texto decimales. Esta convención se aplica también a los identificadores de entidades relacionadas o anidadas.

Se conservará su precisión en el backend y el frontend, evitando conversiones a `Number` que puedan perder información. No se modifica el tipo `BIGINT` del modelo de datos.

**Ejemplo ilustrativo:** `{"id": "12"}`.

El formato y rango de los identificadores aceptados se concretan en [API-19](#api-19--formato-y-rango-de-identificadores).

### API-07 · Estructura de respuestas JSON

Las respuestas correctas de colecciones utilizarán un objeto contenedor con la propiedad `items`, cuyo valor será un array. Una colección vacía se representará mediante `{"items": []}`.

Las consultas individuales devolverán directamente el objeto del recurso, sin contenedor adicional.

Los errores conservarán el formato RFC 9457 establecido en AT-08, independiente de estas estructuras. La estructura base de API-07 no incorpora propiedades de paginación, recuentos ni metadatos adicionales. Su ampliación para respuestas paginadas se desarrolla en [API-42](#api-42--respuestas-paginadas); las colecciones no paginadas conservan esta estructura base.

### API-11 · Datos opcionales ausentes

Las propiedades opcionales definidas en un contrato JSON deberán estar presentes. Cuando no exista un valor, se representará mediante `null`.

Esta regla no implica añadir propiedades ajenas al contrato público. Las colecciones vacías utilizan arrays vacíos, no `null`.

**Ejemplo ilustrativo:** `"contactPhone": null`.

Las representaciones acordadas para el primer incremento se desarrollan en [API-B01.6](#api-b016--contratos-de-establecimientos). La implementación parcial del listado y la ficha se registra en la bitácora; los esquemas posteriores están definidos en sus bloques funcionales.

### API-14 · Representación de coordenadas geográficas

`latitude` y `longitude` se representarán como números JSON. El backend realizará la conversión necesaria.

PostgreSQL conservará `NUMERIC(9,6)` y sus restricciones. Los establecimientos activos deberán conservar ambas coordenadas válidas, conforme a [5.3.5 del modelo de datos](../05_modelo_de_datos.md#535-establecimientos-y-servicios).

### API-24 · Fechas de calendario

Las columnas `DATE` se intercambiarán como cadenas JSON `YYYY-MM-DD`. Representan fechas de calendario sin hora ni zona horaria y se validarán fechas reales.

Se conserva la interpretación de calendario del [modelo de datos](../05_modelo_de_datos.md#52-tipos-de-datos-y-convenciones-generales).

### API-25 · Instantes de fecha y hora

Las columnas `TIMESTAMPTZ` se intercambiarán como cadenas RFC 3339. Las respuestas se normalizarán a UTC, con sufijo `Z`.

Las peticiones aceptarán una indicación explícita de zona mediante `Z` o desplazamiento UTC. No se admitirán marcas temporales sin zona horaria explícita.

Se incluirán los segundos; podrán existir fracciones de segundo, sin fijar todavía una precisión universal.

Se conservará `Europe/Madrid` para las reglas de calendario y presentación definidas en el modelo. Los casos ambiguos de cambios de horario se concretarán en los módulos correspondientes.

`openingHours` seguirá siendo texto descriptivo; no se crea un modelo de horarios.

### API-26 · Importes monetarios

Los importes en euros se intercambiarán como cadenas decimales con exactamente dos posiciones, por ejemplo `"49.90"`. Se utilizará punto decimal, sin separadores de miles ni símbolo de moneda.

Se conservará la representación exacta correspondiente a `NUMERIC(12,2)`. No se utilizarán cálculos monetarios con coma flotante binaria como mecanismo de precisión.

Las restricciones particulares de precios e importes seguirán en sus respectivos módulos, conforme al modelo de datos.

### API-27 · Créditos y cantidades enteras

Los créditos, capacidades, unidades, posiciones y duraciones expresadas en minutos se intercambiarán como números JSON enteros.

Se conservarán las restricciones de los campos PostgreSQL `INTEGER`. Las condiciones de positividad, admisión de cero y nulabilidad dependerán del modelo y de cada contrato.

### API-28 · Magnitudes decimales no monetarias

Las distancias, porcentajes, coordenadas y demás magnitudes no monetarias utilizarán números JSON cuando su rango y precisión permitan una representación segura.

Se conservarán las unidades, los límites y las precisiones establecidas en PostgreSQL. Se mantiene [API-14 sobre coordenadas](#api-14--representación-de-coordenadas-geográficas), sin modificarla.

No se incorporarán conversiones implícitas ni restricciones funcionales nuevas.

## API-B01.3 · Semántica HTTP

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado agrupa la semántica de métodos HTTP, cabeceras, respuestas correctas y convenciones generales. Los acuerdos existentes sobre GET se conservan en [API-06](#api-06--operaciones-de-consulta-pública-de-establecimientos) y los de respuestas correctas en [API-18](#api-18--respuestas-correctas-de-consultas-públicas), dentro de API-B01.6, sin duplicar su desarrollo. La cabecera de los errores se conserva en [API-20](#api-20--estructura-común-de-errores-http).

Las convenciones generales quedan definidas mediante API-29–API-31, respetando AT-07, RFC 9110 y las decisiones ya tomadas. El inventario de rutas de futuros módulos, los usos específicos por contrato y las cabeceras vinculadas a mecanismos concretos se resolverán en sus bloques; no son convenciones generales nuevamente pendientes.

### API-29 · Métodos HTTP

| Método | Uso |
| --- | --- |
| `GET` | Consultar recursos sin modificarlos |
| `POST` | Crear recursos o ejecutar acciones de negocio |
| `PATCH` | Aplicar modificaciones parciales |
| `PUT` | Reemplazar completamente una representación cuando corresponda |
| `DELETE` | Eliminar recursos solamente cuando esté permitido |

Se admiten acciones explícitas con `POST` para operaciones complejas de negocio. El uso de `DELETE` no autoriza la eliminación de registros históricos protegidos.

### API-30 · Códigos HTTP de éxito

| Código HTTP | Significado |
| --- | --- |
| `200 OK` | Operación completada que devuelve contenido |
| `201 Created` | Creación correcta de un recurso |
| `204 No Content` | Operación completada sin cuerpo de respuesta |

Las creaciones utilizarán `Location` cuando exista una URI identificable para el recurso creado. El uso específico de `200` o `204` en modificaciones y acciones de negocio se decidirá por contrato.

Las consultas de establecimientos conservan el `200` ya confirmado en [API-18](#api-18--respuestas-correctas-de-consultas-públicas).

### API-31 · Tipos de contenido y cabeceras básicas

| Intercambio | Tipo de contenido |
| --- | --- |
| Cuerpos JSON de petición | `application/json` |
| Respuestas correctas JSON | `application/json` |
| Errores RFC 9457 | `application/problem+json` |

Las respuestas `204` no tendrán cuerpo ni `Content-Type`.

El frontend utilizará `Accept: application/json` en solicitudes habituales, conservando la capacidad de interpretar respuestas de error `application/problem+json`.

GPX, imágenes y operaciones especiales utilizarán sus tipos correspondientes, definidos en bloques posteriores. Las cabeceras específicas de autenticación, CSRF, caché y seguridad se concretarán con sus mecanismos correspondientes.

## API-B01.4 · Validación y errores

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado reúne Zod, validación de identificadores, RFC 9457, códigos HTTP, tipos de problema, errores estructurados y fallos técnicos. Sus convenciones se relacionan con [API-16](#api-16--establecimientos-inexistentes-o-inactivos), [API-17](#api-17--identificadores-inválidos) y [API-18](#api-18--respuestas-correctas-de-consultas-públicas), que concretan las respuestas de establecimientos en API-B01.6.

El cierre corresponde a las convenciones generales. Los errores particulares de cada operación, sus tipos específicos y las concreciones de implementación se mantendrán pendientes en los bloques funcionales correspondientes. El dominio concreto de los tipos de problema sigue pendiente según API-37.

### API-19 · Formato y rango de identificadores

Se aceptarán enteros decimales positivos entre `1` y `9223372036854775807`, ambos incluidos. No se admitirán signos, ceros iniciales, decimales ni caracteres no numéricos.

La validación utilizará Zod sin conversiones inseguras a `Number`. La representación conservará los acuerdos de API-05. Su aplicación a la consulta individual y la distinción entre identificadores inválidos y recursos no disponibles se recogen en [API-17](#api-17--identificadores-inválidos).

### API-20 · Estructura común de errores HTTP

Las respuestas de error utilizarán `Content-Type: application/problem+json`, conforme a RFC 9457 y AT-08. Incluirán `type`, `title`, `status` y `detail`; `status` será coherente con el código HTTP real.

La identificación de `type`, incluido `about:blank` para errores HTTP genéricos, se desarrolla en [API-23](#api-23--identificación-de-tipos-de-problema). `instance`, extensiones y tipos específicos se utilizarán cuando aporten valor.

Los mensajes legibles estarán inicialmente en español; los identificadores técnicos serán estables e independientes del idioma. No se expondrán consultas SQL, trazas, secretos ni información interna sensible.

### API-21 · Errores de validación estructurados

Los errores de validación podrán incluir la extensión `errors`, como array de incidencias. Cada incidencia tendrá las siguientes propiedades:

| Propiedad | Finalidad |
| --- | --- |
| `source` | Origen de la incidencia: `body`, `path` o `query` |
| `field` | Campo afectado |
| `code` | Identificador técnico de la incidencia |
| `detail` | Explicación legible de la incidencia |

El backend transformará los errores de Zod a esta representación común, dentro del formato de [API-20](#api-20--estructura-común-de-errores-http).

El catálogo inicial de códigos y la identificación de campos se concretan en [API-34](#api-34--catálogo-inicial-de-códigos-de-validación) y [API-35](#api-35--identificación-de-campos-anidados). Los esquemas estrictos y las conversiones de tipos se concretan en [API-32](#api-32--propiedades-desconocidas) y [API-33](#api-33--conversiones-de-tipos); los esquemas particulares de entradas se documentarán en su contrato.

### API-22 · Diferenciación entre 400, 422 y 409

| Código HTTP | Situación |
| --- | --- |
| `400 Bad Request` | Peticiones mal formadas, identificadores de URL inválidos y parámetros de consulta incorrectos |
| `422 Unprocessable Content` | Cuerpos JSON sintácticamente correctos cuyos datos incumplan reglas de validación |
| `409 Conflict` | Conflictos con el estado actual de los recursos, cuando corresponda |

La asignación específica de conflictos de negocio se definirá por operación. Se mantiene el formato de error de API-20 y API-21 cuando corresponda.

### API-23 · Identificación de tipos de problema

Se utilizará `about:blank` para errores HTTP genéricos. Los errores específicos de negocio que requieran tratamiento diferenciado podrán tener URI de tipo propias y estables.

Sus identificadores técnicos estarán en inglés y no dependerán del idioma de los mensajes.

La estructura de URI y el dominio pendiente se recogen en [API-37](#api-37--estructura-de-uri-para-tipos-de-problema). El tratamiento general de errores técnicos inesperados se concreta en [API-36](#api-36--errores-técnicos-inesperados). Los tipos específicos de negocio se definirán por operación cuando sean necesarios.

### API-32 · Propiedades desconocidas

Los cuerpos JSON se validarán mediante esquemas estrictos. Se rechazarán las propiedades desconocidas, incluidos los objetos anidados, salvo excepciones expresamente documentadas.

Los errores correspondientes utilizarán `422 Unprocessable Content` y podrán identificarse mediante la extensión `errors` de API-21.

Se utilizarán las capacidades de Zod para esta validación, sin añadir mecanismos innecesarios.

### API-33 · Conversiones de tipos

No se realizarán conversiones automáticas indiscriminadas de tipos en los cuerpos JSON. Los valores recibidos deberán respetar el tipo establecido en el contrato.

Las conversiones necesarias para parámetros de ruta y consulta, recibidos como texto, serán explícitas y validadas. Se respetarán los formatos acordados en API-05, API-19 y API-24–API-28.

Las excepciones deberán definirse expresamente en el contrato correspondiente.

### API-34 · Catálogo inicial de códigos de validación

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

### API-35 · Identificación de campos anidados

Para errores originados en el cuerpo JSON, `errors[].field` utilizará JSON Pointer, conforme a [RFC 6901](https://www.rfc-editor.org/rfc/rfc6901.html).

**Ejemplos ilustrativos:** `/email`, `/profile/name` y `/participants/1/email`. La cadena vacía `""` identificará el documento JSON completo cuando corresponda.

Los errores de parámetros `path` y `query` utilizarán el nombre del parámetro, como `id` o `page`. Estos ejemplos no definen parámetros nuevos de ningún contrato.

Se mantiene la estructura de incidencias de API-21: `source`, `field`, `code` y `detail`.

### API-36 · Errores técnicos inesperados

| Código HTTP | Situación |
| --- | --- |
| `500 Internal Server Error` | Fallos inesperados del servidor |
| `503 Service Unavailable` | Indisponibilidad temporal del servicio identificada |

Se conservarán [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html) y `about:blank` para estos errores HTTP genéricos. No se expondrán consultas SQL, trazas, secretos ni detalles internos de infraestructura.

El diagnóstico se registrará internamente conforme a [AT-20 y Pino](../06_arquitectura.md#44-at-20--registros-técnicos-y-diagnóstico-de-errores), separado de la auditoría funcional. `503` podrá incorporar `Retry-After` cuando corresponda.

No se supondrá que las operaciones sensibles pueden repetirse automáticamente tras un fallo: se respetarán las garantías de [AT-21](../06_arquitectura.md#54-at-21--transacciones-concurrencia-e-idempotencia) sobre efectos confirmados y resultados inciertos.

### API-37 · Estructura de URI para tipos de problema

Los tipos específicos de problemas de negocio utilizarán el patrón `https://{dominio-estable}/problems/{problem-slug}`. Los identificadores serán estables, en inglés y `kebab-case`.

Las URI serán absolutas y utilizarán HTTPS. Se favorecerán URI consultables que permitan acceder a documentación del problema. Los errores HTTP genéricos conservarán `about:blank`.

**PENDIENTE:** el dominio concreto, hasta seleccionar una referencia estable. `example.com` solo podrá utilizarse en ejemplos ilustrativos. No se creará todavía un catálogo exhaustivo de errores de los módulos futuros.

### Concreciones por operación e implementación

El tratamiento HTTP específico de conflictos, duplicados, reintentos y respuestas inciertas se define por operación en los bloques funcionales, respetando API-22, AT-21 y el modelo; su materialización y verificación permanecen pendientes.

Estos detalles se recogen en los bloques funcionales y se verificarán durante su implementación, sin reabrir las convenciones generales definidas en API-B01.4.

## API-B01.5 · Consultas de colecciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Las convenciones generales de consulta y el comportamiento inicial del listado público de establecimientos quedan definidos mediante API-38–API-43. Los detalles específicos de colecciones futuras se resolverán en sus bloques funcionales, sin añadir filtros, ordenaciones o parámetros ajenos a los requisitos confirmados.

### API-38 · Parámetros de consulta

Los parámetros de consulta utilizarán nombres técnicos en inglés y `camelCase`. Cada endpoint aceptará únicamente los parámetros definidos expresamente en su contrato.

Los parámetros desconocidos, repetidos indebidamente o con valores inválidos devolverán `400 Bad Request`. Zod validará los parámetros antes de ejecutar la consulta.

No se permitirán filtros ni ordenaciones arbitrarias.

### API-39 · Ordenación

Toda colección tendrá un orden predeterminado y determinista. Cuando admita ordenación configurable, se utilizará `sort`.

`sort=field` indicará orden ascendente; `sort=-field`, descendente. Solo podrán utilizarse campos autorizados por el contrato.

Se utilizará el identificador como criterio final de desempate.

### API-40 · Filtros y búsqueda

Los filtros utilizarán parámetros de consulta explícitos, definidos por operación. Los diferentes filtros se combinarán mediante AND por defecto.

Las colecciones con búsqueda textual utilizarán `search`. Cada contrato definirá los campos consultados y las reglas de coincidencia.

No se incorporarán filtros ajenos a los requisitos confirmados.

### API-41 · Paginación

Cuando una colección necesite paginación, se utilizará paginación por número de página, mediante los parámetros `page` y `pageSize`.

| Parámetro | Convención |
| --- | --- |
| `page` | Primera página: `1`; valor predeterminado: `1` |
| `pageSize` | Valor predeterminado: `20`; tamaño máximo: `100` |

Ambos parámetros deberán ser enteros positivos válidos; los valores incorrectos producirán `400 Bad Request`.

No se aplicará paginación obligatoriamente a todas las colecciones.

### API-42 · Respuestas paginadas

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

### API-43 · Listado público de establecimientos

`GET /api/v1/establishments` devolverá todos los establecimientos activos. La ordenación predeterminada será alfabética por `tradeName`, sin distinguir mayúsculas y minúsculas, con `id` como criterio final de desempate.

No se admitirán inicialmente filtros, búsqueda, ordenación configurable ni paginación. Se conservará `{"items": [...]}`.

La búsqueda por proximidad quedó fuera del primer incremento y se incorporó en I03.1 según el [estado de API-B05](b05_gestion_y_localizacion_de_establecimientos.md#estado-de-implementación-al-cierre-de-i031). Utiliza las coordenadas públicas de API-09 y conserva el orden del listado. El navegador calcula las distancias sin enviar las coordenadas personales. Se conserva la trazabilidad con R05F02, CU-01 e IF-02/IF-03 y el alcance parcial de [API-B01.6](#api-b016--contratos-de-establecimientos).

## API-B01.6 · Contratos de establecimientos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Las decisiones técnicas de las dos consultas quedan concretadas con API-44 y API-45 y revisadas conjuntamente en API-B01.7. No se acredita implementación ni ejecución de pruebas.

### Alcance del primer incremento funcional vertical

**Estado:** SELECCIONADO Y DISEÑADO A NIVEL DE ALCANCE — LISTADO Y FICHA IMPLEMENTADOS EN BACKEND CON VERIFICACIÓN PARCIAL; RECORRIDO VERTICAL REACT E INTEGRACIÓN AISLADA PENDIENTES.

El primer incremento funcional vertical será la **consulta pública de establecimientos**.

Referencias principales:

- Requisito: [R05F02 · Consulta pública de establecimientos](../03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos).
- Caso de uso: [CU-01 · Consultar información de la franquicia y establecimientos](../04_casos_de_uso.md#cu-01--consultar-información-de-la-franquicia-y-establecimientos).
- Interfaces: IF-02 e IF-03 del [inventario del área pública](../07_navegacion_e_interfaces.md#32-inventario-del-área-pública--cu-01cu-06).

Alcance inicial confirmado:

- Consulta del listado de establecimientos activos.
- Consulta de la ficha individual de un establecimiento activo, con sus servicios integrados en la misma respuesta.
- Integración real entre React, Express y PostgreSQL.
- Uso de datos persistidos, con preparación reproducible de los datos de prueba.
- Pruebas correspondientes al recorrido implementado.

La consulta será pública, sin requerir autenticación ni membresía, y respetará la exclusión de establecimientos inactivos del listado y de las fichas disponibles, conforme a R05F02 y CU-01.

### Exclusiones del primer incremento

- Geolocalización y búsqueda del establecimiento más cercano.
- Gestión administrativa de establecimientos.
- Integración de imágenes con Vercel Blob.
- Registro, autenticación y funcionalidades privadas.

### Cobertura parcial y aspectos pendientes

Este alcance no equivale a la cobertura completa de R05F02, CU-01 ni de IF-02 e IF-03. R05F02 incluye información y recursos cuya implementación completa no queda acreditada por este incremento; IF-02 e IF-03 también relacionan geolocalización y accesos privados que permanecen fuera de su alcance inicial. Las exclusiones no eliminan esos contenidos ni funcionalidades del proyecto.

Las operaciones y representaciones acordadas se desarrollan en este apartado, aplicando API-05 y API-14–API-23 para identificadores, coordenadas, disponibilidad de servicios, respuestas HTTP, validación y errores. El comportamiento inicial del listado se concreta en [API-43](#api-43--listado-público-de-establecimientos); la ordenación de servicios y los errores de estas consultas, en API-44 y API-45. Se conservan las exclusiones del incremento.

La selección y el diseño a nivel de alcance no acreditan código implementado ni pruebas ejecutadas. La finalización posterior de este incremento parcial tampoco implicará que todos los requisitos e interfaces relacionados estén completamente implementados o probados.

Las convenciones generales de validación y errores están definidas en [API-B01.4](#api-b014--validación-y-errores) y las de consultas de colecciones, en [API-B01.5](#api-b015--consultas-de-colecciones). Los ejemplos, la cobertura prevista, los escenarios y la revisión de coherencia se recogen en [API-B01.7](#api-b017--trazabilidad-y-verificación); su ejecución completa permanece pendiente. Las comprobaciones parciales realizadas se distinguen en la bitácora y no convierten los ejemplos ilustrativos en resultados reales.

Los acuerdos API-14–API-23 resuelven la representación de coordenadas, la inclusión de servicios, las respuestas correctas y los errores de identificador o recurso no disponible de estas consultas; API-45 concreta sus errores específicos. Las concreciones de implementación y los contratos de otros módulos conservan sus propios pendientes.

La integración de imágenes con Vercel Blob conserva la exclusión indicada en las [exclusiones del primer incremento](#exclusiones-del-primer-incremento). Los acuerdos anteriores no acreditan endpoints, persistencia ni interfaces implementados, ni pruebas ejecutadas.

### API-06 · Operaciones de consulta pública de establecimientos

Se confirman las siguientes operaciones del primer incremento:

| Operación | Finalidad | Representación de respuesta correcta | Interfaz |
| --- | --- | --- | --- |
| `GET /api/v1/establishments` | Listado público de establecimientos activos | Colección de `EstablishmentSummary` bajo `items`, conforme a API-07 | IF-02 |
| `GET /api/v1/establishments/{id}` | Información pública de un establecimiento activo | Objeto `EstablishmentDetail` directo, conforme a API-07 | IF-03 |

La ordenación y las condiciones de consulta del listado se concretan en [API-43](#api-43--listado-público-de-establecimientos).

Ambas operaciones son accesibles sin autenticación, no modifican datos y excluyen los establecimientos inactivos.

Su trazabilidad principal corresponde a R05F02, CU-01 e IF-02/IF-03, con las referencias y el alcance parcial del apartado [API-B01.6](#api-b016--contratos-de-establecimientos). Se aplican las convenciones generales de API-01–API-05, API-07 y API-11.

La notación `{id}` identifica el recurso seleccionado. Su formato y rango se validarán conforme a [API-19](#api-19--formato-y-rango-de-identificadores). Las respuestas de error aplicarán API-20 y API-21 cuando corresponda.

### API-08 · Representaciones de establecimientos

Se establecen dos representaciones públicas:

- `EstablishmentSummary`: información común necesaria para tarjetas y listados.
- `EstablishmentDetail`: comparte los campos de establecimiento del resumen, conserva el detalle de los servicios y añade información pública para la ficha individual.

La representación pública no equivale a exponer todas las columnas de PostgreSQL. La reutilización es conceptual: no es necesario introducir una infraestructura compleja de serialización ni se decide todavía la organización concreta de módulos o archivos de código, conforme a AT-06.

### API-09 · Campos de EstablishmentSummary

Las propiedades siguientes están presentes en cada resumen público de un establecimiento activo:

| Propiedad | Tipo JSON | Origen |
| --- | --- | --- |
| `id` | string decimal, conforme a API-05 | `establishments.est_id` |
| `tradeName` | string | `establishments.est_trade_name` |
| `address` | string | `establishments.est_address` |
| `latitude` | number, conforme a API-14 | `establishments.est_latitude` |
| `longitude` | number, conforme a API-14 | `establishments.est_longitude` |
| `description` | string o null | `establishments.est_description`, texto completo conforme a API-11 |
| `services` | array de resúmenes de servicios | Servicios asociados según API-12, API-13, API-15 y API-44 |

**Ampliaciones posteriores:** API-157 añadió `latitude` y `longitude` para el cálculo local de proximidad. La revisión de IF-02 incorpora `description` y `services` al listado para completar las tarjetas en la misma consulta pública.

### API-10 · Campos de EstablishmentDetail

Además de `id`, `tradeName`, `address`, `latitude`, `longitude` y `description` definidos en API-09, incluye los siguientes datos de `establishments`:

| Propiedad | Origen | Condición |
| --- | --- | --- |
| `openingHours` | `est_opening_hours` | Opcional |
| `contactPhone` | `est_contact_phone` | Opcional |
| `contactEmail` | `est_contact_email` | Opcional |
| `operationalNotices` | `est_operational_notices` | Opcional |

Las propiedades opcionales estarán presentes y utilizarán `null` cuando no exista un valor, conforme a API-11. La ampliación del resumen conserva las once propiedades de la ficha. La obligación de ambas coordenadas en establecimientos activos conserva la regla de [5.3.5 del modelo de datos](../05_modelo_de_datos.md#535-establecimientos-y-servicios); su representación como números JSON se concreta en [API-14](#api-14--representación-de-coordenadas-geográficas).

La propiedad `services` se incorpora mediante API-12 y API-13. No se incluirán automáticamente `active` ni campos administrativos en este contrato público.

### API-12 · Servicios integrados en EstablishmentDetail

`EstablishmentSummary` y `EstablishmentDetail` incluyen la propiedad `services`, un array de los servicios concretos asociados al establecimiento con la representación correspondiente de API-13. Si no existen servicios, se devuelve `"services": []`.

Las tarjetas reciben los servicios en la respuesta del listado. La ficha sigue obteniéndolos en su propia respuesta.

### API-13 · Representación de servicios y tipos

Cada elemento de `EstablishmentDetail.services` tiene las siguientes propiedades. En `EstablishmentSummary.services` se incluyen únicamente `id`, `type` y `available`.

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

### API-15 · Inclusión de servicios según disponibilidad

El listado y la ficha incluyen todos los servicios asociados. `available: true` indica disponibilidad y `available: false` indica que el servicio no está disponible.

IF-02 distingue el estado de los servicios. La presentación de IF-03 se define en [Fichas públicas](../07_navegacion_e_interfaces.md#83-familia-3--fichas-públicas).

### API-16 · Establecimientos inexistentes o inactivos

`GET /api/v1/establishments/{id}` devolverá `404 Not Found` cuando el establecimiento no exista o esté inactivo. La respuesta pública no permitirá distinguir ambos supuestos y el error respetará RFC 9457, conforme a API-20.

### API-17 · Identificadores inválidos

Los identificadores inválidos según API-19 producirán `400 Bad Request`. Los identificadores válidos que no correspondan a un establecimiento público disponible producirán `404 Not Found`, conforme a API-16.

La validación se realizará con Zod antes de consultar PostgreSQL.

### API-18 · Respuestas correctas de consultas públicas

- `GET /api/v1/establishments` devolverá `200 OK`, tanto con resultados como sin ellos. Las colecciones vacías conservarán `{"items": []}`, conforme a API-07.
- `GET /api/v1/establishments/{id}` devolverá `200 OK` y `EstablishmentDetail` cuando encuentre un establecimiento activo.

No se utilizará `204 No Content` para estas consultas.

### API-44 · Ordenación de servicios

La propiedad `services` sigue el mismo orden determinista en el listado y en la ficha:

1. Nombre del tipo de servicio (`type.name`), alfabéticamente, sin distinguir mayúsculas y minúsculas.
2. Nombre propio del servicio (`name`), dentro de cada tipo. En el resumen solo se utiliza para ordenar.
3. Los servicios cuyo `name` sea `null` aparecerán al final de su tipo.
4. Identificador del servicio (`id`) como criterio final de desempate.

Se conservará un único array `services`, sin agrupaciones adicionales. La disponibilidad operativa (`available`) no modificará el orden ni excluirá servicios, conforme a API-15.

No se introducirán restricciones de unicidad ajenas al modelo de datos.

### API-45 · Errores específicos de las consultas públicas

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

## API-B01.7 · Trazabilidad y verificación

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

Para el primer incremento, la referencia de partida son las tareas y pruebas de [R05F02](../03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos), incluidas R05F02T01–R05F02T03. API-47 delimita la cobertura prevista según el alcance parcial de API-B01.6; estas referencias no atribuyen cobertura completa de la función ni ejecución.

Los ejemplos, la cobertura prevista y los escenarios de verificación documental se concretan en API-46–API-48. Su definición no acredita pruebas implementadas, ejecutadas ni superadas.

### API-46 · Ejemplos completos de contratos

Todos los datos siguientes son **ficticios e ilustrativos**. No se atribuyen registros a una base de datos existente ni se presentan respuestas obtenidas mediante ejecución. El escenario base contiene tres establecimientos activos con identificadores `"1"`, `"2"` y `"3"`; los casos de colección vacía y fallos son escenarios alternativos reproducibles. Los tipos de servicio ilustran el modelo, sin fijar el catálogo inicial definitivo.

`example.com` se utiliza únicamente como host y dominio de correo ilustrativos; no selecciona el dominio de despliegue ni el de los tipos de problema de API-37. Se muestran las peticiones y las cabeceras y cuerpos relevantes para el contrato, sin fijar otras cabeceras de transporte.

La ficha completa reúne también servicios disponibles y no disponibles, varios servicios del mismo tipo, tipos diferentes, nombres repetidos y nombres ausentes. Los demás ejemplos distinguen expresamente ausencia de datos, validación, recurso no disponible y fallos técnicos.

#### Ejemplo 1 · Listado con establecimientos activos

El escenario base muestra el resumen vigente de API-09. Los establecimientos siguen el orden de API-43 y los servicios el de API-44.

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
      "longitude": -3.70379,
      "description": "Establecimiento ficticio de demostración.",
      "services": [
        { "id": "11", "type": { "id": "1", "name": "cafetería" }, "available": true },
        { "id": "12", "type": { "id": "1", "name": "cafetería" }, "available": false },
        { "id": "13", "type": { "id": "1", "name": "cafetería" }, "available": true },
        { "id": "14", "type": { "id": "1", "name": "cafetería" }, "available": false },
        { "id": "15", "type": { "id": "2", "name": "Librería" }, "available": true }
      ]
    },
    {
      "id": "2",
      "tradeName": "Motor Sur",
      "address": "Avenida del Taller, 8, Sevilla",
      "latitude": 37.389092,
      "longitude": -5.984459,
      "description": null,
      "services": [
        { "id": "21", "type": { "id": "1", "name": "cafetería" }, "available": false }
      ]
    },
    {
      "id": "3",
      "tradeName": "Rueda Norte",
      "address": "Calle de la Ruta, 3, A Coruña",
      "latitude": 43.362344,
      "longitude": -8.41154,
      "description": "Establecimiento ficticio sin servicios asociados.",
      "services": []
    }
  ]
}
```

#### Ejemplo 2 · Listado vacío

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

#### Ejemplo 3 · Ficha completa con servicios disponibles y no disponibles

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

#### Ejemplo 4 · Ficha con propiedades opcionales null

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

#### Ejemplo 5 · Ficha sin servicios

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

#### Ejemplo 6 · Identificador con formato incorrecto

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

#### Ejemplo 7 · Identificador fuera de rango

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

#### Ejemplo 8 · Parámetro de consulta no admitido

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

#### Ejemplo 9 · Establecimiento inexistente o inactivo: respuesta indistinguible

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

#### Ejemplo 10 · Fallo técnico inesperado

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

#### Ejemplo 11 · Indisponibilidad temporal identificada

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

### API-47 · Matriz de trazabilidad y cobertura

La matriz recoge **cobertura prevista**, no implementación ni resultados ejecutados. `Completa` significa que el contenido de la prueba indicada está incluido en el alcance previsto; no declara completa la tarea, el requisito R05F02, CU-01 o las interfaces. `Parcial` identifica contenido excluido o una responsabilidad que el incremento no implementa; `Fuera del incremento` no atribuye cobertura.

La referencia funcional es [R05F02](../03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos), [CU-01](../04_casos_de_uso.md#cu-01--consultar-información-de-la-franquicia-y-establecimientos) y el [inventario de IF-02/IF-03](../07_navegacion_e_interfaces.md#32-inventario-del-área-pública--cu-01cu-06). La preparación y persistencia de datos son soporte del recorrido y se distinguen de las dos operaciones públicas de solo consulta.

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

El recorrido de interfaz distinguirá carga, resultados, vacío, validación, recurso no disponible y fallo técnico conforme a [EI-01](../07_navegacion_e_interfaces.md#101-ei-01--criterios-comunes-y-responsabilidades) y los estados de consulta del apartado 10 de `07`. Las funciones privadas y la proximidad conservan sus propias condiciones y quedan fuera de este incremento.

Se mantiene **Requisito → Función → Tarea → Prueba → Código → Commit**. La [bitácora de I01.5](../10_bitacora_de_desarrollo.md#i015--integración-y-pruebas-del-recorrido-público) relaciona la ejecución posterior con estas pruebas y los commits funcionales existentes de I01.1–I01.4, sin alterar la cobertura prevista ni atribuir resultados al diseño documental. La referencia del commit de I01.5 permanece pendiente.

### API-48 · Datos de prueba y criterios de cierre

Los escenarios mínimos deberán poder prepararse y restablecerse de forma reproducible durante la implementación y las pruebas. Describen características necesarias, sin fijar todos los registros ficticios definitivos ni afirmar que ya estén cargados:

| Escenario mínimo | Comprobación prevista |
| --- | --- |
| Establecimientos activos e inactivos | El listado solo devuelve activos; la ficha inactiva y la inexistente comparten respuesta pública |
| Estado alternativo sin establecimientos activos | `200 OK` y `{"items": []}`; estado vacío de IF-02, distinto de un fallo |
| Campos opcionales informados y ausentes | Todas las propiedades acordadas están presentes; ausencia con `null` |
| Coordenadas válidas asociadas | Ambas coordenadas de los activos son números JSON válidos para los límites del modelo, sin geolocalizar al visitante |
| Varios servicios y tipos diferentes | Un único array `services` con objetos de API-13 y tipos comunes coherentes |
| Varios servicios del mismo tipo, con y sin nombre propio | No imponer unicidad adicional; situar los nombres `null` al final de su tipo |
| Servicios disponibles y no disponibles | La respuesta incluye ambos estados y conserva el orden establecido |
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

**Niveles de verificación previstos y seguimiento de ejecución:**

- Integración HTTP, persistencia y preparación de datos: PostgreSQL 18 real, independiente y aislado de producción, conforme a [AT-17](../06_arquitectura.md#92-at-17--estrategia-de-pruebas); Vitest y Supertest según sus responsabilidades. Las consultas simuladas no acreditan persistencia ni restricciones SQL.
- Componentes React: Vitest y React Testing Library comprobarán la presentación y las interacciones observables; estas comprobaciones no sustituyen la integración con PostgreSQL.
- Recorrido E2E: Playwright comprobará el recorrido seleccionado en navegador real; se diferenciará de las pruebas HTTP y de componentes.
- La configuración, comandos, preparación aislada y resultados de I01.5 se recogen en el [procedimiento local](../11_entorno_local.md#9-integración-pública-aislada-de-i015) y la bitácora, distinguiendo PostgreSQL real, errores controlados, componentes y Chrome. Se mantienen los órdenes y exclusiones documentados; el resultado no acredita imágenes, funciones privadas, conformidad WCAG completa o despliegue.

**Criterio de cierre documental:** revisar conjuntamente los siete apartados, conservar las decisiones confirmadas, disponer de ejemplos coherentes y de la matriz de cobertura prevista y resolver o delimitar justificadamente los pendientes. El dominio de API-37, los contratos de otros bloques y la configuración o ejecución de implementación y pruebas no equivalen a un pendiente de definición del alcance documental de API-B01.

**Criterio posterior de finalización del incremento implementado:** acreditar los contratos y criterios de aceptación aplicables mediante código y resultados de las pruebas correspondientes, con trazabilidad verificable. El cierre de este documento no declara esas evidencias existentes.

#### Revisión integral y cierre documental de API-B01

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

**Actualización posterior de B01 — 03/11/2026:** API-157 añadió las dos coordenadas para proximidad al resumen inicial de tres propiedades. API-10 incorporó esas coordenadas y conservó el detalle original. La revisión del 02/11/2026 y sus exclusiones describen el primer incremento. El flujo de proximidad y su cobertura prevista se documentan en B05.5.
