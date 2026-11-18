# API-B04 · Sistema de créditos

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

## Índice del bloque

- [API-B04.1 · Cuentas, saldos e historial](#api-b041--cuentas-saldos-e-historial)
- [API-B04.2 · Ajustes administrativos](#api-b042--ajustes-administrativos)
- [API-B04.3 · Transferencias promocionales](#api-b043--transferencias-promocionales)
- [API-B04.4 · Asignación por membresía](#api-b044--asignación-por-membresía)
- [API-B04.5 · Consumos y devoluciones](#api-b045--consumos-y-devoluciones)
- [API-B04.6 · Integridad, trazabilidad y cierre](#api-b046--integridad-trazabilidad-y-cierre)

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este bloque desarrolla R04F01–R04F08 y sus relaciones con R02 y R12, [CU-10](../04_casos_de_uso.md#cu-10--consultar-saldo-e-historial-de-créditos), [CU-22](../04_casos_de_uso.md#cu-22--gestionar-créditos-promocionales-del-establecimiento) y [CU-26](../04_casos_de_uso.md#cu-26--realizar-ajustes-administrativos-de-créditos). Mantiene las cuentas y movimientos de [4.1.8/4.1.9 del modelo](../05_modelo_de_datos.md#418-credit_accounts), las convenciones de API-B01, las sesiones y CSRF de API-B02 y la coordinación con membresías de API-B03. IF-16, IF-25 e IF-29 y los resúmenes IF-13/IF-33 reutilizan estas operaciones.

API-122–API-144 están confirmadas y API-B04.1–API-B04.6 quedan definidos documentalmente. Las seis consultas de API-B04.1 están implementadas y verificadas localmente en I04.1, según el [estado de implementación](#estado-de-implementación-al-cierre-de-i041). Las asignaciones de I04.3/I04.4 y los ajustes y transferencias de [I04.5](#estado-de-implementación-al-cierre-de-i045) también están implementados y verificados localmente; los servicios internos de consumo/devolución están verificados localmente en [I04.6](#estado-de-implementación-al-cierre-de-i046), con integración funcional y verificación conjunta local posteriores en I05. En Production se comprobó la [primera invocación automática del cron](../10_bitacora_de_desarrollo.md#primera-ejecución-automática-del-cron--anotación-final) con HTTP 200, sin evidencia de abonos efectivos. La verificación conjunta cierra el [alcance local de I04.1–I04.7](#estado-de-implementación-al-cierre-de-i047), sin completar esas dependencias.

## API-B04.1 · Cuentas, saldos e historial

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-122 · Operaciones de consulta

Se separan saldo e historial para permitir consultas ligeras desde los resúmenes. Las seis operaciones correctas devolverán `200 OK`:

| Operación | Cuenta y ámbito autorizado |
| --- | --- |
| `GET /api/v1/credits/me` | Saldo personal de la identidad autenticada |
| `GET /api/v1/credits/me/movements` | Historial de esa cuenta personal |
| `GET /api/v1/establishments/{id}/credits` | Saldo promocional del establecimiento autorizado |
| `GET /api/v1/establishments/{id}/credits/movements` | Historial de esa cuenta promocional |
| `GET /api/v1/admin/users/{id}/credits` | Saldo personal del usuario identificado, para administración general |
| `GET /api/v1/admin/users/{id}/credits/movements` | Historial de ese usuario, para administración general |

Las rutas de establecimiento se reutilizan para gestor y administrador general conforme a sus permisos; no se duplican por rol. El backend resuelve la cuenta desde el titular de la ruta o la sesión, sin aceptar otra cuenta impuesta por el cliente. Las consultas de saldo no añaden parámetros; las de movimientos se limitan a API-125.

### API-123 · Representación del saldo

La respuesta contendrá únicamente `balance`, entero JSON no negativo según API-27:

```json
{
  "balance": 1250
}
```

El ejemplo es ilustrativo, no una respuesta ejecutada. Una cuenta recién creada tiene saldo cero y se crea junto con su titular según [5.4.2 del modelo](../05_modelo_de_datos.md#542-creación-de-titulares-establecimientos-y-servicios). La consulta no crea cuentas ni movimientos ficticios. No se incorporan equivalencias monetarias, caducidad ni valoraciones.

### API-124 · Representación de movimientos

`CreditMovement` será la representación común de un movimiento confirmado. Todas sus propiedades estarán presentes; los datos opcionales ausentes se representarán con `null` según API-11:

| Propiedad | Tipo y origen o significado |
| --- | --- |
| `id` | string decimal BIGINT de `cmv_id`, según API-05 |
| `occurredAt` | Instante de `cmv_occurred_at`, RFC 3339 normalizado a UTC según API-25 |
| `operationType` | Código de `cmv_operation_type` confirmado en el modelo |
| `direction` | `credit` o `debit`, de `cmv_direction` |
| `amount` | Entero JSON estrictamente positivo de `cmv_amount` |
| `balanceAfter` | Entero JSON no negativo de `cmv_balance_after`; saldo de la cuenta consultada tras ese movimiento |
| `concept` | Texto obligatorio no blanco de `cmv_concept` |
| `origin` | `human` o `system`, de `cmv_origin` |
| `reasonType` | `correction`, `promotion` u `other` de `cmv_reason_type`, o `null` cuando no esté informado |
| `comment` | Texto de `cmv_comment`, o `null` cuando no esté informado |
| `details` | Objeto común de referencias pertinentes que se concreta a continuación, o `null` si no corresponde ninguna |

Se conservan los códigos y sentidos de [5.3.7 del modelo](../05_modelo_de_datos.md#537-operaciones-origen-y-referencias-de-movimientos):

| `operationType` | `direction` |
| --- | --- |
| `membership_allocation` | `credit` |
| `admin_increase` | `credit` |
| `admin_decrease` | `debit` |
| `promotional_transfer` | `debit` o `credit`, uno en cada cuenta |
| `reservation_consumption` | `debit` |
| `reservation_refund` | `credit` |

`reasonType` y `comment` serán obligatorios y no blancos en los ajustes administrativos; en los demás tipos conservarán la nulabilidad y los valores existentes del modelo. Los ajustes y transferencias tendrán origen `human`; las demás operaciones conservarán el origen efectivo, sin convertir toda devolución en humana.

Cuando `details` no sea `null`, contendrá las siguientes propiedades, usando `null` en las no aplicables. Esta concreción de nombres representa referencias existentes, sin añadir datos persistentes ni modelos independientes por clase de movimiento:

| Propiedad de `details` | Fuente y aplicación |
| --- | --- |
| `membershipPeriodId` | string decimal de `cmv_mpe_id`, obligatorio en asignaciones por membresía |
| `allocationMonth` | Fecha `YYYY-MM-DD` del primer día del mes de `cmv_allocation_month`, obligatoria en asignaciones; no se deduce del instante del movimiento |
| `reservationId` | string decimal de `cmv_rsv_id`, obligatorio en consumos y devoluciones de reserva |
| `originalConsumptionId` | string decimal de `cmv_cmv_original_consumption_id`, obligatorio en devoluciones |
| `transferOperationId` | string UUID v4 de `cmv_transfer_operation_id`, obligatorio en transferencias |
| `establishmentId` | string decimal del establecimiento de origen de una transferencia, derivado de la titularidad de su cuenta promocional |
| `recipientId` | string decimal del beneficiario de una transferencia, derivado de la titularidad de su cuenta personal |

En ajustes administrativos `details` será `null`; en los otros tipos se informarán solo sus referencias aplicables, dejando las restantes propiedades a `null`. Las referencias de una transferencia se obtienen de sus dos movimientos y cuentas coordinados. No se expondrán indiscriminadamente columnas internas, responsables, correos ni datos personales adicionales. Consultar el historial promocional no permite obtener el saldo personal del beneficiario: `balanceAfter` siempre corresponde al movimiento de la cuenta cuyo historial se está consultando, nunca al movimiento contrapuesto ajeno.

Esta representación permite consultar movimientos ya existentes; no define aquí contratos de asignación periódica, consumos ni devoluciones.

### API-125 · Historial paginado

Las tres consultas de movimientos admitirán únicamente `page` y `pageSize`, con `page=1` y `pageSize=20` por defecto, máximo `100`, y validación de enteros positivos de API-41. El orden será `occurredAt` descendente, con `id` descendente como desempate, coherente con el índice de historial del modelo.

La respuesta utilizará `items` con `CreditMovement` y `pagination` con `page`, `pageSize` y `hasNextPage`, según API-42. Una página válida sin movimientos devolverá `200 OK` y `items: []`. No habrá filtros, búsqueda, exportaciones ni ordenación configurable.

### API-126 · Autorización y errores

Todas estas consultas requieren autenticación y cuenta activa del actor, sin exigir membresía activa:

| Actor | Consultas permitidas |
| --- | --- |
| Usuario registrado | Exclusivamente su cuenta personal mediante `me` |
| Gestor | Su cuenta personal y la cuenta promocional del establecimiento realmente asignado |
| Administrador general | Su cuenta personal, las cuentas promocionales de cualquier establecimiento y las cuentas personales por las rutas administrativas autorizadas |

Se aplican `401 Unauthorized` sin autenticación válida, `403 Forbidden` por autorización insuficiente, `404 Not Found` por recurso inexistente y `400 Bad Request` por identificadores o parámetros incorrectos, mediante RFC 9457. Los identificadores siguen API-19 y se rechazan parámetros desconocidos o repetidos indebidamente según API-38. Las respuestas privadas utilizarán `Cache-Control: no-store`. Las consultas son de solo lectura y no conceden facultades de ajuste o transferencia.

### Estado de implementación al cierre de I04.1

Las seis consultas de API-122–API-126 están implementadas hasta `00a9cc4` mediante el [módulo de créditos](../../backend/src/modules/credits/credits.routes.js), la autorización administrativa existente y la protección de sesiones. Se verifican con [HTTP y PostgreSQL aislado](../../backend/tests/credits-postgres.test.js): saldo real, movimientos por cuenta, representación, paginación, errores, permisos efectivos y ausencia de escrituras o cambios en sesiones. Las fixtures suministran movimientos existentes; no acreditan servicios de ajuste, transferencia, asignación, consumo o devolución.

IF-16 y el saldo de IF-13 reutilizan las consultas personales y están probados en React con HTTP simulado, incluida privacidad de caché y retorno interno. IF-25 e IF-29 no quedaron completadas por aquel backend de consulta; su implementación posterior se delimita en [I04.5](#estado-de-implementación-al-cierre-de-i045). Los [resultados y límites del cierre](../10_bitacora_de_desarrollo.md#i041--cierre-local-de-consultas-de-créditos) no acreditan integración React/PostgreSQL de créditos, aprobación visual definitiva, despliegue ni operaciones de escritura.

## API-B04.2 · Ajustes administrativos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-127 · Operaciones de ajuste administrativo

Las cuatro operaciones serán exclusivas del administrador general autenticado y activo:

- `POST /api/v1/admin/users/{id}/credits/increases`
- `POST /api/v1/admin/users/{id}/credits/decreases`
- `POST /api/v1/admin/establishments/{id}/credits/increases`
- `POST /api/v1/admin/establishments/{id}/credits/decreases`

Incremento y reducción son operaciones diferenciadas. El backend resuelve la cuenta desde el usuario o establecimiento identificado en la ruta; el cliente no escoge directamente una cuenta interna.

### API-128 · Datos de entrada de ajustes

El cuerpo JSON común será estricto, con exactamente `amount`, `reasonType` y `comment`:

```json
{
  "amount": 250,
  "reasonType": "correction",
  "comment": "Rectificación de una asignación incorrecta."
}
```

El ejemplo es ilustrativo. `amount` será entero JSON estrictamente positivo; `reasonType` admitirá únicamente `correction`, `promotion` u `other`; y `comment` será texto obligatorio no blanco. No se aceptarán campos para imponer saldo, responsable, sentido ni edición de un movimiento histórico. El backend determina el responsable desde la sesión, el sentido según la operación y el saldo resultante, conservando el concepto obligatorio del modelo.

### API-129 · Confirmación y respuesta de ajustes

IF-29 pedirá confirmación explícita antes del POST definitivo, mostrando destinatario, operación, cantidad, motivo y comentario. Cancelarla no enviará ninguna petición de ajuste. Un ajuste completado devolverá `201 Created` con `CreditMovement`, incluido `balanceAfter`, y tipo `admin_increase`/`credit` o `admin_decrease`/`debit` según corresponda.

El POST definitivo, recibido y validado por el backend después de la revisión y confirmación expresa del administrador en la interfaz, constituye la confirmación necesaria para ejecutar el ajuste. Así se concreta la exigencia funcional de CU-26 y [5.3.7 del modelo](../05_modelo_de_datos.md#537-operaciones-origen-y-referencias-de-movimientos), sin otro endpoint, propiedad adicional ni protocolo de confirmación independiente. Se conserva el cuerpo estricto de API-128 y la autorización, CSRF y coordinación transaccional de API-130.

### API-130 · Validación, permisos e integridad de ajustes

Se requieren sesión válida, cuenta activa del administrador, rol general y CSRF según API-55. **El administrador general puede ajustar cuentas de titulares desactivados**: la desactivación del titular no impide la intervención administrativa ni elimina sus datos o movimientos. Esta facultad no permite al titular desactivado utilizar funcionalidades privadas.

| Situación | Respuesta |
| --- | --- |
| Sin sesión válida | `401 Unauthorized` |
| Sin rol general autorizado o rechazo CSRF | `403 Forbidden` |
| Identificador inválido | `400 Bad Request` |
| Titular inexistente | `404 Not Found` |
| Cuerpo JSON interpretable que incumple el esquema | `422 Unprocessable Content` |
| Saldo insuficiente en una reducción | `409 Conflict` |

Se conserva el `400` de API-22 para JSON malformado y el formato RFC 9457. La operación autoriza, bloquea la cuenta, relee el saldo vigente, revalida, actualiza saldo y registra movimiento y auditoría obligatoria atómicamente según [5.4.3 del modelo](../05_modelo_de_datos.md#543-saldo-movimiento-y-concurrencia-en-una-cuenta). Un fallo revierte todo y ninguna reducción genera saldo negativo. Los movimientos confirmados son inmutables; una corrección requiere otro movimiento compensatorio autorizado.

Las respuestas privadas utilizarán `Cache-Control: no-store`. No se reintentarán automáticamente ajustes de resultado incierto. AT-21 mantiene la conexión `pg` compartida, el aislamiento inicial `READ COMMITTED`, revalidación bajo bloqueo y reintentos técnicos controlados; las garantías de ajustes ya implementadas y probadas se delimitan en el [estado de I04.5](#estado-de-implementación-al-cierre-de-i045), sin acreditar el protocolo global de módulos futuros.

## API-B04.3 · Transferencias promocionales

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-131 · Identificación del beneficiario

`GET /api/v1/establishments/{id}/credits/recipients?email=...` identificará por correo electrónico exacto a un usuario registrado. El correo sigue las convenciones de identidad de API-B02; no se ofrece coincidencia parcial, búsqueda general, listado ni paginación de usuarios. La respuesta correcta contendrá únicamente `id` como string decimal BIGINT, `name` y `lastName` como textos.

La consulta solo corresponde al gestor autenticado y activo autorizado sobre ese establecimiento. Se aplicarán minimización de datos y medidas de limitación contra enumeración y uso abusivo; sus umbrales y configuración deben concretarse y verificarse, sin incorporar infraestructura adicional ni acceso a las consultas administrativas de usuarios. Es una consulta privada sin efectos y con `Cache-Control: no-store`.

### API-132 · Creación de transferencias

`POST /api/v1/establishments/{id}/credits/transfers` recibirá un cuerpo JSON estricto con exactamente estas cuatro propiedades:

```json
{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "concept": "Recompensa por participación en una actividad"
}
```

El ejemplo es ilustrativo, no una petición ejecutada. `transferOperationId` será una cadena obligatoria con formato UUID v4 válido, reutilizada al recuperar o reintentar la misma intención según API-135. `recipientId` seguirá el formato decimal de API-19, `amount` será entero JSON positivo y no superior al saldo promocional disponible para una transferencia nueva y `concept` será texto obligatorio no blanco. Se rechazarán propiedades desconocidas, tipos incorrectos y UUID ausentes o inválidos conforme a API-134.

El establecimiento de la ruta determina el origen sujeto a autorización; el gestor solo puede usar el asignado y el beneficiario debe ser un usuario registrado válido, sin exigir membresía activa. No se permiten transferencias entre usuarios o entre establecimientos, ni crear créditos mediante esta operación. El backend determina cuentas, permisos, saldos y movimientos.

### API-133 · Resultado y privacidad de transferencias

Una transferencia nueva confirmada devolverá `201 Created`. Una petición repetida con el mismo UUID y los mismos datos, cuya transferencia ya esté confirmada, devolverá `200 OK` sin nuevos movimientos, cambios de saldo ni auditoría adicional. Reutilizar el UUID con datos diferentes devolverá `409 Conflict`, conforme a API-135.

Las respuestas correctas `201` y `200` contendrán el mismo objeto JSON de resultado, con exactamente estas propiedades:

| Propiedad | Tipo y significado |
| --- | --- |
| `transferOperationId` | string UUID v4 que identifica la transferencia confirmada |
| `recipientId` | Identificador BIGINT del beneficiario como string decimal, según API-05 |
| `amount` | Cantidad transferida, entero JSON positivo según API-27 |
| `occurredAt` | Instante histórico de la transferencia, obtenido del cargo promocional y normalizado a UTC según API-25 |
| `balanceAfter` | Saldo promocional histórico tras ese cargo, entero JSON no negativo de su `cmv_balance_after` |

En una repetición se recupera el resultado persistido de la transferencia identificada; `balanceAfter` no es el saldo actual del establecimiento ni se recalcula desde él. `occurredAt` conserva el instante original. Se mantienen la autorización actual y la privacidad del beneficiario: no se expone su saldo personal.

La transferencia genera dos movimientos `promotional_transfer`: cargo promocional y abono personal, de igual cantidad y con el mismo UUID. Cada uno se consultará después solo mediante su historial autorizado; reconocer una repetición no genera otra pareja.

### API-134 · Permisos e integridad de transferencias

La operación corresponde al gestor autorizado sobre el establecimiento asignado, con sesión válida, cuenta activa y CSRF. El administrador general conserva consultas globales y ajustes de API-B04.1/API-B04.2; su rol no concede una facultad adicional de transferencia.

La transacción comprobará autorización, bloqueará las dos cuentas por `cac_id` ascendente y revalidará permisos y saldo tras adquirir ambos bloqueos. Descontará del establecimiento y abonará al usuario exactamente la misma cantidad; registrará ambos movimientos con sus respectivos saldos, el UUID común y exactamente un registro obligatorio de auditoría, cuyo principal será el cargo promocional según [5.4.4 del modelo](../05_modelo_de_datos.md#544-transferencias-promocionales). Todo se confirma o revierte conjuntamente.

Se conservan XOR de titulares, FK, cantidades positivas, saldos no negativos y el índice identificador–sentido de [5.3.8](../05_modelo_de_datos.md#538-identificador-de-transferencia-e-índices-de-movimientos). El índice impide duplicar cada sentido, pero no sustituye la autorización, la igualdad de cantidades ni la existencia y confirmación de la pareja completa.

Los errores seguirán RFC 9457 y las convenciones existentes: `401` sin autenticación válida, `403` por autorización insuficiente o CSRF, `400` por identificadores o parámetros inválidos o JSON malformado, `404` por recurso o beneficiario inexistente, `422` por cuerpo interpretable inválido y `409` por saldo insuficiente o conflicto de operación. Las respuestas privadas utilizarán `Cache-Control: no-store`. Estas garantías se han implementado y verificado localmente conforme a AT-17/AT-21 en [I04.5](#estado-de-implementación-al-cierre-de-i045).

### API-135 · Idempotencia mediante UUID v4 reutilizable

Se confirma el UUID v4 generado por el cliente para cada intención nueva de transferencia, enviado con la solicitud y validado por el backend, que lo utilizará como `cmv_transfer_operation_id` de ambos movimientos. Esta decisión sustituye puntualmente la generación interna anterior mediante `gen_random_uuid()`; no cambia el tipo nativo UUID, la versión, índices, pareja de movimientos ni auditoría única del modelo.

Ante el mismo UUID, el backend contrastará establecimiento, beneficiario, cantidad y concepto, preservando los permisos actuales. Si todos coinciden con una transferencia confirmada, la reconocerá sin otro cargo, abono ni auditoría de una transferencia adicional. Si los datos difieren responderá `409 Conflict`; detectar la mera existencia del UUID no basta. Las peticiones concurrentes con igual UUID no podrán confirmar dos transferencias, utilizando restricciones y transacciones existentes y consultando el estado persistido cuando corresponda.

El frontend conserva el mismo UUID al recuperar o reintentar una intención de resultado incierto. Dos UUID distintos representan intenciones distintas; no hay garantía universal de ejecución exactamente una vez. El cliente solo propone la identidad: nunca fija permisos, saldos ni efectos confirmados. No se añaden tablas ni columnas de idempotencia.

`transferOperationId` se enviará como string UUID v4 obligatorio en la raíz del cuerpo JSON estricto de API-132. Una transferencia nueva confirmada devolverá `201 Created`; la repetición reconocida con datos iguales, `200 OK` con el resultado histórico de API-133, sin nuevos movimientos, modificaciones de saldo ni auditoría adicional. La reutilización con datos distintos devolverá `409 Conflict`. Se conservan las comprobaciones de equivalencia, autorización actual y concurrencia; su implementación y verificación local conforme a AT-21 se recogen en [I04.5](#estado-de-implementación-al-cierre-de-i045).

## API-B04.4 · Asignación por membresía

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-136 · Ejecución automática

Se confirma una tarea diaria mediante Vercel Cron Jobs con programación `0 1 * * *`, a las 01:00 UTC. Según los [límites de Hobby](https://vercel.com/docs/cron-jobs/usage-and-pricing), la invocación puede producirse dentro de la hora 01:00–01:59 UTC, sin precisión al segundo; corresponde a 02:00–02:59 en invierno y 03:00–03:59 en verano en `Europe/Madrid`, después del comienzo del día local.

La tarea procesará asignaciones mensuales, detectará pendientes y recuperará ejecuciones anteriores fallidas sin depender de que el usuario acceda a CafeRacer. Vercel no reintenta automáticamente una invocación fallida; la siguiente ejecución diaria será el mecanismo ordinario de recuperación. La [gestión de Cron Jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs) también exige contemplar invocaciones omitidas, repetidas o solapadas. No se incorporan colas, Redis, tablas de ejecuciones ni otros servicios de programación.

### API-137 · Asignación de créditos

El proceso diario y la confirmación administrativa reutilizarán la misma lógica de negocio y persistencia de API-118/API-119, [R04F02](../03_requisitos_rftp.md#r04f02--asignación-de-créditos-por-membresía) y [4.3.3 del modelo](../05_modelo_de_datos.md#433-asignaciones-por-membresía). Se conserva la base de 1.200 créditos por mes completo, la unión de días de cobertura confirmada en `Europe/Madrid` con inicio inclusivo y fin exclusivo, el redondeo único al entero más cercano con medios hacia arriba y el descuento de los abonos ya registrados para ese usuario y mes. Solo una diferencia positiva genera movimiento; nunca un movimiento de cero ni asignaciones anticipadas de meses futuros.

La asignación inmediata procedente de primera activación, renovación o reactivación seguirá dentro de la confirmación administrativa de API-B03, sin esperar al cron. Cada abono conserva `membership_allocation`, periodo asociado por el criterio determinista del modelo, mes natural cubierto, cantidad y saldo resultante. No se crea un segundo cálculo ni se confunde el mes de cobertura de `cmv_allocation_month` con el instante de registro de `cmv_occurred_at`.

### API-138 · Recuperación y concurrencia de asignaciones

Cada ejecución comprobará el mes local actual y los meses anteriores con cobertura confirmada y créditos pendientes. La cobertura del mes histórico determina lo que corresponde recuperar; una membresía hoy expirada no elimina una asignación legítima pendiente de aquel mes. No se fija un corte que haga perder definitivamente los créditos de una ejecución omitida o interrumpida, ni se anticipan meses futuros.

Conforme a AT-21 y [5.4.5 del modelo](../05_modelo_de_datos.md#545-asignaciones-mensuales-y-coordinación-con-reservas), cada abono adquiere el bloqueo de la cuenta personal antes de consultar cobertura y acumulados, relee y revalida tras adquirirlo, calcula la diferencia positiva y confirma conjuntamente movimiento y saldo, o revierte el abono completo. Se coordina con confirmaciones administrativas y otras operaciones sobre la cuenta. Se mantienen la conexión `pg` compartida y el aislamiento inicial `READ COMMITTED`; el protocolo global de bloqueos sigue propuesto y pendiente de validación.

Repetir una asignación completa no genera otro movimiento. Una interrupción conserva los abonos ya confirmados y la siguiente ejecución reconoce sus acumulados y recupera únicamente lo que reste; no se presenta el conjunto de usuarios como una sola transacción ya demostrada. Se permiten varios abonos legítimos por usuario y mes al ampliarse cobertura, sin unicidad usuario–mes, cuenta–mes o periodo–mes ni nuevas entidades de control. La ausencia de duplicados ante ejecuciones repetidas o solapadas deberá probarse con PostgreSQL real.

### API-139 · Acceso protegido del proceso

Se concreta la ruta técnica `GET /api/internal/cron/membership-credits`, separada de los recursos públicos `/api/v1`. Vercel invoca el cron mediante GET sobre producción según su [mecanismo de invocación](https://vercel.com/docs/cron-jobs#how-cron-jobs-work). Esta es una excepción expresa y limitada a la semántica ordinaria de consultas GET de API-B01: desencadena el proceso técnico, no una lectura funcional de usuario.

La [documentación de Express en Vercel](https://vercel.com/docs/frameworks/backend/express#run-scheduled-tasks) admite programar una ruta de Express. La ruta propuesta puede atenderse en el backend ya previsto por AT-03/AT-11, conservando AT-04 y AT-12 para persistencia y AT-13 para el mismo origen y la exclusión de `/api/*` del fallback de React. Esta compatibilidad documental no acredita el enrutamiento real; debe verificarse que la petición llega a Express sin redirección, caché ni sustitución por la SPA. No se requiere otro framework o servicio.

La autorización usará el secreto de entorno `CRON_SECRET` y `Authorization: Bearer ...`, conforme a la [protección de Cron Jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs). Se validará antes de cualquier efecto. Una cabecera ausente o incorrecta se rechazará; la ausencia de configuración del secreto también impedirá ejecutar. No bastan una sesión de usuario, un rol administrativo ni el User-Agent. No hay dependencia de sesiones ni token CSRF: esta excepción no se extiende a mutaciones de la API de usuarios.

| Resultado técnico | Respuesta |
| --- | --- |
| Revisión y procesamiento terminados sin fallo detectado, incluso sin abonos pendientes | `204 No Content`, sin cuerpo ni Content-Type |
| Autorización ausente o inválida | `401 Unauthorized` |
| Proceso no disponible, incluido secreto no configurado | `503 Service Unavailable`, sin revelar la causa interna |
| Fallo inesperado durante el procesamiento | `500 Internal Server Error` |

Los errores seguirán RFC 9457 y API-36, con mensajes genéricos; no se publican saldos, usuarios, secretos, trazas ni detalles de configuración. Las respuestas tendrán `Cache-Control: no-store`; el diagnóstico se registrará conforme a AT-20, separado de los movimientos y la auditoría funcional. No se responderá éxito ante un fallo conocido, aunque ya hubiera abonos confirmados que la siguiente ejecución deba reconocer.

Se compartirá la lógica transaccional de API-137/API-138. Configuración real, despliegue, `CRON_SECRET`, cuotas, duración máxima, capacidad de recuperar el trabajo pendiente y pruebas de seguridad y ejecución permanecen pendientes. No se crean `vercel.json`, variables ni archivos ejecutables en este cierre documental.

## API-B04.5 · Consumos y devoluciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-140 · Consumo de créditos

El consumo es un efecto interno de la confirmación válida de una reserva con coste positivo de evento, salida organizada o aparcamiento. El backend comprobará autorización, condiciones de acceso, disponibilidad, coste y saldo personal suficiente; disponer de créditos no sustituye las condiciones de membresía o acceso del recurso.

La reserva, su `reservation_consumption`, el descuento del saldo y la trazabilidad exigida formarán una operación atómica según [5.4.8 del modelo](../05_modelo_de_datos.md#548-confirmación-de-una-reserva-y-créditos). Una reserva gratuita no genera consumo. Los contratos HTTP de creación corresponden a API-B09; no se crea un endpoint independiente para consumir créditos.

### API-141 · Devolución de créditos

Una cancelación válida con derecho a reintegro generará `reservation_refund` por exactamente la cantidad del consumo original, en la misma cuenta que soportó el cargo y con referencias a la reserva y al movimiento original. Un consumo ya devuelto no podrá devolverse otra vez. La devolución y la cancelación correspondiente se confirmarán o revertirán en la misma transacción.

No se alteran consumos históricos ni se recalculan con precios actuales. Las gratuitas no generan devolución. Se conservan los permisos y plazos de R10 y [5.4.9/5.4.10 del modelo](../05_modelo_de_datos.md#549-cancelación-individual-y-plazos), sin añadir endpoints independientes de devolución ni anticipar contratos de cancelación de API-B09.

### API-142 · Integridad y coordinación con reservas

Se mantienen `cmv_rsv_id` para identificar la reserva y `cmv_cmv_original_consumption_id` para identificar el consumo original de una devolución. Los índices parciales de [5.3.8](../05_modelo_de_datos.md#538-identificador-de-transferencia-e-índices-de-movimientos) limitan a un consumo y una devolución ordinarios por reserva y como máximo una devolución por consumo original.

Las referencias, el precio histórico y la cuenta deben coincidir con la reserva y el cargo original; FK e índices no sustituyen las comprobaciones entre filas. Cambiar posteriormente un precio no altera movimientos anteriores. AT-21 exige bloqueos, lecturas actuales y revalidación para impedir efectos inconsistentes o duplicados. Las respuestas, errores y reglas HTTP específicos de reservas siguen en API-B09.

## API-B04.6 · Integridad, trazabilidad y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-143 · Integridad global de créditos

Se consolidan las invariantes de R04F08, `credit_accounts`, `credit_movements` y [5.4.3–5.4.5 del modelo](../05_modelo_de_datos.md#543-saldo-movimiento-y-concurrencia-en-una-cuenta): ningún saldo confirmado negativo; cada cambio de saldo con sus movimientos; históricos inmutables y correcciones mediante movimientos compensatorios; transferencias con dos movimientos contrapuestos de igual cantidad; asignaciones sin duplicados indebidos; y consumos y devoluciones coherentes con sus reservas originales.

La concurrencia no podrá vulnerarlas. Se reutilizan restricciones de PostgreSQL y coordinación de AT-21, sin un libro mayor paralelo, tablas, tipos de movimientos o mecanismos alternativos de saldo. Las garantías implementadas y verificadas localmente se delimitan en el [cierre de I04.7](#estado-de-implementación-al-cierre-de-i047); la integración de módulos futuros, el protocolo global de bloqueos y sus reintentos y las verificaciones remotas conservan sus pendientes.

### API-144 · Auditoría y trazabilidad de créditos

`credit_movements` es el historial funcional de cargos y abonos de cada cuenta, consultable según API-126. `operation_records` es la trazabilidad común exigida por R12 y solo el administrador general puede consultarla; sus endpoints pertenecen a API-B12. Ambos se distinguen del diagnóstico técnico de fallos de AT-20.

Una actuación administrativa compuesta generará un único registro común cuando R12 lo exija, conforme a [5.4.13 del modelo](../05_modelo_de_datos.md#5413-auditoría-única-permisos-e-inmutabilidad): una transferencia tiene dos movimientos y una auditoría; una confirmación de membresía con asignación coordina sus efectos y la auditoría de esa actuación, sin duplicarla por cada efecto interno; y una cancelación con devolución coordina la cancelación, los movimientos y la auditoría exigida.

Si falla el registro común obligatorio se revierte la operación, y una operación revertida no queda auditada como completada. Las asignaciones automáticas conservan su origen `system` y su historial sin crear copias innecesarias ni otra obligación de auditoría administrativa por cada efecto interno. No se añaden tipos de registro ni consultas de auditoría en API-B04.

### Ejemplos HTTP de API-B04

Todos los ejemplos B04-01–B04-27 son ilustrativos, con datos ficticios, sin API ejecutada ni persistencia real. Forman un contexto independiente de los ejemplos de B02/B03. Eva es el usuario 25, el gestor está autenticado y asignado al establecimiento 7 y el administrador general mantiene cuenta activa y rol autorizado. Las variantes de error explicitan su contexto. `example.com`, cookies, tokens CSRF y el valor Bearer son referencias ficticias; no son secretos válidos ni fijan configuraciones de producción.

Las rutas personales utilizan la identidad de sesión y las administrativas requieren su permiso específico. Solo la ruta técnica usa Bearer y prescinde de sesión y CSRF; esa excepción no se aplica a los POST de ajustes o transferencias. No se incluyen cabeceras Location para recursos sin consulta individual definida.

#### Ejemplo B04-01 · Saldo personal

Eva (usuario 25), autenticada y activa, consulta su saldo el 02/11/2026 antes de los ajustes siguientes. No necesita membresía activa.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "balance": 1250
}
```

#### Ejemplo B04-02 · Historial personal paginado

En ese momento solo consta el abono inicial 1000, con saldo resultante 1250. reasonType y comment son obligatorios por tratarse de un ajuste; details es null.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me/movements?page=1&pageSize=20 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "1000",
      "occurredAt": "2026-11-01T08:00:00Z",
      "operationType": "admin_increase",
      "direction": "credit",
      "amount": 1250,
      "balanceAfter": 1250,
      "concept": "Incremento administrativo",
      "origin": "human",
      "reasonType": "promotion",
      "comment": "Campaña de bienvenida.",
      "details": null
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

#### Ejemplo B04-03 · Saldo promocional del establecimiento

Un gestor autenticado y activo con establecimiento 7 asignado consulta su saldo promocional.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits HTTP/1.1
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
  "balance": 1000
}
```

#### Ejemplo B04-04 · Historial promocional

Antes de los ajustes de este día, el historial del establecimiento 7 contiene el abono inicial 2000. El administrador general puede reutilizar esta misma ruta para consultas autorizadas.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits/movements?page=1&pageSize=20 HTTP/1.1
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
      "id": "2000",
      "occurredAt": "2026-11-01T08:05:00Z",
      "operationType": "admin_increase",
      "direction": "credit",
      "amount": 1000,
      "balanceAfter": 1000,
      "concept": "Incremento administrativo",
      "origin": "human",
      "reasonType": "promotion",
      "comment": "Dotación promocional inicial.",
      "details": null
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

#### Ejemplo B04-05 · Consulta administrativa de saldo personal

El administrador general consulta la cuenta de Eva, sin que el gestor obtenga esta facultad.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users/25/credits HTTP/1.1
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
  "balance": 1250
}
```

#### Ejemplo B04-06 · Consulta administrativa de movimientos personales

La representación coincide con el historial personal autorizado, conservando sus permisos y privacidad.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users/25/credits/movements?page=1&pageSize=20 HTTP/1.1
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
      "id": "1000",
      "occurredAt": "2026-11-01T08:00:00Z",
      "operationType": "admin_increase",
      "direction": "credit",
      "amount": 1250,
      "balanceAfter": 1250,
      "concept": "Incremento administrativo",
      "origin": "human",
      "reasonType": "promotion",
      "comment": "Campaña de bienvenida.",
      "details": null
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

#### Ejemplo B04-07 · Incremento personal

El administrador revisa y confirma en IF-29 y envía el POST definitivo: 1250 + 250 = 1500. No hay otra propiedad de confirmación.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/25/credits/increases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 250,
  "reasonType": "correction",
  "comment": "Rectificación de una asignación incorrecta."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "1001",
  "occurredAt": "2026-11-02T09:00:00Z",
  "operationType": "admin_increase",
  "direction": "credit",
  "amount": 250,
  "balanceAfter": 1500,
  "concept": "Incremento administrativo",
  "origin": "human",
  "reasonType": "correction",
  "comment": "Rectificación de una asignación incorrecta.",
  "details": null
}
```

#### Ejemplo B04-08 · Reducción personal

Nuevo ajuste expresamente confirmado: 1500 − 100 = 1400. Los movimientos anteriores permanecen inmutables.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/25/credits/decreases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 100,
  "reasonType": "correction",
  "comment": "Corrección de un abono anterior."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "1002",
  "occurredAt": "2026-11-02T09:10:00Z",
  "operationType": "admin_decrease",
  "direction": "debit",
  "amount": 100,
  "balanceAfter": 1400,
  "concept": "Reducción administrativa",
  "origin": "human",
  "reasonType": "correction",
  "comment": "Corrección de un abono anterior.",
  "details": null
}
```

#### Ejemplo B04-09 · Incremento promocional

Ajuste exclusivo del administrador general: 1000 + 500 = 1500. El gestor no crea estos fondos.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/7/credits/increases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 500,
  "reasonType": "promotion",
  "comment": "Ampliación de la campaña."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "2001",
  "occurredAt": "2026-11-02T09:20:00Z",
  "operationType": "admin_increase",
  "direction": "credit",
  "amount": 500,
  "balanceAfter": 1500,
  "concept": "Incremento administrativo",
  "origin": "human",
  "reasonType": "promotion",
  "comment": "Ampliación de la campaña.",
  "details": null
}
```

#### Ejemplo B04-10 · Reducción promocional

Ajuste confirmado independiente: 1500 − 200 = 1300.

Solicitud ilustrativa:

```http
POST /api/v1/admin/establishments/7/credits/decreases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 200,
  "reasonType": "other",
  "comment": "Regularización del saldo promocional."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "2002",
  "occurredAt": "2026-11-02T09:30:00Z",
  "operationType": "admin_decrease",
  "direction": "debit",
  "amount": 200,
  "balanceAfter": 1300,
  "concept": "Reducción administrativa",
  "origin": "human",
  "reasonType": "other",
  "comment": "Regularización del saldo promocional.",
  "details": null
}
```

#### Ejemplo B04-11 · Beneficiario por correo exacto

El gestor del establecimiento 7 identifica a Eva por el correo exacto normalizado. Solo se devuelven id, name y lastName, sin saldo personal.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits/recipients?email=eva%40example.com HTTP/1.1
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
  "id": "25",
  "name": "Eva",
  "lastName": "Ramos"
}
```

#### Ejemplo B04-12 · Transferencia nueva

El gestor envía una intención nueva. Se cargan 150 al establecimiento (1300 → 1150) y se abonan a Eva (1400 → 1550), con dos movimientos y una auditoría común. No se devuelve el saldo personal.

Solicitud ilustrativa:

```http
POST /api/v1/establishments/7/credits/transfers HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "concept": "Recompensa por participación en una actividad"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "occurredAt": "2026-11-02T10:00:00Z",
  "balanceAfter": 1150
}
```

#### Ejemplo B04-13 · Transferencia repetida reconocida

Variante posterior: un ajuste independiente y autorizado de 40 deja el saldo actual promocional en 1190. Reenviar el UUID y los datos originales devuelve 200 con el instante y saldo histórico 1150 del cargo identificado; no genera otra pareja, saldo ni auditoría adicional.

Solicitud ilustrativa:

```http
POST /api/v1/establishments/7/credits/transfers HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "concept": "Recompensa por participación en una actividad"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "occurredAt": "2026-11-02T10:00:00Z",
  "balanceAfter": 1150
}
```

#### Ejemplo B04-14 · Saldo actual tras otras operaciones

La consulta de saldo actual devuelve 1190, diferenciándolo del balanceAfter histórico 1150 de B04-13.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits HTTP/1.1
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
  "balance": 1190
}
```

#### Ejemplo B04-15 · UUID reutilizado con datos distintos: 409

Variante posterior: el mismo UUID intenta ahora transferir 151. La identidad existente no basta para aceptar datos diferentes; no se aplica ningún efecto.

Solicitud ilustrativa:

```http
POST /api/v1/establishments/7/credits/transfers HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "transferOperationId": "550e8400-e29b-41d4-a716-446655440000",
  "recipientId": "25",
  "amount": 151,
  "concept": "Recompensa por participación en una actividad"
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
  "detail": "El identificador de transferencia ya corresponde a otros datos de operación."
}
```

#### Ejemplo B04-16 · Reducción sin saldo suficiente: 409

Eva tiene 1550 y el administrador intenta reducir 2000 tras confirmar la intención en interfaz. El rechazo no altera saldo, movimientos ni auditoría de una operación completada.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/25/credits/decreases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "amount": 2000,
  "reasonType": "correction",
  "comment": "Corrección solicitada."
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
  "detail": "El saldo disponible es insuficiente para la reducción."
}
```

#### Ejemplo B04-17 · Consulta sin autenticación: 401

Petición sin sesión válida; no revela datos de ninguna cuenta.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me HTTP/1.1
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
  "title": "No autorizado",
  "status": 401,
  "detail": "Es necesario iniciar sesión para acceder a este recurso."
}
```

#### Ejemplo B04-18 · Establecimiento ajeno: 403

El gestor tiene asignado el establecimiento 7, no el 8. La ruta recibida no concede autorización.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/8/credits HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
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
  "detail": "No dispone de autorización para esta operación."
}
```

#### Ejemplo B04-19 · Ajuste sin CSRF: 403

Variante de seguridad con administrador autenticado y activo pero sin token: se rechaza antes de modificar datos.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/25/credits/increases HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
Content-Type: application/json

{
  "amount": 250,
  "reasonType": "correction",
  "comment": "Rectificación solicitada."
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Verificación de seguridad rechazada",
  "status": 403,
  "detail": "La comprobación CSRF ha fallado."
}
```

#### Ejemplo B04-20 · UUID que no es v4: 422

La versión del UUID incumple el cuerpo estricto de API-132. Sesión, ámbito y CSRF son válidos; el JSON es interpretable y no se ejecuta la transferencia.

Solicitud ilustrativa:

```http
POST /api/v1/establishments/7/credits/transfers HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-gestor-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-gestor-ilustrativo
Content-Type: application/json

{
  "transferOperationId": "550e8400-e29b-11d4-a716-446655440000",
  "recipientId": "25",
  "amount": 150,
  "concept": "Recompensa por participación en una actividad"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Datos no válidos",
  "status": 422,
  "detail": "Los datos enviados no cumplen el contrato.",
  "errors": [
    {
      "source": "body",
      "field": "/transferOperationId",
      "code": "invalid_format",
      "detail": "El identificador debe tener formato UUID v4 válido."
    }
  ]
}
```

#### Ejemplo B04-21 · Beneficiario inexistente: 404

Consulta exacta restringida al gestor autorizado, con resultado vacío de identidad. No se devuelve un listado ni se amplían los campos del beneficiario.

Solicitud ilustrativa:

```http
GET /api/v1/establishments/7/credits/recipients?email=ausente%40example.com HTTP/1.1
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
  "title": "No encontrado",
  "status": 404,
  "detail": "No se encuentra un beneficiario válido para esta operación."
}
```

#### Ejemplo B04-22 · Proceso diario autorizado: 204

CRON_SECRET está configurado y el secreto técnico ficticio de la cabecera coincide. El proceso concluye sin fallo detectado, incluso si no hay diferencias pendientes; no devuelve datos de usuarios.

Solicitud ilustrativa:

```http
GET /api/internal/cron/membership-credits HTTP/1.1
Host: example.com
Accept: application/json
Authorization: Bearer secreto-cron-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 204 No Content
Cache-Control: no-store
```

#### Ejemplo B04-23 · Proceso sin autorización: 401

Variante con secreto de entorno configurado y sin cabecera válida. Una cookie de usuario tampoco sustituiría la autorización técnica. No se ejecutan asignaciones.

Solicitud ilustrativa:

```http
GET /api/internal/cron/membership-credits HTTP/1.1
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
  "title": "No autorizado",
  "status": 401,
  "detail": "La petición no está autorizada."
}
```

#### Ejemplo B04-24 · Proceso no disponible: 503

Variante con CRON_SECRET no configurado: se rechaza de forma segura antes de efectos. El mensaje HTTP no revela esa causa ni el valor del secreto.

Solicitud ilustrativa:

```http
GET /api/internal/cron/membership-credits HTTP/1.1
Host: example.com
Accept: application/json
Authorization: Bearer secreto-cron-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 503 Service Unavailable
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Servicio no disponible",
  "status": 503,
  "detail": "El proceso no está disponible temporalmente."
}
```

#### Ejemplo B04-25 · Interrupción técnica: 500

Variante de ejecución autorizada con fallo inesperado: se revierte el abono en curso, sin deshacer abonos anteriores ya confirmados. Se registra diagnóstico técnico y la siguiente ejecución reconoce acumulados para recuperar lo pendiente. No se presume un reintento automático de Vercel.

Solicitud ilustrativa:

```http
GET /api/internal/cron/membership-credits HTTP/1.1
Host: example.com
Accept: application/json
Authorization: Bearer secreto-cron-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 500 Internal Server Error
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Error interno",
  "status": 500,
  "detail": "No se ha podido completar el proceso."
}
```

#### Ejemplo B04-26 · Paginación incorrecta: 400

page=0 incumple API-41/API-125. La validación del parámetro de consulta se diferencia del 422 del cuerpo JSON.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me/movements?page=0 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Petición no válida",
  "status": 400,
  "detail": "El parámetro page debe ser un entero positivo.",
  "errors": [
    {
      "source": "query",
      "field": "page",
      "code": "out_of_range",
      "detail": "La primera página es 1."
    }
  ]
}
```

#### Ejemplo B04-27 · Consumo y devolución como efectos internos

Estado ilustrativo posterior: una reserva válida consumió 40 del saldo personal 1550 y una cancelación con derecho a devolución reintegró exactamente esos 40. El historial muestra ambos efectos, aunque el precio actual del recurso cambie. Se consulta la página con dos elementos más recientes; hay movimientos anteriores. No se documentan ni invocan aquí las peticiones de reserva o cancelación de API-B09.

Solicitud ilustrativa:

```http
GET /api/v1/credits/me/movements?page=1&pageSize=2 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "1005",
      "occurredAt": "2026-11-02T12:00:00Z",
      "operationType": "reservation_refund",
      "direction": "credit",
      "amount": 40,
      "balanceAfter": 1550,
      "concept": "Devolución de reserva",
      "origin": "human",
      "reasonType": null,
      "comment": null,
      "details": {
        "membershipPeriodId": null,
        "allocationMonth": null,
        "reservationId": "300",
        "originalConsumptionId": "1004",
        "transferOperationId": null,
        "establishmentId": null,
        "recipientId": null
      }
    },
    {
      "id": "1004",
      "occurredAt": "2026-11-02T11:00:00Z",
      "operationType": "reservation_consumption",
      "direction": "debit",
      "amount": 40,
      "balanceAfter": 1510,
      "concept": "Consumo de reserva",
      "origin": "human",
      "reasonType": null,
      "comment": null,
      "details": {
        "membershipPeriodId": null,
        "allocationMonth": null,
        "reservationId": "300",
        "originalConsumptionId": null,
        "transferOperationId": null,
        "establishmentId": null,
        "recipientId": null
      }
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 2,
    "hasNextPage": true
  }
}
```

### Matriz de trazabilidad de API-B04

La matriz relaciona operaciones o garantías con [R04 y R12 del RFTP](../03_requisitos_rftp.md), [casos de uso](../04_casos_de_uso.md) e [interfaces](../07_navegacion_e_interfaces.md). Todas las tareas y pruebas citadas son existentes y están previstas; las referencias funcionales no acreditan por sí solas los contratos HTTP, Cron Jobs ni la concurrencia. Las verificaciones técnicas complementarias corresponden a AT-17/AT-19/AT-21 y se describen sin inventar identificadores RFTP.

| Operación o garantía | Decisiones | Requisitos y funciones | Casos de uso | Actor y permiso | Interfaces | Tareas y pruebas existentes relacionadas |
| --- | --- | --- | --- | --- | --- | --- |
| Saldo e historial personales mediante `credits/me` | API-122–API-126 | R04F01; R02F06 | CU-10 | Usuario autenticado y activo, identidad propia | IF-13/IF-16 | R04F01T02, R04F01T03; R04F01T02P01, R04F01T02P02, R04F01T02P03 |
| Saldo e historial promocionales por establecimiento | API-122–API-126 | R04F01/R04F04; R02F05 | CU-22/CU-26 | Gestor del establecimiento asignado o administrador general activo | IF-25/IF-29/IF-33 | R04F04T04; R04F04T04P01, R04F04T04P02, R04F04T04P03 |
| Saldo e historial personales por ruta administrativa | API-122/API-126 | R04F01/R04F03; R02F05 | CU-26 | Administrador general activo | IF-29 | R04F01T01 y R02F05T01; R02F05T01P01, R02F05T01P02, R02F05T01P03; consultas HTTP verificadas en I04.1, IF-29 verificada localmente en I04.5 |
| Incremento administrativo personal | API-127–API-130 | R04F03; R12F04 | CU-26 | Administrador general activo, confirmación expresa y CSRF | IF-29 | R04F03T01, R04F03T03; R04F03T01P01, R04F03T01P02, R04F03T03P03, R04F03T03P04 |
| Reducción administrativa personal | API-127–API-130 | R04F03; R12F04 | CU-26 | Administrador general activo, confirmación expresa, CSRF y saldo suficiente | IF-29 | R04F03T02; R04F03T02P01, R04F03T02P02, R04F03T02P03, R04F03T02P05 |
| Incremento promocional | API-127–API-130 | R04F04 | CU-26 | Administrador general activo; no es facultad del gestor | IF-29 | R04F04T01, R04F04T03; R04F04T01P01, R04F04T01P04, R04F04T03P03 |
| Reducción promocional | API-127–API-130 | R04F04 | CU-26 | Administrador general activo y saldo suficiente | IF-29 | R04F04T02, R04F04T03; R04F04T02P01, R04F04T02P02, R04F04T02P03 |
| Identificación exacta del beneficiario | API-131 | R04F05; R02F05 | CU-22 | Gestor activo autorizado sobre el establecimiento | IF-25 | R04F05T03; R04F05T03P01, R04F05T03P03; correo exacto y protección contra abuso por verificar con AT-17 |
| Transferencia nueva y reconocimiento de repetida | API-132–API-135 | R04F05; R12F04 | CU-22 | Gestor activo, ámbito real y CSRF; sin acceso al saldo personal ajeno | IF-25 | R04F05T01, R04F05T02; R04F05T01P01, R04F05T01P02, R04F05T01P06, R04F05T02P03; idempotencia HTTP y carreras complementarias según AT-21 |
| Asignación inmediata en confirmación de membresía | API-118/API-119, API-137/API-138 | R03F02/R03F03; R04F02 | CU-09/CU-25; consulta en CU-10 | Confirmación por administrador general; efecto transaccional interno | IF-15/IF-28/IF-16 | R04F02T02; R04F02T02P01, R04F02T02P02, R04F02T02P03, R04F02T02P04 |
| Asignación diaria y recuperación | API-136–API-139 | R04F02/R04F08 | Soporte de CU-09/CU-25; resultado consultable por CU-10 | Proceso automático con secreto técnico; sin sesión o CSRF de usuario | Sin pantalla de ejecución; resultado en IF-16 | R04F02T03, R04F02T04; R04F02T03P01, R04F02T03P04, R04F02T04P05, R04F02T04P06; cron y recuperación histórica requieren verificación complementaria de AT-17/AT-21 |
| Consumo interno al confirmar reservas | API-140/API-142 | R04F06; R10 | CU-11/CU-12/CU-13 | Usuario autorizado, cuenta activa y membresía cuando proceda | IF-07/IF-08/IF-18; historial IF-16 | R04F06T01, R04F06T02; R04F06T01P01, R04F06T01P03, R04F06T02P01, R04F06T02P02; contrato de reservas definido en API-B09 |
| Devolución interna al cancelar válidamente | API-141/API-142 | R04F07; R10 | CU-14/CU-21; cancelaciones de recursos relacionadas | Titular o administrador/gestor en su ámbito y plazo autorizado | IF-17/IF-24; historial IF-16 | R04F07T01, R04F07T02, R04F07T03; R04F07T01P01, R04F07T01P04, R04F07T02P02, R04F07T03P01; contratos HTTP definidos en API-B09 |
| Integridad, historial y auditoría común | API-143/API-144 | R04F08; R12F02/R12F03/R12F04 | CU-10/CU-22/CU-25/CU-26 y operaciones de reservas relacionadas | Historial por cuenta autorizada; registro común solo para administrador general | IF-16/IF-25/IF-29; auditoría en API-B12 | R04F08T01, R04F08T02, R12F04T01; R04F08T01P01, R04F08T02P03, R12F04T01P02, R12F04T01P07, R12F03T01P04, R12F03T01P05 |

La protección de autenticación, cuenta activa, rol y titularidad mantiene R02F01T02, R02F03T01, R02F05T01 y R02F06T01. La ruta de cron tiene autorización técnica distinta y no utiliza esos permisos de usuario. API-B09 conserva los contratos de reservas y API-B12 las consultas de auditoría; citar sus dependencias no declara cerrados esos bloques ni todos los requisitos R10/R12.

### Escenarios de verificación previstos de API-B04

La tabla conserva los escenarios previstos al definir API-B04. Las verificaciones locales posteriores de consultas, asignaciones, ajustes, transferencias y servicios internos de consumo/devolución se delimitan en los estados de implementación de I04.1–I04.7 y en la [bitácora](../10_bitacora_de_desarrollo.md#i047--verificación-conjunta-y-cierre-local-de-i04); no se atribuye ejecución individual a toda la tabla. La integración con reservas/cancelaciones de I05 y las comprobaciones remotas pendientes requieren sus incrementos, conforme a AT-17/AT-19/AT-21 y con PostgreSQL real cuando corresponda.

| Escenario y resultado esperado | Referencias existentes y comprobaciones complementarias previstas |
| --- | --- |
| Consultar saldo e historial propios, con cuenta activa y sin exigir membresía | R04F01T02P01, R04F01T02P02 y R02F03T01P02; verificar rutas, paginación y ausencia de efectos GET ordinarios |
| Rechazar consultas privadas ajenas o sin rol suficiente | R04F01T02P03, R04F04T04P03 y R02F05T01P03; completar comprobación HTTP de 401/403/404 y privacidad |
| Ajustar también titulares desactivados sin habilitar su acceso privado | R04F03T01P01 y R02F03T01P02 como base; concreción aprobada de API-130, sin identificador RFTP nuevo |
| Cancelar la confirmación del ajuste sin enviar POST; POST definitivo como confirmación | R04F03T03P03, R04F03T03P04 y R04F04T03P03; verificar interfaz y contrato de API-129 |
| Incrementos y reducciones válidos con entero positivo, motivo, comentario y movimiento coherente | R04F03T01P01, R04F03T01P05, R04F03T02P01, R04F04T01P01 y R04F04T02P01; comprobar rechazo de propiedades desconocidas y tipos inválidos |
| Reducción o transferencia con saldo insuficiente, sin negativos ni efectos parciales | R04F03T02P02, R04F04T02P02, R04F05T01P03 y R04F08T02P01 |
| Transferencia correcta, incluidos beneficiarios sin membresía, con dos movimientos iguales y una auditoría | R04F05T01P01, R04F05T01P02, R04F05T01P06 y R12F04T01P07 |
| Repetir UUID y datos iguales: 200 sin efectos, con instante y saldo promocional históricos | R04F05T01P06 y R12F04T01P06 como base; comprobar específicamente API-133/API-135 tras otros movimientos que cambien el saldo actual |
| Reutilizar UUID con establecimiento, beneficiario, cantidad o concepto distintos: 409 | R04F05T01P06 como base de identidad común; casos HTTP/PostgreSQL de API-135 verificados localmente en I04.5 conforme a AT-17/AT-21 |
| Dos transferencias concurrentes con igual UUID: una sola pareja confirmada y permisos revalidados | R04F05T01P06 y R04F08T02P02 como base; ejecutar transacciones independientes y realmente solapadas según AT-21 |
| Asignación completa y proporcional: 1200 créditos por mes y 619 del 16 al 31 de octubre de 2026 | R04F02T01P01, R04F02T01P03, R04F02T01P05 y R04F02T02P02 |
| Mes actual cubierto, fin exclusivo y ausencia de anticipos de meses futuros | R04F02T03P01, R04F02T03P02, R04F02T03P03 y R04F02T04P02; verificar calendario local y fecha de cobertura, no mes del registro |
| Ampliaciones y reactivaciones: varios abonos legítimos, total redondeado una sola vez y solo diferencia positiva | R04F02T04P01, R04F02T04P05, R04F02T05P02 y R04F02T05P03; sin unicidad que impida ampliaciones ni movimiento de cero |
| Proceso diario repetido o interrumpido: recuperar mes actual e históricos pendientes sin duplicar abonos confirmados | R04F02T03P04 y R04F08T03P01 como base; recuperación histórica y fallos entre abonos requieren comprobación complementaria de API-138 según AT-17/AT-21 |
| Proceso diario concurrente con confirmación de membresía u otra asignación | R04F02T04P06 y R04F08T02P03; probar bloqueo de cuenta anterior a lecturas, acumulado tras espera y reversión del abono fallido |
| Cron sin secreto configurado, cabecera ausente o incorrecta; sin dependencia de sesión y CSRF | API-139 y criterios técnicos de AT-17/AT-18/AT-20; no existe prueba RFTP dedicada al secreto de cron; rechazar antes de efectos y excluir secretos de respuestas y logs |
| Horario de cron, cambios de horario local, rutas reales y límites de Vercel Hobby | API-136/API-139 y AT-11/AT-12/AT-17; comprobar franja UTC y calendario Europe/Madrid, producción, enrutamiento sin fallback y capacidad de completar recuperación sin perder deudas por duración |
| Consumo positivo atómico con reserva; reserva gratuita sin movimiento | R04F06T01P01, R04F06T02P01, R04F06T02P02 y modelo 5.4.8; forma HTTP de creación definida en API-B09 |
| Devolución en la cuenta original y por el coste histórico, aunque cambie el precio actual | R04F07T01P01, R04F07T01P02, R04F07T01P04 y R04F07T03P01; respetar condiciones de R10 sin rediseñarlas |
| Intentos de duplicar consumo o devolución ordinarios | R04F07T02P02, R04F08T03P02 y R04F08T03P03; verificar índices y servicio transaccional con PostgreSQL |
| Fallos intermedios en saldo, movimiento, reserva o auditoría: reversión completa de la operación afectada | R04F05T01P06, R04F06T02P01, R04F06T02P02, R12F04T01P02 y R12F04T01P03 |
| Historial inmutable, compensaciones nuevas y acceso al registro común restringido | R04F08T01P01, R04F08T01P02, R04F08T01P03, R12F03T01P04 y R12F03T01P05; consultas de auditoría definidas en API-B12 |
| Auditoría única por actuación compuesta, sin duplicarla por efectos internos ni mezclar diagnóstico técnico | R12F04T01P06, R12F04T01P07 y R12F02T03P03; comprobar principales del modelo y ausencia de auditoría funcional de operaciones revertidas |

Los escenarios funcionales no sustituyen pruebas del protocolo global de bloqueos, visibilidad tras esperas, interbloqueos, reintentos o límites de ejecución. La validación documental no demuestra las garantías reales de PostgreSQL, de Vercel ni de la aplicación.

### Resultado de la revisión integral de API-B04

**Fecha de revisión documental:** 02/11/2026.

**Resultado documental:** DEFINIDO DOCUMENTALMENTE para API-B04 y sus seis apartados. El contraste de API-122–API-144 con permisos, R04/R12, CU-09/CU-10/CU-22/CU-25/CU-26 y reservas, modelo, arquitectura e interfaces no identifica contradicciones materiales ni decisiones esenciales sin resolver dentro del alcance confirmado. API-01–API-135 se conservan; las nuevas decisiones se limitan a API-136–API-144.

Se mantienen las 12 operaciones REST de B04.1–B04.3 y se concreta una única ruta técnica de cron compatible documentalmente con Express en Vercel. La excepción a GET y al contexto de sesión/CSRF está delimitada en API-139; no cambia las operaciones de usuario. El proceso diario comparte cálculo y transacciones con membresías y recupera créditos históricos pendientes sin nuevas tablas. Consumos y devoluciones permanecen efectos internos de reservas, sin nuevos endpoints de API-B09. Se preservan los seis tipos de movimiento, los enteros, BIGINT como cadenas, UTC para instantes, calendario local, UUID v4, nulabilidad, permisos y privacidad. La repetición de transferencias conserva 200 y su resultado histórico, sin cambios de saldo ni auditoría adicional.

Los 27 ejemplos HTTP, la matriz de 14 relaciones y los 23 escenarios se han revisado documentalmente: cuerpos JSON, rutas, cabeceras, respuestas, secuencias de saldos, identificadores y referencias existentes. Las comprobaciones de formato, enlaces y trazabilidad no son respuestas HTTP observadas ni pruebas de aplicación, seguridad, PostgreSQL o cron ejecutadas.

**Pendientes posteriores delimitados:** configuración y despliegue efectivos de cron y CRON_SECRET, cuotas y límites de duración, capacidad real de recuperación, concreciones de seguridad y limitación contra abuso, materialización de restricciones y verificación de transacciones, reintentos y concurrencia conforme a AT-17/AT-21, incluido el protocolo global de bloqueos que continúa propuesto. API-B09 conserva contratos y efectos completos de reservas y API-B12 las consultas de auditoría. API-B05–API-B13 siguen pendientes. Aquella revisión documental no creó configuraciones, secretos, servicios, migraciones, código ni pruebas de aplicación; la implementación posterior de consultas se delimita en el [cierre de I04.1](#estado-de-implementación-al-cierre-de-i041).

---

## Estado de implementación al cierre de I04.3

La asignación inmediata de API-137 está implementada en `780c213`, dentro de la [confirmación administrativa de membresía](b03_membresias.md#estado-de-implementación-al-cierre-de-i043). El [servicio de créditos](../../backend/src/modules/credits/credits.service.js) utiliza la misma conexión y transacción: tras bloquear la cuenta personal consulta cobertura y acumulado mensual, calcula la unión de días cubiertos sobre una base de 1.200 créditos, redondea una sola vez con medios hacia arriba y registra únicamente la diferencia positiva. Actualiza saldo y movimiento `membership_allocation` con saldo resultante, mes, periodo y administrador responsable; no genera movimientos cero ni anticipa meses futuros. La auditoría funcional única pertenece a la confirmación de membresía, sin duplicarla como otra operación auditada de créditos.

Las [pruebas puras](../../backend/tests/membership-allocation.test.js) comprueban cobertura, proporcionalidad, ampliaciones, límites y diferencia positiva. Las [pruebas HTTP/PostgreSQL](../../backend/tests/membership-quote-postgres.test.js) comprueban saldo/movimiento persistidos, coordinación concurrente y rollback de todos los efectos de confirmación. El recorrido Chrome de I04.3 verifica además la consulta personal del saldo y movimiento recién asignados con React, HTTP y PostgreSQL reales; resultados y límites en la [bitácora](../10_bitacora_de_desarrollo.md#i043--cierre-local-de-confirmación-de-membresías).

Al cerrar I04.3 permanecían pendientes el proceso diario, la asignación periódica y la recuperación de meses pendientes de API-136/API-138/API-139; su implementación posterior se delimita en el [estado de I04.4](#estado-de-implementación-al-cierre-de-i044). Ajustes, transferencias, consumos, devoluciones e IF-25/IF-29 conservan sus incrementos posteriores; este cierre no acredita despliegue ni consultas administrativas de auditoría de API-B12.

## Estado de implementación al cierre de I04.4

El commit `fa2a208` implementa y verifica el alcance local de API-136–API-139. El [repositorio](../../backend/src/modules/credits/credits.repository.js) enumera los meses con cobertura confirmada hasta el mes local actual, sin corte histórico y sin excluir membresías hoy expiradas. El [servicio compartido](../../backend/src/modules/credits/credits.service.js) relee cobertura y acumulado de cada usuario/mes bajo bloqueo de cuenta y reutiliza el cálculo de I04.3; meses ya liquidados no generan abonos nuevos. Cada diferencia positiva confirma saldo y movimiento juntos en su propia transacción `READ COMMITTED`, de modo que un fallo conserva los abonos anteriores y una nueva ejecución recupera lo restante. La asignación automática usa origen `system` y responsable nulo; la confirmación administrativa conserva origen `human`, responsable y su auditoría única. El mes cubierto, instante de registro, periodo determinista y saldo resultante mantienen sus referencias existentes.

La [ruta técnica](../../backend/src/modules/credits/credits.controller.js) `GET /api/internal/cron/membership-credits` se monta antes del mecanismo de sesiones y autoriza Bearer/`CRON_SECRET` antes de procesar. No utiliza sesión, rol ni CSRF; HEAD no ejecuta el proceso. Responde 204 sin cuerpo ni Content-Type al terminar, incluso sin pendientes, o 401/503/500 con RFC 9457, mensajes genéricos y `Cache-Control: no-store`. El diagnóstico utiliza el mecanismo técnico de AT-20, sin otra auditoría administrativa para cada abono automático. [.env.example](../../backend/.env.example) contiene únicamente el nombre de la variable y un valor vacío.

Las [pruebas HTTP y PostgreSQL aislado](../../backend/tests/membership-quote-postgres.test.js), junto con las [pruebas puras de asignación](../../backend/tests/membership-allocation.test.js), comprueban proporcionalidad, acumulados, origen y referencias, ausencia de ceros y anticipos, repetición, solapamiento real, rollback, fallo parcial y recuperación, permisos técnicos y ausencia de sesiones. Incluyen regresión de confirmación administrativa; resultados ejecutados en la [bitácora de I04.4](../10_bitacora_de_desarrollo.md#i044--cierre-local-de-asignación-mensual-y-recuperación).

**Despliegue y pendientes:** el enrutamiento combinado Vite/Express en Vercel está desplegado y verificado para las rutas del [primer recorrido funcional de I06.5](../10_bitacora_de_desarrollo.md#i065--primer-despliegue-funcional-en-vercel). Permanecen pendientes la configuración remota de `CRON_SECRET`, la programación `0 1 * * *` y la comprobación efectiva de invocación, cuotas, duración y recuperación en ese entorno. No se declara configurado ni ejecutado Vercel Cron Jobs en producción.

## Estado de implementación al cierre de I04.5

API-127–API-130 están implementadas en las cuatro operaciones de incremento y reducción personal o promocional, con administrador general activo, sesión y CSRF, JSON estricto, cantidad entera positiva y motivo/comentario obligatorios. Se admiten titulares inactivos; se revalidan actor y sesión tras los bloqueos y se coordinan saldo no negativo, movimiento inmutable y auditoría única en la misma transacción. API-131–API-135 están implementadas para el gestor activo realmente asignado; el administrador general no recibe permiso de transferencia por su rol. La búsqueda exacta devuelve identidad mínima y limita consultas por actor e IP sin consumir los límites de registro/login. La transferencia bloquea cuentas por identificador ascendente y confirma cargo, abono, dos movimientos y una auditoría juntos; su UUID v4 devuelve 201 al crear, 200 con valores históricos al repetir y 409 si los datos difieren.

El [servicio compartido](../../backend/src/modules/credits/credits.service.js) conserva la coordinación con las asignaciones de I04.3/I04.4. Las [pruebas de ajustes](../../backend/tests/credit-adjustments-postgres.test.js) y [transferencias](../../backend/tests/promotional-transfers-postgres.test.js) verifican HTTP/PostgreSQL real en `caferacer_test`, incluidos permisos, concurrencia, saldo, resultado histórico y rollback. IF-25 e IF-29 reutilizan las consultas y presentan revisión expresa, resultado y tratamiento seguro de incertidumbre; React con HTTP simulado y un recorrido Chrome con HTTP/PostgreSQL real distinguen sus evidencias. El [cierre en bitácora](../10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales) registra resultados, commits y límites visuales.

**Dependencias y despliegue:** API-145 se implementa anticipadamente como dependencia de IF-29, sin completar I03/API-B05/IF-26. La migración técnica `20261110133000` amplía únicamente los contadores admitidos por `request_rate_limits`, sin cambiar el modelo funcional, y está aplicada solo en `caferacer_test`. Su aplicación en los demás entornos y el despliegue de estas funcionalidades permanecen pendientes. Consumos, devoluciones, consultas de auditoría y cron remoto conservan sus incrementos y dependencias; el primer despliegue de I06.5 no acredita estas operaciones nuevas.

## Estado de implementación al cierre de I04.6

Implementados en `e73a722` los servicios internos [consumeReservationCredits() y refundReservationCredits()](../../backend/src/modules/credits/credits.service.js), con SQL en el [repositorio de créditos](../../backend/src/modules/credits/credits.repository.js). Reciben la conexión del llamador y no abren, confirman, revierten ni reintentan la transacción. Bloquean reserva y cuenta personal; el consumo utiliza titular y coste histórico almacenados y la devolución exige estado cancelado y coherencia de reserva, consumo original, cuenta y cantidad. La gratuidad no genera movimientos. Se conserva el historial y se registra cada saldo resultante; los índices existentes impiden consumos y reintegros duplicados. El origen de la devolución respeta el responsable de cancelación o el efecto automático `system`.

Las [22 pruebas PostgreSQL reales](../../backend/tests/reservation-consumption-postgres.test.js), ejecutadas satisfactoriamente solo en `caferacer_test`, verifican saldos, vínculos, históricos, incoherencias, gratuidad, duplicados, solapamientos reales y reversión mediante la transacción del llamador. Utilizan reservas y cancelaciones de fixture; no son pruebas HTTP ni acreditan los flujos de I05. Resultados y límites en la [bitácora](../10_bitacora_de_desarrollo.md#i046--cierre-local-de-servicios-de-consumo-y-devolución).

**Integración pendiente de I05:** autorización, derecho a devolución y plazos, membresía y acceso, aforo, coordinación de raíces y cuentas y auditoría única de la actuación completa. El llamador deberá mantener esa coordinación, revalidar tras las esperas y confirmar o revertir conjuntamente reserva/cancelación, saldo, movimiento y auditoría aplicable. Las operaciones múltiples deberán respetar el orden de cuentas. El cierre local no añade endpoints ni completa API-B09; tampoco acredita despliegue o validación global del protocolo de bloqueos.

## Estado de implementación al cierre de I04.7

Cerrado el alcance local de I04.1–I04.7 tras contrastar R04F08, API-143/API-144 y AT-21 con los servicios y las evidencias previas de consultas, cálculos, asignaciones, ajustes, transferencias y consumo/devolución internos. En `8ad5623` se incorporan cuatro pruebas PostgreSQL reales a las suites existentes de [ajustes](../../backend/tests/credit-adjustments-postgres.test.js) y [transferencias](../../backend/tests/promotional-transfers-postgres.test.js): reducción promocional frente a transferencia y reducción personal frente a consumo interno, alternando la operación que obtiene primero el bloqueo. Verifican esperas realmente solapadas, saldo limitado sin negativos, coherencia de movimientos y saldos resultantes, rechazo sin efectos parciales y auditoría de las operaciones confirmadas. Los cuatro casos son satisfactorios en `caferacer_test`; se reutilizan las evidencias válidas anteriores, sin repetir suites ni acreditar todos los pares posibles de operaciones.

La [bitácora de I04.7](../10_bitacora_de_desarrollo.md#i047--verificación-conjunta-y-cierre-local-de-i04) registra resultados y límites. Este cierre no completa API-B09 ni valida el protocolo global de bloqueos: autorización, plazos, aforo, coordinación completa y auditoría de reservas/cancelaciones corresponden a I05. Las desactivaciones, consultas de auditoría y verificaciones de despliegue e infraestructura de I06 siguen pendientes en sus alcances. Se conservan los pendientes de migración fuera de pruebas y cron remoto; no se acredita despliegue de las nuevas funcionalidades ni verificación remota de sus garantías.

**Integración posterior de I06.4:** la desactivación devuelve en la transacción el consumo histórico de las reservas afectadas, sin movimientos para gratuidad. La [bitácora](../10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas) delimita las pruebas locales y la [regla temporal](../05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones); AT-21 global y despliegue permanecen pendientes.
