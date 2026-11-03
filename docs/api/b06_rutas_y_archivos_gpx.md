# API-B06 · Rutas y archivos GPX

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Seguimiento de API-B06](../09_contratos_api.md#48-seguimiento-interno-de-api-b06) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

## Índice del bloque

- [API-B06.1 · Consultas públicas de rutas](#api-b061--consultas-públicas-de-rutas)

**Estado documental del bloque:** EN DEFINICIÓN.

API-162–API-167 están CONFIRMADAS y definen documentalmente API-B06.1. API-B06.2–API-B06.6 permanecen PENDIENTES según el seguimiento del documento principal. La implementación y las pruebas siguen pendientes.

El alcance de este apartado corresponde a [R06F01](../03_requisitos_rftp.md#r06f01--información-y-estructura-de-las-rutas), [R06F02](../03_requisitos_rftp.md#r06f02--catálogo-público-de-rutas), [CU-03](../04_casos_de_uso.md#cu-03--consultar-catálogo-y-fichas-de-rutas) e IF-04/IF-05. Se aplican los permisos de consulta pública de `02`, el modelo de rutas y puntos de `05`, AT-07/AT-08 y las convenciones de API-B01.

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

**Resultado documental:** API-B06.1 está DEFINIDO DOCUMENTALMENTE con API-162–API-167. API-B06 permanece EN DEFINICIÓN, con API-B06.2–API-B06.6 PENDIENTES. Implementación y pruebas PENDIENTES.
