# 05 · Modelo de datos

## Estado del documento

**Estado:** DISEÑO DOCUMENTAL CERRADO Y REVISADO — ESQUEMA Y PERMISOS MATERIALIZADOS LOCALMENTE Y EN NEON; VALIDACIÓN LOCAL Y SERVICIOS IMPLEMENTADOS SEGÚN SEGUIMIENTO; VERIFICACIÓN REMOTA EXHAUSTIVA DE RESTRICCIONES PENDIENTE

Los modelos conceptual y lógico-relacional están documentados y revisados. La especificación física vigente comprende 23 tablas, 210 columnas y 51 relaciones. La revisión formal de normalización y dependencias funcionales se recoge en 4.5, incluida la excepción controlada a 3FN de `membership_requests`. El dictamen documental de integridad se recoge en 6.

El diseño documental está cerrado. La migración inicial y la política SQL separada se han aplicado en `caferacer_test` y `caferacer_dev`, con comprobación del catálogo y de los permisos efectivos. En pruebas se han ejecutado restricciones, reversión y reconstrucción y una validación focalizada de coordinación concurrente. La [bitácora de I00.2](10_bitacora_de_desarrollo.md#i002--materialización-y-validación-local) recoge esos resultados; los servicios implementados posteriormente se delimitan en el [seguimiento](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación). La [materialización de Neon](10_bitacora_de_desarrollo.md#i065--materialización-de-postgresql-en-neon) acredita la instalación de `btree_gist` 1.8 y la verificación del catálogo remoto, sin pruebas exhaustivas de comportamiento de todas las restricciones. En el [cierre técnico de I06.5](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico) se verificaron cuatro migraciones aplicadas y ninguna pendiente en Neon Production. El 04/12/2026 se verificaron las cinco migraciones de Neon Production y los permisos efectivos de `caferacer_app` sobre las columnas de miniatura de `files`, según el [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final). El protocolo global de concurrencia y el rendimiento conservan los límites de 5.6.

El modelo deberá representar los requisitos funcionales y las reglas de negocio ya establecidos, manteniendo la integridad de la información, la conservación de los históricos y las restricciones de acceso correspondientes.

La documentación distingue entre decisiones confirmadas, propuestas técnicas y aspectos pendientes de definición.

Las 210 columnas del modelo funcional incluyen las cuatro columnas de miniatura añadidas a `files` sobre el esquema inicial de 206. Las migraciones técnicas de sesiones y limitación de solicitudes se contabilizan por separado.

---

## 1. Documentación de referencia

El diseño del modelo de datos se fundamenta en la documentación estable del proyecto:

- `01_contexto_y_alcance.md`: dominio de la aplicación, funcionalidades y reglas de negocio.
- `02_actores_y_permisos.md`: identidad, roles administrativos, membresías y restricciones de autorización.
- `03_requisitos_rftp.md`: requisitos, funciones, tareas y pruebas previstas.
- `04_casos_de_uso.md`: interacciones funcionales y entidades conceptuales identificadas.
- [Arquitectura técnica](06_arquitectura.md): AT-01–AT-21 concretan las dependencias técnicas posteriores sin modificar el modelo funcional.

El anteproyecto constituye la línea base histórica del proyecto. Las decisiones posteriores recogidas en la documentación estable prevalecen cuando concretan o modifican sus planteamientos iniciales.

Para su presentación académica se utilizarán también el esqueleto oficial de la memoria y los criterios de evaluación del TFG.

---

## 2. Objetivos y criterios de diseño

El modelo de datos deberá:

- Representar las entidades y relaciones necesarias para las funcionalidades confirmadas de CafeRacer.
- Mantener la independencia entre cuenta de usuario, membresía y rol administrativo.
- Permitir el control de acceso a los recursos asociados a cada establecimiento.
- Representar las operaciones sobre créditos y conservar su historial.
- Gestionar las reservas y sus estados sin perder información histórica.
- Conservar las relaciones entre rutas y salidas organizadas.
- Permitir la trazabilidad de las operaciones administrativas relevantes.
- Facilitar la aplicación de restricciones de integridad y reglas de negocio.
- Mantener una complejidad adecuada para el alcance del TFG.

La evolución del diseño evitará introducir entidades, relaciones o funcionalidades que no estén justificadas por los requisitos existentes.

Se distinguirán tres niveles:

**Modelo conceptual:** entidades del dominio, atributos conceptuales y relaciones, independientemente de su implementación.

**Modelo lógico o relacional:** transformación del modelo conceptual en tablas, claves y restricciones relacionales.

**Modelo físico:** definición concreta de las estructuras de almacenamiento, tipos de datos y mecanismos de integridad en PostgreSQL.

---

## 3. Modelo conceptual

**Estado:** DISEÑO CONCEPTUAL CONFIRMADO — DIAGRAMA ELABORADO Y REVISADO

### 3.1. Inventario de entidades y conceptos

El inventario resume los ámbitos funcionales y conceptos que sustentan las 18 entidades del modelo conceptual confirmado.

Su inclusión no implica necesariamente la creación de una tabla independiente por cada elemento.

| Ámbito funcional   | Entidades y conceptos identificados                                       | Requisitos    |
| ------------------ | ------------------------------------------------------------------------- | ------------- |
| Identidad y acceso | Cuenta de usuario, credenciales, rol administrativo, asignación de gestor | R01, R02      |
| Membresías         | Membresía, solicitud de membresía, periodos de vigencia                   | R03           |
| Establecimientos   | Establecimiento, tipo de servicio, servicio concreto y datos operativos   | R05           |
| Créditos           | Cuenta de créditos, movimiento de créditos                                | R04           |
| Rutas              | Ruta, punto del recorrido, imágenes y archivo GPX                         | R06           |
| Actividades        | Evento, salida organizada, bloque de aparcamiento                         | R07, R08, R09 |
| Reservas           | Reserva y relaciones con movimientos de créditos                          | R10           |
| Merchandising      | Producto, categoría predefinida e imágenes                                | R11           |
| Trazabilidad       | Registro de operación administrativa                                      | R12           |

Las entidades, sus atributos conceptuales y sus relaciones quedan definidos en los apartados siguientes. Su transformación en tablas se recoge en el apartado 4.

### 3.2. Identidad y acceso

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D04)

CafeRacer utilizará un modelo de identidad basado en cuentas de usuario, con una asignación administrativa opcional.

La identidad, el estado de la cuenta, la membresía y el rol administrativo serán conceptos independientes.

#### 3.2.1. Cuenta de usuario

La cuenta de usuario representará la identidad registrada en CafeRacer.

Deberá conservar la información necesaria para la autenticación, la identificación del usuario y el control de su estado administrativo.

Una cuenta podrá estar activa o desactivada.

La desactivación impedirá utilizar las funcionalidades privadas, pero no eliminará la cuenta ni sus históricos.

Las credenciales deberán almacenarse de forma segura. El mecanismo de autenticación queda definido en [AT-09 de arquitectura](06_arquitectura.md#61-at-09--autenticación-y-sesiones-gestionadas-por-el-servidor); I02.6 acredita la implementación y las pruebas locales.

#### 3.2.2. Roles administrativos

Cada usuario podrá tener como máximo un rol administrativo.

Se contemplan tres situaciones:

- Sin rol administrativo.
- Gestor de establecimiento.
- Administrador general.

Los roles administrativos serán independientes de la membresía CafeRacer.

La condición de gestor o administrador no concederá automáticamente las ventajas de una membresía activa.

Únicamente el administrador general podrá asignar, modificar o retirar roles administrativos.

No se contempla un sistema genérico de múltiples roles o permisos configurables.

#### 3.2.3. Asignación de gestores

Cada usuario con rol de gestor podrá tener asignado como máximo un establecimiento.

La asignación será necesaria para ejercer las funciones de gestión local.

Un gestor sin establecimiento asignado no podrá realizar operaciones administrativas sobre establecimientos.

Un establecimiento podrá tener varios gestores asignados. No se establecerá una restricción de un único gestor por establecimiento.

El administrador general podrá asignar o modificar el establecimiento correspondiente a cada gestor.

Los administradores generales no necesitarán una asignación de establecimiento, puesto que sus permisos tendrán alcance global.

#### 3.2.4. Relaciones y cardinalidades

Se establecen las siguientes relaciones conceptuales:

- Cada cuenta podrá tener cero o un rol administrativo.
- Cada gestor podrá tener cero o un establecimiento asignado durante su configuración.
- Para ejercer funciones de gestión, el gestor deberá tener exactamente un establecimiento asignado.
- Cada establecimiento podrá tener cero o varios gestores.
- La membresía será independiente del rol administrativo.

La asignación de establecimiento se representará como una relación entre el usuario gestor y el establecimiento.

No se establece por ahora la necesidad de una entidad independiente para almacenar dicha asignación.

#### 3.2.5. Autorización y cambios administrativos

Las comprobaciones de autorización deberán realizarse en el backend.

Cada operación protegida deberá verificar, según corresponda:

- La identidad del usuario.
- El estado de su cuenta.
- Su rol administrativo.
- La vigencia de su membresía.
- El establecimiento asignado al gestor.
- Las reglas de negocio del recurso afectado.

Cuando el administrador reasigne un gestor, este pasará a disponer de permisos de gestión sobre el nuevo establecimiento y dejará de tenerlos sobre el anterior.

La reasignación no modificará la pertenencia de los recursos gestionados anteriormente.

Los cambios relevantes de roles y asignaciones deberán quedar reflejados en el registro común de trazabilidad previsto en R12.

No se considera necesario incorporar un histórico independiente de asignaciones de gestores.

#### 3.2.6. Aspectos pendientes

I02 verifica localmente identidad, roles y asignaciones. I06.4 incorpora la desactivación completa. La lista conserva las dependencias identificadas al diseñar el modelo.

- Implementación de los roles administrativos definidos en users.
- Implementación de las claves y restricciones de asignación del apartado 4.
- Implementación de la coherencia entre rol y establecimiento asignado, con el `CHECK` físico definido en 5.3.1.
- Biblioteca, parámetros y pruebas de Argon2id, seleccionado en 5.5; integración autenticada completa de las sesiones y CSRF de AT-09/AT-19; su infraestructura local parcial se recoge en 6.3 de arquitectura.
- Implementación de la autorización en el backend.
- Integración de los cambios administrativos con el registro común de trazabilidad.

**Trazabilidad:** R01, R02, R12 y CU-24.

### 3.3. Membresías

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D03)

CafeRacer utilizará un modelo de membresías que permita conservar las solicitudes y los distintos periodos de vigencia de cada usuario.

La membresía será opcional e independiente de la cuenta de usuario y del rol administrativo.

#### 3.3.1. Entidades conceptuales

Se identifican tres entidades principales:

- **Membresía:** representa la membresía asociada a un usuario. Permite agrupar sus periodos de vigencia.
- **Solicitud de membresía:** registra la petición de activación o renovación, la modalidad seleccionada y su estado.
- **Periodo de membresía:** representa un tramo de vigencia confirmado, con su modalidad y fechas de inicio y finalización.

Cada periodo conservará la modalidad que originó su vigencia, aunque el usuario seleccione otra diferente en renovaciones posteriores.

#### 3.3.2. Relaciones y cardinalidades

Se establecen las siguientes relaciones conceptuales:

- Un usuario podrá tener cero o una membresía.
- Cada membresía pertenecerá exactamente a un usuario.
- La membresía se creará al confirmar administrativamente la primera solicitud del usuario.
- Una membresía existente tendrá uno o varios periodos de vigencia confirmados.
- Cada periodo pertenecerá exactamente a una membresía.
- Un usuario podrá presentar varias solicitudes de membresía a lo largo del tiempo.
- Cada solicitud pertenecerá exactamente a un usuario.
- Cada usuario podrá tener como máximo una solicitud pendiente.
- Cada solicitud confirmada generará exactamente un periodo de vigencia.
- Una solicitud pendiente no tendrá asociado ningún periodo de vigencia confirmado.

Las solicitudes se relacionarán directamente con el usuario, permitiendo registrarlas antes de que exista su primera membresía.

Cuando se confirme la primera solicitud, se crearán la membresía y su primer periodo.

Las renovaciones confirmadas incorporarán nuevos periodos a la misma membresía, sin crear otra.

Los periodos confirmados no deberán solaparse, aunque podrán ser consecutivos.

La condición de miembro activo se calculará a partir de las fechas de vigencia de los periodos confirmados.

#### 3.3.3. Activación y renovación

Las solicitudes admitirán las modalidades mensual, trimestral, semestral y anual.

La primera activación comienza al confirmar el administrador. La solicitud determina inicialmente el calendario: entre los días 1 y 15 el mes en curso cuenta como primero; desde el 16 se añade el tramo proporcional más todos los meses de la modalidad. Si cambia el mes pendiente, se conserva la solicitud y se exige nueva aceptación de las condiciones recalculadas; su fecha fija la nueva referencia, repitiendo el proceso ante otro cambio de mes.

Las modalidades tienen uno, tres, seis y doce meses, tarifas totales de 10,00 €, 27,00 €, 48,00 € y 84,00 €, y equivalentes mensuales de 10,00 €, 9,00 €, 8,00 € y 7,00 €, respectivamente. Los importes son informativos, sin pagos reales. Las reglas completas y los ejemplos se recogen en el apartado 1.3 de [contexto y alcance](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer).

Los periodos se expresan con fechas de inicio inclusivo y fin exclusivo; este último siempre es el día 1 de un mes, usando el calendario Europe/Madrid. El instante exacto de confirmación se conserva por separado. Los días facturables y de créditos parten de la confirmación, contando completo ese día y sin días anteriores. El importe proporcional utiliza el equivalente mensual y solo se redondea a dos decimales al final.

Cuando se confirme una renovación:

- Si la membresía continúa vigente, se añaden los meses completos contratados desde el fin exclusivo ya confirmado.
- Si la membresía ha expirado, se aplican las reglas de activación inicial, con comienzo efectivo en la confirmación administrativa y la misma membresía.

La modalidad de renovación podrá ser distinta de la anterior.

Mientras una solicitud permanezca pendiente, el usuario podrá modificar su modalidad sin generar una segunda solicitud.

Una solicitud pendiente no concederá beneficios ni modificará los periodos de vigencia confirmados.

#### 3.3.4. Consulta de vigencia

La condición de miembro activo se determinará mediante las fechas de los periodos confirmados.

Una membresía se considerará activa cuando exista un periodo que cubra la fecha de consulta.

No será necesario modificar manualmente su estado al llegar la fecha de expiración.

La expiración no eliminará la cuenta del usuario, los periodos anteriores, las reservas históricas ni los créditos acumulados.

#### 3.3.5. Relación con los créditos

Los periodos de membresía permitirán determinar los días de cobertura correspondientes a cada mes natural.

Las asignaciones de créditos deberán considerar:

- Los días del mes cubiertos por una membresía activa.
- Las ampliaciones de cobertura derivadas de renovaciones.
- Los intervalos de inactividad entre periodos.
- Los créditos ya asignados para evitar duplicidades.

La confirmación de una solicitud y los movimientos de créditos que correspondan deberán mantener la consistencia de la operación.

#### 3.3.6. Aspectos pendientes

I04.2–I04.4 verifican en local solicitudes, periodos, confirmación y asignación de créditos. La lista conserva las dependencias identificadas al diseñar el modelo.

- Implementación de las tablas definidas en el apartado 4.
- Integración en los servicios de las claves y restricciones declarativas del apartado 4, ya materializadas; las invariantes transaccionales siguen pendientes.
- Implementación de la relación definida entre solicitudes confirmadas y periodos generados.
- Implementación de la comparación de fechas de cobertura y confirmación, con los tipos y extremos ya definidos.
- Exclusión de periodos materializada y probada localmente en I00.2; `btree_gist` 1.8 instalado y catálogo verificado en Neon; pruebas remotas exhaustivas de comportamiento pendientes, según 5.3.3.
- Integración transaccional con las asignaciones de créditos.

**Trazabilidad:** R03, R04F02, CU-09 y CU-25.

### 3.4. Establecimientos

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D06)

CafeRacer dispondrá de establecimientos asociados a una franquicia común, con información estructural, operativa y servicios propios.

Los establecimientos compartirán una identidad corporativa, pero podrán diferenciarse por su ubicación, características y servicios disponibles.

#### 3.4.1. Entidad conceptual de establecimiento

La entidad Establecimiento representará cada local perteneciente a la franquicia CafeRacer.

Deberá conservar la información necesaria para identificar el establecimiento y gestionar su funcionamiento.

Se distinguirán:

- Información estructural o corporativa.
- Información operativa.
- Estado de actividad.
- Servicios asociados.
- Recursos y actividades pertenecientes al establecimiento.

La información incluirá, cuando corresponda, nombre comercial, descripción, dirección, coordenadas geográficas, horarios, contacto, imágenes y avisos operativos.

La desactivación de un establecimiento no implicará su eliminación física ni la pérdida de sus datos históricos.

#### 3.4.2. Catálogo común de tipos de servicio

Se identifica la entidad conceptual **Tipo de servicio**.

Representará los tipos de servicio que pueden encontrarse en los establecimientos de la franquicia, como cafetería, restaurante, barbería, estudio de tatuajes o librería.

El catálogo será común para toda la aplicación.

No será necesario implementar una administración independiente de tipos de servicio.

Los nueve tipos iniciales de demostración están confirmados en 5.8.4 de contexto, respetando los servicios contemplados en el alcance del proyecto.

#### 3.4.3. Servicios concretos de cada establecimiento

Se identifica la entidad conceptual **Servicio concreto de establecimiento**.

Representará un servicio concreto asociado a un establecimiento y clasificado mediante un tipo de servicio del catálogo común.

Cada servicio concreto podrá tener un nombre propio que lo identifique dentro del establecimiento.

Por ejemplo, un establecimiento podría disponer de un estudio de tatuajes denominado Tinta & Pistones, mientras que otro podría ofrecer un servicio del mismo tipo con un nombre diferente.

Los servicios concretos podrán disponer de información descriptiva y de disponibilidad operativa.

Esta información se integrará en la ficha pública del establecimiento al que pertenezcan.

No se desarrollarán páginas independientes, reservas específicas ni módulos funcionales particulares para los servicios adicionales.

#### 3.4.4. Relaciones y cardinalidades

Se establecen las siguientes relaciones conceptuales:

- Un establecimiento podrá disponer de varios servicios concretos.
- Cada servicio concreto pertenecerá a un único establecimiento.
- Cada servicio concreto corresponderá a un tipo del catálogo común.
- Un tipo de servicio podrá utilizarse en diferentes establecimientos.

El modelo distinguirá entre la existencia de un servicio en un establecimiento y su disponibilidad operativa.

Los bloques de aparcamiento y sus reservas continuarán gestionándose mediante las entidades específicas establecidas para R09 y R10.

#### 3.4.5. Responsabilidades de administración

El administrador general podrá crear establecimientos, modificar su información estructural y configurar los servicios asociados.

Los gestores podrán modificar únicamente la información operativa del establecimiento que tengan asignado.

Esto incluirá la actualización de la disponibilidad de los servicios existentes.

La configuración estructural de los servicios corresponderá al administrador general.

Las comprobaciones de autorización se realizarán en el backend conforme a R02 y R05.

#### 3.4.6. Aspectos pendientes

I01 e I03 verifican consultas y gestión de establecimientos y servicios. I06.1 incorpora las galerías. La lista conserva las dependencias identificadas al diseñar el modelo.

- Implementación de establishments, service_types y establishment_services conforme al apartado 4.
- Integración de establecimientos y servicios del diseño físico ya materializado en 5.1.5–5.1.7; coordenadas de locales activos comprobadas en SQL, con sus operaciones funcionales pendientes.
- Implementación de la disponibilidad operativa del servicio concreto.
- Implementación de restricciones y autorización entre establecimientos y servicios; unicidad funcional de denominación de tipos confirmada en 5.3.5.
- Semilla mínima validada en pruebas según 5.6 y catálogo separado de tres establecimientos, nueve tipos y dieciocho servicios aprobado y cargado en desarrollo; recursos adicionales de demostración pendientes. Los horarios descriptivos opcionales se conservan según 5.1.5.
- Implementación de las asociaciones de archivos definidas en D05 y en el apartado 4.

**Trazabilidad:** R02, R05, R09, R10, CU-01, CU-16 y CU-23.

### 3.5. Créditos

**Estado:** MODELO CONCEPTUAL CONSOLIDADO (D02) — MODELO LÓGICO EN EL APARTADO 4 — CRÉDITOS VERIFICADOS LOCALMENTE EN I04 E INTEGRADOS CON RESERVAS EN I05

CafeRacer utilizará un modelo común de cuentas y movimientos de créditos para usuarios registrados y establecimientos.

Los créditos serán unidades internas de la aplicación, sin equivalencia directa con dinero real.

Se identifican dos entidades conceptuales principales: Cuenta de créditos y Movimiento de créditos.

#### 3.5.1. Cuenta de créditos

La entidad Cuenta de créditos representará el saldo interno disponible de un titular.

Existirán dos tipos de titulares:

- Usuario registrado.
- Establecimiento CafeRacer.

Cada usuario registrado dispondrá de una cuenta personal de créditos.

Cada establecimiento dispondrá de una cuenta independiente de créditos promocionales.

Una cuenta pertenecerá exactamente a un titular, que será un usuario o un establecimiento, nunca ambos.

Un titular no podrá disponer de varias cuentas del mismo sistema.

La cuenta deberá permitir conocer su saldo disponible y consultar los movimientos que lo hayan modificado.

La expiración de una membresía no eliminará la cuenta ni provocará la pérdida de créditos acumulados.

#### 3.5.2. Movimiento de créditos

La entidad Movimiento de créditos representará un cambio confirmado en el saldo de una cuenta.

Cada movimiento afectará directamente a una única cuenta de créditos.

Una cuenta podrá tener cero o varios movimientos.

El movimiento deberá permitir identificar:

- Cuenta afectada.
- Fecha y hora de la operación.
- Tipo de operación.
- Cantidad de créditos.
- Sentido del movimiento: abono o cargo.
- Motivo o concepto.
- Origen de la operación.
- Destino o beneficiario, cuando corresponda.
- Responsable administrativo, cuando proceda.
- Comentario, cuando sea obligatorio.
- Recurso u operación relacionados.
- Saldo resultante obligatorio tras cada movimiento.

La cantidad representará una magnitud positiva. El tipo y sentido del movimiento determinarán si incrementa o reduce el saldo.

Todos los movimientos confirmados se conservarán en el historial.

No se permitirá modificar ni eliminar movimientos confirmados como procedimiento ordinario de corrección.

#### 3.5.3. Tipos de operaciones

El modelo deberá permitir representar los movimientos derivados de las operaciones definidas en R04:

- Asignaciones de créditos por membresía.
- Incrementos administrativos de saldo.
- Reducciones administrativas de saldo.
- Transferencias promocionales.
- Consumos asociados a reservas.
- Devoluciones por cancelaciones válidas.

Las asignaciones por membresía y los incrementos administrativos abonarán créditos en una cuenta.

Los consumos y reducciones administrativas producirán cargos.

Las devoluciones generarán nuevos abonos relacionados con el consumo original.

Las operaciones sin otra cuenta participante, como las asignaciones automáticas por membresía, no necesitarán una cuenta de origen ficticia.

#### 3.5.4. Transferencias entre cuentas

Una transferencia promocional trasladará créditos desde la cuenta de un establecimiento a la cuenta de un usuario registrado.

La transferencia generará dos movimientos:

- Un cargo en la cuenta del establecimiento.
- Un abono por la misma cantidad en la cuenta del usuario beneficiario.

Ambos movimientos quedarán vinculados mediante una referencia común a la operación de transferencia.

No será necesario crear una entidad conceptual independiente de transferencia.

Los dos movimientos deberán confirmarse de forma conjunta para impedir que se complete únicamente uno de ellos.

El importe abonado al usuario deberá coincidir exactamente con el descontado al establecimiento.

Los gestores solamente podrán transferir créditos desde la cuenta del establecimiento que tengan asignado.

No se contemplarán transferencias entre usuarios ni transferencias libres entre establecimientos.

#### 3.5.5. Relación con membresías y reservas

Las asignaciones por membresía deberán conservar información suficiente para identificar el periodo asociado al abono y el mes natural al que correspondan. La base es de 1.200 créditos enteros por mes completo; se aplica proporcionalidad por días y redondeo al entero más cercano con los medios hacia arriba. Por usuario y mes se concede solo la diferencia positiva entre el total proporcional redondeado de la cobertura y lo ya asignado.

Esto permitirá aplicar las reglas proporcionales de R04 sin duplicar asignaciones.

Los consumos por reservas deberán quedar vinculados a la reserva que los haya originado.

Cuando una cancelación válida genere una devolución, el nuevo movimiento deberá relacionarse con la reserva y con el consumo original.

La cantidad devuelta corresponderá a los créditos efectivamente consumidos en la reserva.

No dependerá del coste que tenga el recurso en el momento de la cancelación.

Una reserva gratuita no requerirá un movimiento de consumo ni de devolución.

#### 3.5.6. Integridad y consistencia

Las operaciones de créditos deberán respetar las siguientes restricciones:

- Ninguna cuenta podrá presentar un saldo negativo.
- No se permitirán movimientos con cantidad nula o negativa.
- Las transferencias deberán conservar la misma cantidad en el cargo y el abono.
- Los movimientos de una misma operación deberán mantenerse relacionados.
- Una reserva no podrá generar consumos duplicados.
- Una cancelación no podrá generar devoluciones duplicadas.
- Las asignaciones automáticas por membresía no podrán duplicarse.
- Los movimientos confirmados conservarán su información histórica.

La validación del saldo y su modificación deberán realizarse de forma consistente, incluso cuando se produzcan operaciones simultáneas.

Las reglas de autorización deberán aplicarse en el backend.

Los movimientos funcionales complementarán el registro administrativo común definido en D08, sin duplicar innecesariamente su información.

#### 3.5.7. Aspectos pendientes

I04 verifica localmente saldos, asignaciones, ajustes y transferencias. I05 integra consumo y reintegro con reservas. La lista conserva las dependencias identificadas al diseñar el modelo.

- Integración en los servicios del XOR de titularidad de `credit_accounts`, ya materializado y probado en SQL.
- Integración en los servicios de las claves y restricciones declarativas del apartado 4, ya materializadas; las invariantes transaccionales siguen pendientes.
- Implementación de la actualización transaccional del saldo actual y del saldo resultante de cada movimiento.
- Generación cliente y validación backend del UUID v4 de API-135 y pareja completa de transferencia con importes iguales según 5.4.4 pendientes; tipo UUID, versión y variante e índice identificador–sentido ya probados en SQL.
- Materialización del bloqueo de cuenta y del orden ascendente de las dos cuentas en transferencias de 5.4.3–5.4.4; concreción y pruebas de la coordinación conjunta con reservas y auditoría según AT-21. El orden común de 5.4.11 continúa propuesto y pendiente de validación.
- Implementación del control de reintentos por acumulado mensual en asignaciones y mediante las referencias de reserva en consumos y devoluciones.
- Mecanismos que apliquen los créditos enteros y el redondeo confirmado sobre el acumulado por usuario y mes.
- Implementación de las referencias a reservas y periodos de membresía, con asignación acumulada y bloqueo de cuenta definidos en 4.3.3.

**Trazabilidad:** R02, R03, R04, R10, R12, CU-10, CU-14, CU-22, CU-25 y CU-26.

### 3.6. Rutas

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D07)

CafeRacer utilizará un modelo de rutas reutilizables que permita representar sus características, puntos del recorrido, archivos asociados, responsabilidad administrativa y estado de publicación.

Las rutas podrán existir independientemente de las salidas organizadas y reutilizarse en distintas actividades.

#### 3.6.1. Entidad conceptual de ruta

La entidad Ruta representará un recorrido para motos registrado en CafeRacer.

Deberá conservar la información necesaria para describir el recorrido y sus características principales.

Entre los datos contemplados se encuentran:

- Nombre.
- Descripción breve y descripción completa.
- Zona o ámbito geográfico.
- Distancia aproximada.
- Duración estimada.
- Dificultad: fácil, media o difícil.
- Tipo de recorrido: circular o lineal.
- Porcentaje aproximado de recorrido offroad.
- Estado de publicación.
- Responsabilidad administrativa.
- Establecimiento de origen, cuando corresponda.

Las distancias, duraciones y demás características informativas serán introducidas durante la gestión de las rutas y no se calcularán automáticamente mediante servicios externos.

#### 3.6.2. Puntos del recorrido

Se identifica la entidad conceptual Punto del recorrido.

Para publicar una ruta o asociarla a una salida organizada, deberá disponer de:

- Un punto de salida.
- Un punto de llegada.
- Cero o varios puntos intermedios.

Los borradores pueden estar incompletos. Cada punto conserva posición única y coordenadas propias obligatorias, incluso si referencia un establecimiento; se permiten coordenadas y establecimientos repetidos. Salida y llegada ocupan los extremos inicial y final del recorrido.

Un punto podrá corresponder a un establecimiento CafeRacer, pero esta relación no será obligatoria.

Latitud y longitud se representan mediante NUMERIC(9,6), con rangos de −90 a 90 y de −180 a 180. No se incorpora PostGIS ni un catálogo independiente de puntos geográficos.

#### 3.6.3. Origen y responsabilidad administrativa

El modelo distinguirá entre el establecimiento de origen de una ruta y su responsabilidad administrativa actual.

El establecimiento de origen permitirá identificar la procedencia de las rutas creadas por gestores.

Este dato se conservará aunque la ruta pase posteriormente a estar administrada por la central.

Las rutas creadas directamente por el administrador general no necesitarán un establecimiento de origen.

La responsabilidad administrativa distinguirá entre:

- Gestión de un establecimiento.
- Gestión de la administración central.

Una ruta bajo gestión de un establecimiento solo podrá ser modificada por un gestor autorizado de dicho local o por el administrador general, respetando las reglas de protección del recorrido.

Las rutas bajo gestión central no podrán ser modificadas por el gestor del establecimiento que las creó.

El origen de una ruta no determinará por sí solo los permisos de modificación.

#### 3.6.4. Publicación y transferencia de gestión

El estado de publicación será independiente de la responsabilidad administrativa.

El modelo permitirá distinguir las siguientes situaciones:

- Ruta no publicada.
- Ruta publicada en el catálogo oficial.
- Ruta retirada del catálogo tras haber sido publicada.

Las rutas creadas por gestores permanecerán inicialmente sin publicar y bajo gestión de su establecimiento.

El administrador general será el único perfil autorizado para publicar rutas en el catálogo oficial o retirarlas.

La primera publicación oficial transferirá de forma permanente la responsabilidad de gestión a la administración central.

La retirada posterior del catálogo público no devolverá la responsabilidad al establecimiento de origen.

Una ruta retirada podrá publicarse nuevamente sin que cambie su responsabilidad administrativa.

Las rutas creadas directamente por el administrador general estarán bajo gestión central desde su creación, aunque todavía no se hayan publicado.

La publicación y retirada no eliminarán las relaciones existentes con salidas organizadas.

#### 3.6.5. Relaciones con salidas organizadas

Cada salida organizada deberá estar asociada a una ruta.

Una misma ruta podrá utilizarse en varias salidas organizadas, incluidas actividades de diferentes establecimientos cuando se cumplan las condiciones de acceso y gestión establecidas.

Las salidas podrán utilizar:

- Rutas publicadas en el catálogo oficial.
- Rutas no publicadas que continúen bajo gestión del establecimiento organizador.

La información necesaria del recorrido podrá mostrarse desde la ficha de una salida autorizada aunque la ruta no esté publicada como contenido independiente.

Esta consulta no supondrá la publicación de la ruta en el catálogo oficial.

#### 3.6.6. Protección de los recorridos

Cuando una ruta esté asociada a una salida no finalizada con reservas confirmadas, deberán protegerse sus características esenciales.

La protección comprenderá:

- Los puntos del recorrido y su orden.
- La zona geográfica.
- La distancia aproximada.
- La duración estimada.
- La dificultad.
- El tipo de recorrido.
- El porcentaje offroad.
- La incorporación o sustitución del archivo GPX.

Estas modificaciones estarán bloqueadas mientras exista alguna salida asociada que cumpla las condiciones anteriores.

La restricción será aplicable tanto a los gestores como al administrador general.

Podrán modificarse las descripciones y las imágenes siempre que no se alteren las características esenciales del recorrido.

La protección se determinará a partir de las relaciones entre Ruta, Salida organizada y Reserva.

No será necesario almacenar un estado permanente de bloqueo de la ruta.

Las reservas canceladas no bloquearán por sí solas estas modificaciones.

#### 3.6.7. Relación con archivos multimedia

Las rutas podrán disponer de una imagen principal, imágenes adicionales y un archivo GPX opcional.

La representación general de los archivos y sus asociaciones se recoge en el apartado 3.11.

Cada ruta podrá tener como máximo un archivo GPX asociado en un momento determinado.

La descarga del GPX estará sujeta a los controles de R06: membresía y contexto en acceso ordinario, o revisión directa por administrador general autenticado y activo según API-183.

La existencia de una ruta publicada no concederá por sí sola permiso para descargar su GPX.

#### 3.6.8. Relaciones y cardinalidades

Se establecen las siguientes relaciones conceptuales:

- Un establecimiento podrá ser origen de cero o varias rutas.
- Cada ruta tendrá cero o un establecimiento de origen.
- Las rutas creadas directamente por la administración central no tendrán establecimiento de origen.
- Cada ruta tendrá una única responsabilidad administrativa vigente: gestión central o gestión de su establecimiento de origen.
- Una ruta bajo gestión de un establecimiento deberá conservar la referencia al establecimiento que tiene autorizada su administración.
- Una ruta creada por un gestor permanecerá inicialmente bajo gestión de su establecimiento y sin publicar.
- La primera publicación oficial transferirá permanentemente su gestión a la administración central.
- La retirada posterior no modificará esa responsabilidad.

Respecto a los puntos del recorrido:

- Una ruta en borrador puede tener cero o varios puntos.
- Para publicar o asociar a una salida se exige exactamente un punto de salida y uno de llegada, correctamente ordenados.
- Cada ruta podrá tener cero o varios puntos intermedios.
- Cada punto pertenecerá exactamente a una ruta.
- Los puntos conservarán su orden dentro del recorrido.
- Cada punto podrá estar asociado a cero o un establecimiento CafeRacer.
- Un establecimiento podrá aparecer en varios puntos de una misma ruta o de rutas diferentes; las coordenadas también pueden repetirse.

Respecto a las salidas organizadas:

- Una ruta podrá utilizarse en cero o varias salidas.
- Cada salida organizada tendrá exactamente una ruta.
- Las rutas publicadas podrán utilizarse en salidas de distintos establecimientos.
- Las rutas no publicadas bajo gestión local solamente podrán utilizarse en salidas del establecimiento que las administra y deberán tener el recorrido completo y correctamente ordenado.

Respecto a los archivos:

- Cada ruta podrá disponer de cero o un archivo GPX.
- Las imágenes se relacionarán con la ruta mediante las asociaciones específicas definidas en D05.

El estado de publicación, el establecimiento de origen y la responsabilidad administrativa deberán mantenerse diferenciados.

