# API-B05 · Gestión y localización de establecimientos

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

## Índice del bloque

- [API-B05.1 · Consultas administrativas](#api-b051--consultas-administrativas)
- [API-B05.2 · Creación y edición](#api-b052--creación-y-edición)
- [API-B05.3 · Gestión operativa y servicios](#api-b053--gestión-operativa-y-servicios)
- [API-B05.4 · Desactivación y reactivación](#api-b054--desactivación-y-reactivación)
- [API-B05.5 · Localización por proximidad](#api-b055--localización-por-proximidad)
- [API-B05.6 · Integridad, trazabilidad y cierre](#api-b056--integridad-trazabilidad-y-cierre)
- [Estado de implementación al cierre de I03.1](#estado-de-implementación-al-cierre-de-i031)

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-145–API-161 desarrollan R05F03–R05F06, [CU-02](../04_casos_de_uso.md#cu-02--localizar-el-establecimiento-más-cercano), [CU-16](../04_casos_de_uso.md#cu-16--gestionar-información-operativa-del-establecimiento) y [CU-23](../04_casos_de_uso.md#cu-23--administrar-establecimientos), con IF-02/IF-03, IF-19 e IF-26. Se conservan establecimientos, servicios concretos, catálogo común y cuenta promocional del modelo, permisos de `02`, AT-21 y las convenciones de B01/B02. La gestión de imágenes y archivos se mantiene en API-B11, sin endpoints de imágenes en B05.

**Implementación parcial anticipada en I04.5:** API-145 se implementó y verificó localmente como dependencia de IF-29, incluyendo permisos, cuatro campos, ordenación y establecimientos inactivos. En ese momento las demás operaciones seguían pendientes; véanse los [resultados y límites](../10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales) y el [estado posterior de I03.5](#estado-de-implementación-al-cierre-de-i035). No se atribuye despliegue remoto al listado.

## API-B05.1 · Consultas administrativas

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-145 · Listado administrativo

`GET /api/v1/admin/establishments` exige administrador general autenticado y activo. Devuelve `200 OK` con `items` de objetos con exactamente `id` como string decimal BIGINT, `tradeName` y `address` como textos no nulos y `active` como boolean. Incluye locales activos e inactivos; una colección vacía conserva `items: []`.

Se ordena por `tradeName` alfabéticamente sin distinguir mayúsculas, con `id` ascendente como desempate, coherente con API-43. No admite filtros, búsqueda, ordenación configurable ni paginación. Es una consulta privada de solo lectura y no sustituye el listado público de B01.

### API-146 · Detalle administrativo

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

Son los campos públicos de `EstablishmentDetail` más `active`, con nulabilidad de coordenadas adaptada al local inactivo. Las propiedades están presentes y las ausencias usan `null`. En cada servicio, `type.id` permite identificar el tipo para la edición, sin duplicarlo en otra propiedad de respuesta. No se exponen cuentas, saldos o datos personales ajenos ni se crea mantenimiento de tipos. Las relaciones de imágenes se conservan en el modelo, con contratos definidos en API-B11, sin añadir campos de archivo a estas representaciones.

## API-B05.2 · Creación y edición

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-147 · Creación de establecimientos

`POST /api/v1/admin/establishments` exige administrador general autenticado y activo y CSRF. Su cuerpo JSON será estricto:

| Propiedad | Entrada |
| --- | --- |
| `tradeName`, `address` | Textos obligatorios no blancos |
| `active` | boolean obligatorio; no se presupone un estado inicial |
| `description` | Texto opcional o `null` |
| `latitude`, `longitude` | Números JSON o `null`, con validación conjunta; obligatorios y no nulos si `active` es verdadero |
| `openingHours`, `contactPhone`, `contactEmail`, `operationalNotices` | Textos iniciales opcionales o `null`, conforme al modelo |
| `services` | Array opcional de entradas de creación de API-150; omitirlo no crea servicios; no admite `null` |

Los textos opcionales omitidos y las coordenadas ausentes permitidas se representan como `null`; no se inventan valores de negocio. Se aplican [5.3.5 del modelo](../05_modelo_de_datos.md#535-establecimientos-y-servicios) y API-14: ambas coordenadas nulas o ambas presentes, latitud en [−90, 90] y longitud en [−180, 180], sin valores especiales ni conversiones indiscriminadas de cadenas. La precisión física `NUMERIC(9,6)` y su conversión deberán verificarse al implementar, sin sustituir la validación de entrada. Los contactos informados se validarán conforme al modelo, sin unicidad de correo de contacto ni longitudes arbitrarias nuevas.

Se crean establecimiento, cuenta promocional con saldo cero y servicios iniciales en una única transacción, según [5.4.2](../05_modelo_de_datos.md#542-creación-de-titulares-establecimientos-y-servicios). Cada servicio inicial exige `typeId` existente y `available` explícito, con nombre y descripción opcionales; no recibe identificador desde el cliente. Un fallo revierte todo. La respuesta será `201 Created` con `AdminEstablishment`; `Location` podrá identificar el detalle administrativo definido en API-146. No se registran movimientos ficticios de apertura.

### API-148 · Edición administrativa

`PATCH /api/v1/admin/establishments/{id}` exige administrador general autenticado y activo y CSRF. Admite parcialmente las propiedades de datos de API-147, excluyendo `active` y `services`; tampoco acepta `id`. Los campos omitidos conservan su valor y los opcionales admiten `null` según el modelo. `tradeName` y `address`, si se informan, siguen siendo textos no blancos y no admiten `null`. La configuración de servicios se realiza mediante API-150 y el estado mediante API-154/API-155.

Se valida el resultado combinado con los datos persistidos: no se puede dejar una sola coordenada informada ni un local activo sin ambas coordenadas válidas. Un cambio parcial de coordenadas no exime de esa coherencia final. Identidad, relaciones, servicios, cuenta e históricos se conservan. Devuelve `200 OK` con `AdminEstablishment` actualizado.

## API-B05.3 · Gestión operativa y servicios

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-149 · Catálogo común de tipos

`GET /api/v1/admin/service-types` exige administrador general autenticado y activo. Devuelve `200 OK` con `items` de objetos con exactamente `id` como string decimal BIGINT y `name` como texto no blanco, reutilizando el tipo de API-13. El orden será alfabético por `name` sin distinguir mayúsculas, con `id` ascendente como desempate. No admite parámetros configurables ni paginación.

Es una consulta del catálogo `service_types`; no se añaden operaciones de mantenimiento. Su composición inicial continúa pendiente para los datos de demostración según [4.1.6 del modelo](../05_modelo_de_datos.md#416-service_types); los nombres de los ejemplos no fijan ese catálogo.

### API-150 · Configuración estructural de servicios

Son exclusivas del administrador general autenticado y activo, con CSRF:

- `POST /api/v1/admin/establishments/{id}/services`: crea un servicio y devuelve `201 Created` con el objeto de servicio de API-13.
- `PATCH /api/v1/admin/establishments/{id}/services/{serviceId}`: edita parcialmente uno existente y devuelve `200 OK` con ese objeto actualizado.

| Propiedad | Creación | Edición parcial |
| --- | --- | --- |
| `typeId` | string decimal BIGINT obligatorio de un tipo existente | Opcional; si se informa debe identificar un tipo existente |
| `name`, `description` | Textos opcionales o `null`; omitidos se representan como `null` | Omitidos conservan valor; admiten `null` |
| `available` | boolean obligatorio, explícito y sin valor inicial supuesto | boolean opcional, no admite `null` |

Los cuerpos son estrictos, sin `id` o identificador de establecimiento impuestos desde el cuerpo. Se comprueba existencia del tipo y pertenencia del servicio al local de la ruta; un tipo no válido para la entrada produce `422`, sin crear o modificar el servicio. Se permiten varios servicios del mismo tipo y nombres repetidos. Los servicios iniciales de API-147 utilizan este mismo esquema de creación, aplicando sus efectos una sola vez en la transacción de alta. No hay eliminación física; `available` no equivale a una plaza o reserva de aparcamiento.

### API-151 · Consulta operativa

`GET /api/v1/establishments/{id}/operational-info` exige gestor autenticado y activo con ese establecimiento asignado, o administrador general autenticado y activo en cualquier local. Devuelve `200 OK` con `OperationalInfo`, objeto de exactamente `tradeName`, `openingHours`, `contactPhone`, `contactEmail`, `operationalNotices` y `services`.

`tradeName` es el nombre comercial no vacío, también para locales inactivos, y se proporciona solo como lectura. Los cuatro datos operativos son textos o `null`; `services` reutiliza el array de API-13/API-44, incluidos servicios disponibles y no disponibles. Sus nombres, descripciones y tipos se muestran para identificar los servicios existentes, sin conceder al gestor edición estructural. No se añaden columnas ni se expone el estado administrativo como campo editable de esta operación.

### API-152 · Edición operativa

`PATCH /api/v1/establishments/{id}/operational-info` mantiene los permisos de API-151 y exige CSRF. Su cuerpo estricto admite exclusivamente `openingHours`, `contactPhone`, `contactEmail` y `operationalNotices`, textos opcionales con `null` cuando no tengan valor. Los omitidos se conservan. Se rechazan campos estructurales, `active`, `services` y propiedades desconocidas.

El servidor comprueba la asignación efectiva, no un establecimiento indicado libremente desde React. Devuelve `200 OK` con `OperationalInfo` actualizado. Las imágenes operativas de R05F04 siguen en API-B11; esta operación no introduce sus endpoints ni modifica el ámbito funcional de IF-19.

### API-153 · Disponibilidad de servicios

`PATCH /api/v1/establishments/{id}/services/{serviceId}/availability` mantiene la autorización de gestor asignado o administrador general, con cuenta activa y CSRF. El cuerpo contendrá exactamente:

```json
{
  "available": false
}
```

El ejemplo es ilustrativo. `available` es boolean obligatorio y no admite `null`; el servidor verifica la pertenencia del servicio y solo modifica ese campo. Devuelve `200 OK` con el servicio actualizado de API-13. No permite alterar `typeId`, `name` o `description`, ni sustituye las reglas de bloques, plazas y reservas de aparcamiento.

## API-B05.4 · Desactivación y reactivación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-154 · Desactivación

`POST /api/v1/admin/establishments/{id}/deactivate` es exclusivo del administrador general autenticado y activo, con CSRF, sin cuerpo de negocio. Debe comprobar que no existan reservas futuras confirmadas de eventos, salidas organizadas o aparcamiento. Si existen devuelve `409 Conflict` sin cambios, mediante la coordinación con nuevas reservas de AT-21 y [5.4.2/5.4.7–5.4.10 del modelo](../05_modelo_de_datos.md#542-creación-de-titulares-establecimientos-y-servicios).

Una reserva `confirmed` bloquea mientras el fin del recurso sea estrictamente posterior al instante actual, incluso si ya ha comenzado: `expectedEndAt` para eventos y salidas y `endsAt` para aparcamiento. En el instante exacto de finalización deja de bloquear. Se utiliza la relación con el establecimiento actual del recurso; esta comprobación no cancela reservas ni genera reintegros.

Una desactivación correcta devuelve `200 OK` con exactamente `{"active": false}`. Conserva recursos, servicios, cuenta promocional, saldo e históricos; excluye el establecimiento del catálogo y de proximidad e impide nuevas reservas. No cancela reservas ni devuelve créditos automáticamente.

### API-155 · Reactivación

`POST /api/v1/admin/establishments/{id}/activate` mantiene el acceso administrativo, cuenta activa y CSRF, sin cuerpo de negocio. Exige ambas coordenadas válidas. Si el local inactivo carece de ellas, el conflicto con su estado actual produce `409 Conflict` según API-22: deben completarse mediante API-148 antes de activar; no es un error estructural de un cuerpo inexistente.

Devuelve `200 OK` con exactamente `{"active": true}` y recupera el acceso al catálogo público y la comparación por proximidad. No restaura reservas canceladas ni altera los estados particulares de recursos conservados. Pedir un estado ya aplicado devuelve `409 Conflict`, tanto al activar como al desactivar.

### API-156 · Seguridad y concurrencia del estado

Ambas acciones revalidan autenticación, cuenta activa del actor y rol general y exigen CSRF. El estado y la comprobación de nuevas reservas deben coordinarse transaccionalmente; una lectura previa aislada no impide una reserva concurrente. Los cambios confirmados requieren el registro común exigido por R12 y confirmación o reversión conjunta.

Un rechazo conserva datos, estado y recursos y no genera una auditoría de operación completada. Se mantienen la propuesta global de bloqueos pendiente de validación de AT-21 y las garantías del modelo. No se añade eliminación física de establecimientos.

## API-B05.5 · Localización por proximidad

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-157 · Obtención de ubicación

La proximidad se realizará en React. Solo una acción expresa en IF-02 solicitará geolocalización al navegador. Los locales se obtienen reutilizando `GET /api/v1/establishments`; `EstablishmentSummary` se amplía con `latitude` y `longitude`, números JSON obligatorios en los locales activos que devuelve esa consulta. Es una ampliación posterior autorizada de API-09, sin cambiar almacenamiento, permisos ni el orden de API-43.

No se crea una petición HTTP de proximidad ni se envían coordenadas del visitante al backend. La actualización de API-09, API-10 y los ejemplos públicos de API-46 se identifica como posterior a la revisión original de B01 del 02/11/2026; aquella fecha y su contexto no se reescriben como si hubieran aprobado esta ampliación.

### API-158 · Cálculo y presentación

React calcula mediante Haversine la distancia geográfica aproximada entre la posición autorizada y cada establecimiento activo. Identifica el más cercano, presenta una distancia aproximada comprensible y permite abrir IF-03 desde IF-02. No calcula rutas, tráfico o tiempos de viaje ni requiere servicios cartográficos externos.

El flujo será: acción de proximidad → autorización del navegador y posición temporal utilizable → reutilización u obtención del listado público sin coordenadas personales en la petición → cálculo local y presentación → acceso opcional a la ficha pública existente. Los datos de proximidad son derivados de interfaz, no propiedades persistentes ni un nuevo cuerpo de respuesta de la API.

### API-159 · Privacidad y excepciones

La funcionalidad es pública y no requiere sesión. El permiso se solicita únicamente al activar la búsqueda; la posición se utiliza temporalmente para esa consulta, sin enviarla al backend, persistirla o mantener un historial del visitante. No se incorpora seguimiento continuo.

Si se deniega el permiso, falla la obtención o no hay geolocalización utilizable, se mantiene el listado manual. Si no existen locales activos se informa sin inventar un resultado cercano. No se confunden distancia geográfica aproximada y navegación por carretera.

## API-B05.6 · Integridad, trazabilidad y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-160 · Validación, autorización y errores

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

### API-161 · Integridad y trazabilidad de establecimientos

Se crea atómicamente establecimiento, cuenta promocional y servicios iniciales, conservando relaciones e históricos. Las desactivaciones se coordinan con reservas concurrentes y no aplican los efectos distintos de desactivar una cuenta de usuario. R12 exige una auditoría común de la actuación administrativa cuando corresponda, sin duplicarla por cada efecto interno; un fallo del registro obligatorio revierte la operación según [5.4.13 del modelo](../05_modelo_de_datos.md#5413-auditoría-única-permisos-e-inmutabilidad).

La proximidad no escribe ni genera registros de posiciones. Se reutilizan el modelo y AT-21 sin tablas o mecanismos paralelos; la materialización de restricciones y la validación real de transacciones, bloqueos, concurrencia y seguridad siguen pendientes según AT-17. La cuenta y movimientos promocionales conservan los contratos de B04, las reservas los de B09 y las imágenes los de B11; no se desarrollan aquí esos módulos.

### Ejemplos HTTP de API-B05

Son ejemplos **ilustrativos, no ejecutados**, con datos ficticios y escenarios alternativos expresamente indicados. Los nombres y tipos usados no aprueban el catálogo de demostración. El alta y las ediciones usan el local 10; el local 11 representa el caso inactivo sin coordenadas. Las cookies y tokens son ficticios; se mantienen las convenciones de B02 y el host ilustrativo de API-46. Las cabeceras mostradas son las relevantes para el contrato. Todas las mutaciones privadas necesitan sesión activa, Origin y CSRF; las consultas privadas no requieren token CSRF.

Los servicios 50 y 51 pertenecen al local 10 y se muestran en orden de API-44. La configuración de servicios no representa reservas de aparcamiento. Las variantes de error no presuponen que la operación anterior haya alterado datos; cada nota indica la precondición.

#### Ejemplo B05-01 · Listado administrativo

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

#### Ejemplo B05-02 · Detalle administrativo de un inactivo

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

#### Ejemplo B05-03 · Alta activa con servicios iniciales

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

#### Ejemplo B05-04 · Alta inactiva sin coordenadas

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

#### Ejemplo B05-05 · Edición administrativa parcial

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

#### Ejemplo B05-06 · Catálogo común de tipos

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

#### Ejemplo B05-07 · Alta de servicio del mismo tipo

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

#### Ejemplo B05-08 · Edición estructural del servicio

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

#### Ejemplo B05-09 · Consulta operativa del gestor asignado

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
  "tradeName": "Garaje del Este",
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

#### Ejemplo B05-10 · Edición operativa y borrado de un opcional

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
  "tradeName": "Garaje del Este",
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

#### Ejemplo B05-11 · Cambio exclusivo de disponibilidad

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

#### Ejemplo B05-12 · Desactivación bloqueada por reservas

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

#### Ejemplo B05-13 · Desactivación correcta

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

#### Ejemplo B05-14 · Reactivación con coordenadas válidas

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

#### Ejemplo B05-15 · Estado ya aplicado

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

#### Ejemplo B05-16 · Reactivación sin coordenadas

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

#### Ejemplo B05-17 · Alta activa sin coordenadas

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

#### Ejemplo B05-18 · Gestor sin permiso administrativo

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

#### Ejemplo B05-19 · Campo estructural en edición operativa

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

#### Ejemplo B05-20 · Servicio ajeno al establecimiento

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

#### Ejemplo B05-21 · Servicio inicial sin disponibilidad explícita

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

#### Ejemplo B05-22 · Coordenada fuera de rango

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

#### Ejemplo B05-23 · Consulta privada sin sesión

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

#### Ejemplo B05-24 · Identificador de ruta inválido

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

#### Ejemplo B05-25 · Listado público ampliado para React

Escenario alternativo con un único local activo, sin descripción ni servicios. Se muestra el [resumen público vigente de API-09](b01_convenciones_generales_y_consulta_publica.md#api-09--campos-de-establishmentsummary). El permiso de geolocalización y el cálculo de Haversine ocurren en el navegador.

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
      "longitude": -0.376288,
      "description": null,
      "services": []
    }
  ]
}
```

#### Ejemplo B05-26 · Ficha pública de un inactivo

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

#### Ejemplo B05-27 · Tipo de servicio inexistente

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

#### Ejemplo B05-28 · Mutación sin token CSRF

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

### Matriz de trazabilidad prevista de API-B05

Las siguientes relaciones reutilizan tareas y pruebas de [R05 del RFTP](../03_requisitos_rftp.md#r05--franquicia-y-establecimientos). Son cobertura **prevista**, sin ejecución acreditada. La validación HTTP y las carreras concurrentes se completarán según AT-17/AT-21; las referencias funcionales no prueban por sí solas cada esquema o cabecera.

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

### Escenarios de verificación previstos de API-B05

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
| Consulta y edición operativa del gestor asignado y del administrador general | R05F04T01P01/R05F04T01P02/R05F04T02P01/R05F04T03P01/R05F04T03P02; seis propiedades de OperationalInfo |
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
| Listado público y detalle conservan números de coordenadas y strings BIGINT | API-09/API-10/API-157; comprobar esquema, privacidad y ausencia de cambios en el orden API-43 |

Los ejemplos JSON y la revisión documental no acreditan estos escenarios. La integración de HTTP y PostgreSQL 18, los componentes React y el recorrido en navegador se verificarán conforme a AT-17, con Vitest, Supertest, React Testing Library y Playwright según corresponda. Quedan pendientes preparación de datos reproducibles, implementación, comandos de ejecución, resultados y trazabilidad a código y commits del autor.

### Resultado de la revisión integral de API-B05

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

## Estado de implementación al cierre de I03.1

`67fb446` implementa y verifica localmente API-157–API-159 en IF-02: solicitud de posición solo por acción expresa, Haversine en el navegador sobre el listado público existente, distancia geográfica aproximada y acceso a IF-03. El [componente](../../frontend/src/features/establishments/EstablishmentsPage/ProximitySearch/ProximitySearch.jsx) utiliza la posición solo durante la consulta y conserva en estado local el resultado derivado, sin coordenadas personales en HTTP, almacenamiento persistente, historial o caché pública. No hay endpoint nuevo ni modificación de `GET /api/v1/establishments`, su representación o su orden; solo se consideran los activos que devuelve ese contrato.

La consulta manual sigue disponible ante denegación, fallo, falta de geolocalización utilizable o catálogo vacío. La actualización del catálogo descarta resultados y callbacks anteriores; no se realiza seguimiento continuo. La [bitácora de I03.1](../10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad) concentra las pruebas por unidad y distingue React con dobles de la integración con Chrome y PostgreSQL 18.6 reales; la posición y los permisos se emulan. La observación de la portada publicada no acredita verificación remota de esta funcionalidad.

En aquel cierre solo se acreditó I03.1; los avances posteriores de gestión se recogen separadamente en el estado de I03.5. No se añadieron mapas, servicios cartográficos o historial de ubicaciones.

## Estado de implementación al cierre de I03.5

API-145 se reutiliza de I04.5; `5dffedd` implementa localmente API-146–API-156 y `07eceea` incorpora [IF-19](../../frontend/src/features/management/OperationalInfoPage/OperationalInfoPage.jsx), [IF-26](../../frontend/src/features/admin/AdminEstablishmentsPage/AdminEstablishmentsPage.jsx) y la [integración](../../frontend/tests/integration/establishment-management-browser-postgres.test.jsx). Incluyen establecimiento activo o inactivo, servicios, gestión operativa limitada al gestor asignado o administrador, autorización vigente y auditoría transaccional. IF-26 enlaza a IF-19 para editar datos operativos; el estado y las reservas se conservan sin cancelaciones automáticas.

El [cierre en bitácora](../10_bitacora_de_desarrollo.md#i035--cierre-local-de-gestión-de-establecimientos-y-servicios) distingue la integración Chrome/React/Express/PostgreSQL de las pruebas PostgreSQL anteriores, incluida la coordinación con confirmación de aparcamiento. Las imágenes de API-B11, la integración de confirmaciones de eventos y salidas con la desactivación, el protocolo global AT-21, la accesibilidad global y el despliegue productivo permanecen pendientes. No se declara cerrada API-B11 ni toda la experiencia con imágenes.
