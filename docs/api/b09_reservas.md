# API-B09 · Sistema de reservas

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Seguimiento de API-B09](../09_contratos_api.md#411-seguimiento-interno-de-api-b09) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

**Estado documental del bloque:** DEFINIDO DOCUMENTALMENTE. API-223–API-240 están CONFIRMADAS. Confirmación y consultas propias de aparcamiento implementadas y verificadas localmente según el [cierre de I05.4](#estado-de-implementación-al-cierre-de-i054); el [cierre de I05.2](#estado-de-implementación-al-cierre-local-de-i052) añade eventos y consultas combinadas; el [cierre de I05.3](#estado-de-implementación-al-cierre-local-de-i053) incorpora salidas; el [cierre de I05.5](#estado-de-implementación-al-cierre-local-de-i055) incorpora las consultas e interfaces restantes; I05.6 incorpora las cancelaciones individuales y [I06.4](b02_usuarios_autenticacion_y_seguridad.md#estado-de-implementación-al-cierre-local-de-i064) la desactivación de cuentas; validación global y despliegue permanecen pendientes.

## Índice del bloque

- [API-B09.1 · Confirmación y representación de reservas](#api-b091--confirmación-y-representación-de-reservas)
- [API-B09.2 · Condiciones de acceso y confirmación](#api-b092--condiciones-de-acceso-y-confirmación)
- [API-B09.3 · Consulta de reservas propias](#api-b093--consulta-de-reservas-propias)
- [API-B09.4 · Consulta administrativa y participantes](#api-b094--consulta-administrativa-y-participantes)
- [API-B09.5 · Cancelación individual y efectos](#api-b095--cancelación-individual-y-efectos)
- [API-B09.6 · Integridad, concurrencia, auditoría y cierre](#api-b096--integridad-concurrencia-auditoría-y-cierre)
- [Estado de implementación al cierre de I05.4](#estado-de-implementación-al-cierre-de-i054)
- [Estado de implementación al cierre local de I05.2](#estado-de-implementación-al-cierre-local-de-i052)
- [Estado de implementación al cierre local de I05.3](#estado-de-implementación-al-cierre-local-de-i053)
- [Estado de implementación al cierre local de I05.5](#estado-de-implementación-al-cierre-local-de-i055)

## Convenciones y alcance compartidos

Se reutilizan API-B01/API-B02: BIGINT como strings decimales válidos, enteros JSON sin conversiones indiscriminadas, RFC 3339 y respuestas UTC con `Z`, esquemas Zod estrictos, detalles directos y colecciones bajo `items`. Los dos listados incorporan exclusivamente la paginación de API-41/API-42. Los errores utilizan RFC 9457, `application/problem+json`, códigos de API-34 y JSON Pointer para incidencias del cuerpo.

Las nueve operaciones requieren sesión y cuenta activa. Las consultas no requieren CSRF; las mutaciones utilizan origen y `X-CSRF-Token` según B02. Todas las respuestas privadas llevan `Cache-Control: no-store`. Los roles de gestión no sustituyen las condiciones personales de acceso cuando el actor reserva para sí.

La trazabilidad corresponde a R10 y sus relaciones con R02/R03/R04/R07/R08/R09/R12, CU-11–CU-14 y CU-21, IF-07/IF-08/IF-17/IF-18/IF-24. Se reutilizan la vigencia de B03, consumos y reintegros de B04 y los recursos de B07/B08, con el [modelo de reservas](../05_modelo_de_datos.md#4115-reservations) como referencia persistida. B09 no crea reservas de terceros, múltiples plazas, estados intermedios ni vías de edición directa.

## API-B09.1 · Confirmación y representación de reservas

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-223 · Endpoints de confirmación

| Operación | Recurso | `resourceType` de la respuesta |
| --- | --- | --- |
| `POST /api/v1/events/{eventId}/reservations` | Evento reservable | `event` |
| `POST /api/v1/organized-rides/{rideId}/reservations` | Salida organizada | `ride` |
| `POST /api/v1/parking-blocks/{blockId}/reservations` | Bloque de aparcamiento | `parking` |

Comparten lógica interna de confirmación. Cada petición reserva una única plaza para el titular identificado por la sesión, con el recurso de la URL. Ningún rol puede utilizar estos endpoints para reservar por otra persona o asignar varias plazas.

### API-224 · Solicitud y respuesta

No reciben cuerpo de negocio: el cliente no impone `userId`, coste, estado, establecimiento histórico ni cantidad de plazas. La interfaz presenta las condiciones y el coste antes de la confirmación expresa; el backend los obtiene y revalida sin confiar en datos de una consulta previa.

Una confirmación válida devuelve `201 Created`, `Location: /api/v1/me/reservations/{reservationId}` y `ReservationDetail` directo. Una confirmada equivalente del mismo titular y recurso produce `409 Conflict`, sin otra reserva ni cargo. Una cancelada anterior no impide una nueva confirmación válida, que conserva su identidad independiente.

Ante una respuesta incierta se consulta el estado persistido mediante las consultas propias de API-229, antes de decidir un nuevo intento. El listado puede requerir recorrer páginas; no se añade un filtro o endpoint de recuperación. Consultar no demuestra por sí solo que deba repetirse la petición. Se conserva AT-21 sin clave universal de idempotencia, nuevas tablas ni garantía de ejecución exactamente una vez.

### API-225 · ReservationDetail

Todas las respuestas propias reutilizan exactamente estas trece propiedades:

| Propiedad | Tipo y significado |
| --- | --- |
| `id` | string decimal BIGINT de la reserva |
| `resourceType` | `event`, `ride` o `parking` |
| `resourceId` | string decimal BIGINT del recurso relacionado |
| `establishmentId` | string decimal BIGINT del establecimiento histórico, de `rsv_est_historical_id` |
| `resourceTitle` | Título actual del evento o salida; `null` para aparcamiento |
| `startsAt`, `endsAt` | strings RFC 3339 UTC del inicio y fin actuales del servicio |
| `status` | `confirmed` o `cancelled` |
| `creditsSpent` | integer no negativo consumido al confirmar |
| `confirmedAt` | string RFC 3339 UTC de confirmación |
| `cancelledAt` | string RFC 3339 UTC de cancelación o `null` |
| `cancellationOrigin` | `user`, `administrative`, `resource_cancellation`, `account_deactivation` o `null` |
| `canCancel` | boolean calculado según el plazo voluntario de API-231 |

Una confirmada conserva `cancelledAt` y `cancellationOrigin` a `null`; una cancelada informa ambos y tiene `canCancel: false`. Se mantiene la coherencia de [5.3.12 del modelo](../05_modelo_de_datos.md#5312-reserva-única-cancelación-y-referencia-histórica). Los cuatro códigos de origen son los únicos admitidos y no crean vías nuevas de cancelación.

`establishmentId` permanece inalterado tras una reasignación válida del recurso. Título y extremos se obtienen del recurso en su estado actual: no hay copias históricas de esos valores. `endsAt` corresponde a `expectedEndAt` de evento/salida o `endsAt` del bloque. `creditsSpent` conserva el consumo histórico incluso si la reserva fue cancelada y reintegrada; no expresa un débito pendiente ni se sustituye por el coste actual.

No se incluyen saldos, movimientos completos, datos personales adicionales, responsable ni motivo como propiedades nuevas de esta representación. La persistencia del responsable y del motivo opcional sigue el modelo y las operaciones correspondientes.

## API-B09.2 · Condiciones de acceso y confirmación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-226 · Requisitos de acceso

Toda confirmación exige sesión y cuenta activa, con estas condiciones adicionales:

| Recurso o modalidad | Acceso personal |
| --- | --- |
| Evento `informational` | No admite reservas |
| Evento `registered_users` | Sin exigencia de membresía |
| Evento `active_members` | Membresía activa |
| Salida organizada | Membresía activa, incluso si es gratuita |
| Aparcamiento | Sin exigencia de membresía |

Se aplican también a gestores y administradores como usuarios particulares. Saldo suficiente no sustituye permisos ni membresía. La vigencia se comprueba al confirmar según [API-110/API-114](b03_membresias.md#api-110--determinación-de-la-vigencia), con fechas civiles de `Europe/Madrid` y sin anticipar beneficios a la primera confirmación administrativa.

### API-227 · Disponibilidad y plazos

El backend comprueba existencia, establecimiento activo, ausencia de cancelación y condiciones actuales del recurso. En eventos/salidas se exige `published`, modalidad reservable y `registrationStartsAt <= now < registrationEndsAt`: apertura incluida, cierre excluido y cierre nunca posterior al inicio. Se conserva la ruta válida de la salida según B07; no se exige que esté publicada por separado.

Aparcamiento admite reservas desde su creación, sin publicación, únicamente mientras no esté cancelado y `now < startsAt`. En el inicio exacto ya no se admite. Los indicadores de B07/B08 no garantizan confirmación.

Se utiliza un instante fiable después de las esperas transaccionales y se revalidan condiciones antes de confirmar. Las comparaciones de inscripción y servicio se hacen por instantes reales; la vigencia de membresía conserva su calendario de Madrid. Un recurso inexistente o no accesible, incluido evento/salida no público, produce `404`; uno accesible pero informativo, cancelado, fuera de plazo o no disponible por estado del establecimiento produce `409`, conforme a API-240.

### API-228 · Capacidad, duplicidad y créditos

Cada confirmada ocupa una plaza. Se impide superar capacidad o mantener dos confirmadas del mismo titular para el mismo recurso. Las canceladas no ocupan ni bloquean por sí solas una nueva reserva válida.

| Coste vigente al confirmar | Efecto indivisible de la confirmación |
| --- | --- |
| Cero | Reserva con `creditsSpent: 0`, sin movimiento ficticio |
| Positivo | Saldo suficiente, un consumo por el importe vigente, conservación de su cantidad histórica y actualización conjunta de reserva y saldo |

Aforo completo, duplicado o saldo insuficiente generan `409`, sin efectos parciales. Se reutilizan [API-140–API-142](b04_sistema_de_creditos.md#api-140--consumo-de-créditos), los índices y la coordinación del modelo. No hay endpoint independiente para consumir créditos ni un contador persistido de plazas.

## API-B09.3 · Consulta de reservas propias

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-229 · Listado y detalle

| Operación | Respuesta `200 OK` |
| --- | --- |
| `GET /api/v1/me/reservations` | `items` de `ReservationDetail` y `pagination` de API-230 |
| `GET /api/v1/me/reservations/{reservationId}` | `ReservationDetail` directo |

La identidad procede solo de la sesión. Se incluyen confirmadas y canceladas, presentes e históricas, de los tres tipos. No se admite `userId` ni se exige membresía para consultar, aunque la reserva corresponda a un servicio exclusivo. La consulta propia autorizada conserva sus datos aunque el recurso deje de ser público o el establecimiento deje de estar activo.

### API-230 · Orden y paginación

El listado admite únicamente `page` y `pageSize`, con orden fijo `confirmedAt` descendente e `id` descendente como BIGINT para desempatar. Reutiliza exactamente API-41/API-42: `page=1`, `pageSize=20`, máximo 100, ambos enteros positivos válidos; valores inválidos o parámetros ajenos producen `400`.

La respuesta contiene solo `items` y `pagination`, con `page`, `pageSize` y `hasNextPage`. No exige totales ni filtros iniciales. Una página válida sin resultados devuelve `200`, `items: []` y `hasNextPage: false`.

### API-231 · Titularidad y cancelación disponible

Una reserva inexistente o ajena al titular devuelve `404`, sin revelar su existencia. `canCancel` es verdadero únicamente mientras la reserva esté confirmada y cumpla:

| Recurso | Límite voluntario por instante |
| --- | --- |
| Evento o salida | `now <= startsAt - 24 horas` |
| Aparcamiento | `now < startsAt` |
| Reserva cancelada | Siempre `false` |

Las 24 horas son duración real, no el mismo reloj local del día anterior. La expiración posterior de membresía no invalida una confirmada ni impide consultarla o cancelarla dentro del plazo con cuenta activa. El indicador no ejecuta ni autoriza una cancelación; API-235 vuelve a comprobar titularidad, estado y tiempo.

## API-B09.4 · Consulta administrativa y participantes

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-232 · Listado común por establecimiento

`GET /api/v1/establishments/{establishmentId}/reservations` exige gestor asignado o administrador general, con sesión y cuenta activa. Incluye confirmadas y canceladas del ámbito actual de API-234. Usa el mismo orden descendente y paginación de API-230, con `items` y `pagination` de API-41/API-42.

Además de `page`/`pageSize`, admite `resourceType` (`event`, `ride`, `parking`) y `resourceId` (string decimal BIGINT). Ambos aparecen juntos o se omiten juntos; combinaciones incompletas, valores inválidos, parámetros desconocidos o repeticiones indebidas producen `400`. El recurso filtrado debe existir y pertenecer al contexto autorizado (`404` en otro caso); uno del ámbito sin reservas devuelve una página vacía.

Ejemplo: `GET /api/v1/establishments/12/reservations?resourceType=event&resourceId=45`. Sirve a IF-24 y a enlaces contextuales desde IF-20/IF-21/IF-23, sin tres listados administrativos separados. Cada elemento utiliza la proyección mínima de API-233, sin contacto.

### API-233 · Detalle administrativo y participante

`GET /api/v1/establishments/{establishmentId}/reservations/{reservationId}` devuelve `200 OK` con `ManagedReservationDetail`: las trece propiedades de `ReservationDetail` más exactamente `participant` y `canCancelAdministratively` (quince propiedades superiores).

| Contenido | Listado administrativo | Detalle administrativo |
| --- | --- | --- |
| `participant.id`, `participant.name`, `participant.lastName` | Identificador BIGINT como string, nombre y apellidos | Los mismos tres campos |
| `participant.email`, `participant.phone` | No se incluyen | string solo cuando resulte necesario para gestionar el recurso o reserva; `null` cuando no proceda su exposición |
| `status`, `confirmedAt`, `cancelledAt` | Los de la representación común | Los de la representación común, sin duplicarlos en `participant` |
| `canCancelAdministratively` | boolean: confirmada y `now < endsAt` | El mismo cálculo |

El objeto `participant` tiene tres propiedades en el listado y cinco en el detalle. Sus nombres reutilizan B02; no es un perfil de cuenta completo. La necesidad de contacto se comprueba en backend dentro de la gestión autorizada; no se admite una opción de consulta que conceda acceso adicional. Nunca se exponen contraseñas, hashes, saldos, historial general de créditos, membresías ni datos administrativos completos de la cuenta.

`canCancel` conserva el plazo voluntario del titular, también en las consultas administrativas; no se convierte en un permiso del gestor. `canCancelAdministratively` aplica el fin del servicio, no el plazo de 24 horas. Ambos son indicadores que requieren autorización y revalidación en la mutación.

### API-234 · Autorización y establecimiento histórico

El ámbito administrativo se obtiene del establecimiento **actual del recurso**, comprobando sesión, cuenta activa, rol, asignación vigente y la relación efectiva reserva–recurso–establecimiento. Un ámbito sin permiso produce `403`; una reserva inexistente o ajena al contexto previamente autorizado produce `404`.

Una reasignación válida pasa la gestión de las reservas al destino; el gestor anterior pierde acceso operativo y las referencias históricas permanecen. El `establishmentId` de la representación sigue siendo el histórico, aunque difiera del contexto actual de la URL. La FK histórica no acredita autorización ni se utiliza por sí sola para filtrar el listado administrativo.

Las consultas no cambian estados, generan movimientos ni registran una operación administrativa de negocio. Los contactos permanecen limitados según API-233, también para el administrador general.

## API-B09.5 · Cancelación individual y efectos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-235 · Cancelación voluntaria

`POST /api/v1/me/reservations/{reservationId}/cancel` no recibe cuerpo de negocio. Exige sesión, cuenta activa, titularidad, estado `confirmed` y CSRF. Se aplica el límite inclusivo de 24 horas para evento/salida y el inicio exclusivo para aparcamiento de API-231; la membresía expirada posteriormente no impide una cancelación válida.

Devuelve `200 OK` con `ReservationDetail` actualizado. Se registra `status: cancelled`, fecha de cancelación, `cancellationOrigin: user` y el titular como responsable en el modelo. Una ya cancelada o fuera de plazo produce `409`, sin nuevos efectos; una ajena conserva `404`.

### API-236 · Cancelación administrativa individual

`POST /api/v1/establishments/{establishmentId}/reservations/{reservationId}/cancel` exige gestor autorizado o administrador general, sesión, cuenta activa y CSRF, con el ámbito actual de API-234. Solo permite confirmadas con `now < endsAt`; puede actuar después del inicio o fuera del plazo voluntario. En el fin exacto o después devuelve `409`, incluso si es gratuita; repetir una cancelación ya aplicada también produce `409`.

Admite petición sin cuerpo o JSON estricto opcional con `reason`: string no blanco si se informa. El objeto vacío no impone un motivo; `null`, texto blanco o propiedades adicionales producen `422`. El motivo no es obligatorio y se conserva, cuando existe, en `rsv_cancellation_reason`.

Registra origen `administrative` y al gestor o administrador como responsable. Devuelve `200 OK` con `ManagedReservationDetail` actualizado, respetando la exposición mínima de contacto. Motivo y responsable se conservan conforme al modelo, sin añadirlos a los esquemas de respuesta aprobados.

### API-237 · Efectos de cancelación individual

Ambas operaciones comparten lógica: cambiar a `cancelled`, conservar confirmación, titular, recurso, establecimiento y consumo históricos; registrar fecha, origen y responsable; liberar la plaza al dejar de contar como confirmada; reintegrar el consumo efectivo, si existe, conservando los movimientos originales y el nuevo reintegro.

Se reutilizan API-141/API-142: consumo original, misma reserva, misma cuenta y cantidad histórica, sin recalcular con el coste actual. Las gratuitas no generan movimientos ficticios. Transición, devolución, saldo y auditoría exigida confirman o revierten juntos. Se impide una segunda devolución incluso con concurrencia; no se añade un endpoint de devolución ni se reactiva la misma reserva cancelada.

## API-B09.6 · Integridad, concurrencia, auditoría y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-238 · Cancelaciones automáticas y conservación

| Actuación principal existente | Efecto en las reservas | Origen y responsable individual |
| --- | --- | --- |
| Cancelación completa de recurso en B07/B08 | Cancela sus confirmadas y devuelve consumos históricos según sus límites | `resource_cancellation`; FK de responsable individual ausente |
| Desactivación administrativa de cuenta en API-73/R10F05 | Cancela las confirmadas con inicio posterior al instante de decisión y devuelve sus créditos; conserva iniciadas e históricos | `account_deactivation`; FK de responsable individual ausente |
| Expiración de membresía en API-114 | No cancela reservas ni reintegra créditos; restringe nuevas confirmaciones que exijan vigencia | Sin cancelación ni origen nuevo |

Se preservan reservas y movimientos; no se inventa una persona responsable en la FK de efectos automáticos. La responsabilidad de la actuación principal permanece en su trazabilidad, con un solo registro común cuando corresponda. No se duplican operaciones ni reintegros y no se crean endpoints para estos efectos.

La desactivación de establecimiento conserva la regla distinta de B05: no equivale a desactivar una cuenta ni cancela automáticamente reservas. Se mantienen los límites y efectos íntegros ya definidos.

### API-239 · Integridad y concurrencia

Se coordinan última plaza, duplicados del titular, confirmación frente a cancelación de recurso o desactivación de cuenta, cambio de vigencia de membresía, coste, modalidad o capacidad; cancelación individual frente a otra individual o completa; y consumos/devoluciones concurrentes de créditos. Tras las esperas se revalidan estados, permisos, instante, aforo y saldo.

Se conservan el XOR de recurso, los índices únicos parciales de confirmadas por usuario/recurso, los índices de consumos y devoluciones de [5.3.8](../05_modelo_de_datos.md#538-identificador-de-transferencia-e-índices-de-movimientos), el aforo derivado, la referencia histórica inmutable y las reglas de origen y estado de [5.3.12](../05_modelo_de_datos.md#5312-reserva-única-cancelación-y-referencia-histórica). Los índices no prueban por sí solos capacidad, autorización o existencia de un consumo necesario.

AT-21 exige una conexión `pg` compartida y una transacción por actuación funcional, `READ COMMITTED`, bloqueos explícitos, revalidación y reintentos técnicos controlados. El [orden global de 5.4.11](../05_modelo_de_datos.md#5411-propuesta-común-de-orden-de-bloqueos-y-dependencias) sigue siendo propuesta pendiente de validación. Un fallo revierte efectos obligatorios; los errores de negocio no justifican reintentos indiscriminados. Ante resultado ambiguo se consulta estado antes de decidir otro intento, sin identidad universal ni garantías de ejecución exactamente una vez.

No se añaden plazas restantes persistidas, tablas de coordinación, estados intermedios o un protocolo de bloqueos alternativo. Su corrección requiere materialización y pruebas reales conforme a AT-17.

### API-240 · Seguridad, errores, auditoría y revisión

| Código | Aplicación |
| --- | --- |
| `400` | URL, identificadores o parámetros inválidos, incluidas paginación y pareja de filtros |
| `401` | Ausencia de sesión válida |
| `403` | Cuenta inactiva, permisos insuficientes, membresía obligatoria ausente o CSRF inválido |
| `404` | Reserva o recurso inexistente, no accesible o ajeno al ámbito autorizado |
| `409` | Aforo completo, duplicado, saldo insuficiente, recurso accesible no disponible, plazo agotado o conflicto de estado |
| `422` | Cuerpo inválido, propiedades no admitidas o valores incoherentes |

Se conservan las distinciones de B01/B02 y de API-227, sin diferencias innecesarias que revelen datos privados. Consultas sin CSRF, mutaciones con CSRF y respuestas `no-store`. La validación no permite al cliente cambiar estados, imponer otro titular o fijar un coste.

R12 conserva un único `operation_records` por actuación administrativa completa cuando corresponda, según [5.4.13 del modelo](../05_modelo_de_datos.md#5413-auditoría-única-permisos-e-inmutabilidad); los servicios internos no duplican ese registro. Un fallo de auditoría obligatoria revierte la actuación. Se distinguen movimientos funcionales `credit_movements`, auditoría común y diagnóstico técnico; consultar no registra una actuación de negocio. Los ejemplos, trazabilidad y escenarios siguientes integran la revisión de API-223–API-240, sin resultados de aplicación ejecutada.

#### Ejemplos HTTP ilustrativos

Escenarios ficticios e independientes, con instante de referencia `2026-11-03T10:30:00Z` salvo indicación distinta. Se presuponen sesión y cuenta activa. Todas las mutaciones añaden origen y `X-CSRF-Token` válido; los cuerpos JSON usan `Content-Type: application/json`. Se omiten esas cabeceras repetidas. Las respuestas privadas llevan `Cache-Control: no-store`. Ningún ejemplo se ha ejecutado contra la aplicación.

##### Ejemplo B09-01 · Confirmación personal con créditos

El titular 25 dispone de saldo, no tiene reserva equivalente y el evento 45 está publicado, no cancelado, bajo establecimiento activo y con inscripción abierta y plazas. Es `registered_users`: no necesita membresía. La interfaz ya presentó las condiciones y obtuvo confirmación expresa.

```http
POST /api/v1/events/45/reservations HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Location: /api/v1/me/reservations/700

{
  "id": "700",
  "resourceType": "event",
  "resourceId": "45",
  "establishmentId": "1",
  "resourceTitle": "Encuentro de CafeRacer",
  "startsAt": "2026-11-05T10:30:00Z",
  "endsAt": "2026-11-05T12:30:00Z",
  "status": "confirmed",
  "creditsSpent": 25,
  "confirmedAt": "2026-11-03T10:30:00Z",
  "cancelledAt": null,
  "cancellationOrigin": null,
  "canCancel": true
}
```

Se consumen 25 créditos de la cuenta del titular junto con la confirmación. El saldo y el movimiento no se añaden al JSON. Las variantes independientes siguientes reutilizan la respuesta de trece propiedades y `Location` con el identificador nuevo:

| POST | Condición y coste | Resultado ilustrativo |
| --- | --- | --- |
| `/api/v1/organized-rides/14/reservations` | Membresía activa, inscripción abierta, ruta válida y coste cero | `201`, `resourceType: ride`, `creditsSpent: 0`; sin débito ficticio |
| `/api/v1/parking-blocks/50/reservations` | Sin membresía, bloque futuro no cancelado, local activo y coste cero | `201`, `resourceType: parking`, `resourceTitle: null`, `creditsSpent: 0` |
| `/api/v1/events/45/reservations` | Modalidad `active_members` y membresía vigente | `201` si también cumple las demás condiciones |

Los tres POST carecen de cuerpo de negocio. Un intento de imponer titular, coste o número de plazas en JSON produce `422`.

##### Ejemplo B09-02 · Reservas propias paginadas e históricas

El listado del titular 25 incluye una confirmada futura y otra de aparcamiento ya finalizado. Se ordena por confirmación descendente, no por fecha del servicio.

```http
GET /api/v1/me/reservations?page=1&pageSize=20 HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "700",
      "resourceType": "event",
      "resourceId": "45",
      "establishmentId": "1",
      "resourceTitle": "Encuentro de CafeRacer",
      "startsAt": "2026-11-05T10:30:00Z",
      "endsAt": "2026-11-05T12:30:00Z",
      "status": "confirmed",
      "creditsSpent": 25,
      "confirmedAt": "2026-11-03T10:30:00Z",
      "cancelledAt": null,
      "cancellationOrigin": null,
      "canCancel": true
    },
    {
      "id": "699",
      "resourceType": "parking",
      "resourceId": "50",
      "establishmentId": "1",
      "resourceTitle": null,
      "startsAt": "2026-11-03T08:00:00Z",
      "endsAt": "2026-11-03T09:00:00Z",
      "status": "confirmed",
      "creditsSpent": 0,
      "confirmedAt": "2026-11-02T10:00:00Z",
      "cancelledAt": null,
      "cancellationOrigin": null,
      "canCancel": false
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

`GET /api/v1/me/reservations/700` devuelve directamente el objeto 700, sin paginación. Una página válida sin resultados mantiene `200`, `items: []` y `hasNextPage: false`. No exige membresía y no permite cambiar titular con `userId`; una reserva ajena devuelve `404`.

##### Ejemplo B09-03 · Gestión y participante mínimo

Un gestor asignado a 1 consulta solo el evento 45; existe y pertenece a su ámbito actual. El contacto no se incluye en el listado.

```http
GET /api/v1/establishments/1/reservations?resourceType=event&resourceId=45 HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "700",
      "resourceType": "event",
      "resourceId": "45",
      "establishmentId": "1",
      "resourceTitle": "Encuentro de CafeRacer",
      "startsAt": "2026-11-05T10:30:00Z",
      "endsAt": "2026-11-05T12:30:00Z",
      "status": "confirmed",
      "creditsSpent": 25,
      "confirmedAt": "2026-11-03T10:30:00Z",
      "cancelledAt": null,
      "cancellationOrigin": null,
      "canCancel": true,
      "participant": {
        "id": "25",
        "name": "Alex",
        "lastName": "Ríos"
      },
      "canCancelAdministratively": true
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

En `GET /api/v1/establishments/1/reservations/700` el mismo objeto incorpora `participant.email` y `participant.phone` únicamente según API-233: valores necesarios para la gestión o `null` cuando no proceda exponerlos. No se concede acceso al perfil completo.

Escenario de reasignación distinto: una reserva cancelada conserva `establishmentId: 1` y su recurso se ha trasladado válidamente a 2. La consulta administrativa se autoriza en el contexto de 2; el gestor de 1 pierde acceso operativo y el detalle bajo el contexto anterior devuelve `404` al actor autorizado sobre 1. La consulta propia continúa mostrando su histórico. No se reescribe la FK para hacerla coincidir con el contexto nuevo ni se supone que pueda trasladarse un recurso con confirmadas.

##### Ejemplo B09-04 · Cancelación voluntaria en el límite exacto

Instante de este ejemplo: `2026-11-04T10:30:00Z`, exactamente 24 horas antes del inicio del evento 45. La reserva 700 sigue confirmada; la cuenta sigue activa aunque haya expirado posteriormente su membresía.

```http
POST /api/v1/me/reservations/700/cancel HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "700",
  "resourceType": "event",
  "resourceId": "45",
  "establishmentId": "1",
  "resourceTitle": "Encuentro de CafeRacer",
  "startsAt": "2026-11-05T10:30:00Z",
  "endsAt": "2026-11-05T12:30:00Z",
  "status": "cancelled",
  "creditsSpent": 25,
  "confirmedAt": "2026-11-03T10:30:00Z",
  "cancelledAt": "2026-11-04T10:30:00Z",
  "cancellationOrigin": "user",
  "canCancel": false
}
```

Se reintegran los 25 créditos históricos a la misma cuenta, conservando el consumo original. Un segundo POST produce `409` sin otra devolución. Con la reserva aún confirmada, un intento un segundo después del límite habría producido `409`. Para aparcamiento, el inicio exacto queda fuera del plazo voluntario.

##### Ejemplo B09-05 · Cancelación administrativa en curso

Escenario independiente: evento 46 entre `10:00Z` y `12:00Z` del 03/11, reserva 703 confirmada con 25 créditos. A las `10:30Z` está fuera del plazo voluntario, pero dentro del administrativo. El actor está autorizado en 1; el contacto del participante resulta necesario para gestionar esta incidencia.

```http
POST /api/v1/establishments/1/reservations/703/cancel HTTP/1.1
Host: example.com
Content-Type: application/json

{"reason": "Incidencia operativa durante la actividad"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "703",
  "resourceType": "event",
  "resourceId": "46",
  "establishmentId": "1",
  "resourceTitle": "Encuentro en curso",
  "startsAt": "2026-11-03T10:00:00Z",
  "endsAt": "2026-11-03T12:00:00Z",
  "status": "cancelled",
  "creditsSpent": 25,
  "confirmedAt": "2026-11-01T10:00:00Z",
  "cancelledAt": "2026-11-03T10:30:00Z",
  "cancellationOrigin": "administrative",
  "canCancel": false,
  "participant": {
    "id": "25",
    "name": "Alex",
    "lastName": "Ríos",
    "email": "alex@example.com",
    "phone": "+34910000025"
  },
  "canCancelAdministratively": false
}
```

El motivo y el responsable se conservan en el modelo, con devolución histórica y una sola auditoría administrativa cuando corresponde. Omitir el motivo no impide una cancelación válida. En `12:00Z` o después, una reserva que siguiera confirmada produciría `409`, incluso gratuita. Esta operación cancela la reserva individual; no marca el evento como cancelado ni cancela las otras reservas.

##### Ejemplo B09-06 · Rechazos sin efectos parciales

El titular del ejemplo B09-01 repite una confirmación cuando 700 continúa confirmada:

```http
POST /api/v1/events/45/reservations HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "Ya existe una reserva confirmada para este titular y recurso."
}
```

| Condición o petición | Resultado previsto |
| --- | --- |
| Confirmar sin sesión / con cuenta inactiva / sin CSRF válido | `401` / `403` / `403` |
| Evento exclusivo o salida sin membresía activa, incluso con coste cero o rol administrativo | `403` |
| Evento informativo, cancelado publicado, inscripción cerrada o aparcamiento en el inicio exacto | `409` |
| Evento/salida no público o recurso inexistente | `404`, sin revelar estados privados |
| Apertura exacta de inscripción, plazas y demás condiciones válidas | `201`; cierre exacto: `409` |
| Capacidad completa o saldo insuficiente | `409`, sin reserva ni cargo parcial |
| Confirmada equivalente / solo canceladas anteriores y condiciones válidas | `409` / `201` con identidad nueva |
| Consultar o cancelar reserva ajena desde `/me` | `404` |
| Gestor pide ámbito ajeno / reserva fuera del contexto autorizado | `403` / `404` |
| Listado propio con `page=0`, `pageSize=101`, `userId` o parámetro desconocido | `400` |
| Listado administrativo con solo `resourceType`, solo `resourceId` o tipo inválido | `400` |
| Cancelación administrativa con `reason: null`, texto blanco o propiedades desconocidas | `422` |
| Cancelación ya aplicada o fuera de su plazo | `409`, sin otra devolución ni auditoría de éxito duplicada |

Las incidencias de cuerpo reutilizan el catálogo existente y JSON Pointer, por ejemplo `source: body`, `field: /reason`, `code: invalid_type` para un motivo nulo. No se añaden códigos ni endpoints de recuperación. Un fallo de consumo, devolución o auditoría obligatoria revierte toda la actuación correspondiente.

#### Matriz de trazabilidad y cobertura prevista

Las referencias son tareas y pruebas existentes del [RFTP](../03_requisitos_rftp.md), sin nuevos identificadores ni ejecución acreditada. La cobertura enlaza contratos, requisitos, CU e interfaces; código y commits permanecen pendientes.

| Decisiones | Requisitos y pruebas representativas existentes | CU / interfaces | Cobertura prevista |
| --- | --- | --- | --- |
| API-223–API-225 | R10F01T01P01–P05; R10F01T02P01–P05; R02F01T02P01–P03 | CU-11/CU-12/CU-13; IF-07/IF-08/IF-18 | Una plaza propia, relación única, estado y representación |
| API-226 | R10F02T01P01–P07; R03F04T01P01–P05 | CU-11/CU-12/CU-13; IF-07/IF-08/IF-18 | Sesión, cuenta activa y membresía cuando procede |
| API-227 | R10F02T02P01–P10; R07F01T02P05; R08F01T02P05; R09F02T01P02–P04 | CU-11/CU-12/CU-13; IF-07/IF-08/IF-18 | Publicación, modalidad, disponibilidad y límites temporales |
| API-228/API-239 | R10F02T03P01–P08; R10F02T04P01–P07; R04F06 | CU-11/CU-12/CU-13; IF-07/IF-08/IF-18 | Aforo, duplicidad, coste cero, consumo y rechazo sin efectos parciales |
| API-229–API-231 | R10F03T01P01–P04; R10F03T03P01/P02/P05 | CU-14; IF-17 | Consulta propia, paginación, titularidad e histórico |
| API-232–API-234 | R10F03T02P01–P05; R10F03T03P03–P05 | CU-21; IF-24 | Listado común, participante mínimo y permisos por recurso actual |
| API-234 | R07F04T02P03; R08F04T02P04; R09F04T02P04; R10F03T02P04/P05 | CU-21; IF-24 | Reasignación compatible con reservas y separación de histórico/autorización |
| API-235 | R10F04T01P01–P08; R10F04T04P01/P02/P04 | CU-14; IF-17 | Cancelación voluntaria, titularidad y límites exactos |
| API-236 | R10F04T02P01–P10; R10F04T04P03/P05 | CU-21; IF-24 | Cancelación administrativa, contexto y fin estricto |
| API-237 | R10F04T03P01–P06; R04F07T01P01–P04; R04F07T02P01/P02 | CU-14/CU-21; IF-17/IF-24 | Reintegro histórico único, gratuidad y reversión |
| API-238 | R10F05T01P01–P12; R10F05T02P01–P06; R10F05T03P01–P05 | CU-14/CU-21; IF-17/IF-24; B02/B03/B07/B08 | Cancelaciones automáticas, responsabilidad y conservación tras expiración |
| API-239/API-240 | R10F05T04P01–P07; R02F03T01P01–P03; R12F04T01P02/P03/P07 | CU-11–CU-14/CU-21; interfaces afectadas | Coste, autorización vigente, concurrencia y auditoría única |

#### Escenarios de verificación previstos

Se comprobarán con AT-17 y PostgreSQL real cuando corresponda. Son previsiones documentales que desarrollan la matriz anterior; no pruebas implementadas o ejecutadas ni nuevos identificadores RFTP.

| Escenario | Resultado que deberá verificarse |
| --- | --- |
| Evento general y aparcamiento sin membresía; exclusivo y salida con/sin membresía | Acceso según API-226, también para gestores y administradores como titulares |
| Evento informativo, recurso no público, cancelado o establecimiento inactivo | Rechazo conforme a API-227/API-240, sin reserva ni consumo |
| Apertura exacta, cierre exacto y cierre coincidente con inicio | Apertura incluida, cierre excluido; ningún cierre posterior al inicio |
| Aparcamiento antes del comienzo y en el instante exacto | Confirmación solo antes del inicio, sin publicación |
| Dos confirmaciones distintas para la última plaza | Solo una ocupa la plaza; nunca aforo excedido ni cargo sin reserva |
| Duplicados del mismo titular frente a nueva reserva después de cancelar | Una sola confirmada equivalente; la cancelada permanece y la nueva tiene otra identidad |
| Saldo insuficiente, coste cero y fallo durante consumo | Rechazo sin efectos parciales; gratuita sin movimiento; reserva y consumo atómicos |
| Dos confirmaciones con el mismo instante | Listados por id descendente como BIGINT para desempatar, con paginación válida |
| Consulta propia de reserva ajena y paginación vacía o inválida | `404` para ajena; página válida vacía `200`; parámetros inválidos `400` |
| Filtros administrativos completos, incompletos, ajenos o recurso sin reservas | Pareja validada y ámbito actual comprobado; sin acceso por una FK histórica |
| Listado administrativo frente a detalle | Contactos ausentes del listado y limitados a necesidad en detalle; sin perfil completo |
| Recurso reasignado válidamente con reservas canceladas históricas | Permisos pasan al destino, reserva mantiene establecimiento histórico y datos actuales del recurso |
| Cancelación voluntaria exactamente 24 horas antes y un instante después | Límite inclusivo; rechazo posterior sin reintegro |
| Cambio de marzo de Madrid: inicio `2026-03-29T10:00:00Z` | Límite real `2026-03-28T10:00:00Z`: 12:00 local del inicio frente a 11:00 local del día anterior |
| Cambio de octubre de Madrid: inicio `2026-10-25T10:00:00Z` | Límite real `2026-10-24T10:00:00Z`: 11:00 local del inicio frente a 12:00 local del día anterior |
| Cancelación voluntaria de aparcamiento en el comienzo exacto | Rechazo, aunque una cancelación administrativa aún pueda cumplir el fin del servicio |
| Cancelación administrativa antes del fin, en el fin exacto y después | Solo antes, incluso en curso y gratuita; motivo opcional y responsable real |
| Cancelación gratuita, con créditos y repetida/concurrente | Liberación derivada, reintegro histórico único a la cuenta original y conservación de movimientos |
| Cancelación individual frente a completa de recurso | Una transición y una devolución; origen y responsabilidad coherentes con la actuación que se confirme |
| Desactivación de cuenta frente a confirmación y reservas históricas | Futuras confirmadas canceladas con reintegro; históricos conservados; sin nueva confirmación que eluda el estado |
| Membresía expira después de confirmar una exclusiva | Reserva válida y sin devolución automática; consulta y cancelación voluntaria permitidas dentro de plazo con cuenta activa |
| Confirmación frente a cambios de membresía, coste, modalidad o capacidad | Estados e instante revalidados tras esperas; sin condiciones obsoletas ni cargo incoherente |
| Fallos de devolución o auditoría obligatoria y resultado incierto | Reversión completa o consulta del estado confirmado antes de decidir reintento; sin duplicación de efectos |

#### Dependencias y pendientes delimitados

| Referencia | Pendiente tras el cierre documental |
| --- | --- |
| API-B02/API-B03 | Implementar autorización vigente, invalidación de sesiones y comprobación de membresía en la coordinación compartida |
| API-B04/API-B07/API-B08 | Materializar consumos, reintegros, capacidad y cancelaciones completas con la misma transacción y garantías existentes |
| API-B12 | Consultas y presentación de trazabilidad; la auditoría única obligatoria ya forma parte de la actuación |
| Modelo 5.3.8/5.3.12 y AT-21 | Materializar restricciones, validar bloqueos, visibilidad, reintentos y tratamiento de resultados ambiguos con PostgreSQL real |
| Implementación y AT-17 | Código, configuración, despliegue y pruebas HTTP, permisos, privacidad, límites horarios, concurrencia y fallos |

#### Resultado de la revisión integral de API-B09

**Revisión documental:** 03/11/2026. API-223–API-240 se contrastan con R10 y R02/R03/R04/R07/R08/R09/R12, CU-11–CU-14/CU-21, interfaces afectadas, modelo, AT-07/AT-08/AT-09/AT-17/AT-21 y los contratos anteriores. Se revisan nueve operaciones, representación común de trece propiedades, ampliación administrativa mínima, paginación, acceso personal, establecimiento actual frente al histórico, plazos exactos, créditos, cancelaciones automáticas y auditoría única.

**Resultado:** API-B09 y sus seis apartados quedan DEFINIDOS DOCUMENTALMENTE, sin contradicciones funcionales detectadas que impidan el cierre. Se conservan API-01–API-222 y los cierres de B01–B08; B10–B13 siguen PENDIENTES. La materialización y validación de AT-21, implementación, despliegue y pruebas permanecen pendientes. Los ejemplos son ilustrativos y los escenarios previstos, sin ejecución ni resultados de aplicación acreditados. La cuestión funcional previa de API-154 permanece intacta.

## Estado de implementación al cierre de I05.4

El cierre local de I05.4 incorpora el servicio común iniciado en I05.2, el POST de aparcamiento, las consultas propias anticipadas de I05.5 e IF-18. Referencias publicadas comprobadas: `fee5dd0`, `4893ab6`, `d440088` y `02f7d98`. Este estado posterior distingue implementación de diseño sin modificar contratos; la [bitácora](../10_bitacora_de_desarrollo.md#i054--cierre-local-de-confirmación-de-reservas-de-aparcamiento) concentra las evidencias de cada unidad y sus límites.

| Contratos | Alcance implementado y verificado localmente | Pendientes |
| --- | --- | --- |
| API-223–API-228 | [Servicio transaccional](../../backend/src/modules/reservations/reservations.service.js) y `POST /api/v1/parking-blocks/{blockId}/reservations`: una plaza del titular de sesión, acceso sin membresía, disponibilidad/plazo/aforo/duplicidad y consumo I04.6 en la misma transacción; `201`, `Location` y las trece propiedades de `ReservationDetail` | Confirmación de eventos en I05.2 y de salidas en I05.3, incluidas sus condiciones específicas |
| API-229–API-231 | `GET /api/v1/me/reservations` y `GET /api/v1/me/reservations/{reservationId}` para aparcamiento: titularidad, cuenta activa, paginación y orden, historial aun con establecimiento inactivo y `canCancel` actualizado; [repositorio](../../backend/src/modules/reservations/reservations.repository.js) | Ampliación a eventos/salidas e IF-17 completa en I05.5; el indicador no implementa cancelación |
| API-239/API-240 | Cobertura parcial: bloqueos, revalidación tras esperas, última plaza y duplicados concurrentes, rollback de reserva/consumo/saldo y problemas HTTP seguros; IF-18 revisa y confirma expresamente, actualiza disponibilidad/créditos y permite comprobar un resultado incierto mediante GET propios sin reenviar el POST | Verificación conjunta restante de I05.7, protocolo global de AT-21 y coordinación con operaciones aún no implementadas |
| API-232–API-238 | Contratos conservados; consultas administrativas/de participantes y cancelaciones sin implementar | I05.5 para consultas y participantes; I05.6 para cancelaciones/reintegros, con desactivación de cuenta en I06.4 y restantes dependencias de B07/B08 |

En el cierre de I05.4 permanecían abiertos I05.2 e I05.5; el [estado posterior de I05.2](#estado-de-implementación-al-cierre-local-de-i052) registra eventos. En ese cierre no se completaba I05.5 ni API-229 para los tres tipos; [I05.3](#estado-de-implementación-al-cierre-local-de-i053) incorpora después la consulta del tercer tipo, sin completar API-B09. No se acredita despliegue de estas operaciones, validación global, accesibilidad completa ni cancelación individual. El cierre documental reutiliza las ejecuciones anteriores y no ejecuta pruebas funcionales nuevas.

## Estado de implementación al cierre local de I05.2

`209e5cc` amplía el [servicio común](../../backend/src/modules/reservations/reservations.service.js), iniciado en `fee5dd0`, para confirmar una plaza en eventos reservables y consumir créditos en la misma transacción. Las consultas propias de API-229–API-231 combinan eventos y aparcamiento con orden y paginación globales; el `Location` de confirmación recupera la reserva y `canCancel` mantiene el plazo voluntario de 24 horas para eventos. `d404770` integra revisión, confirmación expresa, resultado y recuperación mediante consulta desde IF-07, y adapta IF-18 al listado combinado. Las [evidencias y límites](../10_bitacora_de_desarrollo.md#i052--cierre-local-de-confirmación-de-reservas-de-eventos) se distinguen por ejecución.

En ese cierre permanecían pendientes la confirmación y consulta de salidas, incorporadas después en [I05.3](#estado-de-implementación-al-cierre-local-de-i053), así como IF-17 completa y las consultas administrativas/de participantes de I05.5, cancelaciones individuales y reintegros pendientes de I05.6, verificación conjunta de I05.7 y desactivación completa de I06.4. No se declara completo API-B09, I05 ni el sistema global de reservas; la validación global de AT-21, la accesibilidad y las verificaciones productivas siguen pendientes.

## Estado de implementación al cierre local de I05.3

`80136d7` extiende el [servicio común](../../backend/src/modules/reservations/reservations.service.js) y las consultas propias a salidas: membresía activa obligatoria, condiciones actuales y recorrido válido, reserva y consumo transaccionales y `201` con `Location`. La consulta combina los tres tipos con orden y paginación globales, conserva el historial y calcula `canCancel` con límite inclusivo de 24 horas para salidas. `5bd4bbc` integra IF-08 con revisión y confirmación expresa, retorno seguro tras autenticación, actualización de plazas y créditos y comprobación del resultado incierto sin reenvío automático; reutiliza el flujo de IF-07. Las [evidencias por unidad](../10_bitacora_de_desarrollo.md#i053--cierre-local-de-reservas-de-salidas-organizadas) distinguen simulación y PostgreSQL real.

En ese cierre quedaban pendientes las consultas de IF-17 y de participantes, incorporadas después en [I05.5](#estado-de-implementación-al-cierre-local-de-i055); cancelaciones individuales y reintegros, verificación conjunta, archivos y GPX y desactivación completa permanecen pendientes de I05.6/I05.7, I06.1 e I06.4. No se declaran completos I05 ni API-B09, ni acreditados AT-21 global, accesibilidad global o despliegue productivo.

## Estado de implementación al cierre local de I05.5

`750b395` implementa API-232–API-234: consulta común y detalle por establecimiento actual del recurso, filtros conjuntos y participante mínimo, manteniendo la referencia histórica y diferenciando `canCancel` y `canCancelAdministratively`. El contacto no se expone cuando no existe necesidad autorizada. `98c25ec` incorpora la consulta propia de los tres tipos en IF-17, anticipada y ampliada en I05.4, I05.2 e I05.3; `60e80c0` incorpora IF-24 en la navegación de gestión. Ambas vistas usan caché privada, errores y retorno seguro. La [bitácora](../10_bitacora_de_desarrollo.md#i055--cierre-local-de-consultas-de-reservas-y-participantes) distingue las ejecuciones anteriores y sus límites.

I05.5 cierra localmente el alcance de consulta. La cancelación voluntaria desde IF-17, la administrativa desde IF-24 y los reintegros siguen en I05.6; la verificación conjunta en I05.7 y la desactivación completa en I06.4. No se completan I05 ni API-B09 y no se acreditan AT-21 global, accesibilidad global o despliegue productivo.

## Estado de implementación al cierre local de I05.6

`fb6f50e` implementa API-235 y `b87c097` API-236: cancelación individual voluntaria por el titular activo dentro de su plazo y administrativa por el establecimiento actual hasta el fin del servicio. API-237 reintegra el consumo histórico en la misma transacción, sin movimientos gratuitos ni duplicados; la actuación administrativa conserva auditoría única. `dfbc091` integra confirmación expresa, actualización de consultas y recuperación incierta sin repetición automática en IF-17/IF-24. La cancelación completa de aparcamiento e IF-23 se describe en [API-B08](b08_aparcamiento.md#estado-de-implementación-al-cierre-local-de-i056); eventos y salidas ya disponían de cancelación completa desde I03.7. La [bitácora](../10_bitacora_de_desarrollo.md#i056--cierre-local-de-cancelaciones-y-reintegros) distingue evidencias y ejecuciones anteriores.

En ese cierre quedaban pendientes la verificación conjunta, incorporada posteriormente en I05.7, y la desactivación completa de cuentas y sus efectos automáticos en I06.4. No se declaran completos I05 ni API-B09, ni acreditados AT-21 global, accesibilidad global o despliegue productivo.

## Estado de implementación al cierre local de I05.7

`8bc9f76` amplía la comprobación conjunta con siete cruces entre confirmaciones, cancelaciones, edición protegida, membresía y reintegros, mediante esperas observadas en PostgreSQL. El [cierre de I05](../10_bitacora_de_desarrollo.md#i057--verificación-conjunta-y-cierre-local-de-i05) registra las ejecuciones solapadas y sus límites. El bloque I05 queda cerrado localmente en su alcance planificado y acreditado; la desactivación de cuentas se incorpora después en [I06.4](b02_usuarios_autenticacion_y_seguridad.md#estado-de-implementación-al-cierre-local-de-i064); la validación global de AT-21 y las verificaciones productivas siguen pendientes. No se declara completo API-B09.
