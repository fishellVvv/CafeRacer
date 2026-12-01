# API-B07 · Eventos y salidas organizadas

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Seguimiento de API-B07](../09_contratos_api.md#49-seguimiento-interno-de-api-b07) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

**Estado documental del bloque:** DEFINIDO DOCUMENTALMENTE. API-187–API-204 están CONFIRMADAS. El [cierre local de I03.3](#estado-de-implementación-al-cierre-de-i033) acredita API-187–API-189. La [gestión de I03.7](#estado-de-implementación-al-cierre-local-de-i037) incorpora publicación, retirada y cancelación completa. I05 integra reservas y cancelaciones individuales e I06.1 incorpora imágenes y GPX en los contextos autorizados. La verificación productiva del bloque permanece pendiente.

## Índice del bloque

- [API-B07.1 · Agenda y consultas públicas](#api-b071--agenda-y-consultas-públicas)
- [API-B07.2 · Datos y validaciones](#api-b072--datos-y-validaciones)
- [API-B07.3 · Gestión de eventos](#api-b073--gestión-de-eventos)
- [API-B07.4 · Gestión de salidas](#api-b074--gestión-de-salidas)
- [API-B07.5 · Publicación, retirada y cancelación](#api-b075--publicación-retirada-y-cancelación)
- [API-B07.6 · Integridad, trazabilidad y cierre](#api-b076--integridad-trazabilidad-y-cierre)
- [Estado de implementación al cierre de I03.3](#estado-de-implementación-al-cierre-de-i033)

## Convenciones compartidas

Se reutilizan API-B01/API-B02: BIGINT como strings decimales válidos, instantes RFC 3339 con zona explícita en entrada y UTC con `Z` en salida, números enteros sin conversiones implícitas, opcionales presentes con `null` en respuestas, colecciones bajo `items` y objetos individuales directos. Las respuestas correctas usan `application/json`; los errores, RFC 9457 y `application/problem+json`, con los códigos existentes de API-34 y JSON Pointer para incidencias del cuerpo.

Las operaciones privadas exigen sesión, cuenta activa y autorización efectiva: gestor asignado al establecimiento de la URL o administrador general en su ámbito global. El recurso existente debe pertenecer al establecimiento contextual; modificar un identificador no acredita permiso. Un ámbito insuficiente produce `403` y un recurso inexistente o ajeno al contexto previamente autorizado, `404`. Las mutaciones exigen origen y `X-CSRF-Token`; las consultas no exigen CSRF. Las respuestas privadas llevan `Cache-Control: no-store`, conforme a API-81.

El alcance se relaciona con R07/R08, [CU-04](../04_casos_de_uso.md#cu-04--consultar-eventos-y-salidas-organizadas), [CU-17](../04_casos_de_uso.md#cu-17--gestionar-eventos-del-establecimiento), [CU-18](../04_casos_de_uso.md#cu-18--gestionar-salidas-organizadas), IF-06/IF-07/IF-08/IF-20/IF-21 y P-04. Las reglas de calendario, protección y cancelación se apoyan en [5.3.10](../05_modelo_de_datos.md#5310-modalidades-publicación-y-calendario-de-actividades) y [5.4.7–5.4.10 del modelo](../05_modelo_de_datos.md#547-capacidad-y-modificación-de-recursos), sin alterar entidades o decisiones AT.

## API-B07.1 · Agenda y consultas públicas

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-187 · Consulta de la agenda unificada

`GET /api/v1/activities` es público y de solo lectura. Admite únicamente `type=all`, `type=events` o `type=rides`; la omisión equivale a `all`. Devuelve `200 OK` con `items` de `ActivitySummary`, incluido `items: []`.

Incluye actividades `published` con `expectedEndAt` estrictamente posterior al instante actual: próximas o en curso. También incluye las canceladas que conserven publicación y cumplan ese criterio temporal. Orden: `startsAt` ascendente, después `type` ascendente (`event` antes de `ride`) y, dentro del tipo, `id` ascendente como valor BIGINT. El par tipo/identificador distingue recursos de tablas diferentes.

No incorpora búsqueda, calendario avanzado, filtros adicionales, ordenación configurable ni paginación inicial. Valores de `type` inválidos, parámetros desconocidos o repeticiones indebidas producen `400` según API-38. El filtro temporal de agenda no determina la accesibilidad de la ficha por identificador.

### API-188 · Representación común

`ActivitySummary`, utilizado en el listado público de Agenda (IF-06) y en las tarjetas de Inicio (IF-01), contiene exactamente diez propiedades. Los ocho campos comprendidos entre `type` y `cancelled` también se utilizan en las fichas y los resúmenes privados.

| Propiedad | Tipo y significado |
| --- | --- |
| `type` | `event` o `ride` |
| `id` | string decimal BIGINT del evento o salida |
| `title` | string no blanco |
| `establishmentId` | string decimal BIGINT del establecimiento organizador |
| `establishmentName` | string con su nombre comercial |
| `startsAt`, `expectedEndAt` | strings RFC 3339 UTC; fin posterior al inicio |
| `cancelled` | boolean, independiente de la publicación |
| `description` | string no blanco en eventos; string no blanco o `null` en salidas |
| `meetingPoint` | `null` en eventos; string no blanco en salidas |

No incluye reservas individuales ni estados administrativos adicionales.

### API-189 · Fichas y disponibilidad públicas

| Operación pública | Respuesta `200 OK` |
| --- | --- |
| `GET /api/v1/events/{id}` | `EventDetail` directo; `type` fijo `event` |
| `GET /api/v1/organized-rides/{id}` | `OrganizedRideDetail` directo; `type` fijo `ride` |

Ambas son accesibles sin autenticación ni CSRF solo si el recurso está `published`, incluso después de finalizar. Un inexistente, no publicado o retirado devuelve `404`, sin revelar diferencias administrativas. La cancelación no retira por sí misma una ficha publicada.

| Representación | Campos adicionales a los ocho campos comunes de API-188 |
| --- | --- |
| `EventDetail` (15 propiedades) | `description`: string no blanco; `accessMode`: `informational`, `registered_users` o `active_members`; `capacity`, `creditCost`: integer o `null`; `registrationStartsAt`, `registrationEndsAt`: string RFC 3339 UTC o `null`; `availablePlaces`: integer o `null` |
| `OrganizedRideDetail` (17 propiedades) | `description`, `participationConditions`: string o `null`; `meetingPoint`: string no blanco; `capacity`: integer positivo; `creditCost`: integer no negativo; `registrationStartsAt`, `registrationEndsAt`: string RFC 3339 UTC; `availablePlaces`: integer; `route`: objeto `RouteDetail` de API-164, con los puntos de API-165 |

`availablePlaces` se calcula como `capacity` menos reservas `confirmed`, sin almacenarlo. En un evento informativo, los cuatro campos de reserva y su disponibilidad derivada son `null`. Una cifra positiva no garantiza una reserva futura ni habilita inscripción: cancelación, plazos, modalidad y demás condiciones siguen vigentes. Las canceladas dejan de contar como confirmadas.

`route` reutiliza las doce propiedades de `RouteDetail`, aunque la ruta no esté publicada por separado; no expone los campos administrativos de `ManagedRouteDetail`. Esta exposición queda limitada a la ficha de salida autorizada y no habilita `GET /api/v1/routes/{id}` para una ruta privada. La accesibilidad de salidas comprende el contexto público de esta decisión y los ámbitos privados de API-196; una descarga sigue exigiendo todos los permisos de API-184, sin conceder membresía ni exigir reserva previa. No se añade `accessMode` a una salida.

Las reservas efectivas corresponden a API-B09. Las imágenes conservan API-B11 y no se añaden campos de imagen; el GPX conserva API-181–API-184, su almacenamiento privado y sus condiciones de descarga.

## API-B07.2 · Datos y validaciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-190 · Datos de entrada de eventos

| Propiedad | Tipo y condición de entrada |
| --- | --- |
| `title`, `description` | strings obligatorios al crear, no vacíos ni blancos |
| `startsAt`, `expectedEndAt` | Instantes obligatorios al crear, RFC 3339 con zona explícita; fin posterior al inicio |
| `accessMode` | Obligatorio al crear: `informational`, `registered_users` o `active_members` |
| `capacity` | integer positivo o `null` |
| `creditCost` | integer no negativo o `null` |
| `registrationStartsAt`, `registrationEndsAt` | Instantes RFC 3339 con zona explícita o `null` |

Para `informational` los cuatro valores de reserva son `null`. Para las modalidades reservables deben estar presentes y ser válidos. Se conserva la ausencia de datos de reserva en informativos; la conversión desde una modalidad reservable exige los cuatro `null` explícitos de API-195. No se incorpora aprobación central para elegir modalidad.

### API-191 · Datos de entrada de salidas

| Propiedad | Tipo y condición de entrada |
| --- | --- |
| `title`, `meetingPoint` | strings obligatorios al crear, no vacíos ni blancos |
| `description`, `participationConditions` | strings opcionales o `null`; no blancos si se informan |
| `routeId` | string decimal BIGINT obligatorio al crear |
| `startsAt`, `expectedEndAt` | Instantes obligatorios al crear, RFC 3339 con zona explícita; fin posterior al inicio |
| `capacity` | integer positivo obligatorio al crear |
| `creditCost` | integer no negativo obligatorio al crear |
| `registrationStartsAt`, `registrationEndsAt` | Instantes obligatorios al crear, RFC 3339 con zona explícita |

La ruta debe existir, ser elegible para el establecimiento y conservar el recorrido completo de API-171. El objeto `route` de la respuesta identifica esa relación mediante su propio `id`; no se duplica `routeId` en la respuesta. Toda salida requiere membresía activa para reservar, incluso con coste cero; el cuerpo no admite `accessMode`.

### API-192 · Reglas y validaciones comunes

Se aplican Zod, cuerpos estrictos y los tipos de API-05/API-19/API-25/API-27: sin conversiones indiscriminadas, con instantes finitos y zona explícita y enteros válidos dentro del rango del modelo. Se comprueba `registrationStartsAt < registrationEndsAt <= startsAt` cuando existe inscripción. Su apertura es inclusiva y su cierre exclusivo; no se cambia esa regla al representar fechas en UTC.

Tras un PATCH se valida el recurso completo, combinando la propuesta con los valores conservados. Los campos omitidos mantienen su valor; solo los anulables admiten `null`. Los errores de datos o coherencia del cuerpo producen `422`, mientras la protección, el aforo confirmado, el estado o el plazo generan los conflictos `409` de las operaciones correspondientes. `availablePlaces`, estados, imágenes, GPX y datos administrativos no se aceptan como datos comunes de entrada.

## API-B07.3 · Gestión de eventos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-193 · Consultas privadas

| Operación | Respuesta `200 OK` |
| --- | --- |
| `GET /api/v1/establishments/{establishmentId}/events` | `items` de `ManagedActivitySummary`, con `type: event`, y `pagination` |
| `GET /api/v1/establishments/{establishmentId}/events/{eventId}` | `ManagedEventDetail` directo |

Acceden el gestor asignado y el administrador general, autenticados y activos. Incluyen todos los estados, también no publicados, retirados, cancelados y finalizados. El listado se ordena por `startsAt` descendente e `id` ascendente como desempate. Admite `page` y `pageSize` como enteros positivos, con valores predeterminados 1 y 20 y tamaño máximo 100. Devuelve `pagination: { page, pageSize, hasNextPage }`; una página vacía conserva `items: []`.

Los filtros opcionales combinables se aplican antes de paginar: `name` busca una subcadena del título sin distinguir mayúsculas, `status` admite `unpublished`, `published`, `withdrawn` o `cancelled`, y `period` admite `upcoming` o `past` según si `startsAt` es posterior o igual al instante de consulta, o anterior, respectivamente. `cancelled` selecciona las actividades canceladas con independencia de su publicación; los demás estados seleccionan el estado de publicación sin excluir canceladas. Valores vacíos, repetidos o no admitidos y parámetros desconocidos producen `400`. La ordenación no es configurable.

`ManagedActivitySummary` contiene los ocho campos comunes de API-188 y `publicationStatus`, nueve propiedades en total. `ManagedEventDetail` añade únicamente esa propiedad a `EventDetail`, con dieciséis en total. Su dominio es `unpublished`, `published` o `withdrawn`; `cancelled` sigue siendo independiente. No se incluyen participantes ni reservas individuales.

### API-194 · Creación y edición

| Operación privada | Entrada | Respuesta |
| --- | --- | --- |
| `POST /api/v1/establishments/{establishmentId}/events` | API-190; establecimiento determinado por el contexto autorizado | `201 Created` con `ManagedEventDetail` y `Location` del detalle privado |
| `PATCH /api/v1/establishments/{establishmentId}/events/{eventId}` | Campos parciales de API-190; excepción administrativa de API-198 | `200 OK` con `ManagedEventDetail` actualizado |

Se aplican los permisos y CSRF compartidos. La creación fija `publicationStatus: unpublished` y `cancelled: false`. Ningún actor impone libremente el establecimiento durante el alta contextual. El gestor decide cualquiera de las tres modalidades sin aprobación central. Publicación y cancelación no son campos editables por PATCH; se utilizan sus acciones específicas.

### API-195 · Modalidades y protección

La conversión de reservable a `informational` solo se permite sin reservas `confirmed`. El PATCH debe incluir `accessMode: informational` y `null` explícito para `capacity`, `creditCost`, `registrationStartsAt` y `registrationEndsAt`. Conserva reservas canceladas y sus referencias históricas; no cancela reservas ni crea movimientos de créditos por sí misma.

Con reservas confirmadas se permiten cambios descriptivos y capacidad no inferior al número confirmado. Se bloquean los cambios de inicio y fin, establecimiento, modalidad y coste. Una capacidad no positiva es un dato inválido (`422`); una capacidad válida como entero pero inferior a las confirmadas o un cambio protegido genera `409`. La conversión y las confirmaciones concurrentes deben coordinarse transaccionalmente: una comprobación previa aislada no basta. Las imágenes siguen en API-B11.

## API-B07.4 · Gestión de salidas

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-196 · Consultas privadas

| Operación | Respuesta `200 OK` |
| --- | --- |
| `GET /api/v1/establishments/{establishmentId}/organized-rides` | `items` de `ManagedActivitySummary`, con `type: ride`, y `pagination` |
| `GET /api/v1/establishments/{establishmentId}/organized-rides/{rideId}` | `ManagedOrganizedRideDetail` directo |

Acceden gestores autorizados para el establecimiento y el administrador general, con sesión y cuenta activa. Se aplican los mismos filtros, paginación, ordenación y condiciones de consulta de API-193.

`ManagedOrganizedRideDetail` reutiliza las diecisiete propiedades de `OrganizedRideDetail` y añade solo `publicationStatus`: dieciocho en total. Conserva el objeto `route` de API-164, incluso para rutas no publicadas. La autorización privada no convierte ese recorrido en una ficha pública independiente.

### API-197 · Creación, edición y selección de rutas

| Operación privada | Entrada | Respuesta |
| --- | --- | --- |
| `POST /api/v1/establishments/{establishmentId}/organized-rides` | API-191; establecimiento determinado por el contexto autorizado | `201 Created` con `ManagedOrganizedRideDetail` y `Location` del detalle privado |
| `PATCH /api/v1/establishments/{establishmentId}/organized-rides/{rideId}` | Campos parciales de API-191; excepción administrativa de API-198 | `200 OK` con `ManagedOrganizedRideDetail` actualizado |

La creación fija `unpublished` y `cancelled: false`; se aplican sesiones, cuenta activa, permisos y CSRF. El gestor puede seleccionar rutas publicadas o rutas no publicadas que sigan bajo responsabilidad de su establecimiento. El administrador general puede asociar rutas publicadas y rutas no publicadas bajo gestión central (`responsibleEstablishmentId: null`). Las rutas privadas locales solo son elegibles si pertenecen al establecimiento organizador, también cuando actúa el administrador. En todos los casos, el recorrido debe estar completo; se conservan R06/R08 y las protecciones de API-198.

La selección de ruta o la reasignación de organizador valida el conjunto final. Una retirada posterior de la ruta conserva las asociaciones existentes; no las publica, elimina ni convierte una edición descriptiva en una nueva asociación. Un identificador del cuerpo inválido o referencia inexistente produce `422`; la falta de autorización para utilizar una ruta produce `403`, y su estado incompleto incompatible con la asociación, `409`.

### API-198 · Protección y reasignación administrativa

Con reservas confirmadas se bloquean cambios de inicio y fin, punto de encuentro, establecimiento, ruta y coste. Se permiten cambios descriptivos y capacidad no inferior a las confirmadas, con la misma distinción `422`/`409` de API-195.

El administrador puede incluir `establishmentId` en el PATCH contextual de eventos o salidas. El destino debe existir y se comprueban las protecciones; en salidas se revalida la elegibilidad de la ruta para el destino. Un gestor que intenta reasignar carece de ese permiso (`403`); ningún actor puede imponer el campo en una creación contextual. No se añade un endpoint de traslado.

El contexto de la URL autoriza sobre el recurso antes de modificarlo. Tras la reasignación, el detalle devuelto contiene el establecimiento de destino y el recurso pasa a su ámbito: la antigua URL contextual deja de identificarlo. Se conservan las referencias históricas del modelo, incluida la del establecimiento en las reservas canceladas; no se reescriben al reasignar el recurso.

## API-B07.5 · Publicación, retirada y cancelación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-199 · Operaciones de publicación y retirada

Con gestor autorizado del establecimiento o administrador general, sesión, cuenta activa, autorización efectiva y CSRF:

| Recurso | Publicación | Retirada |
| --- | --- | --- |
| Evento | `POST /api/v1/establishments/{establishmentId}/events/{eventId}/publish` | `POST /api/v1/establishments/{establishmentId}/events/{eventId}/withdraw` |
| Salida | `POST /api/v1/establishments/{establishmentId}/organized-rides/{rideId}/publish` | `POST /api/v1/establishments/{establishmentId}/organized-rides/{rideId}/withdraw` |

No reciben cuerpo de negocio. Devuelven `200 OK` con el detalle privado actualizado de su recurso.

### API-200 · Transiciones de publicación

Las únicas transiciones son `unpublished → published`, `published → withdrawn` y `withdrawn → published`. Publicar o republicar exige actividad no cancelada, datos obligatorios válidos y coherencia del recurso; en salidas, ruta válida y recorrido completo. No se exige con carácter general que el inicio sea futuro.

Publicar una ya publicada, retirar una no publicada o una publicación incompatible con la cancelación o con el estado de sus datos produce `409`, sin cambios. La cancelación es irreversible: no se añade reactivación ni un PATCH para retirarla. Una actividad cancelada puede conservar su publicación y su consulta pública, pero no publicarse o republicarse de nuevo.

### API-201 · Retirada

Retirar una actividad publicada exige ausencia de reservas futuras confirmadas; en otro caso, `409`. Cambia únicamente `publicationStatus` y conserva datos, reservas, históricos y ruta asociada, cuando exista. No cancela reservas ni devuelve créditos. La suspensión efectiva con reservas afectadas utiliza la cancelación, con sus plazos y efectos propios.

### API-202 · Cancelación

`POST /api/v1/establishments/{establishmentId}/events/{eventId}/cancel` y `POST /api/v1/establishments/{establishmentId}/organized-rides/{rideId}/cancel` son mutaciones privadas con la misma autorización y CSRF de API-199, sin cuerpo de negocio. Devuelven `200 OK` con el detalle privado y `cancelled: true`.

Se exige instante actual estrictamente anterior a `expectedEndAt`, incluso si la actividad ya comenzó. En el fin exacto o después se rechaza con `409`, aunque no existan reservas. La cancelación impide nuevas reservas, es irreversible y conserva el estado de publicación independiente; una segunda cancelación devuelve conflicto sin repetir efectos.

## API-B07.6 · Integridad, trazabilidad y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-203 · Cancelación completa y reservas

Cancelar es una actuación funcional completa: marcar actividad cancelada, impedir nuevas confirmaciones, cancelar las reservas confirmadas afectadas, reintegrar los créditos históricos efectivamente consumidos y conservar reservas y movimientos. Se evitan devoluciones duplicadas; una reserva gratuita no genera movimientos ficticios.

Actividad, reservas, cuentas, movimientos y auditoría obligatoria confirman o revierten juntos, mediante R04/R10 y AT-21. Se reutilizan [API-140–API-142](b04_sistema_de_creditos.md#api-140--consumo-de-créditos) y [5.4.10 del modelo](../05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones): el reintegro corresponde al consumo original y su cuenta, no a una tarifa actual. Se coordina la cancelación con nuevas confirmaciones y no se introduce un estado intermedio ni endpoints individuales de reservas de B09.

### API-204 · Seguridad, errores, auditoría y revisión

| Código | Aplicación |
| --- | --- |
| `400` | Identificadores de URL, parámetros o petición HTTP incorrectos |
| `401` | Falta de autenticación válida en operación privada |
| `403` | Permisos insuficientes, cuenta inactiva, reasignación no autorizada o rechazo CSRF según B02 |
| `404` | Recurso inexistente, no público o ajeno al contexto autorizado |
| `409` | Conflicto de estado, protección, capacidad confirmada o plazo |
| `422` | Datos del cuerpo inválidos, propiedades no admitidas, referencias inválidas o incoherencia de campos |

Se mantienen RFC 9457, sesiones, autorización en backend y CSRF para mutaciones, con los códigos de validación existentes. La consulta de disponibilidad no reserva plazas ni sustituye la validación transaccional de B09. No se aceptan booleanos de publicación o cancelación del cliente ni datos de reservas individuales en los cuerpos de gestión.

R12 exige un único registro común por actuación administrativa completa cuando corresponda, según [5.4.13 del modelo](../05_modelo_de_datos.md#5413-auditoría-única-permisos-e-inmutabilidad). La cancelación y sus efectos internos no duplican `operation_records`; un fallo de auditoría obligatoria revierte la actuación y un rechazo no registra un éxito. Se conserva la propuesta de bloqueos pendiente de validación de AT-21, sin mecanismos paralelos ni garantías de concurrencia ya probadas.

### Ejemplos HTTP ilustrativos

Los ejemplos son ficticios y no se han ejecutado. Son escenarios independientes salvo referencia expresa. Para las mutaciones se presuponen sesión del gestor de 1 o del administrador general, cuenta activa, `Origin: https://example.com` y `X-CSRF-Token` válido; las peticiones JSON usan `Content-Type: application/json` y `Accept: application/json`. Las consultas privadas envían la cookie de sesión sin exigir CSRF. Se omiten esas cabeceras repetidas; todas las respuestas privadas llevan `Cache-Control: no-store`. Los identificadores y nombres no corresponden a personas reales.

#### Ejemplo B07-01 · Agenda pública y filtro de tipo

Instante de referencia: `2026-11-03T10:30:00Z`. Ambos recursos están publicados; uno está en curso y el otro cancelado. No se incluyen actividades con fin igual o anterior a ese instante.

```http
GET /api/v1/activities HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "type": "event",
      "id": "30",
      "title": "Encuentro en curso",
      "establishmentId": "1",
      "establishmentName": "Garaje Central",
      "startsAt": "2026-11-03T10:00:00Z",
      "expectedEndAt": "2026-11-03T12:00:00Z",
      "cancelled": false
    },
    {
      "type": "ride",
      "id": "40",
      "title": "Salida cancelada",
      "establishmentId": "1",
      "establishmentName": "Garaje Central",
      "startsAt": "2026-11-04T09:00:00Z",
      "expectedEndAt": "2026-11-04T12:00:00Z",
      "cancelled": true
    }
  ]
}
```

`GET /api/v1/activities?type=events` devuelve solo el primer elemento; `type=rides`, solo el segundo; `type=all` equivale a la consulta mostrada. Si ninguno cumple los criterios, el resultado es `200` con `{"items": []}`. La marca de cancelación no se oculta ni convierte la actividad en reservable.

#### Ejemplo B07-02 · Creación de evento y modalidades

El contexto asigna el evento al establecimiento 1; no se envían estados ni `establishmentId`.

```http
POST /api/v1/establishments/1/events HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "title": "Encuentro de CafeRacer",
  "description": "Encuentro abierto para conocer el proyecto.",
  "startsAt": "2026-11-05T18:00:00Z",
  "expectedEndAt": "2026-11-05T20:00:00Z",
  "accessMode": "informational",
  "capacity": null,
  "creditCost": null,
  "registrationStartsAt": null,
  "registrationEndsAt": null
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Location: /api/v1/establishments/1/events/12

{
  "type": "event",
  "id": "12",
  "title": "Encuentro de CafeRacer",
  "establishmentId": "1",
  "establishmentName": "Garaje Central",
  "startsAt": "2026-11-05T18:00:00Z",
  "expectedEndAt": "2026-11-05T20:00:00Z",
  "cancelled": false,
  "description": "Encuentro abierto para conocer el proyecto.",
  "accessMode": "informational",
  "capacity": null,
  "creditCost": null,
  "registrationStartsAt": null,
  "registrationEndsAt": null,
  "availablePlaces": null,
  "publicationStatus": "unpublished"
}
```

Para ilustrar las otras dos modalidades, sendos POST independientes reutilizan título, descripción e inicio/fin anteriores y sustituyen los cinco campos siguientes. Cada uno devuelve `201` con su identificador, el detalle privado de dieciséis propiedades, `unpublished`, `cancelled: false` y disponibilidad inicial igual a capacidad.

| Modalidad | `capacity` | `creditCost` | `registrationStartsAt` | `registrationEndsAt` | Condición para reservar en B09 |
| --- | --- | --- | --- | --- | --- |
| `registered_users` | `10` | `25` | `2026-11-01T09:00:00Z` | `2026-11-05T17:00:00Z` | Cuenta activa y demás condiciones aplicables |
| `active_members` | `10` | `0` | `2026-11-01T09:00:00Z` | `2026-11-05T17:00:00Z` | Cuenta y membresía activas, también con coste cero |

#### Ejemplo B07-03 · Creación de salida con ruta privada completa

La ruta 20 existe, no está publicada y sigue bajo responsabilidad del establecimiento 1. Sus puntos forman un recorrido completo. El gestor puede asociarla sin publicarla; una descripción omitida o nula se representa como `null`.

```http
POST /api/v1/establishments/1/organized-rides HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "title": "Salida de noviembre",
  "description": null,
  "meetingPoint": "Entrada del establecimiento",
  "startsAt": "2026-11-06T09:00:00Z",
  "expectedEndAt": "2026-11-06T12:00:00Z",
  "capacity": 10,
  "creditCost": 0,
  "registrationStartsAt": "2026-11-01T09:00:00Z",
  "registrationEndsAt": "2026-11-06T08:00:00Z",
  "participationConditions": null,
  "routeId": "20"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Location: /api/v1/establishments/1/organized-rides/14

{
  "type": "ride",
  "id": "14",
  "title": "Salida de noviembre",
  "establishmentId": "1",
  "establishmentName": "Garaje Central",
  "startsAt": "2026-11-06T09:00:00Z",
  "expectedEndAt": "2026-11-06T12:00:00Z",
  "cancelled": false,
  "description": null,
  "participationConditions": null,
  "meetingPoint": "Entrada del establecimiento",
  "capacity": 10,
  "creditCost": 0,
  "registrationStartsAt": "2026-11-01T09:00:00Z",
  "registrationEndsAt": "2026-11-06T08:00:00Z",
  "availablePlaces": 10,
  "route": {
    "id": "20",
    "name": "Recorrido del establecimiento",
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
    ]
  },
  "publicationStatus": "unpublished"
}
```

El objeto `route` contiene doce propiedades y cada punto siete. No incluye publicación, origen ni responsable administrativo. El coste cero no elimina la membresía activa exigida para reservar ni los permisos propios de descarga GPX.

#### Ejemplo B07-04 · Consultas públicas, privadas e históricas

Cada fila aplica al estado indicado, sin repetir los cuerpos definidos en API-188/API-189/API-193/API-196.

| Petición GET | Condición | Resultado ilustrativo |
| --- | --- | --- |
| `/api/v1/events/12` | Recién creado, todavía no publicado | `404` |
| `/api/v1/events/12` | Después de publicarlo | `200`, detalle del ejemplo B07-02 sin `publicationStatus` |
| `/api/v1/organized-rides/14` | Salida publicada con ruta 20 todavía privada | `200`, detalle del ejemplo B07-03 sin `publicationStatus`, con el mismo recorrido contextual |
| `/api/v1/establishments/1/events` | Gestor de 1; solo existe el evento 12 | `200`, `items` con sus ocho propiedades comunes más `publicationStatus: unpublished` |
| `/api/v1/establishments/1/events/12` | Gestor de 1; recién creado | `200`, detalle privado del ejemplo B07-02 |
| `/api/v1/establishments/1/organized-rides` | Gestor de 1; solo existe la salida 14 | `200`, `items` con sus ocho propiedades comunes más `publicationStatus: unpublished` |
| `/api/v1/establishments/1/organized-rides/14` | Gestor de 1; recién creada | `200`, detalle privado del ejemplo B07-03 |
| `/api/v1/events/12` o `/api/v1/organized-rides/14` | Publicado y ya finalizado | `200`, detalle público; queda fuera de agenda, sin borrar el histórico |

La consulta pública de la salida no hace pública la ficha independiente de la ruta 20: esta sigue devolviendo `404`. La descarga por contexto de salida reutiliza API-184 y exige sus permisos; no se define aquí otra operación GPX.

#### Ejemplo B07-05 · Edición, conversión y reasignación

Conversión de un evento reservable con solo reservas canceladas; las referencias históricas permanecen. Se aplican las cabeceras comunes de mutación.

```http
PATCH /api/v1/establishments/1/events/13 HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "accessMode": "informational",
  "capacity": null,
  "creditCost": null,
  "registrationStartsAt": null,
  "registrationEndsAt": null
}
```

Devuelve `200` con `ManagedEventDetail`: modalidad informativa y los cuatro campos de reserva más `availablePlaces` a `null`. Con una reserva confirmada, la misma petición produce `409` y conserva todos los valores anteriores.

Reasignación por administrador, en un escenario sin confirmadas: el destino 2 existe y la ruta 12 está publicada y completa. El cambio de ruta y establecimiento se valida como una sola propuesta.

```http
PATCH /api/v1/establishments/1/organized-rides/14 HTTP/1.1
Host: example.com
Content-Type: application/json

{"establishmentId": "2", "routeId": "12"}
```

Devuelve `200` con `ManagedOrganizedRideDetail`, organizador 2, su nombre comercial y el `RouteDetail` de 12. La ruta privada de 1 no se arrastra como selección nueva para 2. La consulta contextual anterior por 1 devuelve `404`; el detalle pasa al contexto de 2 y las reservas canceladas conservan su referencia histórica al organizador anterior. No se transfieren las responsabilidades de las propias rutas.

| PATCH ilustrativo | Condición | Resultado |
| --- | --- | --- |
| Evento 13: `{"description": "Descripción actualizada"}` | Tiene confirmadas | `200`, detalle privado; campos protegidos sin cambios |
| Evento 13 o salida 14: `{"capacity": 2}` | Dos confirmadas | `200`, disponibilidad `0` |
| Evento 13 o salida 14: `{"capacity": 1}` | Dos confirmadas | `409`, ningún cambio |
| Evento 13: `{"creditCost": 30}` | Dos confirmadas, coste anterior `25` | `409`, coste conservado |
| Salida 14: `{"meetingPoint": "Otra ubicación"}` | Tiene confirmadas | `409`, punto conservado |
| Evento 13 o salida 14: `{"establishmentId": "2"}` | Gestor de 1 | `403`, no se reasigna |
| Salida 14: `{"routeId": "30"}` | Administrador; sin confirmadas; ruta 30 no publicada, completa y bajo gestión central | `200`, detalle privado con el recorrido de 30, sin publicar la ruta |
| Salida 14: `{"routeId": "30"}` | Gestor de 1; ruta 30 no publicada bajo gestión central | `403`, sin cambiar la asociación |
| Salida 14: `{"routeId": "21"}` | Administrador; ruta 21 privada bajo responsabilidad del establecimiento 2 | `403`, sin cambiar la asociación de la salida de 1 |

#### Ejemplo B07-06 · Acciones y cancelación completa

Las peticiones siguientes son POST sin cuerpo de negocio, con sesión, origen y CSRF comunes. El éxito devuelve `200` con el detalle privado del recurso, sin añadir contadores ni resultados internos como propiedades JSON.

| Ruta tras `/api/v1/establishments/1` | Estado y condición de partida | Resultado |
| --- | --- | --- |
| `/events/12/publish` | Informativo, `unpublished`, válido y no cancelado | `publicationStatus: published`, `cancelled: false` |
| `/events/12/withdraw` | `published`, sin reservas futuras confirmadas | `publicationStatus: withdrawn`; se conserva la información |
| `/organized-rides/14/publish` | `withdrawn`, ruta elegible y completa, no cancelada | `publicationStatus: published`, sin publicar por separado la ruta |
| `/organized-rides/14/withdraw` | `published`, solo reservas canceladas | `publicationStatus: withdrawn`; reservas y ruta conservadas |
| `/events/13/cancel` | Reservable publicado, dos confirmadas de `25` créditos, capacidad `10`, antes del fin | `cancelled: true`, `publicationStatus: published`, `availablePlaces: 10`; se cancelan ambas reservas y se reintegran `50` créditos en total a sus cuentas originales |
| `/organized-rides/14/cancel` | Publicada, coste cero, reservas confirmadas, antes del fin | `cancelled: true`, publicación conservada, disponibilidad recalculada; reservas canceladas sin movimientos ficticios |

Las filas son independientes. En las cancelaciones no se modifica la tarifa ni se borra el consumo original. La auditoría obligatoria y todos los efectos confirman o revierten conjuntamente. Las actividades canceladas y todavía publicadas continúan en la agenda mientras su fin sea posterior al instante de consulta; la disponibilidad recalculada no permite reservarlas.

#### Ejemplo B07-07 · Errores y límites

```http
PATCH /api/v1/establishments/1/organized-rides/14 HTTP/1.1
Host: example.com
Content-Type: application/json

{"capacity": 0}
```

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "La capacidad indicada no es válida.",
  "errors": [
    {
      "source": "body",
      "field": "/capacity",
      "code": "out_of_range",
      "detail": "Debe ser un entero positivo."
    }
  ]
}
```

| Petición o condición | Respuesta prevista y ausencia de efectos |
| --- | --- |
| Agenda con `type=other`, filtro desconocido o identificador de URL inválido | `400`; no se ejecuta la consulta inválida |
| GET privado sin sesión | `401` |
| Mutación sin CSRF válido o gestor que solicita ámbito ajeno | `403` |
| Recurso de otro establecimiento dentro de contexto autorizado | `404` |
| POST contextual con `establishmentId`, PATCH con estados o cuerpo con propiedades desconocidas | `422`; cuerpo estricto |
| Fecha sin zona, fin no posterior al inicio, inscripción incoherente, coste negativo o modalidad inválida | `422`; no se persiste el recurso |
| Ruta inexistente en el cuerpo, ruta privada local ajena o recorrido incompleto | `422`, `403` o `409`, respectivamente |
| Retirar con reservas futuras confirmadas | `409`; conserva publicación, reservas y saldos |
| Publicar una cancelada o repetir una publicación ya aplicada | `409`; no cambia estados |
| Cancelar exactamente en `expectedEndAt` o después, incluso sin reservas | `409`; conserva todos los datos |
| Repetir una cancelación ya confirmada | `409`; sin nuevas devoluciones ni auditoría de éxito adicional |

### Matriz de trazabilidad y cobertura prevista

Las referencias son tareas y pruebas existentes del [RFTP](../03_requisitos_rftp.md), no pruebas nuevas ni ejecutadas. El contrato precisa el intercambio HTTP; la materialización y verificación de cada fila siguen pendientes.

| Contratos | Requisitos y pruebas existentes representativas | CU / interfaces | Cobertura prevista |
| --- | --- | --- | --- |
| API-187/API-188 | R07F02T01P01–P04; R08F02T01P01–P03 | CU-04; IF-01/IF-06, P-04 | Agenda pública, datos para las tarjetas de Inicio, tipos, publicación, orden determinista y criterio temporal |
| API-189 | R07F02T02P02–P06; R08F02T02P02–P06; R06F06T02P01–P04 | CU-04/CU-15; IF-07/IF-08 | Fichas, disponibilidad, ruta privada contextual y separación de GPX |
| API-190–API-192 | R07F01T02P01–P09; R08F01T02P01–P09 | CU-17/CU-18; IF-20/IF-21 | Tres modalidades, campos, calendario y coste cero |
| API-193/API-194 | R07F03T01P01–P04; R07F03T03P01–P05 | CU-17; IF-20 | Creación, consulta y edición por ámbito |
| API-195 | R07F03T02P01–P04; R07F04T02P04–P05 | CU-17; IF-20 | Conversión sin confirmadas, históricos y exclusión concurrente |
| API-195/API-198 | R07F04T03P01–P05; R08F04T03P01–P05; R07F04T04P01 | CU-17/CU-18; IF-20/IF-21 | Aforo confirmado, cambios descriptivos y protección |
| API-196/API-197 | R08F03T01P01–P04; R08F01T03P01–P06 | CU-18; IF-21 | Gestión de salidas, elegibilidad y recorrido completo |
| API-198 | R07F04T02P01–P06; R08F04T02P01–P06; R08F03T03P04 | CU-17/CU-18; IF-20/IF-21 | Campos protegidos, reasignación administrativa y ámbito posterior |
| API-199/API-200 | R07F05T01P01–P04; R08F05T01P01–P05 | CU-17/CU-18; IF-20/IF-21 | Publicación, republicación y cancelación independiente |
| API-201 | R07F05T02P01–P05; R08F05T02P01–P05 | CU-17/CU-18; IF-20/IF-21 | Retirada sin futuras confirmadas, sin reintegro y con históricos |
| API-202/API-203 | R07F05T03P01–P10; R08F05T03P01–P10; R08F05T04P01–P05 | CU-17/CU-18; IF-20/IF-21 | Cancelación completa, fin estricto, créditos, no duplicidad y conservación |
| API-204 | R12F02T01P05; R12F04T01P02/P03/P05/P07 | CU-17/CU-18; IF-20/IF-21 | Permisos, errores, auditoría única y reversión de la actuación |

### Escenarios de verificación previstos

Estos escenarios concretan la cobertura anterior y AT-17; no crean identificadores de pruebas RFTP ni acreditan ejecución.

| Escenario | Resultado que deberá comprobarse |
| --- | --- |
| Agenda con inicio empatado, tipos diferentes e identificadores de más de una cifra | Orden por fecha, tipo y BIGINT numérico; sin depender del orden de lectura SQL |
| Actividad en curso, finalizada, cancelada publicada o retirada | Fin estricto para agenda; detalle histórico solo si publicada; cancelación visible |
| Creación en las tres modalidades y salida gratuita | Datos coherentes, estados iniciales, membresía de salidas y ausencia de aprobación central |
| Instantes con distinto desplazamiento que representan el mismo momento | Validación temporal por instante y representación UTC, sin conversiones implícitas de enteros |
| Apertura exacta y cierre exacto de inscripción | Inclusión de apertura y exclusión de cierre; confirmación efectiva definida en B09 y pendiente de implementación y pruebas |
| Ruta privada local propia, ajena o incompleta; ruta no publicada bajo gestión central | Asociación local según organizador; la central es elegible para el administrador y no para el gestor; recorrido completo y exposición pública solo contextual |
| Retirada posterior de ruta ya asociada | Conservación del vínculo y su contexto, sin publicar ficha independiente |
| Reasignación por administrador frente a gestor y con reservas confirmadas | Destino y ruta final válidos, protección, ámbitos posteriores e históricos conservados |
| Conversión a informativo frente a confirmación concurrente | No coexistencia de una conversión incompatible y una confirmación; reversión del rechazo |
| Reducción de capacidad frente a confirmación concurrente | Nunca capacidad inferior a las reservas confirmadas; disponibilidad derivada |
| Publicación y retirada en estados compatibles e incompatibles | Solo transiciones definidas; cancelación independiente e irreversible |
| Retirada frente a confirmación futura concurrente | No retirada incompatible ni cancelación o devolución implícita |
| Cancelación después del inicio, antes del fin; en el fin exacto; después | Solo el primer caso permitido, incluso al comparar escenarios sin reservas |
| Cancelación con créditos frente a gratuita y repetida | Reintegro histórico único a las cuentas originales; sin movimientos ficticios ni efectos duplicados |
| Cancelación frente a nueva confirmación, edición protegida o fallo de auditoría | Coherencia de actividad, reservas, cuentas y movimientos; confirmación o reversión conjunta |
| Alteración de URL, falta de sesión, cuenta inactiva o CSRF inválido | Códigos y autorización efectivos de B01/B02, sin fuga de reservas o información personal |

### Dependencias y pendientes delimitados

| Dependencia | Límite del cierre de B07 |
| --- | --- |
| API-B09 | Confirmación y cancelación individual de reservas, participantes y recuperación de sus operaciones; se respetan los consumos, reintegros y bloqueos compartidos |
| API-B11 | Gestión de imágenes y cargas de archivos, legitimidad de GPX y entrega privada; B07 no añade propiedades de carga ni elimina permisos de API-181–API-184 |
| API-B12 | Consultas y presentación de trazabilidad; la actuación administrativa común ya exige auditoría única cuando corresponde |
| AT-21 y modelo 5.4.11 | Validación pendiente del protocolo global de bloqueos, coordinación, reintentos y reversión bajo concurrencia real |
| Implementación y AT-17 | Código, configuración, despliegue y pruebas de aplicación, seguridad, integridad y concurrencia pendientes |

### Resultado de la revisión integral de API-B07

**Revisión documental:** 03/11/2026. Se contrastan API-187–API-204 con los contratos anteriores, R07/R08, permisos, CU-04/CU-17/CU-18, modelo, AT-07/AT-08/AT-17/AT-21 y las interfaces afectadas. Las diecisiete operaciones se agrupan en tres consultas públicas, cuatro operaciones privadas por recurso y seis acciones, reutilizando representaciones y convenciones comunes.

La revisión mantiene los límites de agenda y detalle histórico, las tres modalidades de evento, la disponibilidad calculada, la membresía de salidas, la ruta privada contextual, las protecciones por confirmadas, la reasignación administrativa, la cancelación irreversible y la publicación independiente. Los ejemplos y escenarios son ilustrativos o previstos, sin respuestas reales ni pruebas ejecutadas. Se conservan las decisiones API-01–API-186 y el pendiente funcional de API-154.

**Resultado:** API-B07 y sus seis apartados quedan DEFINIDOS DOCUMENTALMENTE. La aclaración de API-197 confirma la asociación administrativa de rutas no publicadas bajo gestión central y limita las privadas locales al establecimiento organizador. No quedan contradicciones funcionales detectadas que impidan el cierre del alcance documentado. API-B08–API-B13 siguen PENDIENTES; las dependencias y verificaciones de implementación anteriores permanecen abiertas.

## Estado de implementación al cierre de I03.3

API-187–API-189 están implementadas y verificadas localmente en `0b07882`: Agenda pública y fichas publicadas, disponibilidad derivada de reservas confirmadas y ruta anidada contextual. IF-06/IF-07/IF-08 consumen estas consultas sin exigir sesión; los estados, evidencias y límites se detallan en la [bitácora](../10_bitacora_de_desarrollo.md#i033--cierre-local-de-agenda-y-fichas-públicas-de-actividades).

No se implementan en este alcance la confirmación de reservas de eventos o salidas, gestión, edición, publicación, cancelaciones operativas, imágenes ni descarga GPX. La lectura de datos cancelados o reservas de fixture no acredita esas operaciones. No se completa API-B07 ni se acredita despliegue productivo de Agenda o accesibilidad global.

## Estado de implementación al cierre local de I03.7

API-190–API-204 se materializan en el alcance local de gestión de eventos y salidas: consultas, creación, edición, publicación, retirada y cancelación completa, con permisos contextuales, validaciones, protección de confirmadas, auditoría y reintegros históricos. IF-20 e IF-21 integran estas operaciones y las consultas públicas de I03.3; la [bitácora](../10_bitacora_de_desarrollo.md#i037--cierre-local-de-gestión-de-eventos-y-salidas-organizadas) distingue las evidencias, commits y límites.

La confirmación individual de eventos y salidas se incorpora posteriormente en [I05.2 e I05.3](b09_reservas.md#estado-de-implementación-al-cierre-local-de-i053); la cancelación individual se incorpora después en I05.6; I05.7 comprueba cruces concretos de su coordinación; la validación global permanece pendiente; imágenes y GPX dependen de API-B11, y las consultas de auditoría de API-B12. La validación global de AT-21, la accesibilidad global y el despliegue productivo permanecen pendientes. El cierre local no declara completo I03 ni todas las dependencias de API-B07.
