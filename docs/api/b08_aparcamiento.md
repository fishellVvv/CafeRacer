# API-B08 · Aparcamiento

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Seguimiento de API-B08](../09_contratos_api.md#410-seguimiento-interno-de-api-b08) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

**Estado documental del bloque:** DEFINIDO DOCUMENTALMENTE. API-205–API-222 están CONFIRMADAS. API-205–API-216 implementadas y verificadas localmente en I05.1; API-220/API-221 con cobertura parcial. API-217–API-219 e IF-23 incorporados localmente en I05.6; validación global y despliegue pendientes. Véase el [estado de implementación](#estado-de-implementación-al-cierre-de-i051).

## Índice del bloque

- [API-B08.1 · Consulta privada de disponibilidad](#api-b081--consulta-privada-de-disponibilidad)
- [API-B08.2 · Datos, fechas y solapamientos](#api-b082--datos-fechas-y-solapamientos)
- [API-B08.3 · Gestión de bloques por establecimiento](#api-b083--gestión-de-bloques-por-establecimiento)
- [API-B08.4 · Edición y protección por reservas](#api-b084--edición-y-protección-por-reservas)
- [API-B08.5 · Cancelación completa e historial](#api-b085--cancelación-completa-e-historial)
- [API-B08.6 · Integridad, concurrencia y cierre](#api-b086--integridad-concurrencia-y-cierre)
- [Estado de implementación al cierre de I05.1](#estado-de-implementación-al-cierre-de-i051)

## Convenciones y alcance compartidos

Se reutilizan API-B01/API-B02: identificadores BIGINT como strings decimales válidos, enteros JSON dentro del rango `INTEGER` del modelo, instantes RFC 3339 con zona explícita en peticiones y UTC con `Z` en respuestas, cuerpos estrictos con Zod, colecciones bajo `items` y detalles directos. Los errores siguen RFC 9457, `application/problem+json`, el catálogo de API-34 y JSON Pointer para incidencias del cuerpo. No se convierten indiscriminadamente strings a números.

Las seis operaciones son privadas y exigen sesión válida y cuenta activa; consultar disponibilidad no requiere membresía ni un rol de gestión. Las otras cinco se limitan al gestor asignado al establecimiento o al administrador general. Las consultas no exigen CSRF; las mutaciones utilizan origen y `X-CSRF-Token` según B02. Las respuestas privadas llevan `Cache-Control: no-store`, conforme a API-81. No se incluyen datos de participantes, reservas individuales ni saldos en la representación del bloque.

La trazabilidad corresponde a R09, las dependencias R04/R10/R12, [CU-13](../04_casos_de_uso.md#cu-13--reservar-una-plaza-de-aparcamiento), [CU-20](../04_casos_de_uso.md#cu-20--gestionar-bloques-de-aparcamiento), IF-18 e IF-23. IF-24 y los resúmenes de IF-33 conservan sus ámbitos: B08 no crea contratos de participantes ni de dashboard. Se contrastan las [reglas de aparcamiento](../05_modelo_de_datos.md#373-bloques-de-aparcamiento), el [control de capacidad](../05_modelo_de_datos.md#547-capacidad-y-modificación-de-recursos) y los contratos de API-B04/API-B07, sin alterar decisiones anteriores.

## API-B08.1 · Consulta privada de disponibilidad

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-205 · Consulta de disponibilidad

`GET /api/v1/establishments/{establishmentId}/parking-availability?date=YYYY-MM-DD` exige sesión autenticada y cuenta activa, sin exigir membresía ni permisos administrativos sobre el establecimiento. El establecimiento consultado debe estar activo; uno inexistente o no accesible para esta consulta devuelve `404`.

`date` es obligatorio, único y debe ser una fecha real de calendario con el formato exacto `YYYY-MM-DD`. Su ausencia, formato incorrecto o valor inexistente genera `400`. Solo se admite este parámetro: no hay búsqueda, ordenación configurable, paginación ni filtros adicionales; se aplica API-38 a desconocidos y repeticiones indebidas.

Devuelve `200 OK` con `items` de `ParkingAvailabilityBlock`, incluido `items: []`. Consultar no reserva plazas ni modifica créditos; las condiciones de confirmación corresponden a API-B09.

### API-206 · Selección y orden de bloques

Se seleccionan los bloques no cancelados del establecimiento cuyo instante `startsAt`, interpretado en `Europe/Madrid`, tiene la fecha local solicitada. Se ordenan por `startsAt` ascendente e `id` ascendente como BIGINT para desempatar.

Se incluyen bloques ya comenzados, finalizados o completos de esa fecha, identificados como no reservables. Los cancelados se excluyen de disponibilidad. Una franja que cruza medianoche pertenece únicamente a la fecha local de su inicio; no se divide ni se repite al consultar el día siguiente.

La fecha de consulta no es una columna del bloque ni el prefijo de su instante UTC. La selección debe respetar los cambios de horario de `Europe/Madrid`: un día local no siempre dura 24 horas. Los extremos continúan almacenados como `TIMESTAMPTZ`; las comparaciones y el orden se hacen por instantes, no por textos locales ambiguos.

### API-207 · Representación ParkingAvailabilityBlock

Las consultas y mutaciones reutilizan exactamente estas nueve propiedades:

| Propiedad | Tipo y significado |
| --- | --- |
| `id`, `establishmentId` | strings decimales BIGINT del bloque y su establecimiento actual |
| `startsAt`, `endsAt` | strings RFC 3339 UTC; fin posterior al inicio |
| `capacity` | integer positivo |
| `creditCost` | integer no negativo; admite cero |
| `availablePlaces` | integer calculado: capacidad menos reservas `confirmed` |
| `cancelled` | boolean persistido |
| `acceptingReservations` | boolean calculado según las condiciones siguientes |

Las reservas canceladas no ocupan plazas. `acceptingReservations` es verdadero únicamente si el bloque no está cancelado, su establecimiento está activo, quedan plazas y el instante actual es estrictamente anterior a `startsAt`. En el inicio exacto es falso. No garantiza que un usuario concreto pueda reservar: duplicados, saldo y demás condiciones se revalidan en B09.

En disponibilidad todos los elementos tienen `cancelled: false`. En gestión se incluyen también bloques cancelados y bloques de establecimientos del ámbito autorizado aunque no estén activos; en cualquiera de estos casos `acceptingReservations` es falso. Tras una cancelación completa, la capacidad puede quedar íntegramente disponible en el cálculo sin que el bloque vuelva a admitir reservas. Ningún valor derivado se persiste; no existe plaza física individual ni contador nuevo.

## API-B08.2 · Datos, fechas y solapamientos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-208 · Datos de creación y edición

| Campo | Tipo y condición |
| --- | --- |
| `startsAt` | string RFC 3339 con zona explícita; instante finito |
| `endsAt` | string RFC 3339 con zona explícita; instante finito posterior al inicio |
| `capacity` | integer positivo |
| `creditCost` | integer no negativo; admite cero |

Los cuatro son obligatorios en creación y admiten edición parcial conservando los omitidos. No son anulables. El establecimiento se determina por el contexto autorizado de la URL; la excepción administrativa de PATCH figura en API-216. No se crea un campo de fecha independiente ni se impone que todo bloque tenga un inicio futuro para existir: la admisión de reservas es una condición distinta.

### API-209 · Solapamientos

Dos bloques no cancelados del mismo establecimiento no pueden tener intervalos solapados. Se usan intervalos semiabiertos `[inicio, fin)`: el fin de uno puede coincidir con el inicio del siguiente. Se permiten simultáneos de distintos establecimientos y se excluyen los cancelados, cuya franja puede reutilizarse conservando el histórico.

Una creación, edición o reasignación que cause un solapamiento devuelve `409 Conflict`, sin cambios. Finalizar una franja no la excluye por sí solo: la condición es no estar cancelada, no ser futura.

Se conserva la [exclusión GiST de 5.3.11](../05_modelo_de_datos.md#5311-exclusión-temporal-de-aparcamiento), que combina establecimiento y `tstzrange` con `[)` y depende de `btree_gist`, sin añadir columnas. I05.1 reutiliza la materialización y los permisos existentes y verifica conflictos concurrentes con PostgreSQL real; no requiere una migración nueva. Una consulta previa aislada no sustituye esa garantía concurrente ni comprueba el aforo. La coordinación con la futura confirmación de reservas permanece pendiente.

### API-210 · Validaciones y límites

Zod valida en el backend los identificadores, parámetros y cuerpos antes de delegar la operación. Se conservan los rangos de API-19/API-27 y los instantes de API-25. Un `date` inválido produce `400`; cuerpo, tipos, capacidad o extremos incoherentes producen `422`; un solapamiento válido en su forma pero incompatible con otros bloques produce `409`.

Se mantiene la representación común sin publicación, retirada, plazas numeradas ni disponibilidad persistida. Las operaciones individuales de reservas siguen en B09. Las reglas temporales se evalúan sobre instantes con zona; una fecha local mostrada en interfaz no sustituye esa validación.

## API-B08.3 · Gestión de bloques por establecimiento

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-211 · Consultas privadas de gestión

| Operación | Respuesta `200 OK` |
| --- | --- |
| `GET /api/v1/establishments/{establishmentId}/parking-blocks` | `items` de `ParkingAvailabilityBlock`, incluido el array vacío |
| `GET /api/v1/establishments/{establishmentId}/parking-blocks/{blockId}` | `ParkingAvailabilityBlock` directo |

Acceden el gestor asignado y el administrador general, autenticados y activos. Se incluyen todos los bloques del establecimiento, también cancelados, completos o finalizados. Listado por `startsAt` descendente e `id` ascendente como desempate, sin filtros, búsqueda, ordenación configurable ni paginación inicial. No acepta `date`; los parámetros ajenos producen `400` conforme a API-38.

No se crea un modelo administrativo duplicado. Un bloque inexistente o que no pertenece al contexto previamente autorizado devuelve `404`; carecer de permiso sobre el ámbito produce `403`.

### API-212 · Creación de bloques

`POST /api/v1/establishments/{establishmentId}/parking-blocks` recibe un cuerpo JSON estricto con los cuatro campos de API-208. El backend asigna el establecimiento de la URL autorizada y `cancelled: false`; no acepta que ningún actor imponga `establishmentId` o estados en este cuerpo.

Devuelve `201 Created`, `Location` con la URL del detalle contextual y `ParkingAvailabilityBlock`. No requiere publicación: puede admitir reservas desde el alta cuando cumpla las condiciones temporales, de establecimiento y capacidad de API-207. La creación no confirma reservas ni consume créditos.

### API-213 · Autorización y ámbito

Todas las operaciones de gestión exigen sesión válida, cuenta activa y gestor asignado o administrador general. El backend comprueba permisos y pertenencia efectiva del bloque; la URL no acredita autorización. Las mutaciones requieren CSRF y origen según B02.

El administrador reutiliza los mismos endpoints por establecimiento. No se añaden operaciones duplicadas bajo `/admin`. La condición de establecimiento activo exigida para la consulta de disponibilidad y para reservar no elimina las consultas de gestión de históricos ni amplía los permisos del gestor.

## API-B08.4 · Edición y protección por reservas

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-214 · Edición parcial

`PATCH /api/v1/establishments/{establishmentId}/parking-blocks/{blockId}` admite campos parciales de API-208 y la excepción administrativa de API-216. Los omitidos mantienen su valor; se valida el recurso completo resultante, incluidos horario, solapamientos y protecciones.

Devuelve `200 OK` con `ParkingAvailabilityBlock` actualizado. No admite identidad, cancelación, reservas, saldos, valores derivados ni propiedades desconocidas. Un cuerpo inválido produce `422`. No se modifica un bloque cancelado ni finalizado por PATCH (`409`); la finalización comienza en `endsAt`, inclusive, para gestor y administrador. La comprobación se realiza bajo coordinación transaccional y el rechazo no produce cambios ni auditoría. La cancelación utiliza API-217.

La verificación prevista cubre modificación antes del fin, rechazo en el instante exacto y después para ambos roles, consulta histórica y ausencia de efectos parciales, incluida la finalización entre la comprobación inicial y el UPDATE. Las pruebas preparadas están pendientes de ejecución.

### API-215 · Protección de reservas confirmadas

Antes del fin de un bloque no cancelado, con reservas `confirmed` se permite aumentar capacidad o reducirla hasta su número, incluido ese valor. No se permite reducirla por debajo ni modificar inicio, fin, establecimiento o coste. La protección se aplica a todas las confirmadas, no solo a las futuras; las canceladas no cuentan.

Capacidad nula, no entera o no positiva es dato inválido (`422`). Una capacidad positiva inferior a las confirmadas o un cambio protegido es conflicto (`409`), sin efectos parciales. La comprobación se coordina con nuevas confirmaciones y recuenta tras adquirir la coordinación transaccional; no utiliza una lectura anterior como garantía.

### API-216 · Reasignación administrativa

Solo el administrador general puede incluir `establishmentId` en el PATCH de un bloque no cancelado y aún no finalizado. Se exige autorización global vigente, destino existente y válido, ausencia de confirmadas que impidan el cambio y ausencia de solapamientos en el destino. El destino y los demás campos propuestos se validan conjuntamente; no se añade una exigencia de publicación ni un endpoint de traslado.

Un gestor que intenta reasignar recibe `403`. Un identificador de destino inválido o una referencia inexistente en el cuerpo produce `422`; confirmadas, solapamiento, cancelación o finalización producen `409`. El contexto de la URL identifica y autoriza el bloque antes del cambio.

Tras reasignar, la respuesta muestra el establecimiento de destino y el recurso pertenece a ese ámbito; la URL contextual anterior deja de identificarlo (`404` dentro del ámbito autorizado). Se conservan las referencias históricas, incluida `rsv_est_historical_id` de reservas canceladas; no se reescriben al trasladar el bloque.

## API-B08.5 · Cancelación completa e historial

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-217 · Operación de cancelación

`POST /api/v1/establishments/{establishmentId}/parking-blocks/{blockId}/cancel` exige gestor autorizado o administrador general, sesión, cuenta activa y CSRF. No recibe cuerpo de negocio. Devuelve `200 OK` con `ParkingAvailabilityBlock`, `cancelled: true` y `acceptingReservations: false`.

Solo se permite si el instante actual es estrictamente anterior a `endsAt`: antes del inicio o en curso. En el fin exacto o después devuelve `409`, incluso sin reservas. Cancelar uno ya cancelado también produce `409`, sin repetir efectos. El límite no se confunde con el comienzo, que rige las nuevas reservas y la cancelación voluntaria individual de B09.

### API-218 · Cancelación irreversible

La cancelación es definitiva: no hay reactivación, eliminación física ni PATCH posterior, tampoco por el administrador general. Se conservan establecimiento, extremos, capacidad, coste, reservas y relaciones históricas. El bloque sigue consultable en gestión y queda excluido de disponibilidad.

No impide crear un bloque nuevo para la misma franja según API-209. El nuevo tiene su propia identidad y no reactiva ni traslada las reservas canceladas del anterior.

### API-219 · Reservas y reintegros

La cancelación completa marca el bloque, impide nuevas reservas, cancela todas sus confirmadas, devuelve los créditos históricos efectivamente consumidos y actualiza los saldos afectados, preservando reservas, movimientos y referencias. Las gratuitas no generan movimientos ficticios; un reintento no duplica cancelaciones ni reintegros.

Se reutilizan [API-140–API-142](b04_sistema_de_creditos.md#api-140--consumo-de-créditos), R10 y [5.4.10 del modelo](../05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones). La devolución corresponde al consumo original y a su cuenta, no al precio actual. Recurso, reservas, cuentas, movimientos y auditoría obligatoria confirman o revierten juntos conforme a AT-21. Los contratos individuales de reservas y las consultas de sus históricos permanecen en B09.

## API-B08.6 · Integridad, concurrencia y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-220 · Coordinación transaccional

Se conserva la exclusión GiST de solapamientos y la coordinación compartida de aforo, protección de horarios/establecimiento/coste y cancelación completa frente a confirmaciones concurrentes. Se revalidan permisos, estado, confirmadas y disponibilidad dentro de la operación coordinada; las invariantes no dependen de lecturas previas aisladas ni de contadores persistidos.

AT-21 mantiene una conexión `pg` compartida y una transacción por actuación funcional, aislamiento inicial `READ COMMITTED`, bloqueos explícitos, revalidación y reintentos controlados. I05.1 verifica localmente la exclusión existente y las esperas/revalidaciones de creación y edición, con el alcance del [estado de implementación](#estado-de-implementación-al-cierre-de-i051). La integración con confirmaciones y cancelaciones de reservas, la configuración de nuevos entornos, los reintentos y el [protocolo global de 5.4.11](../05_modelo_de_datos.md#5411-propuesta-común-de-orden-de-bloqueos-y-dependencias) siguen pendientes de validación. No se añaden tablas, estados intermedios ni otro protocolo. Los ejemplos no acreditan esas garantías.

Ante un resultado incierto se consulta el estado persistido mediante el detalle autorizado antes de decidir un reintento, conforme a AT-21. Un bloque ya cancelado conserva `409` para otro POST de cancelación, sin nuevos efectos; no se añade una identidad universal de operación ni se presupone repetición segura de creaciones.

### API-221 · Seguridad, errores y auditoría

| Código | Aplicación |
| --- | --- |
| `400` | URL, identificadores o parámetros de consulta inválidos, incluido `date` |
| `401` | Falta de autenticación válida |
| `403` | Cuenta inactiva, permisos insuficientes o CSRF inválido |
| `404` | Recurso inexistente, ajeno al contexto autorizado o establecimiento no accesible para disponibilidad |
| `409` | Solapamiento, protección por confirmadas, bloque cancelado o plazo de cancelación agotado |
| `422` | Datos del cuerpo inválidos o incoherentes, propiedades no admitidas o referencia de destino inválida |

Se mantienen RFC 9457 y los códigos existentes, sin exponer SQL, trazas o información privada. Consultar requiere autenticación, sin CSRF; mutar exige CSRF. No se altera la separación entre disponibilidad calculada y elegibilidad concreta de quien reserva.

Cuando lo exige R12 se registra una sola actuación administrativa en `operation_records`, según [5.4.13 del modelo](../05_modelo_de_datos.md#5413-auditoría-única-permisos-e-inmutabilidad). Los servicios internos de cancelación y créditos no duplican el registro principal. Un fallo de auditoría obligatoria revierte la actuación; un rechazo no registra un éxito. Las simples consultas no crean operaciones de negocio.

### API-222 · Revisión integral

La revisión conjunta de API-205–API-222 comprende seis operaciones HTTP: consulta de disponibilidad, listado y detalle de gestión, creación, edición y cancelación. Se reutiliza una representación de nueve propiedades, sin estados de publicación ni reservas individuales en B08. Los ejemplos, la trazabilidad y los escenarios siguientes concretan la revisión documental; no son evidencia de implementación o pruebas ejecutadas.

#### Ejemplos HTTP ilustrativos

Escenarios ficticios e independientes, con instante de referencia `2026-11-03T10:30:00Z`, salvo indicación distinta. Todas las peticiones presuponen sesión y cuenta activa. Las mutaciones añaden `Origin: https://example.com` y `X-CSRF-Token` válido según B02; las peticiones JSON usan `Content-Type: application/json`. Se omiten esas cabeceras repetidas. Todas las respuestas privadas usan `Cache-Control: no-store`; los ejemplos no se han ejecutado.

##### Ejemplo B08-01 · Disponibilidad por fecha local

Consulta de un usuario sin membresía al establecimiento activo 1. Se muestran bloques finalizado, en curso, completo y futuro que cruza medianoche, sin solapamientos entre ellos.

```http
GET /api/v1/establishments/1/parking-availability?date=2026-11-03 HTTP/1.1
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
      "id": "10",
      "establishmentId": "1",
      "startsAt": "2026-11-03T08:00:00Z",
      "endsAt": "2026-11-03T09:00:00Z",
      "capacity": 2,
      "creditCost": 0,
      "availablePlaces": 2,
      "cancelled": false,
      "acceptingReservations": false
    },
    {
      "id": "11",
      "establishmentId": "1",
      "startsAt": "2026-11-03T10:00:00Z",
      "endsAt": "2026-11-03T12:00:00Z",
      "capacity": 3,
      "creditCost": 25,
      "availablePlaces": 2,
      "cancelled": false,
      "acceptingReservations": false
    },
    {
      "id": "12",
      "establishmentId": "1",
      "startsAt": "2026-11-03T13:00:00Z",
      "endsAt": "2026-11-03T14:00:00Z",
      "capacity": 2,
      "creditCost": 25,
      "availablePlaces": 0,
      "cancelled": false,
      "acceptingReservations": false
    },
    {
      "id": "13",
      "establishmentId": "1",
      "startsAt": "2026-11-03T22:30:00Z",
      "endsAt": "2026-11-04T00:30:00Z",
      "capacity": 10,
      "creditCost": 0,
      "availablePlaces": 10,
      "cancelled": false,
      "acceptingReservations": true
    }
  ]
}
```

El bloque 13 comienza el 03/11 a las 23:30 en Madrid: pertenece a esa fecha aunque termina el día siguiente. Un cancelado con inicio ese día queda excluido. Si no hay resultados se devuelve `200` con `{"items": []}`. Tener plazas en un bloque comenzado o finalizado no permite reservarlo.

##### Ejemplo B08-02 · Creación directa

Gestor de 1 o administrador, sin otros bloques incompatibles. Los desplazamientos de entrada se convierten en instantes UTC en la respuesta.

```http
POST /api/v1/establishments/1/parking-blocks HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "startsAt": "2026-11-05T10:00:00+01:00",
  "endsAt": "2026-11-05T11:00:00+01:00",
  "capacity": 10,
  "creditCost": 25
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Location: /api/v1/establishments/1/parking-blocks/20

{
  "id": "20",
  "establishmentId": "1",
  "startsAt": "2026-11-05T09:00:00Z",
  "endsAt": "2026-11-05T10:00:00Z",
  "capacity": 10,
  "creditCost": 25,
  "availablePlaces": 10,
  "cancelled": false,
  "acceptingReservations": true
}
```

No se envía `establishmentId` ni estado de publicación. La variante con `creditCost: 0` también se crea y puede admitir reservas, sin consumir créditos por el alta. Un GET al detalle contextual devuelve ese objeto; el listado devuelve `items` con la misma representación, incluyendo cancelados y finalizados, por inicio descendente y desempate de id ascendente.

##### Ejemplo B08-03 · Edición y ámbito administrativo

Con dos confirmadas sobre un bloque de capacidad diez, el gestor puede reducirla hasta dos:

```http
PATCH /api/v1/establishments/1/parking-blocks/20 HTTP/1.1
Host: example.com
Content-Type: application/json

{"capacity": 2}
```

Devuelve `200` con las nueve propiedades, `capacity: 2`, `availablePlaces: 0` y `acceptingReservations: false`. Los omitidos permanecen. Cada fila siguiente plantea una variante independiente del PATCH:

| Cuerpo o consulta | Condición | Resultado ilustrativo |
| --- | --- | --- |
| `{"capacity": 12}` | Dos confirmadas | `200`, capacidad 12 y disponibilidad 10; admisión según las demás condiciones |
| `{"capacity": 1}` | Dos confirmadas | `409`, capacidad anterior conservada |
| `{"capacity": 0}` | Cualquier bloque editable | `422`, no es capacidad positiva |
| `{"creditCost": 0}` o cambio de extremos | Tiene confirmadas | `409`, condiciones conservadas |
| `{"establishmentId": "2"}` | Gestor de 1 | `403`, no se reasigna |
| `{"establishmentId": "2"}` | Administrador, sin confirmadas, destino existente y sin solapamiento | `200`, mismo bloque con establecimiento 2; se conservan referencias históricas de reservas canceladas |
| GET del contexto de 1 después de esa reasignación | Actor autorizado sobre 1 | `404`; el detalle pertenece ahora al contexto de 2 |
| Cualquier PATCH, incluido cambio de capacidad o establecimiento | Bloque ya cancelado; también administrador | `409`, sin cambios |

##### Ejemplo B08-04 · Solapamiento y bloques consecutivos

Existe en 1 un bloque no cancelado del 05/11 entre `09:00Z` y `10:00Z`:

```http
POST /api/v1/establishments/1/parking-blocks HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "startsAt": "2026-11-05T09:30:00Z",
  "endsAt": "2026-11-05T10:30:00Z",
  "capacity": 5,
  "creditCost": 0
}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "La franja se solapa con otro bloque no cancelado del establecimiento."
}
```

La variante `[10:00Z, 11:00Z)` es consecutiva y permite `201`. El mismo horario en el establecimiento 2, sin otro bloque incompatible allí, también permite `201`. Si el bloque anterior está cancelado, puede reutilizarse su franja. Un PATCH o una reasignación que cause el mismo solapamiento devuelve `409`, sin cambios.

##### Ejemplo B08-05 · Cancelación en curso y reintegros

Escenario independiente: bloque 21 en curso, capacidad diez, dos confirmadas de 25 créditos cada una y disponibilidad ocho. Se cancela antes del fin, sin cuerpo de negocio:

```http
POST /api/v1/establishments/1/parking-blocks/21/cancel HTTP/1.1
Host: example.com
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "21",
  "establishmentId": "1",
  "startsAt": "2026-11-03T10:00:00Z",
  "endsAt": "2026-11-03T12:00:00Z",
  "capacity": 10,
  "creditCost": 25,
  "availablePlaces": 10,
  "cancelled": true,
  "acceptingReservations": false
}
```

Se cancelan ambas reservas y se reintegran 50 créditos en total a sus cuentas originales, mediante API-141. Esos efectos no son propiedades adicionales de la respuesta. Si fueran gratuitas no habría movimientos ficticios. El bloque deja de aparecer en disponibilidad y permanece en el detalle y listado administrativos, sin admitir PATCH.

Repetir la cancelación produce `409` sin otro reintegro ni auditoría de éxito adicional. Si falla un efecto obligatorio o la auditoría, se revierte el conjunto. Cancelar exactamente a `endsAt` o después produce `409`, incluso sin reservas; el plazo voluntario de una reserva individual no se aplica a esta actuación completa.

##### Ejemplo B08-06 · Validación, autenticación y errores

La fecha no existe: no se normaliza silenciosamente a marzo.

```http
GET /api/v1/establishments/1/parking-availability?date=2026-02-30 HTTP/1.1
Host: example.com
Accept: application/json
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "La fecha de consulta no es válida.",
  "errors": [
    {
      "source": "query",
      "field": "date",
      "code": "invalid_value",
      "detail": "Debe ser una fecha real en formato YYYY-MM-DD."
    }
  ]
}
```

| Petición o condición | Resultado previsto |
| --- | --- |
| Falta `date`, se repite o aparece un parámetro no admitido | `400` |
| Identificador de URL inválido | `400` |
| Disponibilidad sin sesión válida / con cuenta inactiva | `401` / `403` |
| Disponibilidad de establecimiento inexistente o inactivo | `404` |
| Usuario sin rol de gestión intenta crear; gestor solicita ámbito ajeno; mutación sin CSRF válido | `403`, sin efectos |
| Bloque de otro establecimiento dentro de contexto ya autorizado | `404` |
| Fin igual o anterior al inicio, fecha sin zona, capacidad nula o coste negativo | `422`, sin persistencia |
| POST con `establishmentId` o PATCH con `cancelled`, `availablePlaces` o propiedad desconocida | `422`; no se cambian estados o valores derivados |
| Cuerpo con `capacity` como string en lugar de integer | `422`; no se convierte implícitamente |

Las incidencias de cuerpo reutilizan API-34/API-35: por ejemplo, `source: body`, `field: /capacity` y `code: out_of_range` para una capacidad cero. No se crean códigos de error nuevos.

#### Matriz de trazabilidad y cobertura prevista

Referencias a tareas y pruebas existentes del [RFTP](../03_requisitos_rftp.md), sin nuevos identificadores. CU-13 e IF-18 cubren aquí la consulta previa, no el contrato de confirmación de B09; CU-20 e IF-23 consumen la gestión contextual.

| Decisiones | Requisitos y pruebas representativas existentes | CU / interfaces | Cobertura prevista |
| --- | --- | --- | --- |
| API-205–API-207 | R09F02T01P01–P05; R09F02T02P01–P05; R09F02T03P01–P05 | CU-13; IF-18 | Consulta privada, cuenta activa sin membresía, disponibilidad y coste |
| API-206/API-208/API-210 | R09F01T01P01–P05; R09F01T02P01–P06 | CU-13/CU-20; IF-18/IF-23 | Fecha local, instantes, representación y datos válidos |
| API-209 | R09F01T03P01–P07 | CU-20; IF-23 | Solapamientos, consecutivos, establecimientos distintos y reutilización de franja |
| API-211–API-213 | R09F03T01P01–P04; R09F03T02P01–P05; R09F03T03P01–P05 | CU-20; IF-23 | Consultas, alta directa, permisos y contexto |
| API-214–API-216 | R09F04T01P01–P04; R09F04T02P01–P05; R09F04T03P01–P05; R09F04T04P01–P05 | CU-20; IF-23 | Edición parcial, aforo confirmado, protección y reasignación administrativa |
| API-215/API-220 | R10F05T04P03–P07; R09F04T03P05 | CU-20; IF-23 | Coste histórico y edición frente a reservas concurrentes |
| API-217/API-218 | R09F05T01P01–P10; R09F05T02P01–P04; R09F05T03P01–P06 | CU-20; IF-23 | Cancelación, fin estricto, historial y franja reutilizable |
| API-219/API-220 | R10F05T01P03–P06; R04F07T01P01–P04; R04F07T02P01–P02 | CU-20; IF-23; dependencias B04/B09 | Reintegración histórica única, efectos atómicos y conservación |
| API-221/API-222 | R12F04T01P02/P03/P07; R09F03T02P02–P05 | CU-20; IF-23; dependencia B12 | Autorización, auditoría única, errores y reversión |

#### Escenarios de verificación previstos

La cobertura se comprobará con AT-17 y PostgreSQL real cuando corresponda. Estos escenarios son previsiones documentales, sin pruebas ejecutadas ni identificadores RFTP nuevos.

| Escenario | Resultado que deberá verificarse |
| --- | --- |
| Consulta sin membresía, sin sesión, cuenta inactiva o local inactivo | Solo sesión y cuenta activas con local activo obtienen disponibilidad; códigos de API-221 |
| Fecha inexistente, año bisiesto, formato incorrecto, ausente o repetida | Validación real del calendario y rechazo `400`, sin normalización implícita |
| Día local de inicio y cruce de medianoche | Bloque incluido solo en el día de inicio local, aunque UTC tenga otra fecha |
| Cambio de marzo de `Europe/Madrid` | Fecha 29/03/2026 entre `2026-03-28T23:00:00Z` inclusivo y `2026-03-29T22:00:00Z` exclusivo: 23 horas |
| Cambio de octubre de `Europe/Madrid` | Fecha 25/10/2026 entre `2026-10-24T22:00:00Z` inclusivo y `2026-10-25T23:00:00Z` exclusivo: 25 horas |
| Hora local repetida de octubre | `2026-10-25T00:30:00Z` y `2026-10-25T01:30:00Z` representan las dos 02:30 locales; se distinguen y ordenan por instante |
| Bloques finalizados, en curso, completos y cancelados | Los tres primeros permanecen en la consulta de su fecha con admisión falsa; los cancelados solo en gestión |
| Instante anterior a inicio y comienzo exacto | Admisión temporal verdadera antes y falsa en el inicio, siempre con las demás condiciones |
| Alta válida, gratuita y sin publicación | Estado inicial, representación de nueve propiedades y admisión calculada desde el alta |
| Dos inserciones solapadas simultáneas, franjas consecutivas y distintos locales | La exclusión impide solapamientos no cancelados por local, sin rechazar los casos permitidos |
| Edición o traslado con conflicto en destino | Rechazo `409` sin cambios parciales ni alteración de referencias históricas |
| Aforo igual a confirmadas, inferior y frente a nueva confirmación | Igual permitido; inferior rechazado; no se confirma una plaza incompatible con la capacidad |
| Cambio de extremos, coste o establecimiento con confirmadas | Protección efectiva también para el administrador; canceladas no bloquean por sí solas |
| Cancelación antes del inicio, en curso, en el fin exacto y después | Solo los dos primeros casos se permiten; el límite también rige sin reservas |
| Cancelación frente a confirmación, edición, cancelación repetida o fallo de auditoría | Exclusión de efectos incompatibles, devolución histórica única y confirmación o reversión conjunta |
| Consulta y PATCH después de cancelar; nueva creación para la misma franja | Histórico consultable e inmutable, PATCH rechazado y nuevo bloque independiente permitido |

#### Dependencias y pendientes delimitados

| Dependencia | Pendiente tras el cierre documental |
| --- | --- |
| API-B09 | Confirmación y cancelación individual de reservas, duplicados, saldo y condiciones del titular; consultas de reservas y participantes de IF-24 |
| API-B12 | Consultas y presentación de auditoría y resúmenes autorizados de IF-33; B08 mantiene la auditoría obligatoria por actuación |
| AT-21 y modelo 5.3.11/5.4.11 | Materializar y comprobar GiST, `btree_gist`, privilegios, bloqueos, revalidaciones y reintentos con concurrencia real |
| Implementación y AT-17 | Código, configuración, despliegue y pruebas HTTP, seguridad, calendario, integridad y fallos transaccionales |

#### Resultado de la revisión integral de API-B08

**Revisión documental:** 03/11/2026. Se contrastan API-205–API-222 con R09, R04/R10/R12, CU-13/CU-20, IF-18/IF-23/IF-24/IF-33, modelo de datos, AT-07/AT-08/AT-17/AT-21 y los contratos anteriores. Se comprueban disponibilidad por fecha local, nueve propiedades comunes, autenticación sin membresía, creación sin publicación, intervalos semiabiertos, protección por confirmadas, traslado, cancelación irreversible y efectos completos con reintegros históricos y auditoría única.

**Resultado:** API-B08 y sus seis apartados quedan DEFINIDOS DOCUMENTALMENTE, sin contradicciones funcionales detectadas que impidan el cierre. Se conservan API-01–API-204 y los cierres de B01–B07. B09–B13 siguen PENDIENTES, así como implementación, despliegue, materialización de AT-21 y pruebas. Los ejemplos son ilustrativos y los escenarios previstos; no acreditan ejecución de la aplicación. La cuestión funcional previa de API-154 permanece sin cambios.

## Estado de implementación al cierre de I05.1

Las referencias publicadas `059d5e6` y `42ef9b7` implementan y verifican localmente el alcance de I05.1. Este estado posterior actualiza el seguimiento de implementación, sin alterar las decisiones confirmadas ni atribuir ejecución a la revisión documental anterior.

| Contratos | Implementación local y referencia | Pendientes y límites |
| --- | --- | --- |
| API-205–API-207 | Disponibilidad privada por fecha local de inicio en Europe/Madrid, orden y representación de nueve campos; [consulta y cálculo](../../backend/src/modules/parking/parking.repository.js) | La consulta no confirma una reserva ni comprueba la elegibilidad individual; confirmación y consumo pendientes de I05.4 |
| API-208–API-210 | [Validación](../../backend/src/modules/parking/parking.validation.js), extremos con zona, capacidad/coste y exclusión GiST existente para intervalos semiabiertos, también ante creaciones concurrentes | Integración de aforo con futuras confirmaciones y protocolo global pendientes |
| API-211–API-213 | [Rutas y controladores](../../backend/src/modules/parking/parking.routes.js): listado, detalle y alta contextual; sesión, cuenta activa, gestor asignado/administrador, CSRF y Location | Se conserva gestión de establecimientos inactivos; no se añade publicación ni contratos de participantes |
| API-214–API-216 | [Servicio de edición](../../backend/src/modules/parking/parking.service.js): PATCH parcial, recuento tras bloqueo, protección por confirmadas y reasignación administrativa; históricos cancelados conservados | Protección probada con reservas de fixture y espera real; falta integración con el servicio de confirmación de I05.4 |
| API-217–API-219 | Contratos definidos; operación HTTP y controles de cancelación no implementados | Cancelación completa irreversible, reservas afectadas y reintegros históricos pendientes de I05.6; la lectura/protección de fixtures canceladas no acredita ese flujo |
| API-220/API-221 | Cobertura parcial: transacción READ COMMITTED compartida, bloqueos/revalidación, conflictos GiST, errores seguros y [auditoría única](../../backend/src/modules/audit/audit.service.js) de altas/ediciones con rollback | Cancelación completa, integración con reservas/créditos, reintentos y validación global de AT-21 pendientes; consultas de auditoría en API-B12 pendientes |
| API-222 | Revisión documental conservada | No constituye cierre funcional completo de API-B08 |

IF-18 implementa la consulta y IF-23 el listado, detalle, alta y edición, con reasignación exclusiva del administrador. Comparten [consultas privadas y transporte](../../frontend/src/features/parking/parking.js), mantienen contexto de establecimiento, revalidan sesión y presentan carga, vacío, error, conflicto y resultado incierto sin reenvío automático. Los formularios convierten explícitamente Europe/Madrid, distinguen horas repetidas y rechazan horas inexistentes; conservar campos temporales omitidos evita perder precisión en PATCH. La navegación y sus límites se describen en [las familias de interfaz](../07_navegacion_e_interfaces.md#86-familia-6--aparcamiento-privado).

La [bitácora de I05.1](../10_bitacora_de_desarrollo.md#i051--cierre-local-de-gestión-y-disponibilidad-de-aparcamiento) concentra las evidencias reutilizadas: 12 pruebas nuevas HTTP/PostgreSQL, 29 de regresión, 17 frontend y un recorrido integrado React–HTTP–PostgreSQL en Chrome a 1440/390 px. Las pruebas y fixtures están versionadas; no se repiten para este cierre. No se acreditan confirmaciones de reservas, consumo de créditos, cancelaciones completas/reintegros, despliegue remoto de estas funciones, validación global del protocolo de bloqueos ni conformidad WCAG. Queda cerrado únicamente el alcance local de I05.1.

**Actualización posterior de I05.4:** la confirmación real de aparcamiento y su consumo están integrados con el servicio común y las consultas propias anticipadas, según el [estado de API-B09](b09_reservas.md#estado-de-implementación-al-cierre-de-i054) y sus [evidencias por unidad](../10_bitacora_de_desarrollo.md#i054--cierre-local-de-confirmación-de-reservas-de-aparcamiento). Las reservas de fixture de I05.1 se distinguen de este recorrido posterior. En ese cierre quedaban pendientes cancelación completa/reintegros de I05.6 y verificación conjunta de I05.7, incorporadas posteriormente; no se declara completa API-B08.

## Estado de implementación al cierre local de I05.6

`bbf755a` implementa API-217–API-219 con autorización, plazo estricto, cancelación irreversible, reintegros históricos y auditoría única en una transacción; se conservan los bloques y sus reservas y se permite crear otro bloque independiente en la franja. `816f79e` incorpora la acción a IF-23 y `cda2468` protege la recuperación incierta y el cambio de sesión durante CSRF. Las [evidencias por unidad](../10_bitacora_de_desarrollo.md#i056--cierre-local-de-cancelaciones-y-reintegros) distinguen HTTP/PostgreSQL, React e integración real. El estado anterior de I05.1 describe sus límites históricos. En ese cierre permanecían I05.7, posteriormente verificado en su alcance local, AT-21 global, API-B12 y despliegue; no se declara completa API-B08.

**Verificación posterior de I05.7:** `8bc9f76` comprueba la confirmación frente a cancelación completa y otros cruces con espera PostgreSQL observada. Véase la [bitácora](../10_bitacora_de_desarrollo.md#i057--verificación-conjunta-y-cierre-local-de-i05); AT-21 global y despliegue continúan pendientes.