La protección de las características esenciales del recorrido se determinará mediante las relaciones con salidas organizadas no finalizadas y sus reservas confirmadas.

No será necesario almacenar una entidad o estado independiente para representar el bloqueo.

Los mecanismos relacionales para garantizar estas restricciones se definen en el apartado 4 y se concretan físicamente en el 5; su materialización declarativa y pruebas SQL locales están acreditadas en I00.2. Los servicios posteriores y las pruebas ejecutadas figuran en el [seguimiento de implementación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación).

#### 3.6.9. Aspectos pendientes

I03.2 e I03.6 cubren las consultas, el recorrido y la gestión de rutas. I06.1 incorpora imágenes y GPX. La lista conserva las dependencias identificadas al diseñar el modelo.

- Integración de `routes` en los servicios conforme al apartado 4; esquema SQL materializado.
- Integración en los servicios de las claves y restricciones declarativas del apartado 4, ya materializadas; las invariantes transaccionales siguen pendientes.
- Integración de `route_points`: coordenadas y unicidades materializadas; recorrido completo y su protección pendientes en los servicios.
- Integración de las referencias diferenciadas de origen y responsabilidad ya materializadas; transiciones y autorización pendientes.
- Las transiciones irreversibles de gestión central y la protección del recorrido de 5.4.6 siguen pendientes en los servicios. Los tipos de distancia en kilómetros, duración en minutos y sus restricciones de 5.1.10 están materializados y probados en SQL local.
- Validaciones de publicación y retirada.
- Comprobaciones de protección mediante las relaciones con salidas organizadas y reservas confirmadas.
- Integración de los cambios administrativos con el registro común de trazabilidad.

No se contempla un sistema independiente de solicitudes de aprobación, modificación o retirada de rutas oficiales.

**Trazabilidad:** R02, R06, R08, R10, R12, CU-03, CU-15, CU-19 y CU-27.

### 3.7. Eventos, salidas organizadas y aparcamiento

**Estado:** MODELO CONCEPTUAL CONFIRMADO — MODELO LÓGICO EN EL APARTADO 4 — GESTIÓN LOCAL EN I03.7 E I05

CafeRacer distinguirá tres tipos de recursos vinculados a los establecimientos: eventos, salidas organizadas y bloques de aparcamiento.

Cada tipo conservará sus características y reglas de negocio, compartiendo el sistema de reservas definido en D01 cuando admita reservas.

#### 3.7.1. Eventos

La entidad Evento representará una actividad programada por un establecimiento CafeRacer.

Cada evento tendrá un establecimiento organizador, información descriptiva y fechas y horas de inicio y finalización prevista.

Se distinguirán tres modalidades:

- Evento informativo, sin nuevas reservas.
- Evento reservable por usuarios registrados.
- Evento reservable exclusivamente por miembros activos.

Los eventos informativos no tendrán capacidad reservable, periodo de inscripción ni coste en créditos. Un evento reservable podrá convertirse en informativo cuando no tenga reservas confirmadas, aunque conserve canceladas. Estas filas y sus referencias históricas permanecerán intactas; la nueva modalidad no admitirá nuevas reservas. La coherencia de campos y la coordinación transaccional se concretan en 5.3.10 y 5.4.7.

Los eventos reservables deberán disponer de capacidad, periodo de inscripción y coste en créditos, que podrá ser igual a cero.

El estado de publicación será independiente del estado de cancelación.

Cada evento pertenecerá a un único establecimiento. Un establecimiento podrá organizar varios eventos.

Un evento reservable podrá tener varias reservas, respetando su capacidad y las reglas de R10.

#### 3.7.2. Salidas organizadas

La entidad Salida organizada representará una actividad motera programada por un establecimiento.

Cada salida deberá estar asociada a:

- Un establecimiento organizador.
- Una ruta existente.
- Una fecha y hora de inicio.
- Una fecha y hora de finalización prevista.
- Un punto de encuentro.
- Una capacidad máxima.
- Un periodo de inscripción.
- Un coste en créditos, que podrá ser cero.

También podrá conservar información descriptiva, condiciones de participación e imágenes.

La publicación y la cancelación deberán poder representarse de manera independiente.

La reserva de plazas estará limitada a usuarios con membresía activa en el momento de confirmarla.

Cada salida tendrá exactamente una ruta asociada. Una ruta podrá utilizarse en varias salidas.

Cada salida pertenecerá a un único establecimiento, que podrá organizar varias salidas.

#### 3.7.3. Bloques de aparcamiento

La entidad Bloque de aparcamiento representará un conjunto de plazas disponibles en un establecimiento durante una franja horaria determinada.

Cada bloque deberá conservar:

- Establecimiento al que pertenece.
- Fecha y horario de inicio y finalización.
- Capacidad máxima.
- Coste en créditos, que podrá ser cero.
- Estado de cancelación.

Los bloques no representarán plazas físicas numeradas ni requerirán una entidad independiente de plaza.

Un establecimiento podrá disponer de varios bloques.

Los bloques activos de un mismo establecimiento no podrán tener franjas horarias solapadas.

La cancelación de un bloque conservará su historial y no impedirá crear otro para la misma franja.

No se contempla un estado independiente de publicación para los bloques de aparcamiento.

#### 3.7.4. Relaciones con las reservas

Los tres recursos se relacionarán con la entidad conceptual común Reserva, definida en D01.

Cada reserva corresponderá a un único recurso reservable y a una única plaza.

Los eventos informativos no admitirán nuevas reservas.

La disponibilidad efectiva de un recurso se determinará a partir de su capacidad y del número de reservas confirmadas.

Las reservas canceladas no consumirán capacidad.

La confirmación de reservas deberá respetar las condiciones específicas de acceso, inscripción, disponibilidad y créditos de cada recurso.

#### 3.7.5. Restricciones de modificación y cancelación

Cuando existan reservas confirmadas, deberán protegerse las condiciones esenciales del recurso correspondiente.

La capacidad podrá modificarse siempre que no quede por debajo del número de reservas confirmadas.

Los cambios de fechas, horarios, establecimiento, condiciones de acceso o ruta asociada quedarán sujetos a las restricciones específicas de R07, R08 y R09.

El coste en créditos no podrá modificarse mientras existan reservas confirmadas. Los bloques de aparcamiento finalizados o cancelados no admiten modificaciones y se conservan para consulta histórica; se consideran finalizados desde el instante de fin inclusive.

Las cancelaciones válidas de recursos deberán cancelar las reservas afectadas y devolver los créditos efectivamente consumidos, conservando sus históricos.

Las cancelaciones administrativas solamente podrán realizarse antes de la finalización prevista del recurso.

Las modificaciones y cancelaciones deberán comprobarse en el backend y mantener la consistencia de los datos.

#### 3.7.6. Aspectos pendientes de implementación

I03.7 e I05 cubren gestión de actividades, aparcamiento y coordinación de capacidad en los casos probados. La lista conserva las dependencias identificadas al diseñar el modelo.

- Integración en los servicios de los atributos del apartado 4, ya materializados en SQL.
- Integración de las cardinalidades y obligatoriedad confirmadas; las garantías declarativas están materializadas en SQL.
- Integración funcional de estados y modalidades; sus dominios SQL están materializados.
- La coordinación funcional de capacidad de 5.4.7 sigue pendiente. La exclusión de bloques de 5.3.11 y los CHECK de cierre de inscripción están materializados y probados en SQL local; no acreditan todavía el control de apertura ni el aforo del servicio.
- Implementación de los vínculos definidos con el modelo común de reservas.
- Control de concurrencia y operaciones transaccionales.

**Trazabilidad:** R05, R07, R08, R09, R10, CU-04, CU-11, CU-12, CU-13, CU-17, CU-18 y CU-20.

### 3.8. Reservas

**Estado:** MODELO CONCEPTUAL CONFIRMADO (D01) — MODELO LÓGICO EN EL APARTADO 4 — RESERVAS VERIFICADAS EN EL ALCANCE LOCAL DE I05 E I06.4

CafeRacer utilizará una entidad conceptual común Reserva para gestionar las plazas reservadas por usuarios registrados en eventos, salidas organizadas y bloques de aparcamiento.

El modelo permitirá aplicar reglas comunes de confirmación, cancelación, capacidad y créditos, respetando las condiciones particulares de cada tipo de recurso.

#### 3.8.1. Entidad conceptual de reserva

La entidad Reserva representará la confirmación de una única plaza para un usuario registrado en un recurso reservable de CafeRacer.

La información conceptual contemplará:

- Identificador de la reserva.
- Usuario titular.
- Tipo de recurso reservado.
- Referencia al recurso concreto.
- Identificación del establecimiento correspondiente.
- Fecha y hora de confirmación.
- Estado de la reserva.
- Cantidad de créditos efectivamente consumida.
- Referencia al movimiento de consumo, cuando exista.
- Fecha y origen de la cancelación, cuando corresponda.
- Referencia al movimiento de devolución, cuando exista.

Dentro del alcance inicial, las reservas podrán encontrarse en dos estados:

- Confirmada.
- Cancelada.

No se incorporarán estados adicionales sin una necesidad funcional previamente documentada.

#### 3.8.2. Relaciones y cardinalidades

Cada reserva pertenecerá exactamente a un usuario registrado.

Un usuario podrá conservar varias reservas a lo largo del tiempo.

Cada reserva estará asociada exactamente a uno de los siguientes tipos de recurso, que debe admitirla en el momento de confirmarla:

- Evento reservable.
- Salida organizada.
- Bloque de aparcamiento.

Se establecerán tres relaciones conceptuales explícitas entre Reserva y los tipos de recurso correspondientes.

Estas relaciones estarán sujetas a una restricción de exclusividad total (XOR):

- Una reserva deberá tener un recurso asociado.
- Solamente una de las tres relaciones podrá existir para una misma reserva.
- No se admitirán reservas sin recurso ni reservas vinculadas simultáneamente a distintos tipos.

Desde la perspectiva de cada recurso, podrá existir un número variable de reservas confirmadas o canceladas.

Las cardinalidades serán:

- Usuario → Reserva: 0..N.
- Reserva → Usuario: exactamente 1.
- Evento reservable → Reserva: 0..N.
- Salida organizada → Reserva: 0..N.
- Bloque de aparcamiento → Reserva: 0..N.
- Reserva → Recurso reservable: exactamente 1, entre los tres tipos admitidos.

Los eventos informativos no admitirán nuevas reservas. Las relaciones anteriores se conservan para reservas canceladas aunque el evento pase posteriormente a informativo, conforme a 3.7.1 y 5.4.7.

Un usuario podrá mantener como máximo una reserva confirmada sobre un mismo recurso.

Esta restricción se aplicará independientemente del tipo de recurso reservado.

Las reservas canceladas permanecerán almacenadas y no impedirán realizar posteriormente una nueva reserva válida sobre el mismo recurso.

Cada reserva deberá conservar la identificación histórica del establecimiento al que estaba asociado el recurso en el momento de su confirmación, con independencia de las modificaciones posteriores del recurso.

La FK obligatoria `rsv_est_historical_id` queda confirmada en 4.1.15 y 5.1.15: se valida contra el recurso al confirmar y se conserva inmutable después. La FK y su protección por permisos están materializadas; la validación funcional contra el recurso y sus pruebas siguen pendientes.

La representación relacional utilizará referencias que permitan garantizar la integridad de las asociaciones y su exclusividad.

Los mecanismos técnicos se definen en los apartados 4 y 5 para PostgreSQL; su materialización declarativa y pruebas SQL locales están acreditadas en I00.2. Los servicios posteriores y las pruebas ejecutadas figuran en el [seguimiento de implementación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación).

#### 3.8.3. Exclusividad y control de capacidad

Cada reserva confirmada ocupará una única plaza de su recurso.

Un mismo usuario no podrá mantener más de una reserva confirmada para un mismo evento, salida organizada o bloque de aparcamiento.

Las reservas canceladas permanecerán almacenadas, pero no ocuparán capacidad.

Una reserva cancelada no impedirá que su titular realice posteriormente otra reserva válida sobre el mismo recurso.

La capacidad disponible se determinará considerando la capacidad máxima del recurso y sus reservas confirmadas.

La confirmación deberá impedir que las reservas superen la capacidad disponible, incluso cuando se produzcan solicitudes simultáneas.

Los mecanismos previstos para garantizar estas restricciones se definen en los apartados 4 y 5; el alcance verificado en reservas se registra en I05.

#### 3.8.4. Condiciones de confirmación

Antes de confirmar una reserva, el backend deberá comprobar las condiciones correspondientes.

Entre ellas:

- Existencia y estado activo de la cuenta.
- Existencia del recurso.
- Estado activo del establecimiento.
- Disponibilidad del recurso.
- Cumplimiento del periodo de inscripción o reserva.
- Existencia de capacidad disponible.
- Ausencia de una reserva confirmada equivalente.
- Membresía activa cuando sea obligatoria.
- Saldo suficiente cuando exista un coste en créditos.

Las condiciones de acceso dependerán del recurso:

- Eventos generales: cuenta registrada activa.
- Eventos exclusivos: membresía activa.
- Salidas organizadas: membresía activa.
- Aparcamiento: cuenta registrada activa.

Los eventos informativos no admitirán nuevas reservas.

La expiración de una membresía después de confirmar una reserva exclusiva no provocará su cancelación.

#### 3.8.5. Relación con los movimientos de créditos

Las reservas utilizarán el sistema de créditos definido en R04 y las entidades conceptuales de D02.

Cuando un recurso tenga un coste superior a cero, la confirmación generará el movimiento de consumo correspondiente en la cuenta del usuario.

Las reservas gratuitas no requerirán un movimiento de débito.

La reserva deberá conservar la cantidad efectivamente consumida, independientemente de los cambios posteriores del coste del recurso.

Las cancelaciones válidas con derecho a devolución generarán un movimiento independiente de reintegro.

La devolución se calculará a partir del consumo original, no del coste actual del recurso.

El movimiento de consumo y el de devolución deberán mantener sus referencias funcionales correspondientes.

Las operaciones deberán impedir consumos y devoluciones duplicados.

No se modificarán ni eliminarán movimientos históricos para representar cancelaciones o correcciones.

#### 3.8.6. Cancelación de reservas

La cancelación modificará el estado de la reserva sin eliminarla del historial.

Las cancelaciones voluntarias deberán respetar los siguientes plazos:

- Eventos: hasta 24 horas antes de su inicio.
- Salidas organizadas: hasta 24 horas antes de su inicio.
- Aparcamiento: antes del comienzo de la franja reservada, conforme a CU-14.

Los gestores podrán cancelar reservas individuales de los recursos de su establecimiento.

El administrador general podrá cancelar reservas de cualquier establecimiento.

Las cancelaciones administrativas no dependerán de los plazos voluntarios, pero solamente podrán realizarse antes de la finalización prevista del servicio correspondiente.

También se contemplarán las cancelaciones automáticas derivadas de:

- Cancelación del recurso reservado.
- Desactivación administrativa de una cuenta con reservas futuras confirmadas.

El origen de la cancelación deberá ser identificable.

Las cancelaciones válidas deberán liberar la capacidad ocupada y devolver los créditos consumidos cuando corresponda.

Una reserva ya cancelada no podrá generar una segunda devolución.

#### 3.8.7. Conservación histórica y consistencia

Las reservas confirmadas y canceladas deberán conservarse para permitir su consulta histórica.

Los usuarios podrán consultar sus propias reservas.

Los gestores podrán consultar las reservas de los recursos correspondientes a su establecimiento.

El administrador general podrá consultar las reservas de todos los establecimientos.

Las operaciones de confirmación y cancelación deberán mantener la consistencia entre:

- Estado de la reserva.
- Capacidad disponible del recurso.
- Saldo de créditos del usuario.
- Movimientos de consumo y devolución.
- Estado del recurso correspondiente.

No deberá confirmarse una reserva si falla el consumo de créditos requerido.

Tampoco deberá completarse una cancelación con devolución si la operación deja inconsistencias entre la reserva y los movimientos de créditos.

Las operaciones relevantes quedarán sujetas a las reglas de trazabilidad de R12.

#### 3.8.8. Aspectos pendientes

I05 verifica localmente confirmaciones, consultas, cancelaciones y reintegros. I06.4 integra la cancelación por desactivación. La lista conserva las dependencias identificadas al diseñar el modelo.

- Integración de las tres FK excluyentes de `reservations`, ya materializadas y probadas en SQL.
- Integración en los servicios de las claves y restricciones declarativas del apartado 4, ya materializadas; las invariantes transaccionales siguen pendientes.
- Implementación de la unicidad condicionada y coherencia de cancelación de 5.3.12; la FK histórica obligatoria queda confirmada en 5.1.15, materializada y protegida por permisos, con integración funcional pendiente.
- Control transaccional de capacidad y concurrencia.
- Integración de los movimientos y sus referencias ya materializadas, con sus efectos transaccionales.
- Integración de los flujos de cancelación con origen y responsable; dominios y coherencia de fila ya materializados.
- Coordinación de cancelaciones múltiples y devoluciones.
- Implementación de consultas según los permisos.

**Trazabilidad:** R02, R03, R04, R07, R08, R09, R10, R12, CU-11, CU-12, CU-13, CU-14, CU-21 y CU-24.

### 3.9. Merchandising

**Estado:** MODELO CONCEPTUAL CONSOLIDADO — MODELO LÓGICO EN EL APARTADO 4 — CONSULTA Y GESTIÓN LOCALES EN I03.4 E I03.8, CON GALERÍAS EN I06.1

CafeRacer dispondrá de un catálogo global de productos de merchandising, común para todos los establecimientos de la franquicia.

El catálogo tendrá carácter informativo y permitirá consultar productos, características, imágenes y precios.

Su administración corresponderá exclusivamente al administrador general.

No se desarrollarán operaciones de comercio electrónico.

#### 3.9.1. Entidad conceptual de producto

Se identifica la entidad conceptual Producto de merchandising.

Cada producto representará un artículo del catálogo general de CafeRacer.

La información conceptual contemplará:

- Identificador del producto.
- Nombre.
- Descripción.
- Categoría.
- Precio en euros.
- Imagen principal.
- Imágenes adicionales, cuando corresponda.
- Tallas, colores y otras características descriptivas.
- Estado de publicación.

Los productos podrán conservarse como borradores aunque todavía no dispongan de todos los datos necesarios para su publicación.

La información proporcionada deberá respetar las validaciones correspondientes.

#### 3.9.2. Categorías y características descriptivas

Cada producto podrá clasificarse mediante una de las siguientes categorías predefinidas:

- Ropa.
- Accesorios.
- Complementos.
- Otros.

Las categorías tendrán valores controlados y no requerirán una entidad de administración independiente.

Todo producto publicado deberá tener una categoría válida.

Las categorías se representan mediante `mpr_category` en 4.1.16 y los códigos `clothing`, `accessories`, `complements` y `other` se concretan en 5.3.14; su implementación permanece pendiente.

Las tallas, colores y otras características opcionales tendrán carácter exclusivamente descriptivo.

No se generarán productos independientes por cada combinación de talla, color u otra característica.

Tampoco se representarán existencias, precios diferenciados ni identificadores comerciales independientes para estas combinaciones.

#### 3.9.3. Precio de los productos

Cada producto publicado deberá disponer de un precio válido que cumpla estas condiciones:

- Importe positivo.
- Expresado en euros.
- Precisión de dos decimales.
- Presentación pública con IVA incluido.

El precio será único para toda la franquicia.

La representación relacional utilizará un tipo decimal adecuado para evitar errores de precisión.

No se contemplarán cálculos fiscales, descuentos, promociones comerciales ni precios específicos por establecimiento.

Los borradores podrán conservarse sin un precio definitivo mientras no se publiquen.

#### 3.9.4. Relaciones con imágenes

Las imágenes de merchandising utilizarán el modelo común de archivos definido en D05.

Cada producto podrá disponer de:

- Una imagen principal.
- Cero o varias imágenes adicionales.

La imagen principal será obligatoria para publicar el producto, pero podrá faltar en un borrador.

Las imágenes adicionales serán opcionales y podrán presentarse mediante una galería sencilla.

Las relaciones deberán permitir distinguir la imagen principal y conservar el orden de las imágenes adicionales cuando corresponda.

No se creará un sistema multimedia independiente para merchandising.

#### 3.9.5. Estados y reglas de publicación

Cada producto tendrá uno de los siguientes estados:

- Borrador.
- Publicado.
- Retirado.

Los nuevos productos se crearán como borradores.

La publicación requerirá que el producto disponga de todos los datos obligatorios válidos:

- Nombre.
- Descripción.
- Categoría válida.
- Precio positivo con dos decimales.
- Imagen principal válida.

Los productos publicados podrán consultarse desde el catálogo público.

Los borradores y los productos retirados solamente podrán consultarse mediante las herramientas administrativas autorizadas.

La retirada no supondrá la eliminación física del producto ni de sus imágenes asociadas.

Un producto retirado podrá volver a publicarse cuando cumpla las condiciones correspondientes.

Las modificaciones de productos publicados deberán mantener la validez de sus datos obligatorios.

#### 3.9.6. Relaciones conceptuales y administración

El catálogo estará formado por los productos de merchandising de CafeRacer.

No se necesitarán catálogos independientes para cada establecimiento.

Cada producto tendrá una categoría válida cuando se encuentre publicado.

Un mismo valor de categoría podrá utilizarse en varios productos.

Cada producto podrá relacionarse con archivos de imagen mediante las asociaciones específicas de D05.

No existirán relaciones de inventario, disponibilidad comercial o precios por establecimiento.

El administrador general podrá crear, modificar, publicar y retirar productos.

Los gestores de establecimiento no podrán realizar operaciones administrativas sobre el catálogo.

La consulta pública únicamente recuperará productos publicados.

Las búsquedas por nombre y los filtros por categoría utilizarán los datos de los propios productos, sin requerir entidades funcionales adicionales.

Las operaciones administrativas relevantes estarán sujetas a la trazabilidad definida en R12.

#### 3.9.7. Límites del modelo

El modelo inicial no contemplará:

- Existencias ni control de stock.
- Disponibilidad por establecimiento.
- Variantes comerciales independientes.
- Administración dinámica de categorías.
- Carrito de compra.
- Pedidos y envíos.
- Pagos online.
- Reservas de artículos.
- Historial de compras.
- Precios específicos por establecimiento.

La ficha pública informará de que la disponibilidad deberá consultarse presencialmente en los establecimientos CafeRacer.

Esta información no requerirá almacenar cantidades disponibles ni relaciones de stock.

#### 3.9.8. Aspectos pendientes

I03.4 e I03.8 cubren el catálogo y la gestión administrativa. I06.1 incorpora las galerías. La lista conserva las dependencias identificadas al diseñar el modelo.

- Integración de `merchandise_products` en los servicios; diseño físico de 5.1.16 y 5.3.14 materializado y probado en SQL.
- Integración de los códigos de categoría y estados de 5.3.14; dominios SQL materializados.
- Integración de las características descriptivas, ya materializadas como `TEXT` opcional, sin variantes comerciales.
- Implementación y pruebas de la validación de entrada de dos decimales; almacenamiento `NUMERIC(12,2)` y rango positivo ya probados en SQL.
- Restricciones de publicación y validación.
- Implementación de las asociaciones de imágenes definidas en el apartado 4.
- Restricciones de integridad y estados.
- Implementación de consultas públicas y administrativas.

**Trazabilidad:** R02, R11, R12, CU-05 y CU-28.

### 3.10. Trazabilidad de operaciones

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D08)

CafeRacer utilizará un registro común de operaciones administrativas relevantes, complementario a los históricos funcionales de la aplicación.

El objetivo será conservar la información necesaria para identificar quién realizó una operación, cuándo se produjo, qué recurso resultó afectado y qué modificación se llevó a cabo.

El registro deberá mantener una estructura sencilla, evitando duplicidades y funcionalidades de auditoría avanzada que excedan el alcance del TFG.

#### 3.10.1. Entidad conceptual de registro de operación

Se identifica la entidad conceptual Registro de operación.

Cada registro representará una operación administrativa relevante completada correctamente.

La información conceptual contemplará:

- Identificador del registro.
- Fecha y hora de la operación.
- Usuario responsable, cuando corresponda.
- Identificación del sistema para operaciones automáticas.
- Tipo de operación realizada.
- Tipo de recurso afectado.
- Identificador del recurso afectado.
- Información relevante del cambio.
- Valores anteriores y nuevos, cuando sean necesarios.
- Referencias a registros funcionales relacionados, cuando corresponda.

No será necesario conservar copias completas de los recursos cuando la operación pueda reconstruirse mediante referencias y datos concretos del cambio.

#### 3.10.2. Relaciones conceptuales

Un usuario con permisos administrativos podrá ser responsable de varias operaciones registradas.

Cada operación realizada directamente por un usuario tendrá un responsable identificable.

Las operaciones automáticas deberán poder distinguirse de las realizadas por usuarios.

Cada registro identificará exactamente un recurso principal afectado. Una operación administrativa completa sujeta a auditoría genera un único registro común aunque cambie varias entidades; los demás cambios permanecen en los históricos funcionales.

Cuando corresponda, podrá conservar referencias a movimientos de créditos, reservas u otros registros funcionales relacionados.

La representación relacional utiliza FK específicas a los tipos de recursos administrativos auditables. La operación y su registro obligatorio se confirman transaccionalmente.

#### 3.10.3. Integración con los históricos funcionales

El registro común complementará los mecanismos de conservación histórica definidos en otros ámbitos.

En particular:

- Los movimientos de créditos conservarán su historial específico conforme a R04.
- Las reservas mantendrán sus estados, fechas, causas de cancelación y movimientos asociados conforme a R10.
- Las solicitudes y periodos de membresía conservarán su información histórica conforme a R03.

Las intervenciones administrativas relevantes podrán quedar identificadas en el registro común sin duplicar innecesariamente la información de estas entidades.

No se generarán movimientos de créditos ni reservas adicionales únicamente para registrar trazabilidad.

#### 3.10.4. Operaciones sujetas a trazabilidad

El registro común contemplará las operaciones administrativas relevantes que modifiquen datos o estados de la plataforma.

Entre ellas se encuentran:

- Activación y desactivación de cuentas.
- Asignación y retirada de roles administrativos.
- Asignación y modificación de gestores.
- Confirmación administrativa de membresías.
- Gestión de establecimientos.
- Gestión y publicación de rutas.
- Gestión de eventos y salidas organizadas.
- Gestión de bloques de aparcamiento.
- Gestión del catálogo de merchandising.

Los ajustes de créditos y las cancelaciones administrativas se integrarán con sus respectivos históricos funcionales, incorporando trazabilidad complementaria cuando resulte necesaria.

Las operaciones automáticas deberán conservar la identificación de su origen en los mecanismos funcionales correspondientes.

Las consultas ordinarias y las acciones de navegación no requerirán registros funcionales específicos.

#### 3.10.5. Integridad y conservación

Los registros de operaciones completadas no podrán modificarse ni eliminarse mediante las operaciones ordinarias de CafeRacer.

La operación principal y su registro de trazabilidad deberán mantenerse consistentes.

No deberá confirmarse una modificación administrativa que requiera trazabilidad sin conservar el registro correspondiente.

Los errores de ejecución y los intentos fallidos se tratarán mediante registros técnicos separados.

La corrección de una operación funcional deberá respetar las reglas específicas del ámbito afectado, sin alterar indebidamente sus históricos.

#### 3.10.6. Seguridad y consulta

El registro conservará exclusivamente la información necesaria para reconstruir las operaciones relevantes.

No incluirá:

- Contraseñas ni credenciales.
- Tokens de autenticación o sesión.
- Copias innecesarias de información personal.
- Información ajena a la operación registrada.

Únicamente el administrador general podrá consultar el registro común.

La consulta tendrá carácter exclusivamente de lectura.

Los gestores y usuarios mantendrán acceso únicamente a los históricos funcionales permitidos por sus roles y relaciones con los recursos correspondientes.

La autorización deberá comprobarse en el backend.

#### 3.10.7. Límites del alcance

No se desarrollarán:

- Cuadros de mando avanzados de auditoría.
- Estadísticas específicas de operaciones.
- Exportaciones del registro.
- Sistemas automáticos de alertas.
- Auditorías de seguridad complejas.
- Registros exhaustivos de navegación.

El registro común no sustituirá los mecanismos habituales de registro técnico de la aplicación.

#### 3.10.8. Aspectos pendientes

I06.2 consolida el mecanismo común e I06.3 verifica las consultas administrativas en local. La lista conserva las dependencias identificadas al diseñar el modelo.

- Integración de `operation_records` en el mecanismo común del backend; tabla materializada según el apartado 4.
- Integración en los servicios de las claves y restricciones declarativas del apartado 4, ya materializadas; las invariantes transaccionales siguen pendientes.
- Implementación de las referencias al responsable y la distinción de sistema definidas en el apartado 4.
- Implementación de las FK específicas y su XOR, con el cargo al establecimiento como principal de la transferencia promocional.
- Implementación y pruebas de los 15 códigos confirmados y del mecanismo común de 5.3.16, con resumen `TEXT` y objetos `JSONB` de cambios mínimos.
- Implementación de la reconstrucción de cambios desde los históricos funcionales sin duplicar auditoría.
- Integración transaccional con las operaciones.
- Implementación de la consulta administrativa.

**Trazabilidad:** R02, R03, R04, R10, R12 y CU-29.

### 3.11. Archivos y recursos multimedia

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D05)

CafeRacer utilizará un modelo común para representar los archivos asociados a los diferentes contenidos de la aplicación.

El modelo distinguirá entre la información técnica de los archivos, sus relaciones con las entidades del dominio y las reglas de acceso aplicables.

#### 3.11.1. Entidad conceptual de archivo

Se identifica una entidad conceptual común:

- **Archivo:** representa un recurso almacenado y conserva la información necesaria para identificarlo, localizarlo y conocer sus características técnicas.

Esta entidad permitirá gestionar de forma coherente los metadatos de imágenes y archivos GPX, sin duplicar innecesariamente su representación.

Los atributos del archivo y de sus variantes se recogen en 4.1.17, 5.1.17 y 5.3.15. AT-10 selecciona Vercel Blob privado para conservar los bytes fuera de PostgreSQL. API-B11 define los formatos y el contrato de entrega.

#### 3.11.2. Relaciones de imágenes con contenidos

Las imágenes se asociarán mediante relaciones específicas con las entidades que las utilizan.

El modelo contemplará imágenes de:

- Establecimientos.
- Rutas.
- Eventos.
- Salidas organizadas.
- Productos de merchandising.

Cada contenido podrá disponer de varias imágenes asociadas, respetando las condiciones establecidas para cada tipo de recurso.

Cuando corresponda, deberá distinguirse entre:

- Imagen principal.
- Imágenes adicionales de una galería.

La imagen principal será obligatoria para publicar un producto de merchandising, conforme a R11.

Cada asociación conserva la indicación de principal y la posición en galería. No se repiten archivo ni posición por contenido y se admite como máximo una principal. Un archivo puede reutilizarse en distintos contenidos, conservando por separado los datos de cada asociación.

Las asociaciones deberán mantener la integridad referencial con los contenidos correspondientes. Los archivos aún referenciados, también desde rutas con GPX, no podrán eliminarse físicamente.

La entidad común Archivo conservará los metadatos técnicos, mientras que las relaciones específicas identificarán el contenido al que pertenece cada imagen.

La representación relacional de estas asociaciones se define en el apartado 4 mediante las cinco tablas específicas; su implementación permanece pendiente.

No se incorporará un sistema avanzado de gestión multimedia ni un catálogo independiente de imágenes.

#### 3.11.3. Archivos GPX de rutas

Cada ruta podrá disponer de cero o un archivo GPX asociado.

La existencia de un GPX será opcional y no condicionará la consulta general de la información de la ruta.

El archivo se asociará directamente con la ruta a la que corresponde.

La incorporación y sustitución de archivos GPX deberán respetar los permisos de gestión de las rutas.

No podrán incorporarse ni sustituirse archivos GPX cuando la ruta esté protegida por su asociación con una salida no finalizada que tenga reservas confirmadas.

#### 3.11.4. Protección de descargas GPX

