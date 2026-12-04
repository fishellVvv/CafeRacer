# API-B11 · Archivos e imágenes

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Seguimiento de API-B11](../09_contratos_api.md#413-seguimiento-interno-de-api-b11) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

**Estado documental del bloque:** DEFINIDO DOCUMENTALMENTE. API-259–API-276 están CONFIRMADAS. El [cierre local de I06.1](#estado-de-implementación-al-cierre-local-de-i061) registra implementación y pruebas con sus límites; la verificación íntegra del bloque y Production permanecen pendientes.

## Índice del bloque

- [API-B11.1 · Tipos de archivo, formatos y validación](#api-b111--tipos-de-archivo-formatos-y-validación)
- [API-B11.2 · Carga privada y legitimidad](#api-b112--carga-privada-y-legitimidad)
- [API-B11.3 · Asociaciones y galerías de imágenes](#api-b113--asociaciones-y-galerías-de-imágenes)
- [API-B11.4 · Entrega controlada de imágenes y GPX](#api-b114--entrega-controlada-de-imágenes-y-gpx)
- [API-B11.5 · Sustitución, reutilización y limpieza](#api-b115--sustitución-reutilización-y-limpieza)
- [API-B11.6 · Seguridad, concurrencia, auditoría y cierre](#api-b116--seguridad-concurrencia-auditoría-y-cierre)

## Convenciones y ámbito compartidos

Se reutilizan B01/B02: identificadores BIGINT como strings decimales válidos, JSON estricto con Zod, objetos directos, colecciones bajo `items` y errores RFC 9457. Los cuerpos se validan sin conversiones indiscriminadas; los errores de cuerpo utilizan códigos de API-34 y JSON Pointer. La carga usa multipart; las entregas devuelven bytes con MIME validado. No se añaden campos de imágenes a los DTO anteriores ni endpoints de descarga GPX por `fileId`.

Cargar y modificar asociaciones exige sesión, cuenta activa, autorización vigente y CSRF con comprobación de origen. La gestión de archivos no requiere membresía. La descarga ordinaria de GPX y toda descarga desde salidas la exigen; la revisión directa de ruta por administrador general activo mantiene la excepción de API-183/API-270. Las respuestas privadas y las entregas de contenido usan `Cache-Control: no-store`; las consultas no requieren CSRF. Los comprobantes solo se entregan al actor autorizado y no se incluyen en galerías, respuestas públicas, logs o auditoría.

Se relacionan R05–R08/R11/R12, CU-15/CU-16/CU-17/CU-18/CU-19/CU-23/CU-27/CU-28 y sus interfaces. Se conservan los permisos y representaciones de B05/B06/B07/B10, AT-10/AT-11/AT-18 y los [metadatos de `files`](../05_modelo_de_datos.md#5117-files). La concreción del comprobante GPX figura en API-275, con el cuerpo de API-181 intacto.

## API-B11.1 · Tipos de archivo, formatos y validación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-259 · Representación y persistencia de archivos

Se reutiliza exclusivamente `files`, con tipos `image` y `gpx`. `fileId` corresponde a `fil_id`, según API-05/API-19. Las cargas nuevas de imagen almacenan dos objetos privados bajo el mismo identificador lógico. Las columnas existentes describen el WebP grande y las cuatro columnas de miniatura se ajustan al [modelo físico](../05_modelo_de_datos.md#5117-files). Las imágenes anteriores y los GPX conservan su único objeto y dejan nulos los campos de miniatura.

Los localizadores son internos, opacos, únicos, generados por el backend e independientes del nombre original. Las asociaciones de galería siguen utilizando únicamente `fileId`.

### API-260 · Formatos y límites

| Tipo | Formatos admitidos | Máximo de bytes del archivo |
| --- | --- | --- |
| `image` | JPEG, PNG y WebP | 4 MiB = 4 194 304 bytes |
| `gpx` | GPX 1.0 y 1.1 | 4 MiB = 4 194 304 bytes |

No se admiten SVG, GIF animado, HEIC ni otros formatos ajenos a la tabla. El límite de entrada admite exactamente 4 MiB. Un archivo entrante superior produce `413`. Cada versión WebP generada admite también hasta 4 MiB. Si una salida supera ese máximo se devuelve `422` antes de almacenar bytes, manteniendo la calidad establecida.

El tamaño del archivo no equivale al tamaño total de multipart: la implementación debe considerar cabeceras, campos y límites efectivos de Vercel Functions según AT-11. No se garantiza que toda carga dentro del máximo de archivo sea admitida por la plataforma en cualquier configuración; su configuración y comprobación permanecen pendientes.

### API-261 · Validación efectiva

Extensión, MIME declarado y nombre no acreditan contenido válido. En imágenes se comprueba el formato real mediante decodificación, MIME coherente y dimensiones. En GPX se utiliza parser XML seguro, sin resolución de entidades externas, verificando documento válido y versión 1.0 o 1.1.

Un formato no admitido produce `415` y el contenido inválido de un formato admitido produce `422`. Sharp decodifica una sola imagen de hasta 16 millones de píxeles y aplica su orientación EXIF antes de generar la versión grande (lado mayor de hasta 1920 px y calidad 80) y la miniatura (hasta 640 px y calidad 75). Conserva proporción y transparencia, sin ampliar ni recortar, y elimina metadatos como EXIF de localización. Los metadatos registrados describen los bytes realmente generados. Solo se suben las dos salidas. Se conservan [5.3.15 del modelo](../05_modelo_de_datos.md#5315-metadatos-localización-y-validación-de-archivos) y AT-10.

## API-B11.2 · Carga privada y legitimidad

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-262 · Endpoint de carga

`POST /api/v1/files/uploads` recibe `multipart/form-data` con exactamente estos campos:

| Campo | Contenido |
| --- | --- |
| `file` | Un archivo binario |
| `kind` | `image` o `gpx` |
| `targetType` | `establishment`, `route`, `event`, `ride` o `merchandise` |
| `targetId` | Identificador BIGINT del destino, como string decimal |

`kind=gpx` solo admite `targetType=route`; las imágenes pueden destinarse a los cinco tipos. El recurso debe existir y el actor debe poder gestionarlo antes de subir. El backend controla autenticación, autorización, límites, validación y almacenamiento; no se añade una subida directa navegador–Blob.

La carga no publica ni asocia automáticamente. Para crear contenidos con imágenes se prioriza guardar y validar datos previos, obtener el identificador y subir en la etapa final, aprovechando las operaciones existentes y los borradores de merchandising. No se crean tablas de progreso ni se impone un asistente a todas las ediciones.

### API-263 · Autorización y comprobante

Se exigen sesión, cuenta activa, permisos actuales sobre el destino y CSRF. La respuesta entrega un comprobante temporal firmado, vinculado a identidad del usuario, archivo, tipo e identificador del destino, emisión y caducidad. Es opaco para el cliente y no contiene secretos del proveedor ni localizadores privados.

Conocer `fileId` no legitima asociarlo. Toda asociación revalida permisos actuales y estado del recurso, aunque la firma y vigencia sean correctas. No hay una tabla de propiedad de archivos. La reutilización autorizada se resuelve en API-267; la vigencia y el transporte del comprobante, en API-275.

### API-264 · Resultado de carga

Una carga válida devuelve `201 Created` con `FileUploadResult` directo y exactamente ocho propiedades:

| Propiedad | Tipo y significado |
| --- | --- |
| `fileId` | string decimal BIGINT |
| `kind` | `image` o `gpx` |
| `originalName` | string con el nombre de presentación, nunca una ruta de almacenamiento |
| `mimeType` | `image/webp` para la imagen grande o `application/gpx+xml` para GPX |
| `sizeBytes` | string decimal BIGINT con el tamaño de la imagen grande o del GPX almacenado |
| `width`, `height` | integers positivos para la imagen grande, ambos de hasta 1920 px. Para GPX, `null` |
| `associationProof` | string con el comprobante temporal opaco |

Se comprueba la autorización del destino antes de escribir en Blob y se revalida en la transacción posterior. La fila se confirma después de almacenar todas las variantes requeridas. Un fallo parcial en Blob o un fallo posterior en PostgreSQL puede dejar residuos técnicos, sin entregar un identificador ni un comprobante utilizables. La respuesta excluye localizadores y credenciales.

## API-B11.3 · Asociaciones y galerías de imágenes

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-265 · Gestión común de galerías

| Recurso | Sustitución completa | Consulta de asociaciones |
| --- | --- | --- |
| Establecimiento | `PUT /api/v1/establishments/{id}/images` | `GET /api/v1/establishments/{id}/images` |
| Ruta | `PUT /api/v1/routes/{id}/images` | `GET /api/v1/routes/{id}/images` |
| Evento | `PUT /api/v1/events/{id}/images` | `GET /api/v1/events/{id}/images` |
| Salida | `PUT /api/v1/organized-rides/{id}/images` | `GET /api/v1/organized-rides/{id}/images` |
| Producto | `PUT /api/v1/admin/merchandise/{id}/images` | Representaciones públicas y administrativas de B10, sin otro GET de galería |

Los cuatro GET respetan visibilidad pública o ámbito administrativo autorizado del recurso; no exigen membresía por ser imágenes. Los PUT utilizan los permisos de gestión vigentes, sesión, cuenta activa y CSRF. No se añaden privilegios ni listados de archivos generales. Un recurso inexistente o sin contexto de lectura accesible produce `404`.

### API-266 · Cuerpo y resultado de galería

PUT recibe un objeto JSON estricto con una sola propiedad `images`, array completo de asociaciones deseadas. Cada elemento tiene:

| Propiedad | Tipo y condición |
| --- | --- |
| `fileId` | string decimal BIGINT de un archivo `image` legítimo |
| `isPrimary` | boolean explícito |
| `sortOrder` | integer no negativo, dentro del rango del modelo |
| `associationProof` | string opcional cuando se necesita legitimar un archivo recién cargado |

Omitir una asociación anterior la desvincula del recurso. Se permite incorporar, retirar, reordenar y sustituir principal de forma coordinada. No puede repetirse archivo o posición dentro del contenido; se permite como máximo una principal. Un archivo repetido en la propuesta produce `409` según API-274; tipos o valores incompatibles, posiciones repetidas o más de una principal producen `422`.

Establecimientos, rutas, eventos y salidas admiten `images: []`. En merchandising, borradores y retirados pueden tener galería incompleta; un publicado debe conservar exactamente una principal válida. Un PUT que deje inválido un publicado se rechaza con `422`, conforme a API-249/API-256, sin retirada silenciosa.

PUT y los GET de API-265 devuelven `200 OK` con `items` de asociaciones resultantes, ordenadas por `sortOrder` ascendente, incluidas `items: []`. Cada asociación de respuesta contiene exactamente `fileId`, `isPrimary` y `sortOrder`, compatibles con B10, sin comprobante ni datos de almacenamiento. No se exige orden consecutivo ni posición fija para la principal.

### API-267 · Autorización y reutilización

| Destino | Gestión autorizada |
| --- | --- |
| Establecimiento | Gestor asignado para las imágenes operativas permitidas en R05; administrador general en su ámbito |
| Ruta | Gestor mientras conserve responsabilidad efectiva; administrador general según B06 |
| Evento o salida | Gestor del establecimiento organizador actual o administrador general según B07 |
| Merchandising | Solo administrador general según B10 |

Un archivo se puede asociar si ya pertenece al destino, si procede de carga autorizada con comprobante válido, o si se reutiliza desde otro recurso sobre el que el actor tiene permisos suficientes para esa reutilización. Se revalidan las relaciones y permisos actuales sobre origen y destino, sin deducir autorización del mero conocimiento de un identificador.

Reutilizar conserva `fileId` y bytes; no cambia las asociaciones de origen ni habilita acceso a privados de terceros. Se mantienen las protecciones particulares: las imágenes descriptivas permitidas de eventos y salidas no alteran horarios o condiciones protegidas, y un GPX de ruta protegida conserva el `409` de API-181. El cambio de responsabilidad de una ruta no se elude con un comprobante antiguo. La principal de un producto publicado conserva API-256.

## API-B11.4 · Entrega controlada de imágenes y GPX

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-268 · Entrega de imágenes

`GET /api/v1/images/{fileId}/content` exige `resourceType` (`establishment`, `route`, `event`, `ride` o `merchandise`) y `resourceId` (string decimal BIGINT). `variant` es opcional y admite `large` o `thumbnail`. La omisión equivale a `large`. Faltas de parámetros obligatorios, valores inválidos, parámetros ajenos o repeticiones producen `400` según B01.

El backend comprueba asociación real del archivo al recurso indicado y accesibilidad de ese recurso en cada solicitud. Un archivo asociado solo a otro recurso no acredita este contexto; si no existe archivo, asociación o contexto accesible se devuelve `404`.

| Contexto | Lectura de imágenes |
| --- | --- |
| Establecimiento activo, ruta publicada, evento/salida publicados o producto publicado | Sin autenticación, con las condiciones de visibilidad de B01/B05/B06/B07/B10 |
| Contenido no público | Solo mediante un contexto administrativo autorizado conforme al recurso |

La cancelación o finalización de una actividad no elimina por sí sola su publicación, según B07. Una salida publicada tampoco vuelve pública la ficha independiente de su ruta privada. La respuesta `200 OK` transmite el objeto elegido con su MIME real, `Content-Disposition: inline` y `X-Content-Type-Options: nosniff`. Si el registro es de una imagen anterior sin miniatura, ambas solicitudes sirven su único objeto con el MIME registrado. Si falta físicamente un objeto registrado se devuelve `404`. Un fallo temporal del proveedor antes de iniciar la respuesta devuelve `503`.

### API-269 · Privacidad y caché

Todas las respuestas de contenido de imágenes utilizan inicialmente `Cache-Control: no-store` y comprueban autorización en cada solicitud. Una imagen antes pública deja de ser accesible por ese contexto cuando el recurso pierde visibilidad; conservar otra asociación pública o un contexto administrativo válido solo autoriza la lectura por ese contexto real.

La decisión aprobada de optimización sustituye la exclusión inicial de variantes. Se sirven las dos versiones descritas en API-261 y seleccionadas según API-268. Las tarjetas, listados y previsualizaciones solicitan la miniatura y las fichas y galerías de detalle usan la versión grande. Se conserva la entrega privada mediante el backend y la prohibición de caché pública.

### API-270 · Entrega GPX

Se aplican [API-183/API-184](b06_rutas_y_archivos_gpx.md#api-183--descarga-desde-ruta-publicada):

- `GET /api/v1/routes/{id}/gpx`: acceso ordinario con membresía y ruta publicada, o revisión por administrador general autenticado y activo de cualquier ruta con GPX, sin membresía y con independencia de publicación.
- `GET /api/v1/organized-rides/{rideId}/route/gpx`: salida accesible y GPX de su ruta vinculada, aunque esta no esté publicada por separado.

Ambos exigen sesión válida, cuenta activa y autorización sobre su contexto, sin reserva previa. **Revisión confirmada en API-B13, 03/11/2026:** solo el GET directo de ruta admite la revisión del administrador general sin membresía, conforme a API-183. Sustituye la anterior exigencia general al administrador; los gestores y otros usuarios conservan el acceso ordinario y API-184 sigue exigiendo membresía a todos los actores. Se devuelve `200 OK` con `Content-Type: application/gpx+xml`, `Content-Disposition: attachment` con nombre seguro y `Cache-Control: no-store`, reutilizando API-181–API-184 sin endpoint genérico por `fileId`.

## API-B11.5 · Sustitución, reutilización y limpieza

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-271 · Inmutabilidad y sustitución

Los bytes y metadatos verificables se consideran inmutables mientras existan referencias. Cada sustitución utiliza un archivo nuevo con `fileId` y localizadores propios. Cambiar una asociación conserva los bytes de las demás referencias al archivo anterior y el tipo del identificador existente.

Se conservan archivos compartidos y protección de todas las rutas afectadas al incorporar o sustituir GPX según B06 y [5.4.14 del modelo](../05_modelo_de_datos.md#5414-sustituciones-archivos-compartidos-y-borrado-físico). Un cambio directo del archivo no puede eludir esa protección.

### API-272 · Desvinculación

La sustitución completa de galería desvincula las imágenes omitidas, eliminando solo la asociación autorizada. No implica borrar `files` o bytes; cualquier otra asociación o referencia `routes.rte_fil_gpx_id` obliga a conservar el archivo.

Retirar un producto conserva sus imágenes. Un PUT posterior expresamente autorizado puede modificar sus asociaciones según su estado, sin que la retirada las elimine automáticamente. Un producto publicado no puede perder silenciosamente su principal. GPX mantiene incorporación y sustitución de B06, sin nueva operación de desvinculación sin sustituto.

### API-273 · Limpieza con margen mínimo de 24 horas

No se crean endpoints públicos ni administrativos de eliminación física. Un archivo sin uso solo puede ser candidato técnico con **24 horas de antigüedad mínima**, verificadas con información fiable. Es un margen operativo para mantenimiento y recuperación, no un estándar de seguridad o conservación indefinida.

Para un archivo registrado se verifica la antigüedad y el ETag de cada objeto que conste en su fila. Se coordina la fila `files`, se revalida la ausencia de referencias en las cinco asociaciones de imágenes y en `routes.rte_fil_gpx_id`, y se confirma el borrado de los metadatos en PostgreSQL. Solo entonces se intenta borrar cada objeto con su ETag. Si aparece una referencia válida se conserva la fila con todos sus objetos. Las FK y la coordinación impiden dejar una referencia a una fila borrada. Los localizadores se generan para un único uso.

Para un objeto de Blob sin registro se comprueban pertenencia al almacenamiento gestionado y antigüedad mediante metadatos del proveedor. El inspector reconoce los localizadores de ambos tamaños y los anteriores, consulta ambos campos de `files` y opera en solo lectura. La ausencia de registro no acredita que haya terminado una carga. La eliminación de esos objetos exige poder excluir operaciones vigentes.

Un fallo de eliminación física después del commit puede dejar bytes huérfanos para limpieza técnica reintentable. No se añaden tablas de tareas, estados persistentes, periodicidad o tareas programadas dentro de este contrato.

## API-B11.6 · Seguridad, concurrencia, auditoría y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-274 · Seguridad y errores

| Código | Aplicación |
| --- | --- |
| `400` | Identificadores de URL o parámetros de consulta inválidos |
| `401` | Falta de autenticación requerida para carga, mutación o descarga protegida |
| `403` | Cuenta inactiva, permisos, membresía o CSRF insuficientes |
| `404` | Archivo o recurso inexistente o inaccesible, o asociación ausente en el contexto de lectura |
| `409` | Asociación duplicada, recurso protegido o conflicto de estado |
| `413` | Archivo entrante superior a 4 MiB |
| `415` | Formato no admitido |
| `422` | Contenido, comprobante o datos inválidos o incompatibles, o versión generada superior a 4 MiB |
| `503` | Almacenamiento temporalmente no disponible durante la carga o antes de iniciar la entrega de contenido |

Carga y mutaciones mantienen sesión, cuenta activa, permisos y CSRF. La entrega de imagen depende de visibilidad; la de GPX aplica los dos supuestos de API-270 y conserva sin excepción la membresía en el contexto de salida. Una lectura genérica de imágenes no revela la existencia de contenido privado inaccesible.

Se reutiliza RFC 9457 cuando la petición llega al backend. Una limitación directa de la plataforma puede devolver su propia respuesta. No se exponen credenciales, tokens de sesión o proveedor ni localizadores; los comprobantes temporales no se registran en logs o auditoría ni se incluyen en respuestas públicas.

### API-275 · Comprobantes, concurrencia y recuperación

El comprobante firmado es válido durante **60 minutos desde su emisión**, vinculado a usuario, archivo y destino. Al alcanzar la caducidad deja de legitimar una nueva asociación. No se añade renovación automática: si un archivo recién subido no puede legitimarse por otra vía autorizada se requiere una nueva carga. Un archivo ya asociado puede reutilizarse mediante API-267, sin depender del comprobante original.

En galerías se envía como `images[].associationProof` cuando procede. Para `PUT /api/v1/routes/{id}/gpx` de API-181, la concreción confirmada utiliza **`X-Association-Proof`** para el comprobante de un GPX recién cargado. Su cuerpo sigue conteniendo exclusivamente `fileId`: no se añaden propiedades, endpoint o respuesta distintos de B06. La asociación existente o reutilización autorizada puede legitimar el archivo sin comprobante original; su conocimiento aislado no basta.

La vigencia nunca sustituye la sesión ni el permiso actual. Se prioriza subir al final de los formularios con imágenes, usando sus operaciones y estados existentes para los pasos previos, sin persistencia adicional de asistentes.

Se coordinan sustituciones de galería, permisos, estado, principal, archivos compartidos, limpieza frente a asociación y GPX frente a protección. AT-21 mantiene conexión y transacción compartidas cuando corresponde, `READ COMMITTED`, bloqueos explícitos, revalidación y reintentos técnicos controlados. El orden global sigue pendiente de validación; la firma concreta y su configuración segura se materializarán y probarán sin atribuir atomicidad distribuida a Blob y PostgreSQL.

### API-276 · Auditoría y cierre

Las modificaciones administrativas de imágenes y GPX se integran en R12 con el recurso principal y un único `operation_records` por actuación completa cuando corresponde, no uno por imagen o servicio interno. Se conserva la atomicidad de cambios de asociaciones y auditoría obligatoria; un fallo revierte el conjunto en PostgreSQL, sin presumir reversión automática del proveedor externo.

Cargas fallidas, limpieza y residuos técnicos se tratan mediante AT-20, separados de auditoría funcional y sin códigos nuevos de operación. Se mantienen AT-18 y la separación de entornos y secretos; conocer un comprobante o identificador no concede acceso a otro destino o entorno.

La revisión siguiente abarca once operaciones nuevas, el PUT GPX y las dos descargas conservadas de B06, límites, comprobantes, privacidad, reutilización y limpieza. Los ejemplos y escenarios son documentales, sin ejecución de la aplicación o pruebas acreditadas.

#### Ejemplos HTTP ilustrativos

Datos, comprobantes, sesiones y tokens ficticios, sin cargas, almacenamiento ni pruebas ejecutadas. Las mutaciones presuponen sesión, cuenta activa, permisos y cabeceras de origen y `X-CSRF-Token` válidas; se omiten cabeceras repetidas. Los ejemplos son independientes salvo referencia expresa. Las menciones a bytes binarios omitidos son notación documental, no archivos válidos para enviar literalmente.

##### Ejemplo B11-01 · Carga de imagen sin asociación automática

El gestor administra el evento 45, que ya existe en su establecimiento. La petición es `POST /api/v1/files/uploads` multipart, con los siguientes campos; se omite deliberadamente el cuerpo binario y la serialización multipart completa:

| Campo multipart | Valor ilustrativo |
| --- | --- |
| `file` | JPEG validado `encuentro.jpg`, 2048 bytes, 1280 × 720; bytes omitidos |
| `kind` | `image` |
| `targetType` | `event` |
| `targetId` | `45` |

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "fileId": "800",
  "kind": "image",
  "originalName": "encuentro.jpg",
  "mimeType": "image/webp",
  "sizeBytes": "2048",
  "width": 1280,
  "height": 720,
  "associationProof": "proof-imagen-ficticio"
}
```

`sizeBytes` es string. El evento no recibe una imagen ni cambia de publicación hasta el PUT autorizado. El comprobante se emite a las `2026-11-03T10:00:00Z` para el usuario de la sesión, archivo 800 y destino `event/45`; deja de servir a las `11:00:00Z`. Esas fechas explican el supuesto, sin añadir propiedades a la respuesta.

##### Ejemplo B11-02 · GPX y comprobante por cabecera

Una carga independiente usa el mismo POST multipart con `kind=gpx`, `targetType=route`, `targetId=20` y un GPX 1.1 válido de 512 bytes, sin dimensiones. El gestor sigue siendo responsable de la ruta y esta no está protegida. La carga devuelve:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "fileId": "900",
  "kind": "gpx",
  "originalName": "recorrido.gpx",
  "mimeType": "application/gpx+xml",
  "sizeBytes": "512",
  "width": null,
  "height": null,
  "associationProof": "proof-gpx-ficticio"
}
```

Dentro de sus 60 minutos, el mismo actor incorpora ese archivo mediante el contrato existente, conservando su cuerpo estricto:

```http
PUT /api/v1/routes/20/gpx HTTP/1.1
Host: example.com
Content-Type: application/json
X-Association-Proof: proof-gpx-ficticio

{"fileId": "900"}
```

Devuelve `200` con `ManagedRouteDetail` de API-181 y `hasGpx: true`, sin añadir `fileId` a la respuesta. No exige membresía para esta gestión. Una ruta protegida produce `409`; perder responsabilidad antes de ejecutar la asociación impide usar el comprobante. Un GPX 1.0 válido también se admite; no se cambia el endpoint ni se añade `associationProof` al cuerpo de B06.

##### Ejemplo B11-03 · Sustitución completa de galería

Continuación de B11-01 antes de caducar el comprobante: 801 ya está asociado al evento 45. La imagen 800 se incorpora como principal y las asociaciones anteriores omitidas se desvinculan, sin borrar automáticamente archivos.

```http
PUT /api/v1/events/45/images HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "images": [
    {
      "fileId": "800",
      "isPrimary": true,
      "sortOrder": 20,
      "associationProof": "proof-imagen-ficticio"
    },
    {
      "fileId": "801",
      "isPrimary": false,
      "sortOrder": 0
    }
  ]
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "fileId": "801",
      "isPrimary": false,
      "sortOrder": 0
    },
    {
      "fileId": "800",
      "isPrimary": true,
      "sortOrder": 20
    }
  ]
}
```

La respuesta ordena por posición, no por principal, y no devuelve el comprobante. `GET /api/v1/events/45/images` devuelve las mismas asociaciones cuando el contexto de lectura sea accesible. Tener reservas confirmadas no impide una modificación de imágenes permitida por R07.

| Variante de galería | Resultado ilustrativo |
| --- | --- |
| `{"images": []}` en establecimiento, ruta, evento o salida autorizados | `200`, `{"items": []}` |
| Galería vacía de producto borrador o retirado | `200`, `items: []` |
| Galería vacía o sin principal válida de producto publicado | `422`, sin retirada silenciosa ni cambios parciales |
| Archivo repetido dentro del array | `409`, sin escribir asociaciones |
| Posición repetida o más de una principal | `422`, sin cambios |
| Posición negativa, `isPrimary` no boolean o propiedad desconocida | `422` |

Merchandising consulta después sus imágenes mediante el DTO de B10; no se crea un GET administrativo de galería adicional.

##### Ejemplo B11-04 · Reutilización y entrega contextual

El actor puede reutilizar el archivo 800 desde el evento 45 en otro evento 46 de su ámbito, comprobando los permisos suficientes de ambos contextos. No necesita que siga vigente el comprobante original porque ya existe la asociación autorizada:

```http
PUT /api/v1/events/46/images HTTP/1.1
Host: example.com
Content-Type: application/json

{"images": [{"fileId": "800", "isPrimary": true, "sortOrder": 0}]}
```

Devuelve `200` con `items` de la asociación, sin copiar bytes ni alterar la galería de 45. Si 45 está publicado y conserva esa imagen, un visitante puede solicitar:

```http
GET /api/v1/images/800/content?resourceType=event&resourceId=45&variant=thumbnail HTTP/1.1
Host: example.com
Accept: image/webp
```

Cabeceras de la respuesta ilustrativa con los bytes WebP omitidos:

```http
HTTP/1.1 200 OK
Content-Type: image/webp
Content-Disposition: inline
Cache-Control: no-store
X-Content-Type-Options: nosniff
```

| Contexto posterior | Lectura prevista |
| --- | --- |
| Evento 45 retirado; petición anónima con ese contexto | `404` |
| Evento 45 retirado; gestor autorizado para su consulta privada | `200`, comprobando de nuevo asociación y autorización |
| Evento 46 publicado y con la asociación 800 | Puede leerse por el contexto `event/46`; no hace accesible el contexto de 45 |
| Archivo existente, pero no asociado al recurso indicado | `404` |

Sustituir la imagen de 45 cambia su asociación y conserva los bytes de 800 usados por 46. Desvincular del último recurso no implica eliminación inmediata.

##### Ejemplo B11-05 · Descargas GPX conservadas

Se reutilizan los ejemplos y representaciones de B06, sin repetir el XML. La petición puede anunciar `Accept: application/gpx+xml, application/problem+json`.

| GET existente | Condición | Respuesta ilustrativa |
| --- | --- | --- |
| `/api/v1/routes/12/gpx` | Ruta publicada, GPX asociado, sesión, cuenta y membresía activas | `200`, GPX con MIME `application/gpx+xml`, `attachment` con nombre seguro y `no-store` |
| `/api/v1/organized-rides/14/route/gpx` | Salida accesible, GPX en su ruta privada y las mismas condiciones personales | Misma entrega, sin exigir reserva ni publicar la ruta |
| Cualquiera de las descargas | Sin sesión | `401` |
| GET directo de ruta | Administrador general activo, sin membresía; ruta con GPX en cualquier publicación | `200`, revisión privada sin publicar ni modificar la ruta |
| GET directo de ruta | Usuario o gestor sin membresía, incluso gestor de esa ruta | `403` |
| GET desde salida | Cuenta sin membresía vigente, incluido administrador general | `403` |
| Cualquiera de las descargas | Ruta privada sin contexto autorizado o ausencia de GPX | `404` |

No se acepta un `fileId` libre para seleccionar otro GPX ni se usa el comprobante de carga para eludir permisos de descarga.

##### Ejemplo B11-06 · Caducidad, límites y limpieza técnica

El actor tiene permiso sobre el evento 45. El archivo 802 es una carga nueva para ese contexto, sin asociación o reutilización alternativa autorizada. Su comprobante se emitió a las `10:00Z`; a las `11:00Z` ya no legitima el archivo:

```http
PUT /api/v1/events/45/images HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "images": [
    {
      "fileId": "802",
      "isPrimary": true,
      "sortOrder": 0,
      "associationProof": "proof-caducado-ficticio"
    }
  ]
}
```

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "El comprobante temporal ya no es válido para esta asociación.",
  "errors": [
    {
      "source": "body",
      "field": "/images/0/associationProof",
      "code": "invalid_value",
      "detail": "El comprobante ha caducado."
    }
  ]
}
```

| Caso | Resultado previsto |
| --- | --- |
| Archivo de exactamente 4 194 304 bytes y válido | Dentro del máximo de archivo; la aceptación también depende de multipart y plataforma |
| Archivo de 4 194 305 bytes cuando lo gestiona el backend | `413` |
| Cualquier WebP generado de más de 4 MiB | `422` antes de almacenar |
| SVG, GIF animado, HEIC u otro formato no admitido | `415` |
| JPEG/PNG/WebP corrupto o GPX inválido, sin versión admitida o con procesamiento inseguro requerido | `422` |
| Metadatos multipart incompatibles, por ejemplo GPX para `event` | `422` |
| Comprobante alterado, caducado o ligado a otro usuario/destino, sin otra legitimidad válida | `422`, sin asociación |
| Permiso revocado aunque el comprobante no haya caducado | `403` |
| Identificador o parámetros de lectura inválidos / carga sin sesión / mutación sin CSRF | `400` / `401` / `403` |
| Archivo sin uso con antigüedad fiable inferior a 24 horas | No es candidato a limpieza |
| Archivo sin uso con 24 horas o más, sin operaciones vigentes | Candidato, sujeto a revalidar todas las referencias antes de borrar metadatos |
| Archivo antiguo referenciado por una asociación o GPX | Se conserva |
| Antigüedad o ausencia de uso no verificable | No se borra |
| Falla la segunda escritura en Blob o falla PostgreSQL tras el almacenamiento | Posibles residuos técnicos, sin identificador ni comprobante de carga utilizables |
| Metadatos eliminados y commit correcto, pero falla borrar bytes | Posible objeto huérfano para limpieza técnica reintentable, sin romper referencias funcionales |

La limpieza no es una petición HTTP de usuario ni fija una periodicidad. Un comprobante caducado no se renueva automáticamente; si no hay otra vía autorizada para legitimar el archivo recién cargado se necesita nueva carga. No se deduce del margen de 24 horas una conservación indefinida.

#### Matriz de trazabilidad y cobertura prevista

Referencias a tareas y pruebas existentes del [RFTP](../03_requisitos_rftp.md), sin identificadores nuevos. Los límites operativos y el comprobante concretan técnicamente las necesidades ya definidas; no acreditan implementación ni ejecución.

| Decisiones | Referencias existentes | CU / interfaces | Cobertura prevista |
| --- | --- | --- | --- |
| API-259–API-261 | R06F05T01P01/P02; R11F01T02P08; modelo 5.3.15 | CU-19/CU-28; IF-22/IF-30/IF-31 | Metadatos, validación real, formatos y máximo de archivo |
| API-262–API-264 | R05F04T01P03; R06F05T01P03–P05; R11F02T03P04 | CU-16/CU-19/CU-28; IF-19/IF-22/IF-31 | Carga autorizada, resultado, pasos y legitimidad |
| API-265/API-266 | R11F02T02P04/P05/P09/P10; R07F04T04P02; R08F04T04P02 | CU-17/CU-18/CU-28; IF-20/IF-21/IF-31 | Galerías, orden, principal y modificaciones descriptivas permitidas |
| API-267 | R05F04T02P01–P04; R06F05T01P04; R11F05T01P02/P03 | CU-16/CU-19/CU-28; interfaces de gestión | Permisos efectivos, responsabilidad y reutilización autorizada |
| API-268/API-269 | R05F02/R06F02/R07F02/R08F02/R11F04; R11F05T02P01–P03 | Fichas IF-03/IF-05/IF-07/IF-08/IF-10 | Asociación contextual, entrega y revocación de visibilidad |
| API-270 | R06F05T03P01–P05; R06F05T04P01–P04; R06F05T05P02/P03 | CU-15/CU-27; IF-05/IF-08/IF-30 | GPX ordinario con membresía y revisión administrativa directa; salida sin excepción |
| API-271/API-272 | R06F05T02P01–P04; R11F02T02P09/P10; R11F03T02P06 | CU-19/CU-28; IF-22/IF-30/IF-31 | Sustitución, protección, compartición y conservación |
| API-273 | R11F02T02P10; modelo 5.4.14 y AT-10/AT-20 | Mantenimiento técnico, sin interfaz de borrado | Antigüedad verificable, ausencia de referencias y recuperación de residuos |
| API-274/API-275 | R02F01T02P01–P03; R11F05T01P01–P06; AT-18/AT-21 | Gestión y entrega autorizadas | CSRF, privacidad, comprobantes y coordinación concurrente |
| API-276 | R12F02T01P05/P07; R12F04T01P02/P03/P07 | Operaciones administrativas; dependencia B12 | Auditoría única, reversión y diagnóstico separado |

#### Escenarios de verificación previstos

AT-17 exigirá pruebas reales de integración, almacenamiento, seguridad y concurrencia. Estos escenarios no son pruebas implementadas o ejecutadas.

| Escenario | Resultado que deberá verificarse |
| --- | --- |
| JPEG, PNG y WebP válidos frente a SVG, GIF animado, HEIC u otros formatos | Solo los tres admitidos; formato no admitido `415` |
| GPX 1.0 y 1.1 válidos frente a XML incorrecto, versión no admitida o entidades externas | Parser seguro y rechazo antes de metadatos utilizables |
| Extensión, nombre o MIME declarado engañosos; dimensiones incoherentes | No sustituyen decodificación, validación de bytes y metadatos reales |
| Archivo de 4 MiB exactos frente a un byte más | Máximo de archivo inclusivo y `413` por exceso en backend |
| Multipart completo y límites de Functions | Distinguir bytes de archivo, cuerpo total y respuestas propias de plataforma, sin promesa de aceptación universal |
| Carga a destino inexistente, fuera de ámbito o GPX para otro tipo | No se registra una carga utilizable ni se publica o asocia contenido |
| Carga de imagen y GPX | Ocho propiedades, BIGINT como strings, dimensiones positivas o `null` y ningún localizador |
| Comprobante a los 59 minutos y 59 segundos y en el minuto 60 exacto | Vigencia antes de caducidad; al alcanzar 60 minutos no legitima una nueva asociación |
| Comprobante alterado, para otro usuario/archivo/destino o permiso revocado | Firma y contexto comprobados; vigencia no concede permiso actual |
| GPX recién cargado con `X-Association-Proof` | Cuerpo de API-181 solo con `fileId`, permiso y protección revalidados; sin modificar la respuesta de B06 |
| Comprobante caducado frente a archivo ya asociado reutilizable | Sin renovación automática; la otra vía solo funciona si existe autorización suficiente según API-267 |
| Galería vacía de los cuatro recursos y producto borrador/retirado | Permitida; producto publicado conserva exactamente una principal válida |
| Archivo o posición repetidos, varias principales y orden no consecutivo | Duplicados rechazados; posiciones no negativas únicas; orden ascendente sin principal forzosamente primera |
| PUT omite una asociación existente | Desvincula solo esa relación, sin borrar archivo compartido o referencias GPX |
| Reutilización entre contenidos autorizados frente a privado de terceros | Conserva id y bytes, revalida origen/destino y no altera el origen |
| Entrega pública y privada de imagen, asociación ajena o contexto retirado | Autorización en cada GET, `no-store`, `inline`, MIME validado y rechazo del contexto inaccesible |
| Archivo compartido con otro contenido público | La otra asociación solo permite lectura por un contexto real autorizado; no reabre el retirado |
| GPX ordinario sin sesión o membresía; revisión administrativa directa; descarga desde salida | Mantiene API-183/API-184 revisadas: administrador activo sin membresía solo en el GET directo de ruta; nunca descarga genérica por archivo |
| GPX desde salida accesible con ruta privada | Descarga contextual con membresía y sin reserva obligatoria, sin publicar la ruta |
| Sustitución de archivo compartido o GPX de ruta protegida | Nuevo archivo e identidad; referencias anteriores conservadas; protección efectiva para ambos roles |
| Archivo sin uso antes de 24 horas, a las 24 horas y referenciado | Nunca candidato antes; después requiere revalidar ausencia de todas las referencias |
| `files` sin fecha de creación y antigüedad no verificable | No se inventa columna ni se elimina por suposición |
| Limpieza frente a asociación concurrente | Coordinación de fila y referencias; no se borran bytes de una referencia funcional válida |
| Fallo PostgreSQL tras carga o fallo Blob después de borrar metadatos | Posibles residuos técnicos recuperables, sin afirmar transacción distribuida |
| Fallo de auditoría obligatoria, sustitución concurrente de principal o CSRF inválido | Sin cambios funcionales parciales; una sola auditoría cuando corresponde y diagnóstico sin secretos |

#### Dependencias y pendientes delimitados

| Referencia | Pendiente tras el cierre documental |
| --- | --- |
| API-B12 | Consultas de auditoría; imágenes y GPX ya mantienen un registro por actuación cuando corresponda |
| AT-10/AT-11/AT-18 | Configuración de Blob, secretos, aislamiento de entornos y límites efectivos de carga multipart |
| API-261/API-275 | Bibliotecas, versiones, firma y verificación del comprobante, claves y comprobación segura de su vigencia |
| API-273 y modelo 5.4.14 | Obtención fiable de antigüedad sin columna nueva, ausencia de operaciones vigentes y recuperación de residuos sin periodicidad fijada |
| AT-20/AT-21/AT-17 | Logging técnico sin secretos, materialización y validación del orden global, reintentos, implementación, despliegue y pruebas reales |

#### Resultado de la revisión integral de API-B11

**Revisión documental:** 03/11/2026. API-259–API-276 se contrastan con los recursos, permisos, R05–R08/R11/R12, casos de uso e interfaces afectados, modelo y AT-07/AT-08/AT-10/AT-11/AT-17/AT-18/AT-20/AT-21. Se conservan los 4 MiB por archivo, 60 minutos de comprobante y 24 horas mínimas de antigüedad para limpieza; se revisan carga, galerías, lectura contextual, GPX, archivos compartidos, residuos y auditoría.

La concreción confirmada de transporte en API-275 resuelve la compatibilidad del comprobante GPX con el cuerpo estricto de API-181. No se modifica B06 ni se introduce una decisión numerada adicional.

**Resultado:** API-B11 y sus seis apartados quedan DEFINIDOS DOCUMENTALMENTE, sin contradicciones funcionales pendientes que impidan el cierre. Se conservan API-01–API-258 y los cierres de B01–B10; B12–B13 siguen PENDIENTES. Configuración, materialización, implementación, despliegue y pruebas permanecen pendientes. Los ejemplos son ilustrativos y los escenarios previstos, sin cargas o resultados de aplicación ejecutados. La cuestión funcional previa de API-154 permanece intacta.

**Revisión posterior de API-B13 — 03/11/2026:** API-270 integra la excepción administrativa aprobada de API-183, conservando API-184, el almacenamiento privado, los comprobantes y las mutaciones. El [cierre transversal](b13_revision_y_cierre.md) recoge su verificación documental; el resultado anterior conserva su contexto histórico.

## Estado de implementación al cierre local de I06.1

El [cierre local de I06.1](../10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx) incorpora carga, galerías y entrega de imágenes de los cinco recursos, GPX y mantenimiento técnico, sin modificar los contratos anteriores. Se separan las pruebas React con HTTP simulado, HTTP con PostgreSQL aislado y Blob simulado, y las comprobaciones manuales comunicadas de Development. La limpieza de registrados no acredita borrado físico real y la eliminación de huérfanos continúa bloqueada por no poder excluir cargas pendientes; no se declara API-B11 íntegramente verificada ni se amplía la evidencia a Production.

## Estado de las variantes WebP

La [revisión posterior a la segunda entrega parcial](../10_bitacora_de_desarrollo.md#revisión-posterior-a-la-segunda-entrega-parcial) confirma la implementación de API-259–API-264, API-268–API-269 y la adaptación de API-273. Las pruebas locales utilizan Sharp y PostgreSQL real aislado con Blob simulado. En Development se ha comprobado la entrega de una imagen anterior y el autor ha confirmado por separado la entrega de las dos variantes de una imagen nueva. El 04/12/2026 se verificaron la migración y los permisos de las columnas de miniatura en Neon Production, según el [cierre de entrega](../10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final). La entrega funcional de variantes en Production y el borrado físico real siguen sin verificarse.
