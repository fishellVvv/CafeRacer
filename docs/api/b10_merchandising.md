# API-B10 · Merchandising

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Seguimiento de API-B10](../09_contratos_api.md#412-seguimiento-interno-de-api-b10) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

**Estado documental del bloque:** DEFINIDO DOCUMENTALMENTE. API-241–API-258 están CONFIRMADAS. El [cierre local de I03.4](#estado-de-implementación-al-cierre-de-i034) acredita consultas públicas y referencias de imágenes; el [cierre local de I03.8](#estado-de-implementación-al-cierre-local-de-i038) acredita gestión administrativa. La gestión y entrega de imágenes se incorporan en el [cierre local de I06.1](../10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx); el despliegue completo y las verificaciones transversales conservan sus pendientes.

## Índice del bloque

- [API-B10.1 · Catálogo y búsqueda pública](#api-b101--catálogo-y-búsqueda-pública)
- [API-B10.2 · Fichas públicas y representación](#api-b102--fichas-públicas-y-representación)
- [API-B10.3 · Datos, categorías, precios y validaciones](#api-b103--datos-categorías-precios-y-validaciones)
- [API-B10.4 · Gestión administrativa del catálogo](#api-b104--gestión-administrativa-del-catálogo)
- [API-B10.5 · Publicación, retirada y protección de imágenes](#api-b105--publicación-retirada-y-protección-de-imágenes)
- [API-B10.6 · Seguridad, integridad y cierre](#api-b106--seguridad-integridad-y-cierre)
- [Estado de implementación al cierre de I03.4](#estado-de-implementación-al-cierre-de-i034)

## Convenciones y alcance compartidos

Se reutilizan API-B01/API-B02: identificadores BIGINT como strings decimales válidos, importes de API-26 como strings con punto y dos decimales, objetos individuales directos, colecciones bajo `items`, cuerpos estrictos con Zod y errores RFC 9457. Las incidencias usan el catálogo de API-34 y JSON Pointer para campos del cuerpo. Los esquemas no incluyen localizadores de almacenamiento, credenciales ni URLs directas de Blob.

Las dos consultas públicas no requieren sesión, membresía ni CSRF. Las seis operaciones administrativas exigen sesión, cuenta activa y rol `general_administrator`; los gestores locales no administran el catálogo. Sus mutaciones añaden origen y `X-CSRF-Token` según B02 y sus respuestas llevan `Cache-Control: no-store`. Las consultas no requieren CSRF.

La trazabilidad corresponde a R11/R12, [CU-05](../04_casos_de_uso.md#cu-05--consultar-catálogo-de-merchandising), [CU-28](../04_casos_de_uso.md#cu-28--gestionar-el-catálogo-global-de-merchandising), IF-09/IF-10/IF-31, AT-07/AT-08/AT-10/AT-17/AT-21 y el [modelo de productos](../05_modelo_de_datos.md#5116-merchandise_products). El catálogo es informativo, único para la franquicia; no incluye inventario, variantes comerciales, carrito, pedidos, reservas de artículos, descuentos ni pagos.

## API-B10.1 · Catálogo y búsqueda pública

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-241 · Consulta del catálogo

`GET /api/v1/merchandise` devuelve `200 OK` con `items` de `MerchandiseProductSummary`, incluido `items: []`. Solo selecciona productos `published`, sin estado administrativo en la representación pública. Borradores y retirados quedan excluidos, también al buscar. La consulta no modifica datos ni genera operaciones comerciales o auditoría de negocio.

### API-242 · Búsqueda y categoría

| Parámetro opcional | Regla |
| --- | --- |
| `search` | Coincidencia parcial exclusivamente en el nombre, sin distinguir mayúsculas y minúsculas; elimina espacios exteriores |
| `category` | Uno de `clothing`, `accessories`, `complements`, `other` |

Se combinan por AND. `search` presente pero vacío tras eliminar los espacios exteriores produce `400`; si no hay búsqueda se omite. No se busca en descripción o características. Ejemplo: `GET /api/v1/merchandise?search=camiseta&category=clothing`.

Se aplica API-38 a parámetros desconocidos, repetidos indebidamente o inválidos. No se admiten filtros por precio, talla, color, disponibilidad o establecimiento. La consulta se parametriza según [5.3.14 del modelo](../05_modelo_de_datos.md#5314-productos-y-catálogo-público), sin añadir búsqueda avanzada ni índices especulativos.

### API-243 · Ordenación y resumen público

Orden fijo por `id` ascendente como BIGINT, sin `sort` ni paginación inicial. `MerchandiseProductSummary` contiene exactamente cinco propiedades:

| Propiedad | Tipo y condición |
| --- | --- |
| `id` | string decimal BIGINT del producto |
| `name` | string no blanco |
| `category` | Código de categoría admitido |
| `priceEur` | string decimal positivo de dos posiciones según API-26 |
| `primaryImageFileId` | string decimal BIGINT de la principal válida |

La principal es obligatoria para un publicado válido. Su identificador deriva de la asociación; no añade una columna al producto ni es una URL pública o un localizador. La entrega efectiva de la imagen corresponde a B11.

## API-B10.2 · Fichas públicas y representación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-244 · Consulta individual

`GET /api/v1/merchandise/{productId}` es público y devuelve `200 OK` con `MerchandiseProductDetail` directo solo si el producto está publicado. Un inexistente, borrador o retirado devuelve `404`, sin distinguir estados privados. Identificadores inválidos producen `400` según API-19. No se exponen datos administrativos.

### API-245 · Detalle y galería

`MerchandiseProductDetail` reutiliza las cinco propiedades del resumen y añade exactamente estas cinco (diez en total):

| Propiedad | Tipo |
| --- | --- |
| `description` | string no blanco |
| `sizesDescription`, `coloursDescription`, `featuresDescription` | string no blanco cuando se informa o `null` |
| `images` | Array ordenado de referencias de imagen |

Cada elemento de `images` contiene exactamente `fileId` (string decimal BIGINT), `isPrimary` (boolean) y `sortOrder` (integer no negativo según el modelo). Se ordenan por `sortOrder` ascendente, único dentro del producto; no se exige numeración consecutiva ni que la principal ocupe la primera posición.

Un publicado tiene exactamente una principal válida en la galería, con `fileId` igual a `primaryImageFileId`. Las ausencias descriptivas se representan con `null` según API-11. No se exponen localizadores privados, variantes seleccionables para compra, existencias ni disponibilidad por establecimiento.

### API-246 · Precio y disponibilidad presencial

`priceEur`, por ejemplo `"49.90"`, es el precio final en euros con IVA incluido. Se reutiliza API-26 sin cálculo de IVA, descuentos, promociones comerciales o precios por local.

IF-10 muestra **«Consulta disponibilidad en tu establecimiento CafeRacer»** y puede enlazar al listado público `/establecimientos`. El mensaje pertenece a la interfaz; no se repite como propiedad de cada producto. No se incorporan compras, reservas de artículos o pedidos.

## API-B10.3 · Datos, categorías, precios y validaciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-247 · Campos editables

| Campo | Tipo JSON y condición |
| --- | --- |
| `name`, `description` | string no blanco o `null`; obligatorios para publicar |
| `category` | Código admitido o `null`; obligatorio para publicar |
| `priceEur` | string decimal válido o `null`; obligatorio para publicar |
| `sizesDescription`, `coloursDescription`, `featuresDescription` | string no blanco o `null`; opcionales |

Son los siete campos de entrada. Los borradores pueden conservar ausencias como `null`; todo texto informado debe contener caracteres no blancos. En PATCH, omitir conserva y `null` vacía solo cuando el resultado respeta las condiciones del estado actual. No se sustituyen ausencias por texto vacío o precio cero.

Las imágenes se gestionan mediante asociaciones de B11, sin archivos, `images` ni `primaryImageFileId` en este cuerpo. Identidad, publicación y asociaciones tampoco se editan como campos de producto.

### API-248 · Categorías y precios

| Código | Categoría |
| --- | --- |
| `clothing` | Ropa |
| `accessories` | Accesorios |
| `complements` | Complementos |
| `other` | Otros |

Son valores predefinidos, sin administración dinámica. Tallas, colores y características continúan como textos descriptivos, sin variantes independientes.

El precio informado debe ser string decimal estrictamente positivo con exactamente dos posiciones, representable por `NUMERIC(12,2)`, sin símbolo monetario ni separador de miles. Se conserva la precisión decimal en backend; no se usa coma flotante binaria ni se acepta redondeo silencioso.

| Entrada de precio | Resultado de validación |
| --- | --- |
| `"29.90"`, `"0.01"` | Válidos |
| `"29"`, `"29.999"`, `"0.00"`, precio negativo o fuera del rango físico | `422` |
| `29.90` como número JSON | `422`; no se convierte a string |
| `null` | Solo si el estado admite el campo incompleto |

### API-249 · Validación por estado

| Estado | Condiciones al guardar o publicar |
| --- | --- |
| `draft` | Puede permanecer incompleto; cada campo informado debe ser válido |
| `published` | Nombre, descripción, categoría admitida, precio válido y exactamente una principal válida |
| `withdrawn` | Conserva datos, queda fuera del catálogo y admite edición válida; republicar exige comprobar todos los requisitos de publicación |

Toda edición valida el estado completo resultante, incluidos los campos conservados. Una propuesta que deje inválido un publicado produce `422` y no aplica cambios parciales. Las comprobaciones de principal se coordinan con las asociaciones y B11; un `CHECK` de la fila de producto no acredita existencia o tipo de imagen.

## API-B10.4 · Gestión administrativa del catálogo

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-250 · Listado administrativo

`GET /api/v1/admin/merchandise` exige administrador general autenticado y activo. Devuelve `200 OK` con `items` de `MerchandiseProductAdmin`, incluidos `draft`, `published` y `withdrawn`, ordenados por `id` ascendente, sin paginación inicial.

Solo admite el filtro opcional `publicationStatus=draft|published|withdrawn`; omitido devuelve todos los estados. Ejemplo: `GET /api/v1/admin/merchandise?publicationStatus=draft`. Se aplica API-38, sin búsqueda o filtros públicos añadidos implícitamente a esta operación. El vacío conserva `items: []`.

### API-251 · Detalle administrativo

`GET /api/v1/admin/merchandise/{productId}` devuelve `200 OK` con `MerchandiseProductAdmin` directo; uno inexistente produce `404`. Se reutiliza el mismo esquema en listado y mutaciones:

| Contenido | Tipo y condición |
| --- | --- |
| `id` | string decimal BIGINT |
| Los siete campos de API-247 | Sus tipos y nulabilidad, sujetos al estado |
| `publicationStatus` | `draft`, `published` o `withdrawn` |
| `primaryImageFileId` | string decimal BIGINT de la principal o `null` cuando no existe |
| `images` | Array con los mismos tres campos y orden de API-245; puede estar vacío si el estado lo permite |

Son exactamente once propiedades. Un borrador incompleto representa campos ausentes como `null`; no se crea otro modelo de listado ni se exponen credenciales o localizadores privados. La principal deriva de la asociación también en administración.

### API-252 · Creación y edición

| Operación administrativa | Entrada | Respuesta |
| --- | --- | --- |
| `POST /api/v1/admin/merchandise` | Objeto JSON estricto con cualquier combinación válida de API-247; admite `{}` | `201 Created`, `Location` del detalle administrativo y `MerchandiseProductAdmin` |
| `PATCH /api/v1/admin/merchandise/{productId}` | Combinación parcial estricta de API-247, conservando omitidos | `200 OK` con `MerchandiseProductAdmin` actualizado |

Ambas exigen administrador general, cuenta activa y CSRF. Crear fija siempre `publicationStatus: draft`, sin publicación automática. Editar valida el recurso completo según API-249. No permiten imponer identificadores, estado o asociaciones de imágenes, recibir archivos o eliminar físicamente el producto. La gestión de imágenes conserva B11.

## API-B10.5 · Publicación, retirada y protección de imágenes

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-253 · Operaciones de estado

`POST /api/v1/admin/merchandise/{productId}/publish` y `POST /api/v1/admin/merchandise/{productId}/withdraw` exigen administrador general, sesión, cuenta activa y CSRF, sin cuerpo de negocio. Devuelven `200 OK` con `MerchandiseProductAdmin` actualizado.

Solo se permiten `draft → published`, `published → withdrawn` y `withdrawn → published`. Una transición incompatible con el estado actual produce `409`, sin cambios; los requisitos incumplidos de una publicación se resuelven con el `422` de API-254. No hay cambio de estado mediante PATCH, vuelta a borrador desde retirado ni eliminación física ordinaria.

### API-254 · Validación de publicación

Publicar o republicar exige nombre y descripción válidos, categoría predefinida, precio positivo de dos decimales y principal válida correctamente asociada. El archivo debe existir, ser autorizado y de tipo real `image` según modelo y B11; conocer su identificador no acredita esas condiciones. Imágenes adicionales y características opcionales no son obligatorias.

Si faltan requisitos se devuelve `422`, identificando datos inválidos cuando corresponda. Producto y asociaciones se coordinan transaccionalmente para que una modificación concurrente no deje publicado un producto sin principal válida. El estado anterior y los demás efectos se conservan si falla la actuación.

### API-255 · Retirada y republicación

Retirar cambia `published` a `withdrawn`, excluye consultas públicas y conserva identidad, datos, asociaciones y acceso administrativo. No elimina archivos físicos. Se permite editar y volver a publicar tras la validación completa de API-254.

Republicar conserva la misma identidad; no crea otro registro. No existen operaciones ordinarias de eliminación física. Una retirada no altera silenciosamente otros productos que reutilicen una imagen.

## API-B10.6 · Seguridad, integridad y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-256 · Coordinación con imágenes

Se reutilizan `files` y `merchandise_product_images` y las [restricciones de 5.3.17](../05_modelo_de_datos.md#5317-integridad-uniforme-de-las-cinco-asociaciones-de-imágenes): par producto–archivo único, posición no negativa y única por producto y como máximo una principal. Para un publicado se exige además existencia de exactamente una principal válida al finalizar la transacción.

Un archivo puede reutilizarse entre contenidos y no puede eliminarse físicamente mientras tenga referencias. Sustituir principal, reordenar o desvincular debe mantener integridad de asociaciones e imágenes. La unicidad de principal no demuestra por sí sola su existencia o compatibilidad de tipo.

Una edición de imágenes no puede dejar publicado un producto sin principal válida: debe rechazarse o coordinarse con una retirada expresamente solicitada, sin retirada silenciosa. Se conservan las [reglas de 5.4.12](../05_modelo_de_datos.md#5412-productos-publicados-y-asociaciones-de-imágenes), incluidas unicidades inmediatas y reversión del conjunto.

B11 concreta carga, asociación, desvinculación y entrega segura. B10 no define esos endpoints, límites o formatos nuevos, ni añade columnas, tablas, URLs públicas o referencias de imagen duplicadas.

### API-257 · Seguridad y errores

| Código | Aplicación |
| --- | --- |
| `400` | Identificadores o parámetros de consulta inválidos |
| `401` | Falta de autenticación en operaciones privadas |
| `403` | Rol insuficiente, cuenta inactiva o CSRF inválido |
| `404` | Producto inexistente o no accesible públicamente |
| `409` | Transición de estado incompatible |
| `422` | Datos inválidos o publicación sin los requisitos exigidos |

La visibilidad pública se limita a `published`; los gestores locales no tienen administración. Se reutilizan RFC 9457 y códigos de validación de B01/B02. Las respuestas administrativas mantienen `no-store`. No se permite modificar estado o asociaciones eludiendo validación ni se exponen localizadores privados.

Las consultas públicas respetan las convenciones generales y deben reflejar la retirada en una consulta posterior, sin exponer información obsoleta de un producto no publicado. La configuración concreta de caché e invalidación se materializará y comprobará conforme a la arquitectura, sin fijar aquí TTL, cabeceras públicas nuevas o un mecanismo alternativo de entrega de archivos.

### API-258 · Integridad, trazabilidad y revisión

Se reutilizan AT-21, R12 y [5.4.12–5.4.13 del modelo](../05_modelo_de_datos.md#5412-productos-publicados-y-asociaciones-de-imágenes). Cambios de producto, asociaciones implicadas y auditoría obligatoria confirman o revierten juntos, con una conexión `pg` y una transacción por actuación funcional. Se registra un único `operation_records` por actuación administrativa completa cuando corresponde, sin duplicarlo desde asociaciones internas.

Un fallo de auditoría obligatoria u otro efecto indispensable revierte el conjunto. Se mantienen `READ COMMITTED`, bloqueos explícitos, revalidación y reintentos controlados de AT-21, con el orden global del modelo pendiente de validación. No se añaden estados intermedios, tablas o protocolos alternativos ni se presume atomicidad distribuida entre PostgreSQL y Blob.

La revisión conjunta siguiente comprende ocho operaciones HTTP, las representaciones públicas de cinco/diez propiedades y la administrativa de once, precios, estados, imágenes y permisos. Los ejemplos y escenarios son documentales; no acreditan ejecución o pruebas de aplicación.

#### Ejemplos HTTP ilustrativos

Escenarios ficticios, independientes salvo referencia expresa. Las peticiones administrativas presuponen sesión del administrador general y cuenta activa; sus mutaciones añaden origen y `X-CSRF-Token` válido. Los cuerpos JSON usan `Content-Type: application/json`; las respuestas administrativas llevan `Cache-Control: no-store`. Se omiten cabeceras repetidas. Las asociaciones de ejemplo se presuponen válidas y realizadas por los mecanismos definidos en B11; no son evidencia de cargas ni pruebas ejecutadas.

##### Ejemplo B10-01 · Catálogo, búsqueda y categoría

Sin sesión: los espacios exteriores del nombre buscado se eliminan, y categoría y búsqueda se combinan mediante AND.

```http
GET /api/v1/merchandise?search=%20CAMISETA%20&category=clothing HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "id": "10",
      "name": "Camiseta CafeRacer",
      "category": "clothing",
      "priceEur": "29.90",
      "primaryImageFileId": "501"
    }
  ]
}
```

Solo coincide un producto publicado. Un borrador o retirado que también coincida no aparece. Sin resultados se conserva `200` con `{"items": []}`. Sin filtros se ordena igualmente por id ascendente. `search=%20%20` produce `400`; para no buscar se omite el parámetro.

##### Ejemplo B10-02 · Ficha y referencias de galería

```http
GET /api/v1/merchandise/10 HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "10",
  "name": "Camiseta CafeRacer",
  "category": "clothing",
  "priceEur": "29.90",
  "primaryImageFileId": "501",
  "description": "Camiseta con el emblema de CafeRacer.",
  "sizesDescription": "S, M, L y XL",
  "coloursDescription": null,
  "featuresDescription": null,
  "images": [
    {
      "fileId": "502",
      "isPrimary": false,
      "sortOrder": 0
    },
    {
      "fileId": "501",
      "isPrimary": true,
      "sortOrder": 20
    }
  ]
}
```

La principal 501 ocupa la posición 20: la galería está ordenada sin exigir que la principal sea la primera. Cada referencia tiene tres propiedades y no contiene URLs de almacenamiento. Con solo la imagen principal válida la ficha también sería correcta. El aviso presencial de IF-10 se presenta en interfaz, sin propiedad adicional en este JSON.

##### Ejemplo B10-03 · Borrador vacío, consultas administrativas y edición

```http
POST /api/v1/admin/merchandise HTTP/1.1
Host: example.com
Content-Type: application/json

{}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Location: /api/v1/admin/merchandise/30

{
  "id": "30",
  "name": null,
  "description": null,
  "category": null,
  "priceEur": null,
  "sizesDescription": null,
  "coloursDescription": null,
  "featuresDescription": null,
  "publicationStatus": "draft",
  "primaryImageFileId": null,
  "images": []
}
```

Inmediatamente después, `GET /api/v1/admin/merchandise/30` devuelve ese objeto directo. Si es el único borrador, `GET /api/v1/admin/merchandise?publicationStatus=draft` devuelve `items` con ese mismo objeto de once propiedades. Sin filtro, el listado incluye los tres estados, por id ascendente y sin paginación. La ficha pública de 30 todavía devuelve `404`.

El administrador completa datos sin publicar ni asociar imágenes en el cuerpo:

```http
PATCH /api/v1/admin/merchandise/30 HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "name": "Guantes CafeRacer",
  "description": "Guantes con el emblema de CafeRacer.",
  "category": "accessories",
  "priceEur": "49.90",
  "sizesDescription": "M y L"
}
```

Devuelve `200` con `MerchandiseProductAdmin`: campos actualizados, opcionales omitidos conservados a `null`, `publicationStatus: draft`, `primaryImageFileId: null` e `images: []`. Intentar publicarlo en ese punto devuelve `422` por falta de principal válida, conservando el borrador.

##### Ejemplo B10-04 · Publicación con principal válida

Continuación de B10-03: el archivo 700 existe, está autorizado, es de tipo real `image` y su asociación como principal se ha validado mediante los mecanismos de B11. No se describe aquí su endpoint ni se atribuye una carga ejecutada.

```http
POST /api/v1/admin/merchandise/30/publish HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "30",
  "name": "Guantes CafeRacer",
  "description": "Guantes con el emblema de CafeRacer.",
  "category": "accessories",
  "priceEur": "49.90",
  "sizesDescription": "M y L",
  "coloursDescription": null,
  "featuresDescription": null,
  "publicationStatus": "published",
  "primaryImageFileId": "700",
  "images": [
    {
      "fileId": "700",
      "isPrimary": true,
      "sortOrder": 0
    }
  ]
}
```

Pasa de `draft` a `published` sin otra identidad. Desde ese estado, un PATCH `{"description": null}` devuelve `422`, conservando la descripción y publicación anteriores. Repetir `/publish` sin transición válida devuelve `409`, sin otra publicación ni auditoría de éxito adicional.

##### Ejemplo B10-05 · Retirada, edición y republicación

Se reutiliza el producto 30 publicado del ejemplo anterior. Los POST no reciben cuerpo de negocio; todas las respuestas correctas son `200` con las once propiedades administrativas.

| Petición | Resultado ilustrativo |
| --- | --- |
| `POST /api/v1/admin/merchandise/30/withdraw` | `publicationStatus: withdrawn`; conserva id, datos y asociación del archivo 700 |
| `GET /api/v1/merchandise/30` después de retirarlo | `404`; tampoco aparece en el listado o una búsqueda pública posterior |
| `GET /api/v1/admin/merchandise/30` después de retirarlo | `200`, objeto administrativo retirado y su galería conservada |
| `PATCH /api/v1/admin/merchandise/30` con `{"priceEur": "54.90"}` | `200`, precio actualizado, mismo id y estado retirado |
| `POST /api/v1/admin/merchandise/30/publish` con principal todavía válida | `200`, mismo id, precio `"54.90"` y estado publicado; reaparece en público |

Una republicación con datos o principal inválidos devuelve `422`; no crea un producto nuevo ni elimina archivos. La actualización de caché debe respetar la retirada; su configuración y comprobación real siguen pendientes.

##### Ejemplo B10-06 · Precio inválido y rechazos

Escenario independiente: producto 10 publicado con precio `"29.90"`. No se acepta ni redondea el exceso de precisión:

```http
PATCH /api/v1/admin/merchandise/10 HTTP/1.1
Host: example.com
Content-Type: application/json

{"priceEur": "29.999"}
```

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "El precio debe tener exactamente dos posiciones decimales.",
  "errors": [
    {
      "source": "body",
      "field": "/priceEur",
      "code": "invalid_format",
      "detail": "Debe ser una cadena decimal positiva con dos posiciones."
    }
  ]
}
```

El producto conserva precio, datos y publicación. Los errores restantes reutilizan B01/B02:

| Petición o condición | Respuesta prevista |
| --- | --- |
| Identificador inválido, categoría inexistente, `search` vacío o blanco | `400` |
| Consulta pública con parámetro repetido o filtros, `sort` o paginación no admitidos | `400` |
| Listado administrativo con `search`, categoría pública o `publicationStatus` inválido | `400` |
| Operación administrativa sin sesión / con gestor local o usuario ordinario / con cuenta inactiva | `401` / `403` / `403` |
| Mutación administrativa sin CSRF válido | `403`, sin cambios |
| Ficha pública de borrador, retirado o inexistente | `404`, sin distinguir estado privado |
| Cuerpo con estado, identificador, `images`, `primaryImageFileId` o propiedad desconocida | `422`, sin eludir asociaciones o publicación |
| Publicar con precio nulo, sin descripción o sin principal válida | `422`, estado previo conservado |
| Retirar un borrador, retirar otra vez o publicar uno ya publicado | `409`, sin efectos |
| Fallo de auditoría obligatoria o de otro efecto indispensable | Reversión de la actuación completa, sin resultado parcial |

#### Matriz de trazabilidad y cobertura prevista

Las referencias pertenecen a tareas y pruebas existentes del [RFTP](../03_requisitos_rftp.md); no son identificadores nuevos ni evidencias de ejecución. Los contratos preceden a código, pruebas y commits de implementación.

| Decisiones | Requisitos y pruebas representativas existentes | CU / interfaces | Cobertura prevista |
| --- | --- | --- | --- |
| API-241/API-243 | R11F04T01P01–P05 | CU-05; IF-09 | Catálogo público, resumen, publicados y vacío |
| API-242 | R11F04T02P01–P07 | CU-05; IF-09 | Coincidencia parcial por nombre, categoría y combinación |
| API-244–API-246 | R11F04T03P01–P06; R11F04T04P01–P04 | CU-05; IF-10 | Ficha, galería, opcionales y consulta presencial sin operaciones comerciales |
| API-247/API-249 | R11F01T01P01–P06; R11F01T02P01–P10 | CU-28; IF-31 | Datos, borradores, categorías y validación por estado |
| API-248 | R11F01T02P04–P06 | CU-28; IF-31 | Precio positivo, precisión decimal y ausencia de redondeo |
| API-250–API-252 | R11F02T01P01–P05; R11F02T02P01–P08; R11F02T03P01–P06 | CU-28; IF-31 | Listado y detalle comunes, alta en borrador y edición válida |
| API-253/API-254 | R11F03T01P01–P06; R11F01T02P07–P09 | CU-28; IF-31 | Publicación, requisitos y principal válida |
| API-255 | R11F03T02P01–P06; R11F03T03P01–P05 | CU-28; IF-31 | Retirada, continuidad, republicación y ausencia de borrado físico |
| API-245/API-256 | R11F02T02P04/P05/P09/P10 | CU-28; IF-31; dependencia B11 | Principal, orden, unicidad, reutilización y protección de archivos |
| API-257 | R11F05T01P01–P06; R11F05T02P01–P05 | CU-05/CU-28; IF-09/IF-10/IF-31 | Autorización y visibilidad pública sin eludir validaciones |
| API-258 | R12F02T01P07; R12F04T01P02/P03/P07 | CU-28; IF-31; dependencia B12 | Auditoría única, coordinación y reversión |

#### Escenarios de verificación previstos

Son previsiones documentales para AT-17, no pruebas implementadas ni ejecutadas. La integridad y concurrencia deberán comprobarse con PostgreSQL real y el almacenamiento que corresponda.

| Escenario | Resultado que deberá verificarse |
| --- | --- |
| Catálogo sin autenticación, con distintos perfiles o sin coincidencias | Solo publicados, sin diferencia de acceso; vacío `items: []` |
| Búsqueda parcial, distinta capitalización y espacios exteriores | Coincidencia exclusivamente por nombre después de eliminar espacios exteriores |
| `search` ausente, vacío, blanco o repetido | Ausente sin filtro; vacío, blanco o repetición indebida con `400` |
| Categoría sola y combinada con búsqueda | Valores admitidos y AND, excluyendo siempre borradores y retirados |
| Orden de productos con ids de más de una cifra | Id ascendente numérico; sin `sort`, paginación o filtros no admitidos |
| Detalle público de publicado, borrador, retirado e inexistente | Publicado válido con diez propiedades; los demás `404` sin revelar estado privado |
| Galería con principal en posición posterior y sin imágenes adicionales | Orden ascendente, tres propiedades por referencia y una principal coincidente; adicional no obligatoria |
| Características opcionales y aviso presencial | Ausencias `null`; textos sin variantes comerciales; aviso en interfaz sin campo repetido |
| Precios `"0.01"`, `"29.90"` y límite representable de `NUMERIC(12,2)` | Valor positivo exacto, conservado con dos posiciones sin coma flotante como mecanismo de precisión |
| Cero, negativos, número JSON, exceso de decimales o rango físico | `422`, sin conversión o redondeo silencioso ni escritura parcial |
| POST `{}` y alta con algunos datos válidos | Borrador incompleto con opcionales ausentes, once propiedades administrativas y sin publicación automática |
| PATCH con campos omitidos o `null` | Omitidos conservados; vaciado solo si el estado resultante lo permite |
| Edición de un publicado que pierde datos obligatorios | `422`, conservando datos, asociaciones y estado previos |
| Publicación completa frente a falta de datos o principal inválida | Éxito solo con requisitos completos; rechazo `422` sin cambiar estado |
| Retirada y nueva consulta pública | Producto excluido del listado y detalle; administración conserva datos y asociaciones; caché no repone visibilidad |
| Edición de retirado y republicación | Misma identidad y validación completa nueva, sin crear otro producto |
| Archivo repetido, posición repetida, varias principales o archivo referenciado | Restricciones de asociaciones y prohibición de borrar físicamente archivos en uso |
| Imagen reutilizada por contenidos diferentes | Principal y orden independientes por asociación; cambios no afectan indebidamente a otros contenidos |
| Publicación concurrente con sustitución o desvinculación de principal | No queda publicado sin principal válida; retirada solo si se solicita expresamente y se coordina |
| Gestor local, usuario ordinario, cuenta inactiva o mutación sin CSRF | Rechazo efectivo en backend, sin cambios o datos administrativos expuestos |
| Fallo de asociación indispensable o auditoría obligatoria | Reversión conjunta y un único registro por actuación completa cuando corresponde |
| Recorrido público y administrativo completo | Sin inventario, compra, reserva de artículos, carrito, pedidos, descuentos ni pagos |

#### Dependencias y pendientes delimitados

| Referencia | Pendiente tras el cierre documental |
| --- | --- |
| API-B11 y AT-10 | Carga, validación real, asociación, desvinculación y entrega controlada de imágenes; formatos, límites, caché, reutilización y recuperación de fallos de almacenamiento |
| API-B12 | Consultas y presentación de auditoría; la actuación administrativa ya conserva su registro único cuando corresponde |
| Modelo 5.3.14–5.3.17/5.4.12–5.4.13 y AT-21 | Materialización de restricciones, coordinación, bloqueos, visibilidad tras esperas, reintentos y validación concurrente |
| Implementación y AT-17 | Código, configuración, despliegue y pruebas HTTP, autorización, precisión decimal, imágenes, caché, integridad y fallos |

#### Resultado de la revisión integral de API-B10

**Revisión documental:** 03/11/2026. API-241–API-258 se contrastan con R11/R12, CU-05/CU-28, IF-09/IF-10/IF-31, modelo, AT-07/AT-08/AT-10/AT-17/AT-21 y B01/B02. Se revisan ocho operaciones, esquemas públicos y administrativos, búsqueda limitada, precio decimal, borradores, transiciones, principal válida, orden y reutilización de imágenes, permisos y auditoría única, conservando la separación con B11.

**Resultado:** API-B10 y sus seis apartados quedan DEFINIDOS DOCUMENTALMENTE, sin contradicciones funcionales detectadas que impidan el cierre. Se conservan API-01–API-240 y los cierres de B01–B09; B11–B13 permanecen PENDIENTES. Implementación, despliegue, materialización y validación de AT-21 y pruebas siguen pendientes. Los ejemplos son ilustrativos y los escenarios previstos, sin resultados de aplicación ejecutada. La cuestión funcional previa de API-154 permanece intacta.

## Estado de implementación al cierre de I03.4

API-241–API-246 están implementadas y verificadas localmente en `1486cd8`: catálogo con búsqueda y categoría, ficha, referencias de imágenes y precio decimal; IF-09/IF-10 presentan la información pública y el aviso de consulta presencial. La [bitácora](../10_bitacora_de_desarrollo.md#i034--cierre-local-del-catálogo-y-fichas-públicas-de-merchandising) reúne las evidencias por unidad.

Las referencias de galería y la principal se validan, pero React utiliza marcadores provisionales. La entrega de fotografías permanece pendiente de [API-268 de API-B11](b11_archivos_e_imagenes.md#api-268--entrega-de-imágenes). La gestión y publicación pertenecen a I03.8; no se completa API-B10 ni API-B11 y no se acredita despliegue productivo.

## Estado de implementación al cierre local de I03.8

`c8e7eef` implementa localmente API-247–API-258 en el alcance de gestión administrativa: consulta, borradores, edición y transiciones de publicación, con validaciones, autorización y auditoría transaccional. `e7d29bd` incorpora IF-31, incluidas las referencias de imágenes y la restricción de principal. La [bitácora](../10_bitacora_de_desarrollo.md#i038--cierre-local-de-administración-de-merchandising) recoge las evidencias y la trazabilidad.

Las asociaciones y metadatos usados en las pruebas proceden de fixtures: no acreditan carga, validación real de bytes, autorización de nuevas asociaciones, gestión de galerías ni entrega mediante API-B11. Permanecen pendientes las consultas de auditoría API-B12, la validación global de AT-21, la accesibilidad global y el despliegue productivo. El catálogo sigue siendo informativo, sin inventario, carrito, pedidos ni pagos; no se declara completa API-B11 ni I03.
