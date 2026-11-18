# API-B06 · Rutas y archivos GPX

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Seguimiento de API-B06](../09_contratos_api.md#48-seguimiento-interno-de-api-b06) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

## Índice del bloque

- [API-B06.1 · Consultas públicas de rutas](#api-b061--consultas-públicas-de-rutas)
- [API-B06.2 · Creación, edición y validación del recorrido](#api-b062--creación-edición-y-validación-del-recorrido)
- [API-B06.3 · Gestión de rutas por establecimientos](#api-b063--gestión-de-rutas-por-establecimientos)
- [API-B06.4 · Administración central y publicación](#api-b064--administración-central-y-publicación)
- [API-B06.5 · Archivos GPX](#api-b065--archivos-gpx)
- [API-B06.6 · Integridad, trazabilidad y cierre](#api-b066--integridad-trazabilidad-y-cierre)
- [Estado de implementación al cierre de I03.2](#estado-de-implementación-al-cierre-de-i032)
- [Estado de implementación al cierre local de I03.6](#estado-de-implementación-al-cierre-local-de-i036)

**Estado documental del bloque:** DEFINIDO DOCUMENTALMENTE.

API-162–API-186 están CONFIRMADAS y los seis apartados de API-B06 quedan DEFINIDOS DOCUMENTALMENTE tras la revisión integral del 03/11/2026. El [cierre local de I03.2](#estado-de-implementación-al-cierre-de-i032) materializa las consultas públicas API-162–API-167; la gestión se implementó posteriormente en I03.6. El [cierre local de I06.1](#estado-de-implementación-al-cierre-local-de-i061) incorpora imágenes y GPX. Quedan pendientes la coordinación global y la verificación productiva del bloque.

El bloque relaciona las consultas públicas de R06F01/R06F02, CU-03 e IF-04/IF-05 con los datos y validaciones de gestión de R06F01/R06F03/R06F04, CU-19/CU-27 e IF-22/IF-30. Se conservan los permisos de `02`, el modelo de rutas y puntos de `05`, AT-07/AT-08/AT-21 y las convenciones de API-B01. Los contratos por actor se recogen en API-B06.3 y API-B06.4.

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

`hasGpx` no concede autorización de descarga ni revela el localizador o identificador del archivo. La consulta pública conserva la separación de permisos de CU-03/CU-15; los contratos de descarga se recogen en API-183/API-184.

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

Las referencias enlazan con las tareas y pruebas previstas en el RFTP. La ejecución local posterior de consultas, representaciones, visibilidad y errores se delimita en el [estado de I03.2](#estado-de-implementación-al-cierre-de-i032), sin extender la evidencia a la gestión o descarga de GPX.

**Resultado documental de API-B06.1:** DEFINIDO DOCUMENTALMENTE con API-162–API-167. Las consultas públicas se implementaron y verificaron posteriormente en I03.2; el estado de los demás apartados se recoge en el seguimiento del documento principal.

---

## API-B06.2 · Creación, edición y validación del recorrido

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-168–API-172 concretan los datos comunes y la sustitución completa de puntos. Se apoyan en [R06F01](../03_requisitos_rftp.md#r06f01--información-y-estructura-de-las-rutas), [R06F03](../03_requisitos_rftp.md#r06f03--creación-y-gestión-de-rutas-por-establecimientos), [R06F04](../03_requisitos_rftp.md#r06f04--administración-central-y-publicación-de-rutas), [CU-19](../04_casos_de_uso.md#cu-19--crear-y-gestionar-rutas-del-establecimiento), [CU-27](../04_casos_de_uso.md#cu-27--administrar-rutas-y-su-publicación-oficial) e IF-22/IF-30. El cierre corresponde a este alcance documental; la autenticación y los permisos específicos por actor y ámbito se recogen en API-B06.3 y API-B06.4.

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

Se conservan los tipos, unidades, precisión y nulabilidad de [5.1.10 del modelo](../05_modelo_de_datos.md#5110-routes) y API-27/API-28, coherentes con las representaciones API-163/API-164. Las restricciones de los campos se mantienen al editarlos. Los contratos de envío para crear o editar por actor se recogen en API-174/API-175/API-178; este acuerdo conserva los datos comunes.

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

**Acceso y límites:** es una mutación privada, no una consulta pública de API-162. Se conservan las sesiones y la protección de mutaciones de API-B02, incluido `X-CSRF-Token` y la comprobación de origen de API-55. La definición HTTP específica de autenticación, permisos por actor y ámbito se recoge en API-176/API-178. El acceso no se concede por tener únicamente una sesión ni por ser público el listado de rutas.

Se aplican los errores comunes de API-B01 y API-B02:

| Situación | Respuesta |
| --- | --- |
| Identificador de ruta inválido, consulta no admitida o JSON malformado | `400 Bad Request` |
| Sin autenticación válida | `401 Unauthorized`, conforme a API-B02 |
| Permiso insuficiente o rechazo CSRF | `403 Forbidden`; los ámbitos específicos se recogen en API-176/API-178 |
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

Cuando exista una salida asociada no finalizada con reservas confirmadas, se bloquean los cambios de puntos y orden, zona geográfica, distancia, duración, dificultad, tipo de recorrido y porcentaje offroad. La restricción alcanza tanto al gestor como al administrador general y no depende del estado de publicación de la ruta. Las descripciones pueden seguir modificándose conforme a las reglas existentes; las reservas canceladas no bloquean por sí solas. La incorporación y sustitución del GPX se desarrolla en API-181/API-182.

Las comprobaciones y la escritura deben participar en la misma coordinación transaccional con reservas y asociaciones prevista en el modelo. Se revalidan las condiciones pertinentes bajo esa coordinación, conservando íntegros los datos ante un rechazo. AT-21 mantiene pendiente la validación del protocolo global de bloqueos; este apartado no lo presenta como implementado ni probado ni introduce un mecanismo paralelo.

### Ejemplos HTTP ilustrativos de API-B06.2

Son ejemplos **ilustrativos, no ejecutados**, con datos, cookies y tokens ficticios. Presuponen un contexto privado con actor autorizado conforme al modelo vigente; no atribuyen acceso a cualquier cuenta autenticada y se interpretan con los contratos de autenticación y ámbito de API-176/API-178. Las cabeceras de sesión, origen y CSRF reutilizan API-B02.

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

Las relaciones siguientes reutilizan [R06 del RFTP](../03_requisitos_rftp.md#r06--rutas-para-motos), CU-19/CU-27 e IF-22/IF-30. La sustitución requiere un actor con permiso efectivo conforme a las reglas vigentes de gestión; el contrato HTTP específico de acceso por actor se recoge en API-176/API-178.

| Alcance | Decisiones | Tareas y pruebas existentes relacionadas |
| --- | --- | --- |
| Datos comunes, nulabilidad, dominios y unidades | API-168/API-172; R06F01; CU-19/CU-27; IF-22/IF-30 | R06F01T01P04 y R06F01T03P01–R06F01T03P05 como base funcional; contratos de alta y edición por actor en API-174/API-175/API-178; implementación y pruebas pendientes |
| Identidad, puntos, coordenadas propias y sustitución | API-169/API-170; R06F01/R06F03; CU-19; IF-22 | R06F01T02P01–R06F01T02P06 y R06F03T02P02; forma PUT, identidad conservada y atomicidad por verificar según AT-17/AT-21 |
| Recorrido completo y borradores incompletos | API-171; R06F01/R06F04; CU-19/CU-27; IF-22/IF-30 | R06F01T03P03 y R06F04T03P06 como base de extremos y orden; sin definir operaciones de publicación |
| Protección común de gestores y administración general | API-172; R06F03/R06F04; CU-19/CU-27; IF-22/IF-30 | R06F03T02P05/R06F03T02P06 y R06F04T02P05; efectos transaccionales por verificar |
| Dependencia de permisos y responsabilidad vigente | API-170; R06F03/R06F04; CU-19/CU-27; IF-22/IF-30 | R06F03T02P03/R06F03T02P04, R06F03T03P01–R06F03T03P04; contratos específicos de acceso en API-176/API-178; implementación y pruebas pendientes |

Los siguientes escenarios están **PENDIENTES DE IMPLEMENTACIÓN Y EJECUCIÓN**. Amplían la preparación técnica de las pruebas existentes conforme a AT-17 sin crear identificadores RFTP ni atribuir ejecución a los ejemplos.

| Escenario y resultado previsto | Referencia o comprobación pendiente |
| --- | --- |
| Datos comunes con nombre no blanco, dominios correctos, opcionales null y unidades conservadas | API-168; R06F01T01P04/R06F01T03P01–R06F01T03P05; la aplicación a altas y ediciones se verificará con API-174/API-175/API-178 |
| Conservar ids de puntos existentes, asignar ids a los nuevos y retirar del recorrido los omitidos; devolver items de API-165 en orden | API-169/API-170 y R06F03T02P02; ejemplo B06-2-01 |
| Reordenar puntos conservando identidad, incluidos intercambios de posiciones entre existentes y posiciones no consecutivas | R06F01T02P02; AT-21 para evitar conflictos intermedios que no existan en el conjunto final |
| Cuerpo sin points, points de tipo incorrecto, objetos desconocidos o tipos convertidos indebidamente: 422 sin cambios | API-21/API-32/API-33/API-170; JSON Pointer y códigos de API-34 |
| Posiciones o identidades repetidas, dominios inválidos, fracciones o valores fuera del rango INTEGER: 422 | API-169/API-172; R06F01T02P06/R06F01T03P04 como base |
| Puntos con coordenadas o establecimientos repetidos se conservan como posiciones e identidades distintas | R06F01T02P05 y API-169; sin unicidades adicionales |
| Coordenadas ausentes, no numéricas, no finitas o fuera de rango se rechazan, incluso con establecimiento asociado | R06F01T02P06; ejemplos B06-2-06/B06-2-07; comprobar precisión y materialización del modelo al implementar |
| Id de punto inexistente o ajeno, id duplicado o referencia de establecimiento inexistente: 422 sin revelar otra ruta | API-170/API-172; verificar pertenencia real y errores del cuerpo en backend |
| Borrador sin exigencia de recorrido completo permite extremos ausentes o points vacío, conservando las demás restricciones | R06F01T03P03 y modelo 5.3.9; ejemplo B06-2-02 |
| Ruta que deba conservar el recorrido completo rechaza extremos ausentes o duplicados y departure/arrival fuera de los extremos del orden | R06F04T03P06 y API-171; ejemplo B06-2-03; no se añaden contratos de publicación o asociación |
| Salida no finalizada con reservas confirmadas bloquea los datos protegidos para gestor y administrador; descripciones permitidas según las reglas vigentes | R06F03T02P05/R06F03T02P06 y R06F04T02P05; ejemplo B06-2-08; las ediciones descriptivas se verificarán con API-175/API-178 |
| Reservas canceladas no bloquean por sí solas; revalidar las condiciones efectivas de protección | R06 y modelo 5.4.6; pruebas reales previstas conforme a AT-21 |
| Fallo durante inserciones, cambios u omisiones revierte el conjunto entero, preservando identidades, orden y datos anteriores | API-170/API-172 y AT-21; inyectar fallos durante pruebas futuras sobre PostgreSQL 18 |
| Sustitución concurrente con reservas, asociaciones, publicación u otra edición conserva las invariantes al confirmar | Modelo 5.4.6 y AT-21; comprobar lecturas y coordinación reales, sin declarar validado el protocolo global |
| Autenticación, ámbito vigente y CSRF se verifican en backend antes de efectos; el origen de una ruta no concede permisos permanentes | R06F03T03P01–R06F03T03P04, API-B02 y permisos de 02; acceso definido en API-176/API-178; implementación y verificación pendientes |
| URL inválida y JSON malformado producen 400; validación de cuerpo produce 422; protección del estado produce 409 | API-19/API-22/API-170; ejemplos B06-2-03–B06-2-09 y verificaciones HTTP adicionales |

**Resultado documental de API-B06.2:** DEFINIDO DOCUMENTALMENTE con API-168–API-172. El estado actual del conjunto se recoge en la revisión integral de API-B06.6; las imágenes de API-B11, la materialización de AT-21 y la implementación y pruebas conservan sus fases posteriores.

---

## API-B06.3 · Gestión de rutas por establecimientos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-173 · Consulta de rutas del establecimiento

| Operación | Respuesta correcta |
| --- | --- |
| `GET /api/v1/establishments/{establishmentId}/routes` | `200 OK` con `items` de `ManagedRouteSummary` |
| `GET /api/v1/establishments/{establishmentId}/routes/{routeId}` | `200 OK` con `ManagedRouteDetail` directo |

Son consultas privadas para el gestor autenticado y activo asignado a ese establecimiento y para el administrador general autenticado y activo en cualquier establecimiento. Seleccionan las rutas cuyo origen corresponde al establecimiento de la ruta HTTP, incluidas las transferidas a central. La consulta de estas últimas no devuelve al gestor el permiso de edición. Las representaciones comunes se definen una sola vez en API-177.

El listado se ordena por `name` alfabéticamente sin distinguir mayúsculas, con `id` ascendente como desempate numérico BIGINT. No admite búsqueda, filtros, ordenación configurable ni paginación inicial; un resultado vacío conserva `200 OK` con `items: []`. Los parámetros no admitidos se rechazan con `400` según API-38. Consultar el detalle en este contexto exige que la ruta pertenezca al origen indicado; una ruta ajena no se revela mediante estas consultas.

### API-174 · Creación de rutas locales

`POST /api/v1/establishments/{establishmentId}/routes` exige un gestor autenticado y activo autorizado para ese establecimiento, con sesión, origen y CSRF de API-B02. El cuerpo JSON estricto utiliza únicamente los nueve datos comunes de API-168: `name`, `difficulty` y `routeType` obligatorios al crear; los demás datos conservan su opcionalidad y nulabilidad. No acepta `points`, estado, origen, responsabilidad, imágenes ni GPX en este cuerpo.

El backend crea la ruta como `unpublished` y asigna tanto origen como responsabilidad al establecimiento autorizado. Permite el alta sin puntos: el recorrido inicial se representa con `points: []`, y se incorpora posteriormente mediante API-170. Los datos opcionales ausentes se representan con `null` y la falta de GPX con `hasGpx: false`, sin calcular magnitudes ni asignar valores de negocio no aprobados.

Devuelve `201 Created` con `ManagedRouteDetail` y `Location` del detalle local de API-173. El administrador general dispone de la creación central independiente de API-178.

### API-175 · Edición local y puntos

`PATCH /api/v1/establishments/{establishmentId}/routes/{routeId}` permite al gestor autorizado modificar parcialmente los datos comunes de API-168 mientras la responsabilidad de la ruta siga correspondiendo al establecimiento de su ámbito. Los omitidos se conservan, los opcionales admiten `null` y se mantienen las restricciones de los campos informados. El cuerpo es estricto y no permite modificar publicación, origen, responsabilidad, identidad, puntos, imágenes ni GPX.

Devuelve `200 OK` con `ManagedRouteDetail` actualizado. La edición del recorrido utiliza exclusivamente `PUT /api/v1/routes/{id}/points` de API-170, con la misma comprobación de responsabilidad vigente. Ambas mutaciones exigen CSRF y respetan API-172; modificar datos descriptivos no evita la validación de los cambios protegidos que se incluyan en una misma petición.

### API-176 · Responsabilidad y autorización local

El servidor comprueba sesión, cuenta activa, rol, asignación efectiva, origen de la ruta para las consultas locales y responsabilidad vigente para la edición. El establecimiento o identificador recibido no acredita por sí mismo autorización.

Las rutas transferidas permanecen visibles en las consultas de su establecimiento de origen, pero el gestor original pierde definitivamente la edición de datos, puntos y GPX. La retirada del catálogo y una nueva publicación no restauran ese permiso. La administración general mantiene sus operaciones globales de API-177/API-178 y su autorización sobre puntos y GPX.

Una cuenta sin el ámbito local requerido recibe `403`; una ruta inexistente o ajena al origen solicitado no se revela y devuelve `404` en el contexto previamente autorizado. Las mutaciones aplican CSRF y los errores y criterios de privacidad de API-B01/API-B02, sin exponer rutas privadas de otros establecimientos ni datos de sesión. No basta con ocultar acciones en IF-22.

## API-B06.4 · Administración central y publicación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-177 · Consulta y representación administrativa

`GET /api/v1/admin/routes` y `GET /api/v1/admin/routes/{id}` son exclusivos del administrador general autenticado y activo. Permiten consultar todas las rutas con independencia de su origen, responsabilidad o publicación. Devuelven, respectivamente, `200 OK` con `items` de `ManagedRouteSummary` y `200 OK` con `ManagedRouteDetail` directo.

Se definen las representaciones comunes de gestión local y central:

| Representación | Campos reutilizados | Ampliación administrativa |
| --- | --- | --- |
| `ManagedRouteSummary` | Exactamente las diez propiedades de `RouteSummary` de API-163 | Las tres propiedades de la tabla siguiente; trece en total |
| `ManagedRouteDetail` | Exactamente las doce propiedades de `RouteDetail` de API-164, incluidos los puntos de API-165 | Las mismas tres propiedades; quince en total |

| Propiedad añadida | Tipo JSON y origen |
| --- | --- |
| `publicationStatus` | `unpublished`, `published` o `withdrawn`, de `rte_publication_status` |
| `originEstablishmentId` | string decimal BIGINT o `null`, de `rte_est_origin_id` |
| `responsibleEstablishmentId` | string decimal BIGINT o `null`, de `rte_est_responsible_id` |

Las tres propiedades están presentes. `responsibleEstablishmentId: null` identifica gestión central, incluso antes de publicar una ruta central. El origen puede conservarse después de la transferencia. Se mantienen tipos, unidades y nulabilidad públicos, sin añadir propiedades de permiso, identificadores de archivo o localizadores. Los borradores pueden devolver `points: []` o un recorrido incompleto conforme a API-171.

Los listados administrativos usan el mismo orden alfabético por `name` sin distinguir mayúsculas, con `id` ascendente como desempate. No admiten búsqueda, filtros, ordenación configurable ni paginación inicial; el vacío devuelve `items: []` y los parámetros no admitidos producen `400` según API-38.

### API-178 · Creación y edición administrativa

| Operación | Datos de entrada | Respuesta correcta |
| --- | --- | --- |
| `POST /api/v1/admin/routes` | Cuerpo estricto con API-168; tres campos obligatorios al crear y restantes opcionales | `201 Created` con `ManagedRouteDetail` y `Location` del detalle administrativo |
| `PATCH /api/v1/admin/routes/{id}` | Cuerpo estricto con los campos de API-168 que se modifican | `200 OK` con `ManagedRouteDetail` actualizado |

Ambas exigen administrador general autenticado y activo, origen y CSRF. La creación central establece `unpublished`, responsabilidad central y origen `null`, sin exigir un establecimiento ficticio ni aceptar que el cliente imponga esos campos. Puede empezar sin puntos y sin GPX, con las ausencias opcionales de API-174.

La edición administrativa alcanza cualquier ruta y conserva los campos omitidos y los opcionales anulables. No permite alterar directamente identidad, publicación, origen, responsabilidad, puntos, imágenes o GPX. Editar administrativamente una ruta local no transfiere su responsabilidad a central. Se aplica API-172 también al administrador general.

El administrador utiliza el PUT de puntos de API-170 sobre cualquier ruta, con autorización global, CSRF y las mismas restricciones de recorrido completo y protección. La gestión de GPX utiliza API-181; no se incorporan escrituras alternativas de puntos o archivos en estos cuerpos.

### API-179 · Publicación y retirada

`POST /api/v1/admin/routes/{id}/publish` y `POST /api/v1/admin/routes/{id}/withdraw` exigen administrador general autenticado y activo, origen y CSRF. No reciben cuerpo de negocio. Devuelven `200 OK` con `ManagedRouteDetail` actualizado.

| Estado inicial | Acción | Estado resultante |
| --- | --- | --- |
| `unpublished` | `publish`, con datos válidos y recorrido completo | `published` |
| `published` | `withdraw` | `withdrawn` |
| `withdrawn` | `publish`, con datos válidos y recorrido completo | `published` |

Publicar exige los datos obligatorios válidos y el recorrido completo de API-171. Publicar una ruta ya publicada, retirar una que no esté publicada o publicar una incompleta devuelve `409 Conflict`, sin cambios. El conflicto se refiere al estado persistido de una acción sin cuerpo de negocio; no altera el `422` de API-170 para una propuesta de puntos inválida.

La retirada conserva la ruta, su responsabilidad central, el GPX y sus relaciones históricas con salidas. No cancela reservas, elimina asociaciones ni devuelve la ruta al gestor original.

### API-180 · Transferencia y conservación de responsabilidad

La primera publicación de una ruta local confirma conjuntamente el cambio a `published` y `responsibleEstablishmentId: null`, conservando `originEstablishmentId`. La transferencia es permanente: retirada y republicación mantienen la gestión central y el origen conservado. Se preservan las asociaciones con salidas y su historial; no se añade eliminación física de rutas.

La autorización, la transición, las invariantes y la auditoría obligatoria participan en la misma actuación transaccional conforme al modelo. La edición administrativa ordinaria de API-178 no es esa transferencia. La coordinación transversal se recoge en API-185/API-186, sin crear marcadores persistentes para recordar la primera publicación.

## API-B06.5 · Archivos GPX

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-181 · Incorporación y sustitución

`PUT /api/v1/routes/{id}/gpx` recibe exactamente:

```json
{
  "fileId": "123"
}
```

`fileId` es string decimal BIGINT conforme a API-05/API-19, obligatorio y no nulo. Identifica un GPX previamente cargado y validado por el mecanismo común de API-B11. No se admiten bytes, localizadores ni otros campos en este cuerpo.

Exige autenticación, cuenta activa, permisos efectivos y CSRF: el gestor solo puede actuar mientras conserve la responsabilidad sobre su ruta; el administrador general puede actuar sobre cualquiera. No exige membresía para la gestión administrativa del archivo. Se comprueba la legitimidad de la asociación conforme a API-182, además de existencia, compatibilidad y protección de la ruta.

Si no había GPX se incorpora; si existía, cambia la asociación al archivo entrante. Devuelve `200 OK` con `ManagedRouteDetail` actualizado, sin añadir `fileId` a la respuesta. La operación se rechaza con `409` si la ruta está protegida conforme a API-172. No se añade una operación de retirada sin sustitución.

### API-182 · Validación y almacenamiento seguro

Se reutilizan Vercel Blob privado de AT-10, los metadatos existentes y la validación efectiva de bytes de [5.3.15 del modelo](../05_modelo_de_datos.md#5315-metadatos-localización-y-validación-de-archivos). El formato GPX se comprueba mediante parser XML seguro, sin resolución de entidades externas; la extensión o el MIME declarado no bastan para validar el contenido.

Una ruta tiene como máximo un GPX asociado. La sustitución utiliza un archivo entrante y cambia la asociación, sin sobrescribir bytes de archivos compartidos ni modificar el anterior bajo el mismo identificador. Se conservan las demás referencias al archivo anterior según [5.4.14 del modelo](../05_modelo_de_datos.md#5414-sustituciones-archivos-compartidos-y-borrado-físico). No se exponen `fil_storage_locator` ni URLs públicas permanentes.

La carga, límites de tamaño, validación común, legitimidad de asociación de `fileId` y mecanismo seguro de vinculación se definen en API-B11. Conocer un identificador existente no autoriza a utilizar ese archivo. API-181 presupone un archivo utilizable por el contexto autorizado; no define una carga alternativa, bibliotecas, versiones admitidas, tablas o estados nuevos.

### API-183 · Descarga desde ruta publicada

`GET /api/v1/routes/{id}/gpx` admite los dos supuestos siguientes, sin parámetros ni endpoints adicionales:

| Supuesto | Condiciones de autorización |
| --- | --- |
| Descarga ordinaria | Sesión y cuenta activas, membresía vigente, ruta publicada y GPX asociado; un rol de gestor no sustituye la membresía |
| Revisión administrativa | Administrador general autenticado y con cuenta activa; cualquier ruta existente con GPX asociado, en estado `unpublished`, `published` o `withdrawn`, sin exigir membresía |

**Revisión confirmada en API-B13, 03/11/2026:** la excepción sustituye la anterior exigencia de membresía también al administrador únicamente en este GET directo de ruta, para permitir revisar el archivo antes de publicar en CU-27/IF-30. No se extiende a gestores por administrar una ruta ni a API-184. La lectura no modifica, publica o transfiere la ruta ni altera la incorporación o sustitución del GPX. No exige reserva previa ni CSRF; el backend comprueba identidad, cuenta y el supuesto autorizado en cada petición.

El backend autoriza antes de obtener los bytes del almacenamiento privado y entrega `200 OK` con el archivo descargable. No devuelve JSON, un identificador de archivo o un localizador público permanente. Se utilizan estas cabeceras:

| Cabecera | Contrato de descarga |
| --- | --- |
| `Content-Type` | `application/gpx+xml` |
| `Content-Disposition` | `attachment`, con un nombre de descarga seguro; los nombres de los ejemplos son ilustrativos |
| `Cache-Control` | `no-store`, conforme a API-81, para evitar conservar la respuesta protegida en caché |

La petición puede anunciar `Accept: application/gpx+xml, application/problem+json`; los rechazos conservan RFC 9457. El tipo GPX/XML y su MIME se apoyan en la [documentación de GPX](https://www.topografix.com/GPX/1/1/) y en la [referencia de formato GPX de Foursquare](https://docs.foursquare.com/analytics-products/docs/data-formats-gpx). El ejemplo XML no fija una política de versiones aceptadas: su concreción y el mecanismo efectivo de entrega segura mantienen su dependencia de API-B11 y AT-10.

La falta de autenticación produce `401`; la falta de autorización o de membresía cuando sea exigible, `403`. Una ruta inexistente o sin GPX disponible devuelve `404`; en el acceso ordinario también se mantiene `404` para una ruta no publicada, sin revelar diferencias administrativas. El administrador autorizado puede consultar su GPX con independencia de publicación, sin convertir la ficha de la ruta en pública.

### API-184 · Descarga desde salida organizada

`GET /api/v1/organized-rides/{rideId}/route/gpx` exige autenticación, cuenta activa, membresía vigente, salida accesible y GPX existente en la ruta vinculada. No exige reserva previa. Puede entregar el archivo de una ruta no publicada, exclusivamente por el contexto autorizado de esa salida.

El backend resuelve la ruta asociada a la salida y aplica el mecanismo protegido y las cabeceras de API-183, manteniendo la membresía obligatoria también para administradores y sin aplicar la excepción de revisión directa de ruta. No permite seleccionar libremente otra ruta no publicada ni la incorpora al catálogo. La existencia de `rideId` por sí sola no demuestra accesibilidad: el contrato de acceso a la salida se concreta en API-B07. Un recurso inexistente o no accesible en el contexto autorizado mantiene `404`; las denegaciones de autenticación o membresía mantienen API-186.

## API-B06.6 · Integridad, trazabilidad y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-185 · Integridad y coordinación de operaciones

Las rutas publicadas o asociadas a salidas conservan un recorrido completo. Las características esenciales y el GPX se protegen cuando hay salidas no finalizadas con reservas confirmadas; la protección alcanza a gestores y administración general. Publicar, retirar, editar, cambiar puntos y sustituir GPX deben conservar autorización, responsabilidad y protección durante las operaciones concurrentes, con revalidación conforme al modelo y AT-21.

Publicación y transferencia confirman o revierten juntas; retirada y republicación respetan sus transiciones y la responsabilidad central irreversible. Se conservan asociaciones e históricos. Los archivos compartidos no se sobrescriben ni se eliminan mientras tengan referencias.

Se utilizan las transacciones y la conexión compartida ya previstas. El orden global de bloqueos de 5.4.11 sigue siendo una propuesta pendiente de validación; no se introduce un protocolo alternativo. PostgreSQL y Blob no forman una transacción distribuida automática: las cargas, temporales y recuperación de fallos externos se coordinan mediante API-B11 y 5.4.14, sin atribuir una garantía atómica inexistente sobre ambos sistemas.

### API-186 · Errores, auditoría y verificación

| Situación | Respuesta común |
| --- | --- |
| Identificadores de URL, parámetros o petición HTTP incorrectos | `400 Bad Request` |
| Ausencia de autenticación válida | `401 Unauthorized` |
| Autorización insuficiente, cuenta inactiva, CSRF inválido o falta de membresía cuando se exige | `403 Forbidden`, según API-B02 y la operación |
| Recurso inexistente o no accesible en el contexto autorizado | `404 Not Found`, sin revelar contenido privado ajeno |
| Estado incompatible, transición no permitida o protección del recurso | `409 Conflict` |
| Cuerpo interpretable con datos inválidos, incluidos identificadores del cuerpo, referencias o campos no admitidos | `422 Unprocessable Content` |

Se reutilizan RFC 9457, `application/problem+json`, las incidencias de API-21 y los códigos existentes de API-34, con JSON Pointer en los campos de cuerpo según API-35. No se inventan códigos o tipos de problema nuevos. Los fallos técnicos conservan API-36; las respuestas privadas y de descarga llevan `Cache-Control: no-store`. Las consultas privadas no exigen CSRF; todas las mutaciones lo exigen, incluidas las acciones sin cuerpo.

Cuando R12 exige trazabilidad administrativa, se inserta un único `operation_records` por actuación funcional completa según [5.4.13 del modelo](../05_modelo_de_datos.md#5413-auditoría-única-permisos-e-inmutabilidad). El contexto verificado aporta responsable, origen, principal y datos mínimos. Los servicios internos no duplican auditoría: en la primera publicación, publicar y transferir responsabilidad forman una sola actuación. Un fallo de auditoría obligatoria revierte la operación; un rechazo no registra una actuación completada. Se conserva la separación respecto al diagnóstico técnico de AT-20.

Los ejemplos, la matriz y los escenarios siguientes son documentación y preparación de verificación. Las pruebas de aplicación y las transacciones, almacenamiento, seguridad y concurrencia reales permanecen pendientes de implementación y ejecución conforme a AT-17.

### Ejemplos HTTP de API-B06.3–API-B06.6

La serie B06-C complementa los ejemplos anteriores sin renumerarlos. Son intercambios **ilustrativos, no ejecutados**, con datos, sesiones y tokens ficticios. Cada nota fija su precondición: los ejemplos no forman una ejecución continua. El gestor está asignado al establecimiento 1; el administrador tiene ámbito global y el miembro tiene cuenta y membresía activas salvo indicación contraria.

La ruta 12 conserva los datos de la ficha pública de B06.1 y procede del establecimiento 1, ya bajo gestión central. La ruta 20 representa distintos escenarios de una ruta local y su publicación; los puntos de los escenarios completos se consideran incorporados mediante API-170. La ruta 30 es de origen central. Los archivos 700/701 se presuponen cargados, validados y legítimamente asociables por API-B11; esa precondición no implementa su mecanismo. Los nombres de descarga y el XML son ficticios.

#### Ejemplo B06-C01 · Listado local con ruta transferida

El gestor consulta las rutas originadas en su local. La ruta 12 sigue visible por su origen, aunque su responsabilidad central impide editarla.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/1/routes HTTP/1.1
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
      "publicationStatus": "published",
      "originEstablishmentId": "1",
      "responsibleEstablishmentId": null
    },
    {
      "id": "20",
      "name": "Ruta local de prueba",
      "shortDescription": null,
      "geographicArea": "Sierra de prueba",
      "approximateDistanceKm": 45.5,
      "estimatedDurationMinutes": 90,
      "difficulty": "medium",
      "routeType": "linear",
      "offroadPercentage": 0,
      "hasGpx": false,
      "publicationStatus": "unpublished",
      "originEstablishmentId": "1",
      "responsibleEstablishmentId": "1"
    }
  ]
}
```

#### Ejemplo B06-C02 · Detalle local de una ruta central

La ruta 12 procede del local 1; consultar su detalle no restaura permisos de edición.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/1/routes/12 HTTP/1.1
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
  ],
  "publicationStatus": "published",
  "originEstablishmentId": "1",
  "responsibleEstablishmentId": null
}
```

#### Ejemplo B06-C03 · Alta local sin puntos

El backend asigna origen y responsabilidad al local autorizado y publicación unpublished; el cuerpo no impone esos valores.

Solicitud ilustrativa:

```http
POST /api/v1/establishments/1/routes HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "name": "Ruta local de prueba",
  "difficulty": "medium",
  "routeType": "linear",
  "geographicArea": "Sierra de prueba",
  "approximateDistanceKm": 45.5,
  "estimatedDurationMinutes": 90,
  "offroadPercentage": 0
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Location: /api/v1/establishments/1/routes/20

{
  "id": "20",
  "name": "Ruta local de prueba",
  "shortDescription": null,
  "geographicArea": "Sierra de prueba",
  "approximateDistanceKm": 45.5,
  "estimatedDurationMinutes": 90,
  "difficulty": "medium",
  "routeType": "linear",
  "offroadPercentage": 0,
  "hasGpx": false,
  "fullDescription": null,
  "points": [],
  "publicationStatus": "unpublished",
  "originEstablishmentId": "1",
  "responsibleEstablishmentId": "1"
}
```

#### Ejemplo B06-C04 · Edición local parcial

La ruta 20 sigue bajo responsabilidad del local 1 y no está protegida. Los campos omitidos y los puntos se conservan.

Solicitud ilustrativa:

```http
PATCH /api/v1/establishments/1/routes/20 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "fullDescription": "Descripción local revisada."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "20",
  "name": "Ruta local de prueba",
  "shortDescription": null,
  "geographicArea": "Sierra de prueba",
  "approximateDistanceKm": 45.5,
  "estimatedDurationMinutes": 90,
  "difficulty": "medium",
  "routeType": "linear",
  "offroadPercentage": 0,
  "hasGpx": false,
  "fullDescription": "Descripción local revisada.",
  "points": [],
  "publicationStatus": "unpublished",
  "originEstablishmentId": "1",
  "responsibleEstablishmentId": "1"
}
```

#### Ejemplo B06-C05 · Listado global de rutas

El administrador consulta rutas centrales, publicadas y locales, por nombre y con los tres metadatos administrativos.

Solicitud ilustrativa:

```http
GET /api/v1/admin/routes HTTP/1.1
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
      "id": "30",
      "name": "Ruta central de prueba",
      "shortDescription": null,
      "geographicArea": null,
      "approximateDistanceKm": null,
      "estimatedDurationMinutes": null,
      "difficulty": "easy",
      "routeType": "circular",
      "offroadPercentage": null,
      "hasGpx": false,
      "publicationStatus": "unpublished",
      "originEstablishmentId": null,
      "responsibleEstablishmentId": null
    },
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
      "publicationStatus": "published",
      "originEstablishmentId": "1",
      "responsibleEstablishmentId": null
    },
    {
      "id": "20",
      "name": "Ruta local de prueba",
      "shortDescription": null,
      "geographicArea": "Sierra de prueba",
      "approximateDistanceKm": 45.5,
      "estimatedDurationMinutes": 90,
      "difficulty": "medium",
      "routeType": "linear",
      "offroadPercentage": 0,
      "hasGpx": false,
      "publicationStatus": "unpublished",
      "originEstablishmentId": "1",
      "responsibleEstablishmentId": "1"
    }
  ]
}
```

#### Ejemplo B06-C06 · Detalle administrativo de un borrador central

El borrador 30 no exige un establecimiento ficticio y tiene points vacío.

Solicitud ilustrativa:

```http
GET /api/v1/admin/routes/30 HTTP/1.1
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
  "id": "30",
  "name": "Ruta central de prueba",
  "shortDescription": null,
  "geographicArea": null,
  "approximateDistanceKm": null,
  "estimatedDurationMinutes": null,
  "difficulty": "easy",
  "routeType": "circular",
  "offroadPercentage": null,
  "hasGpx": false,
  "fullDescription": null,
  "points": [],
  "publicationStatus": "unpublished",
  "originEstablishmentId": null,
  "responsibleEstablishmentId": null
}
```

#### Ejemplo B06-C07 · Alta central

Solo se envían los tres campos obligatorios de API-168; el backend crea responsabilidad central, origen null y estado unpublished.

Solicitud ilustrativa:

```http
POST /api/v1/admin/routes HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "name": "Ruta central de prueba",
  "difficulty": "easy",
  "routeType": "circular"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Location: /api/v1/admin/routes/30

{
  "id": "30",
  "name": "Ruta central de prueba",
  "shortDescription": null,
  "geographicArea": null,
  "approximateDistanceKm": null,
  "estimatedDurationMinutes": null,
  "difficulty": "easy",
  "routeType": "circular",
  "offroadPercentage": null,
  "hasGpx": false,
  "fullDescription": null,
  "points": [],
  "publicationStatus": "unpublished",
  "originEstablishmentId": null,
  "responsibleEstablishmentId": null
}
```

#### Ejemplo B06-C08 · Edición administrativa sin transferencia

El administrador edita una ruta local. La responsabilidad sigue siendo del establecimiento 1, porque esta edición no es una publicación.

Solicitud ilustrativa:

```http
PATCH /api/v1/admin/routes/20 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "shortDescription": "Revisión central sin transferencia."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "20",
  "name": "Ruta local de prueba",
  "shortDescription": "Revisión central sin transferencia.",
  "geographicArea": "Sierra de prueba",
  "approximateDistanceKm": 45.5,
  "estimatedDurationMinutes": 90,
  "difficulty": "medium",
  "routeType": "linear",
  "offroadPercentage": 0,
  "hasGpx": false,
  "fullDescription": null,
  "points": [],
  "publicationStatus": "unpublished",
  "originEstablishmentId": "1",
  "responsibleEstablishmentId": "1"
}
```

#### Ejemplo B06-C09 · Primera publicación y transferencia atómica

Escenario con ruta 20 local, recorrido completo y GPX previamente asociado. Publicar conserva origen, puntos y GPX y cambia conjuntamente estado y responsabilidad.

Solicitud ilustrativa:

```http
POST /api/v1/admin/routes/20/publish HTTP/1.1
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
  "id": "20",
  "name": "Ruta local de prueba",
  "shortDescription": null,
  "geographicArea": "Sierra de prueba",
  "approximateDistanceKm": 45.5,
  "estimatedDurationMinutes": 90,
  "difficulty": "medium",
  "routeType": "linear",
  "offroadPercentage": 0,
  "hasGpx": true,
  "fullDescription": null,
  "points": [
    {
      "id": "501",
      "sortOrder": 10,
      "role": "departure",
      "name": "Salida",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "id": "503",
      "sortOrder": 30,
      "role": "arrival",
      "name": "Llegada",
      "latitude": 40.48,
      "longitude": -3.73,
      "establishmentId": null
    }
  ],
  "publicationStatus": "published",
  "originEstablishmentId": "1",
  "responsibleEstablishmentId": null
}
```

#### Ejemplo B06-C10 · Retirada con datos e históricos conservados

La ruta 20 estaba publicada bajo gestión central. La retirada conserva el recorrido, el GPX y el origen, sin devolver responsabilidad al local.

Solicitud ilustrativa:

```http
POST /api/v1/admin/routes/20/withdraw HTTP/1.1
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
  "id": "20",
  "name": "Ruta local de prueba",
  "shortDescription": null,
  "geographicArea": "Sierra de prueba",
  "approximateDistanceKm": 45.5,
  "estimatedDurationMinutes": 90,
  "difficulty": "medium",
  "routeType": "linear",
  "offroadPercentage": 0,
  "hasGpx": true,
  "fullDescription": null,
  "points": [
    {
      "id": "501",
      "sortOrder": 10,
      "role": "departure",
      "name": "Salida",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "id": "503",
      "sortOrder": 30,
      "role": "arrival",
      "name": "Llegada",
      "latitude": 40.48,
      "longitude": -3.73,
      "establishmentId": null
    }
  ],
  "publicationStatus": "withdrawn",
  "originEstablishmentId": "1",
  "responsibleEstablishmentId": null
}
```

#### Ejemplo B06-C11 · Republicación

Escenario con la ruta 20 retirada y recorrido completo: vuelve a published y mantiene responsabilidad central.

Solicitud ilustrativa:

```http
POST /api/v1/admin/routes/20/publish HTTP/1.1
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
  "id": "20",
  "name": "Ruta local de prueba",
  "shortDescription": null,
  "geographicArea": "Sierra de prueba",
  "approximateDistanceKm": 45.5,
  "estimatedDurationMinutes": 90,
  "difficulty": "medium",
  "routeType": "linear",
  "offroadPercentage": 0,
  "hasGpx": true,
  "fullDescription": null,
  "points": [
    {
      "id": "501",
      "sortOrder": 10,
      "role": "departure",
      "name": "Salida",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "id": "503",
      "sortOrder": 30,
      "role": "arrival",
      "name": "Llegada",
      "latitude": 40.48,
      "longitude": -3.73,
      "establishmentId": null
    }
  ],
  "publicationStatus": "published",
  "originEstablishmentId": "1",
  "responsibleEstablishmentId": null
}
```

#### Ejemplo B06-C12 · Incorporación de GPX por el gestor

La ruta 20 sigue siendo local, tiene un recorrido completo y no está protegida. El archivo 700 cumple la precondición de API-B11.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/gpx HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "fileId": "700"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "20",
  "name": "Ruta local de prueba",
  "shortDescription": null,
  "geographicArea": "Sierra de prueba",
  "approximateDistanceKm": 45.5,
  "estimatedDurationMinutes": 90,
  "difficulty": "medium",
  "routeType": "linear",
  "offroadPercentage": 0,
  "hasGpx": true,
  "fullDescription": null,
  "points": [
    {
      "id": "501",
      "sortOrder": 10,
      "role": "departure",
      "name": "Salida",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "id": "503",
      "sortOrder": 30,
      "role": "arrival",
      "name": "Llegada",
      "latitude": 40.48,
      "longitude": -3.73,
      "establishmentId": null
    }
  ],
  "publicationStatus": "unpublished",
  "originEstablishmentId": "1",
  "responsibleEstablishmentId": "1"
}
```

#### Ejemplo B06-C13 · Sustitución de GPX compartido desde central

La ruta 20 está publicada y no protegida. Se asocia el archivo 701 sin sobrescribir el 700, que sigue referenciado por otra ruta. hasGpx permanece true; la respuesta no revela fileId.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/gpx HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "fileId": "701"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "20",
  "name": "Ruta local de prueba",
  "shortDescription": null,
  "geographicArea": "Sierra de prueba",
  "approximateDistanceKm": 45.5,
  "estimatedDurationMinutes": 90,
  "difficulty": "medium",
  "routeType": "linear",
  "offroadPercentage": 0,
  "hasGpx": true,
  "fullDescription": null,
  "points": [
    {
      "id": "501",
      "sortOrder": 10,
      "role": "departure",
      "name": "Salida",
      "latitude": 40.418,
      "longitude": -3.705,
      "establishmentId": "1"
    },
    {
      "id": "503",
      "sortOrder": 30,
      "role": "arrival",
      "name": "Llegada",
      "latitude": 40.48,
      "longitude": -3.73,
      "establishmentId": null
    }
  ],
  "publicationStatus": "published",
  "originEstablishmentId": "1",
  "responsibleEstablishmentId": null
}
```

#### Ejemplo B06-C14 · Descarga desde ruta publicada

El miembro activo descarga el GPX de la ruta 12 publicada, sin exigir una reserva. El backend entrega bytes después de autorizar; no entrega un localizador de Blob.

Solicitud ilustrativa:

```http
GET /api/v1/routes/12/gpx HTTP/1.1
Host: example.com
Accept: application/gpx+xml, application/problem+json
Cookie: __Host-caferacer.sid=sid-miembro-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/gpx+xml
Cache-Control: no-store
Content-Disposition: attachment; filename="route-12.gpx"

<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="CafeRacer (ejemplo)" xmlns="http://www.topografix.com/GPX/1/1">
  <rte>
    <name>Ruta del bosque</name>
    <rtept lat="40.418" lon="-3.705"/>
    <rtept lat="40.48" lon="-3.73"/>
  </rte>
</gpx>
```

**Variante de revisión administrativa aprobada en API-B13:** el administrador general tiene sesión y cuenta activas, sin membresía. La ruta 21 todavía está `unpublished` y ya tiene GPX asociado. Puede revisarlo antes de publicar:

```http
GET /api/v1/routes/21/gpx HTTP/1.1
Host: example.com
Accept: application/gpx+xml, application/problem+json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
```

Devuelve `200 OK` con los bytes GPX y las mismas cabeceras `application/gpx+xml`, `attachment` seguro y `no-store` del ejemplo anterior. La misma autorización administrativa se aplica a `published` y `withdrawn`; ruta inexistente o sin GPX produce `404`. Un gestor sin membresía recibe `403` y un miembro ordinario no obtiene esta ruta privada por el GET directo (`404`). El administrador sin membresía sigue recibiendo `403` si solicita el archivo mediante el endpoint de salida de API-184. Son resultados ilustrativos, no ejecutados.

#### Ejemplo B06-C15 · Descarga contextual de una ruta no publicada

La salida 40 es accesible al miembro según el contexto autorizado definido en B07; está vinculada a la ruta 21 no publicada con GPX. No se requiere reserva ni se publica la ruta.

Solicitud ilustrativa:

```http
GET /api/v1/organized-rides/40/route/gpx HTTP/1.1
Host: example.com
Accept: application/gpx+xml, application/problem+json
Cookie: __Host-caferacer.sid=sid-miembro-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/gpx+xml
Cache-Control: no-store
Content-Disposition: attachment; filename="route-21.gpx"

<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="CafeRacer (ejemplo)" xmlns="http://www.topografix.com/GPX/1/1">
  <rte>
    <name>Ruta no publicada</name>
    <rtept lat="40.418" lon="-3.705"/>
    <rtept lat="40.48" lon="-3.73"/>
  </rte>
</gpx>
```

#### Ejemplo B06-C16 · Pérdida del permiso local de edición

El gestor del local 1 intenta editar la ruta 12 ya transferida. El origen conservado no autoriza la mutación.

Solicitud ilustrativa:

```http
PATCH /api/v1/establishments/1/routes/12 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "name": "Cambio no autorizado"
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
  "detail": "No tienes permiso para modificar esta ruta."
}
```

#### Ejemplo B06-C17 · Ruta privada ajena al origen consultado

El gestor está autorizado para el local 1, pero la ruta 90 no pertenece a ese origen. No se revela dónde está ni quién la gestiona.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/1/routes/90 HTTP/1.1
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
  "title": "Recurso no disponible",
  "status": 404,
  "detail": "Ruta no disponible."
}
```

#### Ejemplo B06-C18 · Publicación incompleta

La ruta 30 es un borrador válido para guardar, pero carece de recorrido completo. La acción sin cuerpo produce conflicto de estado y no publica ni transfiere.

Solicitud ilustrativa:

```http
POST /api/v1/admin/routes/30/publish HTTP/1.1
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
  "detail": "La ruta no reúne las condiciones necesarias para publicarse."
}
```

#### Ejemplo B06-C19 · Publicación ya aplicada

La ruta 20 ya está published. El rechazo no genera otra publicación, transferencia o auditoría completada.

Solicitud ilustrativa:

```http
POST /api/v1/admin/routes/20/publish HTTP/1.1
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
  "detail": "La ruta ya está publicada."
}
```

#### Ejemplo B06-C20 · GPX protegido por reservas

La ruta 20 está vinculada a una salida no finalizada con reservas confirmadas. El administrador tampoco puede cambiar su asociación de GPX.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/gpx HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "fileId": "701"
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
  "detail": "El GPX está protegido por una salida no finalizada con reservas confirmadas."
}
```

#### Ejemplo B06-C21 · fileId con tipo incorrecto

El cuerpo interpreta un número donde se exige string decimal BIGINT; se rechaza sin intentar asociar el archivo.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/gpx HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "fileId": 700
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
  "detail": "fileId debe ser una cadena decimal BIGINT.",
  "errors": [
    {
      "source": "body",
      "field": "/fileId",
      "code": "invalid_type",
      "detail": "fileId debe ser una cadena decimal BIGINT."
    }
  ]
}
```

#### Ejemplo B06-C22 · Identificador existente sin legitimidad de asociación

Escenario de denegación de autorización de API-B11: conocer el id 999 no concede permiso para utilizar ese archivo. El mecanismo seguro de vinculación está definido en B11 y pendiente de implementación y pruebas.

Solicitud ilustrativa:

```http
PUT /api/v1/routes/20/gpx HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "fileId": "999"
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
  "detail": "No tienes autorización para utilizar el archivo indicado."
}
```

#### Ejemplo B06-C23 · Descarga sin sesión

Una petición anónima no recibe el GPX.

Solicitud ilustrativa:

```http
GET /api/v1/routes/12/gpx HTTP/1.1
Host: example.com
Accept: application/gpx+xml, application/problem+json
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

#### Ejemplo B06-C24 · Descarga sin membresía vigente

La cuenta está autenticada y activa, pero no tiene membresía vigente y no es administrador general. Un gestor, aunque administre la ruta, mantiene este rechazo; la revisión administrativa directa de API-183 constituye la única excepción aprobada.

Solicitud ilustrativa:

```http
GET /api/v1/routes/12/gpx HTTP/1.1
Host: example.com
Accept: application/gpx+xml, application/problem+json
Cookie: __Host-caferacer.sid=sid-usuario-ilustrativa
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
  "detail": "Se requiere una membresía vigente para esta descarga."
}
```

#### Ejemplo B06-C25 · Ruta no publicada fuera del contexto autorizado

El miembro, sin rol de administrador general, conoce la ruta 21 no publicada, pero intenta descargarla por la ruta general de GPX. El acceso contextual de la salida 40 no habilita esta URL.

Solicitud ilustrativa:

```http
GET /api/v1/routes/21/gpx HTTP/1.1
Host: example.com
Accept: application/gpx+xml, application/problem+json
Cookie: __Host-caferacer.sid=sid-miembro-ilustrativa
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
  "detail": "Recurso no disponible."
}
```

#### Ejemplo B06-C26 · Acción administrativa sin CSRF

Existe sesión administrativa válida, pero falta el token de la mutación; no se llega a publicar la ruta.

Solicitud ilustrativa:

```http
POST /api/v1/admin/routes/20/publish HTTP/1.1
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

### Matriz de trazabilidad integral de API-B06

Las filas relacionan las dieciséis operaciones del bloque con [R06 del RFTP](../03_requisitos_rftp.md#r06--rutas-para-motos), casos de uso, actores e interfaces existentes. Las pruebas son cobertura **prevista**, no ejecución acreditada. Se conservan las matrices y escenarios de API-B06.1/API-B06.2; las comprobaciones adicionales de HTTP, seguridad y concurrencia se prepararán conforme a AT-17/AT-21.

| Operación | Decisiones | Referencia funcional e interfaz | Actor y condición | Tareas y pruebas existentes relacionadas |
| --- | --- | --- | --- | --- |
| `GET /api/v1/routes` | API-162/API-163/API-166/API-167 | R06F02; CU-03; IF-04 | Público; solo published | R06F02T01P01/R06F02T01P02 y R06F02T02P01/R06F02T02P04 |
| `GET /api/v1/routes/{id}` | API-162–API-165/API-167 | R06F01/R06F02; CU-03; IF-05 | Público; ficha published con puntos ordenados | R06F02T01P03/R06F02T01P04 y R06F02T03P01–R06F02T03P03 |
| `GET /api/v1/establishments/{establishmentId}/routes` | API-173/API-176/API-177 | R06F03; CU-19; IF-22 | Gestor asignado o administrador; origen del local, incluidas transferidas | R06F03T04P01/R06F03T04P04 y R06F03T03P03 como base de pérdida de edición |
| `GET /api/v1/establishments/{establishmentId}/routes/{routeId}` | API-173/API-176/API-177 | R06F03; CU-19; IF-22 | Ámbito local autorizado y origen coincidente | R06F03T01P03/R06F03T04P04; representación HTTP por verificar |
| `POST /api/v1/establishments/{establishmentId}/routes` | API-168/API-174/API-176 | R06F03; CU-19; IF-22 | Gestor autorizado del local y CSRF | R06F03T01P01–R06F03T01P04 y R06F03T04P02 |
| `PATCH /api/v1/establishments/{establishmentId}/routes/{routeId}` | API-168/API-172/API-175/API-176 | R06F03; CU-19; IF-22 | Responsabilidad local vigente, ámbito del gestor y CSRF | R06F03T02P01–R06F03T02P06 y R06F03T04P03 |
| `PUT /api/v1/routes/{id}/points` | API-169–API-172/API-176/API-178 | R06F01/R06F03/R06F04; CU-19/CU-27; IF-22/IF-30 | Gestor con responsabilidad vigente o administrador; CSRF y protección común | R06F01T02P01–R06F01T02P06, R06F03T02P02 y R06F04T02P05 |
| `GET /api/v1/admin/routes` | API-177 | R06F04; CU-27; IF-30 | Administrador general; todas las rutas | R06F04T01P01–R06F04T01P04 |
| `GET /api/v1/admin/routes/{id}` | API-177 | R06F04; CU-27; IF-30 | Administrador general; sin filtro de publicación | R06F04T01P02/R06F04T01P03; detalle HTTP por verificar |
| `POST /api/v1/admin/routes` | API-168/API-178 | R06F04; CU-27; IF-30 | Administrador general activo y CSRF | R06F04T02P01 |
| `PATCH /api/v1/admin/routes/{id}` | API-168/API-172/API-178 | R06F04; CU-27; IF-30 | Administrador y CSRF; conserva responsabilidad salvo publicación | R06F04T02P02–R06F04T02P05 |
| `POST /api/v1/admin/routes/{id}/publish` | API-171/API-179/API-180 | R06F04; CU-27; IF-30 | Administrador y CSRF; datos y recorrido completos | R06F04T03P01–R06F04T03P06 y R06F04T04P05 |
| `POST /api/v1/admin/routes/{id}/withdraw` | API-179/API-180 | R06F04/R06F06; CU-27; IF-30 | Administrador y CSRF; estado published | R06F04T04P01–R06F04T04P04 y R06F06T03P01–R06F06T03P03 |
| `PUT /api/v1/routes/{id}/gpx` | API-172/API-181/API-182 | R06F05; CU-19/CU-27; IF-22/IF-30 | Gestor responsable o administrador; CSRF y archivo legítimamente asociable | R06F05T01P01–R06F05T01P06, R06F05T02P01–R06F05T02P04 y R06F05T05P01 |
| `GET /api/v1/routes/{id}/gpx` | API-183/API-186 | R06F05; CU-15/CU-27; IF-05/IF-30 | Acceso ordinario con membresía y ruta publicada; revisión directa por administrador activo sin membresía y en cualquier publicación | R06F05T03P01–R06F05T03P05 y R06F05T05P02–R06F05T05P05; comprobar además la excepción administrativa aprobada en estas tareas existentes |
| `GET /api/v1/organized-rides/{rideId}/route/gpx` | API-184/API-186 | R06F05/R06F06; CU-15; IF-08 | Cuenta y membresía activas; salida accesible con GPX; sin reserva previa | R06F05T04P01–R06F05T04P04 y R06F06T02P04 |

R12F02T01P05 relaciona la modificación de rutas con su recurso y responsable; R12F04T01P02/R12F04T01P03/R12F04T01P07 sustentan reversión y auditoría única. La matriz no declara implementadas las pruebas ni completos los requisitos de otros bloques. Las imágenes de IF-04/IF-05 y de gestión conservan API-B11; el acceso y la asociación de salidas mantienen API-B07 y las reservas API-B09.

### Escenarios de verificación integral previstos de API-B06

Todos están **PENDIENTES DE IMPLEMENTACIÓN Y EJECUCIÓN**. Se mantienen los escenarios anteriores y se añaden los siguientes criterios conjuntos, sin nuevos identificadores de prueba RFTP:

| Escenario y resultado previsto | Base y comprobación pendiente |
| --- | --- |
| Resumen público de diez propiedades y detalle de doce; gestión de trece/quince y puntos de siete, con BIGINT como strings, números y null correctos | API-163/API-164/API-165/API-177; comprobar que las consultas públicas no reciben los tres campos administrativos |
| Orden por nombre sin distinguir mayúsculas, desempate numérico por id, vacíos y rechazo de búsqueda, filtros, sort o paginación no admitidos | API-166/API-173/API-177; comprobaciones HTTP sobre los listados públicos, locales y centrales |
| Consulta local por origen incluye transferidas y excluye rutas privadas de otro origen o de origen central null | R06F03T04P01/R06F03T04P04; ejemplos B06-C01/B06-C02/B06-C17; verificar también administrador en consultas locales |
| Alta local asigna estado, origen y responsabilidad desde el contexto; alta central permite origen null y gestión central desde el principio | R06F03T01P01/R06F03T01P02 y R06F04T02P01; ejemplos B06-C03/B06-C07 |
| Cuerpos de alta y PATCH rechazan publicación, origen, responsabilidad, points, archivos y otras propiedades ajenas; opcionales null y omitidos conservan su semántica | API-168/API-174/API-175/API-178; validación estricta de API-32 y errores 422 |
| Edición administrativa de una ruta local conserva responsabilidad; PATCH omitidos y datos descriptivos no alteran puntos o GPX | R06F04T02P02 y R06F03T02P01; ejemplos B06-C04/B06-C08 |
| PUT de puntos conserva identidad, omite los retirados, asigna ids a nuevos y mantiene las reglas de completitud | API-170/API-171; reutilizar los nueve ejemplos B06-2 y los escenarios de API-B06.2 |
| Primera publicación cambia estado y responsabilidad juntos y conserva origen, puntos, GPX e históricos | R06F04T03P04/R06F04T03P05 y modelo 5.4.6; ejemplo B06-C09 |
| Tras la transferencia, el gestor consulta pero no edita datos, puntos o GPX; retirada y republicación no recuperan permisos | R06F03T03P03/R06F03T03P04 y R06F05T02P03; ejemplos B06-C02/B06-C16 |
| Publicar una ruta incompleta, publicar ya published o retirar un estado distinto de published produce 409 sin cambios | API-179; ejemplos B06-C18/B06-C19 y verificación adicional de withdraw |
| Propuesta inválida de puntos produce 422, mientras publicación sin cuerpo sobre recorrido incompleto produce 409 | API-170/API-179/API-22; distinguir los ejemplos B06-2-03 y B06-C18 |
| Retirada conserva asociaciones y GPX; republicación mantiene responsabilidad central sin devolverla al origen | R06F04T04P01–R06F04T04P05 y R06F06T03P01–R06F06T03P03; ejemplos B06-C10/B06-C11 |
| Puntos, características esenciales y GPX se protegen para ambos roles ante salidas no finalizadas con reservas confirmadas; descripciones mantienen sus reglas | R06F03T02P05/R06F03T02P06, R06F04T02P05 y R06F05T01P06/R06F05T02P04; ejemplo B06-C20 |
| Asociar GPX exige archivo válido y legitimidad de vinculación; un id existente o una extensión no bastan | R06F05T01P02 y API-182; ejemplos B06-C21/B06-C22; bytes, límites y mecanismo por verificar con B11 |
| Sustituir GPX compartido cambia solo la asociación y conserva bytes y referencias anteriores, sin retirada específica ni sobrescritura | Modelo 5.4.14 y R06F05T02P01/R06F05T02P02; ejemplos B06-C12/B06-C13 |
| Descarga ordinaria exige sesión, cuenta activa, membresía y contexto; revisión directa por administrador activo permite cualquier publicación sin membresía; API-184 conserva membresía para todos | R06F05T03P01–R06F05T03P05; ejemplos B06-C14/B06-C23/B06-C24 |
| La descarga autorizada desde ruta publicada o salida accesible no exige una reserva | API-183/API-184 y CU-15; ejemplos B06-C14/B06-C15; comprobación funcional prevista, sin inventar una reserva obligatoria |
| En acceso ordinario, una ruta no publicada se descarga solo por su salida accesible; la revisión administrativa directa conserva la excepción de API-183 | R06F05T04P01–R06F05T04P04 y R06F06T02P04; ejemplos B06-C15/B06-C25 |
| Manipular rideId o usar salida inexistente/no accesible no revela el archivo de otra ruta; la elegibilidad exacta se define en B07 | API-184; contexto autorizado y 404 por verificar con los contratos de salidas |
| Ruta publicada sin GPX mantiene su ficha consultable, hasGpx false y ausencia de descarga disponible | R06F05T05P04 y API-183; comprobar 404 de descarga sin convertirlo en error de ficha |
| Entrega 200 de bytes GPX con tipo, attachment y no-store; errores RFC 9457 sin localizadores, URLs permanentes o credenciales | API-183/API-186; comprobar cabeceras y contenido reales con almacenamiento privado; el XML ilustrativo no valida seguridad del parser |
| Sesión y cuenta activas, rol/asignación vigente, CSRF y origen se verifican antes de mutaciones; consultas GET no exigen CSRF | API-B02 y API-176/API-186; ejemplo B06-C26 y escenarios de cuenta desactivada o permisos cambiados |
| Publicación concurrente con edición local, PUT de puntos o GPX no permite confirmar una escritura del gestor tras perder responsabilidad | API-180/API-185 y AT-21; conexiones PostgreSQL independientes y revalidaciones efectivas |
| Modificación concurrente con nuevas reservas o cambios de asociación conserva la protección y el recorrido completo | Modelo 5.4.6 y AT-21; no dar por probado el orden global propuesto |
| Sustitución o limpieza concurrente de archivos compartidos no rompe referencias; fallos entre Blob y PostgreSQL conservan recuperación técnica | Modelo 5.4.14, AT-10 y API-B11; verificar temporales y fallos reales, sin asumir atomicidad distribuida |
| Publicar y transferir forman una sola actuación auditada; fallo de auditoría obligatoria revierte todo y los rechazos no registran éxitos | R12F02T01P05 y R12F04T01P02/R12F04T01P03/R12F04T01P07; PostgreSQL real y mecanismo común |
| Resultado incierto o respuesta perdida no implica fallo de la actuación ni autoriza repeticiones indiscriminadas | AT-21 y API-186; verificación de estado y recuperación con mecanismos existentes, sin nuevas claves universales |

### Dependencias posteriores de API-B06

| Dependencia | Concreción o evidencia pendiente |
| --- | --- |
| API-B07 | Criterios HTTP de salida accesible, gestión de sus asociaciones y contexto de descarga de API-184; no abre el catálogo general de rutas privadas |
| API-B09 | Contratos completos de reservas y coordinación de confirmaciones con protección del recorrido |
| API-B11 | Carga común, tamaños, formatos y parser, legitimidad y mecanismo seguro de vinculación de fileId, entrega privada, temporales, sustituciones y limpieza de archivos |
| API-B12 | Consultas de trazabilidad y resumen; el registro obligatorio común y único ya forma parte de las actuaciones definidas |
| Implementación, AT-17/AT-21 y despliegue | Materializar permisos, sesiones, validaciones, SQL, auditoría, almacenamiento y entrega; validar bloqueos, reintentos y fallos; preparar datos y ejecutar pruebas con PostgreSQL 18, HTTP y navegador según corresponda |

### Resultado de la revisión integral de API-B06

**Fecha de revisión documental:** 03/11/2026.

**Resultado:** API-B06 y sus seis apartados quedan **DEFINIDOS DOCUMENTALMENTE**, con API-162–API-186 confirmadas. La revisión conserva las decisiones anteriores y delimita las dependencias de otros bloques sin atribuirles contratos no aprobados.

| Ámbito revisado | Coherencia documental comprobada |
| --- | --- |
| API-B06.1 | Consulta pública solo de published; resumen y detalle exactos, puntos ordenados y sin permiso de descarga implícito |
| API-B06.2 | Datos comunes y PUT completo de puntos; identidad, nulabilidad, integridad y protección conservadas; acceso remitido a los apartados ya desarrollados |
| API-B06.3 | Consulta por origen, visibilidad de transferidas y edición local ligada a responsabilidad vigente; no se confunde procedencia con permiso |
| API-B06.4 | Gestión central, transiciones explícitas, 409 de publicación incompleta y transferencia irreversible atómica; edición administrativa no transfiere por sí sola |
| API-B06.5 | GPX asociado mediante fileId validado y legítimo; bytes privados, archivos compartidos y descargas exclusivas con dos contextos autorizados y sin reserva previa |
| API-B06.6 | Coordinación AT-21 y auditoría única de R12, matriz y escenarios previstos; sin tablas, estados o mecanismos paralelos |
| Representaciones y errores | RouteSummary/RouteDetail y ampliaciones ManagedRouteSummary/ManagedRouteDetail coherentes; BIGINT, null, números, estados y 400/401/403/404/409/422 diferenciados por operación |
| Alcance y dependencias | Acceso de salidas, reservas, archivos y consultas de auditoría delimitados en B07/B09/B11/B12; no impiden cerrar los contratos de responsabilidad de B06 expresamente aprobados |
| Estado real de ejecución | Coherencia documental comprobada; funcionalidad, infraestructura, transacciones y pruebas de aplicación todavía no implementadas ni probadas |

No se detectan contradicciones funcionales que impidan el cierre documental del bloque. Los ejemplos JSON y GPX/XML son ilustrativos; su revisión sintáctica y de contratos no acredita respuestas reales, conformidad completa de archivos, autorización efectiva o pruebas ejecutadas. La elección técnica de bibliotecas, el protocolo global de bloqueos y el almacenamiento continúan sujetos a implementación y verificación.

**Estado general tras el cierre:** API-B01–API-B06 DEFINIDOS DOCUMENTALMENTE; API-B07–API-B13 PENDIENTES; API-01–API-186 CONFIRMADAS. Implementación, despliegue y pruebas PENDIENTES.

**Revisión posterior de API-B13 — 03/11/2026:** API-183 incorpora la revisión administrativa directa de GPX antes de publicar. Las condiciones ordinarias y API-184 se conservan; las comprobaciones documentales posteriores figuran en [el cierre transversal](b13_revision_y_cierre.md). El resultado de cierre anterior conserva su contexto histórico.

## Estado de implementación al cierre de I03.2

API-162–API-167 están implementadas y verificadas localmente en `cc728c1`: listado y detalle públicos con representaciones `RouteSummary` y `RouteDetail`, puntos ordenados, identificadores BIGINT como cadenas, validación, visibilidad y errores del contrato. IF-04/IF-05 utilizan estas consultas; `0888677` corrige su conservación ante la resolución de sesión anónima. La [bitácora](../10_bitacora_de_desarrollo.md#i032--cierre-local-del-catálogo-y-fichas-públicas-de-rutas) reúne las evidencias separadas y sus límites.

En aquel cierre permanecían pendientes la gestión, edición, publicación y retirada, las imágenes y la descarga de GPX; la gestión se implementó posteriormente en I03.6. `hasGpx` informa de la asociación sin ofrecer descarga. Este alcance no completa API-B06 ni acredita despliegue productivo o accesibilidad global.

## Estado de implementación al cierre local de I03.6

API-B06.1 se verificó previamente en I03.2. API-B06.2–B06.4 incorporan en `c77a0aa` las consultas y gestión local y administrativa, sustitución completa de puntos, publicación, retirada y transferencia; IF-22 e IF-30 se incorporan en `6d379c3` y `76974ef`. La [bitácora](../10_bitacora_de_desarrollo.md#i036--cierre-local-de-gestión-de-rutas) distingue las ejecuciones y su alcance.

API-B06.5 permanece pendiente: asociación, sustitución y descarga protegida de GPX dependen de API-B11; también quedan pendientes las imágenes. En API-B06.6 se verificaron parcialmente auditoría y garantías transaccionales, sin completar la coordinación con futuras confirmaciones y cambios de asociación de salidas ni la validación global de AT-21. No se acredita despliegue de estas operaciones ni accesibilidad global y no se declara completo API-B06.

## Estado de implementación al cierre local de I06.1

Imágenes y GPX se incorporan posteriormente en el [cierre local de I06.1](../10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx), con gestión y consulta React, asociación y sustitución GPX y descargas autorizadas desde rutas y salidas. La bitácora distingue las pruebas automatizadas, las comprobaciones manuales comunicadas de Development y los límites pendientes; este estado posterior no amplía las evidencias de I03.2/I03.6 ni acredita Production o AT-21 global.
