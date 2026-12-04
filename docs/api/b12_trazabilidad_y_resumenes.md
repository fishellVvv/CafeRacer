# API-B12 · Trazabilidad y consultas de resumen

**Estado:** DEFINIDO DOCUMENTALMENTE — API-277–API-290 CONFIRMADAS. El mecanismo de escritura y protección de auditoría tiene [cierre local en I06.2](#estado-de-implementación-al-cierre-local-de-i062); las consultas del registro y dashboards tienen [cierre local en I06.3](#estado-de-implementación-al-cierre-local-de-i063). El despliegue completo y la verificación íntegra del bloque permanecen pendientes.

Este bloque concreta las consultas de [R12](../03_requisitos_rftp.md#r12--trazabilidad-de-operaciones), CU-29 e IF-32 y los resúmenes IF-33/IF-34. Reutiliza el [modelo de auditoría](../05_modelo_de_datos.md#5316-registro-común-origen-recurso-y-cambios-mínimos), los contratos anteriores y las convenciones de [API-B01](b01_convenciones_generales_y_consulta_publica.md). El cierre es documental; la revisión integral de todos los bloques corresponde a API-B13.

Las cuatro operaciones son consultas GET privadas, requieren sesión válida y cuenta activa, no precisan CSRF, devuelven `Cache-Control: no-store` y no generan auditoría funcional. Los identificadores son strings decimales BIGINT y los instantes se representan en UTC según API-05/API-19/API-25. Parámetros desconocidos, repetidos indebidamente o inválidos y los identificadores inválidos producen `400`; una sesión ausente o inválida, `401`; la falta de permiso, `403`; y un recurso inexistente, `404`, conforme a las convenciones y errores RFC 9457 de API-B01/API-B02. Cada consulta acepta únicamente los parámetros indicados; las restantes no admiten parámetros de consulta.

## API-B12.1 · Consulta del registro común

### API-277 · Consulta del historial

`GET /api/v1/admin/operation-records` está reservado al administrador general. Devuelve `200 OK` con `items` de tipo `OperationRecordSummary` y `pagination`, conforme a API-41/API-42. `page` y `pageSize` son enteros positivos, por defecto 1 y 20, con máximo 100 para `pageSize`. Una página válida vacía devuelve `items: []`. El orden fijo es `orc_occurred_at DESC, orc_id DESC`. La operación es exclusivamente de lectura y no genera registros de auditoría. La consulta no incluye exportación ni orden configurable.

| Filtro opcional | Valor admitido |
| --- | --- |
| `responsible` | Subcadena literal del nombre, los apellidos o el nombre completo actual del usuario responsable. Se ignoran las mayúsculas y minúsculas y se recortan los espacios exteriores. El valor debe contener texto y no admite NUL. Este filtro excluye los registros de origen automático. |
| `operationType` | Uno de los 15 códigos del dominio citado en [API-279](#api-279--representación-mínima). |
| `resourceType` | Uno de los diez tipos de recurso de [API-279](#api-279--representación-mínima). |
| `period` | `today`, `last7` o `last30`. Abarca el día actual o los últimos 7 o 30 días de calendario, incluido el día actual. Se calcula en el servidor al consultar. |
| `from`, `to` | Fechas de calendario en formato `YYYY-MM-DD` con año de 0001 a 9999. Se admite cualquiera de los dos límites por separado. Cuando se informan ambos, `from` debe ser anterior o igual a `to`. |

`period` y las fechas explícitas son alternativas. Todos los límites se calculan en Europe/Madrid y se convierten en instantes UTC. El inicio incluye la medianoche del primer día y el fin excluye la medianoche posterior al último día. El intervalo abarca jornadas completas de 23 o 25 horas al cambiar el horario. Los filtros se combinan mediante AND y se aplican antes de paginar. Al omitirlos se obtiene la consulta habitual. `pagination` conserva únicamente `page`, `pageSize` y `hasNextPage`.

### API-278 · Consulta individual

`GET /api/v1/admin/operation-records/{recordId}` exige el mismo permiso y devuelve `200 OK` con `OperationRecordDetail`, o `404` si no existe. No permite editar ni eliminar y no reconstruye información histórica no conservada. Los valores anteriores y nuevos solo se incluyen en el detalle.

## API-B12.2 · Representación y privacidad

### API-279 · Representación mínima

Cada registro identifica instante, operación, origen, responsable y recurso principal. El dominio cerrado de 15 códigos y su correspondencia con el recurso son los de [5.3.16](../05_modelo_de_datos.md#5316-registro-común-origen-recurso-y-cambios-mínimos); no se introduce otro catálogo. `resource.type` se deriva de la única FK principal informada, distinta de la FK del responsable:

| FK principal | `resource.type` |
| --- | --- |
| `orc_usr_id` | `user` |
| `orc_mbr_id` | `membership` |
| `orc_est_id` | `establishment` |
| `orc_rte_id` | `route` |
| `orc_evt_id` | `event` |
| `orc_ord_id` | `ride` |
| `orc_pbl_id` | `parking` |
| `orc_mpr_id` | `merchandise` |
| `orc_rsv_id` | `reservation` |
| `orc_cmv_id` | `creditMovement` |

### API-280 · OperationRecordSummary

Objeto con exactamente estas propiedades obligatorias:

| Propiedad | Contenido |
| --- | --- |
| `id` | Identificador decimal BIGINT como string |
| `occurredAt` | Instante UTC de la operación |
| `operationType` | Código existente compatible con el recurso principal |
| `origin` | `human` o `system` |
| `responsibleUser` | `{id, name, lastName}` para origen humano; `null` para sistema |
| `systemOrigin` | Identificador interno no blanco del proceso para sistema; `null` para origen humano |
| `resource` | `{type, id}` derivado de la FK principal; `id` es string decimal BIGINT |

El responsable procede del usuario relacionado: `name` y `lastName` son valores actuales, no una instantánea histórica. El identificador conserva la atribución aunque el rol actual haya cambiado. No se recuperan todas las columnas del recurso ni se presentan datos actuales como hechos históricos.

### API-281 · OperationRecordDetail

Contiene exactamente las siete propiedades de `OperationRecordSummary` y añade `changeSummary` (string o `null`), `previousValues` y `newValues` (objeto JSON o `null`). Los objetos reflejan exclusivamente lo conservado en las columnas correspondientes; la ausencia SQL se representa como `null`. Un `null` dentro de un objeto puede representar un campo modificado. No se exige que ambos objetos existan ni se reconstruyen estados completos.

### API-282 · Minimización y protección

El backend determina actor, origen y datos auditables desde el contexto autorizado y la operación, aplicando la política común de campos permitidos. No acepta contenido arbitrario de auditoría del frontend. Se excluyen contraseñas, hashes, tokens, cookies, credenciales, localizadores privados y copias innecesarias de datos personales, también de los resúmenes y objetos JSON. La consulta sigue reservada al administrador y no se crean mecanismos persistentes adicionales.

## API-B12.3 · Consultas de resumen

### API-283 · Dashboard del establecimiento

`GET /api/v1/establishments/{establishmentId}/dashboard` devuelve `200 OK` con un objeto directo. Puede acceder el gestor con asignación vigente a ese establecimiento o un administrador general; el backend comprueba el ámbito y rechaza el acceso ajeno. Es de solo lectura.

### API-284 · Contenido de IF-33

El objeto contiene exactamente `establishmentId`, `indicators`, `upcomingActivities` y `upcomingParkingBlocks`. `indicators` contiene recuentos enteros JSON no negativos `upcomingEvents`, `upcomingRides`, `futureConfirmedReservations` y `upcomingParkingBlocks`, y `promotionalBalance`, entero de créditos conforme a [API-123](b04_sistema_de_creditos.md#api-123--representación-del-saldo). Los recuentos representan todos los resultados que cumplen la condición, sin limitarse a los elementos mostrados; deben conservar su precisión. El saldo es actual y no se convierte a euros.

Eventos, salidas y bloques cuentan cuando no están cancelados y su inicio es posterior al instante de referencia único de la respuesta, sin horizonte arbitrario. Las reservas cuentan cuando están confirmadas y la actividad o bloque correspondiente todavía no ha comenzado, en el ámbito del establecimiento responsable actual del recurso según API-234. No se excluyen actividades por no estar publicadas: es una vista de gestión.

`upcomingActivities` contiene hasta cinco eventos y salidas futuros no cancelados, ordenados por `startsAt` ascendente, `type` ascendente y `id` numérico ascendente. Cada objeto tiene exactamente `type` (`event` o `ride`), `id`, `title`, `startsAt`, `publicationStatus` y `cancelled`. Se conservan los estados de publicación de API-B07 y `cancelled` es `false` para los elementos incluidos. `upcomingParkingBlocks` contiene hasta cinco bloques futuros no cancelados, ordenados por `startsAt` e `id` numérico ascendentes; cada objeto tiene exactamente `id`, `startsAt`, `endsAt`, `cancelled` (`false`), `capacity`, `availablePlaces` y `creditCost`. La capacidad es un entero positivo, el coste un entero no negativo y las plazas disponibles se obtienen restando de la capacidad las reservas confirmadas del bloque, con el mismo criterio que Aparcamiento; están comprendidas entre cero y la capacidad. La disponibilidad se refiere al instante de la consulta y no garantiza una reserva posterior.

### API-285 · Dashboard de administración general

`GET /api/v1/admin/dashboard` está reservado al administrador general y devuelve `200 OK` con un objeto directo. No admite filtros, fechas ni ordenación configurable; la consulta no produce efectos funcionales.

### API-286 · Contenido de IF-34

El objeto contiene exactamente `indicators`, `pendingMembershipRequests` y `recentOperations`. `indicators` contiene enteros JSON no negativos `activeEstablishments`, `activeUsers`, `pendingMembershipRequests` y `publishedRoutes`: cuentan respectivamente establecimientos activos, cuentas de usuario activas con independencia de la membresía, solicitudes `pending` y rutas publicadas. Son datos actuales, no tendencias ni estadísticas históricas; los recuentos preservan su precisión.

`pendingMembershipRequests` contiene hasta cinco solicitudes, ordenadas por `requestedAt ASC, id ASC` numérico, como en [API-101](b03_membresias.md#api-101--listado-administrativo-de-solicitudes). Cada objeto es una proyección mínima con `id`, `plan`, `status`, `requestedAt`, `applicantId`, `applicantName` y `applicantLastName`, para identificar y revisar la solicitud en su gestión existente. `applicantId` es el identificador decimal BIGINT del solicitante; nombre y apellidos son strings. Se reserva el objeto `applicant` completo a la consulta de API-102. `recentOperations` contiene hasta cinco objetos `OperationRecordSummary`, ordenados por `occurredAt DESC, id DESC` numérico, sin repetir el detalle.

En ambos dashboards un conjunto sin resultados produce arrays vacíos y recuentos cero cuando correspondan. La interfaz distingue estos resultados de la carga pendiente y de los fallos de consulta; un error o dato obligatorio ausente no se presenta como cero. No se añaden gráficos ni notificaciones.

## API-B12.4 · Integridad y revisión transversal

### API-287 · Cobertura de auditoría

Se reutilizan [5.3.16](../05_modelo_de_datos.md#5316-registro-común-origen-recurso-y-cambios-mínimos) y [5.4.13](../05_modelo_de_datos.md#5413-auditoría-única-permisos-e-inmutabilidad): una operación administrativa completa que lo requiera genera exactamente un registro común con una sola FK principal, origen y actor determinados por backend, aunque cambie varias entidades. Se conservan los historiales funcionales de créditos, membresías y reservas. Una operación rechazada o revertida no genera registro de éxito; navegación y consultas ordinarias no generan auditoría funcional. La integración afecta a las operaciones pertinentes de B02–B11 sin añadir códigos ni endpoints.

### API-288 · Protección e inmutabilidad

No se definen operaciones de escritura sobre el registro común. La aplicación no permite modificaciones o eliminaciones ordinarias; se conservan las garantías de backend y privilegios PostgreSQL de 5.4.13, distinguiendo administración técnica. Cuando sea obligatoria, auditoría y operación funcional comparten transacción: un fallo del registro impide confirmar la modificación. Pino y AT-20 corresponden al logging técnico, separado del historial funcional.

### API-289 · Consistencia de dashboards

Indicadores y listados de cada respuesta se obtendrán de un mismo snapshot de lectura y una sola referencia temporal. Con PostgreSQL `READ COMMITTED`, sentencias sucesivas pueden observar estados distintos: se prioriza una única sentencia SQL con las subconsultas necesarias. Si la implementación requiere varias, deberá justificar y verificar un mecanismo alternativo coherente. No se añaden precálculos, cachés persistentes, procesos periódicos ni un aislamiento global distinto del confirmado.

### API-290 · Verificación prevista y cierre

La siguiente matriz relaciona cobertura prevista, sin afirmar ejecución ni pruebas superadas:

| Alcance | Requisitos y tareas existentes | Caso de uso e interfaz | Verificación prevista |
| --- | --- | --- | --- |
| Listado y detalle del registro | R12F03T01 y R12F03T02, R12F03T01P01–P07 y R12F03T02P01–P06 | CU-29, IF-32 | Permisos, filtros previos a paginar, límites temporales, orden y desempate, detalle y ausencia de históricos no conservados |
| Origen, privacidad e historiales | R12F01; R12F02T02 y R12F02T03 | CU-29; IF-32 | Responsable humano o sistema, nombres actuales, minimización y coherencia con históricos funcionales |
| Atomicidad e inmutabilidad | R12F04T01P01–P07 y R12F04T02P01–P06 | CU-29; IF-32 | Un registro por operación requerida, rollback, reintentos y protección frente a modificación y eliminación |
| Resumen local | R07/R08/R09/R10 y R04; funciones de IF-33 | IF-33 | Ámbito del gestor, futuros y cancelados, publicaciones, reservas confirmadas y saldo actual |
| Resumen general | R02/R03/R05/R06 y R12; funciones de IF-34 | IF-34; CU-29 | Cuentas activas sin exigir membresía, solicitudes, rutas publicadas y operaciones recientes |

Además se prevé comprobar acceso directo sin sesión o con rol insuficiente, página vacía, errores y carga; límites temporales y desempates; consistencia de indicadores y listas ante concurrencia; ausencia de secretos; y separación entre registros funcionales y errores técnicos. La validación de implementación, configuración, despliegue y ejecución de pruebas queda pendiente.

### Ejemplos HTTP ilustrativos

Los siguientes ejemplos usan datos ficticios y no acreditan ejecución. Las respuestas privadas incluyen `Cache-Control: no-store`. En el ejemplo local el instante de referencia es `2026-11-03T10:30:00Z`; los eventos no publicados siguen siendo visibles en gestión.

**Listado del registro:**

```http
GET /api/v1/admin/operation-records?page=1&pageSize=20 HTTP/1.1
```

```json
{
  "items": [
    {
      "id": "910",
      "occurredAt": "2026-11-03T10:15:00Z",
      "operationType": "publish",
      "origin": "human",
      "responsibleUser": {"id": "2", "name": "Lucía", "lastName": "Vega"},
      "systemOrigin": null,
      "resource": {"type": "event", "id": "45"}
    }
  ],
  "pagination": {"page": 1, "pageSize": 20, "hasNextPage": false}
}
```

**Detalle del registro:**

```http
GET /api/v1/admin/operation-records/910 HTTP/1.1
```

```json
{
  "id": "910",
  "occurredAt": "2026-11-03T10:15:00Z",
  "operationType": "publish",
  "origin": "human",
  "responsibleUser": {"id": "2", "name": "Lucía", "lastName": "Vega"},
  "systemOrigin": null,
  "resource": {"type": "event", "id": "45"},
  "changeSummary": "Publicación del evento",
  "previousValues": {"publicationStatus": "unpublished"},
  "newValues": {"publicationStatus": "published"}
}
```

**Resumen local:**

```http
GET /api/v1/establishments/1/dashboard HTTP/1.1
```

```json
{
  "establishmentId": "1",
  "indicators": {
    "upcomingEvents": 2,
    "upcomingRides": 1,
    "futureConfirmedReservations": 3,
    "upcomingParkingBlocks": 2,
    "promotionalBalance": 1250
  },
  "upcomingActivities": [
    {"type": "event", "id": "46", "title": "Taller", "startsAt": "2026-11-04T09:00:00Z", "publicationStatus": "unpublished", "cancelled": false},
    {"type": "event", "id": "45", "title": "Encuentro", "startsAt": "2026-11-05T10:00:00Z", "publicationStatus": "published", "cancelled": false},
    {"type": "ride", "id": "14", "title": "Salida", "startsAt": "2026-11-06T09:00:00Z", "publicationStatus": "withdrawn", "cancelled": false}
  ],
  "upcomingParkingBlocks": [
    {"id": "20", "startsAt": "2026-11-04T12:00:00Z", "endsAt": "2026-11-04T14:00:00Z", "cancelled": false, "capacity": 10, "availablePlaces": 3, "creditCost": 0},
    {"id": "21", "startsAt": "2026-11-06T10:00:00Z", "endsAt": "2026-11-06T12:00:00Z", "cancelled": false, "capacity": 8, "availablePlaces": 8, "creditCost": 2}
  ]
}
```

**Resumen general:**

```http
GET /api/v1/admin/dashboard HTTP/1.1
```

```json
{
  "indicators": {
    "activeEstablishments": 2,
    "activeUsers": 12,
    "pendingMembershipRequests": 1,
    "publishedRoutes": 5
  },
  "pendingMembershipRequests": [
    {"id": "40", "plan": "semiannual", "status": "pending", "requestedAt": "2026-11-02T08:00:00Z", "applicantId": "25", "applicantName": "Alex", "applicantLastName": "Ríos"}
  ],
  "recentOperations": [
    {
      "id": "910",
      "occurredAt": "2026-11-03T10:15:00Z",
      "operationType": "publish",
      "origin": "human",
      "responsibleUser": {"id": "2", "name": "Lucía", "lastName": "Vega"},
      "systemOrigin": null,
      "resource": {"type": "event", "id": "45"}
    }
  ]
}
```

### Resultado de la revisión integral de API-B12

API-B12 y sus cuatro apartados quedan **DEFINIDOS DOCUMENTALMENTE**, con API-277–API-290 confirmadas. Se conservan las decisiones y contratos anteriores; API-B13 permanece pendiente. La revisión y los ejemplos no acreditan implementación, despliegue ni pruebas ejecutadas.

## Estado de implementación al cierre local de I06.2

El [cierre local de I06.2](../10_bitacora_de_desarrollo.md#i062--cierre-local-del-mecanismo-común-de-auditoría) consolida la escritura común de operaciones, la política central de datos auditables y las comprobaciones de atomicidad e inmutabilidad de API-282/API-287/API-288 en el alcance implementado. Conserva las definiciones anteriores y distingue pruebas ejecutadas de evidencias reutilizadas. R12F03, las consultas GET de API-277/API-278, las representaciones de consulta de API-279–API-281, IF-32 y los dashboards de API-283–API-286/IF-33/IF-34 siguen pendientes de I06.3. No acredita API-B12 íntegramente verificada, Production ni validación global de AT-21.

## Estado de implementación al cierre local de I06.3

El [cierre local de I06.3](../10_bitacora_de_desarrollo.md#i063--cierre-local-de-consultas-y-dashboards) incorpora los cuatro GET privados de API-277/API-278/API-283/API-285 y las interfaces IF-32/IF-33/IF-34, sin alterar API-277–API-290 ni la escritura de I06.2. Se implementan paginación y detalle, representaciones mínimas, autorización vigente, `no-store`, consultas sin auditoría adicional y resúmenes coherentes de API-289. La [trazabilidad](../03_requisitos_rftp.md#5-seguimiento-de-implementación) enlaza tareas, pruebas y los cinco commits de implementación.

La bitácora identifica 14 pruebas HTTP/PostgreSQL y 41 React ejecutadas en este cierre, lint satisfactorio y evidencias anteriores reutilizadas sin sumar resultados solapados. Se separan de ellas las comprobaciones manuales comunicadas de Development y Production. Los accesos rápidos de creación remiten a las secciones existentes cuando no hay apertura contextual confirmada; el [cierre de entrega](../10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) registra la aprobación visual de IF-32–IF-34. Quedan fuera la evaluación completa de accesibilidad, la validación global de AT-21 y la verificación íntegra de API-B12 en Production. El cierre local no completa I06 ni I06.5.