La descarga ordinaria de archivos GPX requiere membresía activa y condiciones de acceso al recurso. El administrador general autenticado y con cuenta activa puede descargar directamente el GPX asociado a cualquier ruta existente para revisarlo, antes o después de publicar y sin membresía activa, según [API-183](api/b06_rutas_y_archivos_gpx.md#api-183--descarga-desde-ruta-publicada). La excepción no se concede al gestor por administrar una ruta ni se aplica a la descarga desde salidas organizadas.

La descarga ordinaria podrá realizarse desde:

- La ficha de una ruta publicada.
- Una salida organizada accesible que utilice una ruta no publicada con un archivo GPX asociado.

La autorización deberá comprobarse en el backend.

Los archivos GPX no deberán quedar accesibles mediante direcciones públicas que permitan eludir esas comprobaciones.

La consulta pública de una ruta no concederá por sí sola permiso para descargar su archivo GPX.

CafeRacer no generará automáticamente archivos GPX.

#### 3.11.5. Almacenamiento y decisiones técnicas pendientes

La base de datos conservará las referencias y los metadatos necesarios para gestionar los archivos.

Se confirma que los archivos físicos se conservarán fuera de PostgreSQL mediante almacenamiento privado; `fil_storage_locator` será interno, opaco y único.

I06.1 acredita galerías y GPX en Development. Quedan abiertos la integración productiva y el borrado físico real. La lista conserva las dependencias identificadas al diseñar el modelo.

- Configuración y materialización del almacenamiento privado Vercel Blob, confirmado en AT-10, conforme al despliegue de AT-11 y la separación de entornos de AT-18.
- Verificación de la entrega de los objetos optimizados en Vercel Blob según 5.3.15 y API-B11.
- Integración de las cinco asociaciones específicas del apartado 4, ya materializadas en SQL.
- Integración de las unicidades de principal, archivo y posición ya materializadas, con las reglas entre filas del servicio.
- Validación de formatos y tamaños de archivo.
- Gestión técnica de sustituciones y archivos sin uso.
- Mecanismo de entrega segura de archivos GPX.

No se contemplan funcionalidades avanzadas de versionado de archivos, carpetas virtuales o gestión independiente de permisos multimedia.

**Trazabilidad:** R05, R06, R07, R08, R11, CU-15, CU-16, CU-17, CU-18, CU-19, CU-23, CU-27 y CU-28.

### 3.12. Relaciones y cardinalidades

**Estado:** RELACIONES Y CARDINALIDADES CONCEPTUALES CONFIRMADAS

Este apartado reúne las principales relaciones entre las entidades de CafeRacer.

Su finalidad es recoger la coherencia global del modelo y servir de referencia al diagrama entidad-relación del apartado 3.13.

Las relaciones detalladas en los apartados anteriores se mantienen como referencia para las reglas específicas de cada ámbito.

Las cardinalidades aquí descritas corresponden al nivel conceptual y no implican todavía una estructura concreta de tablas o claves foráneas.

#### 3.12.1. Identidad, roles y establecimientos

Las relaciones confirmadas son:

- Cada cuenta de usuario tendrá como máximo un rol administrativo.
- Un gestor podrá tener cero o un establecimiento asignado.
- Un establecimiento podrá tener cero o varios gestores.
- Los administradores generales no necesitarán una asignación a un establecimiento.
- La membresía será independiente del rol administrativo.

La asignación de un gestor determinará su ámbito actual de autorización, sin modificar la pertenencia histórica de los recursos administrados.

#### 3.12.2. Membresías

Cada usuario podrá tener cero o una membresía.

La membresía se creará cuando se confirme la primera solicitud y pertenecerá a un único usuario.

Cada membresía existente tendrá uno o varios periodos de vigencia confirmados.

Cada periodo pertenecerá exactamente a una membresía y procederá de una solicitud confirmada.

Un usuario podrá presentar varias solicitudes a lo largo del tiempo, pero únicamente una podrá permanecer pendiente simultáneamente.

Las solicitudes pendientes no generarán periodos.

Las renovaciones confirmadas incorporarán nuevos periodos a la misma membresía.

La vigencia y la modalidad actual se determinarán mediante los periodos confirmados.

#### 3.12.3. Establecimientos y servicios

Un establecimiento podrá disponer de varios servicios concretos.

Cada servicio concreto pertenecerá exactamente a un establecimiento.

Cada servicio concreto tendrá exactamente un tipo de servicio del catálogo común.

Un tipo de servicio podrá utilizarse en varios establecimientos mediante sus respectivos servicios concretos.

El catálogo de tipos no requerirá operaciones administrativas independientes.

#### 3.12.4. Cuentas y movimientos de créditos

Cada usuario registrado dispondrá de exactamente una cuenta de créditos personal.

Cada establecimiento dispondrá de exactamente una cuenta de créditos promocionales.

Cada cuenta pertenecerá a un único titular, que será un usuario o un establecimiento.

Una cuenta podrá tener cero o varios movimientos.

Cada movimiento de créditos afectará directamente a una única cuenta.

Las transferencias promocionales generarán dos movimientos relacionados: un cargo en la cuenta del establecimiento y un abono en la del usuario.

Los movimientos derivados de reservas deberán conservar las referencias necesarias para identificar sus consumos y devoluciones.

Las asignaciones por membresía identifican un periodo asociado y su mes natural. La cobertura acreditable se deduce de la unión de todos los periodos confirmados del usuario en ese mes, sin duplicar días; no queda limitada al periodo asociado a cada abono.

La representación relacional deberá garantizar la titularidad exclusiva, la integridad de los saldos y la consistencia de las operaciones relacionadas.

#### 3.12.5. Rutas y puntos del recorrido

Una ruta en borrador podrá tener cero o varios puntos. Para publicarla o asociarla a una salida se exigen recorrido completo, salida y llegada únicas y correctamente ordenadas. Cada punto conserva coordenadas propias; lugares y establecimientos pueden repetirse.

Cada punto del recorrido pertenecerá a una única ruta.

Una ruta podrá tener un establecimiento de origen o haber sido creada directamente por la administración central.

La responsabilidad administrativa actual podrá corresponder al establecimiento autorizado o a la administración central.

La primera publicación oficial de una ruta creada por un establecimiento transferirá permanentemente su gestión a la administración central.

Una ruta podrá utilizarse en varias salidas organizadas.

Cada salida organizada tendrá exactamente una ruta asociada.

#### 3.12.6. Actividades y aparcamiento

Cada evento pertenecerá a un único establecimiento.

Cada salida organizada pertenecerá a un único establecimiento y tendrá una ruta asociada.

Cada bloque de aparcamiento pertenecerá a un único establecimiento.

Un establecimiento podrá disponer de varios eventos, salidas organizadas y bloques de aparcamiento.

Los eventos informativos no admitirán nuevas reservas.

Los eventos reservables, las salidas organizadas y los bloques de aparcamiento utilizarán el sistema común de reservas.

#### 3.12.7. Reservas

Cada reserva pertenecerá exactamente a un usuario registrado.

Un usuario podrá conservar varias reservas confirmadas o canceladas en su historial.

Cada reserva corresponderá exactamente a un recurso reservable: evento, salida organizada o bloque de aparcamiento.

Las tres relaciones posibles estarán sujetas a exclusividad total (XOR).

Cada recurso podrá tener cero o varias reservas asociadas.

Un usuario solamente podrá mantener una reserva confirmada sobre el mismo recurso.

Las reservas canceladas no consumirán capacidad.

Los eventos informativos no admitirán nuevas reservas, pero podrán conservar reservas canceladas anteriores a su conversión desde una modalidad reservable.

El establecimiento asociado deberá poder identificarse mediante el recurso correspondiente, considerando las necesidades de conservación histórica.

Las relaciones con los movimientos de créditos deberán permitir reconstruir el consumo y, cuando corresponda, la devolución.

La representación de la exclusividad, la unicidad de reservas confirmadas y las referencias históricas se define en el apartado 4; sus mecanismos físicos se concretan en el 5 y I05 verifica localmente la confirmación, el consumo y el reintegro.

#### 3.12.8. Merchandising y archivos

Los productos pertenecerán a un catálogo global, sin vinculación comercial individual con los establecimientos.

Cada producto publicado tendrá una categoría predefinida válida.

Los establecimientos, rutas, eventos, salidas organizadas y productos de merchandising podrán disponer de imágenes asociadas.

Cada asociación de imagen conserva principal y orden, sin duplicar archivo ni posición por contenido y con un máximo de una principal. Un archivo puede participar en varios contenidos; no se elimina físicamente mientras mantenga referencias.

Cada ruta podrá tener cero o un archivo GPX.

La entidad Archivo conservará la información técnica necesaria para identificar los recursos almacenados.

Las relaciones específicas con los contenidos deberán respetar las reglas de D05.

#### 3.12.9. Trazabilidad administrativa

Cada registro de operación identificará el origen de una operación administrativa relevante.

Cuando la operación sea realizada por un usuario, deberá poder identificarse su responsable.

Las operaciones automáticas deberán conservar la identificación del sistema como origen.

Cada registro identificará exactamente un recurso principal afectado. Una operación administrativa completa sujeta a auditoría genera un único registro común aunque cambie varias entidades; los demás cambios permanecen en los históricos funcionales.

El registro común complementará los históricos funcionales sin duplicar innecesariamente su contenido.

Las referencias principales se representan mediante FK específicas y exclusión obligatoria; los cambios complementarios permanecen en los históricos funcionales.

#### 3.12.10. Relaciones confirmadas y transformación lógica

Las relaciones conceptuales entre usuarios, membresías, solicitudes y periodos, entre cuentas y movimientos de créditos, entre el origen, la responsabilidad administrativa y la publicación de rutas, entre reservas y movimientos de créditos, y entre archivos y contenidos están confirmadas en los apartados anteriores.

El apartado 4 define su transformación en las 23 tablas, las claves, atributos, tipos y restricciones; el apartado 5 completa su especificación física documental. Los tipos, unidades, extremos de membresía, coordenadas y reglas de imágenes están definidos y revisados. Seguridad, almacenamiento, materialización de restricciones y verificación de concurrencia e integridad pasan a las fases indicadas en 5.6.

Las restricciones de capacidad, plazos, solapamientos y permisos se mantienen y deberán garantizarse también en el backend.

No se crearán entidades o relaciones adicionales sin una justificación funcional documentada.

**Trazabilidad:** R01-R12, CU-01 a CU-29 y D01-D08.

### 3.13. Diagrama entidad-relación

**Estado:** DIAGRAMA CONCEPTUAL ELABORADO Y REVISADO

El siguiente diagrama representa el modelo conceptual unificado de CafeRacer, con sus 18 entidades, relaciones y cardinalidades.

![Diagrama E/R conceptual de CafeRacer](diagrams/data-model/conceptual-er.svg)

Fuente editable: [conceptual-er.drawio](diagrams/data-model/conceptual-er.drawio).

La relación entre periodo y movimiento admite cero o un periodo por movimiento y exige uno en cada asignación por membresía; cada periodo puede asociarse a cero o varios abonos. La cobertura mensual se obtiene de todos los periodos confirmados del usuario, según 4.3.3, y no exclusivamente de la FK de cada abono. La reutilización de archivos y la unicidad del recurso principal de auditoría se mantienen.

---

## 4. Modelo lógico y relacional

**Estado:** MODELO LÓGICO-RELACIONAL DOCUMENTADO Y REVISADO — MATERIALIZACIÓN LOCAL Y EN NEON

La base acordada comprende 18 tablas principales y cinco tablas asociativas de imágenes, para un total inicial de 23 tablas. Se mantienen D01–D08 y las decisiones lógicas confirmadas: cuentas y reservas comunes con titularidad o recurso excluyentes, saldo almacenado, movimientos inmutables, referencias de créditos desde los movimientos, imágenes mediante asociaciones específicas y GPX opcional desde la ruta.

El inventario, nombres de tablas, prefijos, claves primarias y decisiones funcionales recogidas están confirmados. Los tipos y representaciones de los atributos están concretados y revisados en 5.1–5.2, sin introducir límites funcionales nuevos. Las concreciones pendientes de diseño detallado, configuración, despliegue, implementación y pruebas se identifican en 5.6. El esquema está materializado mediante la migración inicial aplicada en desarrollo, pruebas y Neon. El seguimiento delimita los servicios verificados.

### 4.1. Transformación de entidades en tablas

Las 23 tablas utilizan una PK propia BIGINT GENERATED ALWAYS AS IDENTITY. Los nombres son ingleses, plurales y snake_case; todas las columnas llevan el prefijo único de tres letras de su tabla, también las PK y FK. Las FK incorporan el prefijo del destino y, si hay varias referencias al mismo destino, un calificador semántico. Las asociaciones de imágenes conservan además la unicidad contenido–archivo.

En «Carácter», **O** indica obligatoriedad, **C** obligatoriedad condicionada por la regla indicada y **Opcional** admite ausencia. Los valores derivados se recogen en 4.5 y no se añaden como columnas persistentes por defecto. «FK» identifica una referencia a la clave primaria de otra tabla.

| Tabla                        | Prefijo |
| ---------------------------- | ------- |
| `users`                      | `usr_`  |
| `memberships`                | `mbr_`  |
| `membership_requests`        | `mrq_`  |
| `membership_periods`         | `mpe_`  |
| `establishments`             | `est_`  |
| `service_types`              | `stp_`  |
| `establishment_services`     | `esv_`  |
| `credit_accounts`            | `cac_`  |
| `credit_movements`           | `cmv_`  |
| `routes`                     | `rte_`  |
| `route_points`               | `rpt_`  |
| `events`                     | `evt_`  |
| `organized_rides`            | `ord_`  |
| `parking_blocks`             | `pbl_`  |
| `reservations`               | `rsv_`  |
| `merchandise_products`       | `mpr_`  |
| `files`                      | `fil_`  |
| `operation_records`          | `orc_`  |
| `establishment_images`       | `esi_`  |
| `route_images`               | `rti_`  |
| `event_images`               | `evi_`  |
| `organized_ride_images`      | `ori_`  |
| `merchandise_product_images` | `mpi_`  |

Los tipos de texto, enteros de capacidad, representaciones descriptivas, unidades y límites de almacenamiento se concretan en 5.1–5.2. No se fijan longitudes arbitrarias ni se convierten los límites físicos en reglas funcionales nuevas. DATE representa calendario; TIMESTAMPTZ representa instantes con referencia UTC. Las reglas de calendario y presentación usan Europe/Madrid.

#### 4.1.1. `users`

Representa la identidad, las credenciales y la asignación administrativa actual; corresponde a R01, R02 y D04.

| Campo o campos                                        | Tipo lógico                         | Carácter | Finalidad y relación                                                                                        |
| ----------------------------------------------------- | ----------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| `usr_id`                                              | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación estable de la cuenta                                                                         |
| `usr_name`, `usr_last_name`, `usr_phone`, `usr_email` | TEXT                                | O        | Datos exigidos en el registro; el correo identifica una única cuenta                                        |
| `usr_password_hash`                                   | TEXT                                | O        | Representación segura de la contraseña; concreción física y seguridad en 5.1.1 y 5.5                        |
| `usr_active`                                          | BOOLEAN                             | O        | Estado administrativo, independiente de membresía y rol                                                     |
| `usr_administrative_role`                             | TEXT                                | Opcional | Un único valor controlado: gestor de establecimiento o administrador general; ausencia para cuentas sin rol |
| `usr_est_managed_id`                                  | BIGINT                              | Opcional | FK → `establishments.est_id`; solamente puede informarse para un gestor                                     |

No se introduce una tabla de roles ni de asignaciones. No habrá unicidad sobre `usr_est_managed_id`, puesto que un local admite varios gestores. La normalización y comparación del correo se concretan en 5.3.1 mediante un índice único funcional; el índice está materializado y el registro se verifica localmente en I02. La unicidad no debe limitarse a una comprobación previa en la aplicación.

#### 4.1.2. `memberships`

Agrupa los periodos confirmados de un usuario conforme a R03 y D03.

| Campo o campos | Tipo lógico                         | Carácter | Finalidad y relación                     |
| -------------- | ----------------------------------- | -------- | ---------------------------------------- |
| `mbr_id`       | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación estable de la membresía   |
| `mbr_usr_id`   | BIGINT                              | O        | FK → `users.usr_id`; único en esta tabla |

Se crea junto con el primer periodo al confirmar la primera solicitud. No se almacenan un estado de vigencia ni una modalidad actual independientes de los periodos.

#### 4.1.3. `membership_requests`

Conserva peticiones de activación o renovación, incluso antes de existir la primera membresía.

| Campo o campos                                 | Tipo lógico                         | Carácter | Finalidad y relación                                                                                                                                     |
| ---------------------------------------------- | ----------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mrq_id`                                       | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación de la solicitud                                                                                                                           |
| `mrq_usr_id`                                   | BIGINT                              | O        | FK → `users.usr_id`; no se exige una membresía previa                                                                                                    |
| `mrq_plan`                                     | TEXT                                | O        | Mensual, trimestral, semestral o anual                                                                                                                   |
| `mrq_status`                                   | TEXT                                | O        | Pendiente o confirmada; la aprobación del flujo equivale a confirmación administrativa                                                                   |
| `mrq_requested_at`                             | TIMESTAMPTZ                         | O        | Fecha y hora de la petición                                                                                                                              |
| `mrq_confirmed_at`                             | TIMESTAMPTZ                         | C        | Instante exacto de confirmación, obligatorio al confirmar                                                                                                |
| `mrq_usr_confirmed_by_id`                      | BIGINT                              | C        | FK → `users.usr_id`; administrador obligatorio al confirmar                                                                                              |
| `mrq_conditions_version`                       | INTEGER                             | O        | Versión vigente de condiciones, actualizada al recalcular                                                                                                |
| `mrq_accepted_version`                         | INTEGER                             | C        | Versión aceptada; debe coincidir con la vigente al confirmar                                                                                             |
| `mrq_conditions_updated_at`, `mrq_accepted_at` | TIMESTAMPTZ                         | C        | Instantes de recálculo y aceptación; permiten comprobar su correspondencia                                                                               |
| `mrq_reference_date`                           | DATE                                | C        | Fecha local de solicitud inicial o nueva aceptación que determina el calendario contratado                                                               |
| `mrq_plan_months`                              | INTEGER                             | O        | Duración de la modalidad: 1, 3, 6 o 12 meses                                                                                                             |
| `mrq_plan_price_eur`, `mrq_monthly_price_eur`  | NUMERIC                             | O        | Tarifas históricas de la modalidad: total y equivalente mensual                                                                                          |
| `mrq_end_date`                                 | DATE                                | C        | Fin exclusivo calculado conforme a la modalidad y referencia; en renovación anticipada, vencimiento vigente ampliado con los meses completos contratados |
| `mrq_estimated_amount_eur`                     | NUMERIC                             | Opcional | Importe informativo calculado con las condiciones mostradas; no es un pago                                                                               |
| `mrq_confirmed_amount_eur`                     | NUMERIC                             | C        | Importe informativo definitivo al confirmar, redondeado a dos decimales sin redondeos intermedios                                                        |

La modalidad solamente podrá modificarse mientras la solicitud esté pendiente. Se impedirá más de una solicitud pendiente por usuario mediante unicidad condicionada. Un cambio de modalidad actualiza las condiciones y su aceptación. Si cambia el mes local, se conserva la solicitud y se recalculan las condiciones; la nueva aceptación fija su propia fecha de referencia y calendario. La confirmación exige versión aceptada coincidente y aceptación del mes vigente, comprobadas en la misma transacción. Las condiciones confirmadas se conservan históricamente y no se añaden estados de rechazo o cancelación. Los campos de versión e importes son la representación lógica documentada y concretada en 5 de estas reglas, sin una tabla adicional.

#### 4.1.4. `membership_periods`

Representa cada tramo de vigencia confirmado y su procedencia.

| Campo o campos                   | Tipo lógico                         | Carácter | Finalidad y relación                                                                       |
| -------------------------------- | ----------------------------------- | -------- | ------------------------------------------------------------------------------------------ |
| `mpe_id`                         | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación del periodo                                                                 |
| `mpe_mbr_id`                     | BIGINT                              | O        | FK → `memberships.mbr_id`                                                                  |
| `mpe_mrq_id`                     | BIGINT                              | O        | FK → `membership_requests.mrq_id`; único para impedir periodos duplicados de una solicitud |
| `mpe_plan`                       | TEXT                                | O        | Modalidad histórica confirmada para este periodo                                           |
| `mpe_start_date`, `mpe_end_date` | DATE                                | O        | Inicio inclusivo y fin exclusivo; este último es siempre el día 1 de un mes                |

La solicitud y la membresía deberán pertenecer al mismo usuario. La modalidad histórica coincidirá con la seleccionada al confirmar, y los periodos de una membresía no podrán solaparse. La ausencia de solapamientos y la existencia de al menos un periodo se tratan en 4.4.

#### 4.1.5. `establishments`

Conserva información estructural y operativa de cada local, conforme a R05 y D06.

| Campo o campos                                                                           | Tipo lógico                         | Carácter | Finalidad y relación                                                                  |
| ---------------------------------------------------------------------------------------- | ----------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| `est_id`                                                                                 | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación estable del local                                                      |
| `est_trade_name`, `est_address`                                                          | TEXT                                | O        | Identificación, ubicación y estado administrativo                                     |
| `est_active`                                                                             | BOOLEAN                             | O        | Identificación, ubicación y estado administrativo                                     |
| `est_description`                                                                        | TEXT                                | Opcional | Información pública descriptiva                                                       |
| `est_latitude`, `est_longitude`                                                          | NUMERIC(9,6)                        | C        | Obligatorias en locales activos; presencia conjunta y rangos físicos en 5.3.5         |
| `est_opening_hours`, `est_contact_phone`, `est_contact_email`, `est_operational_notices` | TEXT                                | Opcional | Información operativa y de contacto; horario descriptivo opcional concretado en 5.1.5 |

Las coordenadas serán coherentes entre sí y válidas cuando se informen. No se almacena la ubicación temporal del visitante ni se duplica el saldo promocional en esta tabla.

#### 4.1.6. `service_types`

Representa el catálogo común de tipos de servicio.

| Campo o campos | Tipo lógico                         | Carácter | Finalidad y relación                         |
| -------------- | ----------------------------------- | -------- | -------------------------------------------- |
| `stp_id`       | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación del tipo                      |
| `stp_name`     | TEXT                                | O        | Denominación controlada del tipo de servicio |

Los nueve tipos del [catálogo de demostración](01_contexto_y_alcance.md#584-catálogo-común-de-los-tres-establecimientos) están confirmados y cargados en desarrollo. Se reutilizan los seis tipos iniciales de Sevilla y se añaden Estudio de tatuajes, Barbería y Librería para completar las asociaciones de Málaga y Granada. No se fija mediante esta selección un dominio cerrado de tipos en el esquema. El índice único funcional de denominación de 5.3.5 está materializado y probado en I00.2. No se incorpora un módulo independiente de administración de tipos.

#### 4.1.7. `establishment_services`

Representa un servicio con identidad propia dentro de un establecimiento.

| Campo o campos                | Tipo lógico                         | Carácter | Finalidad y relación                                             |
| ----------------------------- | ----------------------------------- | -------- | ---------------------------------------------------------------- |
| `esv_id`                      | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación del servicio concreto                             |
| `esv_est_id`                  | BIGINT                              | O        | FK → `establishments.est_id`                                     |
| `esv_stp_id`                  | BIGINT                              | O        | FK → `service_types.stp_id`                                      |
| `esv_name`, `esv_description` | TEXT                                | Opcional | Información propia del servicio                                  |
| `esv_available`               | BOOLEAN                             | O        | Disponibilidad operativa, distinta de la existencia del servicio |

No se impone unicidad sobre establecimiento–tipo: la documentación no limita a uno los servicios concretos del mismo tipo en un local. Tampoco se presume la unicidad de sus nombres propios.

#### 4.1.8. `credit_accounts`

Representa la cuenta personal o promocional, conforme a R04 y D02.

| Campo o campos | Tipo lógico                         | Carácter | Finalidad y relación                                                 |
| -------------- | ----------------------------------- | -------- | -------------------------------------------------------------------- |
| `cac_id`       | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación de la cuenta                                          |
| `cac_usr_id`   | BIGINT                              | C        | FK → `users.usr_id`; único entre las referencias informadas          |
| `cac_est_id`   | BIGINT                              | C        | FK → `establishments.est_id`; único entre las referencias informadas |
| `cac_balance`  | INTEGER                             | O        | Saldo actual almacenado, siempre no negativo                         |

Exactamente una referencia de titularidad deberá estar informada. Cada titular tendrá exactamente una cuenta: la unicidad evita duplicados y su creación obligatoria junto al titular requiere coordinación transaccional.

#### 4.1.9. `credit_movements`

Conserva cada cambio confirmado de una cuenta y las referencias funcionales de créditos.

| Campo o campos                                       | Tipo lógico                         | Carácter | Finalidad y relación                                                                                                                                              |
| ---------------------------------------------------- | ----------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cmv_id`                                             | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación inmutable del movimiento                                                                                                                           |
| `cmv_cac_id`                                         | BIGINT                              | O        | FK → `credit_accounts.cac_id`; afecta a una sola cuenta                                                                                                           |
| `cmv_occurred_at`                                    | TIMESTAMPTZ                         | O        | Momento, operación, abono o cargo, magnitud positiva y motivo general                                                                                             |
| `cmv_operation_type`, `cmv_direction`, `cmv_concept` | TEXT                                | O        | Momento, operación, abono o cargo, magnitud positiva y motivo general                                                                                             |
| `cmv_amount`                                         | INTEGER                             | O        | Momento, operación, abono o cargo, magnitud positiva y motivo general                                                                                             |
| `cmv_reason_type`, `cmv_comment`                     | TEXT                                | C        | Obligatorios en ajustes administrativos; motivos confirmados y controlados en 5.3.7                                                                               |
| `cmv_origin`                                         | TEXT                                | O        | Identificación del origen, incluido el sistema en operaciones automáticas                                                                                         |
| `cmv_usr_responsible_id`                             | BIGINT                              | C        | FK → `users.usr_id`; responsable administrativo cuando proceda                                                                                                    |
| `cmv_rsv_id`                                         | BIGINT                              | C        | FK → `reservations.rsv_id`; obligatoria para consumos y devoluciones de reservas                                                                                  |
| `cmv_cmv_original_consumption_id`                    | BIGINT                              | C        | FK autorreferente → `credit_movements.cmv_id`; obligatoria para una devolución de reserva                                                                         |
| `cmv_transfer_operation_id`                          | UUID                                | C        | Identificador común obligatorio de ambos movimientos; no es FK. UUID v4 nativo confirmado en 5.3.8                                                                |
| `cmv_mpe_id`                                         | BIGINT                              | C        | FK → `membership_periods.mpe_id`; obligatoria para cada abono por membresía, con selección determinista según 4.3.3; no limita la cobertura mensual a ese periodo |
| `cmv_allocation_month`                               | DATE                                | C        | Mes natural de asignación, representado por su primer día; obligatorio en asignaciones por membresía                                                              |
| `cmv_balance_after`                                  | INTEGER                             | O        | Saldo no negativo de la cuenta tras el movimiento; instantánea histórica inmutable                                                                                |

Las operaciones siguen siendo asignación por membresía, incremento o reducción administrativa, transferencia promocional, consumo y devolución. La separación de tipo y sentido, los códigos y su coherencia se concretan en 5.3.7 como decisiones confirmadas. Los campos de enlace solamente se informarán en los tipos que correspondan; los comentarios podrán informarse en otras operaciones sin convertirse en un requisito nuevo.

Las reservas no almacenarán referencias inversas duplicadas a sus movimientos: consumo y devolución se recuperarán desde `credit_movements.cmv_rsv_id` y su tipo. La devolución conservará además el consumo original. La referencia común de transferencia agrupa dos movimientos sin otra tabla; se adopta UUID v4 con tipo nativo `UUID` en 5.3.8 y la pareja se garantiza mediante la coordinación de 5.4.4, verificada localmente en I04.5.

#### 4.1.10. `routes`

Representa el recorrido reutilizable y distingue origen y responsabilidad actual, conforme a R06 y D07.

| Campo o campos                                                           | Tipo lógico                         | Carácter | Finalidad y relación                                                                          |
| ------------------------------------------------------------------------ | ----------------------------------- | -------- | --------------------------------------------------------------------------------------------- |
| `rte_id`                                                                 | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación estable de la ruta                                                             |
| `rte_name`, `rte_difficulty`, `rte_route_type`, `rte_publication_status` | TEXT                                | O        | Identificación y valores controlados del recorrido y su publicación                           |
| `rte_short_description`, `rte_full_description`, `rte_geographic_area`   | TEXT                                | Opcional | Información descriptiva opcional                                                              |
| `rte_estimated_duration`                                                 | INTEGER                             | Opcional | Minutos enteros positivos cuando se informa; presentación en horas y minutos en la aplicación |
| `rte_approximate_distance`                                               | NUMERIC(10,2)                       | Opcional | Distancia aproximada en kilómetros, no negativa cuando se informa                             |
| `rte_offroad_percentage`                                                 | NUMERIC                             | Opcional | Porcentaje informativo entre 0 y 100 cuando se informa                                        |
| `rte_est_origin_id`                                                      | BIGINT                              | Opcional | FK → `establishments.est_id`; procedencia conservada                                          |
| `rte_est_responsible_id`                                                 | BIGINT                              | Opcional | FK → `establishments.est_id`; ausencia para gestión central                                   |
| `rte_fil_gpx_id`                                                         | BIGINT                              | Opcional | FK → `files.fil_id`; un GPX como máximo por ruta                                              |

Un responsable local informado exige un origen no nulo y coincidente. La gestión central no requiere un local ficticio. No se impone unicidad sobre `rte_fil_gpx_id`: un mismo archivo GPX puede reutilizarse en varias rutas, manteniendo la autorización de cada descarga y la compatibilidad de tipo.

#### 4.1.11. `route_points`

Representa cada posición ordenada de una ruta y su función.

| Campo o campos                  | Tipo lógico                         | Carácter | Finalidad y relación                                                                                               |
| ------------------------------- | ----------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `rpt_id`                        | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación del punto como registro independiente                                                               |
| `rpt_rte_id`                    | BIGINT                              | O        | FK → `routes.rte_id`                                                                                               |
| `rpt_sort_order`                | INTEGER                             | O        | Posición única en la ruta y función: salida, intermedio o llegada                                                  |
| `rpt_point_role`                | TEXT                                | O        | Posición única en la ruta y función: salida, intermedio o llegada                                                  |
| `rpt_est_id`                    | BIGINT                              | Opcional | FK → `establishments.est_id`; referencia geográfica a un local                                                     |
| `rpt_name`                      | TEXT                                | Opcional | Denominación descriptiva del punto; no sustituye sus coordenadas                                                   |
| `rpt_latitude`, `rpt_longitude` | NUMERIC(9,6)                        | O        | Coordenadas propias: latitud entre −90 y 90, longitud entre −180 y 180, incluso si existe establecimiento asociado |

Los borradores pueden estar incompletos. Publicar o asociar a una salida exige una salida y una llegada únicas, en los extremos del orden, con cero o varios intermedios. No hay unicidad por coordenadas ni establecimiento: se puede pasar varias veces por el mismo lugar, con identidad y posición distintas. Las coordenadas pertenecen al punto y no se derivan dinámicamente del establecimiento; sus modificaciones respetan la protección del recorrido.

#### 4.1.12. `events`

Representa una actividad de un establecimiento con una modalidad de acceso, conforme a R07.

| Campo o campos                                           | Tipo lógico                         | Carácter | Finalidad y relación                                                                           |
| -------------------------------------------------------- | ----------------------------------- | -------- | ---------------------------------------------------------------------------------------------- |
| `evt_id`                                                 | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación del evento                                                                      |
| `evt_est_id`                                             | BIGINT                              | O        | FK → `establishments.est_id`                                                                   |
| `evt_title`, `evt_description`                           | TEXT                                | O        | Información y programación; final posterior al inicio                                          |
| `evt_starts_at`, `evt_expected_end_at`                   | TIMESTAMPTZ                         | O        | Información y programación; final posterior al inicio                                          |
| `evt_access_mode`                                        | TEXT                                | O        | Informativo, reservable para registrados o reservable para miembros activos                    |
| `evt_publication_status`                                 | TEXT                                | O        | Publicación y cancelación independientes                                                       |
| `evt_cancelled`                                          | BOOLEAN                             | O        | Publicación y cancelación independientes                                                       |
| `evt_capacity`, `evt_credit_cost`                        | INTEGER                             | C        | Obligatorios en reservables y ausentes en informativos; capacidad positiva y coste no negativo |
| `evt_registration_starts_at`, `evt_registration_ends_at` | TIMESTAMPTZ                         | C        | Obligatorios en reservables y ausentes en informativos; capacidad positiva y coste no negativo |

No se crea una tabla por modalidad. Las imágenes se resuelven mediante `event_images` y la disponibilidad desde las reservas confirmadas.

#### 4.1.13. `organized_rides`

Representa una actividad motera programada vinculada a una ruta, conforme a R08.

| Campo o campos                                           | Tipo lógico                         | Carácter | Finalidad y relación                                          |
| -------------------------------------------------------- | ----------------------------------- | -------- | ------------------------------------------------------------- |
| `ord_id`                                                 | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación de la salida                                   |
| `ord_est_id`, `ord_rte_id`                               | BIGINT                              | O        | FK → `establishments.est_id` y FK → `routes.rte_id`           |
| `ord_title`, `ord_meeting_point`                         | TEXT                                | O        | Identificación, programación y lugar de reunión               |
| `ord_starts_at`, `ord_expected_end_at`                   | TIMESTAMPTZ                         | O        | Identificación, programación y lugar de reunión               |
| `ord_capacity`, `ord_credit_cost`                        | INTEGER                             | O        | Capacidad positiva, inscripción coherente y coste no negativo |
| `ord_registration_starts_at`, `ord_registration_ends_at` | TIMESTAMPTZ                         | O        | Capacidad positiva, inscripción coherente y coste no negativo |
| `ord_publication_status`                                 | TEXT                                | O        | Estados independientes                                        |
| `ord_cancelled`                                          | BOOLEAN                             | O        | Estados independientes                                        |
| `ord_description`, `ord_participation_conditions`        | TEXT                                | Opcional | Información específica de la actividad                        |

El punto de encuentro se conserva como información propia de la salida; no se crea una tabla de lugares. Las imágenes se resuelven mediante `organized_ride_images`.

#### 4.1.14. `parking_blocks`

Representa capacidad de aparcamiento durante una franja, conforme a R09.

| Campo o campos                    | Tipo lógico                         | Carácter | Finalidad y relación                                     |
| --------------------------------- | ----------------------------------- | -------- | -------------------------------------------------------- |
| `pbl_id`                          | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación del bloque                                |
| `pbl_est_id`                      | BIGINT                              | O        | FK → `establishments.est_id`                             |
| `pbl_starts_at`, `pbl_ends_at`    | TIMESTAMPTZ                         | O        | Fecha y horario de la franja, con inicio anterior al fin |
| `pbl_capacity`, `pbl_credit_cost` | INTEGER                             | O        | Capacidad positiva, coste no negativo y cancelación      |
| `pbl_cancelled`                   | BOOLEAN                             | O        | Capacidad positiva, coste no negativo y cancelación      |

No se añaden plazas individuales ni publicación. Los bloques no cancelados de un local no podrán solaparse; los cancelados no impedirán reutilizar la franja.

#### 4.1.15. `reservations`

Representa una plaza confirmada o cancelada de un usuario sobre exactamente un recurso, conforme a R10 y D01.

| Campo o campos                           | Tipo lógico                         | Carácter | Finalidad y relación                                                                            |
| ---------------------------------------- | ----------------------------------- | -------- | ----------------------------------------------------------------------------------------------- |
| `rsv_id`                                 | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación histórica de la reserva                                                          |
| `rsv_usr_id`                             | BIGINT                              | O        | FK → `users.usr_id`; único titular de la plaza                                                  |
| `rsv_evt_id`, `rsv_ord_id`, `rsv_pbl_id` | BIGINT                              | C        | FK a sus respectivas tablas; exactamente una informada mediante XOR obligatorio                 |
| `rsv_est_historical_id`                  | BIGINT                              | O        | FK → `establishments.est_id`; local asociado al recurso al confirmar                            |
| `rsv_confirmed_at`                       | TIMESTAMPTZ                         | O        | Confirmación, estado confirmada o cancelada y consumo histórico no negativo                     |
| `rsv_status`                             | TEXT                                | O        | Confirmación, estado confirmada o cancelada y consumo histórico no negativo                     |
| `rsv_credits_spent`                      | INTEGER                             | O        | Confirmación, estado confirmada o cancelada y consumo histórico no negativo                     |
| `rsv_cancelled_at`                       | TIMESTAMPTZ                         | C        | Obligatorios cuando está cancelada                                                              |
| `rsv_cancellation_origin`                | TEXT                                | C        | Obligatorios cuando está cancelada                                                              |
| `rsv_usr_cancelled_by_id`                | BIGINT                              | C        | FK → `users.usr_id` cuando la cancelación procede de un usuario; ausente para origen automático |
| `rsv_cancellation_reason`                | TEXT                                | Opcional | Información complementaria; no se impone un comentario obligatorio nuevo                        |

El establecimiento histórico se confirma como una FK obligatoria, conservada e inmutable, validada contra el recurso al confirmar. No se recalcula después desde el local actual del recurso ni se exige coincidencia permanente tras cambios posteriores válidos. No se añaden copias de nombre o dirección del local.

#### 4.1.16. `merchandise_products`

Representa un artículo del catálogo global, conforme a R11.

| Campo o campos                                                                 | Tipo lógico                         | Carácter | Finalidad y relación                                                  |
| ------------------------------------------------------------------------------ | ----------------------------------- | -------- | --------------------------------------------------------------------- |
| `mpr_id`                                                                       | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación del producto                                           |
| `mpr_publication_status`                                                       | TEXT                                | O        | Borrador, publicado o retirado                                        |
| `mpr_name`, `mpr_description`, `mpr_category`                                  | TEXT                                | C        | Obligatorios y válidos al publicar; borradores incompletos permitidos |
| `mpr_price_eur`                                                                | NUMERIC                             | C        | Obligatorios y válidos al publicar; borradores incompletos permitidos |
| `mpr_sizes_description`, `mpr_colours_description`, `mpr_features_description` | TEXT                                | Opcional | Información descriptiva sin variantes comerciales                     |

La categoría pertenecerá a ropa, accesorios, complementos u otros. Un precio informado será positivo y representable con dos decimales. Las imágenes se obtienen desde `merchandise_product_images`, sin duplicar la referencia principal en el producto ni relacionarlo con inventario por local.

#### 4.1.17. `files`

Conserva los metadatos comunes de imágenes y GPX, conforme a D05.

| Campo o campos                                | Tipo lógico                         | Carácter | Finalidad y relación                                             |
| --------------------------------------------- | ----------------------------------- | -------- | ---------------------------------------------------------------- |
| `fil_id`                                      | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación estable del archivo                               |
| `fil_file_kind`, `fil_storage_locator`        | TEXT                                | O        | Distinción entre imagen y GPX y referencia al recurso almacenado |
| `fil_original_name`, `fil_mime_type`          | TEXT                                | O        | Metadatos de identificación y validación                         |
| `fil_size_bytes`                              | BIGINT                              | O        | Metadatos de identificación y validación                         |
| `fil_width`, `fil_height`                     | INTEGER                             | Opcional | Dimensiones de imágenes cuando sean necesarias                   |
| `fil_thumbnail_storage_locator`               | TEXT                                | Opcional | Localizador privado de la miniatura WebP                         |
| `fil_thumbnail_size_bytes`                    | BIGINT                              | Opcional | Tamaño de la miniatura                                           |
| `fil_thumbnail_width`, `fil_thumbnail_height` | INTEGER                             | Opcional | Dimensiones de la miniatura                                      |

Los tipos y validaciones se detallan en 5.1.17 y 5.3.15. Para imágenes nuevas, los campos principales describen la variante grande. Las dos variantes comparten `fil_id` y las mismas asociaciones. API-B11 define los formatos de entrada y salida y [AT-10](06_arquitectura.md#71-at-10--almacenamiento-privado-mediante-vercel-blob) establece la entrega desde el almacén privado.

#### 4.1.18. `operation_records`

Conserva la trazabilidad administrativa común prevista en R12 y D08.

| Campo o campos                          | Tipo lógico                         | Carácter | Finalidad y relación                                                                                                       |
| --------------------------------------- | ----------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| `orc_id`                                | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación inmutable del registro                                                                                      |
| `orc_occurred_at`                       | TIMESTAMPTZ                         | O        | Momento, operación y origen humano o automático                                                                            |
| `orc_operation_type`, `orc_origin`      | TEXT                                | O        | Momento, operación y origen humano o automático                                                                            |
| `orc_usr_responsible_id`                | BIGINT                              | C        | FK → `users.usr_id`; obligatorio para origen humano                                                                        |
| `orc_system_origin`                     | TEXT                                | C        | Identificación obligatoria del sistema para origen automático                                                              |
| `orc_usr_id`                            | BIGINT                              | C        | FK → `users.usr_id`; cuenta o rol como recurso principal                                                                   |
| `orc_mbr_id`                            | BIGINT                              | C        | FK → `memberships.mbr_id`; membresía como recurso principal                                                                |
| `orc_est_id`                            | BIGINT                              | C        | FK → `establishments.est_id`; establecimiento como recurso principal                                                       |
| `orc_rte_id`                            | BIGINT                              | C        | FK → `routes.rte_id`; ruta como recurso principal                                                                          |
| `orc_evt_id`                            | BIGINT                              | C        | FK → `events.evt_id`; evento como recurso principal                                                                        |
| `orc_ord_id`                            | BIGINT                              | C        | FK → `organized_rides.ord_id`; salida como recurso principal                                                               |
| `orc_pbl_id`                            | BIGINT                              | C        | FK → `parking_blocks.pbl_id`; bloque como recurso principal                                                                |
| `orc_mpr_id`                            | BIGINT                              | C        | FK → `merchandise_products.mpr_id`; producto como recurso principal                                                        |
| `orc_change_summary`                    | TEXT                                | C        | Resumen mínimo cuando sea necesario para reconstruir el cambio                                                             |
| `orc_previous_values`, `orc_new_values` | JSONB                               | C        | Objetos con los campos modificados necesarios; admiten ausencia cuando no haga falta conservar valores anteriores o nuevos |
| `orc_rsv_id`                            | BIGINT                              | C        | FK → `reservations.rsv_id`; reserva como recurso principal                                                                 |
| `orc_cmv_id`                            | BIGINT                              | C        | FK → `credit_movements.cmv_id`; movimiento como recurso principal                                                          |

Exactamente una de las diez FK de recurso principal estará informada, excluyendo de ese conjunto `orc_usr_responsible_id`. Cada recurso puede ser principal de cero o varios registros; cada registro apunta a un solo recurso. El tipo se deduce de la FK informada, sin identificador polimórfico ni tabla por tipo de operación. La confirmación o renovación se vincula a su membresía; la cuenta o rol a su usuario; la gestión de recursos a su entidad correspondiente. Cada operación administrativa completa que requiera auditoría genera un único registro transaccional, aunque afecte a varias entidades. Los demás cambios se reconstruyen desde sus relaciones e históricos. En una transferencia promocional, `orc_cmv_id` referencia el cargo al establecimiento; el abono al usuario se recupera por el identificador común `cmv_transfer_operation_id`. Los dos movimientos, ambos saldos y este único registro se confirman transaccionalmente, conservando exactamente una FK principal informada. Las reglas de principal de las demás operaciones se mantienen. La representación mínima queda confirmada en 5.3.16: resumen `TEXT` y valores anteriores/nuevos `JSONB`, opcionales cuando no sean necesarios y limitados a campos modificados permitidos.

#### 4.1.19. `establishment_images`

Asocia imágenes con un establecimiento y sus datos de presentación.

| Campo o campos             | Tipo lógico                         | Carácter              | Finalidad y relación                                                        |
| -------------------------- | ----------------------------------- | --------------------- | --------------------------------------------------------------------------- |
| `esi_id`                   | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK                | Identificación de la asociación                                             |
| `esi_est_id`, `esi_fil_id` | BIGINT                              | O · FK · pareja única | FK → `establishments.est_id` y FK → `files.fil_id`; una fila por asociación |
| `esi_is_primary`           | BOOLEAN                             | O                     | Distingue imagen principal de adicionales                                   |
| `esi_sort_order`           | INTEGER                             | O                     | Posición única dentro del contenido, incluida la principal                  |

#### 4.1.20. `route_images`

Asocia imágenes con una ruta, independientemente del GPX.

| Campo o campos             | Tipo lógico                         | Carácter              | Finalidad y relación                                                |
| -------------------------- | ----------------------------------- | --------------------- | ------------------------------------------------------------------- |
| `rti_id`                   | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK                | Identificación de la asociación                                     |
| `rti_rte_id`, `rti_fil_id` | BIGINT                              | O · FK · pareja única | FK → `routes.rte_id` y FK → `files.fil_id`; una fila por asociación |
| `rti_is_primary`           | BOOLEAN                             | O                     | Distingue imagen principal de adicionales                           |
| `rti_sort_order`           | INTEGER                             | O                     | Posición única dentro del contenido, incluida la principal          |

#### 4.1.21. `event_images`

Asocia imágenes con un evento.

| Campo o campos             | Tipo lógico                         | Carácter              | Finalidad y relación                                                |
| -------------------------- | ----------------------------------- | --------------------- | ------------------------------------------------------------------- |
| `evi_id`                   | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK                | Identificación de la asociación                                     |
| `evi_evt_id`, `evi_fil_id` | BIGINT                              | O · FK · pareja única | FK → `events.evt_id` y FK → `files.fil_id`; una fila por asociación |
| `evi_is_primary`           | BOOLEAN                             | O                     | Distingue imagen principal de adicionales                           |
| `evi_sort_order`           | INTEGER                             | O                     | Posición única dentro del contenido, incluida la principal          |

#### 4.1.22. `organized_ride_images`

Asocia imágenes con una salida organizada.

| Campo o campos             | Tipo lógico                         | Carácter              | Finalidad y relación                                                         |
| -------------------------- | ----------------------------------- | --------------------- | ---------------------------------------------------------------------------- |
| `ori_id`                   | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK                | Identificación de la asociación                                              |
| `ori_ord_id`, `ori_fil_id` | BIGINT                              | O · FK · pareja única | FK → `organized_rides.ord_id` y FK → `files.fil_id`; una fila por asociación |
| `ori_is_primary`           | BOOLEAN                             | O                     | Distingue imagen principal de adicionales                                    |
| `ori_sort_order`           | INTEGER                             | O                     | Posición única dentro del contenido, incluida la principal                   |

#### 4.1.23. `merchandise_product_images`

Asocia la principal y las imágenes adicionales de un producto.

| Campo o campos             | Tipo lógico                         | Carácter              | Finalidad y relación                                                              |
| -------------------------- | ----------------------------------- | --------------------- | --------------------------------------------------------------------------------- |
| `mpi_id`                   | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK                | Identificación de la asociación                                                   |
| `mpi_mpr_id`, `mpi_fil_id` | BIGINT                              | O · FK · pareja única | FK → `merchandise_products.mpr_id` y FK → `files.fil_id`; una fila por asociación |
| `mpi_is_primary`           | BOOLEAN                             | O                     | Principal obligatoria para publicar                                               |
| `mpi_sort_order`           | INTEGER                             | O                     | Posición única dentro del contenido, incluida la principal                        |

Las cinco asociaciones tienen PK propia y claves alternativas únicas contenido–archivo y contenido–posición, más unicidad condicionada de principal por contenido. Un archivo puede reutilizarse entre contenidos de igual o distinto tipo. La obligatoriedad de principal en los demás tipos no se amplía respecto a sus requisitos; merchandising la exige al publicar. Ningún archivo aún referenciado puede eliminarse físicamente.

### 4.2. Claves primarias y foráneas

#### 4.2.1. Identidad de los registros

Todas las PK son BIGINT GENERATED ALWAYS AS IDENTITY y llevan el prefijo de su propia tabla. Las FK son BIGINT compatibles con sus destinos. No se usan datos modificables como identidad ni PK compuestas en las asociaciones de imágenes.

Se mantienen las claves alternativas únicas confirmadas: correo, usuario de una membresía, solicitud de origen de un periodo, titular de cuenta, localizador interno de archivo y pares contenido–archivo y contenido–posición. La unicidad condicionada se desarrolla en 4.4.

#### 4.2.2. Mapa de referencias

Las FK apuntan a la PK prefijada del destino; su presencia depende de la participación documentada en 4.1.

| Tabla de origen              | Referencia o referencias                                                                                                                   | Destino y participación                                                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                      | `usr_est_managed_id`                                                                                                                       | `establishments.est_id`; opcional y exclusiva de gestores, sin unicidad por local                                                                              |
| `memberships`                | `mbr_usr_id`                                                                                                                               | `users.usr_id`; obligatoria y única                                                                                                                            |
| `membership_requests`        | `mrq_usr_id`, `mrq_usr_confirmed_by_id`                                                                                                    | `users.usr_id`; titular obligatorio y confirmador obligatorio al confirmar                                                                                     |
| `membership_periods`         | `mpe_mbr_id`, `mpe_mrq_id`                                                                                                                 | `memberships.mbr_id` y `membership_requests.mrq_id`; obligatorias y solicitud única                                                                            |
| `establishment_services`     | `esv_est_id`, `esv_stp_id`                                                                                                                 | `establishments.est_id` y `service_types.stp_id`; obligatorias                                                                                                 |
| `credit_accounts`            | `cac_usr_id`, `cac_est_id`                                                                                                                 | `users.usr_id` o `establishments.est_id`; exactamente una informada                                                                                            |
| `credit_movements`           | `cmv_cac_id`, `cmv_usr_responsible_id`                                                                                                     | `credit_accounts.cac_id` obligatoria y `users.usr_id` cuando procede                                                                                           |
| `credit_movements`           | `cmv_rsv_id`, `cmv_cmv_original_consumption_id`                                                                                            | `reservations.rsv_id` y `credit_movements.cmv_id`; condicionadas al tipo                                                                                       |
| `credit_movements`           | `cmv_mpe_id`                                                                                                                               | `membership_periods.mpe_id`; un periodo asociado obligatorio por asignación, del mismo usuario de la cuenta personal; cada periodo admite cero o varios abonos |
| `routes`                     | `rte_est_origin_id`, `rte_est_responsible_id`                                                                                              | `establishments.est_id`; opcionales y con distinto significado                                                                                                 |
| `routes`                     | `rte_fil_gpx_id`                                                                                                                           | `files.fil_id`; opcional, sin unicidad inversa                                                                                                                 |
| `route_points`               | `rpt_rte_id`, `rpt_est_id`                                                                                                                 | `routes.rte_id` obligatoria y `establishments.est_id` opcional                                                                                                 |
| `events`, `parking_blocks`   | `evt_est_id`, `pbl_est_id`, respectivamente                                                                                                | `establishments.est_id`; obligatorias                                                                                                                          |
| `organized_rides`            | `ord_est_id`, `ord_rte_id`                                                                                                                 | `establishments.est_id` y `routes.rte_id`; obligatorias                                                                                                        |
| `reservations`               | `rsv_usr_id`, `rsv_est_historical_id`                                                                                                      | `users.usr_id` y `establishments.est_id`; obligatorias                                                                                                         |
| `reservations`               | `rsv_evt_id`, `rsv_ord_id`, `rsv_pbl_id`                                                                                                   | Recursos respectivos; exactamente una informada                                                                                                                |
| `reservations`               | `rsv_usr_cancelled_by_id`                                                                                                                  | `users.usr_id`; condicionada al origen de cancelación                                                                                                          |
| `operation_records`          | `orc_usr_responsible_id`                                                                                                                   | `users.usr_id`; obligatorio para origen humano, ausente para automático                                                                                        |
| `operation_records`          | `orc_usr_id`, `orc_mbr_id`, `orc_est_id`, `orc_rte_id`, `orc_evt_id`, `orc_ord_id`, `orc_pbl_id`, `orc_mpr_id`, `orc_rsv_id`, `orc_cmv_id` | PK del recurso respectivo; exactamente una referencia principal                                                                                                |
| `establishment_images`       | `esi_est_id`, `esi_fil_id`                                                                                                                 | `establishments.est_id` y `files.fil_id`; obligatorias                                                                                                         |
| `route_images`               | `rti_rte_id`, `rti_fil_id`                                                                                                                 | `routes.rte_id` y `files.fil_id`; obligatorias                                                                                                                 |
| `event_images`               | `evi_evt_id`, `evi_fil_id`                                                                                                                 | `events.evt_id` y `files.fil_id`; obligatorias                                                                                                                 |
| `organized_ride_images`      | `ori_ord_id`, `ori_fil_id`                                                                                                                 | `organized_rides.ord_id` y `files.fil_id`; obligatorias                                                                                                        |
| `merchandise_product_images` | `mpi_mpr_id`, `mpi_fil_id`                                                                                                                 | `merchandise_products.mpr_id` y `files.fil_id`; obligatorias                                                                                                   |

`cmv_transfer_operation_id` es un identificador común, sin FK a una tabla adicional. Las referencias definidas deberán garantizarse mediante sus FK y obligatoriedad condicionada al implementar.

#### 4.2.3. Conservación y acciones referenciales

Las referencias a usuarios, establecimientos, solicitudes, periodos, recursos y movimientos deberán conservar los históricos. Desactivar, retirar o cancelar no provocará borrados en cascada de esos datos. Se impide el borrado físico que destruya históricos referenciados. Las 23 tablas concretan sus 51 FK confirmadas, incluida la referencia histórica obligatoria, en 5.3.4 con `ON DELETE NO ACTION` y `ON UPDATE NO ACTION`, sin diferimiento. Las FK están materializadas en local y en Neon. Las pruebas transaccionales se delimitan por servicio en 5.6.

La retirada o sustitución de imágenes y GPX mantendrá la integridad de asociaciones. Solo se permiten eliminaciones físicas auxiliares seguras y archivos sin ninguna referencia. El diseño físico elige `NO ACTION` también para las asociaciones auxiliares: su retirada se ejecuta expresamente y no elimina archivos compartidos. La estrategia de limpieza de 5.4.14 requiere concretar la integración con Vercel Blob y probar los fallos externos.

### 4.3. Relaciones y tablas asociativas

#### 4.3.1. Membresías y confirmación de solicitudes

Un usuario tendrá cero o una membresía y cero o varias solicitudes. Cada membresía existente tendrá uno o varios periodos. Cada periodo pertenecerá a una sola membresía y procederá de una sola solicitud confirmada. Una solicitud confirmada generará exactamente un periodo; mientras esté pendiente, no tendrá ninguno.

La confirmación comprobará el mismo titular en solicitud y membresía y conservará la modalidad aprobada. Crear la primera membresía, crear el periodo, actualizar la solicitud, asignar los créditos procedentes y registrar la trazabilidad requerida formará una operación consistente. La unicidad de la solicitud de origen garantiza como máximo un periodo; su existencia y la ausencia de membresías vacías necesitan comprobación coordinada.

#### 4.3.2. Titularidad de cuentas y relaciones entre movimientos

Las dos referencias opcionales de `credit_accounts` se someten a XOR obligatorio. Cada usuario y cada establecimiento tendrá exactamente una cuenta, pero cada cuenta pertenecerá a uno de esos titulares, nunca a ambos.

Una transferencia producirá exactamente dos movimientos: cargo al establecimiento y abono de igual cantidad al usuario. `cmv_transfer_operation_id` será común; en 5.3.8 se prevé un índice único parcial combinado con el sentido para impedir dos cargos o dos abonos de la misma operación. La pareja completa, los tipos de titulares, la igualdad de cantidades, las dos actualizaciones de saldo y el registro obligatorio de auditoría se confirman en una misma transacción. Se genera exactamente un registro en `operation_records`, cuyo recurso principal es el movimiento de cargo al establecimiento mediante `orc_cmv_id`. El abono al usuario se identifica por el mismo `cmv_transfer_operation_id`. No se incorpora una tabla de transferencias ni se duplica la auditoría.

Las devoluciones de reservas referenciarán un consumo original y la misma reserva. La cantidad devuelta coincidirá con el consumo histórico y se abonará en la cuenta que soportó el cargo. Se impedirá más de una devolución por consumo y más de un consumo o devolución ordinarios por reserva. Se conservará al responsable cuando proceda, sin exigir que mantenga actualmente el rol con el que actuó.

#### 4.3.3. Asignaciones por membresía

Cada abono por membresía es un movimiento independiente en `credit_movements`, con `cmv_allocation_month` y `cmv_mpe_id` obligatorios. El mes se identifica mediante su primer día y la FK apunta a `membership_periods.mpe_id`, de la membresía del usuario titular de la cuenta personal. Cada asignación tiene exactamente un periodo asociado; un periodo puede asociarse a cero o varios abonos. En los movimientos de otros tipos esta referencia no se informa.

El periodo asociado se selecciona entre los periodos confirmados del usuario que aportan días de cobertura al mes: se toma el de mayor `mpe_start_date` y, a igualdad de inicio, el de menor `mpe_id`. Este criterio determinista identifica el periodo asociado al abono, pero no implica que toda la cobertura mensual proceda de él ni modifica el cálculo global.

La cobertura acreditable se obtiene de la unión de las intersecciones de todos los periodos confirmados del usuario con el mes natural, respetando inicio inclusivo y fin exclusivo. Cada día cubierto se cuenta una sola vez. No se almacenan columnas independientes de cobertura por movimiento: esta se deduce de esos periodos.

El total del mes se calcula como 1.200 créditos multiplicados por los días de esa unión y divididos entre los días naturales del mes. Se redondea una sola vez al entero más cercano, con los medios hacia arriba. Se resta la suma de los abonos por membresía ya registrados para ese usuario y mes, con independencia del periodo asociado a cada movimiento y del saldo que quede disponible. Solo se registra un nuevo abono si la diferencia es positiva; consumos, transferencias y ajustes de otros tipos no forman parte de esa suma.

El diseño exige una transacción que adquiera el bloqueo de la cuenta personal antes de consultar la cobertura y el acumulado, calcule la diferencia y, cuando proceda, registre el movimiento con su saldo resultante y actualice el saldo. Los procesos concurrentes y los reintentos deben volver a consultar el acumulado confirmado tras adquirir el bloqueo: el primer abono incrementa el acumulado y un reintento sin nueva cobertura obtiene diferencia cero. Las confirmaciones de periodos que puedan generar asignaciones participan en esta coordinación sobre la misma cuenta. La implementación deberá garantizar lecturas coherentes con ese orden y mantener el bloqueo hasta confirmar o revertir la transacción.

No se introduce una tabla de asignaciones ni unicidad por usuario–mes o periodo–mes: un usuario puede recibir varios abonos legítimos del mismo mes al ampliarse su cobertura. El mecanismo anterior define la prevención de duplicados sin impedir esas diferencias válidas; su implementación permanece pendiente.

#### 4.3.4. Reservas, recursos y establecimiento histórico

Cada reserva tendrá un usuario y exactamente una de sus tres FK de recurso informada. Cada recurso admitirá cero o varias reservas históricas. Los eventos informativos no admitirán nuevas reservas, pero podrán conservar las canceladas de su modalidad reservable anterior, sin eliminar ni modificar sus referencias históricas. La exclusividad por usuario y recurso se aplicará solo a las confirmadas.

Una reserva con coste positivo tendrá exactamente un consumo; una gratuita no requerirá ninguno. Una cancelación con devolución generará otro movimiento vinculado a reserva y consumo original, sin modificar los anteriores. Los vínculos se consultarán desde los movimientos, evitando ciclos de FK obligatorias con la reserva.

Al confirmar se conservarán el establecimiento histórico y los créditos consumidos. Su correspondencia con recurso y cuenta personal se comprobará en la operación, no mediante una igualdad permanente con datos modificables.

#### 4.3.5. Imágenes y GPX

Cada asociación de imagen se relacionará con un contenido de su tipo y un archivo de imagen. Un contenido podrá tener cero o varias filas. Principal, adicionales y orden pertenecen a la asociación, no al metadato común.

Un archivo puede reutilizarse en varios contenidos, incluso de tipos distintos: la relación conceptual es muchos a muchos mediante las cinco asociaciones. No se impone unicidad global sobre la FK de archivo; principal y orden son propios de cada asociación.

La FK opcional `routes.rte_fil_gpx_id` fija cero o un GPX por ruta, sin tabla adicional. El archivo deberá ser compatible con GPX. Un archivo GPX puede estar asociado a cero o varias rutas, sin eludir la autorización de descarga por contenido.

#### 4.3.6. Rutas, puntos y responsabilidad

Origen y responsable local actual son referencias distintas: `rte_est_origin_id` conserva la procedencia histórica y `rte_est_responsible_id` identifica al responsable actual; NULL en esta última representa gestión central. Un responsable local informado coincidirá con el origen. La primera publicación oficial de una ruta local deja el responsable actual en NULL y transfiere permanentemente la gestión a central; retirar la ruta no restablece la gestión local. No se almacena un marcador adicional de primera publicación. Las transiciones autorizadas se verifican en el backend y la publicación queda registrada en la trazabilidad administrativa existente, sin alterar los permisos ni la protección del recorrido.

El orden será único en cada ruta. Salida y llegada ocuparán respectivamente los extremos inicial y final, con intermedios entre ambos. Se limita mediante unicidad condicionada a un punto de cada función extrema; la existencia y el orden completo se comprueban al publicar o asociar una ruta a una salida. Un borrador puede quedar incompleto y una ruta vinculada a una salida debe conservar el recorrido completo. En rutas circulares, ambos registros podrán compartir establecimiento sin perder identidad ni posición.

#### 4.3.7. Concreción de cardinalidades

| Asociación                                      | Concreción disponible                                                                                                                                       | Estado                                                                                      |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Reserva–movimientos                             | FK desde cada consumo o devolución a una reserva; por reserva, cero o un consumo y cero o una devolución, obligatorios cuando proceda                       | FK e índices en I00.2. Consumos y reintegros verificados en I05                             |
| Devolución–consumo                              | Cada devolución se vincula a un consumo; un consumo admite como máximo una devolución ordinaria                                                             | Regla confirmada                                                                            |
| Transferencia                                   | Pareja de cargo y abono por operación, sin otra tabla                                                                                                       | UUID v4 y pareja transaccional verificados localmente en I04.5                              |
| Periodo–asignaciones                            | Un periodo asociado por abono de membresía; cero o varios abonos por periodo. Cobertura acumulada por usuario y mes, con selección determinista del periodo | Confirmado; FK obligatoria en asignaciones, sin unicidad que impida varios abonos válidos   |
| Contenido–asociación de imagen                  | Cero o varias asociaciones por contenido; cada asociación tiene un contenido y un archivo                                                                   | Confirmado                                                                                  |
| Archivo–contenidos o rutas con GPX              | Un archivo puede participar en cero o varios contenidos; cada ruta tiene cero o un GPX                                                                      | Reutilización confirmada                                                                    |
| Usuario–movimientos o registros con responsable | Se identifica al responsable cuando procede y uno en cada registro humano; FK confirmada sin unicidad sobre usuario                                         | Relación confirmada; implementación pendiente                                               |
| Registro–recurso principal                      | Exactamente un recurso por registro; cada recurso admite cero o varios registros                                                                            | Confirmado, mediante FK específicas y XOR                                                   |

Se mantienen exactamente las 23 tablas. Las decisiones confirmadas no requieren nuevas entidades de pagos, transferencias, auditoría por tipo ni lugares. Cualquier necesidad adicional se informará como incidencia antes de cambiar el catálogo.

### 4.4. Restricciones de integridad

#### 4.4.1. Restricciones declarativas sobre filas y referencias

| Ámbito                  | Restricción prevista                                                                                                                                                                             | Mecanismo y límite                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Identidad               | PK única y no nula; FK válida cuando se informa                                                                                                                                                  | PK, FK y `NOT NULL` según obligatoriedad aprobada                                                        |
| Usuario                 | Correo único; rol opcional controlado; asignación informada exige gestor                                                                                                                         | Unicidad y `CHECK` de la fila; comparación física del correo definida en 5.3.1; implementación pendiente |
| Membresía               | Una por usuario, un periodo por solicitud confirmada, modalidades y tarifas coherentes; inicio inclusivo anterior al fin exclusivo, situado este último siempre en el día 1                      | Unicidad, FK, validaciones de fechas y valores controlados; aceptación vigente al confirmar              |
| Cuenta                  | Exactamente un titular, saldo no negativo y como máximo una cuenta por titular                                                                                                                   | `CHECK` de XOR y saldo; unicidad separada de ambas FK                                                    |
| Movimiento              | Cantidad entera positiva, saldo resultante entero no negativo, sentido coherente, referencias y comentario obligatorios cuando proceda; periodo y mes obligatorios para asignación por membresía | `CHECK`, FK y nulabilidad condicionada; titularidad del periodo y cálculo acumulado entre filas aparte   |
| Recursos                | Capacidades positivas, costes no negativos, fin posterior al inicio y datos de reserva según modalidad                                                                                           | `CHECK`, `NOT NULL` o condiciones explícitas según el caso                                               |
| Reserva                 | Exactamente una FK de recurso; consumo no negativo; estado y cancelación coherentes                                                                                                              | `CHECK` y FK; verificar evento reservable exige otra tabla                                               |
| Ruta                    | Dificultad y tipo válidos; offroad entre 0 y 100 si se informa; responsable local exige origen no nulo e igual                                                                                   | Restricciones de la fila; transiciones y protección aparte                                               |
| Puntos                  | Función válida, coordenadas propias obligatorias con rango válido y orden único por ruta                                                                                                         | NOT NULL, validaciones de rango y unicidad ruta–orden; sin unicidad de coordenadas ni establecimiento    |
| Producto                | Categoría válida, precio correcto si se informa y datos propios obligatorios al publicar                                                                                                         | Restricciones de la fila; imagen principal en otra tabla                                                 |
| Archivos y asociaciones | FK válidas, localizador interno único, asociación no duplicada, tamaño no negativo y dimensiones positivas si se informan; orden válido                                                          | PK propia, unicidad de localizador, pares y posición; compatibilidad de archivo aparte                   |
| Trazabilidad            | Usuario para origen humano o sistema para automático; recurso principal identificado; objetos JSONB cuando se informan                                                                           | FK específicas, XOR, responsable/origen y CHECK de forma objeto; minimización en backend                 |

Un `CHECK` con resultado nulo no sustituye a `NOT NULL`. Los XOR exigirán exactamente una referencia no nula y las condiciones comprobarán presencia explícita. No se usará un `CHECK` que consulte otras filas para simular garantías entre tablas, conforme a la [documentación de restricciones de PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html).

#### 4.4.2. Unicidad condicionada y ausencia de solapamientos

| Regla                                              | Garantía prevista                                                                                  |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Una solicitud pendiente por usuario                | Índice único parcial sobre usuario para solicitudes pendientes                                     |
| Una reserva confirmada por usuario y evento        | Índice único parcial sobre usuario y evento para confirmadas con esa FK informada                  |
| Una reserva confirmada por usuario y salida        | Índice único parcial equivalente sobre usuario y salida                                            |
| Una reserva confirmada por usuario y bloque        | Índice único parcial equivalente sobre usuario y bloque                                            |
| Un consumo y una devolución ordinarios por reserva | Unicidad condicionada por reserva y tipo; una devolución tampoco repetirá consumo original         |
| Como máximo una imagen principal por contenido     | Índice único parcial sobre FK del contenido cuando el indicador de principal sea verdadero         |
| Como máximo una salida y una llegada por ruta      | Unicidad parcial por ruta para cada función extrema                                                |
| Orden de galería                                   | Unicidad por contenido y posición, incluida la principal                                           |
| Periodos sin solapamiento por membresía            | GiST de 5.3.3 materializado y probado localmente en I00.2                                          |
| Bloques no cancelados sin solapamiento por local   | Exclusión GiST de 5.3.11 materializada y probada localmente en I00.2                               |

Los [índices únicos parciales](https://www.postgresql.org/docs/current/indexes-partial.html) impiden duplicidades en el subconjunto definido. No garantizan existencia obligatoria ni aforo.

Las [restricciones de exclusión sobre intervalos](https://www.postgresql.org/docs/18/rangetypes.html#RANGETYPES-CONSTRAINT) materializan la ausencia de solapamientos: `daterange` por membresía y `tstzrange` condicionado para bloques no cancelados, con `btree_gist` 1.8 instalado en ambos entornos locales. En `caferacer_test` se comprobaron solapamientos, intervalos consecutivos, membresías o locales distintos y bloques cancelados. Se conservan DATE e intervalo `[inicio, fin)` para periodos y TIMESTAMPTZ para bloques. Las pruebas y sus límites se recogen en la bitácora.

#### 4.4.3. Comprobaciones entre tablas y transiciones

| Invariante                                                   | Comprobación necesaria                                                                                                                                                       |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Todo titular tiene una cuenta                                | Crear titular y cuenta atómicamente; la unicidad solo garantiza el máximo                                                                                                    |
| Membresía con periodos y solicitud confirmada con un periodo | Validar estado final, titularidad y modalidad; proteger modificaciones o eliminaciones posteriores                                                                           |
| Ruta publicada o asociada a una salida                       | Exigir extremos únicos y correctamente ordenados; permitir borradores incompletos y proteger el recorrido completo cuando sea obligatorio                                    |
| Reserva y movimientos coherentes                             | Cuenta del titular, recurso válido, local histórico, consumo correcto y devolución del mismo consumo y reserva                                                               |
| Transferencia completa                                       | Dos cuentas de tipos permitidos, cargo y abono de igual cantidad con identificador común y un único registro de auditoría cuyo principal es el cargo al establecimiento      |
| Asignación por membresía                                     | Periodo asociado del mismo usuario según criterio determinista, unión de días cubiertos por todos sus periodos y diferencia positiva respecto al acumulado de abonos del mes |
| Principal obligatoria en producto publicado                  | Comprobar producto, asociación y archivo; mantener la condición al modificar o eliminar la imagen                                                                            |
| Archivo compatible                                           | Asociaciones con imágenes; GPX de ruta con archivo GPX válido                                                                                                                |
| Gestión de ruta irreversible                                 | Primera publicación transfiere a central; retirar no devuelve gestión ni borra origen o evidencia histórica                                                                  |
| Protección de recursos y recorridos                          | Comprobar reservas antes de cambiar coste, capacidad, fechas, local, acceso, ruta, puntos o GPX según cada regla                                                             |
| Cancelaciones y desactivaciones                              | Coordinar estados, devolución e históricos; aplicar plazos y bloquear desactivación de local con reservas futuras confirmadas                                                |
| Históricos inmutables                                        | Impedir edición y borrado ordinarios de movimientos y registros; corregir con operaciones nuevas                                                                             |
| Condiciones de membresía vigentes                            | Comprobar versión aceptada, mes local y referencia al confirmar; registrar tarifas, importe y fechas históricas                                                              |
| Auditoría única                                              | Generar un único registro por operación administrativa completa sujeta a auditoría y confirmar ambos conjuntamente                                                           |

Estas garantías cubrirán todas las operaciones que puedan romperlas, no solo la inserción. Podrán apoyarse en servicios transaccionales de aplicación y, cuando se acuerde, en disparadores o comprobaciones diferidas. Los [disparadores de restricción de PostgreSQL](https://www.postgresql.org/docs/current/sql-createtrigger.html) son una posibilidad; su adopción y el reparto de responsabilidades permanecen pendientes.

#### 4.4.4. Transacciones, concurrencia y autorización

Toda modificación de créditos deberá registrar el movimiento con su saldo resultante y actualizar el saldo en una sola transacción. Cada transferencia promocional incluirá las dos cuentas, sus dos movimientos y un único registro de auditoría con el cargo al establecimiento como principal. Las asignaciones por membresía bloquearán la cuenta antes de consultar cobertura y acumulado, calcularán y registrarán solo la diferencia positiva y actualizarán el saldo en esa misma transacción, conforme a 4.3.3. La confirmación de reservas con coste y las cancelaciones con devolución coordinarán la reserva, la capacidad disponible, la cuenta, los movimientos y la trazabilidad necesaria, evitando resultados confirmados a medias.

La capacidad se calculará contando únicamente reservas confirmadas. La comprobación del aforo y la confirmación de la reserva deberán coordinarse sobre el recurso para impedir que dos solicitudes ocupen la última plaza. Las reducciones de capacidad, cancelaciones de recursos y modificaciones de disponibilidad participarán en la misma estrategia de concurrencia.

El bloqueo de cuenta y la consulta del acumulado de asignaciones están confirmados en 4.3.3. I00.2 ha probado la espera sobre la cuenta y la relectura posterior en los casos acotados de 5.4.1; I04 verifica los servicios de créditos y las transferencias. El protocolo global de 5.4.11 sigue pendiente de validación. Se mantiene `READ COMMITTED` y la coordinación con recursos y reintentos de AT-21. La exclusión GiST protege los nuevos bloques aunque no exista una fila previa del intervalo; no sustituye las demás comprobaciones funcionales.

La autorización se comprobará en el backend: identidad, estado de cuenta, rol, local asignado, acceso al recurso y membresía cuando proceda. Una FK válida no acredita permisos. La vigencia se evaluará al confirmar y su expiración posterior no invalidará reservas exclusivas confirmadas. Las comprobaciones sensibles a concurrencia conservarán su validez hasta completar la operación.

#### 4.4.5. Dependencias de implementación, por prioridad

La tabla conserva la prioridad asignada a estas dependencias durante el diseño. El estado de las operaciones y las pruebas posteriores se recoge en 5.6.

| Prioridad | Detalle técnico pendiente                                                                                                                                                                                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1         | Integración y pruebas funcionales del bloqueo de cuenta y de las lecturas del acumulado; mecanismo focalizado probado en I00.2 y reglas de granularidad, periodo y duplicados conservadas en 4.3.3                                                                            |
| 2         | Integración con almacenamiento y servicios de los metadatos, localizador y auditoría ya materializados en SQL; configuración y datos de demostración pendientes                                                                                                               |
| 3         | Pareja transaccional de transferencia y generación/validación del cliente según 5.3.8 y 5.4.4 pendientes; UUID nativo, variante y versión, índice identificador–sentido y motivos ya materializados                                                                           |
| 4         | Configuración e integración de Vercel Blob privado según AT-10 y pruebas de sustitución/limpieza de 5.4.14; proveedor, metadatos, opacidad y unicidad ya confirmados                                                                                                          |
| 5         | Mecanismo común de auditoría, minimización e inserción única pendientes; resumen TEXT, objetos JSONB, códigos y XOR ya materializados                                                                                                                                         |
| 6         | Implementación y pruebas de las transiciones irreversibles de gestión de rutas y su auditoría, sin marcador adicional de primera publicación                                                                                                                                  |
| 7         | Validación del protocolo global y de los bloqueos implícitos bajo NO ACTION, sin diferimiento; exclusiones y 51 FK ya materializadas. Cualquier necesidad adicional deberá justificarse sin alterar las decisiones confirmadas                                                |

Argon2id se selecciona en 5.5; biblioteca, parámetros e integración continúan pendientes. AT-09 confirma sesiones de servidor con `express-session` y persistencia PostgreSQL mediante `connect-pg-simple`; AT-19 concreta la estrategia CSRF. La primera etapa de I02 implementa sesiones técnicas anónimas y CSRF, con pruebas HTTP/PostgreSQL aisladas. La tabla `public.http_sessions`, incorporada mediante una nueva migración Dbmate, es infraestructura ajena al catálogo de 23 tablas, 206 columnas y 51 relaciones funcionales; no modifica este modelo. Autenticación, autorización y ciclo de vida funcional completo permanecen pendientes, conforme a [AT-09 y AT-19](06_arquitectura.md#63-infraestructura-local-de-sesiones-y-csrf-primera-etapa-de-i02).

### 4.5. Normalización y control de redundancias

**Estado:** REVISIÓN FORMAL DOCUMENTADA — EXCEPCIÓN CONTROLADA A 3FN EN `membership_requests`

#### 4.5.1. Criterio y alcance del dictamen

Se han examinado las 23 tablas, sus claves candidatas y las dependencias funcionales impuestas por las reglas de 3, 4 y 5, contrastadas con contexto, permisos, RFTP y casos de uso. El análisis se refiere al esquema documentado, no a coincidencias accidentales de datos de ejemplo ni a pruebas sobre una instancia PostgreSQL.

Una clave candidata es un determinante mínimo de toda la fila. Para 1FN se consideran valores de los dominios definidos, sin grupos repetidos; los textos de horarios, tallas, colores y características son descripciones, no catálogos o variantes implícitos. Para 2FN se descartan dependencias de atributos no primos respecto de una parte propia de cualquier clave candidata, incluidas las compuestas. Para 3FN, toda dependencia funcional no trivial debe tener una superclave como determinante o un atributo primo como dependiente. Una PK artificial no demuestra por sí sola estas condiciones.

Las unicidades parciales identifican filas únicamente dentro de su subconjunto; no se consideran claves globales del histórico. Una FK anulable única dentro de una rama XOR tampoco se presenta como clave global no nula. Los JSONB de auditoría se analizan como documentos de evidencia histórica con valor propio, sin certificar una normalización relacional de sus claves internas ni usarlos como entidades operativas anidadas.

**Dictamen:** se cumplen 1FN y 2FN bajo estos dominios y las claves documentadas. No se detectan incumplimientos globales de 3FN en las restantes tablas respecto de las dependencias documentadas; `membership_requests` conserva la excepción expresa de 4.5.3. No se declara que las 23 tablas satisfagan 3FN estricta. Las dependencias condicionadas y redundancias entre históricos se valoran separadamente en 4.5.4. Normalización estructural, integridad de datos y comportamiento transaccional son análisis relacionados, pero no equivalentes: este dictamen no demuestra la ejecución de restricciones o servicios.

#### 4.5.2. Matriz de claves y normalización de las 23 tablas

En todas las filas, cada clave candidata indicada determina la totalidad de sus atributos. Las PK conservan su definición de 4.1 y 5.1. «Sí» se refiere al criterio y a las dependencias documentadas de 4.5.1; el asterisco del registro común recuerda el tratamiento de JSONB como evidencia.

| Tabla                        | PK       | Otras claves candidatas o unicidades relevantes                                                 | 1FN / 2FN / 3FN     | Dependencias y resultado específico                                                                                                                                    |
| ---------------------------- | -------- | ----------------------------------------------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                      | `usr_id` | `usr_email`, con comparación normalizada de 5.3.1                                               | Sí / Sí / Sí        | El correo identifica la cuenta. Rol, estado y membresía son independientes; el establecimiento no determina al gestor porque admite varios.                            |
| `memberships`                | `mbr_id` | `mbr_usr_id`                                                                                    | Sí / Sí / Sí        | Ambas claves identifican la membresía; vigencia y modalidad actual se obtienen de sus periodos.                                                                        |
| `membership_requests`        | `mrq_id` | Usuario único solo en pendientes; sin otra clave global                                         | Sí / Sí / Excepción | `mrq_plan → mrq_plan_months`, con ambos atributos no clave; condiciones y tarifas históricas según 4.5.3.                                                              |
| `membership_periods`         | `mpe_id` | `mpe_mrq_id`; `(mpe_mbr_id, mpe_start_date)` y `(mpe_mbr_id, mpe_end_date)` por no solapamiento | Sí / Sí / Sí        | La solicitud de origen identifica todo el periodo. Las claves temporales se deducen de intervalos no vacíos sin solapamiento; no requieren índices únicos adicionales. |
| `establishments`             | `est_id` | Ninguna adicional documentada                                                                   | Sí / Sí / Sí        | Nombre, dirección y contactos no se presuponen únicos; no se duplica el saldo promocional.                                                                             |
| `service_types`              | `stp_id` | `stp_name`, con comparación normalizada de 5.3.5                                                | Sí / Sí / Sí        | Identificador y denominación única determinan el tipo.                                                                                                                 |
| `establishment_services`     | `esv_id` | Ninguna adicional                                                                               | Sí / Sí / Sí        | Establecimiento–tipo no identifica un servicio concreto; tipo o nombre pueden repetirse.                                                                               |
| `credit_accounts`            | `cac_id` | Titular único por cada rama XOR, sin otra clave global no nula                                  | Sí / Sí / Sí        | El saldo es un agregado almacenado deliberadamente; la FK del titular no se reasigna para cambiar su histórico.                                                        |
| `credit_movements`           | `cmv_id` | Unicidades condicionadas por tipo en 5.3.8                                                      | Sí / Sí / Sí        | Sin otra clave global documentada; las dependencias de reserva, periodo y transferencia son condicionadas y se controlan entre filas.                                  |
| `routes`                     | `rte_id` | Ninguna adicional                                                                               | Sí / Sí / Sí        | Origen histórico y responsable actual tienen significados distintos; su igualdad local es condicionada.                                                                |
| `route_points`               | `rpt_id` | `(rpt_rte_id, rpt_sort_order)`; extremos únicos solo en sus subconjuntos                        | Sí / Sí / Sí        | La clave compuesta completa determina el punto. Sus coordenadas son propias, no una copia actualizada desde `rpt_est_id`.                                              |
| `events`                     | `evt_id` | Ninguna adicional                                                                               | Sí / Sí / Sí        | Modalidad, publicación y cancelación son hechos distintos; la modalidad condiciona presencia de campos, sin determinar globalmente sus valores.                        |
| `organized_rides`            | `ord_id` | Ninguna adicional                                                                               | Sí / Sí / Sí        | Programación y punto de encuentro son propios de la actividad; no se deducen de la ruta.                                                                               |
| `parking_blocks`             | `pbl_id` | Sin otra clave global; exclusión solo para no cancelados                                        | Sí / Sí / Sí        | El histórico cancelado permite reutilizar una franja sin perder identidad.                                                                                             |
| `reservations`               | `rsv_id` | Usuario–recurso único solo en confirmadas                                                       | Sí / Sí / Sí        | El recurso actual no determina necesariamente el establecimiento o coste históricos; las canceladas admiten nuevas reservas con otra identidad.                        |
| `merchandise_products`       | `mpr_id` | Ninguna adicional                                                                               | Sí / Sí / Sí        | Nombre y categoría no son claves; tallas, colores y características son información descriptiva sin variantes.                                                         |
| `files`                      | `fil_id` | `fil_storage_locator`                                                                           | Sí / Sí / Sí        | El localizador identifica el objeto y sus metadatos; no se deduce una dependencia MIME–clase sin la política concreta de formatos.                                     |
| `operation_records`          | `orc_id` | Ninguna adicional                                                                               | Sí\* / Sí\* / Sí\*  | Actor y recurso principal son hechos distintos; los objetos JSONB son evidencia histórica, no una segunda fuente editable.                                             |
| `establishment_images`       | `esi_id` | `(esi_est_id, esi_fil_id)` y `(esi_est_id, esi_sort_order)`                                     | Sí / Sí / Sí        | Principal y posición pertenecen a la asociación; ninguna parte aislada de las claves determina la fila.                                                                |
| `route_images`               | `rti_id` | `(rti_rte_id, rti_fil_id)` y `(rti_rte_id, rti_sort_order)`                                     | Sí / Sí / Sí        | El archivo reutilizado no determina principal ni posición.                                                                                                             |
| `event_images`               | `evi_id` | `(evi_evt_id, evi_fil_id)` y `(evi_evt_id, evi_sort_order)`                                     | Sí / Sí / Sí        | Ambas parejas identifican la asociación completa.                                                                                                                      |
| `organized_ride_images`      | `ori_id` | `(ori_ord_id, ori_fil_id)` y `(ori_ord_id, ori_sort_order)`                                     | Sí / Sí / Sí        | No hay dependencias parciales de atributos no primos respecto de las claves compuestas.                                                                                |
| `merchandise_product_images` | `mpi_id` | `(mpi_mpr_id, mpi_fil_id)` y `(mpi_mpr_id, mpi_sort_order)`                                     | Sí / Sí / Sí        | La existencia de principal al publicar es una invariante entre tablas, no otra clave candidata.                                                                        |

#### 4.5.3. F01: excepción controlada en `membership_requests`

Se confirma conservar `mrq_plan` y `mrq_plan_months` sin modificar la estructura. Las modalidades `monthly`, `quarterly`, `semiannual` y `annual` corresponden de forma fija a 1, 3, 6 y 12 meses. Por tanto, existe la dependencia funcional `mrq_plan → mrq_plan_months` y la dependencia transitiva `mrq_id → mrq_plan → mrq_plan_months`. La modalidad no es superclave y la duración no es atributo primo: la tabla no cumple 3FN estricta.

La duración se conserva deliberadamente como condición histórica de cada solicitud, junto con sus tarifas y aceptación. Es una excepción identificada, controlada y justificada por esa finalidad y por la simplicidad del proyecto; no se presenta la desnormalización como una mejora automática. No se introduce una tabla adicional de modalidades por esta única cuestión.

El `CHECK` previsto en 5.3.2 impedirá combinaciones modalidad–duración incoherentes. Mientras la solicitud esté pendiente, el flujo actualizará conjuntamente modalidad, duración y condiciones afectadas, incrementará la versión cuando corresponda y exigirá aceptación vigente; las condiciones confirmadas no se sobrescriben. El esquema incorpora el `CHECK` y el flujo de solicitud y confirmación se verifica localmente en I04.2–I04.3.

Existe un riesgo de mantenimiento: cambiar en el futuro la correspondencia fija obliga a revisar la restricción, los servicios y el tratamiento de solicitudes históricas sin sobrescribirlas ni aplicarles silenciosamente nuevas duraciones. Ese cambio requerirá otra decisión de diseño; no queda autorizado por este cierre.

Las tarifas son instantáneas de las condiciones aprobadas. Si se interpreta únicamente la tabla de tarifas fija del alcance actual, la modalidad determina también sus importes; no se presume esa dependencia como atemporal ante futuras decisiones tarifarias. En cada instantánea se mantendrá la coherencia entre duración, precio total y equivalente mensual de 5.3.2. Los importes estimado y confirmado describen cálculos en momentos distintos y no tienen obligación de coincidir.

#### 4.5.4. Redundancias deliberadas y dependencias condicionadas

Cada fila representa una entidad o asociación identificable. Los datos de usuario, establecimiento, tipo, recurso y archivo se conservan en su tabla y se referencian mediante claves. Se mantienen las siguientes redundancias por su semántica, con garantías previstas de consistencia:

| Decisión                                    | Justificación y control                                                                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Membresía, solicitudes y periodos separados | Solicitudes anteriores a la membresía y varios periodos sin columnas repetidas por renovación                                                             |
| Modalidad histórica del periodo             | Conserva lo aprobado para esa vigencia; coincide con la solicitud al confirmar y no depende de renovaciones posteriores                                   |
| Tipos y servicios concretos separados       | El tipo no sustituye identidad ni atributos propios del servicio local                                                                                    |
| `credit_accounts.cac_balance` almacenado    | Redundancia deliberada respecto a suma de movimientos; actualización atómica y conciliación; un saldo inicial no puede ocultar incrementos sin movimiento |
| `credit_movements.cmv_balance_after`        | Instantánea histórica obligatoria e inmutable, no segunda fuente editable del saldo actual                                                                |
| Créditos consumidos en reserva              | Instantánea deliberada, contrastada con el movimiento y protegida frente a cambios posteriores del coste                                                  |
| Establecimiento histórico de reserva        | Referencia temporal fijada al confirmar; no se sincroniza con cambios futuros del recurso                                                                 |
| Origen y responsable de ruta                | Hechos distintos; no se deriva responsable del origen ni del gestor actual                                                                                |
| Tipo y sentido de movimiento                | Datos contemplados en D02; se validará su coherencia para impedir combinaciones contradictorias                                                           |
| Metadatos y asociaciones de imágenes        | Metadatos comunes una vez; principal y orden pertenecen a la asociación                                                                                   |
| Características de merchandising            | Información descriptiva sin variantes comerciales ni relaciones de stock                                                                                  |
| Registro de operaciones                     | Cambios mínimos y referencias, evitando copias completas y duplicación de históricos                                                                      |

En `membership_periods`, `mpe_mrq_id` es una clave alternativa: conservar la modalidad aprobada no crea una dependencia transitiva entre atributos no clave de esa tabla. La coincidencia con la solicitud y su titular se comprueba al confirmar y se protege después.

En los movimientos de reserva, esta determina la cuenta y la cantidad histórica que deben coincidir en consumo y devolución; en asignaciones, el periodo determina indirectamente al titular; en transferencias, el UUID compartido exige la misma cantidad en ambas filas. Son dependencias condicionadas a esos tipos, no claves ni dependencias globales de toda `credit_movements`. Las FK y los índices parciales no sustituyen las comprobaciones transaccionales de 5.4.3–5.4.5.

`rsv_est_historical_id` y `rsv_credits_spent` se fijan al confirmar. Un recurso modificado válidamente después puede tener reservas históricas con condiciones diferentes: no se exige igualdad permanente con sus valores actuales. Igualmente, los valores de auditoría conservan hechos anteriores y no se sincronizan con el recurso presente. En las imágenes, contenido–archivo y contenido–posición son claves completas; la reutilización de un archivo no determina sus atributos de presentación.

La conciliación considera todos los abonos y cargos y una política inicial coherente. Los créditos y saldos son enteros; cada asignación mensual calcula el total proporcional redondeado con los medios hacia arriba y resta lo ya asignado. El saldo actual y el saldo resultante histórico se actualizan conjuntamente, sin editar movimientos confirmados.

| Valor derivado                            | Procedencia; no se almacena de forma independiente por defecto                     |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| Membresía activa y modalidad vigente      | Fechas y modalidad de periodos confirmados                                         |
| Titular y carácter personal o promocional | Referencia de titular informada por XOR                                            |
| Tipo de recurso reservado                 | Una de las tres FK de la reserva                                                   |
| Movimiento de consumo o devolución        | Movimientos con `cmv_rsv_id` y tipo correspondiente                                |
| Ocupación y disponibilidad                | Capacidad y número de reservas confirmadas                                         |
| Protección del recorrido                  | Salidas no finalizadas y sus reservas confirmadas                                  |
| Distancia al establecimiento cercano      | Coordenadas de visitante y local durante la consulta, sin historial de ubicaciones |
| Principal y galería de un contenido       | Asociaciones y atributos de presentación                                           |

La distancia aproximada de una ruta y su duración estimada son datos introducidos durante su gestión, no cálculos obligatorios desde el GPX. Fecha y horario de actividades y bloques se representarán coherentemente con los campos temporales aprobados, evitando duplicar componentes sin necesidad.

#### 4.5.5. Anomalías y límites de las garantías

La repetición modalidad–duración de F01 exige actualizar ambas de forma coherente; el `CHECK` previsto protege esa combinación y la inmutabilidad conserva las confirmadas. Los demás riesgos identificados se concentran en modificaciones coordinadas: desfase entre saldo e historial, devolución duplicada, sobreocupación, pérdida de principal, alteración de instantáneas y eliminación de archivos compartidos. Se previenen mediante las restricciones y servicios previstos en 4.4 y 5.3–5.4, con el alcance verificado que recoge 5.6.

No se detectan otras anomalías estructurales de inserción, modificación o eliminación derivadas de las dependencias documentadas. Rechazar un borrado para conservar un histórico es una restricción deliberada, no una anomalía de normalización. El análisis formal no sustituye la prueba de todas las vías de escritura ni demuestra que los mecanismos estén implementados.

### 4.6. Diagrama de la base de datos

**Estado:** DIAGRAMA LÓGICO ELABORADO Y REVISADO — ESPECIFICACIÓN FÍSICA DOCUMENTAL COMPLETADA Y REVISADA; MATERIALIZACIÓN LOCAL Y EN NEON

El siguiente diagrama representa el modelo lógico-relacional ampliado de CafeRacer, con 23 tablas, 210 atributos y 51 claves foráneas. Los cuatro atributos de miniatura de `files` se representan sin indicadores PK ni FK. Su nulabilidad y restricciones se concretan en 5.1.17.

![Diagrama lógico-relacional de la base de datos de CafeRacer](diagrams/data-model/database-schema.svg)

Fuente editable: [database-schema.drawio](diagrams/data-model/database-schema.drawio).

La representación conserva los nombres y tipos lógicos del apartado 4.1, con indicadores `PK` y `FK` y una fila por atributo. Las PK identity se muestran como `BIGINT` por concisión; su definición completa se mantiene en 4.1. La obligatoriedad y las restricciones detalladas se consultan en 4.1–4.4.

Los siete metadatos de `files`, `rpt_name` y la FK `reservations.rsv_est_historical_id` están confirmados, sin marcas `†`; la relación histórica permanece continua. Los tipos de `orc_previous_values` y `orc_new_values` se representan como `JSONB`. Las dependencias de despliegue, implementación y validación se mantienen en el texto y no como propuestas de atributos del diagrama.

Se ha revisado la correspondencia documental y gráfica del diagrama, sus cardinalidades y la coherencia cromática con el modelo conceptual. La normalización y la integridad documental se recogen en 4.5 y 6. El esquema físico de las 23 tablas se ha materializado en I00.2 sin cambiar los diagramas ni el inventario. Las pruebas SQL y los mecanismos concretos de coordinación disponen de evidencia; la integridad transaccional completa y las pruebas funcionales siguen pendientes según 5.6.

---

## 5. Diseño físico en PostgreSQL

**Estado:** ESPECIFICACIÓN FÍSICA MATERIALIZADA — CATÁLOGO Y PERMISOS VERIFICADOS EN DESARROLLO Y PRUEBAS LOCALES

El primer bloque concreta `users`, `memberships`, `membership_requests` y `membership_periods` (35 columnas). El segundo añade `establishments`, `service_types`, `establishment_services`, `credit_accounts` y `credit_movements` (40 columnas). El tercero desarrolla `routes`, `route_points`, `events`, `organized_rides`, `parking_blocks` y `reservations` (70 columnas). El cuarto desarrolla `merchandise_products`, `files`, `operation_records` y las cinco asociaciones de imágenes (65 columnas tras la ampliación de `files`). La materialización inicial y sus verificaciones se registran en I00.2.

Las concreciones siguientes constituyen la especificación física revisada. Su DDL se conserva en la [migración inicial](../backend/db/migrations/20261105195930_initial_schema.sql), aplicada en los dos entornos locales mediante Dbmate. La [política de permisos](../backend/db/security/app-privileges.sql) permanece separada. Los servicios y las propuestas expresamente pendientes se trasladan a sus fases de implementación y verificación según 5.6 y arquitectura.

**Trazabilidad:** primer bloque, R01–R03, R04F02, R12 y CU-06 a CU-09, CU-24 y CU-25; segundo bloque, R02, R04, R05, R10, R12 y CU-01, CU-10, CU-14, CU-16, CU-22, CU-23 y CU-26; tercero, R02–R04, R06–R10, R12 y CU-03, CU-11 a CU-15, CU-17 a CU-21 y CU-27; cuarto, R02, R05–R08, R11, R12 y CU-05, CU-15 a CU-19, CU-23, CU-27, CU-28 y CU-29. Se mantienen D01–D08, en particular D02, D03, D04 y D06.

### 5.1. Definición de tablas y columnas

Las columnas y sus finalidades se mantienen en 4.1; aquí se recoge únicamente su concreción física. Todas las PK de las 23 tablas serán `BIGINT GENERATED ALWAYS AS IDENTITY`, con restricción de clave primaria y sin valores manuales ordinarios. Las FK serán `BIGINT`, compatibles con la PK del destino.

`NOT NULL` expresa presencia incondicional. Una columna físicamente anulable puede ser obligatoria en un estado o una operación: esa condición se concreta en 5.3 y 5.4. Salvo `usr_active = TRUE`, `mrq_status = 'pending'`, `cac_balance = 0`, `mpr_publication_status = 'draft'` y la generación de PK, no se fijan valores por defecto. En particular, `est_active` y `esv_available` deben informarse expresamente al crear sus filas. En columnas anulables, la omisión representa `NULL`, nunca una cadena vacía, un identificador ficticio ni una fecha de sustitución.

#### 5.1.1. `users`

| Columnas de 4.1.1                                                          | Tipo físico y nulabilidad                          | Valor por defecto                      |
| -------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------- |
| `usr_id`                                                                   | PK `BIGINT GENERATED ALWAYS AS IDENTITY`, no nula  | Generado por identidad                 |
| `usr_name`, `usr_last_name`, `usr_phone`, `usr_email`, `usr_password_hash` | `TEXT NOT NULL`                                    | Sin valor por defecto                  |
| `usr_active`                                                               | `BOOLEAN NOT NULL`                                 | `TRUE`                                 |
| `usr_administrative_role`                                                  | `TEXT`, admite `NULL`; dominio controlado en 5.3.1 | Sin valor por defecto; ausencia de rol |
| `usr_est_managed_id`                                                       | `BIGINT`, FK anulable a `establishments.est_id`    | Sin valor por defecto; sin asignación  |

No se incorporan columnas de contraseña original, roles múltiples, sesiones ni histórico independiente de asignaciones. La FK a `establishments`, concretada en 5.1.5, se conserva y deberá materializarse con el resto de dependencias.

#### 5.1.2. `memberships`

`mbr_id` será PK identity; `mbr_usr_id` será `BIGINT NOT NULL`, FK a `users.usr_id` y único. No se añaden valores por defecto ni columnas de estado o modalidad actual. La unicidad permite como máximo una membresía por usuario; su creación junto con el primer periodo corresponde a 5.4.

#### 5.1.3. `membership_requests`

| Columnas de 4.1.3                             | Tipo físico y nulabilidad                         | Valor por defecto o condición                                           |
| --------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------- |
| `mrq_id`                                      | PK identity, no nula                              | Generado por identidad                                                  |
| `mrq_usr_id`                                  | `BIGINT NOT NULL`, FK a `users.usr_id`            | Sin valor por defecto                                                   |
| `mrq_plan`                                    | `TEXT NOT NULL`                                   | Sin valor por defecto; modalidad seleccionada                           |
| `mrq_status`                                  | `TEXT NOT NULL`                                   | `pending`                                                               |
| `mrq_requested_at`                            | `TIMESTAMPTZ NOT NULL`                            | Sin valor por defecto; instante de solicitud asignado por el backend    |
| `mrq_confirmed_at`                            | `TIMESTAMPTZ`, admite `NULL`                      | Presente únicamente en estado `confirmed`                               |
| `mrq_usr_confirmed_by_id`                     | `BIGINT`, FK anulable a `users.usr_id`            | Presente únicamente en estado `confirmed`                               |
| `mrq_conditions_version`                      | `INTEGER NOT NULL`                                | Sin valor por defecto; versión positiva de las condiciones vigentes     |
| `mrq_accepted_version`                        | `INTEGER`, admite `NULL`                          | Vinculada a `mrq_accepted_at`; obligatoria y vigente al confirmar       |
| `mrq_conditions_updated_at`                   | `TIMESTAMPTZ`, admite `NULL`                      | Obligatorio cuando se recalculan condiciones; control del cambio en 5.4 |
| `mrq_accepted_at`                             | `TIMESTAMPTZ`, admite `NULL`                      | Vinculado a `mrq_accepted_version`; obligatorio al confirmar            |
| `mrq_reference_date`, `mrq_end_date`          | `DATE`, admiten `NULL`                            | Obligatorios al confirmar; calendario conforme a 3.3.3 y 4.1.3          |
| `mrq_plan_months`                             | `INTEGER NOT NULL`                                | Sin valor por defecto; coherente con la modalidad                       |
| `mrq_plan_price_eur`, `mrq_monthly_price_eur` | `NUMERIC(12,2) NOT NULL`, decisión adoptada       | Sin valor por defecto; tarifas históricas                               |
| `mrq_estimated_amount_eur`                    | `NUMERIC(12,2)`, decisión adoptada; admite `NULL` | Importe informativo cuando esté calculado                               |
| `mrq_confirmed_amount_eur`                    | `NUMERIC(12,2)`, decisión adoptada; admite `NULL` | Presente únicamente en estado `confirmed`                               |

Los instantes de aceptación, recálculo y confirmación no reciben un valor automático al crear la solicitud: registran hechos distintos. La solicitud inicial incluye las condiciones aceptadas del flujo de CU-09; la anulabilidad permite representar una aceptación pendiente de renovación tras recalcular condiciones. No introduce una nueva modalidad de solicitud sin aceptación.

#### 5.1.4. `membership_periods`

`mpe_id` será PK identity. `mpe_mbr_id` y `mpe_mrq_id` serán `BIGINT NOT NULL`, FK a `memberships.mbr_id` y `membership_requests.mrq_id`, respectivamente. `mpe_mrq_id` será único. `mpe_plan` será `TEXT NOT NULL`, con las mismas modalidades físicas de la solicitud. `mpe_start_date` y `mpe_end_date` serán `DATE NOT NULL`. No se fijan otros valores por defecto.

El inicio es inclusivo y el fin exclusivo. El fin debe ser posterior al inicio y estar situado en el día 1 de un mes. El inicio no tiene que ser el día 1: en una primera activación o tras expirar corresponde a la confirmación administrativa; una renovación anticipada comienza en el fin exclusivo ya confirmado. La correspondencia concreta se comprueba en la transacción, según 5.4.

#### 5.1.5. `establishments`

Las 11 columnas de 4.1.5 se concretan sin repetir su finalidad lógica:

| Columnas                                                                                 | Tipo físico y nulabilidad                    | Valor por defecto                               |
| ---------------------------------------------------------------------------------------- | -------------------------------------------- | ----------------------------------------------- |
| `est_id`                                                                                 | PK identity, no nula                         | Generado por identidad                          |
| `est_trade_name`, `est_address`                                                          | `TEXT NOT NULL`                              | Sin valor por defecto                           |
| `est_active`                                                                             | `BOOLEAN NOT NULL`                           | Sin valor por defecto; estado inicial explícito |
| `est_description`                                                                        | `TEXT`, admite `NULL`                        | Sin valor por defecto                           |
| `est_latitude`, `est_longitude`                                                          | `NUMERIC(9,6)`, admiten `NULL` conjuntamente | Sin valor por defecto; rangos en 5.3.5          |
| `est_opening_hours`, `est_contact_phone`, `est_contact_email`, `est_operational_notices` | `TEXT`, admiten `NULL`                       | Sin valor por defecto                           |

`est_opening_hours` conserva información descriptiva opcional, sin estructura adicional de horarios ni búsquedas por apertura. No se duplica aquí el saldo promocional ni se almacena la ubicación temporal del visitante. Las dos coordenadas son obligatorias para todo local activo, conforme a la decisión confirmada de 5.3.5.

#### 5.1.6. `service_types`

`stp_id` será PK identity y `stp_name`, `TEXT NOT NULL`, sin valor por defecto y con presencia de texto no blanco. La unicidad funcional confirmada se documenta en 5.3.5. Los nueve valores iniciales se concretan para los tres locales en 5.8.4 de contexto. No se añade un módulo de mantenimiento ni otra tabla.

#### 5.1.7. `establishment_services`

`esv_id` será PK identity. `esv_est_id` y `esv_stp_id` serán `BIGINT NOT NULL`, FK a `establishments.est_id` y `service_types.stp_id`. `esv_name` y `esv_description` serán `TEXT` anulables. `esv_available` será `BOOLEAN NOT NULL`, informado expresamente al crear el servicio, sin valor por defecto ni estado inicial supuesto. No se fijan otros valores por defecto. No habrá unicidad por pareja establecimiento–tipo ni por nombre propio.

#### 5.1.8. `credit_accounts`

`cac_id` será PK identity. `cac_usr_id` y `cac_est_id` serán `BIGINT` anulables, FK a `users.usr_id` y `establishments.est_id`. `cac_balance` será `INTEGER NOT NULL DEFAULT 0`. No habrá otros valores por defecto; el XOR y las unicidades de titular se concretan en 5.3.6. La creación coordinada con el titular se documenta en 5.4.2.

#### 5.1.9. `credit_movements`

Las 17 columnas conservan sus nombres y relaciones de 4.1.9:

| Columnas                                                           | Tipo físico y nulabilidad                           | Condición                                                     |
| ------------------------------------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------- |
| `cmv_id`                                                           | PK identity, no nula                                | Generado por identidad                                        |
| `cmv_cac_id`                                                       | `BIGINT NOT NULL`, FK a `credit_accounts.cac_id`    | Una cuenta afectada                                           |
| `cmv_occurred_at`                                                  | `TIMESTAMPTZ NOT NULL`                              | Instante finito asignado por el backend al registrar el hecho |
| `cmv_operation_type`, `cmv_direction`, `cmv_concept`, `cmv_origin` | `TEXT NOT NULL`                                     | Dominios y presencia en 5.3.7                                 |
| `cmv_amount`                                                       | `INTEGER NOT NULL`                                  | Estrictamente positivo                                        |
| `cmv_balance_after`                                                | `INTEGER NOT NULL`                                  | No negativo; instantánea histórica                            |
| `cmv_reason_type`, `cmv_comment`                                   | `TEXT`, admiten `NULL`                              | Ambos obligatorios en ajustes administrativos                 |
| `cmv_usr_responsible_id`                                           | `BIGINT`, FK anulable a `users.usr_id`              | Responsable humano según origen                               |
| `cmv_rsv_id`                                                       | `BIGINT`, FK anulable a `reservations.rsv_id`       | Consumo o devolución de reserva                               |
| `cmv_cmv_original_consumption_id`                                  | `BIGINT`, FK anulable a `credit_movements.cmv_id`   | Consumo original de una devolución                            |
| `cmv_transfer_operation_id`                                        | `UUID`, admite `NULL`; no es FK                     | Identificador común de transferencia                          |
| `cmv_mpe_id`                                                       | `BIGINT`, FK anulable a `membership_periods.mpe_id` | Periodo asociado a una asignación                             |
| `cmv_allocation_month`                                             | `DATE`, admite `NULL`                               | Mes natural de la asignación                                  |

Salvo la identidad, no se fijan valores por defecto: ni el tipo, el sentido o el origen se deducen silenciosamente de una omisión. Las condiciones explícitas de 5.3.7 convierten las columnas anulables en obligatorias cuando procede. No se añade un estado del movimiento: cada fila representa un cambio confirmado, sin movimientos ficticios de apertura.

#### 5.1.10. `routes`

Las 14 columnas de 4.1.10 conservan su obligatoriedad lógica:

| Columnas                                                                 | Concreción física                                                            |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `rte_id`                                                                 | PK identity, no nula                                                         |
| `rte_name`, `rte_difficulty`, `rte_route_type`, `rte_publication_status` | `TEXT NOT NULL`; nombre no blanco y dominios en 5.3.9                        |
| `rte_short_description`, `rte_full_description`, `rte_geographic_area`   | `TEXT` anulable; si se informa, no vacío ni compuesto solo por blancos       |
| `rte_estimated_duration`                                                 | `INTEGER` anulable, expresado en minutos; positivo cuando se informa         |
| `rte_approximate_distance`                                               | `NUMERIC(10,2)` anulable, kilómetros; finito y no negativo cuando se informa |
| `rte_offroad_percentage`                                                 | `NUMERIC` anulable; finito y entre 0 y 100 cuando se informa                 |
| `rte_est_origin_id`, `rte_est_responsible_id`                            | `BIGINT` anulable, FK a `establishments.est_id`, con distinta finalidad      |
| `rte_fil_gpx_id`                                                         | `BIGINT` anulable, FK a `files.fil_id`; sin unicidad inversa                 |

**DECISIONES CONFIRMADAS:** distancia en kilómetros con `NUMERIC(10,2)` y duración en minutos con `INTEGER`, ambas opcionales. Se rechazan distancia negativa, valores especiales y duración no positiva; la validación previa de entradas evita convertir fracciones de minutos en enteros inadvertidamente. La presentación de minutos como horas y minutos corresponde a la aplicación. Se abandona la propuesta textual `H:MM`. Son datos informativos introducidos durante la gestión, sin cálculo desde GPX ni servicios externos. Materialización y pruebas de precisión, rango y presentación permanecen pendientes.

#### 5.1.11. `route_points`

`rpt_id` será PK identity; `rpt_rte_id`, `BIGINT NOT NULL`, FK a `routes.rte_id`; `rpt_sort_order`, `INTEGER NOT NULL`; y `rpt_point_role`, `TEXT NOT NULL`, con dominio de 5.3.9. `rpt_latitude` y `rpt_longitude` serán `NUMERIC(9,6) NOT NULL`, con los rangos geográficos de 5.3.5 y sin valores especiales. `rpt_est_id` será `BIGINT` anulable, FK a `establishments.est_id`. `rpt_name` queda confirmado como `TEXT` opcional, anulable y no blanco si se informa. Son las ocho columnas existentes.

#### 5.1.12. `events`

| Columnas de 4.1.12                                       | Concreción física                                              |
| -------------------------------------------------------- | -------------------------------------------------------------- |
| `evt_id`                                                 | PK identity, no nula                                           |
| `evt_est_id`                                             | `BIGINT NOT NULL`, FK a `establishments.est_id`                |
| `evt_title`, `evt_description`                           | `TEXT NOT NULL`, no blancos                                    |
| `evt_starts_at`, `evt_expected_end_at`                   | `TIMESTAMPTZ NOT NULL`, finitos; fin posterior al inicio       |
| `evt_access_mode`, `evt_publication_status`              | `TEXT NOT NULL`, dominios en 5.3.10                            |
| `evt_cancelled`                                          | `BOOLEAN NOT NULL`, independiente de publicación               |
| `evt_capacity`, `evt_credit_cost`                        | `INTEGER` anulable; presencia y valores según modalidad        |
| `evt_registration_starts_at`, `evt_registration_ends_at` | `TIMESTAMPTZ` anulable; presencia y coherencia según modalidad |

Las 13 columnas representan las tres modalidades en una misma tabla. No se añade un estado de reserva, una plaza restante ni una fecha de cancelación del recurso: la trazabilidad se integra con el registro común existente.

#### 5.1.13. `organized_rides`

`ord_id` será PK identity. `ord_est_id` y `ord_rte_id` serán `BIGINT NOT NULL`, FK a `establishments.est_id` y `routes.rte_id`. `ord_title` y `ord_meeting_point` serán `TEXT NOT NULL` no blancos; `ord_description` y `ord_participation_conditions`, `TEXT` anulable no blanco si se informa. `ord_starts_at`, `ord_expected_end_at`, `ord_registration_starts_at` y `ord_registration_ends_at` serán `TIMESTAMPTZ NOT NULL` finitos. `ord_capacity` y `ord_credit_cost` serán `INTEGER NOT NULL`, positivos y no negativos, respectivamente. `ord_publication_status` será `TEXT NOT NULL` y `ord_cancelled`, `BOOLEAN NOT NULL`. Son las 15 columnas existentes; publicación y cancelación siguen siendo independientes.

#### 5.1.14. `parking_blocks`

`pbl_id` será PK identity; `pbl_est_id`, `BIGINT NOT NULL`, FK a `establishments.est_id`; `pbl_starts_at` y `pbl_ends_at`, `TIMESTAMPTZ NOT NULL` finitos, con fin posterior al inicio; `pbl_capacity` y `pbl_credit_cost`, `INTEGER NOT NULL`, con capacidad positiva y coste no negativo; y `pbl_cancelled`, `BOOLEAN NOT NULL`. Se mantienen las siete columnas, sin publicación ni plazas físicas individuales. La exclusión condicionada se concreta en 5.3.11.

#### 5.1.15. `reservations`

| Columnas de 4.1.15                       | Concreción física                                                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `rsv_id`                                 | PK identity, no nula                                                                                                   |
| `rsv_usr_id`                             | `BIGINT NOT NULL`, FK a `users.usr_id`                                                                                 |
| `rsv_evt_id`, `rsv_ord_id`, `rsv_pbl_id` | `BIGINT` anulable, FK a `events.evt_id`, `organized_rides.ord_id` y `parking_blocks.pbl_id`; exactamente una informada |
| `rsv_est_historical_id`                  | `BIGINT NOT NULL`, FK confirmada a `establishments.est_id`                                                             |
| `rsv_confirmed_at`                       | `TIMESTAMPTZ NOT NULL`, finito; instante de confirmación conservado                                                    |
| `rsv_status`                             | `TEXT NOT NULL`, solo `confirmed` o `cancelled`                                                                        |
| `rsv_credits_spent`                      | `INTEGER NOT NULL`, no negativo; consumo histórico                                                                     |
| `rsv_cancelled_at`                       | `TIMESTAMPTZ` anulable, finito cuando existe; obligatorio al cancelar                                                  |
| `rsv_cancellation_origin`                | `TEXT` anulable, obligatorio al cancelar; dominio en 5.3.12                                                            |
| `rsv_usr_cancelled_by_id`                | `BIGINT` anulable, FK a `users.usr_id`; obligatorio para origen humano y ausente para automático                       |
| `rsv_cancellation_reason`                | `TEXT` anulable, no blanco si se informa; no se exige un nuevo comentario obligatorio                                  |

Se conservan las 13 columnas. `rsv_est_historical_id` queda confirmado: se fija con el establecimiento del recurso al confirmar y se mantiene inmutable. No se recalcula desde el local actual del recurso ni se exige coincidencia permanente después de cambios posteriores válidos.

En las seis tablas del tercer bloque no se añaden valores por defecto, salvo la generación de PK. El backend informará publicación, cancelación, modalidad e instantes al crear o cambiar el recurso; una nueva reserva nace `confirmed`, nunca en un estado intermedio persistente. La creación de una ruta local nace `unpublished` y conserva origen y responsable local; no se deducen esos datos de valores omitidos.

#### 5.1.16. `merchandise_products`

Las nueve columnas de 4.1.16 se concretan así:

| Columnas                                                                       | Tipo físico, nulabilidad y valor por defecto                                       |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `mpr_id`                                                                       | PK identity, no nula                                                               |
| `mpr_publication_status`                                                       | `TEXT NOT NULL DEFAULT 'draft'`; dominio en 5.3.14                                 |
| `mpr_name`, `mpr_description`, `mpr_category`                                  | `TEXT` anulable; obligatorios al publicar                                          |
| `mpr_price_eur`                                                                | `NUMERIC(12,2)` anulable; positivo y finito si se informa; obligatorio al publicar |
| `mpr_sizes_description`, `mpr_colours_description`, `mpr_features_description` | `TEXT` opcional, sin variantes comerciales                                         |

Todos los textos informados deberán contener caracteres no blancos. La omisión de datos en un borrador se representa con `NULL`; no se sustituyen por cadenas vacías ni precios cero. El backend validará que el precio sea representable con dos decimales antes de almacenarlo, sin aceptar un redondeo de entrada como sustituto de esa validación. Su presentación mantiene euros e IVA incluido conforme a R11, sin cálculo fiscal nuevo. Solo el estado tiene valor por defecto.

#### 5.1.17. `files`

| Columnas de 4.1.17                            | Concreción física confirmada                                                                          |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `fil_id`                                      | PK identity, no nula                                                                                  |
| `fil_file_kind`                               | `TEXT NOT NULL`, dominio `image`/`gpx`                                                                |
| `fil_storage_locator`                         | `TEXT NOT NULL UNIQUE`, identificador interno, opaco y no blanco; nunca URL pública de acceso directo |
| `fil_original_name`, `fil_mime_type`          | `TEXT NOT NULL`, no blancos; metadatos registrados por el backend                                     |
| `fil_size_bytes`                              | `BIGINT NOT NULL`, mayor o igual a cero                                                               |
| `fil_width`, `fil_height`                     | `INTEGER` anulable, cada dimensión informada mayor que cero                                           |
| `fil_thumbnail_storage_locator`               | `TEXT` anulable y único cuando se informa                                                             |
| `fil_thumbnail_size_bytes`                    | `BIGINT` anulable, de 1 a 4 194 304 bytes cuando se informa                                           |
| `fil_thumbnail_width`, `fil_thumbnail_height` | `INTEGER` anulables, de 1 a 640 px cuando se informan                                                 |

Los cuatro campos de miniatura son todos nulos para imágenes anteriores y GPX, o todos informados para imágenes optimizadas. En las filas optimizadas, `fil_mime_type` es `image/webp`, el tamaño principal está entre 1 y 4 194 304 bytes y sus dos dimensiones están entre 1 y 1920 px. Los localizadores de la pareja comparten un prefijo generado por el backend y usan sufijos distintos para cada variante. PostgreSQL comprueba consistencia de la fila y el backend valida los bytes. Los formatos y los límites de carga están definidos en [API-B11](api/b11_archivos_e_imagenes.md).

#### 5.1.18. `operation_records`

Las 19 columnas de 4.1.18 mantienen sus tipos lógicos:

| Columnas                                                                                                                                   | Tipo físico y condición                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `orc_id`                                                                                                                                   | PK identity, no nula                                                              |
| `orc_occurred_at`                                                                                                                          | `TIMESTAMPTZ NOT NULL`, finito; instante fiable asignado al hecho                 |
| `orc_operation_type`, `orc_origin`                                                                                                         | `TEXT NOT NULL`; origen `human`/`system` y los 15 códigos confirmados de 5.3.16   |
| `orc_usr_responsible_id`                                                                                                                   | `BIGINT` anulable, FK a `users.usr_id`; obligatorio si origen humano              |
| `orc_system_origin`                                                                                                                        | `TEXT` anulable; identificador interno no blanco obligatorio si origen automático |
| `orc_usr_id`, `orc_mbr_id`, `orc_est_id`, `orc_rte_id`, `orc_evt_id`, `orc_ord_id`, `orc_pbl_id`, `orc_mpr_id`, `orc_rsv_id`, `orc_cmv_id` | `BIGINT` anulable, FK a la PK de su recurso; exactamente una informada            |
| `orc_change_summary`                                                                                                                       | `TEXT` anulable; resumen mínimo cuando sea necesario                              |
| `orc_previous_values`, `orc_new_values`                                                                                                    | `JSONB` anulable; objetos con campos modificados necesarios, según 5.3.16         |

No se fijan valores por defecto, salvo la identidad. La ausencia de valor anterior al crear o de valor nuevo al retirar una asociación no equivale a omitir indebidamente un cambio: la necesidad de cada dato se define por operación. `orc_change_summary` conserva `TEXT`; los dos campos de valores anteriores/nuevos quedan confirmados como `JSONB`. La ausencia se representa con `NULL` SQL cuando no haga falta conservar el dato, sin exigir ambos objetos en todas las operaciones.

#### 5.1.19. `establishment_images`

`esi_id` será PK identity; `esi_est_id` y `esi_fil_id`, `BIGINT NOT NULL`, FK a `establishments.est_id` y `files.fil_id`; `esi_is_primary`, `BOOLEAN NOT NULL`; y `esi_sort_order`, `INTEGER NOT NULL`. Se aplican las reglas uniformes de 5.3.17.

#### 5.1.20. `route_images`

`rti_id` será PK identity; `rti_rte_id` y `rti_fil_id`, `BIGINT NOT NULL`, FK a `routes.rte_id` y `files.fil_id`; `rti_is_primary`, `BOOLEAN NOT NULL`; y `rti_sort_order`, `INTEGER NOT NULL`. Se aplican las reglas uniformes de 5.3.17; el GPX continúa en su FK propia de `routes`.

#### 5.1.21. `event_images`

`evi_id` será PK identity; `evi_evt_id` y `evi_fil_id`, `BIGINT NOT NULL`, FK a `events.evt_id` y `files.fil_id`; `evi_is_primary`, `BOOLEAN NOT NULL`; y `evi_sort_order`, `INTEGER NOT NULL`. Se aplican las reglas uniformes de 5.3.17.

#### 5.1.22. `organized_ride_images`

`ori_id` será PK identity; `ori_ord_id` y `ori_fil_id`, `BIGINT NOT NULL`, FK a `organized_rides.ord_id` y `files.fil_id`; `ori_is_primary`, `BOOLEAN NOT NULL`; y `ori_sort_order`, `INTEGER NOT NULL`. Se aplican las reglas uniformes de 5.3.17.

#### 5.1.23. `merchandise_product_images`

`mpi_id` será PK identity; `mpi_mpr_id` y `mpi_fil_id`, `BIGINT NOT NULL`, FK a `merchandise_products.mpr_id` y `files.fil_id`; `mpi_is_primary`, `BOOLEAN NOT NULL`; y `mpi_sort_order`, `INTEGER NOT NULL`. Se aplican 5.3.17 y la obligación transaccional de principal válida para productos publicados de 5.4.12.

En las cinco asociaciones no se fijan valores por defecto salvo identidad: principal y orden se informan expresamente. Cada tabla conserva sus cinco columnas y una PK propia. La reutilización de un archivo se representa mediante varias asociaciones, sin duplicar sus bytes ni imponer una unicidad global del archivo.

### 5.2. Tipos de datos y convenciones generales

- Se utiliza PostgreSQL como SGBD relacional. `BIGINT`, `BOOLEAN`, `INTEGER`, `DATE` y `TIMESTAMPTZ` conservan el significado acordado en el modelo lógico.
- Las cadenas se representan con `TEXT`, sin límites arbitrarios de longitud. Los conjuntos cerrados se expresan con `TEXT` y restricciones `CHECK`, sin tipos `ENUM` propios de PostgreSQL ni nuevas tablas de catálogo.
- Los textos obligatorios combinan `NOT NULL` y un `CHECK` de presencia de al menos un carácter no blanco; se rechazan cadenas vacías o compuestas solo por blancos. Los textos opcionales del esquema admiten `NULL`, pero, si se informan, deberán contener al menos un carácter no blanco. Esta regla no supone recortar ni transformar una contraseña antes de obtener su hash.
- `DATE` representa calendario; `TIMESTAMPTZ`, instantes. Se mantiene la referencia UTC y se utiliza explícitamente `Europe/Madrid` para el calendario de membresías y los cambios de mes. No se deduce el mes local de la configuración accidental de una conexión. Las fechas e instantes del bloque deben ser finitos.
- `NUMERIC(12,2)` queda adoptado para los cuatro importes monetarios históricos de `membership_requests`: tarifas total y mensual e importes estimado y confirmado. Se utiliza también para el precio de merchandising de 5.1.16; no se aplica a créditos. El tipo y sus límites físicos están materializados y disponen de pruebas SQL; I04.2–I04.3 verifican localmente el cálculo de membresías. La precisión es un límite técnico, no un nuevo límite funcional aprobado. Los importes presentes serán finitos y no negativos; las tarifas serán positivas y se excluirá expresamente `NaN`.
- Los créditos se almacenan como `INTEGER`, sin decimales. El backend rechazará entradas fraccionarias antes de su conversión, sin confundirlas con el redondeo del cálculo proporcional automático. Comprobará también el rango representable al calcular saldos; un desbordamiento deberá rechazar y revertir la operación, no truncar ni modificar parcialmente los datos.

El backend calculará los importes con aritmética decimal y redondeará solo el resultado final a dos decimales, conforme al alcance. El almacenamiento con escala dos puede redondear entradas con más decimales y no demuestra que el algoritmo haya evitado redondeos intermedios. El tratamiento y los límites físicos se contrastarán con la [documentación de `NUMERIC`](https://www.postgresql.org/docs/current/datatype-numeric.html).

### 5.3. Restricciones, índices y unicidad

Los mecanismos declarativos siguientes están materializados para las 23 tablas. El catálogo, las restricciones y los permisos se han contrastado en I00.2; las pruebas SQL no sustituyen los servicios de 5.4. Un `CHECK` que produzca `NULL` no rechaza una fila: las condiciones de presencia utilizan comprobaciones explícitas de nulidad, conforme a la [documentación de restricciones](https://www.postgresql.org/docs/18/ddl-constraints.html).

#### 5.3.1. Identidad, correo y asignación administrativa

El correo tendrá un índice único funcional sobre `lower(btrim(usr_email))`. No se sustituye por una comprobación previa de disponibilidad en el backend ni se añade una segunda unicidad sensible a mayúsculas como garantía equivalente. El índice resuelve también el conflicto entre registros o cambios de correo concurrentes.

El backend eliminará blancos exteriores antes de almacenar el correo, validará su formato y utilizará la misma expresión de comparación para registro, cambio de correo e inicio de sesión. PostgreSQL exigirá almacenamiento sin espacios exteriores y rechazará blancos al principio o al final, incluidos tabuladores y saltos de línea; esta validación de fila complementa `btrim`, cuyo recorte por defecto se refiere al espacio ordinario. No se aplican equivalencias específicas de proveedores de correo. El cotejamiento del entorno y los casos Unicode deberán comprobarse al preparar la instancia. Referencia: [índices sobre expresiones](https://www.postgresql.org/docs/current/indexes-expressional.html).

El rol admite `NULL` o exactamente `establishment_manager` y `general_administrator`. No se almacenan etiquetas traducidas ni cadenas vacías. La asignación de establecimiento se someterá a la implicación de fila `usr_est_managed_id IS NULL OR usr_administrative_role IS NOT DISTINCT FROM 'establishment_manager'`, de forma que un rol nulo no permita una asignación por la semántica de `NULL` de los `CHECK`.

Un gestor puede quedar temporalmente sin establecimiento. La comprobación de que tiene uno asignado para ejercer gestión corresponde al backend; no se impone una obligatoriedad incondicional de la FK para todo gestor. Ni la ausencia de rol ni el rol de administrador general asignan un establecimiento automáticamente. No habrá unicidad sobre `usr_est_managed_id`.

#### 5.3.2. Membresías y solicitudes

Se documentan como restricciones de PostgreSQL:

- Unicidad de `memberships.mbr_usr_id`, además de su FK obligatoria.
- Dominio de `mrq_status`: únicamente `pending` y `confirmed`. No se añaden estados de rechazo, cancelación ni pago.
- Dominio común de `mrq_plan` y `mpe_plan`: `monthly`, `quarterly`, `semiannual` y `annual`; correspondencia de `mrq_plan_months` con 1, 3, 6 y 12, respectivamente, mediante `CHECK` de la fila. Es la garantía prevista para la excepción controlada a 3FN documentada en 4.5.3; su materialización y pruebas SQL locales están realizadas en I00.2.
- Índice único parcial sobre `mrq_usr_id` limitado a filas con `mrq_status = 'pending'`. Admite varias solicitudes confirmadas históricas del mismo usuario. La comprobación previa de CU-09 no sustituye al índice frente a concurrencia. Referencia: [índices únicos parciales](https://www.postgresql.org/docs/current/indexes-partial.html).
- Versiones de condiciones positivas. Si existe `mrq_accepted_version`, será positiva y no superior a `mrq_conditions_version`. La versión aceptada y `mrq_accepted_at` estarán ambos presentes o ambos ausentes.
- En estado `pending`, `mrq_confirmed_at`, `mrq_usr_confirmed_by_id` y `mrq_confirmed_amount_eur` estarán ausentes. En estado `confirmed`, estarán presentes junto con `mrq_accepted_version`, `mrq_accepted_at`, `mrq_reference_date` y `mrq_end_date`, y la versión aceptada coincidirá con la vigente.
- Si existe un instante de recálculo y la aceptación corresponde a la versión vigente, `mrq_accepted_at` no será anterior a `mrq_conditions_updated_at`. Una solicitud pendiente puede conservar una aceptación de versión anterior, sin quedar habilitada para confirmación.
- La confirmación no será anterior a la solicitud ni a la aceptación. Las fechas de calendario informadas serán finitas; un `mrq_end_date` informado estará en el primer día del mes y, cuando exista la referencia, será posterior a `mrq_reference_date`.
- Las tarifas históricas respetarán los tipos y signos de 5.2 y la coherencia entre duración, precio total y equivalente mensual de las modalidades acordadas. Los importes estimado y confirmado no tienen que coincidir: representan cálculos en momentos distintos.

La selección de las tarifas aprobadas, la referencia de calendario correcta, la vigencia mensual de la aceptación y la conservación de las condiciones confirmadas corresponden al flujo transaccional de 5.4. Ningún `CHECK` consultará otras tablas ni la fecha actual para simular estas garantías.

#### 5.3.3. Periodos y propuesta de exclusión temporal

**Estado del mecanismo:** ADOPTADO, MATERIALIZADO Y PROBADO LOCALMENTE EN I00.2. Se conserva el título del apartado para mantener las referencias de API-B03, sin modificar las reglas funcionales de membresía.

Se documentan las dos FK obligatorias, la unicidad de `mpe_mrq_id`, el dominio de `mpe_plan` y las restricciones de fechas de 5.1.4. Las fechas serán finitas; no se admitirán intervalos vacíos o con extremos invertidos.

Para impedir el solapamiento se adopta una restricción de exclusión mediante GiST que combine la igualdad de `mpe_mbr_id` con el operador de solapamiento `&&` sobre la expresión `daterange(mpe_start_date, mpe_end_date, '[)')`. La expresión se calcula a partir de las columnas existentes. Dos periodos de la misma membresía no podrán solaparse. El fin de uno puede coincidir con el inicio del siguiente porque el extremo superior es exclusivo. Periodos de membresías diferentes no se excluyen entre sí.

El mecanismo adoptado utiliza `btree_gist` para la comparación GiST de la clave `BIGINT`; no basta con que exista el tipo `daterange`. Antes de aplicar el DDL deberán comprobarse su disponibilidad efectiva y los privilegios necesarios en cada entorno nuevo. La extensión y la exclusión están materializadas localmente y en Neon, con catálogo remoto verificado según el registro de I06.5; las pruebas de comportamiento acreditan únicamente los casos ejecutados en `caferacer_test`, sin una verificación remota exhaustiva. Véanse [restricciones sobre rangos](https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT) y [`btree_gist`](https://www.postgresql.org/docs/current/btree-gist.html).

La exclusión no acredita que la solicitud esté confirmada ni que pertenezca al mismo usuario de la membresía; tampoco garantiza que toda membresía conserve al menos un periodo. Estas comprobaciones corresponden a 5.4. La política física de solapamientos de bloques de aparcamiento permanece fuera de este bloque.

#### 5.3.4. Conservación y acciones referenciales

Las 51 FK quedan cubiertas documentalmente con `ON DELETE NO ACTION` y `ON UPDATE NO ACTION`, como `NOT DEFERRABLE`, sin comprobación diferida por defecto. Se mantienen las 15 referencias de los dos primeros bloques y las 15 del tercero; el cuarto añade 11 de `operation_records` y diez de asociaciones de imágenes. Todas las relaciones están confirmadas, incluida la FK histórica de reservas. La semántica se apoya en la [documentación de referencias y diferimiento de PostgreSQL](https://www.postgresql.org/docs/current/sql-createtable.html).

Las PK representan identidad estable. Desactivar, retirar o cancelar no elimina datos. No se incorporan cascadas: una asociación auxiliar se elimina expresamente en una operación autorizada, sin borrar el contenido ni el archivo compartido. Las FK impiden eliminar una fila todavía referenciada, incluidos archivos desde las cinco asociaciones y desde `routes.rte_fil_gpx_id`. La conservación del histórico también se protege con permisos y operaciones de backend: que una fila no tenga referencias entrantes no autoriza su borrado ordinario.

El orden de creación y la migración inicial única quedan concretados en [AT-05](06_arquitectura.md#52-at-05--gestión-de-migraciones-postgresql-con-dbmate); su materialización en `public` y sus pruebas SQL locales están acreditadas en I00.2. No queda pendiente diseñar las FK de tablas todavía sin desarrollar. Cualquier necesidad futura de diferimiento deberá justificarse; no se confunde con las comprobaciones transaccionales adicionales entre filas ni se presupone para las referencias actuales. La eliminación de bytes externos y sus fallos no se resuelven con una FK, según 5.4.14.

#### 5.3.5. Establecimientos y servicios

Se exigirán `CHECK` de presencia para `est_trade_name`, `est_address` y `stp_name`, además de `NOT NULL`. Los textos opcionales de establecimientos y servicios cumplirán la regla de 5.2; no se fijan longitudes arbitrarias ni unicidad del correo de contacto de los locales. Su formato de contacto se validará en el backend cuando se informe.

Las coordenadas se someterán a comprobaciones de fila: ambas nulas o ambas presentes, latitud entre −90 y 90 y longitud entre −180 y 180, extremos incluidos y sin valores especiales. Los rangos no sustituyen al control conjunto de nulidad. `NUMERIC(9,6)` fija el almacenamiento; deberán probarse precisión, redondeo y límites, también con validación de entrada antes de convertir valores.

**DECISIÓN CONFIRMADA:** todo establecimiento activo tendrá ambas coordenadas. Se añade el `CHECK` condicional que exige su presencia cuando `est_active` es verdadero, junto con el control conjunto de nulidad y los rangos. Las columnas siguen siendo anulables para locales inactivos: no se convierte la obligación condicionada en `NOT NULL` global. El CHECK está materializado y probado en SQL; crear, activar o reactivar deberá respetarlo en los servicios de I03.5.

Para `service_types` se adopta el índice único funcional sobre `lower(btrim(stp_name))`, que impide denominaciones equivalentes por mayúsculas o espacios exteriores. La unicidad está materializada en I00.2; los nueve tipos y dieciocho servicios de la demostración están cargados sin cambiar sus restricciones. Su aplicación prevé recortar blancos exteriores en la carga, rechazar blancos exteriores residuales mediante validación de fila y verificar el cotejamiento y los casos Unicode, como en 5.3.1; no se colapsan espacios internos ni se inventan equivalencias de nombres.

Para consultar los servicios de un local se prevé un índice B-tree no único sobre `(esv_est_id, esv_id)`, que permite filtrar por establecimiento y recorrer sus servicios con un orden estable. No se convierte la disponibilidad en identidad ni se impide que dos servicios compartan tipo o nombre. No se duplicarán los índices de PK; otros índices de FK o filtros se justificarán con las consultas reales y sus planes durante la implementación.

#### 5.3.6. Titularidad y saldo de las cuentas

El XOR se expresará mediante la comprobación de fila `(cac_usr_id IS NOT NULL) <> (cac_est_id IS NOT NULL)`. Rechaza tanto la ausencia de titular como la presencia de ambos. Cada FK tendrá una unicidad independiente sobre sus valores informados; se conserva la semántica ordinaria de `UNIQUE`, que admite varios `NULL`, sin `NULLS NOT DISTINCT`. Así pueden coexistir varias cuentas personales y promocionales, sin repetir un mismo titular. Referencia: [índices únicos de PostgreSQL](https://www.postgresql.org/docs/current/indexes-unique.html).

`cac_balance` combinará `NOT NULL`, valor por defecto cero y `CHECK` de saldo mayor o igual a cero. El XOR y las unicidades garantizan un titular por fila y como máximo una cuenta por titular; no garantizan que todo usuario o establecimiento tenga una. Esa existencia obligatoria y la consistencia entre saldo e historial corresponden a 5.4.2 y 5.4.3.

#### 5.3.7. Operaciones, origen y referencias de movimientos

Los tipos funcionales de R04 y la siguiente codificación técnica quedan confirmados. Se utilizará `TEXT + CHECK`, sin añadir operaciones ni tipos `ENUM`:

| Operación confirmada      | Código interno confirmado | Sentido permitido                      |
| ------------------------- | ------------------------- | -------------------------------------- |
| Asignación por membresía  | `membership_allocation`   | `credit`                               |
| Incremento administrativo | `admin_increase`          | `credit`                               |
| Reducción administrativa  | `admin_decrease`          | `debit`                                |
| Transferencia promocional | `promotional_transfer`    | `debit` o `credit`, uno en cada cuenta |
| Consumo de reserva        | `reservation_consumption` | `debit`                                |
| Devolución de reserva     | `reservation_refund`      | `credit`                               |

`cmv_direction` tendrá el dominio `credit`/`debit`; un `CHECK` relacionará tipo y sentido conforme a esta tabla. `cmv_amount` será estrictamente positivo y `cmv_balance_after`, no negativo. `cmv_concept` será texto libre obligatorio no blanco, no un catálogo nuevo. Ningún `CHECK` de fila deduce el saldo anterior de otros movimientos ni acredita que el saldo resultante esté bien calculado.

Para `cmv_origin` queda confirmado el dominio `human`/`system`: `human` exige `cmv_usr_responsible_id` no nulo y `system` exige su ausencia. Los ajustes administrativos y las transferencias promocionales tendrán origen humano y conservarán al responsable. Las demás operaciones registrarán el origen efectivo del flujo, incluida la automatización cuando proceda; no se presupone que toda devolución sea humana. La FK acredita existencia del usuario, no su rol o permiso, que se comprobará al ejecutar la operación. Un cambio posterior de rol no invalida el histórico.

`cmv_reason_type` y `cmv_comment` serán obligatorios y no blancos para `admin_increase` y `admin_decrease`, tanto en cuentas personales como promocionales. En los otros tipos no se vuelven obligatorios; si se informan, se aplica la validación de presencia de 5.2. **DECISIÓN CONFIRMADA:** el dominio de motivos será `correction`, `promotion` y `other`, mediante `TEXT + CHECK` para cualquier motivo informado, sin otra tabla. Se mantiene el comentario obligatorio en ambos ajustes y la confirmación expresa del administrador antes de ejecutarlos: revisa y confirma en la interfaz y el POST definitivo, recibido y validado por el backend, constituye la confirmación necesaria según [API-129](api/b04_sistema_de_creditos.md#api-129--confirmación-y-respuesta-de-ajustes). No se requiere otro endpoint, propiedad adicional ni protocolo de confirmación independiente.

La nulabilidad condicionada se concretará mediante `CHECK` con presencia y ausencia explícitas:

| Tipo confirmado                    | Referencias y datos obligatorios                                      | Referencias que deben quedar nulas                                    |
| ---------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `membership_allocation`            | `cmv_mpe_id`, `cmv_allocation_month`                                  | Reserva, consumo original e identificador de transferencia            |
| `admin_increase`, `admin_decrease` | Motivo, comentario y responsable humano                               | Reserva, consumo original, transferencia, periodo y mes de asignación |
| `promotional_transfer`             | `cmv_transfer_operation_id` y responsable humano en ambos movimientos | Reserva, consumo original, periodo y mes de asignación                |
| `reservation_consumption`          | `cmv_rsv_id`                                                          | Consumo original, transferencia, periodo y mes de asignación          |
| `reservation_refund`               | `cmv_rsv_id`, `cmv_cmv_original_consumption_id`                       | Transferencia, periodo y mes de asignación                            |

La FK autorreferente de devolución no podrá apuntar al propio `cmv_id`. El mes de asignación será una fecha finita situada en el día 1 de un mes natural, con calendario `Europe/Madrid`; es el mes cubierto, no necesariamente el de `cmv_occurred_at`. Todas las condiciones de presencia se expresarán evitando que un resultado `NULL` permita aceptar combinaciones incompletas.

Comprobar que el consumo original es realmente de consumo, que corresponde a la misma reserva y cuenta y que tiene la misma cantidad exige leer otras filas. Lo mismo ocurre con la titularidad del periodo, la cobertura mensual y el tipo de titular de las dos cuentas de una transferencia. Son invariantes transaccionales de 5.4, no garantías obtenidas por estos `CHECK` ni por una FK aislada.

#### 5.3.8. Identificador de transferencia e índices de movimientos

Se adopta `cmv_transfer_operation_id` con el tipo nativo **`UUID`**, generado como UUID v4. Se sustituye la anterior propuesta textual en el inventario lógico, el diseño físico y únicamente en la celda del tipo del diagrama relacional. Sigue siendo un identificador común, no una FK ni una nueva tabla.

**Actualización confirmada por [API-135](api/b04_sistema_de_creditos.md#api-135--idempotencia-mediante-uuid-v4-reutilizable):** el frontend genera un UUID v4 para cada intención nueva de transferencia, lo envía y lo conserva para recuperar o reintentar esa misma intención. El backend valida el identificador y utiliza el mismo valor en ambos movimientos. Se sustituye la generación interna anterior mediante `gen_random_uuid()`; no se define un valor por defecto por fila ni se añaden tablas o columnas. El cliente propone únicamente la identidad y no determina permisos, saldos ni movimientos confirmados.

El tipo nativo valida la representación de un UUID, pero admite distintas versiones. Se conserva la comprobación prevista de versión 4 y variante RFC cuando la columna esté informada, además del control de presencia por tipo de operación; la expresión concreta compatible con la versión de PostgreSQL elegida se materializará y probará al implementar. Recibir el identificador desde el cliente no sustituye esa validación ni las comprobaciones de equivalencia y autorización. Referencia: [tipo UUID](https://www.postgresql.org/docs/current/datatype-uuid.html).

Se prevén los siguientes índices B-tree, además de la PK:

| Finalidad                        | Columnas y condición                                                                        | Garantía o límite                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Historial de cuenta              | `(cmv_cac_id, cmv_occurred_at DESC, cmv_id DESC)`, no único                                 | Consulta por cuenta y orden estable ante instantes iguales; no demuestra por sí solo el orden de aplicación de saldos |
| Acumulado de asignaciones        | `(cmv_cac_id, cmv_allocation_month)`, no único, limitado a `membership_allocation`          | Facilita sumar los abonos del mes; permite varios abonos legítimos                                                    |
| Consumo ordinario por reserva    | Único sobre `cmv_rsv_id`, limitado a `reservation_consumption`                              | Como máximo un consumo por reserva                                                                                    |
| Devolución ordinaria por reserva | Único sobre `cmv_rsv_id`, limitado a `reservation_refund`                                   | Como máximo una devolución por reserva                                                                                |
| Devolución del consumo original  | Único sobre `cmv_cmv_original_consumption_id`, limitado a `reservation_refund`              | Un consumo no puede devolverse dos veces                                                                              |
| Pareja de transferencia          | Único sobre `(cmv_transfer_operation_id, cmv_direction)`, limitado a `promotional_transfer` | Como máximo un cargo y un abono por identificador; la presencia del identificador se exige en 5.3.7                   |

No habrá unicidad de asignación por usuario–mes, cuenta–mes ni periodo–mes. Los índices únicos parciales de reserva y transferencia no garantizan existencia de movimientos, titularidad, igualdad de importes ni confirmación conjunta. La pareja de transferencia requiere exactamente dos filas coherentes al finalizar la operación. Los recorridos y filtros se contrastarán con consultas y planes reales; no se duplican índices ya cubiertos por sus columnas iniciales. Véanse [índices parciales](https://www.postgresql.org/docs/current/indexes-partial.html) e [índices multicolumna](https://www.postgresql.org/docs/current/indexes-multicolumn.html).

#### 5.3.9. Rutas y puntos: dominios, orden y responsabilidad

Los dominios físicos con `TEXT + CHECK` serán `easy`, `medium`, `difficult` para fácil, media y difícil; `circular`, `linear` para circular y lineal; y `unpublished`, `published`, `withdrawn` para no publicada, publicada y retirada. Estos códigos representan únicamente las situaciones funcionales existentes. `rte_name` será no blanco; las descripciones, zona y duración conservan la opcionalidad de 4.1.10. Distancia y porcentaje informados serán finitos, con las comprobaciones de 5.1.10.

La implicación de fila exigirá que un `rte_est_responsible_id` informado tenga `rte_est_origin_id` no nulo e igual. `NULL` en responsable identifica gestión central. Publicación `published` o `withdrawn` exige responsable nulo, pero un responsable nulo también es válido en `unpublished` para rutas centrales. El `CHECK` no demuestra que nunca se revierta una transferencia: las transiciones se protegen en 5.4.6. La FK GPX acredita existencia del archivo, no su tipo ni permiso de descarga, y no tendrá unicidad inversa.

`rpt_point_role` tendrá los valores `departure`, `intermediate` y `arrival`. Se prevé unicidad sobre `(rpt_rte_id, rpt_sort_order)` y dos índices únicos parciales sobre `rpt_rte_id`, uno para `departure` y otro para `arrival`. El primero también permite recuperar los puntos por orden. Los índices garantizan posición no repetida y como máximo un extremo de cada función, no su existencia ni que ocupen los extremos del orden. No se exige unicidad de coordenadas ni establecimiento; salida y llegada pueden compartir ubicación en una ruta circular. Las coordenadas propias no se actualizan automáticamente cuando cambia el local asociado.

#### 5.3.10. Modalidades, publicación y calendario de actividades

`evt_access_mode` tendrá los códigos `informational`, `registered_users` y `active_members`, correspondientes a informativo, reservable por registrados y reservable por miembros activos. `evt_publication_status` y `ord_publication_status` utilizarán `unpublished`, `published` y `withdrawn`, sin añadir estados funcionales. La cancelación es un `BOOLEAN` independiente: no se impone una equivalencia entre estar cancelado y retirado ni se borra la publicación histórica al cancelar.

En eventos se comprobará expresamente:

- `informational`: capacidad, coste y ambos instantes de inscripción nulos.
- `registered_users` o `active_members`: los cuatro campos presentes; capacidad mayor que cero, coste entero mayor o igual a cero e inicio de inscripción anterior a su fin, con cierre menor o igual que `evt_starts_at`.
- En todas las modalidades: título y descripción no blancos e inicio de celebración anterior a finalización prevista, con instantes finitos.

En salidas son incondicionales la capacidad positiva, el coste entero no negativo, el inicio de inscripción anterior a su fin, cierre menor o igual que `ord_starts_at` e inicio de celebración anterior a finalización prevista. Título y punto de encuentro son no blancos; descripciones y condiciones opcionales conservan la regla de presencia de 5.2. Todas requieren una ruta existente, y su recorrido completo se valida entre filas. No se deriva la duración del recorrido de la duración de la actividad.

**DECISIÓN CONFIRMADA:** las inscripciones utilizan inicio inclusivo y cierre exclusivo, `[registration_starts_at, registration_ends_at)`. En el inicio exacto se admiten y en el cierre exacto se rechazan. La apertura se valida en la transacción con un instante fiable, no mediante `CHECK` con la fecha actual. Se confirma la coherencia de fila `registration_starts_at < registration_ends_at <= starts_at`: el cierre puede coincidir con el inicio de la actividad, pero no ser posterior. Las comparaciones se materializarán mediante `CHECK` en eventos reservables y salidas; los campos de inscripción siguen ausentes en informativos. Esta regla no se aplica a bloques de aparcamiento, que conservan sus condiciones propias. Esto es independiente de los plazos de cancelación ya confirmados.

#### 5.3.11. Exclusión temporal de aparcamiento

La estrategia física prevista combina en una exclusión GiST la igualdad de `pbl_est_id` y el solapamiento `&&` de `tstzrange(pbl_starts_at, pbl_ends_at, '[)')`, limitada a filas con `pbl_cancelled = FALSE`. La igualdad GiST de la FK `BIGINT` depende de `btree_gist`. Se utiliza una expresión de intervalo; no se añade una columna ni un estado.

Con inicio inclusivo y fin exclusivo, dos bloques consecutivos pueden coexistir. Los bloques cancelados quedan fuera de la exclusión y permiten reutilizar su franja, conservando sus reservas e historial. El control cubre inserciones y cambios de establecimiento, extremos o cancelación que pudieran producir solapamientos. No depende de la hora actual: finalizar una franja no convierte por sí solo el bloque en cancelado.

La exclusión expresa una regla entre bloques y resuelve conflictos concurrentes de solapamiento, pero no el aforo de un bloque ni la cancelación conjunta de sus reservas. Su materialización y pruebas locales se han realizado en I00.2; Neon tiene `btree_gist` 1.8 instalado y el catálogo verificado, sin pruebas remotas exhaustivas de comportamiento. En otros entornos no se presupone instalada la extensión y deberán repetirse las comprobaciones pertinentes. Referencias: [exclusiones condicionadas](https://www.postgresql.org/docs/current/sql-createtable.html) y [`btree_gist`](https://www.postgresql.org/docs/current/btree-gist.html).

#### 5.3.12. Reserva única, cancelación y referencia histórica

El XOR exigirá exactamente una referencia no nula entre `rsv_evt_id`, `rsv_ord_id` y `rsv_pbl_id`; no basta con exigir que alguna exista. Las tres FK se mantienen separadas y anulables. Se comprobarán `rsv_status` en `confirmed`/`cancelled`, consumo entero no negativo y la siguiente coherencia de fila:

- `confirmed`: instante de confirmación presente y campos de cancelación ausentes, incluido motivo.
- `cancelled`: confirmación conservada, instante y origen de cancelación presentes; cancelación no anterior a confirmación y motivo opcional no blanco si se informa.
- Origen `user`: cancelación voluntaria, responsable presente e igual al titular. Origen `administrative`: cancelación individual por gestor o administrador, con responsable presente. Orígenes `resource_cancellation` y `account_deactivation`: efectos automáticos de las operaciones confirmadas, sin responsable individual en esta FK; el actor de la operación principal se conserva en su trazabilidad administrativa.

Estos cuatro códigos de origen se representan con `TEXT + CHECK` y corresponden a los flujos ya documentados; no crean nuevas vías de cancelación. La presencia se comprueba con condiciones explícitas de nulidad. Permisos, plazos, causa real y transición desde `confirmed` requieren la transacción; conservar una FK humana no exige que ese usuario mantenga su rol en el futuro.

Habrá tres índices únicos parciales separados: `(rsv_usr_id, rsv_evt_id)`, `(rsv_usr_id, rsv_ord_id)` y `(rsv_usr_id, rsv_pbl_id)`, cada uno limitado a `rsv_status = 'confirmed'` y a su FK de recurso no nula. Impiden dos confirmadas equivalentes, también ante solicitudes simultáneas; las canceladas quedan fuera, conservan su identidad y permiten una nueva reserva válida. Los índices no prueban aforo, membresía, modalidad reservable, consumo ni titularidad histórica.

La FK confirmada `rsv_est_historical_id` garantiza existencia del establecimiento, no su coincidencia con el recurso al confirmar ni su inmutabilidad posterior. Ambas condiciones se protegerán transaccionalmente; no se exige igualdad permanente con un recurso que pueda cambiar válidamente después. Se eliminan su marca de propuesta y el trazo discontinuo del diagrama.

#### 5.3.13. Índices de consulta del tercer bloque

Además de PK e índices de integridad anteriores, se prevén índices B-tree no únicos:

| Consulta                                                                  | Columnas previstas                                                                                                                                               |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo de rutas                                                         | `(rte_publication_status, rte_id)`                                                                                                                               |
| Rutas de gestión local y procedencia                                      | `(rte_est_responsible_id, rte_id)` y `(rte_est_origin_id, rte_id)`, para referencias informadas                                                                  |
| Actividades y bloques del establecimiento                                 | `(evt_est_id, evt_starts_at, evt_id)`, `(ord_est_id, ord_starts_at, ord_id)` y `(pbl_est_id, pbl_starts_at, pbl_id)`                                             |
| Salidas asociadas a una ruta y protección del recorrido                   | `(ord_rte_id, ord_id)`                                                                                                                                           |
| Historial de reservas del usuario                                         | `(rsv_usr_id, rsv_confirmed_at DESC, rsv_id DESC)`                                                                                                               |
| Reservas de un recurso, recuento de confirmadas y cancelaciones conjuntas | Un índice por FK: `(rsv_evt_id, rsv_status, rsv_id)`, `(rsv_ord_id, rsv_status, rsv_id)` y `(rsv_pbl_id, rsv_status, rsv_id)`, limitado cada uno a su FK no nula |

Los índices de usuario–recurso no sustituyen a los que empiezan por recurso para contar reservas de todos los usuarios. Los puntos se consultan mediante la unicidad ruta–orden, sin duplicar ese índice. La FK histórica confirmada permite consultas por establecimiento; los permisos y la utilidad de un índice específico se concretarán con las consultas reales, sin deducir autorización de la FK. Los filtros públicos y la utilidad de índices adicionales se comprobarán con consultas y planes reales; no se crean índices especulativos de cada combinación. Capacidad disponible, plazas restantes y bloqueo del recorrido son valores derivados, no columnas nuevas.

#### 5.3.14. Productos y catálogo público

`mpr_publication_status` combinará `NOT NULL`, estado inicial `draft` y `CHECK` sobre `draft`, `published` y `withdrawn`. `mpr_category`, cuando esté informada, admitirá únicamente `clothing`, `accessories`, `complements` y `other`, mediante `TEXT + CHECK`. Los textos presentes serán no blancos. `mpr_price_eur` informado será finito y estrictamente positivo; se excluye `NaN`. Un `CHECK` de fila exigirá nombre, descripción, categoría y precio presentes y válidos cuando el estado sea `published`. Los campos siguen siendo físicamente anulables para admitir borradores incompletos; al retirar no se borran sus valores.

La principal válida pertenece a `merchandise_product_images` y debe apuntar a una imagen admitida: su existencia no se garantiza con ese `CHECK`. La publicación y cualquier edición de producto o asociaciones que pueda invalidarla se coordinan en 5.4.12. Tallas, colores y características conservan su carácter descriptivo; no se crean existencias, variantes, pedidos ni pagos.

Se prevé un B-tree parcial sobre `(mpr_category, mpr_id)` limitado a `published`, útil para el catálogo y su filtro de categoría. La búsqueda por nombre será parametrizada y limitada a productos publicados; para los seis a ocho productos previstos en la demostración puede resolverse recorriendo ese conjunto reducido. No se presupone que un índice B-tree sobre `lower(mpr_name)` acelere una búsqueda por fragmento contenido. Antes de añadir un índice específico se fijará la consulta y se medirá su plan; no se incorporan inicialmente trigramas, búsqueda avanzada ni índices por características descriptivas. El índice parcial previsto también se contrastará con el volumen real.

#### 5.3.15. Metadatos, localización y validación de archivos

PostgreSQL exigirá dominio `image`/`gpx`, presencia de los textos obligatorios, tamaño no negativo y dimensiones positivas cuando existan. Estos controles no demuestran contenido real, MIME correcto, inocuidad del nombre original ni existencia de los bytes. La reutilización se representa desde las asociaciones o la FK GPX, conservando un registro común de metadatos.

**DECISIÓN CONFIRMADA:** los archivos físicos se conservan fuera de PostgreSQL mediante almacenamiento privado. `fil_storage_locator` guarda un identificador interno, opaco y único, generado por el backend e independiente del nombre original; no es una URL pública de acceso directo. Se adopta `UNIQUE` junto a `NOT NULL` y la presencia de texto no blanco. La reutilización enlaza el mismo `fil_id`, sin duplicar el objeto ni sus metadatos. Opacidad, generación segura y acceso privado requieren el mecanismo de almacenamiento y backend; la unicidad no prueba por sí sola que los bytes existan o estén protegidos.

El proveedor es Vercel Blob privado según [AT-10](06_arquitectura.md#71-at-10--almacenamiento-privado-mediante-vercel-blob), con separación de entornos conforme a AT-18. En las imágenes optimizadas, el mismo `fil_id` registra la pareja definida en 5.1.17. Los metadatos se obtienen de las salidas procesadas y la fila se confirma tras almacenar los dos objetos. La entrega conserva la asociación contextual de API-B11.

El backend registrará metadatos tras verificar los bytes: formato real mediante parser/decodificador, MIME coherente, tamaño y dimensiones cuando proceda. El nombre original será información de presentación, nunca una ruta ejecutable; se tratarán de forma segura nombres, rutas y salida HTML. API-260/API-261 definen formatos, límites y validación; las bibliotecas y la comprobación de límites efectivos dependen del entorno. Para GPX se validará el documento con un parser configurado de forma segura, sin resolución de entidades externas. Referencia: [validación y almacenamiento de cargas de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

La descarga GPX se entregará mediante el backend desde una ruta o salida autorizada, comprobando identidad, cuenta activa y permiso sobre ese contenido antes de acceder al objeto privado. Se exige membresía vigente en acceso ordinario y desde salidas; solo la revisión directa por administrador general de API-183 queda exenta. Conocer `fil_id`, el localizador o una URL directa no permite omitir esas comprobaciones. La entrega concreta y su integración con el almacenamiento se probarán al implementar.

#### 5.3.16. Registro común: origen, recurso y cambios mínimos

El origen será `human` o `system`, mediante `TEXT + CHECK`. `human` exige `orc_usr_responsible_id` presente y `orc_system_origin` nulo; `system` exige el responsable nulo e identificación interna del sistema presente y no blanca. El backend fija el origen efectivo y valida la identidad o proceso autorizado; el cliente no decide su propia atribución. No se exige que el actor histórico conserve su rol actual.

El XOR contará únicamente las diez FK principales de 5.1.18 y exigirá exactamente una no nula. `orc_usr_responsible_id` queda fuera: una actuación sobre una cuenta puede informar simultáneamente usuario responsable y usuario afectado. Se mantienen FK específicas, sin recurso polimórfico, tabla nueva ni duplicación del tipo de recurso en otra columna.

**DECISIÓN CONFIRMADA:** dominio cerrado de `orc_operation_type` con exactamente los 15 códigos siguientes y la misma correspondencia con la FK principal. Representan las operaciones existentes:

| Código o códigos                                             | Recurso principal compatible                                                                                               |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `create`, `update`                                           | Establecimiento, ruta, evento, salida, bloque o producto, según la gestión autorizada; incluye cambios de sus asociaciones |
| `activate`, `deactivate`                                     | Usuario o establecimiento                                                                                                  |
| `set_role`, `clear_role`, `set_manager`, `clear_manager`     | Usuario afectado                                                                                                           |
| `confirm_membership`                                         | Membresía confirmada o renovada                                                                                            |
| `publish`, `withdraw`                                        | Ruta, evento, salida o producto                                                                                            |
| `cancel`                                                     | Evento, salida, bloque o reserva, según sea operación completa o individual                                                |
| `credit_increase`, `credit_decrease`, `promotional_transfer` | Movimiento de créditos principal                                                                                           |

El catálogo se implementará con `TEXT + CHECK`; la correspondencia de código y FK puede comprobarse en la fila. Que `orc_cmv_id` sea un cargo al establecimiento, que exista una pareja de transferencia o que una cuenta haya sido realmente desactivada requiere consultar los datos funcionales. Los 15 códigos y su correspondencia quedan aprobados; el estado local de implementación de la auditoría y sus límites se recogen en [5.4.13](#5413-auditoría-única-permisos-e-inmutabilidad).

`orc_change_summary` permanece como `TEXT` opcional, sin límite arbitrario de longitud. `orc_previous_values` y `orc_new_values` se almacenarán como `JSONB` opcional, cada uno con un objeto que incluya únicamente los campos modificados que sea necesario conservar. Si tipo, FK e históricos ya explican el resultado, no se duplican sus datos. Al crear puede faltar el valor anterior y al eliminar una asociación, el nuevo; la ausencia se expresa con `NULL` SQL, no con un valor JSON `null` en la raíz.

PostgreSQL comprobará, para cada campo informado, `jsonb_typeof(...) = 'object'`. Esto rechaza arrays, escalares y JSON `null` como documento raíz; permite ausencia SQL. No demuestra que las claves sean necesarias, que correspondan a campos realmente modificados ni que estén libres de información sensible. Un `null` dentro de un objeto puede representar el valor de un campo modificado; no se confunde con la ausencia del documento completo. Referencia: [funciones y forma de valores JSONB](https://www.postgresql.org/docs/current/functions-json.html).

El backend aplicará un **mecanismo común de auditoría** a todos los servicios: determinar el contexto autorizado y principal, seleccionar los cambios necesarios, construir los objetos anterior/nuevo, aplicar la política común de minimización e insertar una sola auditoría en la misma transacción. Las entidades utilizan ese mecanismo transversal, sin implementaciones de auditoría independientes por entidad. La necesidad de datos se deriva de la operación, con una política central de campos permitidos. No se añaden tablas, columnas ni versionado. Se conserva el índice cronológico previsto; no se justifican índices JSONB para la consulta actual.

Una lista permitida de campos auditables excluirá contraseñas y sus hashes, tokens, credenciales, secretos del almacenamiento y datos personales innecesarios, también en resúmenes y valores previos. Los errores técnicos y operaciones fallidas no generan registros funcionales de éxito. Se prevé un B-tree sobre `(orc_occurred_at DESC, orc_id DESC)` para CU-29; otros índices por responsable o recurso requerirán una consulta real que los justifique. No se impone unicidad global por recurso, pues un recurso puede recibir varias actuaciones legítimas.

#### 5.3.17. Integridad uniforme de las cinco asociaciones de imágenes

En cada tabla se exigirán `NOT NULL` en ambas FK, principal y orden; unicidad del par contenido–archivo; `CHECK` de `sort_order >= 0`; y unicidad del par contenido–posición. El orden se recorre ascendentemente y no exige numeración consecutiva ni que la principal ocupe una posición fija. Los booleanos y posiciones se informan expresamente. Se aplica cada regla a los nombres prefijados correspondientes, sin columnas genéricas adicionales.

| Tabla                        | Pareja única               | Posición única                 | Índice único parcial de principal       |
| ---------------------------- | -------------------------- | ------------------------------ | --------------------------------------- |
| `establishment_images`       | `(esi_est_id, esi_fil_id)` | `(esi_est_id, esi_sort_order)` | `esi_est_id` si `esi_is_primary = TRUE` |
| `route_images`               | `(rti_rte_id, rti_fil_id)` | `(rti_rte_id, rti_sort_order)` | `rti_rte_id` si `rti_is_primary = TRUE` |
| `event_images`               | `(evi_evt_id, evi_fil_id)` | `(evi_evt_id, evi_sort_order)` | `evi_evt_id` si `evi_is_primary = TRUE` |
| `organized_ride_images`      | `(ori_ord_id, ori_fil_id)` | `(ori_ord_id, ori_sort_order)` | `ori_ord_id` si `ori_is_primary = TRUE` |
| `merchandise_product_images` | `(mpi_mpr_id, mpi_fil_id)` | `(mpi_mpr_id, mpi_sort_order)` | `mpi_mpr_id` si `mpi_is_primary = TRUE` |

Los índices únicos permiten como máximo una principal por contenido y consultar la galería por su posición. No garantizan que exista una principal ni que el archivo sea de tipo `image`; ambas condiciones exigen consultar otras filas. Solo los productos publicados tienen la obligación confirmada de principal, sin extenderla a todos los contenidos. No habrá unicidad global sobre la FK del archivo: la misma imagen puede utilizarse en distintos contenidos, incluso de tipos diferentes.

Se prevé un índice no único por FK de archivo para comprobar uso inverso y limpieza; las unicidades anteriores empiezan por contenido y no cubren esa consulta. La FK opcional `routes.rte_fil_gpx_id` también se considerará en la consulta inversa, con un índice no único si lo justifica su plan. No se duplicará el índice contenido–posición para ordenar galerías. Las restricciones y permisos de borrado se desarrollan en 5.4.12–5.4.14.

### 5.4. Transacciones, concurrencia y reglas del backend

#### 5.4.1. Confirmación de membresías

La confirmación exige una operación coordinada, no una secuencia de escrituras independientes:

1. Comprobar identidad, cuenta activa y permiso de administrador general. La FK al confirmador solo acredita que existe el usuario, no que está autorizado.
2. Coordinar la solicitud para impedir dos confirmaciones simultáneas y comprobar que continúa `pending`. Revalidar las condiciones y su aceptación dentro de la misma transacción. Antes de consultar la cobertura y el acumulado, adquirir el bloqueo de la cuenta personal exigido en 4.3.3; mantenerlo hasta confirmar o revertir la transacción.
3. Determinar el calendario conforme a 1.3 de contexto, 3.3.3 y 4.1.3: referencia inicial de solicitud o nueva aceptación, cambio de mes en `Europe/Madrid`, primera activación, renovación anticipada o reactivación tras expirar. No se exige que el inicio del periodo sea el día 1.
4. Recuperar la membresía del titular o crearla en la primera confirmación. Solicitud y membresía deben pertenecer al mismo `users.usr_id`; la modalidad del periodo y su fin coinciden con lo confirmado en la solicitud y su inicio se calcula según la cobertura existente.
5. Crear un único periodo y conservar tarifas, aceptación, calendario e importe confirmado como instantáneas históricas. Cambiar la modalidad, recalcular condiciones e incrementar su versión solo se permite mientras la solicitud está pendiente, registrando el recálculo y exigiendo nueva aceptación antes de confirmar. No se sobrescriben solicitudes confirmadas al renovar ni se crea otra membresía para el mismo usuario.
6. Coordinar la confirmación con los créditos y la auditoría ya definidos: bajo el bloqueo anterior, volver a consultar cobertura y acumulado conforme a 4.3.3, registrar solo la diferencia procedente y el registro común exigido. Confirmar conjuntamente solicitud, membresía, periodo, saldo, movimientos y auditoría, o revertir el conjunto si falla una parte.

Al confirmar se exige una aceptación de la versión vigente y del mes local de confirmación; una aceptación de un mes anterior no se vuelve válida por compartir un número de versión. El backend conserva la solicitud y recalcula las condiciones cuando corresponda, sin pagos reales ni estados nuevos. La fórmula de importes y los ejemplos de contexto siguen siendo la referencia, sin redondeos intermedios ni créditos anteriores a la confirmación.

Las FK, unicidades y comprobaciones de fila no garantizan por sí solas la existencia del primer periodo de una membresía, un periodo para cada solicitud confirmada o la coincidencia de titulares entre tablas. El servicio transaccional debe preservar estas invariantes al finalizar la operación y proteger las posteriores modificaciones. El orden común propuesto en 5.4.11, los reintentos y la eventual necesidad de comprobaciones adicionales o disparadores se concretarán y validarán durante la implementación y sus pruebas conforme a AT-21. Se respetan las reglas de cuentas de 5.4.3–5.4.4 y el criterio de FK sin diferimiento de 5.3.4. No se simulan mediante `CHECK` con consultas a otras filas.

**Concreción técnica I00.2, validada de forma focalizada:** con `READ COMMITTED`, las operaciones del mismo titular adquieren `FOR NO KEY UPDATE` sobre la fila de `users`, después sobre la solicitud y después sobre `credit_accounts`. La fila del usuario existe antes de la primera membresía. No se necesita ampliar los permisos de `memberships` ni `membership_periods`, que conservan lectura e inserción. La cobertura y los acumulados se consultan en nuevas sentencias después de adquirir el bloqueo de cuenta; tras una espera se releen estados y condiciones. Los tres casos ejecutados comprueban confirmación, reversión y espera sobre cuenta, con datos fijos de prueba y una sola membresía, periodo, asignación y auditoría final. No implementan el calendario, los permisos funcionales ni el servicio completo; el resto del protocolo global continúa pendiente.

#### 5.4.2. Creación de titulares, establecimientos y servicios

Crear un usuario registrado o un establecimiento y su cuenta de créditos formará una sola transacción. Primero se obtiene la identidad del titular y se crea su cuenta con saldo cero; si falla una parte, no se confirma ninguna. No se retrasa la creación hasta la primera consulta ni se introduce saldo inicial oculto o un movimiento de cantidad cero. Un incremento posterior deberá seguir la operación autorizada correspondiente, con movimiento y auditoría cuando proceda. Se preservará la titularidad al modificar datos para no reasignar el historial de una cuenta.

El backend distinguirá la configuración estructural de la disponibilidad operativa: solo el administrador general crea locales y configura sus datos estructurales y los tipos, nombres y descripciones de sus servicios concretos. El gestor solo modifica los datos operativos permitidos de su local y la disponibilidad de sus servicios existentes. Se comprobarán identidad, cuenta activa, rol y asignación real; no basta con confiar en `esv_est_id` recibido del cliente ni con que exista la FK. No se añade una interfaz de mantenimiento de tipos.

Solo el administrador general cambia `est_active`. Antes de desactivar debe comprobar, de manera coordinada con nuevas confirmaciones, que no existen reservas futuras confirmadas de eventos, salidas o aparcamiento. Si existen, se rechaza la desactivación hasta resolverlas mediante los procedimientos previstos; no se cancelan automáticamente por cambiar este indicador. Un local inactivo queda fuera del catálogo público, de proximidad y de nuevas reservas. La reactivación conserva los recursos y sus estados históricos, sin reactivar ni recrear reservas automáticamente. La coordinación con reservas se desarrolla en 5.4.7–5.4.10; su protocolo global sigue pendiente de las dependencias de 5.4.11.

Para esta comprobación una reserva `confirmed` bloquea mientras el fin del recurso sea estrictamente posterior al instante actual, aunque ya haya comenzado: fin previsto de evento o salida y fin del bloque de aparcamiento. En el instante exacto del fin no bloquea. Se atiende al establecimiento actual del recurso y no se cancelan reservas ni se devuelven créditos por desactivar; [API-154](api/b05_gestion_y_localizacion_de_establecimientos.md#api-154--desactivación) concreta el contrato.

#### 5.4.3. Saldo, movimiento y concurrencia en una cuenta

Toda operación de créditos adquirirá un bloqueo de fila sobre la cuenta antes de consultar su saldo y mantendrá ese bloqueo hasta confirmar o revertir. Tras adquirirlo se leerá el saldo vigente y se comprobarán de nuevo las condiciones sensibles a concurrencia. El cálculo aplicará la cantidad positiva con el sentido correspondiente; un cargo superior al saldo se rechazará. `CHECK` de saldo no negativo será una defensa adicional, no un sustituto del protocolo.

La modificación de `cac_balance`, la inserción del movimiento con su `cmv_balance_after` calculado desde ese saldo bloqueado y el registro de auditoría exigido deberán confirmarse conjuntamente. Si falla una parte, se revierte el conjunto. Los movimientos confirmados no podrán editarse ni borrarse mediante las operaciones ordinarias; las correcciones serán nuevos movimientos compensatorios autorizados. Los permisos de la conexión y las operaciones del backend deberán impedir vías que actualicen el saldo sin su movimiento o destruyan el historial. Las FK y los `CHECK` por sí solos no aseguran esta correspondencia.

La materialización del bloqueo, el aislamiento, la visibilidad de lecturas después de esperar y los reintentos por conflictos o interbloqueos se comprobarán durante la implementación, con la [documentación de bloqueos de PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html) como referencia. Un reintento deberá volver a leer y validar, sin reproducir escrituras ya confirmadas.

#### 5.4.4. Transferencias promocionales

Las dos cuentas implicadas se bloquearán en orden ascendente de `cac_id`, con independencia de cuál sea origen o destino. Una vez adquiridos ambos bloqueos se revalidan saldo y autorización: cargo en la cuenta del establecimiento autorizado y abono en la cuenta personal del usuario registrado, por la misma cantidad positiva. No se requiere membresía activa del beneficiario ni se permiten transferencias entre usuarios o entre establecimientos.

Se registrarán ambos movimientos, cada uno con su saldo resultante y el mismo identificador de operación, junto con las dos actualizaciones de saldo y exactamente un registro en `operation_records`. Su recurso principal será el cargo al establecimiento mediante `orc_cmv_id`, conforme a 4.3.2. Un fallo revierte todo; el índice identificador–sentido no sustituye esta comprobación de pareja completa e importes iguales. Según API-135, el UUID v4 de intención lo propone el cliente y se reutiliza al recuperar o reintentar esa intención. Antes de reconocer una transferencia confirmada se contrastarán establecimiento, beneficiario, cantidad y concepto, manteniendo la autorización actual. El mismo UUID con datos iguales no repetirá cargo, abono ni auditoría; con datos distintos producirá `409 Conflict`. Las peticiones concurrentes con igual UUID no podrán confirmar dos transferencias. Dos UUID distintos representan intenciones distintas, sin garantía universal de ejecución exactamente una vez. API-132 fija `transferOperationId` como UUID v4 obligatorio en el cuerpo JSON estricto. Una transferencia nueva confirmada devuelve `201 Created`; una repetición reconocida con los mismos datos, `200 OK` sin nuevos movimientos, cambios de saldo ni auditoría adicional. El resultado de API-133 conserva el instante y saldo promocional históricos del cargo identificado, no el saldo actual. I04.5 verifica la idempotencia de la transferencia e I04.7 comprueba cruces con otras operaciones en PostgreSQL local. El orden global de bloqueos continúa pendiente de validación.

Este orden se fija únicamente para las cuentas de una transferencia. No determina un orden global entre cuentas, reservas, recursos, solicitudes y auditoría. La propuesta común de 5.4.11 requiere validar su implementación en el backend y sus operaciones concurrentes bajo el aislamiento inicial `READ COMMITTED` de AT-21 antes de adoptarse definitivamente.

#### 5.4.5. Asignaciones mensuales y coordinación con reservas

Se conserva íntegramente 4.3.3: bloqueo de cuenta personal antes de consultar cobertura y acumulado; unión de días cubiertos por todos los periodos confirmados del usuario; base de 1.200 créditos por mes completo; redondeo único al entero más cercano, con medios hacia arriba; y abono solo de la diferencia positiva respecto a lo ya asignado. Se selecciona el periodo asociado por mayor inicio y, a igualdad, menor identificador. `cmv_mpe_id` no reduce la cobertura a ese periodo. Renovaciones y reintentos vuelven a leer el acumulado tras adquirir el bloqueo, sin unicidad que impida ampliaciones legítimas. Las confirmaciones de membresía de 5.4.1 participan en esta misma coordinación.

[API-136–API-139](api/b04_sistema_de_creditos.md#api-136--ejecución-automática) concretan una ejecución diaria mediante Vercel Cron Jobs que comparte esta lógica con la confirmación administrativa. Revisa el mes actual y los anteriores con cobertura confirmada y asignaciones pendientes, sin anticipar meses futuros ni perder créditos legítimos por interrupciones. Cada abono mantiene la coordinación de cuenta, cobertura, acumulado, saldo y movimiento descrita arriba. Los abonos ya confirmados se reconocen al repetir el proceso; no se añaden unicidades usuario–mes ni tablas de control de ejecuciones. I04.4 verifica la recuperación histórica en local. En Production, la [primera invocación automática](10_bitacora_de_desarrollo.md#primera-ejecución-automática-del-cron--anotación-final) devolvió HTTP 200, sin evidencia de abonos efectivos.

Un consumo de reserva se confirma junto con la reserva, su capacidad, saldo, movimiento y trazabilidad aplicable. Se comprobará que la cuenta es la del titular autorizado y que el recurso admite la reserva. Una cancelación válida coordina estado de reserva, nuevo abono y auditoría cuando proceda: conserva el consumo original, utiliza su cantidad histórica y su cuenta y exige que reserva y consumo coincidan. Una reserva gratuita no genera consumo ni devolución. Los índices parciales impiden duplicados ordinarios, pero no sustituyen las reglas de autorización, plazos ni consistencia entre filas. La coordinación con reservas se concreta en 5.4.8–5.4.10. El protocolo global permanece abierto por auditoría, archivos y operaciones compartidas, según 5.4.11.

#### 5.4.6. Publicación, gestión y protección de rutas

Crear una ruta local fija origen y responsable desde el establecimiento autorizado del gestor; crearla desde central no exige un local ficticio. Solo el administrador general publica o retira. La primera publicación valida los datos y el recorrido y pone `rte_est_responsible_id` a `NULL`, conservando el origen y la trazabilidad. No se permite volver de gestión central a local en operaciones posteriores, aunque se retire o vuelva a publicar. La autorización utiliza el responsable vigente, no el mero origen ni un dato recibido del cliente. Esta transición irreversible no se garantiza con el `CHECK` de igualdad de FK ni con un marcador nuevo.

Publicar o asociar una ruta a una salida exige exactamente un `departure` y un `arrival`, situados en el mínimo y máximo `rpt_sort_order`, respectivamente; los restantes son intermedios. Se comprueba el conjunto de puntos bajo coordinación con inserciones, borrados y cambios de orden. Los índices solo garantizan máximos. Una ruta publicada o vinculada debe conservar el recorrido completo tras sus modificaciones; se admiten borradores incompletos cuando no exista esa exigencia.

Antes de cambiar puntos, orden, zona, distancia, duración, dificultad, tipo, offroad o incorporar/sustituir GPX, se comprobará si existe alguna salida asociada no finalizada con reservas confirmadas. Si existe, el cambio se rechaza, también para el administrador general y con cualquier publicación de la ruta. Las descripciones e imágenes podrán cambiar conforme a las reglas existentes. La comprobación participará en la misma coordinación que nuevas reservas, cambios de ruta de una salida y gestión de archivos, para que no pierda validez entre lectura y escritura. Publicar o retirar no elimina asociaciones ni publica automáticamente una ruta por aparecer en una salida.

El GPX opcional debe corresponder a un archivo compatible. Su descarga comprueba en el backend cuenta activa y contenido autorizado, con membresía en acceso ordinario y desde salidas, y la excepción administrativa directa de API-183; una FK o URL directa no acredita permiso. La protección frente a sustituciones de archivos compartidos se concreta en 5.4.14 mediante nuevos archivos y cambios autorizados de asociaciones; I06.1 verifica localmente la asociación, sustitución y descarga protegida.

#### 5.4.7. Capacidad y modificación de recursos

Se prevé coordinar confirmaciones y cancelaciones sobre la fila del evento, salida o bloque mediante bloqueo transaccional. Tras adquirir la coordinación se vuelve a contar únicamente reservas `confirmed`; la confirmación de una nueva plaza exige que ese total sea menor que la capacidad. Todas las vías que cambien capacidad, estado, recurso asociado o reservas deben participar. Una consulta previa aislada, el índice único de usuario–recurso o bloquear solo las reservas existentes no impiden dos solicitudes para la última plaza.

Las reducciones de capacidad exigen que la nueva capacidad no quede por debajo de las confirmadas. Mientras existan confirmadas, se aplican las protecciones de R07–R10:

| Recurso      | Cambios bloqueados                                                                |
| ------------ | --------------------------------------------------------------------------------- |
| Evento       | Inicio y finalización prevista, establecimiento, modalidad de acceso y coste      |
| Salida       | Inicio y finalización prevista, establecimiento, punto de encuentro, ruta y coste |
| Aparcamiento | Extremos temporales, establecimiento y coste                                      |

La conversión de un evento reservable a `informational` se permite únicamente si no tiene reservas `confirmed`, aunque conserve canceladas. Bajo la coordinación de la fila del evento se reconsulta ese estado y se cambia conjuntamente la modalidad, `evt_capacity`, `evt_credit_cost`, `evt_registration_starts_at` y `evt_registration_ends_at`, dejando estos cuatro campos en `NULL` conforme a 5.3.10. No se eliminan ni modifican las reservas canceladas ni sus referencias históricas. La operación participa en el mismo protocolo que las nuevas confirmaciones: si una reserva se confirma primero, se rechaza la conversión; si se convierte primero, se rechaza la nueva reserva. Un fallo revierte el cambio completo. No se genera una cancelación ni un movimiento de créditos por convertir la modalidad.

Las modificaciones descriptivas y de imágenes permitidas y los cambios válidos de capacidad no eluden esas protecciones. Una retirada de evento o salida exige ausencia de reservas futuras confirmadas; si debe dejar de celebrarse con reservas afectadas, se utiliza cancelación. Los bloques no tienen retirada. Las comprobaciones se revalidan en la operación y no se representan con `CHECK` que consulte reservas.

#### 5.4.8. Confirmación de una reserva y créditos

La transacción comprobará identidad y cuenta activa, titular propio, establecimiento activo, recurso disponible y no cancelado, inscripción abierta cuando existe, aforo y ausencia de duplicado. En eventos y salidas se exige publicación; aparcamiento admite reservas desde su creación y únicamente antes de `pbl_starts_at`. Los informativos no admiten nuevas reservas. `active_members` y todas las salidas requieren membresía vigente al confirmar, incluso si son gratuitas; `registered_users` y aparcamiento no la requieren. La expiración posterior no cancela reservas ya confirmadas.

Las comprobaciones de estado y membresía deben conservar validez frente a desactivaciones, cambios de recurso y confirmaciones concurrentes. Se evaluará un instante fiable después de las esperas y antes de confirmar la operación; no se dará por válido un instante inicial de la petición o una comprobación que haya quedado obsoleta. Se aplica el calendario de membresía `Europe/Madrid` sin convertir sus fechas a un instante arbitrario de otra zona.

Se conserva el coste consumido en `rsv_credits_spent` y el establecimiento del recurso en la FK histórica obligatoria `rsv_est_historical_id`. Un coste positivo genera exactamente un `reservation_consumption` en la cuenta del titular, con cantidad coincidente, saldo resultante y actualización de saldo bajo el bloqueo de 5.4.3. Un coste cero registra cero en la reserva y no genera movimiento. Reserva, consumo, saldo y trazabilidad exigida confirman o revierten conjuntamente. Un conflicto del índice de duplicados también revierte cualquier efecto de la operación fallida; no se confirma un débito independiente. No se añaden referencias inversas al movimiento ni columnas de plazas restantes.

#### 5.4.9. Cancelación individual y plazos

Se coordina la reserva y su recurso, se vuelve a comprobar que está `confirmed` y se aplica el plazo del flujo autorizado con un instante actual fiable:

- Voluntaria de evento o salida: instante menor o igual que el inicio menos **24 horas**, incluyendo el límite exacto de CU-14 y R10F04.
- Voluntaria de aparcamiento: instante estrictamente anterior al inicio del bloque; el comienzo exacto queda fuera.
- Administrativa individual: instante estrictamente anterior al fin previsto del evento/salida o al fin del bloque. Puede ser posterior al inicio y al plazo voluntario; en el fin exacto se rechaza.

Los plazos se comparan como instantes; las pruebas deben cubrir los cambios de horario de `Europe/Madrid`, conservando el significado de 24 horas. Gestores solo actúan en el ámbito autorizado y administradores en su ámbito global; la FK del actor no sustituye esa comprobación. La reserva propia exige titularidad y cuenta activa. Se conserva fecha de confirmación, consumo y referencia histórica; se registran fecha, origen y responsable de cancelación según 5.3.12.

La devolución es un nuevo `reservation_refund` vinculado a la misma reserva y a su consumo original, sobre la misma cuenta y por su cantidad histórica, nunca por el coste actual del recurso. Las gratuitas no generan devolución. Estado cancelado, nuevo saldo, movimiento y auditoría aplicable deben confirmar juntos o revertirse; los índices de 5.3.8 y la transición coordinada impiden una segunda devolución, también por reintento o cancelaciones concurrentes. La liberación de plaza se deriva del estado, sin contador persistente nuevo. Tras finalizar el servicio no se utiliza cancelación ordinaria para cambiar históricos; una compensación posterior sigue los ajustes administrativos de R04.

#### 5.4.10. Cancelación completa y desactivaciones

Cancelar un evento, salida o bloque exige autorización y momento anterior a su finalización, incluso sin reservas. Se coordina el recurso con todas sus reservas confirmadas afectadas y las cuentas correspondientes; se impiden nuevas confirmaciones durante la operación, se cancelan las reservas y se devuelven sus consumos históricos. El indicador del recurso, los cambios de reservas, saldos, movimientos y la trazabilidad exigida se confirman como una operación consistente, sin resultados parciales. Se preservan los recursos, sus vínculos y reservas ya canceladas. Un fallo revierte el conjunto; los reintentos no repiten reintegros. No se añade un estado de cancelación en proceso ni una función de reprogramación.

Desactivar una cuenta de usuario cancela automáticamente sus reservas confirmadas cuyo instante de inicio sea estrictamente posterior al instante de decisión (`startsAt > now`) y devuelve los créditos históricos consumidos; conserva cuenta, saldo e históricos. Esta concreción se confirmó durante I06.4: las reservas ya iniciadas o cuyo inicio coincide exactamente con la decisión se conservan, aunque el recurso aún no haya finalizado; las ya canceladas también permanecen intactas. La operación participa en la misma coordinación que nuevas reservas de esa cuenta para impedir una confirmación que eluda la desactivación. No se extiende esta regla a una cancelación de históricos ni se aplica el plazo voluntario a este efecto automático. La desactivación de un establecimiento mantiene la regla distinta de 5.4.2: se rechaza si existen reservas futuras confirmadas y no las cancela automáticamente. La reactivación no recrea reservas canceladas.

#### 5.4.11. Propuesta común de orden de bloqueos y dependencias

Se puede documentar un orden común sencillo para las raíces que protegen cada operación. Es una **propuesta técnica a validar**, no un protocolo ya implementado o probado. Solo se bloquearían las filas necesarias, ordenadas por estos niveles; dentro de cada nivel, por nombre de tabla y después por PK ascendente:

1. Establecimientos y usuarios, incluidos actor y titulares afectados.
2. Rutas y productos de merchandising.
3. Solicitudes de membresía. En los casos validados de I00.2 se coordina la membresía mediante usuario, solicitud y cuenta, sin bloquear directamente `memberships` ni `membership_periods`, según 5.4.1.
4. Eventos, salidas, bloques de aparcamiento y reservas.
5. Cuentas de créditos, siempre por `cac_id` ascendente.
6. Archivos utilizados o candidatos a eliminación.

Los puntos, periodos, servicios concretos y asociaciones se modifican después de coordinar su raíz; no sustituyen el bloqueo de la raíz. El registro común se inserta al final de la operación funcional, antes de confirmar, sin una segunda transacción ni edición de registros anteriores. La secuencia conserva el bloqueo de cuenta antes de consultar saldo, cobertura y acumulado, y el orden ascendente de las dos cuentas de una transferencia. Adquirir raíces de membresía no autoriza a leer anticipadamente la cobertura usada para asignar créditos.

El servicio identificaría previamente los recursos y claves implicados sin usar esa lectura inicial para decidir aforo, autorización o saldo. Tras adquirir los bloqueos revalidaría relaciones, estados y el conjunto afectado. Si descubre una raíz anterior todavía no bloqueada, revertiría y repetiría con el conjunto correcto, en vez de adquirirla fuera de orden. Esta situación debe comprobarse especialmente en cancelaciones completas, desactivación de usuarios, cambio de establecimiento y archivos compartidos. La limpieza de un archivo no retira asociaciones para hacerse posible: si encuentra uso, no elimina el archivo.

AT-03, AT-04, AT-05 y AT-12 confirman Node.js y Express 5, SQL directo mediante `pg` sin ORM, migraciones Dbmate y PostgreSQL 18 en Neon Free; AT-16 concreta Node.js 24 LTS y ESM. [AT-21](06_arquitectura.md#54-at-21--transacciones-concurrencia-e-idempotencia) fija `READ COMMITTED` como aislamiento inicial, bloqueos explícitos, revalidación y reintentos controlados. Sigue pendiente expresar y verificar esta coordinación en todos los servicios: revisar bloqueos implícitos de FK e índices, visibilidad tras esperas, límites de reintentos y granularidad en operaciones múltiples, y ejecutar pruebas cruzadas de interbloqueos y fallos. Esas comprobaciones permitirán adoptar o ajustar el orden propuesto; las elecciones arquitectónicas no lo convierten en protocolo definitivo. No basta con comprobar cada operación de forma aislada. Referencia: [bloqueos e interbloqueos de PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html). No se convierten las FK en diferidas ni se permiten resultados parciales mientras se resuelve esta dependencia.

#### 5.4.12. Productos publicados y asociaciones de imágenes

La gestión de merchandising exige administrador general; la consulta pública solo recupera `published`. El servicio coordina la fila del producto con sus asociaciones y archivos al publicar o editar. Además de las condiciones de fila, exige exactamente una principal válida de tipo `image`. El índice parcial garantiza como máximo una; la existencia y compatibilidad son comprobaciones entre tablas. Se conservan producto y asociaciones al retirar y se revalidan al volver a publicar.

Toda alta, modificación, eliminación de asociación o cambio de principal que afecte a un producto publicado participará en esa coordinación. Para sustituir la principal se valida la nueva imagen, se retira la marca de la anterior y se marca la nueva, comprobando que al finalizar siga existiendo una principal válida; cualquier fallo revierte el conjunto. No se deja publicado un producto que pierda su única principal. Retirar una asociación no retira silenciosamente el producto: si la operación autorizada también retira el producto, ambas decisiones se procesan explícitamente y de manera consistente.

Las galerías de los cinco tipos coordinan su contenido, los archivos y los índices de par y posición. La reordenación y el intercambio de principal deberán respetar las unicidades inmediatas, mediante una secuencia transaccional con posiciones libres válidas cuando sea necesario; no se presupone diferimiento. Una modificación de imágenes no exige alterar el recorrido protegido de una ruta ni introducir una principal obligatoria para todos los contenidos. La FK del archivo no garantiza que sea una imagen: el servicio valida tipo real y compatibilidad al asociar o sustituir. Los cambios administrativos sujetos a R12 conservan una sola auditoría de la operación completa.

#### 5.4.13. Auditoría única, permisos e inmutabilidad

El servicio que ejecuta la operación administrativa completa utilizará el mecanismo común de 5.3.16 para insertar exactamente un `operation_records` cuando R12 lo exige. Los servicios internos de saldo, cancelación o asociaciones aportan sus cambios e históricos sin insertar registros comunes duplicados para la misma actuación. Tipo, origen, principal y datos mínimos se obtienen del contexto verificado del backend. Operación funcional y auditoría confirman o revierten en la misma transacción: un fallo al registrar auditoría impide confirmar la operación que la requiere.

En una transferencia se registran cargo, abono y sus saldos junto con un solo registro común cuyo `orc_cmv_id` es el cargo al establecimiento; el abono se recupera por el UUID compartido. Una confirmación de membresía usa su membresía como principal; una cancelación completa usa el recurso cancelado y una individual, la reserva. El XOR solo asegura un principal por fila: no garantiza existencia del registro requerido, que la operación haya ocurrido ni unicidad del registro por operación completa. Sin una identidad universal de operación en este inventario, no se presenta un índice como garantía general de ejecución exactamente una vez. La aplicación coordinará inserción única y reintentos con las identidades y estados funcionales existentes; las respuestas ambiguas tras un commit se resolverán en el diseño de API, sin añadir columnas aquí.

La conexión ordinaria no tendrá vías autorizadas de edición o borrado de registros comunes ni de movimientos confirmados. Su protección combinará privilegios PostgreSQL y operaciones controladas del backend, con separación entre tareas de despliegue y uso ordinario. Una corrección se registra mediante una nueva actuación funcional y su trazabilidad procedente. Las FK no sustituyen esos controles de inmutabilidad.

**Materialización local I00.2:** `caferacer_app` dispone de `SELECT` e `INSERT`, sin `UPDATE`, `DELETE` ni `TRUNCATE`, en `credit_movements` y `operation_records`. Esta protección está probada en SQL; la autorización por actor y la inserción única del registro funcional siguen correspondiendo al backend. La matriz completa y sus límites se recogen en AT-18, sin duplicarla aquí.

Únicamente el administrador general consultará el registro común, con comprobación en el backend y acceso de solo lectura; una cuenta técnica de escritura no otorga a gestores o usuarios permiso de consulta. Los históricos funcionales conservan sus permisos propios. El [cierre local de I06.2](10_bitacora_de_desarrollo.md#i062--cierre-local-del-mecanismo-común-de-auditoría) registra la selección central de campos, la atribución y las verificaciones de atomicidad e inmutabilidad del alcance implementado. Las consultas y sus pruebas de autorización corresponden a I06.3; las credenciales y verificaciones de otros entornos conservan los pendientes de AT-18. No se modifica el modelo ni se atribuye cobertura universal a la selección ejecutada.

#### 5.4.14. Sustituciones, archivos compartidos y borrado físico

La estrategia de implementación prevista trata el contenido almacenado y sus metadatos verificables como inmutables mientras tengan referencias. Una sustitución crea un nuevo `fil_id` y un localizador nuevo; después cambia solo la asociación o FK autorizada. No se sobrescriben los bytes de un objeto compartido ni se transforma una imagen en GPX bajo un identificador ya utilizado. Las otras referencias siguen utilizando el archivo anterior. En GPX se valida además la protección de todas las rutas afectadas por la operación: una sustitución no puede eludir 5.4.6 modificando directamente el archivo.

Retirar una asociación elimina únicamente esa relación, previa autorización y validaciones del contenido. El archivo sigue existiendo si lo utiliza cualquier otra asociación o `routes.rte_fil_gpx_id`. Una retirada de producto, evento o ruta no implica retirar automáticamente sus imágenes ni su GPX. Se comprobarán las cinco asociaciones y la FK GPX al valorar archivos sin uso; las FK `NO ACTION` son la defensa referencial frente a borrados concurrentes que dejarían referencias inválidas.

La limpieza de archivos sin uso coordina la fila de `files`, comprueba la ausencia de referencias y confirma el borrado de la fila antes de intentar borrar los bytes externos. Si aparece una referencia válida, se conserva el archivo completo. Tras confirmar, una nueva asociación ya no puede referenciar el `fil_id` eliminado. API-273 define la antigüedad y el ETag exigidos para cada objeto y el alcance del inspector de huérfanos.

Al cargar o sustituir, la validación de un objeto temporal privado precedería a la confirmación de metadatos y asociaciones. Un fallo de base de datos puede dejar bytes temporales o sin referencia, cuya limpieza es responsabilidad técnica. PostgreSQL y un almacenamiento externo no forman por sí solos una transacción atómica. Con Vercel Blob confirmado en AT-10 y Pino en AT-20, la gestión de temporales, el registro técnico de fallos, la recuperación y las pruebas de estos escenarios deben concretarse durante implementación y despliegue; no se añade una tabla de tareas, un estado persistente ni un gestor multimedia avanzado.

**Concreción técnica I00.2, validada de forma focalizada:** la limpieza utiliza `DELETE` condicionado por elegibilidad y `NOT EXISTS` sobre las cinco asociaciones y `routes.rte_fil_gpx_id`, con `RETURNING`. El propio borrado coordina la fila sin conceder `UPDATE` en `files`. En las seis vías, si la referencia confirma primero, el borrado que había esperado puede fallar con `23503`; debe revertirse esa transacción y consultar de nuevo, conservando el archivo referenciado. Si confirma primero el borrado, la nueva referencia espera y falla por FK. Dos limpiadores concurrentes obtienen una y cero filas eliminadas, respectivamente. Solo se intenta borrar los bytes después de confirmar la eliminación efectiva de metadatos. La elegibilidad y antigüedad mínima de 24 horas de API-273 fueron entradas ficticias del ensayo: obtener metadatos fiables de Blob, eliminar bytes y recuperar fallos siguen pendientes.

#### 5.4.15. Revisión transversal de las invariantes

La revisión documental mantiene las siguientes responsabilidades, sin presentarlas como pruebas de ejecución:

| Invariante                               | Coordinación que debe cubrir todas las vías de escritura                                                                                                         |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Saldo y movimiento resultante coherentes | Cuenta bloqueada, validación vigente, movimiento y saldo atómicos; históricos inmutables y conciliación según 4.5                                                |
| Transferencia completa                   | Ambas cuentas en orden ascendente, UUID único por operación, dos movimientos iguales y una auditoría principal de cargo                                          |
| Reserva, aforo y créditos                | Recurso y estado de usuario/local coordinados, membresía cuando corresponda, índices de duplicados, coste histórico y consumo/devolución en la misma transacción |
| Cancelaciones y desactivaciones          | Revalidación de plazos y estado, reintegro único, coordinación conjunta de reservas afectadas y trazabilidad requerida                                           |
| Periodos y asignaciones                  | Exclusión de periodos, titulares y solicitud coherentes, bloqueo antes de cobertura/acumulado y diferencia mensual legítima sin unicidad por mes                 |
| Recorrido protegido                      | Ruta, puntos, salida no finalizada y reservas coordinadas; GPX y archivos inmutables compartidos sin vía alternativa de modificación                             |
| Producto publicado e imágenes            | Raíz y asociaciones coordinadas; principal existente y válida al final, no solo como máximo una                                                                  |
| Auditoría e históricos                   | Un registro común por actuación sujeta a R12, principal único por XOR, permisos de solo inserción/lectura autorizada y correcciones nuevas                       |
| Referencias y almacenamiento             | Borrados explícitos autorizados, archivo sin referencias incluido GPX, limpieza externa posterior y recuperación de fallos                                       |

Los mecanismos declarativos se complementan con estas operaciones; no se atribuyen a un `CHECK`, FK o índice garantías de titularidad entre tablas, permisos, cantidades contrapuestas o ejecución conjunta que no proporcionan. La revisión formal de normalización está documentada en 4.5 y la de integridad en 6. I04 e I05 aportan pruebas locales de concurrencia. Permanecen pendientes el análisis de rendimiento con el volumen previsto y la validación global de AT-21.

### 5.5. Seguridad y control de acceso a los datos

La contraseña se transformará con **Argon2id** en el backend. `usr_password_hash` conservará exclusivamente la representación codificada del hash, con la sal individual aleatoria y los parámetros necesarios para verificarlo mediante la biblioteca elegida; no se añaden columnas para estos datos. No se almacenará ni registrará la contraseña original, ni se incluirán hashes o credenciales en auditoría. No se recortará ni normalizará la contraseña como si fuera un correo.

I02 implementa Argon2id y las sesiones de servidor de AT-09. Los parámetros del hash se concretan en el backend. La [RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html) fundamenta la elección de Argon2id. La seguridad transversal en el entorno desplegado sigue pendiente de verificación.

PostgreSQL exigirá presencia del hash, pero no verifica por ello la contraseña ni acredita que una cadena haya sido producida correctamente por Argon2id. El registro y el cambio de contraseña deben utilizar la biblioteca seleccionada. El backend validará los datos de registro y su formato, gestionará los conflictos del índice de correo, asignará el estado inicial y no admitirá roles o asignaciones administrativas suministrados por el formulario público. En cada operación protegida comprobará de nuevo estado, rol, membresía y establecimiento conforme a R02.

I02 implementa las sesiones de servidor, el contexto autenticado y la protección CSRF. La tabla técnica de sesiones queda fuera de las 23 tablas funcionales. I06.5 acredita comprobaciones concretas de autenticación en Production. La revisión transversal de seguridad permanece abierta.

### 5.6. Decisiones consolidadas y dependencias reales

El esquema inicial de **23 tablas, 206 columnas y 51 FK** se materializó en PostgreSQL local y Neon según las evidencias históricas. La ampliación de `files` eleva el total a 210 columnas. La migración y los permisos están verificados en `caferacer_test` y `caferacer_dev`. La aplicación de las cinco migraciones y los permisos efectivos de las cuatro columnas WebP se comprobaron por lectura en Neon Production. El [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) delimita esta evidencia por entorno.

| Decisión confirmada                          | Concreción                                                                                                                                                      |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Archivos y metadatos                         | Bytes en Vercel Blob privado según AT-10 y metadatos de las variantes en `files` según 5.1.17                                                                   |
| Localizador                                  | Identificador interno, opaco, único y no público; `TEXT NOT NULL UNIQUE`                                                                                        |
| Operaciones de auditoría                     | Exactamente los 15 códigos y su correspondencia con principal de 5.3.16, sin códigos nuevos                                                                     |
| Resumen y cambios                            | `orc_change_summary` sigue `TEXT`; `orc_previous_values` y `orc_new_values` son objetos `JSONB`, opcionales cuando no hacen falta                               |
| Tratamiento de auditoría                     | Mecanismo común del backend, campos modificados necesarios, exclusión de secretos y datos personales innecesarios, sin versionado ni índices JSONB adicionales  |
| Inscripción de eventos reservables y salidas | Apertura anterior al cierre, cierre menor o igual que inicio de actividad e intervalo `[apertura, cierre)`; aparcamiento conserva sus propias reglas            |
| Excepción de normalización F01               | Se conservan `mrq_plan` y `mrq_plan_months`; no hay 3FN estricta en `membership_requests`. Justificación y `CHECK` previsto en 4.5.3 y 5.3.2                    |
| Conversión de eventos F02                    | Sin reservas confirmadas puede pasar a informativo conservando las canceladas y sus referencias; campos de reserva ausentes y validación transaccional en 5.4.7 |

| Dependencia pendiente                                | Fase responsable                              | Qué debe resolver o comprobar                                                                                                                                                                                                                                          |
| ---------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend y acceso a PostgreSQL                        | Diseño detallado e implementación             | Repositorios, servicios y pool integrados. Comprobación funcional acreditada en Vercel con Neon y rendimiento remoto pendiente de evaluación                                                                                                                           |
| Configuración del almacenamiento privado             | Implementación y despliegue                   | Carga, asociación y entrega verificadas en Development. Production y borrado físico real sin acreditar. Eliminación de huérfanos bloqueada mientras no puedan descartarse cargas pendientes                                                                            |
| Formatos, tamaños, MIME y parsers de archivos        | Diseño detallado e implementación             | Validación de imágenes y GPX incorporada en I06.1. Límites efectivos de la plataforma en Production sin acreditar                                                                                                                                                      |
| Orden común de bloqueos propuesto                    | Diseño detallado, implementación y pruebas    | Validar la propuesta con `READ COMMITTED` inicial y la estrategia de AT-21; revisar bloqueos implícitos y visibilidad tras esperas y comprobar todos los flujos de 5.4.11, incluidas operaciones múltiples y archivos compartidos                                      |
| Reintentos y respuestas ambiguas tras confirmar      | Concreción técnica e implementación           | Implementar y verificar los contratos de duplicados y recuperación definidos en el documento 09 con las identidades y estados existentes, sin ejecución única universal ni nuevas columnas                                                                             |
| Restricciones, índices y acciones referenciales      | Integración y pruebas funcionales             | DDL, 51 FK, unicidades, XOR y CHECK materializados y probados localmente; verificar su integración y el tratamiento de errores de los servicios                                                                                                                        |
| Exclusiones temporales                               | Despliegue y pruebas de integración           | GiST y `btree_gist` probados localmente e instalados con catálogo verificado en Neon; pruebas remotas exhaustivas de comportamiento e integración funcional restante pendientes; comprobar requisitos en otros entornos nuevos                                         |
| Tipos numéricos y tiempos decididos                  | Implementación y pruebas                      | Verificar precisión, rango, valores especiales, kilómetros, minutos, precios, créditos, redondeos y límites exactos de inscripción y cancelación                                                                                                                       |
| Correo y denominaciones                              | Configuración remota y pruebas funcionales    | `Spanish_Spain.1252` local probado con mayúsculas, acentos, formas Unicode y blancos exteriores; validar otros entornos y la normalización de entrada del backend                                                                                                      |
| Índices y rendimiento                                | Implementación y pruebas                      | Contrastar consultas y planes con el volumen esperado; no añadir índices JSONB sin una consulta justificada                                                                                                                                                            |
| Autenticación, sesiones y seguridad                  | Diseño detallado, implementación y despliegue | I02 e I06.4 verifican identidad y autorización localmente. I06.5 acredita acceso administrativo en Production con comprobaciones puntuales. Seguridad transversal pendiente                                                                                            |
| Mecanismo común de auditoría                         | Diseño detallado, implementación y pruebas    | I06.2 verifica la escritura, minimización, reversión y protección del historial en las operaciones probadas. I06.3 incorpora las consultas. Verificación productiva integral pendiente                                                                                 |
| Integridad y transacciones de negocio                | Implementación y pruebas                      | I04 e I05 verifican transacciones de membresías, créditos y reservas en PostgreSQL local. I06.4 integra reservas y reintegros con la desactivación. Coordinación global pendiente                                                                                      |
| Datos iniciales de demostración                      | Preparación de datos y pruebas                | Semilla mínima validada en pruebas; catálogo independiente de tres locales, nueve tipos, dieciocho servicios, horarios y cuentas a cero cargado en desarrollo. Productos, imágenes, actividades y costes adicionales pendientes                                        |

La [carga mínima de integración](11_entorno_local.md#5-datos-ficticios-mínimos-de-integración) respeta 5.1.5, 5.1.8 y 5.4.2: un establecimiento activo con coordenadas y otro inactivo con valores opcionales ausentes; cada titular y su cuenta se insertan atómicamente, con identidades generadas y sin movimientos de importe cero. Los ejemplos no fijan un catálogo comercial ni incorporan nuevas reglas. La validación SQL no acredita los servicios de consulta de API-B01 ni su interfaz.

**Paso a las siguientes fases:** la revisión formal y la preparación SQL local están realizadas sin alterar el inventario. Las dependencias restantes corresponden a servicios, configuración remota y pruebas funcionales conforme a AT-01–AT-21; no reabren decisiones confirmadas. Los mecanismos focalizados de I00.2 no acreditan concurrencia global correcta ni rendimiento medido.

Las pruebas funcionales completas permanecen **PENDIENTES**. La preparación SQL y los ensayos focalizados de I00.2 están acreditados en la bitácora; la planificación siguiente se conserva para los servicios, incluso cuando ya existen pruebas aisladas de sus restricciones. Se conservan las previstas en los cuatro bloques y se concretan especialmente: localizador repetido o público y archivos referenciados; ejecución de los 15 códigos mediante el mismo mecanismo; objetos JSONB válidos o ausentes, rechazo de raíz array/escalar/JSON null, campos no modificados o sensibles y tratamiento común entre entidades; auditoría única y reversión conjunta; apertura inclusiva, cierre exclusivo, cierre igual al inicio válido y cierre posterior al inicio inválido para evento reservable y salida; conservación de las condiciones propias de aparcamiento. Se verificarán además las invariantes de 5.4.15, concurrencia, reintentos y fallos de almacenamiento. La conversión a informativo se comprobará mediante las pruebas existentes ajustadas de R07F03T02 y R07F04T02: canceladas conservadas, rechazo con confirmadas, campos ausentes, nuevas reservas rechazadas y concurrencia sin estados incompatibles. Son escenarios futuros, no pruebas ejecutadas.

---

## 6. Integridad y reglas de negocio

**Estado:** INTEGRIDAD DOCUMENTAL REVISADA — RESTRICCIONES Y PERMISOS SQL VERIFICADOS LOCALMENTE; SERVICIOS VERIFICADOS POR INCREMENTO Y CONCURRENCIA GLOBAL PENDIENTE

La revisión del esquema inicial contrastó las 51 relaciones confirmadas, sus extremos, PK de destino, tipos compatibles, nulabilidad y cardinalidades con 4.1–4.4, 5.3–5.5 y los diagramas de ese alcance. El dictamen corresponde al inventario inicial de 23 tablas, 206 columnas y 51 relaciones. La conversión de eventos aclara el significado temporal de una relación existente. La ampliación posterior de `files` conserva las 51 relaciones.

| Ámbito revisado                    | Resultado documental y límite de la garantía                                                                                                                                                                                                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PK, FK y conservación histórica    | Identidades estables y referencias compatibles; las 51 FK tienen `NO ACTION` en actualización y borrado, sin diferimiento, según 5.3.4. Una FK no acredita permisos ni impide por sí sola editar históricos o borrar filas sin referencias.                                                     |
| Unicidades y condiciones XOR       | Titular de cuenta, recurso de reserva y principal de auditoría son exclusivos y obligatorios. Se distinguen claves globales de índices únicos parciales; estos garantizan máximos, no existencia, según 4.4.1–4.4.3.                                                                            |
| Exclusiones temporales             | Intervalos `[inicio, fin)` probados en local. Se permiten periodos consecutivos y se excluyen bloques cancelados. I04 e I05 verifican flujos de membresía y aparcamiento. Catálogo comprobado en Neon sin pruebas remotas exhaustivas.                                                          |
| Membresías y créditos              | Solicitud, titular, periodo y aceptación se coordinan al confirmar. Saldo, movimiento, pareja de transferencia y asignación acumulada requieren transacciones e inmutabilidad, no solo FK y CHECK, según 4.3.1–4.3.3 y 5.4.1–5.4.5.                                                             |
| Reservas y capacidad               | XOR, unicidades de confirmadas y estados son coherentes. Aforo, plazos, membresía, consumo y reintegro requieren coordinación sobre recurso y cuenta. Las instantáneas históricas no se recalculan desde valores actuales, según 5.3.12 y 5.4.7–5.4.10.                                         |
| Modalidad de eventos               | F02 queda resuelto: solo sin confirmadas puede convertirse a informativo; conserva canceladas y referencias, no admite nuevas reservas y deja ausentes sus campos de reserva. La concurrencia se controla en la transacción de 5.4.7.                                                           |
| Autorización, rutas y transiciones | Las FK no acreditan estado activo, rol ni ámbito del gestor. Se mantienen la gestión central irreversible y la protección del recorrido y GPX ante salidas no finalizadas con reservas confirmadas; su coordinación se especifica en 5.4.6 y 5.4.11, sin vías de edición que eludan las reglas. |
| Imágenes y archivos compartidos    | Pares y posiciones únicos y máximo una principal; existencia de principal válida al publicar producto y compatibilidad del archivo requieren backend. Reutilización, inmutabilidad de bytes referenciados y limpieza externa se separan de las FK, según 5.3.15, 5.3.17 y 5.4.12–5.4.14.        |
| Auditoría común                    | Origen, principal XOR, 15 códigos y forma objeto JSONB son coherentes. Registro único por actuación, datos mínimos, autorización e inmutabilidad dependen del mecanismo común y de privilegios, según 5.3.16 y 5.4.13. No se afirma una garantía universal de ejecución exactamente una vez.    |

F01 se resuelve con la aceptación expresa de la excepción controlada a 3FN de 4.5.3; F02, con la regla funcional anterior y su reflejo en contexto, permisos, R07 y CU-17. R01 queda incorporado en los criterios, claves candidatas y dependencias de 4.5. No quedan incidencias sustanciales de aquella revisión abiertas en el diseño documental. Se conservan D01–D08.

La normalización estructural revisa claves y dependencias; las restricciones declarativas controlan filas, referencias y conflictos expresables; los servicios transaccionales mantienen invariantes entre filas, estados y recursos. I00.2 aporta evidencia de las primeras y de mecanismos focalizados de coordinación, sin sustituir las pruebas completas de los servicios. El orden global, los reintentos y la conciliación conservan los pendientes de 5.6.

---

## 7. Trazabilidad del modelo de datos

**Estado:** TRAZABILIDAD DOCUMENTAL ESTABLECIDA — PREPARACIÓN TRANSVERSAL I00.2 CON CÓDIGO Y EVIDENCIAS; COBERTURA FUNCIONAL POR INCREMENTO EN EL RFTP

El modelo conserva referencias a los requisitos y casos de uso que justifican cada entidad y relación.

La trazabilidad del diseño seguirá la secuencia:

`Requisito → Caso de uso → Entidad/relación → Tabla → Implementación → Prueba`

La relación documental de los cuatro bloques con requisitos y casos de uso se recoge al inicio de 5 y en los ámbitos de 3; cubre las 23 tablas sin crear requisitos nuevos. La [trazabilidad RFTP](03_requisitos_rftp.md#5-seguimiento-de-implementación) vincula el trabajo implementado con código y pruebas. Las verificaciones documentales y gráficas de esta fase no equivalen a ejecutar las pruebas funcionales del RFTP.

---

## 8. Registro de decisiones de modelado

Este apartado recoge las decisiones adoptadas durante el diseño del modelo de datos.

| ID  | Decisión                                                                                                                                                 | Estado     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| D01 | Entidad conceptual común de reservas para eventos, salidas y aparcamiento                                                                                | CONFIRMADA |
| D02 | Entidad común de cuenta de créditos y modelo compartido de movimientos                                                                                   | CONFIRMADA |
| D03 | Membresía con solicitudes e histórico explícito de periodos de vigencia                                                                                  | CONFIRMADA |
| D04 | Rol administrativo único y asignación de un establecimiento por gestor, admitiendo varios gestores por establecimiento                                   | CONFIRMADA |
| D05 | Entidad común de archivo, relaciones específicas de imágenes y GPX protegido por ruta                                                                    | CONFIRMADA |
| D06 | Catálogo común de tipos de servicio y servicios concretos con identidad propia, integrados en la ficha del establecimiento                               | CONFIRMADA |
| D07 | Origen, responsabilidad administrativa y publicación de rutas independientes, con transferencia permanente a gestión central tras la primera publicación | CONFIRMADA |
| D08 | Registro común de operaciones administrativas, complementario a los históricos funcionales y de consulta exclusiva para el administrador general         | CONFIRMADA |

D01–D08 se mantienen. Su transformación lógica y las concreciones confirmadas sobre calendario, tarifas, créditos, nomenclatura, archivos, auditoría e integridad se recogen en el apartado 4; únicamente siguen pendientes los detalles expresamente señalados. La evidencia de materialización y los límites de verificación se recogen en 5.6.

---

## 9. Aspectos pendientes y evolución

**Estado:** DISEÑO DOCUMENTAL CERRADO — DEPENDENCIAS ABIERTAS PARA LAS FASES SIGUIENTES

Los modelos conceptual y lógico-relacional y la especificación física están documentados. La revisión formal de normalización recoge la excepción controlada de `membership_requests`. F01, F02 y R01 están incorporados. El inventario vigente comprende 23 tablas, 210 columnas y 51 relaciones, conforme a D01–D08.

Las decisiones generales de arquitectura están confirmadas en el documento 06. El esquema y los permisos están materializados localmente y en Neon. Las pruebas de servicios, reservas, créditos, auditoría y archivos tienen el alcance indicado en 5.6. Permanecen abiertas la validación global de concurrencia, las comprobaciones productivas restantes, el rendimiento y los datos de demostración aún sin definir.

Los valores de configuración y datos de demostración todavía no determinados se completarán en las fases responsables indicadas en 5.6.

Cualquier modificación que afecte a decisiones funcionales ya establecidas deberá contrastarse con los documentos anteriores y reflejarse en ellos cuando corresponda.

No se considerarán implementadas ni probadas las estructuras descritas hasta que exista código y evidencia de las verificaciones correspondientes.
