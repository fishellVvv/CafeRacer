# API-B06 · Rutas y archivos GPX

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Seguimiento de API-B06](../09_contratos_api.md#48-seguimiento-interno-de-api-b06) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

## Índice del bloque

- [API-B06.1 · Consultas públicas de rutas](#api-b061--consultas-públicas-de-rutas)
- [API-B06.2 · Creación, edición y validación del recorrido](#api-b062--creación-edición-y-validación-del-recorrido)

**Estado documental del bloque:** EN DEFINICIÓN.

API-162–API-172 están CONFIRMADAS y definen documentalmente API-B06.1 y API-B06.2. API-B06.3–API-B06.6 permanecen PENDIENTES según el seguimiento del documento principal. La implementación y las pruebas siguen pendientes.

El bloque relaciona las consultas públicas de R06F01/R06F02, CU-03 e IF-04/IF-05 con los datos y validaciones de gestión de R06F01/R06F03/R06F04, CU-19/CU-27 e IF-22/IF-30. Se conservan los permisos de `02`, el modelo de rutas y puntos de `05`, AT-07/AT-08/AT-21 y las convenciones de API-B01. Los contratos por actor se concretarán en API-B06.3 y API-B06.4.

## API-B06.1 · Consultas públicas de rutas

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-162 · Operaciones de consulta pública

| Operación | Finalidad | Respuesta correcta | Interfaz |
| --- | --- | --- | --- |
| `GET /api/v1/routes` | Listado público de rutas publicadas | `200 OK` con `items` de `RouteSummary` | IF-04 |
| `GET /api/v1/routes/{id}` | Ficha individual de una ruta publicada | `200 OK` con el objeto `RouteDetail` directo | IF-05 |

Ambas operaciones son públicas y de solo lectura, sin autenticación ni CSRF. Se reutilizan [API-07](b01_convenciones_generales_y_consulta_publica.md#api-07--estructura-de-respuestas-json) para los contenedores y [API-29–API-31](b01_convenciones_generales_y_consulta_publica.md#api-b013--semántica-http) para métodos, códigos de éxito y tipos de contenido: `application/json` en las respuestas correctas y `application/problem+json` en los errores.

`{id}` identifica la ruta seleccionada; su formato y rango se validan conforme a API-19, sin conversiones inseguras a `Number`. La visibilidad y los errores se concretan en API-167.

### API-163 · Representación RouteSummary

Cada resumen público contiene exactamente estas diez propiedades, presentes en todas las respuestas. Los datos opcionales ausentes utilizan `null`, conforme a [API-11](b01_convenciones_generales_y_consulta_publica.md#api-11--datos-opcionales-ausentes).

| Propiedad | Tipo JSON y condición | Origen |
| --- | --- | --- |
| `id` | string decimal BIGINT, conforme a API-05 | `routes.rte_id` |
| `name` | string no blanco | `rte_name` |
| `shortDescription` | string o `null` | `rte_short_description` |
| `geographicArea` | string o `null` | `rte_geographic_area` |
| `approximateDistanceKm` | number finito no negativo o `null`; kilómetros, con precisión del `NUMERIC(10,2)` del modelo | `rte_approximate_distance` |
| `estimatedDurationMinutes` | integer positivo o `null`; minutos, con rango de PostgreSQL `INTEGER` | `rte_estimated_duration` |
| `difficulty` | string: `easy`, `medium` o `difficult` | `rte_difficulty` |
| `routeType` | string: `circular` o `linear` | `rte_route_type` |
| `offroadPercentage` | number finito entre 0 y 100, ambos incluidos, o `null` | `rte_offroad_percentage` |
| `hasGpx` | boolean que indica la existencia de un archivo GPX asociado | Asociación mediante `rte_fil_gpx_id`, sin exponer su valor |

Se conservan las unidades, rangos y restricciones de [4.1.10](../05_modelo_de_datos.md#4110-routes), [5.1.10](../05_modelo_de_datos.md#5110-routes) y [5.3.9 del modelo](../05_modelo_de_datos.md#539-rutas-y-puntos-dominios-orden-y-responsabilidad), junto con [API-05](b01_convenciones_generales_y_consulta_publica.md#api-05--representación-de-identificadores-bigint) y [API-27/API-28](b01_convenciones_generales_y_consulta_publica.md#api-27--créditos-y-cantidades-enteras). Las descripciones y la zona informadas conservan la regla de texto no blanco del modelo. La distancia, duración y proporción offroad son datos informativos de gestión; la consulta no los calcula desde el GPX ni mediante servicios externos.

`hasGpx` no concede autorización de descarga ni revela el localizador o identificador del archivo. La consulta pública conserva la separación de permisos de CU-03/CU-15; los contratos de descarga se definirán posteriormente dentro de API-B06.

### API-164 · Representación RouteDetail

La ficha reutiliza las diez propiedades de `RouteSummary` y añade exactamente:

| Propiedad | Tipo JSON y significado |
| --- | --- |
| `fullDescription` | string no blanco o `null`, de `routes.rte_full_description`; presente aunque no haya valor |
| `points` | Array de puntos públicos de API-165, ordenados por `sortOrder` ascendente |

`RouteDetail` contiene doce propiedades y se devuelve directamente, sin contenedor adicional. No expone el estado de publicación, la responsabilidad administrativa ni identificadores internos de archivos. Las imágenes previstas en IF-04/IF-05 mantienen su dependencia de API-B11; no se incorporan propiedades de imágenes a estas representaciones.

### API-165 · Representación pública de puntos

Cada elemento de `points` contiene exactamente estas siete propiedades:

| Propiedad | Tipo JSON y condición | Origen |
| --- | --- | --- |
| `id` | string decimal BIGINT, conforme a API-05 | `route_points.rpt_id` |
| `sortOrder` | integer, conforme a API-27 y al orden del modelo | `rpt_sort_order` |
| `role` | string: `departure`, `intermediate` o `arrival` | `rpt_point_role` |
| `name` | string o `null`; no blanco cuando esté informado | `rpt_name` |
| `latitude` | number finito entre −90 y 90, ambos incluidos | `rpt_latitude` |
| `longitude` | number finito entre −180 y 180, ambos incluidos | `rpt_longitude` |
| `establishmentId` | string decimal BIGINT o `null` | `rpt_est_id` |

Los puntos se devuelven por `sortOrder` ascendente. Se conserva la posición única por ruta de [5.3.9 del modelo](../05_modelo_de_datos.md#539-rutas-y-puntos-dominios-orden-y-responsabilidad), sin exigir posiciones consecutivas ni añadir una numeración inicial no acordada. Las coordenadas mantienen el `NUMERIC(9,6)` y las restricciones de [5.1.11](../05_modelo_de_datos.md#5111-route_points); pertenecen al punto y son independientes de las del establecimiento opcionalmente asociado. No se derivan ni se actualizan automáticamente a partir de ese establecimiento.

Se conserva el recorrido publicado previsto en [5.4.6 del modelo](../05_modelo_de_datos.md#546-publicación-gestión-y-protección-de-rutas). La creación, edición y validación específica del recorrido corresponderán a API-B06.2; esta representación no define sus operaciones de escritura.

### API-166 · Condiciones del listado

`GET /api/v1/routes` devuelve una colección bajo `items`, conforme a API-07. Se ordena alfabéticamente por `name` ascendente sin distinguir mayúsculas y minúsculas, con `id` ascendente como criterio final de desempate, conservando el valor numérico del identificador BIGINT.

Inicialmente no admite búsqueda, filtros, ordenación configurable ni paginación. Una colección sin rutas publicadas devuelve `200 OK` con `{"items": []}`, sin `pagination` ni recuentos adicionales. Las convenciones de [API-38–API-42](b01_convenciones_generales_y_consulta_publica.md#api-b015--consultas-de-colecciones) no obligan a paginar este listado. Zod valida los parámetros de consulta antes de ejecutar la consulta y rechaza con `400 Bad Request` los no admitidos, conforme a API-38.

### API-167 · Visibilidad y errores de consulta

Solo se consultan rutas con estado `published`. El listado excluye las no publicadas y retiradas. En la ficha individual, los casos inexistente, `unpublished` y `withdrawn` producen el mismo `404 Not Found`, sin revelar diferencias administrativas.

| Situación | Respuesta |
| --- | --- |
| Listado o ficha publicada disponibles | `200 OK` |
| Listado sin rutas publicadas | `200 OK` con `items: []` |
| Identificador de ruta inválido | `400 Bad Request`, conforme a API-19 |
| Parámetro de consulta no admitido | `400 Bad Request`, conforme a API-38 |
| Ruta individual inexistente, no publicada o retirada | `404 Not Found`, sin distinguir la causa administrativa |

Se reutilizan [API-19–API-22](b01_convenciones_generales_y_consulta_publica.md#api-b014--validación-y-errores), RFC 9457 y `application/problem+json`. Los identificadores aceptados son cadenas decimales de enteros positivos entre `1` y `9223372036854775807`, sin signos, ceros iniciales ni decimales. Las incidencias de `path` o `query`, cuando correspondan, mantienen la estructura de API-21 y los códigos existentes de API-34. No se exponen datos administrativos privados, localizadores de archivos ni detalles técnicos sensibles.

### Ejemplos HTTP ilustrativos de API-B06.1

Son peticiones y respuestas **ilustrativas, no ejecutadas**, con datos ficticios. `example.com` conserva el uso exclusivamente ilustrativo de API-46. Las peticiones son públicas, sin cookie de sesión ni token CSRF. Los ejemplos no fijan políticas nuevas de caché, identificadores reales, contratos de imágenes o descargas.

#### Ejemplo B06-1-01 · Listado de rutas publicadas

Escenario con dos rutas publicadas, ordenadas por name. El indicador hasGpx no incluye el archivo ni un localizador.

Solicitud ilustrativa:

```http
GET /api/v1/routes HTTP/1.1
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
      "id": "12",
      "name": "Ruta del bosque",
      "shortDescription": "Recorrido ilustrativo por la sierra.",
      "geographicArea": "Sierra norte",
      "approximateDistanceKm": 85.5,
      "estimatedDurationMinutes": 150,
      "difficulty": "medium",
      "routeType": "circular",
      "offroadPercentage": 25.5,
      "hasGpx": true
    },
    {
      "id": "13",
      "name": "Ruta del valle",
      "shortDescription": null,
      "geographicArea": null,
      "approximateDistanceKm": null,
      "estimatedDurationMinutes": null,
      "difficulty": "easy",
      "routeType": "linear",
      "offroadPercentage": null,
      "hasGpx": false
    }
  ]
}
```

#### Ejemplo B06-1-02 · Listado vacío

Escenario alternativo sin rutas publicadas.

Solicitud ilustrativa:

```http
GET /api/v1/routes HTTP/1.1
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

#### Ejemplo B06-1-03 · Ficha pública con puntos ordenados

La ruta 12 reutiliza los diez campos del resumen y añade fullDescription y points. Las coordenadas repetidas de salida y llegada pertenecen a puntos distintos; el establecimiento asociado no las sustituye.

Solicitud ilustrativa:

```http
GET /api/v1/routes/12 HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "12",
  "name": "Ruta del bosque",
  "shortDescription": "Recorrido ilustrativo por la sierra.",
  "geographicArea": "Sierra norte",
  "approximateDistanceKm": 85.5,
  "estimatedDurationMinutes": 150,
  "difficulty": "medium",
  "routeType": "circular",
  "offroadPercentage": 25.5,
  "hasGpx": true,
  "fullDescription": null,
  "points": [
    {
      "id": "101",
      "sortOrder": 10,
      "role": "departure",
      "name": "Inicio",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "id": "102",
      "sortOrder": 20,
      "role": "intermediate",
      "name": "Mirador",
      "latitude": 40.51,
      "longitude": -3.72,
      "establishmentId": null
    },
    {
      "id": "103",
      "sortOrder": 30,
      "role": "arrival",
      "name": null,
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    }
  ]
}
```

#### Ejemplo B06-1-04 · Identificador inválido

El identificador abc incumple API-19 y se rechaza antes de consultar una ruta.

Solicitud ilustrativa:

```http
GET /api/v1/routes/abc HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "Petición incorrecta",
  "status": 400,
  "detail": "El identificador de ruta no es válido.",
  "errors": [
    {
      "source": "path",
      "field": "id",
      "code": "invalid_format",
      "detail": "Debe ser un entero decimal positivo dentro del rango BIGINT admitido."
    }
  ]
}
```

#### Ejemplo B06-1-05 · Ruta no disponible

Escenarios alternativos para el identificador 99: inexistente, unpublished o withdrawn. La respuesta pública es la misma en los tres casos.

Solicitud ilustrativa:

```http
GET /api/v1/routes/99 HTTP/1.1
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
  "detail": "Ruta no disponible."
}
```

#### Ejemplo B06-1-06 · Parámetro de consulta no admitido

search no forma parte del contrato inicial del listado. La petición no activa una búsqueda.

Solicitud ilustrativa:

```http
GET /api/v1/routes?search=bosque HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "Petición incorrecta",
  "status": 400,
  "detail": "La consulta contiene un parámetro no admitido.",
  "errors": [
    {
      "source": "query",
      "field": "search",
      "code": "unknown_field",
      "detail": "Este listado no admite el parámetro search."
    }
  ]
}
```

### Trazabilidad y verificación previstas de API-B06.1

| Contrato o representación | Referencias funcionales | Tareas y pruebas existentes relacionadas |
| --- | --- | --- |
| Listado público y visibilidad | R06F02; CU-03; visitante; IF-04 | R06F02T01P01/R06F02T01P02; R06F02T02P01/R06F02T02P04 |
| Ficha pública y características | R06F01/R06F02; CU-03; visitante; IF-05 | R06F02T01P03/R06F02T01P04, R06F02T02P02/R06F02T02P03; R06F01T01P04 como base de unidades informativas |
| Puntos y coordenadas propias | R06F01/R06F02; CU-03; IF-05 | R06F01T02P02–R06F01T02P06; R06F02T03P01–R06F02T03P03 |

Las referencias enlazan con las tareas y pruebas previstas en el RFTP; no acreditan persistencia, consultas o interfaces implementadas. La comprobación de esquemas HTTP exactos, tipos JSON, orden y desempate, `null`, colección vacía, identificadores y parámetros incorrectos, indistinción de los `404` y ausencia de datos privados se preparará y ejecutará conforme a AT-17. También se verificará que `hasGpx` no entrega el archivo ni su localizador y que las imágenes conservan su dependencia de API-B11.

**Resultado documental de API-B06.1:** DEFINIDO DOCUMENTALMENTE con API-162–API-167. La implementación y las pruebas siguen PENDIENTES. El estado actual del bloque y de sus demás apartados se recoge en el seguimiento del documento principal.

---

## API-B06.2 · Creación, edición y validación del recorrido

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-168–API-172 concretan los datos comunes y la sustitución completa de puntos. Se apoyan en [R06F01](../03_requisitos_rftp.md#r06f01--información-y-estructura-de-las-rutas), [R06F03](../03_requisitos_rftp.md#r06f03--creación-y-gestión-de-rutas-por-establecimientos), [R06F04](../03_requisitos_rftp.md#r06f04--administración-central-y-publicación-de-rutas), [CU-19](../04_casos_de_uso.md#cu-19--crear-y-gestionar-rutas-del-establecimiento), [CU-27](../04_casos_de_uso.md#cu-27--administrar-rutas-y-su-publicación-oficial) e IF-22/IF-30. El cierre corresponde a este alcance documental; la autenticación y los permisos específicos por actor y ámbito se desarrollarán en API-B06.3 y API-B06.4.

### API-168 · Datos editables de rutas

Los datos de entrada comunes para crear y editar rutas son:

| Propiedad | Tipo JSON y condición |
| --- | --- |
| `name` | string obligatorio al crear; no vacío ni compuesto solo por espacios |
| `difficulty` | Obligatorio al crear; `easy`, `medium` o `difficult` |
| `routeType` | Obligatorio al crear; `circular` o `linear` |
| `shortDescription`, `fullDescription`, `geographicArea` | string o `null`; opcionales y no blancos cuando estén informados |
| `approximateDistanceKm` | number finito no negativo o `null`; kilómetros, con las restricciones de `NUMERIC(10,2)` |
| `estimatedDurationMinutes` | integer positivo o `null`; minutos, con el rango de PostgreSQL `INTEGER` |
| `offroadPercentage` | number finito entre 0 y 100, ambos incluidos, o `null` |

Se conservan los tipos, unidades, precisión y nulabilidad de [5.1.10 del modelo](../05_modelo_de_datos.md#5110-routes) y API-27/API-28, coherentes con las representaciones API-163/API-164. Las restricciones de los campos se mantienen al editarlos. Los contratos de envío para crear o editar por actor se concretarán en API-B06.3 y API-B06.4; aquí no se asignan métodos o rutas a esas operaciones.

El cliente no modifica libremente publicación, responsabilidad administrativa ni establecimiento de origen. Las imágenes y el GPX conservan sus operaciones específicas y no se añaden a estos datos comunes. Los cuerpos concretos reutilizarán los esquemas estrictos de API-32 y las conversiones controladas de API-33.

### API-169 · Datos de entrada de los puntos

Cada punto de entrada contiene los siguientes datos, reutilizando API-05, API-14, API-19, API-27/API-28 y la representación de salida de API-165:

| Propiedad | Tipo JSON y condición |
| --- | --- |
| `sortOrder` | integer con rango de PostgreSQL `INTEGER`; posición dentro de la ruta |
| `role` | `departure`, `intermediate` o `arrival` |
| `name` | string o `null`; no blanco cuando esté informado |
| `latitude` | number obligatorio, finito y entre −90 y 90, ambos incluidos |
| `longitude` | number obligatorio, finito y entre −180 y 180, ambos incluidos |
| `establishmentId` | string decimal BIGINT de un establecimiento existente o `null` |
| `id` | string decimal BIGINT cuando identifica un punto existente; ausente para un punto nuevo |

Los identificadores mantienen formato y rango de API-19, sin conversiones inseguras a `Number`. `id` no admite `null` ni permite que el cliente asigne la identidad de un punto nuevo. Las coordenadas pertenecen al punto, son obligatorias aunque exista `establishmentId` y conservan la precisión `NUMERIC(9,6)` de [5.1.11 del modelo](../05_modelo_de_datos.md#5111-route_points). No se completan a partir del establecimiento asociado.

Se admiten coordenadas y establecimientos repetidos entre puntos distintos, con identidades y posiciones propias. Las posiciones no tienen que comenzar en 1 ni ser consecutivas. Los textos opcionales y las referencias sin valor se representan con `null` en los ejemplos; los objetos no admiten propiedades desconocidas según API-32.

### API-170 · Sustitución completa del recorrido

Se confirma `PUT /api/v1/routes/{id}/points`. Su cuerpo JSON estricto contiene únicamente `points`, array obligatorio con el conjunto completo de puntos que debe conservar la ruta. Cada elemento utiliza API-169; no se añaden metadatos de versión, confirmación o identidades de operación.

La sustitución conserva la identidad de los puntos recibidos con un `id` de esa ruta. Los puntos nuevos omiten `id` y reciben su identificador al registrarse. Los puntos existentes omitidos dejan de formar parte del recorrido. Se permiten cambios de posición y del contenido de los puntos conservados; no se reasignan puntos de otras rutas.

El servidor comprueba la pertenencia de todos los identificadores aportados y valida el conjunto final. Un mismo punto existente no puede aparecer dos veces en la petición y las posiciones no pueden repetirse. La validación y los cambios se coordinan en una única transacción según AT-21 y [5.4.6 del modelo](../05_modelo_de_datos.md#546-publicación-gestión-y-protección-de-rutas); cualquier fallo revierte la sustitución entera. El orden de aplicación interno no debe impedir un cambio de orden cuyo resultado final sea válido.

**Respuesta correcta:** `200 OK` con una colección bajo `items`, conforme a API-07. Cada elemento utiliza exactamente las siete propiedades de API-165, incluyendo los identificadores asignados a los puntos nuevos, y se ordena por `sortOrder` ascendente. La petición utiliza `points` para expresar la sustitución; la respuesta utiliza el contenedor común de colecciones `items`. Un recorrido vacío permitido por API-171 devuelve `{"items": []}`.

**Acceso y límites:** es una mutación privada, no una consulta pública de API-162. Se conservan las sesiones y la protección de mutaciones de API-B02, incluido `X-CSRF-Token` y la comprobación de origen de API-55. La definición HTTP específica de autenticación, permisos por actor y ámbito corresponde a API-B06.3/API-B06.4 y deberá estar concretada antes de implementar o habilitar la operación. El acceso no se concede por tener únicamente una sesión ni por ser público el listado de rutas.

Se aplican los errores comunes de API-B01 y API-B02:

| Situación | Respuesta |
| --- | --- |
| Identificador de ruta inválido, consulta no admitida o JSON malformado | `400 Bad Request` |
| Sin autenticación válida | `401 Unauthorized`, conforme a API-B02 |
| Permiso insuficiente o rechazo CSRF | `403 Forbidden`; los ámbitos específicos siguen en API-B06.3/API-B06.4 |
| Ruta inexistente en el contexto autorizado de gestión | `404 Not Found`; el filtro público de API-167 no define el permiso de edición |
| Cuerpo interpretable inválido: campos, dominios, coordenadas, posiciones o identidades repetidas, referencias inválidas o recorrido final incompleto cuando deba ser completo | `422 Unprocessable Content` |
| `id` de punto inexistente o ajeno a la ruta dentro del cuerpo | `422 Unprocessable Content`, con `invalid_value`, sin revelar otra ruta |
| Modificación del recorrido protegida por una salida no finalizada con reservas confirmadas | `409 Conflict` |

Los errores mantienen RFC 9457, `application/problem+json` y las incidencias de API-21 con los códigos de API-34. Los campos del cuerpo utilizan JSON Pointer conforme a API-35. Los fallos técnicos conservan API-36; las respuestas privadas, API-81. Una respuesta incierta mantiene las cautelas de AT-21, sin añadir claves de idempotencia, reintentos automáticos ni operaciones individuales alternativas de puntos.

### API-171 · Integridad de recorridos completos e incompletos

Se permiten borradores incompletos mientras no exista una exigencia de recorrido completo, incluido un conjunto vacío de puntos. Se mantienen los dominios, las coordenadas obligatorias de cada punto presente, las posiciones únicas y los máximos de un `departure` y un `arrival` de [5.3.9 del modelo](../05_modelo_de_datos.md#539-rutas-y-puntos-dominios-orden-y-responsabilidad).

Para publicar una ruta o asociarla a una salida organizada se requiere exactamente un `departure`, exactamente un `arrival` y cero o varios `intermediate`. `departure` debe ocupar la posición mínima y `arrival` la máxima, con posiciones únicas. No se exige comenzar en 1 ni utilizar números consecutivos.

Las rutas ya publicadas o vinculadas a salidas deben conservar un recorrido completo tras cualquier modificación autorizada. El servidor valida la propuesta completa conforme al estado y relaciones de la ruta; no basta con que cada punto aislado sea correcto. No se añaden estados de borrador ni campos persistentes. Las operaciones de publicación y asociación no se desarrollan en este apartado.

### API-172 · Validaciones y protección de modificaciones

Zod valida los cuerpos antes de ejecutar las modificaciones, manteniendo las comprobaciones de negocio, referencias e integridad en el backend según AT-08/AT-21. Se comprueban los campos obligatorios y textos no blancos; dificultad, tipo y función de punto válidos; distancia finita no negativa; duración positiva y entera; porcentaje offroad finito entre 0 y 100; coordenadas obligatorias, finitas y dentro de sus rangos; posiciones no duplicadas; identificadores y referencias válidos; y recorrido completo cuando corresponda. Se conservan las restricciones y precisiones del modelo sin redondeos o conversiones implícitas que sustituyan esa validación.

Cuando exista una salida asociada no finalizada con reservas confirmadas, se bloquean los cambios de puntos y orden, zona geográfica, distancia, duración, dificultad, tipo de recorrido y porcentaje offroad. La restricción alcanza tanto al gestor como al administrador general y no depende del estado de publicación de la ruta. Las descripciones pueden seguir modificándose conforme a las reglas existentes; las reservas canceladas no bloquean por sí solas. La incorporación y sustitución del GPX se desarrollará en API-B06.5.

Las comprobaciones y la escritura deben participar en la misma coordinación transaccional con reservas y asociaciones prevista en el modelo. Se revalidan las condiciones pertinentes bajo esa coordinación, conservando íntegros los datos ante un rechazo. AT-21 mantiene pendiente la validación del protocolo global de bloqueos; este apartado no lo presenta como implementado ni probado ni introduce un mecanismo paralelo.

### Ejemplos HTTP ilustrativos de API-B06.2

Son ejemplos **ilustrativos, no ejecutados**, con datos, cookies y tokens ficticios. Presuponen un contexto privado con actor autorizado conforme al modelo vigente; no atribuyen acceso a cualquier cuenta autenticada ni cierran los contratos de autenticación y ámbito de API-B06.3/API-B06.4. Las cabeceras de sesión, origen y CSRF reutilizan API-B02.

En el escenario inicial, la ruta 20 es un borrador no vinculado que contiene los puntos 501, 502 y 503. La primera sustitución conserva 501/503, omite 502 e incorpora un punto nuevo. El identificador 504 de la respuesta es ficticio y lo asigna el servidor; no fija una secuencia de generación. Los demás ejemplos son escenarios alternativos independientes, con sus precondiciones indicadas.

#### Ejemplo B06-2-01 · Sustitución completa con conservación de identidad

La propuesta llega con el array en un orden distinto al de sortOrder. Se cambian posiciones y contenido, se conserva la identidad de los puntos identificados, se retira 502 del recorrido y se devuelve el conjunto final ordenado con el id asignado al punto nuevo.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/points HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-actor-autorizado-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-actor-autorizado-ilustrativo
Content-Type: application/json

{
  "points": [
    {
      "id": "503",
      "sortOrder": 50,
      "role": "arrival",
      "name": "Llegada revisada",
      "latitude": 40.48,
      "longitude": -3.73,
      "establishmentId": null
    },
    {
      "id": "501",
      "sortOrder": 5,
      "role": "departure",
      "name": "Salida",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "sortOrder": 25,
      "role": "intermediate",
      "name": "Mirador nuevo",
      "latitude": 40.51,
      "longitude": -3.72,
      "establishmentId": null
    }
  ]
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "501",
      "sortOrder": 5,
      "role": "departure",
      "name": "Salida",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "id": "504",
      "sortOrder": 25,
      "role": "intermediate",
      "name": "Mirador nuevo",
      "latitude": 40.51,
      "longitude": -3.72,
      "establishmentId": null
    },
    {
      "id": "503",
      "sortOrder": 50,
      "role": "arrival",
      "name": "Llegada revisada",
      "latitude": 40.48,
      "longitude": -3.73,
      "establishmentId": null
    }
  ]
}
```

#### Ejemplo B06-2-02 · Borrador incompleto sin puntos

Escenario alternativo: la ruta 20 no está publicada ni vinculada y no tiene exigencia de recorrido completo. El array vacío sustituye el recorrido entero.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/points HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-actor-autorizado-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-actor-autorizado-ilustrativo
Content-Type: application/json

{
  "points": []
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": []
}
```

#### Ejemplo B06-2-03 · Recorrido incompleto en una ruta publicada

La ruta 12 está publicada y el punto 101 le pertenece. Omitir los demás dejaría la ruta sin llegada: se rechaza la propuesta completa y se conserva todo el recorrido anterior.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/12/points HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-actor-autorizado-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-actor-autorizado-ilustrativo
Content-Type: application/json

{
  "points": [
    {
      "id": "101",
      "sortOrder": 10,
      "role": "departure",
      "name": "Inicio",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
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
  "detail": "La ruta debe conservar un recorrido completo con salida y llegada correctamente ordenadas.",
  "errors": [
    {
      "source": "body",
      "field": "/points",
      "code": "invalid_value",
      "detail": "La ruta debe conservar un recorrido completo con salida y llegada correctamente ordenadas."
    }
  ]
}
```

#### Ejemplo B06-2-04 · Posiciones duplicadas

Los puntos 501/503 pertenecen a la ruta 20, pero ambos declaran sortOrder 5. No se modifica ninguno.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/points HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-actor-autorizado-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-actor-autorizado-ilustrativo
Content-Type: application/json

{
  "points": [
    {
      "id": "501",
      "sortOrder": 5,
      "role": "departure",
      "name": "Salida",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "id": "503",
      "sortOrder": 5,
      "role": "arrival",
      "name": "Llegada revisada",
      "latitude": 40.48,
      "longitude": -3.73,
      "establishmentId": null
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
  "detail": "No pueden repetirse posiciones dentro del recorrido.",
  "errors": [
    {
      "source": "body",
      "field": "/points/1/sortOrder",
      "code": "invalid_value",
      "detail": "No pueden repetirse posiciones dentro del recorrido."
    }
  ]
}
```

#### Ejemplo B06-2-05 · Identificador de punto ajeno

El identificador 901 no corresponde a un punto de la ruta 20. Se rechaza el cuerpo sin revelar otra ruta ni generar un punto con esa identidad.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/points HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-actor-autorizado-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-actor-autorizado-ilustrativo
Content-Type: application/json

{
  "points": [
    {
      "sortOrder": 25,
      "role": "intermediate",
      "name": "Mirador nuevo",
      "latitude": 40.51,
      "longitude": -3.72,
      "establishmentId": null,
      "id": "901"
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
  "detail": "El identificador no corresponde a un punto de esta ruta.",
  "errors": [
    {
      "source": "body",
      "field": "/points/0/id",
      "code": "invalid_value",
      "detail": "El identificador no corresponde a un punto de esta ruta."
    }
  ]
}
```

#### Ejemplo B06-2-06 · Coordenada obligatoria aunque exista establecimiento

El establecimiento 1 existe, pero el punto omite latitude. Su asociación no permite completar automáticamente las coordenadas.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/points HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-actor-autorizado-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-actor-autorizado-ilustrativo
Content-Type: application/json

{
  "points": [
    {
      "sortOrder": 25,
      "role": "intermediate",
      "name": "Mirador nuevo",
      "longitude": -3.72,
      "establishmentId": "1"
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
  "detail": "La latitud propia del punto es obligatoria.",
  "errors": [
    {
      "source": "body",
      "field": "/points/0/latitude",
      "code": "required",
      "detail": "La latitud propia del punto es obligatoria."
    }
  ]
}
```

#### Ejemplo B06-2-07 · Coordenada fuera de rango

La ruta 20 admite un borrador incompleto, pero cada punto presente debe tener coordenadas válidas; latitude 91 se rechaza.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/points HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-actor-autorizado-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-actor-autorizado-ilustrativo
Content-Type: application/json

{
  "points": [
    {
      "sortOrder": 25,
      "role": "intermediate",
      "name": "Mirador nuevo",
      "latitude": 91,
      "longitude": -3.72,
      "establishmentId": null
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
  "detail": "La latitud debe estar entre -90 y 90.",
  "errors": [
    {
      "source": "body",
      "field": "/points/0/latitude",
      "code": "out_of_range",
      "detail": "La latitud debe estar entre -90 y 90."
    }
  ]
}
```

#### Ejemplo B06-2-08 · Recorrido protegido por reservas confirmadas

Escenario alternativo: la ruta 20 está asociada a una salida no finalizada con reservas confirmadas. Aunque el conjunto propuesto sea válido y el actor tenga permiso de gestión, no se modifica el recorrido.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/points HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-actor-autorizado-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-actor-autorizado-ilustrativo
Content-Type: application/json

{
  "points": [
    {
      "id": "503",
      "sortOrder": 50,
      "role": "arrival",
      "name": "Llegada revisada",
      "latitude": 40.48,
      "longitude": -3.73,
      "establishmentId": null
    },
    {
      "id": "501",
      "sortOrder": 5,
      "role": "departure",
      "name": "Salida",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "sortOrder": 25,
      "role": "intermediate",
      "name": "Mirador nuevo",
      "latitude": 40.51,
      "longitude": -3.72,
      "establishmentId": null
    }
  ]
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
  "detail": "El recorrido está protegido por una salida no finalizada con reservas confirmadas."
}
```

#### Ejemplo B06-2-09 · Identificador de ruta inválido

abc incumple API-19; el rechazo no realiza una sustitución ni crea puntos.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/abc/points HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-actor-autorizado-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-actor-autorizado-ilustrativo
Content-Type: application/json

{
  "points": []
}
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
  "detail": "El identificador de ruta no es válido.",
  "errors": [
    {
      "source": "path",
      "field": "id",
      "code": "invalid_format",
      "detail": "El identificador de ruta no es válido."
    }
  ]
}
```

### Trazabilidad y verificación previstas de API-B06.2

Las relaciones siguientes reutilizan [R06 del RFTP](../03_requisitos_rftp.md#r06--rutas-para-motos), CU-19/CU-27 e IF-22/IF-30. La sustitución requiere un actor con permiso efectivo conforme a las reglas vigentes de gestión; el contrato HTTP específico de acceso por actor continúa pendiente en API-B06.3/API-B06.4.

| Alcance | Decisiones | Tareas y pruebas existentes relacionadas |
| --- | --- | --- |
| Datos comunes, nulabilidad, dominios y unidades | API-168/API-172; R06F01; CU-19/CU-27; IF-22/IF-30 | R06F01T01P04 y R06F01T03P01–R06F01T03P05 como base funcional; contratos de alta y edición por actor pendientes |
| Identidad, puntos, coordenadas propias y sustitución | API-169/API-170; R06F01/R06F03; CU-19; IF-22 | R06F01T02P01–R06F01T02P06 y R06F03T02P02; forma PUT, identidad conservada y atomicidad por verificar según AT-17/AT-21 |
| Recorrido completo y borradores incompletos | API-171; R06F01/R06F04; CU-19/CU-27; IF-22/IF-30 | R06F01T03P03 y R06F04T03P06 como base de extremos y orden; sin definir operaciones de publicación |
| Protección común de gestores y administración general | API-172; R06F03/R06F04; CU-19/CU-27; IF-22/IF-30 | R06F03T02P05/R06F03T02P06 y R06F04T02P05; efectos transaccionales por verificar |
| Dependencia de permisos y responsabilidad vigente | API-170; R06F03/R06F04; CU-19/CU-27; IF-22/IF-30 | R06F03T02P03/R06F03T02P04, R06F03T03P01–R06F03T03P04; contratos específicos de acceso pendientes en API-B06.3/API-B06.4 |

Los siguientes escenarios están **PENDIENTES DE IMPLEMENTACIÓN Y EJECUCIÓN**. Amplían la preparación técnica de las pruebas existentes conforme a AT-17 sin crear identificadores RFTP ni atribuir ejecución a los ejemplos.

| Escenario y resultado previsto | Referencia o comprobación pendiente |
| --- | --- |
| Datos comunes con nombre no blanco, dominios correctos, opcionales null y unidades conservadas | API-168; R06F01T01P04/R06F01T03P01–R06F01T03P05; la aplicación a altas y ediciones se verificará con sus futuros contratos por actor |
| Conservar ids de puntos existentes, asignar ids a los nuevos y retirar del recorrido los omitidos; devolver items de API-165 en orden | API-169/API-170 y R06F03T02P02; ejemplo B06-2-01 |
| Reordenar puntos conservando identidad, incluidos intercambios de posiciones entre existentes y posiciones no consecutivas | R06F01T02P02; AT-21 para evitar conflictos intermedios que no existan en el conjunto final |
| Cuerpo sin points, points de tipo incorrecto, objetos desconocidos o tipos convertidos indebidamente: 422 sin cambios | API-21/API-32/API-33/API-170; JSON Pointer y códigos de API-34 |
| Posiciones o identidades repetidas, dominios inválidos, fracciones o valores fuera del rango INTEGER: 422 | API-169/API-172; R06F01T02P06/R06F01T03P04 como base |
| Puntos con coordenadas o establecimientos repetidos se conservan como posiciones e identidades distintas | R06F01T02P05 y API-169; sin unicidades adicionales |
| Coordenadas ausentes, no numéricas, no finitas o fuera de rango se rechazan, incluso con establecimiento asociado | R06F01T02P06; ejemplos B06-2-06/B06-2-07; comprobar precisión y materialización del modelo al implementar |
| Id de punto inexistente o ajeno, id duplicado o referencia de establecimiento inexistente: 422 sin revelar otra ruta | API-170/API-172; verificar pertenencia real y errores del cuerpo en backend |
| Borrador sin exigencia de recorrido completo permite extremos ausentes o points vacío, conservando las demás restricciones | R06F01T03P03 y modelo 5.3.9; ejemplo B06-2-02 |
| Ruta que deba conservar el recorrido completo rechaza extremos ausentes o duplicados y departure/arrival fuera de los extremos del orden | R06F04T03P06 y API-171; ejemplo B06-2-03; no se añaden contratos de publicación o asociación |
| Salida no finalizada con reservas confirmadas bloquea los datos protegidos para gestor y administrador; descripciones permitidas según las reglas vigentes | R06F03T02P05/R06F03T02P06 y R06F04T02P05; ejemplo B06-2-08; las ediciones descriptivas se verificarán con API-B06.3/API-B06.4 |
| Reservas canceladas no bloquean por sí solas; revalidar las condiciones efectivas de protección | R06 y modelo 5.4.6; pruebas reales previstas conforme a AT-21 |
| Fallo durante inserciones, cambios u omisiones revierte el conjunto entero, preservando identidades, orden y datos anteriores | API-170/API-172 y AT-21; inyectar fallos durante pruebas futuras sobre PostgreSQL 18 |
| Sustitución concurrente con reservas, asociaciones, publicación u otra edición conserva las invariantes al confirmar | Modelo 5.4.6 y AT-21; comprobar lecturas y coordinación reales, sin declarar validado el protocolo global |
| Autenticación, ámbito vigente y CSRF se verifican en backend antes de efectos; el origen de una ruta no concede permisos permanentes | R06F03T03P01–R06F03T03P04, API-B02 y permisos de 02; desarrollo y verificación de acceso pendientes en API-B06.3/API-B06.4 |
| URL inválida y JSON malformado producen 400; validación de cuerpo produce 422; protección del estado produce 409 | API-19/API-22/API-170; ejemplos B06-2-03–B06-2-09 y verificaciones HTTP adicionales |

**Resultado documental:** API-B06.1 y API-B06.2 quedan DEFINIDOS DOCUMENTALMENTE con API-162–API-172. API-B06 permanece EN DEFINICIÓN y API-B06.3–API-B06.6 siguen PENDIENTES. La concreción por actor, el GPX de API-B06.5, las imágenes de API-B11 y la materialización y validación de AT-21 conservan sus fases posteriores. Este cierre no acredita código, infraestructura, transacciones ni pruebas ejecutadas.
