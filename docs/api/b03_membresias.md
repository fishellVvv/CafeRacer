# API-B03 · Membresías

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

## Índice del bloque

- [API-B03.1 · Modalidades, precios y representaciones](#api-b031--modalidades-precios-y-representaciones)
- [API-B03.2 · Consulta de membresía propia y cálculo informativo](#api-b032--consulta-de-membresía-propia-y-cálculo-informativo)
- [API-B03.3 · Creación, modificación y nueva aceptación de solicitudes](#api-b033--creación-modificación-y-nueva-aceptación-de-solicitudes)
- [API-B03.4 · Consulta administrativa y confirmación](#api-b034--consulta-administrativa-y-confirmación)
- [API-B03.5 · Cálculo de periodos, renovaciones y caducidad](#api-b035--cálculo-de-periodos-renovaciones-y-caducidad)
- [API-B03.6 · Integridad, concurrencia y coordinación con créditos](#api-b036--integridad-concurrencia-y-coordinación-con-créditos)
- [API-B03.7 · Ejemplos HTTP, trazabilidad, verificación y cierre](#api-b037--ejemplos-http-trazabilidad-verificación-y-cierre)

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

El bloque parte de [1.3 de contexto y alcance](../01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), [R03](../03_requisitos_rftp.md#r03--membresía-caferacer), [CU-09](../04_casos_de_uso.md#cu-09--solicitar-o-renovar-una-membresía) y [CU-25](../04_casos_de_uso.md#cu-25--confirmar-activaciones-y-renovaciones-de-membresía). Mantiene la separación entre cuenta, membresía y rol de [actores y permisos](../02_actores_y_permisos.md#12-membresía), las tablas `memberships`, `membership_requests` y `membership_periods` y las reglas de aceptación y confirmación del modelo.

La consulta y solicitud propias corresponden a IF-15 y la etapa administrativa a IF-28, según [REC-03](../07_navegacion_e_interfaces.md#53-rec-03--solicitud-y-renovación-de-membresía). Publicar las modalidades no crea una interfaz pública nueva para solicitar membresías. Se aplican AT-07, AT-08, AT-09 y AT-14, junto con las convenciones de API-B01 y API-B02.

Se conserva expresamente la dependencia con API-B04 para créditos y la coordinación transaccional de [5.4.1 del modelo](../05_modelo_de_datos.md#541-confirmación-de-membresías) y AT-21: la confirmación deberá coordinar solicitud, membresía, periodo, saldo, movimientos y auditoría, con confirmación o reversión conjunta. Esta intervención no define los contratos completos de esos efectos ni acredita su implementación.

Las concreciones JSON remitidas por API-91/API-92 se desarrollan en API-95 y API-99 para condiciones y solicitud pendiente, sin modificar sus decisiones. La representación de membresía y periodos se concreta en API-108/API-109 y el protocolo administrativo en API-B03.4.

## API-B03.1 · Modalidades, precios y representaciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-88 · Consulta pública de modalidades

`GET /api/v1/membership-plans` será de acceso público, sin exigir autenticación. Devolverá `200 OK` con las cuatro modalidades confirmadas en una colección `items`, sin paginación, conforme a API-07.

El orden será fijo: mensual, trimestral, semestral y anual. Cada elemento utilizará la representación de API-89. No se introducen tablas, entidades ni interfaces nuevas; IF-15 seguirá siendo la interfaz privada para solicitar o renovar membresías.

### API-89 · Representación de modalidades

Cada elemento contendrá las siguientes propiedades:

| Propiedad | Tipo y significado |
| --- | --- |
| `code` | string con el código técnico de modalidad |
| `months` | entero JSON con la duración en meses |
| `totalPriceEur` | string decimal de dos posiciones con el precio total en euros, según API-26 |
| `monthlyPriceEur` | string decimal de dos posiciones con el equivalente mensual en euros, según API-26 |

| `code` | `months` | `totalPriceEur` | `monthlyPriceEur` |
| --- | ---: | --- | --- |
| `monthly` | 1 | `"10.00"` | `"10.00"` |
| `quarterly` | 3 | `"27.00"` | `"9.00"` |
| `semiannual` | 6 | `"48.00"` | `"8.00"` |
| `annual` | 12 | `"84.00"` | `"7.00"` |

Los códigos y duraciones coinciden con los dominios de [5.3.2 del modelo](../05_modelo_de_datos.md#532-membresías-y-solicitudes); las tarifas conservan exactamente las de `01`. No se añadirán identificadores numéricos a las modalidades. La nomenclatura respeta API-B01.

Los importes son informativos y no representan cobros ni pagos reales. El backend determinará los importes aplicables; un precio enviado por el cliente al crear o modificar solicitudes no será autoridad de cálculo. Los contratos de esas mutaciones se concretan en API-96 y API-97.

## API-B03.2 · Consulta de membresía propia y cálculo informativo

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado fija las consultas y su significado funcional. Las representaciones se concretan en API-95, API-99 y API-108/API-109, sin añadir datos persistentes.

### API-90 · Consulta de membresía propia

`GET /api/v1/memberships/me` requerirá sesión autenticada y cuenta activa. Utilizará la identidad de la sesión del servidor, sin aceptar identificadores de otro usuario, y permitirá conocer la situación de membresía y la solicitud pendiente propias.

La respuesta `200 OK` se concreta en API-108 y API-109. Deberá representar correctamente estos escenarios:

1. Sin membresía ni solicitud.
2. Sin membresía confirmada, pero con solicitud pendiente.
3. Membresía activa, con o sin renovación pendiente.
4. Membresía expirada, con o sin solicitud pendiente.

La ausencia de membresía es una situación funcional válida, no un error. La consulta no modificará membresías, solicitudes, condiciones ni periodos. Su referencia principal es [R03F04](../03_requisitos_rftp.md#r03f04--consulta-y-vigencia-de-la-membresía), CU-09 e IF-15.

### API-91 · Representación del estado y periodos

Se separan conceptualmente tres componentes, cuya representación JSON se concreta en API-108 y API-109:

| Componente | Información necesaria y límites |
| --- | --- |
| Membresía del usuario, cuando exista | Existencia de la membresía y situación de vigencia derivada; no equivale a la existencia de una solicitud |
| Periodos confirmados | Modalidad y fechas que permiten determinar la vigencia; conservar los periodos históricos en el modelo no obliga a exponer todo su historial en esta consulta |
| Solicitud pendiente, cuando exista | Su existencia, modalidad y situación, diferenciadas de un periodo confirmado y de la vigencia actual |

Se mantienen las cardinalidades del modelo:

- Cero o una membresía por usuario.
- Varios periodos históricos posibles.
- Como máximo una solicitud pendiente.
- Una solicitud pendiente no genera por sí misma un periodo confirmado.
- Una renovación confirmada incorpora un periodo a la membresía existente.

La condición de membresía activa se calculará a partir de los periodos confirmados. No se añadirá una columna ni un estado persistente para representar `active` o `expired`, ni una modalidad actual almacenada al margen de los periodos.

Se respetarán el inicio inclusivo y el fin exclusivo en `Europe/Madrid`, sin acceso a beneficios antes de la primera confirmación efectiva. El rol administrativo seguirá siendo independiente de la membresía. Al expirar se conservarán cuenta, datos, créditos, historial y reservas anteriores, conforme a R03 y al contexto funcional.

La respuesta proporcionará lo necesario para IF-15: modalidad, vigencia, fechas y situación de la solicitud pendiente. API-108 y API-109 concretan las propiedades y ausencias; API-99 define la solicitud pendiente. La conservación histórica no exige exponer periodos adicionales.

### API-92 · Consulta informativa de condiciones

Se define `GET /api/v1/memberships/me/quote?plan=semiannual`. Requerirá sesión autenticada y cuenta activa. El parámetro `plan` aceptará exclusivamente `monthly`, `quarterly`, `semiannual` o `annual`.

Devolverá `200 OK` con las condiciones estimadas. El servidor calculará la modalidad, fecha de referencia, vencimiento previsto e importe informativo, utilizando su calendario y los datos reales del usuario. No se definen parámetros para enviar fechas, cantidades, precios o estados de membresía desde React como autoridad de cálculo.

El cálculo distinguirá primera activación, renovación de una membresía todavía activa y renovación de una expirada. Aplicará las reglas ya confirmadas en [1.3 de contexto](../01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), R03 y el modelo, sin alterar sus ejemplos:

- Para activación inicial o tras caducar, la referencia de contratación determina el tramo del día 15 inclusive frente al día 16: hasta el 15, el mes en curso cuenta como el primero; desde el 16, se incluye su tramo proporcional más los meses completos de la modalidad.
- El vencimiento será exclusivo en el primer día de un mes, con calendario `Europe/Madrid`.
- La activación efectiva comienza al confirmar, sin acceso a beneficios antes de ese momento. Para el importe informativo se cuenta completo el día local de confirmación, sin días anteriores.
- Si la membresía sigue activa al confirmar la renovación, se añadirán meses completos al vencimiento vigente por el precio total de la modalidad, sin tramo proporcional adicional. Si ya expiró, se aplicarán las reglas de activación inicial.
- Cuando corresponda, el importe proporcional utilizará los días facturables del primer mes sobre sus días naturales y el equivalente mensual, más los meses completos incluidos. El cálculo será decimal, sin redondeos monetarios intermedios; solo el resultado final se redondeará a dos decimales, conforme a API-26.
- No se producirán pagos reales.

Esta consulta no creará ni modificará solicitudes, no constituirá aceptación de condiciones, no concederá beneficios ni modificará la vigencia. El cálculo mostrado no es un importe definitivo de una confirmación futura: esta dependerá de las condiciones aceptadas y de la situación real al confirmar.

El versionado, la aceptación y el recálculo de solicitudes pendientes se concretan en API-97/API-98, respetando los campos definidos en `membership_requests`. Un cambio de mes conserva la solicitud y exige recálculo y nueva aceptación antes de confirmar, sin convertir este GET en esa actualización o aceptación. API-95 define los nombres y la estructura JSON de las condiciones estimadas.

### API-93 · Seguridad y límites de las consultas

API-88 será pública. API-90 y API-92 exigirán sesión válida y cuenta activa, con autorización efectiva del backend según R02 y AT-09. La ausencia de autenticación válida en las consultas privadas producirá `401 Unauthorized`.

Los parámetros de consulta inválidos producirán `400 Bad Request`. Se rechazarán parámetros desconocidos o duplicados conforme a las convenciones de API-B01, con validación de entradas mediante Zod según AT-08. Los errores utilizarán RFC 9457.

Las respuestas privadas utilizarán `Cache-Control: no-store`, manteniendo la protección de contexto de AT-14 y API-81. No se expondrán datos de membresía de otros usuarios. Las consultas GET no ejecutarán modificaciones funcionales; los cálculos utilizarán el calendario y los datos del servidor.

## API-B03.3 · Creación, modificación y nueva aceptación de solicitudes

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado concreta las condiciones informativas de API-92 y la solicitud pendiente de API-90/API-91. Se mantienen R03F01–R03F04, CU-09/CU-25, IF-15/IF-28 y los campos existentes de [4.1.3 del modelo](../05_modelo_de_datos.md#413-membership_requests). La envoltura de la membresía y sus periodos se concreta en API-108/API-109, sin exponer un historial adicional.

### API-94 · Recurso de solicitudes de membresía

Se confirma el recurso `/api/v1/membership-requests`, distinto de las consultas de membresía propia y cálculo informativo de API-90 y API-92. Cada solicitud representa una petición de activación o renovación que requiere confirmación administrativa.

La identidad del solicitante procederá de la sesión autenticada y cada solicitud pertenecerá a un único usuario. Podrán conservarse varias solicitudes `confirmed` históricas, pero como máximo una `pending` por usuario. Las confirmadas no podrán modificarse.

Crear o modificar una solicitud no creará una membresía, no modificará periodos confirmados ni concederá beneficios. No se incorporan eliminación, cancelación, rechazo administrativo ni estados adicionales. Las operaciones confirmadas de este apartado son POST de creación y PATCH de modificación o nueva aceptación; el recurso no implica nuevos endpoints de consulta individual.

### API-95 · Representación de las condiciones informativas

La respuesta `200 OK` de `GET /api/v1/memberships/me/quote?plan=semiannual`, definida en API-92, será un objeto directo con estas propiedades obligatorias y no nulas:

| Propiedad | Tipo y significado |
| --- | --- |
| `plan` | string con uno de los cuatro códigos de API-89 |
| `months` | entero JSON con la duración de esa modalidad |
| `totalPriceEur` | string decimal de dos posiciones con su tarifa total |
| `monthlyPriceEur` | string decimal de dos posiciones con su equivalente mensual |
| `referenceDate` | fecha local de referencia del cálculo, `YYYY-MM-DD` |
| `endDate` | fecha exclusiva de finalización estimada, `YYYY-MM-DD` |
| `estimatedAmountEur` | string decimal de dos posiciones con el importe informativo estimado |

Se aplican API-24, API-26 y los dominios de modalidad y duración del modelo. Las fechas y cantidades son resultados calculados por el servidor, no parámetros de autoridad elegidos por React. El cálculo distingue los tres contextos de API-92 sin añadir un estado persistente ni un campo de contexto adicional.

**Ejemplo JSON ilustrativo**, conforme a las condiciones semestrales del 15/10/2026 de `01`; no es una respuesta obtenida por ejecución:

```json
{
  "plan": "semiannual",
  "months": 6,
  "totalPriceEur": "48.00",
  "monthlyPriceEur": "8.00",
  "referenceDate": "2026-10-15",
  "endDate": "2027-04-01",
  "estimatedAmountEur": "44.39"
}
```

Este GET no crea solicitudes ni versiones persistidas, no registra aceptación, no modifica periodos ni concede beneficios. Tampoco fija un importe contractual definitivo. Una confirmación posterior dentro del mismo mes puede reducir los días facturables: se conserva el caso de solicitud el 15/10/2026 y confirmación el 16/10/2026 de [1.3 de contexto](../01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), sin exigir nueva aceptación por esa diferencia ordinaria. La estimación mostrada y el importe posteriormente confirmado son hechos distintos.

### API-96 · Creación de una solicitud

`POST /api/v1/membership-requests` estará disponible para usuarios autenticados con cuenta activa y aplicará CSRF conforme a API-55.

El cuerpo JSON será estricto y contendrá exactamente:

| Propiedad | Contenido obligatorio |
| --- | --- |
| `plan` | Código de modalidad de API-89 |
| `acceptedConditions` | Objeto estricto con `months`, `totalPriceEur`, `monthlyPriceEur`, `referenceDate`, `endDate` y `estimatedAmountEur` mostrados al usuario, con los tipos y valores no nulos de API-95 |

`plan` se envía una sola vez; junto con las seis propiedades de `acceptedConditions` identifica las condiciones mostradas. El envío representa la solicitud y la aceptación expresa de esas condiciones, no una mera selección de modalidad. No se permite una solicitud inicial sin aceptación ni se añade un indicador que permita omitirla.

**Ejemplo ilustrativo del cuerpo**, correspondiente al cálculo anterior:

```json
{
  "plan": "semiannual",
  "acceptedConditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  }
}
```

El frontend transmite los valores que el usuario ha visto y aceptado únicamente como evidencia que debe comprobar el servidor. No fija precios, fechas o estados por autoridad propia; se conserva API-89. No se introducen tokens de contratación, identificadores temporales persistidos ni servicios externos.

El backend realizará la operación transaccionalmente:

1. Identificar al usuario mediante la sesión y comprobar la cuenta activa.
2. Comprobar que no exista otra solicitud pendiente, conservando además la garantía concurrente del índice único parcial del modelo.
3. Validar la modalidad y la estructura y tipos de las condiciones recibidas.
4. Recalcular las condiciones aplicables con los datos y el calendario del servidor.
5. Comprobar que las condiciones aceptadas coinciden con las que corresponde ofrecer en ese momento; una discrepancia producirá `409 Conflict`, sin crear la solicitud.
6. Registrar la misma información calculada por el servidor: solicitud `pending`, modalidad, tarifas históricas, versión positiva de condiciones, versión aceptada coincidente, aceptación y fechas pertinentes. El servidor asignará `mrq_requested_at`, `mrq_accepted_at` y la referencia local correspondiente; no aceptará esos hechos como instantes impuestos por el cliente.
7. Devolver `201 Created` con `PendingMembershipRequest` de API-99.

La creación no añade autenticación adicional ni ejecuta confirmación administrativa automática, cobro o asignación de beneficios. `Location` solo se utilizará cuando exista una URI individual de consulta realmente definida; este apartado no define otra operación para justificar esa cabecera.

### API-97 · Modificación de una solicitud pendiente

`PATCH /api/v1/membership-requests/{id}` permitirá al titular cambiar la modalidad o aceptar nuevamente las condiciones de su solicitud mientras continúe `pending`. Exigirá sesión autenticada, cuenta activa y CSRF; el identificador seguirá API-19 y se comprobarán titularidad y estado desde el backend.

El cuerpo será estricto y exigirá conjuntamente `plan`, `acceptedConditions` con el mismo esquema de API-96 y `conditionsVersion`, entero JSON positivo con la versión actual que el cliente leyó en la solicitud. Este último valor es una precondición de actualización, no una versión aceptada ni un contador que el cliente pueda asignar al registro.

**Ejemplo ilustrativo independiente:** el titular de una solicitud cuya versión actual es 2 elige la modalidad semestral y acepta las condiciones mostradas el 15/10/2026. No representa la ejecución posterior del POST anterior.

```json
{
  "plan": "semiannual",
  "conditionsVersion": 2,
  "acceptedConditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  }
}
```

Se reutilizará la misma fila e identificador de `membership_requests`, sin crear otra solicitud. Dentro de la operación transaccional se comprobará la versión recibida, se recalcularán y compararán las condiciones ofrecidas y aceptadas y se actualizarán los datos pertinentes del modelo. Cada PATCH aceptado recalcula condiciones y avanza su versión a un valor posterior; el servidor registra la aceptación de esa nueva versión, su instante y la referencia de la nueva aceptación. `mrq_conditions_updated_at` no será posterior a la aceptación de la versión vigente. Esto permite que una petición con la versión anterior no sobrescriba otra aceptación más reciente, también al aceptar nuevamente la misma modalidad.

El resultado correcto será `200 OK` con la representación actualizada de API-99. Al completar correctamente el POST o PATCH, la versión aceptada coincidirá con la vigente y las condiciones recién aceptadas no requerirán nueva aceptación en ese momento; un cambio posterior podrá invalidarlas conforme a API-98.

No se permitirá modificar directamente identificadores de usuario, estado, confirmador, fecha de confirmación, importe definitivo o periodos de membresía. Las propiedades desconocidas se rechazarán también dentro de `acceptedConditions`. Las solicitudes confirmadas conservarán sus condiciones históricas y no serán editables.

### API-98 · Nueva aceptación de condiciones

Se utilizará el mismo PATCH de API-97 y se conservará siempre el identificador de la solicitud pendiente. La lectura informativa de API-92 seguirá sin alterar el estado persistido; el versionado y la aceptación se gestionarán al actualizar la solicitud y se validarán después al confirmar administrativamente.

| Situación | Tratamiento confirmado |
| --- | --- |
| Cambio de mes natural en `Europe/Madrid` desde la solicitud o última aceptación | Las condiciones anteriores dejan de ser confirmables. El servidor calcula las del nuevo mes, el usuario las ve y acepta expresamente mediante PATCH y esa aceptación establece la nueva referencia local. Otro cambio de mes exige repetir el procedimiento. |
| Membresía activa al solicitar renovación que expira antes de confirmar | Se aplican las reglas existentes de renovación expirada. Si cambian las condiciones económicas o el periodo ofrecidos y aceptados, la misma solicitud continúa pendiente y requiere nuevas condiciones y aceptación antes de confirmar, aunque sea dentro del mismo mes. |
| Reducción ordinaria de días facturables por confirmar más tarde dentro del mismo mes | No exige por sí sola nueva aceptación ni sustituye la referencia aceptada. Se conservan las reglas y los ejemplos de `01`, incluido el paso del 15/10/2026 al 16/10/2026. |

La expiración indicada no introduce otro estado de solicitud ni cambia la regla funcional de renovación expirada de R03F03. La administración no podrá confirmar condiciones económicas o periodos distintos de los ofrecidos y aceptados; se distingue esa alteración de la variación ordinaria prevista del importe al confirmar.

Se conserva la semántica existente de [5.1.3](../05_modelo_de_datos.md#513-membership_requests) y [5.3.2 del modelo](../05_modelo_de_datos.md#532-membresías-y-solicitudes):

| Campo persistido existente | Uso en esta definición |
| --- | --- |
| `mrq_conditions_version` | Versión positiva de las condiciones vigentes, avanzando al recalcular mediante una actualización aceptada |
| `mrq_accepted_version` | Versión aceptada; no puede superar la vigente y debe corresponder a las condiciones vigentes al confirmar |
| `mrq_conditions_updated_at` | Instante del recálculo persistido, no de una lectura GET |
| `mrq_accepted_at` | Instante servidor de aceptación expresa, vinculado a la versión aceptada |
| `mrq_reference_date` | Referencia local de solicitud inicial o nueva aceptación, conforme al calendario funcional |
| `mrq_estimated_amount_eur` | Importe informativo estimado mostrado y aceptado; no tiene que coincidir con el importe posteriormente confirmado |

La versión y el instante de aceptación estarán ambos presentes o ambos ausentes según el modelo. Durante la espera pueden quedar temporalmente desactualizados: conservarlos no habilita para confirmar condiciones distintas. Se exige aceptación vigente del mes local de confirmación; compartir un número de versión no basta si cambió el mes o se alteraron las condiciones por la expiración descrita.

API-103–API-106 concretan la comprobación administrativa y confirmación transaccional; API-115–API-121, las garantías de coordinación concurrente y créditos, con implementación y validación técnica pendientes. No se añaden columnas, tablas ni estados para representar estas circunstancias.

### API-99 · Representación de una solicitud

`PendingMembershipRequest` será el objeto común de las respuestas correctas de POST y PATCH. Todas sus propiedades estarán presentes; las ausencias expresamente admitidas utilizarán `null` conforme a API-11.

| Propiedad | Tipo y origen o significado |
| --- | --- |
| `id` | string decimal BIGINT de `mrq_id`, según API-05 |
| `plan` | Código de `mrq_plan`, según API-89 |
| `status` | `"pending"`, de `mrq_status`; esta representación no amplía el dominio persistido |
| `requestedAt` | Instante de `mrq_requested_at`, según API-25 |
| `conditionsVersion` | Entero JSON positivo de `mrq_conditions_version` |
| `acceptedVersion` | Entero JSON positivo de `mrq_accepted_version` o null |
| `conditionsUpdatedAt` | Instante de `mrq_conditions_updated_at` o null |
| `acceptedAt` | Instante de `mrq_accepted_at` o null |
| `conditions` | Objeto con los seis datos de condiciones persistidos que se detallan a continuación |
| `requiresAcceptance` | boolean derivado de versiones, aceptación, calendario y situación de membresía; no es una columna nueva |

El objeto `conditions` contendrá exactamente:

| Propiedad | Origen y tipo |
| --- | --- |
| `months` | Entero JSON de `mrq_plan_months` |
| `totalPriceEur` | string decimal de dos posiciones de `mrq_plan_price_eur` |
| `monthlyPriceEur` | string decimal de dos posiciones de `mrq_monthly_price_eur` |
| `referenceDate` | Fecha `YYYY-MM-DD` de `mrq_reference_date` o null |
| `endDate` | Fecha `YYYY-MM-DD` de `mrq_end_date` o null |
| `estimatedAmountEur` | string decimal de dos posiciones de `mrq_estimated_amount_eur` o null |

Las tarifas y duración se corresponden con la modalidad; fechas e instantes respetan API-24/API-25 y los importes API-26. Se preserva la nulabilidad del modelo para solicitudes pendientes. Las respuestas de una creación o actualización aceptada llevan sus condiciones y aceptación completas; la nulabilidad permite representar las ausencias admitidas por el modelo, no crear solicitudes iniciales sin aceptación.

**Ejemplo JSON ilustrativo de creación**, con datos ficticios, no persistidos ni obtenidos mediante ejecución:

```json
{
  "id": "40",
  "plan": "semiannual",
  "status": "pending",
  "requestedAt": "2026-10-15T08:00:00Z",
  "conditionsVersion": 1,
  "acceptedVersion": 1,
  "conditionsUpdatedAt": null,
  "acceptedAt": "2026-10-15T08:00:00Z",
  "conditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  },
  "requiresAcceptance": false
}
```

`requiresAcceptance` será verdadero si falta aceptación vigente, si la versión aceptada no corresponde a las condiciones vigentes, si cambió el mes local o si la expiración durante una renovación pendiente altera las condiciones económicas o el periodo aceptados. No se determinará por la mera diferencia entre la estimación persistida y el importe resultante de confirmar días después dentro del mismo mes: esa variación ordinaria no exige nueva aceptación.

Esta representación se reutilizará bajo la propiedad `pendingRequest` de la consulta propia de API-90/API-91; si no existe solicitud pendiente, esa propiedad será `null`. Los datos de `conditions` son los persistidos de la solicitud, que pueden estar desactualizados y acompañados de `requiresAcceptance: true`; no se sustituyen silenciosamente por una nueva estimación durante GET. API-95 proporciona las condiciones que se podrán mostrar para una nueva aceptación, sin persistirlas. La representación de la membresía y los periodos se concreta en API-108/API-109, sin exponer un historial adicional.

No se expondrán datos personales innecesarios, contraseñas, tokens ni identificadores de sesión, ni el confirmador o importes definitivos ajenos a esta representación pendiente.

### API-100 · Errores, autorización y concurrencia

Todas las mutaciones exigirán sesión válida, cuenta activa y protección CSRF de API-55. Se mantienen validación estricta con Zod, RFC 9457, `Cache-Control: no-store` para estas respuestas privadas y las convenciones de API-B01.

| Situación | Respuesta |
| --- | --- |
| Sin autenticación válida | `401 Unauthorized` |
| Rechazo CSRF u otro acceso no autorizado | `403 Forbidden`, con tratamiento seguro y sin revelar secretos |
| Solicitud inexistente o no accesible para el titular | `404 Not Found`, sin revelar datos de otros usuarios |
| Identificador de ruta o parámetros de consulta inválidos | `400 Bad Request`, según API-19/API-38 |
| Cuerpo JSON interpretable pero inválido | `422 Unprocessable Content`; incluye propiedades desconocidas y tipos incorrectos |
| Segunda solicitud pendiente, solicitud ya confirmada, versión obsoleta o condiciones aceptadas distintas de las aplicables | `409 Conflict` |

Se conserva el `400` de API-22 para JSON malformado, distinto de un cuerpo interpretable que incumple el esquema. Para recursos ajenos se aplica el `404` específico de la tabla; la regla general de `403` no permite revelar su existencia.

La operación transaccional revalidará identidad, titularidad, estado, versión y condiciones relevantes. El control previo de una solicitud pendiente se complementará con el índice único parcial de [5.3.2 del modelo](../05_modelo_de_datos.md#532-membresías-y-solicitudes): dos creaciones simultáneas no podrán generar dos solicitudes pendientes. Las modificaciones y confirmaciones de una misma solicitud deberán coordinarse conforme a AT-21 y [5.4.1 del modelo](../05_modelo_de_datos.md#541-confirmación-de-membresías), sin resultados contradictorios ni sobrescritura de una aceptación más reciente por una versión obsoleta. Las garantías de coordinación se concretan en API-116/API-117; el protocolo global y los bloqueos concretos requieren implementación y validación según AT-21, sin confirmar un protocolo SQL adicional.

Un conflicto no aplicará parcialmente la mutación ni registrará una aceptación que no corresponda. El frontend podrá recuperar la solicitud y su versión mediante la consulta propia ya definida de API-90, consultar condiciones actualizadas con API-92/API-95 y ofrecer una nueva acción expresa. No se añade un GET individual de solicitudes para esa recuperación ni se repetirán automáticamente mutaciones sensibles de resultado incierto, conforme a AT-14, AT-19 y AT-21.

El protocolo de confirmación administrativa se define en API-103–API-106. Se conservan las dependencias con API-B04 y los límites funcionales: sin pagos, estados nuevos, cancelación de solicitudes ni cambios en el modelo relacional.

## API-B03.4 · Consulta administrativa y confirmación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-101–API-107 concretan la consulta y confirmación administrativa de R03F02/R03F03, CU-25 e IF-28. Resuelven las remisiones al protocolo administrativo pendientes en API-98 y API-100; se conservan aquellas decisiones y las dependencias posteriores de coordinación, implementación y verificación.

### API-101 · Listado administrativo de solicitudes

`GET /api/v1/admin/membership-requests` será exclusivo de `general_administrator` autenticado y con cuenta activa. Devolverá únicamente las solicitudes `pending`, sin alterar solicitudes, versiones ni condiciones.

La respuesta será `200 OK` con `items` y `pagination` según API-41 y API-42. Solo se admitirán `page` y `pageSize`: valores predeterminados `1` y `20`, respectivamente, y tamaño máximo `100`. No habrá filtros, búsqueda ni ordenación configurable. El orden será `mrq_requested_at` ascendente y, como desempate estable, `mrq_id` ascendente. Una página válida sin resultados devolverá `items: []` y metadatos de paginación válidos.

### API-102 · Representación administrativa de solicitudes

Cada elemento de `items` incluirá todas las propiedades y nulabilidad de `PendingMembershipRequest` de API-99, incluida `conditionsUpdatedAt`, y añadirá exactamente `applicant` y `membership`:

| Propiedad | Contenido |
| --- | --- |
| `applicant.id` | Identificador del usuario, string decimal según API-05 |
| `applicant.name` | Nombre del solicitante |
| `applicant.lastName` | Apellidos del solicitante |
| `applicant.email` | Correo electrónico del solicitante |

El objeto `applicant` contendrá únicamente esos cuatro campos y se expondrá solo en esta consulta administrativa autorizada. No se añadirá un detalle administrativo independiente ni se expondrán datos personales adicionales en consultas públicas.

**Ampliación confirmada en API-B13, 03/11/2026:** `membership` será `null` si no existe ninguna membresía confirmada; en otro caso reutilizará exactamente el objeto interno de [API-108](#api-108--representación-de-la-membresía-propia): `id`, `active`, `currentPeriod` y `latestPeriod`, con los tipos y nulabilidad de API-108/API-109. No incluye `pendingRequest`, porque la solicitud es el recurso principal, ni el historial completo de periodos. `active` y el periodo actual se derivan según API-110 con los datos confirmados y el instante de consulta.

Este contexto permite revisar en CU-25 e IF-28 una primera activación (`membership: null`), una renovación activa (`active: true`), una expirada (`active: false`, `currentPeriod: null`) o una cobertura con renovación futura confirmada (`latestPeriod` distinto del actual). Es informativo: API-103–API-106 revalidan condiciones, vigencia y permisos al confirmar. La ampliación se limita al listado administrativo autorizado; conserva API-99, las respuestas personales y sus permisos.

`requiresAcceptance` se derivará del estado actual del servidor conforme a API-98 y API-99. Las solicitudes con aceptación desactualizada por cambio de mes o por expiración de una renovación que altere las condiciones seguirán en el listado como pendientes, pero no podrán confirmarse válidamente. IF-28 podrá mostrar la información y comunicar la disponibilidad o el rechazo de la confirmación sin nuevas pantallas.

### API-103 · Confirmación administrativa

`POST /api/v1/admin/membership-requests/{id}/confirm` exigirá `general_administrator` autenticado, cuenta activa y protección CSRF. El identificador seguirá API-19. El cuerpo JSON contendrá exactamente un entero JSON positivo `conditionsVersion`:

```json
{
  "conditionsVersion": 2
}
```

Es la versión revisada por el administrador y una precondición que debe coincidir con la versión actual; no la asigna el cliente ni sustituye la aceptación del solicitante. Se rechazarán propiedades desconocidas. El administrador no aportará como autoridad modalidad, precio, fechas, importe definitivo, créditos, identificadores de membresía o periodo ni estado: el backend los obtendrá de la solicitud, su titular y las reglas aplicables.

La confirmación correcta devolverá `200 OK` con API-105. No habrá confirmación automática, pagos reales ni procesamiento de cobros.

### API-104 · Comprobaciones finales de confirmación

Al ejecutar la operación se releerán y verificarán, con los datos actuales y la coordinación transaccional de AT-21, sin confiar únicamente en el estado mostrado por React:

1. Administrador autenticado, activo y autorizado; solicitud existente y todavía `pending`; y cuenta titular existente y activa.
2. Modalidad y condiciones persistidas válidas; `conditionsVersion` recibido igual a la versión vigente y `mrq_accepted_version` correspondiente a ella.
3. Aceptación válida para el mes local de confirmación en `Europe/Madrid` y ausencia de una expiración durante la renovación pendiente que exija nuevas condiciones y aceptación según API-98.
4. Calendario e importe conformes a R03, CU-25 y [1.3 de contexto](../01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), y posibilidad de completar la operación sin duplicar periodos, créditos o registros funcionales obligatorios.

En una primera activación, el inicio será la fecha local de confirmación y se conservará el instante exacto; ese día contará completo y no se incluirán días anteriores. El fin exclusivo será el primer día de un mes, determinado por modalidad y referencia aceptada. Una renovación activa añadirá meses completos desde el fin exclusivo vigente, sin perder cobertura, por el precio total de la modalidad y sin tramo proporcional adicional. Una renovación expirada aplicará las reglas de primera activación desde la confirmación, conservando la misma membresía y su historial; si cambiaron las condiciones ofrecidas y aceptadas exigirá nueva aceptación válida.

La reducción ordinaria de días facturables al confirmar más tarde dentro del mismo mes no exige por sí sola nueva aceptación: el importe definitivo no tiene que coincidir con la estimación aceptada. Las fórmulas y ejemplos se conservan en la fuente enlazada.

### API-105 · Resultado de la confirmación

La respuesta `200 OK` contendrá un objeto JSON mínimo correspondiente a la operación confirmada completamente:

| Propiedad | Tipo y significado |
| --- | --- |
| `requestId` | string decimal: solicitud confirmada, según API-05 |
| `membershipId` | string decimal: membresía correspondiente, según API-05 |
| `periodId` | string decimal: nuevo periodo, según API-05 |
| `plan` | Código de modalidad confirmada, según API-89 |
| `startDate` | Fecha inicial inclusiva `YYYY-MM-DD`, según API-24 |
| `endDate` | Fecha final exclusiva `YYYY-MM-DD`, según API-24 |
| `confirmedAmountEur` | Importe informativo definitivo, string decimal de dos posiciones según API-26 |
| `creditsAssigned` | Entero JSON no negativo: créditos asignados inmediatamente por esta operación, según API-27 |

`creditsAssigned` podrá ser cero, por ejemplo al ampliar anticipadamente solo meses posteriores. No representa el saldo o total histórico ni anticipa asignaciones futuras. El resumen no incluirá el historial de movimientos ni datos personales innecesarios; no se añade otro endpoint para consultarlo. No se enviará éxito si falla alguno de los efectos obligatorios.

### API-106 · Atomicidad, errores y concurrencia

La confirmación coordinará en una transacción la actualización de `membership_requests` a `confirmed`, la creación de `memberships` en la primera activación, la inserción de `membership_periods`, las asignaciones inmediatas de créditos y, cuando proceda, saldo y movimientos, junto con el registro funcional obligatorio de R12. Todos los efectos se confirmarán conjuntamente o se revertirán por completo.

Se respetarán una membresía como máximo por usuario; una solicitud confirmada por periodo y un único periodo por solicitud confirmada; titularidad coincidente; periodos sin solapamiento; asignaciones sin duplicados; conservación histórica de tarifas, versiones, aceptación e importes; y ausencia de membresías o periodos incompletos tras confirmar. Dos confirmaciones simultáneas de la misma solicitud no podrán generar dos periodos ni repetir créditos. Si un PATCH modifica la solicitud durante la revisión, la versión anterior no servirá para confirmarla. Las comprobaciones y bloqueos deberán conservar su validez frente a operaciones concurrentes; API-116 conserva el orden global propuesto y la validación pendiente del mecanismo SQL y de los bloqueos concretos conforme a AT-21.

Los errores seguirán API-B01 y RFC 9457:

| Situación | Respuesta |
| --- | --- |
| Sin autenticación válida | `401 Unauthorized` |
| Rol insuficiente o rechazo CSRF | `403 Forbidden` |
| Solicitud inexistente | `404 Not Found` |
| Identificador inválido o JSON malformado | `400 Bad Request`, según API-19 y API-22 |
| JSON interpretable que incumple el esquema | `422 Unprocessable Content` |
| Solicitud ya confirmada, versión obsoleta, aceptación no vigente o conflicto con las condiciones | `409 Conflict` |

El rechazo por condiciones desactualizadas conservará la solicitud pendiente y no concederá parcialmente beneficios, créditos ni periodos. No se reintentará automáticamente una mutación sensible de resultado incierto. Las respuestas administrativas privadas utilizarán `Cache-Control: no-store`.

### API-107 · Límites y dependencias del apartado

Estas decisiones definen las operaciones administrativas, su autorización, representación y comportamiento funcional. API-B03.5 concreta periodos, renovaciones, vigencia y caducidad. API-115–API-121 concretan integridad, coordinación concurrente y garantías transaccionales. API-B04 define créditos, saldos y movimientos y API-B12 las consultas de trazabilidad funcional; su implementación y pruebas permanecen pendientes.

No se incorporan pagos, renovaciones automáticas, rechazo, cancelación o eliminación de solicitudes, estados distintos de `pending` y `confirmed`, detalle administrativo independiente, cambio de modalidad al confirmar ni nuevas tablas o columnas.

## API-B03.5 · Cálculo de periodos, renovaciones y caducidad

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-108–API-114 completan la representación de API-90/API-91 y concretan las reglas ya confirmadas en [1.3 de contexto](../01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), R03, CU-09/CU-25 y [5.3.3 del modelo](../05_modelo_de_datos.md#533-periodos-y-propuesta-de-exclusión-temporal). No modifican sus tarifas, calendarios ni condiciones de aceptación.

### API-108 · Representación de la membresía propia

La respuesta `200 OK` de `GET /api/v1/memberships/me` contendrá exactamente dos propiedades principales:

| Propiedad | Tipo y significado |
| --- | --- |
| `membership` | Objeto de la membresía confirmada, o `null` si todavía no existe |
| `pendingRequest` | `PendingMembershipRequest` de API-99 cuando exista una solicitud pendiente; `null` en otro caso |

Cuando `membership` no sea `null`, contendrá exactamente:

| Propiedad | Tipo y significado |
| --- | --- |
| `id` | Identificador BIGINT como string decimal, según API-05 |
| `active` | boolean calculado por el backend según la cobertura real de API-110 |
| `currentPeriod` | `MembershipPeriod` vigente al consultar, o `null` |
| `latestPeriod` | `MembershipPeriod` confirmado con fin más tardío, según API-109 |

Sin membresía ni solicitud ambas propiedades principales serán `null`; una primera solicitud pendiente informará solo `pendingRequest`. Una membresía activa tendrá `active: true`; una expirada tendrá `active: false` y `currentPeriod: null`. Tanto una activa como una expirada pueden coexistir con una solicitud pendiente. Si hay una renovación anticipada confirmada, `currentPeriod` y `latestPeriod` pueden ser distintos. Una solicitud pendiente nunca concede beneficios ni modifica los periodos confirmados.

La consulta seguirá siendo privada, requerirá autenticación y cuenta activa, y utilizará `Cache-Control: no-store`, conforme a API-90 y API-93. No se almacenará un estado de vigencia ni una modalidad actual independiente de los periodos.

### API-109 · Representación de periodos

`MembershipPeriod` procederá de `membership_periods` y contendrá exactamente:

| Propiedad | Tipo y origen o significado |
| --- | --- |
| `id` | `mpe_id` como string decimal BIGINT, según API-05 |
| `plan` | `mpe_plan`, código confirmado de API-89 |
| `startDate` | `mpe_start_date`, fecha inicial inclusiva `YYYY-MM-DD`, según API-24 |
| `endDate` | `mpe_end_date`, fecha final exclusiva `YYYY-MM-DD`, según API-24 |

`currentPeriod` es el periodo confirmado que cubre el momento de consulta según API-110. `latestPeriod` es el de vencimiento más tardío: puede coincidir con el actual, ser una renovación futura consecutiva o conservar el último de una membresía expirada; no implica necesariamente vigencia. El modelo exige periodos sin solapamiento para una misma membresía; la materialización y prueba de la exclusión física permanecen pendientes. La consulta no devuelve automáticamente todo el historial ni añade un endpoint de historial.

Ejemplo JSON ilustrativo, no obtenido mediante ejecución, para una consulta en noviembre de 2026 tras confirmar anticipadamente una renovación:

```json
{
  "membership": {
    "id": "12",
    "active": true,
    "currentPeriod": {
      "id": "31",
      "plan": "monthly",
      "startDate": "2026-11-05",
      "endDate": "2026-12-01"
    },
    "latestPeriod": {
      "id": "32",
      "plan": "quarterly",
      "startDate": "2026-12-01",
      "endDate": "2027-03-01"
    }
  },
  "pendingRequest": null
}
```

### API-110 · Determinación de la vigencia

El backend calculará `active` a partir de la cobertura confirmada en `Europe/Madrid`, con intervalo de fechas `[startDate, endDate)`: inicio inclusivo y fin exclusivo, siempre el primer día de un mes. Los cambios de horario no alteran las fechas civiles. No se concederán beneficios antes del instante efectivo de la primera confirmación administrativa, aunque su día local cuente completo para importes y créditos.

Al finalizar un periodo cesará su cobertura; si otro comienza exactamente en ese fin exclusivo, la cobertura continuará sin interrupción. La expiración se calculará sin modificación administrativa ni tarea programada. El backend comprobará también la vigencia al autorizar cada operación que la requiera, sin confiar exclusivamente en una respuesta anterior de React. Una solicitud `pending` no altera la cobertura.

### API-111 · Primera activación

La confirmación de API-103–API-106 crea la única membresía del usuario y su primer periodo, vinculado a la solicitud confirmada. El inicio efectivo será la fecha local de confirmación y se conservará su instante exacto; modalidad y referencia aceptada determinarán el vencimiento. El día de confirmación contará completo para importes y créditos, sin días anteriores ni beneficios previos a la confirmación.

Se conservan las reglas de contratación de los días 1–15 y desde el 16 y los ejemplos de octubre de 2026 de [1.3 de contexto](../01_contexto_y_alcance.md#13-registro-y-membresía-caferacer), R03 y CU-25. Los efectos de créditos y trazabilidad se coordinarán según API-106 y el modelo; no se crea otra operación HTTP.

### API-112 · Renovación anticipada

Si al confirmar continúa activa la membresía, se conservará esta y se añadirá un nuevo periodo desde el vencimiento de la cobertura previamente confirmada, incluso cuando ya existan varios periodos consecutivos. Se incorporarán los meses completos de la modalidad seleccionada, por su precio total y sin tramo proporcional adicional; no se perderán días pendientes ni se solaparán periodos.

Los periodos históricos y su modalidad no se modifican ni se amplían físicamente y no se crea otra membresía. El nuevo inicio puede ser futuro: entonces `currentPeriod` seguirá siendo el vigente y `latestPeriod` el nuevo periodo confirmado. No se asignarán automáticamente créditos de meses futuros antes de que corresponda según R04; sus garantías de coordinación se concretan en API-118/API-119 y los contratos completos de créditos quedan en API-B04.

### API-113 · Renovación de membresía expirada

Se reutilizará la membresía existente y se creará un nuevo periodo desde la fecha local de confirmación, con vencimiento calculado como en la primera activación. No se recuperará retroactivamente el tiempo sin cobertura ni se facturarán o acreditarán días anteriores; se conservarán los periodos y el historial. La modalidad podrá diferir de la anterior.

Según API-98, el cambio del mes local desde la última aceptación exige una nueva aceptación; también la exige la expiración durante una renovación pendiente si altera las condiciones económicas o el periodo ofrecidos y aceptados. La reducción ordinaria del importe definitivo por confirmar más tarde dentro del mismo mes no la exige por sí sola. No se añaden estados persistentes de reactivación ni entidades.

### API-114 · Caducidad y conservación de derechos

Al expirar se conservarán la cuenta activa, salvo desactivación administrativa independiente, los datos personales, la membresía y sus periodos, el historial, el saldo acumulado y las reservas anteriores. Las reservas exclusivas confirmadas válidamente mientras estaba activa no se cancelarán automáticamente ni se devolverán créditos por la mera expiración. No podrán iniciarse nuevas operaciones que exijan membresía activa hasta recuperar esa condición.

La expiración no elimina datos. El backend aplicará API-110 junto con R02 y R03F05; los contratos de créditos, rutas, salidas y reservas quedan en API-B04, API-B06, API-B07 y API-B09.

**Verificaciones documentales previstas:** los escenarios se relacionan con las pruebas existentes de [R03F02](../03_requisitos_rftp.md#r03f02--activación-de-la-membresía), [R03F03](../03_requisitos_rftp.md#r03f03--renovación-de-la-membresía), [R03F04](../03_requisitos_rftp.md#r03f04--consulta-y-vigencia-de-la-membresía) y [R03F05](../03_requisitos_rftp.md#r03f05--aplicación-de-los-efectos-de-la-membresía):

| Escenario previsto | Referencias existentes |
| --- | --- |
| Inicio efectivo, fin exclusivo, ausencia de beneficios previos y solicitud pendiente | R03F02T01P01, R03F04T01P03/P05 y R03F05T01P03 |
| Continuidad de periodos consecutivos y renovación con distinta modalidad | R03F03T02P01–P05 y R03F04T01P01/P02/P05 |
| Renovación expirada y conservación de historial | R03F03T03P01–P03 y R03F05T02P03 |
| Confirmación en días distintos del mismo mes; cambio de mes y nueva aceptación | R03F02T01P08–P10 |
| Días 29, 30 y 31, febrero bisiesto y no bisiesto, y cambios de horario | R03F02T01P11/P12 y R03F04T01P05 |
| Conservación de cuenta, datos, saldo y reservas tras expirar | R03F05T02P01–P05 |

Son relaciones documentales con pruebas previstas, no pruebas de aplicación ejecutadas. Los ejemplos y la revisión documental conjunta se recogen en API-B03.7; las pruebas de aplicación permanecen pendientes.

## API-B03.6 · Integridad, concurrencia y coordinación con créditos

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

API-115–API-121 concretan las garantías de API-B03.3–API-B03.5 conforme a D03, R03, R04F02, R12 y [AT-21](../06_arquitectura.md#54-at-21--transacciones-concurrencia-e-idempotencia). Atienden las remisiones anteriores a este apartado, conservando la validación pendiente del protocolo global de bloqueos y de su implementación. No añaden operaciones HTTP ni desarrollan los contratos completos de créditos o auditoría.

### API-115 · Integridad de solicitudes, membresías y periodos

Tras cada operación confirmada se mantendrán las invariantes de [4.3.1](../05_modelo_de_datos.md#431-membresías-y-confirmación-de-solicitudes), [5.3.2](../05_modelo_de_datos.md#532-membresías-y-solicitudes) y [5.3.3 del modelo](../05_modelo_de_datos.md#533-periodos-y-propuesta-de-exclusión-temporal):

| Invariante | Responsabilidad documentada |
| --- | --- |
| Como máximo una membresía por usuario y una solicitud `pending` por usuario | Unicidad de `memberships.mbr_usr_id` e índice único parcial de solicitudes pendientes |
| Cada solicitud confirmada origina exactamente un periodo y cada periodo procede de una única solicitud confirmada | FK obligatoria y unicidad de `membership_periods.mpe_mrq_id` limitan las referencias y duplicados; el servicio transaccional comprueba el estado y la existencia del periodo requerido |
| Una solicitud pendiente no tiene periodo confirmado; solicitud, membresía y periodo corresponden al mismo usuario | Comprobaciones coordinadas entre tablas del servicio transaccional; las FK por sí solas no acreditan estas condiciones |
| Toda membresía creada tiene al menos un periodo confirmado | Creación conjunta de membresía y primer periodo; una unicidad no garantiza su existencia |
| Periodos sin solapamientos; se admiten periodos consecutivos con fin exclusivo e inicio inclusivo coincidentes | Restricciones de fechas y propuesta de exclusión temporal GiST con `btree_gist`; comprobación coordinada del servicio |
| Modalidades y estados válidos, fechas coherentes y condiciones históricas conservadas | Dominios y comprobaciones de fila del modelo, junto con selección de tarifas, validación de aceptación y protección de históricos por el servicio |

Se conservan esas restricciones documentadas sin añadir otras. La disponibilidad de `btree_gist`, la materialización de la exclusión temporal y sus pruebas siguen pendientes; no se atribuye a la propuesta una garantía ya ejecutada.

### API-116 · Coordinación transaccional de membresías

Se aplicará el aislamiento inicial `READ COMMITTED`, con una única conexión `pg` adquirida y compartida durante toda la transacción funcional, bloqueos explícitos de filas cuando corresponda y revalidación de identidad, titularidad, permisos, estados, versiones y condiciones después de adquirir los bloqueos necesarios. Los cambios obligatorios se confirmarán o revertirán conjuntamente, conforme a AT-21 y [5.4.1 del modelo](../05_modelo_de_datos.md#541-confirmación-de-membresías).

La confirmación coordinará solicitud pendiente, membresía existente o su creación, nuevo periodo, cuenta personal de créditos, movimientos y saldos correspondientes y registro funcional obligatorio. Esta enumeración de efectos no establece un orden de bloqueo.

Se conserva expresamente la [propuesta común de 5.4.11](../05_modelo_de_datos.md#5411-propuesta-común-de-orden-de-bloqueos-y-dependencias): establecimientos y usuarios; rutas y productos; solicitudes y membresías; eventos, salidas, bloques y reservas; cuentas de créditos; y archivos. Dentro de cada nivel, la propuesta ordena por tabla y PK ascendente, y las cuentas por `cac_id` ascendente. Solo afecta a las filas necesarias; los periodos se modifican tras coordinar su raíz y el registro común se inserta al final, antes de confirmar. El orden global sigue siendo una **propuesta técnica pendiente de validación**, no un protocolo adoptado definitivamente ni demostrado.

Se mantiene la garantía ya acordada de [4.3.3 del modelo](../05_modelo_de_datos.md#433-asignaciones-por-membresía): adquirir el bloqueo de la cuenta personal antes de consultar cobertura y acumulado de créditos, y mantenerlo hasta confirmar o revertir. Coordinar antes la raíz de membresía no autoriza a anticipar esas lecturas. El saldo también se releerá bajo bloqueo según [5.4.3](../05_modelo_de_datos.md#543-saldo-movimiento-y-concurrencia-en-una-cuenta). No se fijan instrucciones SQL ni niveles de bloqueo o aislamiento adicionales.

### API-117 · Conflictos entre operaciones simultáneas

Las operaciones volverán a comprobar el estado persistido bajo la coordinación correspondiente:

| Operaciones concurrentes | Garantía requerida |
| --- | --- |
| Dos creaciones de solicitudes pendientes del mismo usuario | No se crean dos solicitudes pendientes; la comprobación previa se complementa con el índice único parcial |
| Dos modificaciones de una solicitud | Una versión anterior no sobrescribe una aceptación posterior |
| Modificación y confirmación | No se confirman una versión obsoleta ni condiciones sin aceptación vigente |
| Dos confirmaciones administrativas | La solicitud solo origina un periodo y los créditos correspondientes una vez |
| Confirmación y operaciones de créditos relacionadas | Bloqueo de cuenta, lecturas actualizadas y coordinación de saldo, movimientos y acumulado impiden abonos duplicados o resultados inconsistentes |

Los conflictos funcionales se comunicarán mediante `409 Conflict`, según API-B01, API-100 y API-106. Por ejemplo, ante dos confirmaciones simultáneas de una misma solicitud, solo una podrá completarse válidamente; la otra reconocerá el estado ya confirmado y no generará nuevos efectos, sin presuponer cuál prevalece. Una operación revertida no quedará registrada como completada en la auditoría funcional. No se añaden mecanismos de idempotencia ni estados intermedios.

### API-118 · Coordinación de créditos por mes natural

Se conservan R04F02, [4.3.3](../05_modelo_de_datos.md#433-asignaciones-por-membresía) y [5.4.5 del modelo](../05_modelo_de_datos.md#545-asignaciones-mensuales-y-coordinación-con-reservas). Bajo el bloqueo de cuenta exigido por API-116, para cada usuario y mes natural se procederá a:

1. Identificar todos los periodos confirmados que aporten cobertura al mes.
2. Obtener la unión de sus días cubiertos dentro del mes, respetando inicio inclusivo y fin exclusivo y contando cada día una sola vez.
3. Calcular `1200 × días cubiertos / días naturales del mes`.
4. Redondear el total una sola vez al entero más cercano, con los medios hacia arriba.
5. Consultar los abonos por membresía ya registrados para ese usuario y mes, con independencia del periodo asociado a cada movimiento y del saldo disponible.
6. Restar esos abonos del total calculado y generar únicamente un abono adicional si la diferencia es positiva.

La base es de **1.200 créditos enteros por mes completamente cubierto**. Se conserva el ejemplo de octubre de 2026: del 16 al 31, ambos incluidos, corresponden 619 créditos. Consumos, ajustes y transferencias de otros tipos no forman parte del acumulado de asignaciones por membresía; tampoco se sumarán prorrateos redondeados de forma independiente.

La cobertura no se limita al periodo asociado a un movimiento. Ese periodo se elegirá entre los que aportan cobertura al mes, por mayor `mpe_start_date` y, a igualdad, menor `mpe_id`, según el criterio confirmado del modelo. No habrá unicidad por usuario–mes ni periodo–mes que impida varios abonos legítimos por ampliación. La prevención de duplicados corresponde al bloqueo de cuenta, la lectura actualizada del acumulado y la transacción, sin desarrollar aquí la consulta completa de movimientos de API-B04.

### API-119 · Asignaciones durante la confirmación

Se distinguen los efectos inmediatos de la confirmación:

| Situación | Tratamiento de créditos |
| --- | --- |
| Primera activación | Calcular la cobertura del mes local de confirmación y conceder inmediatamente el proporcional correspondiente, contando completo ese día y sin acreditar días anteriores |
| Renovación anticipada | Incorporar el nuevo periodo; si solo amplía meses futuros, no adelantar sus créditos y permitir `creditsAssigned: 0` |
| Renovación tras expirar | Calcular la nueva cobertura desde la confirmación, considerando lo ya asignado por membresía en ese mes y abonando solo la diferencia positiva |

Ampliar la cobertura de un mes ya acreditado no generará un segundo abono completo ni perderá la diferencia adicional procedente. No se registrarán movimientos ficticios de cero créditos. `creditsAssigned` conserva el significado de API-105: cantidad asignada inmediatamente por esta operación, sin representar el saldo total ni asignaciones futuras.

Los créditos de meses posteriores se asignarán cuando corresponda según R04. El proceso periódico y sus contratos quedan en API-B04; no se fija otro mecanismo técnico de ejecución.

### API-120 · Atomicidad de créditos y auditoría

Solicitud confirmada, membresía, periodo, cuenta personal, movimientos necesarios, saldo resultante y registro funcional obligatorio formarán parte de la misma transacción PostgreSQL. Si falla cualquier efecto obligatorio se revertirá la operación completa, conforme a API-106 y [R12F04](../03_requisitos_rftp.md#r12f04--integridad-y-protección-de-la-trazabilidad).

No podrán quedar confirmadas una solicitud sin periodo, una membresía nueva sin primer periodo, un periodo con asignación inmediata obligatoria omitida, un incremento de saldo sin su movimiento, un movimiento sin saldo consistente ni una operación sin su auditoría requerida. Tampoco persistirá una auditoría de operación completada si se revierte la transacción funcional.

La auditoría funcional persistida se distingue de los registros técnicos de diagnóstico de AT-20. Se reutilizan las definiciones del modelo sin duplicar tipos de operación ni movimientos; sus representaciones y endpoints completos corresponden a API-B04 y API-B12. Estas garantías siguen pendientes de implementación y pruebas reales.

### API-121 · Reintentos, duplicados y resultados ambiguos

Se mantiene la estrategia de AT-21:

| Situación | Tratamiento |
| --- | --- |
| Conflicto técnico transitorio | Podrá justificar reintentos controlados y limitados desde el backend, repitiendo la transacción completa con nuevas lecturas y validaciones; se contemplan `40001` y `40P01`, con límites y esperas concretos pendientes |
| Error de negocio | Devolver el error HTTP previsto, sin efectos parciales ni reintentos automáticos indiscriminados |
| Petición repetida o confirmación incierta | Consultar el estado persistido antes de repetir; utilizar identificador estable, estado y versiones de la solicitud cuando permitan reconocer con seguridad el resultado |

Una transacción revertida no tiene los efectos de una operación completada cuya respuesta HTTP se perdió. En este último caso, una solicitud ya confirmada no generará otro periodo ni créditos; intentar confirmarla de nuevo mantiene el `409 Conflict` acordado. No se promete recuperar automáticamente una respuesta anterior idéntica ni una garantía universal de ejecución exactamente una vez, ni se añaden tablas o tokens de idempotencia.

El cliente no repetirá automáticamente una mutación sensible de resultado incierto. El listado de solicitudes pendientes, por sí solo, no demuestra todos los resultados históricos de confirmación ni basta para decidir una repetición segura; no se añade un endpoint de recuperación.

**Límites y dependencias:** API-B04 conserva los contratos completos de créditos y la asignación periódica; API-B09, las reservas relacionadas; API-B12, la auditoría y sus consultas; y API-B03.7, los ejemplos HTTP, trazabilidad, escenarios y cierre documental. La validación del orden global, límites de reintentos y mecanismos concretos por operación, junto con implementación y pruebas reales de integridad y concurrencia, continúa pendiente conforme a AT-17 y AT-21. No se añaden infraestructura, bibliotecas, entidades, columnas, estados o endpoints ni se alteran calendarios o tarifas.

## API-B03.7 · Ejemplos HTTP, trazabilidad, verificación y cierre

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado revisa API-88–API-121 sin crear decisiones adicionales. Todos los ejemplos siguientes son ilustrativos: datos ficticios y respuestas construidas documentalmente, sin API ejecutada ni información persistida. `example.com`, las cookies y los tokens son referencias ficticias; no son credenciales válidas ni fijan el dominio pendiente de API-37. Se reutilizan `about:blank` y los errores existentes, sin nuevos tipos de problema.

### Ejemplos HTTP de membresías

Los ejemplos B03-01–B03-13 describen hitos ficticios de Nora Vega (usuario 60) y Bruno Lago (61), con sus propias sesiones y un administrador general activo. Las variantes B03-14–B03-18 señalan su contexto temporal. Las consultas privadas exigen cuenta activa; las mutaciones añaden CSRF. La obtención de sesión y token corresponde a API-B02. No se incluyen secretos, cabeceras Location sin recurso individual definido ni operaciones de detalle o historial adicionales.

#### Ejemplo B03-01 · Modalidades públicas

Consulta pública conforme a API-88/API-89; no requiere sesión.

Solicitud ilustrativa:

```http
GET /api/v1/membership-plans HTTP/1.1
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
      "code": "monthly",
      "months": 1,
      "totalPriceEur": "10.00",
      "monthlyPriceEur": "10.00"
    },
    {
      "code": "quarterly",
      "months": 3,
      "totalPriceEur": "27.00",
      "monthlyPriceEur": "9.00"
    },
    {
      "code": "semiannual",
      "months": 6,
      "totalPriceEur": "48.00",
      "monthlyPriceEur": "8.00"
    },
    {
      "code": "annual",
      "months": 12,
      "totalPriceEur": "84.00",
      "monthlyPriceEur": "7.00"
    }
  ]
}
```

#### Ejemplo B03-02 · Usuario sin membresía

Nora consulta antes de su primera solicitud, el 15/10/2026; las ausencias son una respuesta correcta de API-108.

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "membership": null,
  "pendingRequest": null
}
```

#### Ejemplo B03-03 · Condiciones informativas

El 15/10/2026 Nora consulta una primera activación semestral: 17/31 × 8 + 5 × 8 = 44,39 €. El GET no persiste versiones ni aceptación (API-95).

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me/quote?plan=semiannual HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "plan": "semiannual",
  "months": 6,
  "totalPriceEur": "48.00",
  "monthlyPriceEur": "8.00",
  "referenceDate": "2026-10-15",
  "endDate": "2027-04-01",
  "estimatedAmountEur": "44.39"
}
```

#### Ejemplo B03-04 · Creación con aceptación expresa

Nora acepta las condiciones anteriores el 15/10/2026. El servidor crea la solicitud 80, sin membresía ni beneficios (API-96/API-99). No se añade Location porque no hay una consulta individual de solicitudes definida.

Solicitud ilustrativa:

```http
POST /api/v1/membership-requests HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-nora-ilustrativo
Content-Type: application/json

{
  "plan": "semiannual",
  "acceptedConditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  }
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "80",
  "plan": "semiannual",
  "status": "pending",
  "requestedAt": "2026-10-15T08:00:00Z",
  "conditionsVersion": 1,
  "acceptedVersion": 1,
  "conditionsUpdatedAt": null,
  "acceptedAt": "2026-10-15T08:00:00Z",
  "conditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-10-15",
    "endDate": "2027-04-01",
    "estimatedAmountEur": "44.39"
  },
  "requiresAcceptance": false
}
```

#### Ejemplo B03-05 · Consulta con solicitud pendiente

Después de la creación, la solicitud 80 permanece pendiente; todavía no existe membresía (API-99/API-108).

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "membership": null,
  "pendingRequest": {
    "id": "80",
    "plan": "semiannual",
    "status": "pending",
    "requestedAt": "2026-10-15T08:00:00Z",
    "conditionsVersion": 1,
    "acceptedVersion": 1,
    "conditionsUpdatedAt": null,
    "acceptedAt": "2026-10-15T08:00:00Z",
    "conditions": {
      "months": 6,
      "totalPriceEur": "48.00",
      "monthlyPriceEur": "8.00",
      "referenceDate": "2026-10-15",
      "endDate": "2027-04-01",
      "estimatedAmountEur": "44.39"
    },
    "requiresAcceptance": false
  }
}
```

#### Ejemplo B03-06 · Primera confirmación y créditos

El administrador confirma la solicitud 80 el 16/10/2026 a las 08:00:00Z. No cambió el mes ni las condiciones ofrecidas: la variación ordinaria reduce el importe a 16/31 × 8 + 5 × 8 = 44,13 €, sin nueva aceptación. Se crean membresía 20 y periodo 70; 1200 × 16/31 redondeado corresponde a 619 créditos (API-103–API-106 y API-118/API-119).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/80/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 1
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "requestId": "80",
  "membershipId": "20",
  "periodId": "70",
  "plan": "semiannual",
  "startDate": "2026-10-16",
  "endDate": "2027-04-01",
  "confirmedAmountEur": "44.13",
  "creditsAssigned": 619
}
```

#### Ejemplo B03-07 · Modificación de modalidad pendiente

El 20/11/2026 Nora ya tiene otra solicitud, 81, de renovación mensual pendiente y versión 1. Mediante PATCH elige la semestral y acepta las condiciones calculadas desde el vencimiento confirmado, 01/04/2027. La misma solicitud avanza a versión 2 (API-97); no se altera el periodo 70.

Solicitud ilustrativa:

```http
PATCH /api/v1/membership-requests/81 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-nora-ilustrativo
Content-Type: application/json

{
  "plan": "semiannual",
  "conditionsVersion": 1,
  "acceptedConditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-11-20",
    "endDate": "2027-10-01",
    "estimatedAmountEur": "48.00"
  }
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "81",
  "plan": "semiannual",
  "status": "pending",
  "requestedAt": "2026-11-20T09:00:00Z",
  "conditionsVersion": 2,
  "acceptedVersion": 2,
  "conditionsUpdatedAt": "2026-11-20T09:05:00Z",
  "acceptedAt": "2026-11-20T09:05:00Z",
  "conditions": {
    "months": 6,
    "totalPriceEur": "48.00",
    "monthlyPriceEur": "8.00",
    "referenceDate": "2026-11-20",
    "endDate": "2027-10-01",
    "estimatedAmountEur": "48.00"
  },
  "requiresAcceptance": false
}
```

#### Ejemplo B03-08 · Listado administrativo y aceptación desactualizada

El 20/11/2026, antes de las siguientes actuaciones, se listan dos solicitudes pending por fecha ascendente. La 82 de Bruno conserva sus condiciones de octubre y requiere nueva aceptación por cambio de mes; el GET no las sustituye ni incrementa versiones. La 81 de Nora tiene aceptación vigente. Los datos applicant y el contexto membership son exclusivos de la administración autorizada (API-101/API-102). Bruno todavía no tiene membresía confirmada; Nora conserva la membresía 20 y el periodo 70 de B03-06.

Solicitud ilustrativa:

```http
GET /api/v1/admin/membership-requests?page=1&pageSize=20 HTTP/1.1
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
      "id": "82",
      "plan": "monthly",
      "status": "pending",
      "requestedAt": "2026-10-15T09:00:00Z",
      "conditionsVersion": 1,
      "acceptedVersion": 1,
      "conditionsUpdatedAt": null,
      "acceptedAt": "2026-10-15T09:00:00Z",
      "conditions": {
        "months": 1,
        "totalPriceEur": "10.00",
        "monthlyPriceEur": "10.00",
        "referenceDate": "2026-10-15",
        "endDate": "2026-11-01",
        "estimatedAmountEur": "5.48"
      },
      "requiresAcceptance": true,
      "applicant": {
        "id": "61",
        "name": "Bruno",
        "lastName": "Lago",
        "email": "bruno@example.com"
      },
      "membership": null
    },
    {
      "id": "81",
      "plan": "semiannual",
      "status": "pending",
      "requestedAt": "2026-11-20T09:00:00Z",
      "conditionsVersion": 2,
      "acceptedVersion": 2,
      "conditionsUpdatedAt": "2026-11-20T09:05:00Z",
      "acceptedAt": "2026-11-20T09:05:00Z",
      "conditions": {
        "months": 6,
        "totalPriceEur": "48.00",
        "monthlyPriceEur": "8.00",
        "referenceDate": "2026-11-20",
        "endDate": "2027-10-01",
        "estimatedAmountEur": "48.00"
      },
      "requiresAcceptance": false,
      "applicant": {
        "id": "60",
        "name": "Nora",
        "lastName": "Vega",
        "email": "nora@example.com"
      },
      "membership": {
        "id": "20",
        "active": true,
        "currentPeriod": {
          "id": "70",
          "plan": "semiannual",
          "startDate": "2026-10-16",
          "endDate": "2027-04-01"
        },
        "latestPeriod": {
          "id": "70",
          "plan": "semiannual",
          "startDate": "2026-10-16",
          "endDate": "2027-04-01"
        }
      }
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

Variantes independientes de la consulta administrativa del 20/11/2026: los siguientes objetos ilustran únicamente `membership`. Las condiciones de la solicitud se calculan para cada escenario; no representan una secuencia de las solicitudes anteriores.

Membresía expirada, con su último periodo conservado:

```json
{
  "id": "30",
  "active": false,
  "currentPeriod": null,
  "latestPeriod": {
    "id": "90",
    "plan": "monthly",
    "startDate": "2026-10-01",
    "endDate": "2026-11-01"
  }
}
```

Renovación futura ya confirmada: el periodo actual y el último son distintos, sin exponer otros periodos. En esta variante, una nueva solicitud semestral con membresía activa se ofrecería hasta el `2028-04-01`, desde la cobertura ya confirmada hasta el `2027-10-01`, conforme a API-112:

```json
{
  "id": "20",
  "active": true,
  "currentPeriod": {
    "id": "70",
    "plan": "semiannual",
    "startDate": "2026-10-16",
    "endDate": "2027-04-01"
  },
  "latestPeriod": {
    "id": "71",
    "plan": "semiannual",
    "startDate": "2027-04-01",
    "endDate": "2027-10-01"
  }
}
```

#### Ejemplo B03-09 · Aceptación desactualizada: 409

Variante del 20/11/2026 anterior a la nueva aceptación de Bruno: la versión recibida coincide con la persistida, pero su aceptación pertenece a octubre. Se rechaza confirmar 82 y se conserva pending, sin efectos parciales (API-98/API-104/API-106).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/82/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 1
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
  "detail": "La solicitud requiere una nueva aceptación de las condiciones vigentes."
}
```

#### Ejemplo B03-10 · Nueva aceptación de la misma solicitud

Bruno consulta sus condiciones actualizadas y las acepta el 20/11/2026 a las 10:00:00Z. Conserva modalidad mensual e identificador 82; el servidor avanza la versión a 2. Desde el día 20 se incluyen 11 días de noviembre más diciembre completo: 11/30 × 10 + 10 = 13,67 €, con fin exclusivo 01/01/2027. Este PATCH no confirma la membresía (API-97/API-98).

Solicitud ilustrativa:

```http
PATCH /api/v1/membership-requests/82 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-bruno-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-bruno-ilustrativo
Content-Type: application/json

{
  "plan": "monthly",
  "conditionsVersion": 1,
  "acceptedConditions": {
    "months": 1,
    "totalPriceEur": "10.00",
    "monthlyPriceEur": "10.00",
    "referenceDate": "2026-11-20",
    "endDate": "2027-01-01",
    "estimatedAmountEur": "13.67"
  }
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "82",
  "plan": "monthly",
  "status": "pending",
  "requestedAt": "2026-10-15T09:00:00Z",
  "conditionsVersion": 2,
  "acceptedVersion": 2,
  "conditionsUpdatedAt": "2026-11-20T10:00:00Z",
  "acceptedAt": "2026-11-20T10:00:00Z",
  "conditions": {
    "months": 1,
    "totalPriceEur": "10.00",
    "monthlyPriceEur": "10.00",
    "referenceDate": "2026-11-20",
    "endDate": "2027-01-01",
    "estimatedAmountEur": "13.67"
  },
  "requiresAcceptance": false
}
```

#### Ejemplo B03-11 · Versión administrativa obsoleta: 409

Antes de confirmar 81, un administrador intenta usar la versión 1 revisada antes del PATCH de Nora. La versión actual es 2; se rechaza sin cambiar la solicitud (API-103/API-117).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 1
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
  "detail": "La versión revisada ya no coincide con la versión actual de la solicitud."
}
```

#### Ejemplo B03-12 · Confirmación anticipada sin adelantar créditos

El 20/11/2026, tras revisar la versión 2, el administrador confirma 81. Añade seis meses desde el 01/04/2027; conserva membresía 20 y periodo 70 y crea el 71. La tarifa es 48,00 € y no amplía cobertura del mes actual: creditsAssigned es cero sin movimiento ficticio de cero (API-105/API-112/API-119).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 2
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "requestId": "81",
  "membershipId": "20",
  "periodId": "71",
  "plan": "semiannual",
  "startDate": "2027-04-01",
  "endDate": "2027-10-01",
  "confirmedAmountEur": "48.00",
  "creditsAssigned": 0
}
```

#### Ejemplo B03-13 · Periodo vigente y último periodo confirmado

Después de confirmar 81 y aún en noviembre de 2026, Nora tiene cobertura actual en el periodo 70 y una renovación futura en el 71. No tiene solicitud pendiente. latestPeriod no equivale a currentPeriod (API-108/API-109).

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "membership": {
    "id": "20",
    "active": true,
    "currentPeriod": {
      "id": "70",
      "plan": "semiannual",
      "startDate": "2026-10-16",
      "endDate": "2027-04-01"
    },
    "latestPeriod": {
      "id": "71",
      "plan": "semiannual",
      "startDate": "2027-04-01",
      "endDate": "2027-10-01"
    }
  },
  "pendingRequest": null
}
```

#### Ejemplo B03-14 · Consulta privada sin autenticación: 401

Petición sin sesión autenticada; no revela información personal (API-93).

Solicitud ilustrativa:

```http
GET /api/v1/memberships/me HTTP/1.1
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

#### Ejemplo B03-15 · Listado sin rol administrativo: 403

Nora está autenticada y activa, pero carece de rol general_administrator (API-101/API-106).

Solicitud ilustrativa:

```http
GET /api/v1/admin/membership-requests HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-nora-ilustrativa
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

#### Ejemplo B03-16 · Confirmación sin token CSRF: 403

Variante independiente, situada antes del ejemplo B03-12: administrador autenticado y activo, pero sin X-CSRF-Token. Se rechaza antes de efectos funcionales, sin revelar el token esperado (API-55/API-106).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
Content-Type: application/json

{
  "conditionsVersion": 2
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
  "detail": "La comprobación CSRF ha fallado. Recupere el contexto de seguridad antes de solicitar de nuevo la operación."
}
```

#### Ejemplo B03-17 · Tipo de versión inválido: 422

Variante independiente anterior a B03-12, con sesión administrativa y token válidos. El JSON es interpretable, pero conditionsVersion es una cadena; no se convierte automáticamente a entero (API-21/API-33/API-103/API-106).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": "2"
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
      "field": "/conditionsVersion",
      "code": "invalid_type",
      "detail": "La versión debe ser un entero JSON positivo."
    }
  ]
}
```

#### Ejemplo B03-18 · Solicitud ya confirmada: 409

Variante posterior a B03-12: una petición repetida sobre 81 reconoce que ya está confirmed y no crea otro periodo, créditos ni auditoría adicional de una nueva confirmación. No devuelve automáticamente la respuesta anterior. Esto ilustra el rechazo contractual y no prescribe reintentos del cliente ante respuestas perdidas (API-106/API-121).

Solicitud ilustrativa:

```http
POST /api/v1/admin/membership-requests/81/confirm HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-admin-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-admin-ilustrativo
Content-Type: application/json

{
  "conditionsVersion": 2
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
  "detail": "La solicitud ya ha sido confirmada."
}
```

### Matriz de trazabilidad de API-B03

La matriz relaciona contratos con trabajo y pruebas **previstos** en [RFTP](../03_requisitos_rftp.md). No acredita implementación ni ejecución. Las referencias a tareas de interfaz o cálculo dan cobertura funcional a la operación; no equivalen por sí solas a pruebas HTTP completas. Las consultas y solicitudes propias corresponden a [CU-09](../04_casos_de_uso.md#cu-09--solicitar-o-renovar-una-membresía); la confirmación administrativa, a [CU-25](../04_casos_de_uso.md#cu-25--confirmar-activaciones-y-renovaciones-de-membresía). Se conservan los permisos de [02](../02_actores_y_permisos.md) y [REC-03](../07_navegacion_e_interfaces.md#53-rec-03--solicitud-y-renovación-de-membresía).

| Operación | Decisiones | Funciones RFTP | Caso de uso | Actor y permiso | Interfaces | Tareas y pruebas existentes relacionadas |
| --- | --- | --- | --- | --- | --- | --- |
| `GET /api/v1/membership-plans` | API-88/API-89 | R03F01 | CU-09 | Acceso público; solicitar requiere cuenta activa | IF-15 como consumidor; no crea pantalla pública | R03F01T04; R03F01T04P04 para modalidades y tarifas; cobertura HTTP específica por verificar |
| `GET /api/v1/memberships/me` | API-90/API-91, API-93, API-99, API-108–API-110 y API-114 | R03F04/R03F05; R02F06 | CU-09 | Usuario autenticado, cuenta activa, identidad propia | IF-13/IF-15 | R03F04T01, R03F04T02, R03F04T03; R03F04T02P01, R03F04T02P02, R03F04T02P03, R03F04T02P04 |
| `GET /api/v1/memberships/me/quote?plan=semiannual` | API-92/API-93 y API-95 | R03F01/R03F02/R03F03 | CU-09; reglas de CU-25 | Usuario autenticado y cuenta activa; cálculo propio sin efectos | IF-15 | R03F01T04 y R03F02T01; R03F01T04P04, R03F02T01P06, R03F02T01P07, R03F02T01P08 como base de cálculo; verificar además el contrato HTTP sin persistencia |
| `POST /api/v1/membership-requests` | API-94, API-96, API-98–API-100 y API-115–API-117 | R03F01/R03F03; R02F06 | CU-09 | Usuario autenticado y activo; identidad de sesión y CSRF | IF-15 | R03F01T02 y R03F01T04; R03F01T02P01, R03F01T02P04, R03F01T02P05, R03F01T02P06, R03F01T02P07; R03F03T01P01 y R03F03T01P02 para renovaciones |
| `PATCH /api/v1/membership-requests/{id}` | API-97–API-100 y API-115–API-117 | R03F01/R03F03; R02F06 | CU-09 | Titular autenticado y activo; solicitud pendiente, versión y CSRF | IF-15 | R03F01T03, R03F01T04 y R03F03T01; R03F01T03P01, R03F01T03P03, R03F01T03P04, R03F01T04P05, R03F03T01P04 |
| `GET /api/v1/admin/membership-requests` | API-101/API-102; API-108–API-110 | R03F02/R03F03/R03F04; R02F05 | CU-25 | Administrador general autenticado y activo | IF-28 | R03F02T02 y R03F02T03; R03F02T02P01, R03F02T02P02, R03F02T03P01; R03F04T02P01–P04 como base de vigencia; verificar por HTTP la distinción entre primera activación, renovación activa, expirada y periodo futuro de CU-25/IF-28 |
| `POST /api/v1/admin/membership-requests/{id}/confirm` | API-103–API-106 y API-111–API-121 | R03F02/R03F03; integración parcial R04F02, R12F02/R12F04 | CU-25 | Administrador general autenticado y activo; versión vigente, aceptación y CSRF | IF-28; resultado en IF-15, créditos en IF-16 | R03F02T01, R03F03T02, R03F03T03, R04F02T02, R12F04T01; R03F02T01P08, R03F02T01P10, R03F03T02P05, R03F03T03P03, R04F02T02P04, R12F02T01P03, R12F04T01P02, R12F04T01P03, R12F04T01P07 |

Las operaciones privadas comparten R02F01T02, R02F03T01 y R02F06T02: R02F01T02P02, R02F01T02P03, R02F03T01P02 y R02F06T02P01 comprueban autenticación, identidad y cuenta activa; las administrativas añaden R02F05T01 y R02F05T01P01, R02F05T01P02 y R02F05T01P03. La titularidad de PATCH se relaciona con R02F06T01P03. CSRF y los contratos HTTP requieren las verificaciones previstas de AT-17/AT-19, sin atribuirles identificadores de prueba RFTP nuevos.

La integración de créditos y auditoría es parcial respecto a sus requisitos completos: API-B04 desarrollará saldos, movimientos y asignación periódica; API-B09, reservas y efectos relacionados; API-B12, auditoría funcional y consultas. La matriz no declara cerrados esos bloques ni los requisitos completos R04 o R12.

La revisión posterior de API-102 comprobará los cuatro contextos de membresía del listado administrativo, la ausencia de `pendingRequest` anidado y de periodos históricos adicionales, y que la información mostrada no sustituye la revalidación de API-104. Son verificaciones previstas, no ejecutadas.

### Escenarios de verificación previstos de API-B03

Todos los escenarios siguientes están **PENDIENTES DE IMPLEMENTACIÓN Y EJECUCIÓN**. Se reutilizan las pruebas existentes; cuando una referencia funcional no cubre por sí sola la forma HTTP o una carrera concurrente, se indica la comprobación adicional prevista por AT-17/AT-21, sin crear identificadores ni presentar resultados superados.

| Escenario y resultado esperado | Referencias existentes y alcance previsto |
| --- | --- |
| Primera activación entre los días 1–15: fecha de confirmación como inicio y calendario de la referencia aceptada | R03F02T01P01, R03F02T01P02 y R03F02T01P06; API-104/API-111 |
| Contratación desde el día 16: tramo proporcional más meses completos | R03F02T01P03 y R03F02T01P07; reglas y ejemplos de 1.3 de contexto |
| Diferencia ordinaria entre estimación y confirmación posterior del mismo mes, sin exigir otra aceptación | R03F02T01P08 y R03F02T01P11; ejemplos B03-03/B03-06 y API-98 |
| Cambio de mes: conservar solicitud, recalcular y aceptar de nuevo antes de confirmar | R03F01T02P07, R03F01T04P05, R03F02T01P09 y R03F02T01P10; ejemplos B03-08–B03-10 |
| Renovación anticipada, incluso con modalidad diferente, desde el final de toda la cobertura confirmada | R03F03T02P01, R03F03T02P02, R03F03T02P04 y R03F03T02P05; API-112 y ejemplos B03-07/B03-12 |
| Renovación expirada sin recuperar días anteriores ni crear otra membresía | R03F03T03P01 y R03F03T03P02; API-113 |
| Expiración durante solicitud pendiente: nueva aceptación si altera condiciones o periodo, incluso dentro del mismo mes | R03F03T03P03 como escenario base, con las precisiones funcionales de CU-09 FA-07 y CU-25 FA-08; completar verificación de API-98/API-113 conforme a AT-17 |
| Periodos consecutivos sin interrupción; currentPeriod vigente y latestPeriod futuro o histórico según corresponda | R03F03T02P01, R03F04T01P01, R03F04T01P02 y R03F04T01P05 como base; completar representación HTTP de API-108/API-109, sin inventar prueba RFTP específica |
| Inicio inclusivo y fin exclusivo, sin beneficios antes del instante efectivo de primera confirmación | R03F04T01P05 y R03F02T01P11; API-110 |
| Días 29, 30 y 31, febrero bisiesto y no bisiesto y cambios de horario en Europe/Madrid | R03F02T01P12 y R03F04T01P05; conservar fechas civiles e importe con redondeo final |
| Solicitud pendiente sin beneficios y máximo de una pendiente por usuario | R03F01T02P04, R03F01T02P05 y R03F04T01P03; comprobar también dos POST simultáneos con PostgreSQL real conforme a AT-21 |
| Dos PATCH o PATCH y confirmación concurrentes: versión anterior sin sobrescrituras ni confirmación indebida | R03F01T03P03, R03F01T03P04 y R03F03T01P04 como base funcional; ejecución solapada y precondiciones de API-117 pendientes según AT-17/AT-21 |
| Dos confirmaciones simultáneas: un periodo por solicitud y ausencia de efectos repetidos | R03F02T01P04, R12F04T01P06 y R04F08T03P01 como base; carrera concreta de API-117 por verificar con conexiones independientes |
| Mes natural completo o parcial: 1.200 créditos o proporcional, incluidos los 619 créditos de octubre de 2026 | R04F02T01P01, R04F02T01P03, R04F02T01P05 y R04F02T02P02; API-118/API-119 |
| Ampliación, reactivación y reintentos: solo diferencia positiva del total mensual redondeado, sin duplicados | R04F02T04P01, R04F02T04P05, R04F02T04P06, R04F02T05P02, R04F02T05P03 y R04F08T03P01; integración parcial con API-B04 |
| Renovación solo de meses futuros: creditsAssigned cero, sin adelantar asignaciones ni crear movimiento de cero | R04F02T04P02 y R04F02T03P01 como base; completar verificación HTTP y transaccional de API-119; proceso periódico definido en API-B04 y pendiente de implementar y probar |
| Fallo en periodo, movimiento, saldo o auditoría: reversión completa sin operación funcional falsamente completada | R04F08T02P03, R12F04T01P02, R12F04T01P03 y R12F04T01P07; probar fallos reales e invariantes de API-120 en PostgreSQL |
| Expiración: cuenta, datos, historial, saldo y reservas conservados; sin cancelación o devolución por mera expiración | R03F05T02P01, R03F05T02P02, R03F05T02P03, R03F05T02P04 y R03F05T02P05; reservas exclusivas según 02 y API-114, con dependencia de API-B09 |
| Sesión, cuenta activa, rol y titularidad efectivos en backend; consulta pública sin sesión | R02F01T02P02, R02F03T01P02, R02F05T01P01, R02F05T01P02, R02F05T01P03 y R02F06T01P03; contratos y ejemplos públicos/privados por verificar con HTTP |
| CSRF válido, ausente, incorrecto o de otra sesión; rechazo antes de efectos | Verificaciones de AT-19/AT-17 y autorización de R02F06T02; no existe un identificador RFTP dedicado a cada variante CSRF |
| Cuerpos estrictos, tipos, identificadores y parámetros: 400/422/409 y RFC 9457 coherentes | R02F06T02P04 como base de igualdad entre interfaz y API; completar validación HTTP de API-B01/API-100/API-106 con AT-17; no se atribuye a esa prueba toda la validación de esquemas |
| Respuesta perdida frente a transacción revertida: consultar estado persistido y no repetir automáticamente efectos | R12F04T01P06 y R04F08T03P01 como base contra duplicados; tratamiento técnico de API-121 por verificar según AT-21, sin suponer que el listado pendiente demuestra todo el historial |

Las referencias funcionales anteriores no sustituyen las pruebas de integración con PostgreSQL 18 ni demuestran bloqueos, visibilidad tras esperas, restricciones físicas o ausencia de interbloqueos. Tampoco una comprobación sintáctica de ejemplos JSON demuestra que la aplicación responda como ellos.

### Dependencias y concreciones posteriores de API-B03

| Ámbito | Responsabilidad pendiente |
| --- | --- |
| API-B04 | Contratos completos de créditos, consultas de saldo y movimientos, asignaciones periódicas y su ejecución técnica |
| API-B09 | Contratos de reservas y efectos coordinados sobre créditos y membresía |
| API-B12 | Contratos y consultas de auditoría funcional, manteniendo el registro obligatorio en la transacción de confirmación |
| AT-17/AT-21 y modelo de datos | Materializar y validar restricciones, incluida la propuesta GiST y btree_gist; validar el protocolo global de bloqueos, lecturas, reintentos controlados, límites y esperas y recuperación de resultados ambiguos; ejecutar pruebas reales con PostgreSQL y operaciones concurrentes |
| Configuración e implementación | Preparar esquema mediante Dbmate, servicios con conexión pg compartida, sesiones, autorización, CSRF, seguridad y errores; no se consideran configurados ni ejecutados |

El cierre de B03 cubre sus contratos y garantías documentadas. La propuesta de orden global de bloqueos conserva su estado pendiente de validación. No se asumen ejecuciones exactamente una vez, reintentos sensibles automáticos ni una consulta histórica adicional para resolver resultados inciertos.

### Resultado de la revisión integral de API-B03

**Fecha de revisión documental:** 02/11/2026.

**Resultado de la revisión documental:** DEFINIDO DOCUMENTALMENTE para API-B03 y sus siete apartados. El contraste de API-88–API-121 con contexto, permisos, RFTP, CU-09/CU-25, modelo, arquitectura e interfaces no identifica contradicciones materiales ni decisiones funcionales esenciales sin resolver dentro del alcance confirmado. Se conservan las 121 decisiones existentes; las actividades de cierre no se numeran como decisiones nuevas.

Se han corregido remisiones documentales que todavía presentaban como pendientes las mutaciones, representaciones y coordinación ya desarrolladas en apartados posteriores. No cambian las reglas ni los contratos aprobados. Se mantienen las diferencias entre estimación aceptada e importe confirmado, entre solicitud pendiente y periodo confirmado y entre periodo vigente y último periodo confirmado. El fin es exclusivo y siempre el día 1; no se anticipan beneficios a la confirmación efectiva. La auditoría funcional comparte la transacción y se distingue del diagnóstico técnico.

Se han revisado documentalmente los 18 ejemplos HTTP, propiedades y tipos JSON, códigos de respuesta, cabeceras, fechas, tarifas, importes, versiones, aceptación, permisos, cardinalidades, créditos acumulados y ausencia de duplicados, además de enlaces, referencias y estados de seguimiento. La matriz de siete operaciones y los 22 escenarios utilizan tareas y pruebas existentes o indican expresamente su cobertura parcial y verificaciones previstas de AT-17/AT-19/AT-21. En esa revisión documental no se implementaron ni ejecutaron pruebas de aplicación, PostgreSQL, seguridad o concurrencia, ni se observaron respuestas HTTP reales; la ejecución posterior se delimita en el estado de I04.2 siguiente.

API-B01 y API-B02 conservan sus cierres; API-B04–API-B13 siguen pendientes. Las dependencias y verificaciones técnicas anteriores corresponden a otros bloques, configuración, implementación y pruebas; no se declaran satisfechas por este cierre.

## Estado de implementación al cierre de I04.2

El cierre local de I04.2 implementa cinco operaciones, sin modificar los contratos anteriores. Las tarifas se mantienen en el servidor, sin tablas nuevas; identidad y autorización proceden de la sesión activa, y las respuestas privadas conservan `Cache-Control: no-store` y los errores RFC 9457.

| Operación | Alcance implementado y verificado |
| --- | --- |
| `GET /api/v1/membership-plans` | API-88/API-89: cuatro modalidades públicas, orden fijo, importes decimales y rechazo de parámetros, sin crear sesión ni utilizar PostgreSQL. |
| `GET /api/v1/memberships/me/quote` | API-92/API-93/API-95: estimación propia en los tres contextos, calendario de Madrid, fin exclusivo, prorrateo y redondeo final único; lectura de periodos reales sin escrituras. |
| `GET /api/v1/memberships/me` | API-90/API-91/API-99/API-108–API-110: ausencias, periodo vigente y último confirmado, renovación futura y solicitud pendiente con necesidad de aceptación derivada, sin modificar datos ni sesiones. |
| `POST /api/v1/membership-requests` | API-94/API-96/API-99/API-100: aceptación contrastada con el servidor, solicitud pendiente y aceptación inicial atómicas; una sola pendiente, incluso con POST concurrentes. |
| `PATCH /api/v1/membership-requests/:id` | API-97–API-100: titularidad, estado pendiente y versión; modalidad o nueva aceptación sobre el mismo identificador y fecha de creación, incremento de versión y rechazo de actualizaciones concurrentes obsoletas. |

El [servicio y su transacción](../../backend/src/modules/memberships/memberships.service.js) coordinan usuario, sesión y solicitud, revalidan tras esperas y conservan membresías, periodos y créditos confirmados. Las [pruebas HTTP con PostgreSQL](../../backend/tests/membership-quote-postgres.test.js) verifican consultas, aceptación, permisos, CSRF, versiones, POST/PATCH solapados, rollback de una inserción real ante un fallo inducido y revalidación de sesión/calendario tras bloqueo. La cobertura de API-115–API-117 se limita a estas operaciones; no acredita coordinación con confirmaciones todavía no implementadas ni el protocolo global completo.

IF-15 y el resumen personal de IF-13 están implementados; su estado se mantiene en [navegación](../07_navegacion_e_interfaces.md#85-familia-5--mi-cuenta). La [bitácora de I04.2](../10_bitacora_de_desarrollo.md#i042--cierre-local-de-solicitudes-de-membresía) recoge resultados y commits `5d15922`, `7911cb2`, `ea182db` y `31202e8`, diferenciando backend con PostgreSQL real de React con HTTP simulado. La integración React–HTTP–PostgreSQL de membresías queda pendiente, al igual que aprobación visual definitiva y despliegue. API-101–API-107, IF-28, confirmación administrativa, creación de periodos y asignación inicial de créditos corresponden a I04.3 y sus dependencias; I04.2 no activa ni renueva efectivamente membresías.

Se mantienen exclusivamente `pending` y `confirmed` como estados de solicitud del modelo. No se incorporan cancelación o rechazo administrativo de solicitudes, pagos reales, pasarelas, renovaciones automáticas ni nuevas entidades o columnas.

---

## Estado de implementación al cierre de I04.3

I04.3 completa las siete operaciones de API-B03 con `GET /api/v1/admin/membership-requests` y `POST /api/v1/admin/membership-requests/:id/confirm`, implementadas en `780c213`; IF-28 y su integración administrativa se incorporan en `b3ab3eb`. No se alteran los contratos anteriores. El listado devuelve exclusivamente pendientes, con paginación y orden estable, solicitante limitado a los cuatro campos previstos, membresía/periodos y aceptación vigente derivada sin escribir.

La [confirmación transaccional](../../backend/src/modules/memberships/memberships.service.js) utiliza una conexión y `READ COMMITTED`: bloquea usuarios en orden de identificador, sesión, solicitud y cuenta personal; coordina POST/PATCH y revalida administrador, sesión, titular activo, estado, versión y aceptación. La cuenta queda bloqueada antes de leer cobertura y abonos acumulados. Crea o reutiliza la membresía, inserta un único periodo y confirma la solicitud conservando sus condiciones históricas; saldo, movimiento aplicable y auditoría única `confirm_membership` se confirman o revierten juntos. La respuesta conserva las ocho propiedades de API-105, `Cache-Control: no-store` y errores RFC 9457, sin reintentar automáticamente la escritura.

El [cálculo reutilizado](../../backend/src/modules/memberships/memberships.calculations.js) cubre primera activación, renovación activa desde el último vencimiento consecutivo y reactivación tras expiración, con calendario de Madrid, fin exclusivo e importe definitivo distinto de la estimación cuando corresponde. El caso aceptado el 15/10/2026 y confirmado el 16/10/2026 conserva fin 01/04/2027 y devuelve 44,13 €. La [asignación inmediata](b04_sistema_de_creditos.md#estado-de-implementación-al-cierre-de-i043) solo abona la diferencia positiva del mes actual, sin anticipar meses futuros ni movimientos cero.

Las [pruebas HTTP/PostgreSQL](../../backend/tests/membership-quote-postgres.test.js) verifican efectos persistidos, permisos reales, versiones, aceptación, bloqueo previo de cuenta, solapamientos efectivos entre confirmaciones y PATCH, revalidación tras esperas y rollback tras fallos inducidos en créditos y auditoría. Las pruebas puras cubren reglas económicas y de calendario; IF-28 utiliza React con HTTP simulado para revisión expresa, cancelación, CSRF, resultados, conflictos, incertidumbre y privacidad. El [caso Chrome REC-03](../../frontend/tests/integration/login-browser-postgres.test.jsx), añadido al arnés existente en este cierre, ejecuta solicitud personal, confirmación administrativa y consulta de membresía y créditos con HTTP/PostgreSQL reales. Los resultados efectivos se registran en la [bitácora de I04.3](../10_bitacora_de_desarrollo.md#i043--cierre-local-de-confirmación-de-membresías).

El cierre es local: no acredita aprobación visual definitiva, despliegue, autorización de módulos futuros ni el protocolo global de todas las operaciones. Cron diario, asignación periódica y recuperación de créditos pendientes pertenecen a I04.4; los cálculos puros disponibles no acreditan su ejecución. Las consultas y resúmenes de API-B12 siguen pendientes, aunque el registro funcional de confirmación ya utiliza el módulo común de auditoría.
