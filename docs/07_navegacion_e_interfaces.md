# 07 · Navegación e interfaces

## Estado del documento

**Estado:** INVENTARIO FUNCIONAL INICIAL COMPLETO (CU-01–CU-29) — DISEÑO DETALLADO PENDIENTE.

Este documento define progresivamente la navegación, organización funcional, interfaces y sistema visual de CafeRacer.

Su objetivo es proporcionar una referencia estable para implementar el frontend y elaborar los apartados correspondientes de la memoria académica del TFG.

El contenido se completará por bloques, distinguiendo las decisiones confirmadas, las propuestas pendientes de aprobación y los aspectos todavía no diseñados.

La existencia de este documento no acredita interfaces implementadas, pruebas ejecutadas ni funcionalidades verificadas.

---

## 1. Objetivos, alcance y documentación de referencia

### 1.1. Objetivos del diseño

- Identificar las pantallas y vistas necesarias para cubrir los requisitos y casos de uso.
- Definir la organización de las áreas públicas y privadas.
- Establecer la jerarquía de navegación y las rutas del frontend.
- Documentar los principales recorridos de los actores.
- Determinar la estructura funcional y visual de las interfaces.
- Diseñar los componentes y layouts compartidos.
- Establecer una identidad visual coherente con CafeRacer.
- Definir el comportamiento responsive, accesible y los principales estados de interfaz.
- Preparar diagramas y representaciones reutilizables para la implementación y la memoria.

### 1.2. Documentación de referencia

[CONFIRMADO]

- [Contexto y alcance](01_contexto_y_alcance.md): alcance y reglas funcionales.
- [Actores y permisos](02_actores_y_permisos.md): actores, permisos y restricciones.
- [Requisitos RFTP](03_requisitos_rftp.md): doce requisitos R01–R12, funciones, tareas y pruebas previstas.
- [Casos de uso](04_casos_de_uso.md): inventario de 29 casos de uso y sus especificaciones.
- [Modelo de datos](05_modelo_de_datos.md): estructuras y relaciones que condicionan la información presentada; D01–D08 confirmadas.
- [Arquitectura técnica](06_arquitectura.md): decisiones técnicas AT-01–AT-21.
- [Planificación y seguimiento](08_planificacion_y_seguimiento.md): planificación e hitos.
- [AGENTS.md](../AGENTS.md): instrucciones operativas del repositorio.

También se tendrán presentes la plantilla oficial de la memoria y los criterios de evaluación del TFG.

### 1.3. Límites del documento

Este documento concretará las interfaces de las funcionalidades ya confirmadas. No redefinirá requisitos, permisos, reglas de negocio, entidades ni decisiones arquitectónicas.

Los contratos detallados de API, la implementación de componentes, la configuración técnica y las pruebas ejecutables se resolverán en sus fases correspondientes.

---

## 2. Condicionantes funcionales y técnicos

[CONFIRMADO]

### 2.1. Modelo de acceso

CafeRacer contempla cinco actores funcionales: visitante, usuario registrado, socio con membresía activa, gestor de establecimiento y administrador general.

La autorización dependerá del estado de la cuenta, de la membresía y del rol administrativo cuando corresponda. El rol de gestión será independiente de la membresía.

Las operaciones privadas y administrativas deberán respetar los permisos y ámbitos establecidos en `02_actores_y_permisos.md`.

El gestor solo podrá operar sobre su establecimiento asignado; el administrador general tendrá ámbito global, sujeto a las mismas restricciones funcionales de los recursos. Las operaciones sobre perfil, reservas y créditos propios respetarán la titularidad y la minimización de datos personales.

### 2.2. Alcance funcional

La aplicación incluirá los doce requisitos principales R01–R12.

La consulta pública abarcará información de la franquicia, establecimientos, rutas, eventos, salidas organizadas y merchandising.

Las funcionalidades privadas comprenderán perfil, membresías, créditos, reservas, descargas protegidas y gestión de recursos según los permisos del usuario.

No se contempla comercio electrónico completo, pagos online ni las ampliaciones excluidas expresamente del alcance inicial.

El diseño deberá conservar, entre otros, estos condicionantes ya documentados:

- Geolocalización pública previa autorización, con consulta manual disponible si no se concede; los servicios de cada establecimiento se integran en su ficha, sin páginas independientes por servicio (R05; CU-01 y CU-02).
- Solicitud y renovación de membresía sin pago real, con confirmación administrativa y nueva aceptación de condiciones cuando corresponda. La expiración conserva la cuenta, los créditos y las reservas exclusivas ya confirmadas (R03; CU-09 y CU-25).
- Reservas sujetas a acceso, membresía cuando proceda, plazo, capacidad y créditos; cancelaciones con sus límites temporales, devolución del consumo original y conservación del historial (R04 y R07–R10; CU-11–CU-14 y CU-21).
- Publicación oficial de rutas exclusiva del administrador, con transferencia permanente a gestión central desde la primera publicación, y descarga GPX protegida por membresía activa (R06; CU-15, CU-19 y CU-27).
- Merchandising informativo de gestión central y registro común de trazabilidad de solo lectura, reservado al administrador general (R11 y R12; CU-28 y CU-29).

Las reglas completas se mantienen en los documentos de referencia. La incorporación de recuperación de contraseña continúa pendiente de decisión conforme a R01F04; no se presupone una interfaz para ella.

### 2.3. Restricciones de arquitectura

Conforme a AT-01, AT-09 y AT-13–AT-15 de arquitectura:

- React SPA con JavaScript/JSX y Vite.
- React Router declarativo con `BrowserRouter` y posibilidad de rutas anidadas y layouts compartidos.
- Organización del frontend por funcionalidades.
- TanStack Query y `fetch` para datos del servidor.
- CSS Modules, CSS estándar y Design Tokens mediante propiedades personalizadas.
- Diseño responsive mediante capacidades nativas de CSS.
- Sesiones gestionadas por el backend.
- Autorización efectiva y validación obligatoria en el servidor.

React y la API utilizarán el mismo origen web. Las rutas del frontend permanecerán diferenciadas de `/api/*`, reservado para la API; el acceso directo y la recarga de rutas deberán respetar el fallback de la SPA, la API y los recursos estáticos, conforme a AT-13.

Se mantienen HTML semántico, buenas prácticas de accesibilidad y SEO básico compatible con CSR según AT-13. El tratamiento de validaciones y errores respetará AT-08; sus mensajes y presentación concretos siguen pendientes.

Las rutas funcionales, componentes y decisiones visuales concretas permanecen pendientes.

---

## 3. Inventario de interfaces y trazabilidad

**Estado:** INVENTARIO FUNCIONAL INICIAL DE CU-01–CU-29 COMPLETO — DISEÑO DETALLADO PENDIENTE.

### 3.1. Criterios generales de identificación

[CONFIRMADO]

Este inventario registra las vistas, ámbitos funcionales, secciones, formularios y acciones acordados para el área pública, la cuenta personal, la gestión de establecimientos y la administración general. Se apoya en las [especificaciones de CU-01–CU-29](04_casos_de_uso.md#5-especificación-detallada-de-casos-de-uso) y en sus [funciones RFTP](03_requisitos_rftp.md#3-requisitos-rftp), sin reproducir sus flujos ni modificar sus reglas.

- Los identificadores `IF-XX` son referencias propias del inventario documental. No identifican rutas implementadas, componentes ni endpoints.
- Una entrada puede representar una vista, un ámbito funcional, una sección o un formulario. La identificación funcional no decide por sí sola su separación en páginas ni fija el número definitivo de pantallas.
- Las tablas recogen las relaciones funcionales principales. Se mantienen las condiciones transversales de estado de cuenta, autorización y protección de recursos privados de R02F03, R02F05 y R02F06.
- Las fichas públicas de establecimientos, rutas, eventos, salidas y productos se comparten entre visitantes y usuarios autenticados. Sus acciones se adaptarán a autenticación, membresía y permisos; la autorización efectiva seguirá correspondiendo al backend.
- Las confirmaciones, errores y resultados no originan automáticamente nuevas páginas: podrán resolverse mediante estados o componentes, cuya presentación queda pendiente.

Las vistas e integraciones descritas a continuación están acordadas. Las URLs, jerarquías de navegación, elementos del menú, layouts y diseños visuales siguen pendientes en los apartados 4 a 11.

Dentro de la misma SPA se diferencian tres espacios funcionales privados, junto con la consulta pública ya inventariada:

- **Mi cuenta:** espacio personal de todos los usuarios autenticados con cuenta activa.
- **Gestión de establecimientos:** operaciones de gestión local compartidas por gestores y administradores, dentro de sus respectivos ámbitos autorizados.
- **Administración general:** operaciones centrales exclusivas del administrador general.

El administrador conserva su cuenta personal, utiliza las interfaces compartidas seleccionando el establecimiento correspondiente y accede a las operaciones centrales. El gestor solo administra su establecimiento asignado y no accede a Administración general. La membresía permanece independiente del rol y la autorización efectiva corresponde siempre al backend. Esta separación funcional no define aplicaciones independientes, menús, rutas, layouts, dashboards ni mecanismos visuales de cambio entre espacios.

### 3.2. Inventario del área pública — CU-01–CU-06

[CONFIRMADO]

La consulta pública no requiere autenticación ni membresía. El formulario de registro corresponde al visitante que desea crear una cuenta.

| ID | Vista o formulario acordado | Casos de uso | Funciones RFTP principales | Alcance del inventario |
| --- | --- | --- | --- | --- |
| IF-01 | Inicio y presentación de la franquicia | CU-01 | R05F01 | Información general estática de CafeRacer. |
| IF-02 | Listado de establecimientos | CU-01, CU-02 | R05F02, R05F06 | Consulta de establecimientos activos con búsqueda por proximidad integrada. |
| IF-03 | Ficha individual de establecimiento | CU-01, CU-02 | R05F02, R05F06 | Información pública, servicios integrados y acceso al aparcamiento privado cuando corresponda. |
| IF-04 | Catálogo de rutas | CU-03 | R06F02 | Consulta de rutas publicadas. |
| IF-05 | Ficha individual de ruta | CU-03 | R06F01, R06F02 | Información del recorrido publicado; la descarga GPX mantiene sus condiciones propias. |
| IF-06 | Agenda unificada de actividades | CU-04 | R07F02, R08F02 | Consulta conjunta de eventos y salidas organizadas publicados. |
| IF-07 | Ficha individual de evento | CU-04 | R07F01, R07F02 | Información del evento y sus condiciones; reserva solo si es reservable. |
| IF-08 | Ficha individual de salida organizada | CU-04 | R08F01, R08F02 | Información de la actividad y del recorrido asociado, aunque la ruta no esté publicada. |
| IF-09 | Catálogo de merchandising | CU-05 | R11F04 | Productos publicados, con búsqueda por nombre y filtro por categoría integrados. |
| IF-10 | Ficha individual de producto | CU-05 | R11F04 | Información del producto y consulta presencial de disponibilidad, sin operaciones comerciales. |
| IF-11 | Formulario de registro | CU-06 | R01F01 | Creación de cuenta y presentación del resultado y errores, sin página de confirmación independiente acordada. |

Los eventos y las salidas compartirán una entrada pública denominada provisionalmente **«Agenda»**. Esta agrupación mantiene sus fichas individuales, tipos de actividad y reglas de negocio; no fija filtros de agenda, ubicación en el menú ni estructura visual.

### 3.3. Inventario de cuenta y servicios — CU-07–CU-15

[CONFIRMADO]

El área personal tendrá una entrada denominada **«Mi cuenta»**, disponible para cualquier usuario autenticado con cuenta activa, incluidos gestores y administradores cuando actúen sobre su propia cuenta. No exigirá membresía activa para el acceso general ni concederá ventajas de socio por disponer de un rol administrativo.

| ID | Vista, sección o formulario acordado | Casos de uso | Funciones RFTP principales | Alcance del inventario |
| --- | --- | --- | --- | --- |
| IF-12 | Formulario de inicio de sesión | CU-07 | R02F01, R02F03 | Acceso mediante credenciales de una cuenta activa; el cierre se identifica como acción en 3.4. |
| IF-13 | Inicio de «Mi cuenta» | CU-08, CU-09, CU-10, CU-14 | R01F02, R03F04, R04F01, R10F03 | Resumen ligero de la información personal ya prevista y acceso al perfil y secciones personales. |
| IF-14 | Perfil y edición de datos | CU-08 | R01F02, R01F03, R01F04 | Consulta y modificación de datos propios, con los procedimientos de cambio de correo y contraseña. |
| IF-15 | Membresía y solicitudes | CU-09 | R03F01, R03F03, R03F04 | Consulta de estado y vigencia; solicitud, renovación y modificación de la solicitud pendiente con aceptación de condiciones cuando corresponda. |
| IF-16 | Saldo e historial de créditos | CU-10 | R04F01 | Consulta del saldo personal y sus movimientos, sin edición de saldos ni del historial. |
| IF-17 | Reservas propias | CU-14 | R10F01, R10F03, R10F04, R10F05, R04F07 | Consulta de reservas confirmadas y canceladas, su información y cancelación voluntaria dentro de plazo. |
| IF-18 | Consulta de disponibilidad y reserva de aparcamiento | CU-13 | R09F01, R09F02, R10F01, R10F02, R04F06 | Consulta privada por establecimiento, selección de bloque y reserva de una plaza genérica. |

El inicio de **«Mi cuenta»** será una vista de resumen sencilla con estado y vigencia de membresía, saldo de créditos, próximas reservas y acceso a los datos del perfil y a las secciones personales. Reutiliza las consultas de CU-08, CU-09, CU-10 y CU-14; no añade gráficos estadísticos ni nuevas funcionalidades. Quedan pendientes la distribución, el detalle de presentación y el desglose de formularios de las secciones personales.

El formulario de inicio de sesión permite acceder al área privada y no exige una sesión previa. Las restantes interfaces de esta tabla requieren autenticación y cuenta activa, respetando la titularidad de los datos.

El aparcamiento tendrá una entrada general y también podrá iniciarse desde IF-03, con el establecimiento preseleccionado. Tanto la consulta de disponibilidad como la reserva requieren autenticación, sin exigir membresía activa. La ubicación de esa entrada y su organización dentro de la navegación todavía no están decididas.

CU-11, CU-12 y CU-15 reutilizan las fichas públicas según 3.4; no se crean versiones privadas duplicadas de esas fichas.

### 3.4. Funcionalidades integradas y acciones sin página propia

[CONFIRMADO]

| Funcionalidad o acción | Integración acordada | Casos de uso | Funciones RFTP principales |
| --- | --- | --- | --- |
| Localizar el establecimiento más cercano | En la consulta de establecimientos (IF-02), con resultado y acceso a IF-03; sin pantalla independiente. Solo se solicita autorización de geolocalización al activar la función y se conserva la consulta manual. | CU-01, CU-02 | R05F02, R05F06 |
| Consultar servicios de un establecimiento | Dentro de IF-03, sin fichas ni páginas independientes por servicio. | CU-01 | R05F02 |
| Buscar y filtrar merchandising | En IF-09, mediante búsqueda por nombre y filtro por categoría. | CU-05 | R11F04 |
| Presentar el resultado del registro | Asociado a IF-11, con confirmación o errores; no se ha acordado una pantalla independiente de confirmación. | CU-06 | R01F01 |
| Cerrar sesión | Acción sobre la sesión autenticada, sin pantalla específica; su ubicación queda pendiente. | CU-07 | R02F02 |
| Cambiar correo electrónico o contraseña | Procedimientos del perfil propio (IF-14), sin decidir páginas independientes para cada formulario. | CU-08 | R01F03, R01F04 |
| Reservar una plaza en un evento | Desde IF-07, con acción, confirmación y resultado; autenticación y membresía activa si el evento es exclusivo. Los eventos informativos no ofrecen reserva. | CU-11 | R07F01, R07F02, R10F01, R10F02, R04F06 |
| Reservar una plaza en una salida | Desde IF-08, con acción, confirmación y resultado; cuenta y membresía activas, aunque sea gratuita. | CU-12 | R08F01, R08F02, R10F01, R10F02, R04F06 |
| Cancelar una reserva propia | Desde IF-17, dentro de las condiciones de CU-14, conservando el historial y devolviendo los créditos consumidos cuando corresponda. | CU-14 | R10F04, R04F07 |
| Descargar un GPX | Desde IF-05 o IF-08, cuando exista archivo y el contexto esté autorizado; exige cuenta y membresía activas. Una ruta no publicada puede ofrecer el GPX desde una salida accesible sin incorporarse al catálogo público. | CU-15 | R06F05 |

Las reservas de eventos, salidas y aparcamiento conservan todas las comprobaciones de acceso, plazo, capacidad, duplicidad y créditos de sus casos de uso. Las confirmaciones, rechazos, errores y resultados de las operaciones podrán presentarse mediante estados o componentes asociados a la interfaz de origen; no se decide todavía su formato ni se convierten automáticamente en nuevas páginas.

### 3.5. Inventario de gestión de establecimientos — CU-16–CU-22

[CONFIRMADO]

**«Gestión de establecimientos»** será un espacio independiente de **«Mi cuenta»**, destinado a las funciones de gestión local. Gestores y administradores conservarán su acceso normal al espacio personal y utilizarán las mismas interfaces de gestión, sin duplicar listados ni formularios únicamente por el rol.

El gestor trabajará exclusivamente sobre su establecimiento asignado; sin asignación no podrá ejercer la gestión local. El administrador general podrá seleccionar el establecimiento sobre el que desea operar. Este contexto delimita los recursos gestionados, sin decidir todavía un menú, rutas URL ni la presentación de la selección. El backend comprobará la cuenta activa, los permisos, el ámbito autorizado y las restricciones de cada operación conforme a [actores y permisos](02_actores_y_permisos.md#5-gestor-de-establecimiento).

Las siguientes entradas son ámbitos funcionales: identifican consultas, listados, formularios y acciones necesarios, sin presuponer una única página por ámbito ni definir un dashboard de gestión.

| ID | Ámbito funcional acordado | Caso de uso | Funciones RFTP principales | Alcance y elementos de interfaz |
| --- | --- | --- | --- | --- |
| IF-19 | Información operativa del establecimiento | [CU-16](04_casos_de_uso.md#cu-16--gestionar-información-operativa-del-establecimiento) | R05F04 | Consulta y formularios de edición de horarios, contacto, imágenes, disponibilidad operativa de servicios existentes y avisos. No comprende datos corporativos ni estructurales. |
| IF-20 | Gestión de eventos | [CU-17](04_casos_de_uso.md#cu-17--gestionar-eventos-del-establecimiento) | R07F01, R07F03, R07F04, R07F05, R10F05, R04F07 | Listado y consulta de estados; formularios de creación y edición según modalidad; acciones de publicación, retirada y cancelación completa, sujetas al estado y las reservas. |
| IF-21 | Gestión de salidas organizadas | [CU-18](04_casos_de_uso.md#cu-18--gestionar-salidas-organizadas) | R08F01, R08F03, R08F04, R08F05, R06F06, R10F05, R04F07 | Listado y consulta de salidas; formularios de creación y edición con selección de ruta autorizada; publicación, retirada y cancelación completa conforme a sus restricciones. |
| IF-22 | Gestión de rutas del establecimiento | [CU-19](04_casos_de_uso.md#cu-19--crear-y-gestionar-rutas-del-establecimiento) | R06F01, R06F03, R06F05, R06F06 | Consulta de rutas y responsabilidad actual, distinguiendo las modificables; formularios de creación y edición, puntos ordenados, imágenes y GPX opcional, con protección del recorrido cuando corresponda. |
| IF-23 | Gestión de bloques de aparcamiento | [CU-20](04_casos_de_uso.md#cu-20--gestionar-bloques-de-aparcamiento) | R09F01, R09F03, R09F04, R09F05, R10F05, R04F07 | Listado de bloques y estados; formularios de creación y modificación de fecha, franja, capacidad y coste; cancelación completa. No existe publicación ni retirada independiente de bloques. |
| IF-24 | Gestión de reservas y participantes | [CU-21](04_casos_de_uso.md#cu-21--gestionar-reservas-y-participantes-del-establecimiento) | R10F01, R10F03, R10F04, R04F07 | Consulta de reservas, estados y participantes de eventos, salidas y bloques del ámbito autorizado; datos personales mínimos y acción de cancelación administrativa individual antes de finalizar el servicio. |
| IF-25 | Gestión de créditos promocionales | [CU-22](04_casos_de_uso.md#cu-22--gestionar-créditos-promocionales-del-establecimiento) | R04F01, R04F04, R04F05 | Consulta de saldo e historial promocionales; formulario de transferencia con beneficiario, cantidad y motivo o concepto; presentación del resultado y saldo actualizado. No incluye ajustes administrativos de saldo. |

La Agenda pública unificada no unifica las operaciones administrativas de eventos y salidas: IF-20 e IF-21 conservan sus respectivos formularios, modalidades, datos y restricciones. Para seleccionar la ruta de una salida, el gestor podrá utilizar rutas publicadas del catálogo o rutas no publicadas que continúen bajo gestión de su establecimiento, con recorrido completo y correctamente ordenado; la selección respetará el ámbito autorizado de cada actor.

La retirada de publicación y la cancelación completa son acciones distintas. La retirada conserva el recurso y su historial y respeta la protección de reservas futuras confirmadas; la cancelación gestiona las reservas afectadas y las devoluciones de créditos cuando correspondan. Las reglas completas permanecen en CU-17, CU-18 y CU-20. La cancelación individual de IF-24 se mantiene diferenciada de la cancelación completa del recurso.

IF-22 no incorpora la publicación oficial de rutas como operación del gestor. Esta corresponde exclusivamente al administrador general en CU-27; la primera publicación transfiere permanentemente la responsabilidad a la administración central y una retirada posterior no devuelve la gestión al establecimiento original. La administración global y la publicación oficial se recogen en IF-30.

IF-24 limita los datos personales a los necesarios para gestionar la actividad o reserva, sin acceso general al perfil privado del participante. Sigue pendiente decidir si la consulta de participantes se integra en las fichas administrativas de cada actividad, en una sección general o en ambas.

IF-25 mantiene separados los créditos promocionales del establecimiento y los créditos personales de IF-16. La transferencia utiliza saldo disponible y una cantidad entera positiva, identifica al beneficiario y conserva su motivo e historial. R04F04 se cita como contexto del saldo promocional: sus ajustes exclusivos del administrador general corresponden a CU-26 y no se incorporan a este inventario de gestión local.

Las acciones de publicación, retirada, cancelación y transferencia, junto con sus confirmaciones, resultados y errores, se asocian a sus ámbitos funcionales; no se crean páginas independientes para cada operación ni se decide todavía su presentación.

### 3.6. Inventario de administración general — CU-23–CU-29

[CONFIRMADO]

Este bloque reúne los ámbitos exclusivos del administrador general, conforme a [sus permisos](02_actores_y_permisos.md#6-administrador-general) y a las especificaciones enlazadas en cada entrada. Requiere cuenta activa, autenticación y autorización del backend. Los identificadores representan ámbitos funcionales, sin presuponer páginas independientes ni duplicar las interfaces compartidas de gestión de establecimientos.

| ID | Ámbito funcional acordado | Caso de uso | Funciones RFTP principales | Alcance y elementos de interfaz |
| --- | --- | --- | --- | --- |
| IF-26 | Administración de establecimientos | [CU-23](04_casos_de_uso.md#cu-23--administrar-establecimientos) | R05F03, R05F05 | Listado y consulta de establecimientos activos e inactivos; formularios de creación, edición estructural y configuración de servicios; acciones de desactivación y reactivación. La edición operativa reutiliza IF-19 cuando corresponda. |
| IF-27 | Administración de usuarios y roles | [CU-24](04_casos_de_uso.md#cu-24--administrar-cuentas-y-roles-de-usuario) | R01F05, R02F04, R02F03, R10F05 | Listado y consulta de cuentas y estados; activación y desactivación; asignación, cambio y retirada del rol administrativo; asignación, reasignación o retirada de establecimiento a gestores. |
| IF-28 | Gestión de solicitudes de membresía | [CU-25](04_casos_de_uso.md#cu-25--confirmar-activaciones-y-renovaciones-de-membresía) | R03F02, R03F03, R03F04, R04F02 | Listado y consulta de solicitudes pendientes, modalidades y condiciones aceptadas; confirmación administrativa de activaciones y renovaciones; resultado, vigencia y créditos asignados cuando correspondan. |
| IF-29 | Ajustes administrativos de créditos | [CU-26](04_casos_de_uso.md#cu-26--realizar-ajustes-administrativos-de-créditos) | R04F03, R04F04 | Selección de usuario o establecimiento y consulta de saldos y movimientos; formularios diferenciados de incremento y reducción, con cantidad, motivo predefinido, comentario justificativo y confirmación explícita; resultado y saldo actualizado. |
| IF-30 | Administración global de rutas | [CU-27](04_casos_de_uso.md#cu-27--administrar-rutas-y-su-publicación-oficial) | R06F01, R06F04, R06F05 | Consulta de todas las rutas, origen, estado y responsabilidad de gestión; creación y edición administrativa de datos, puntos, imágenes y GPX; publicación oficial y retirada. Reutiliza los elementos de edición de IF-22 cuando corresponda. |
| IF-31 | Administración de merchandising | [CU-28](04_casos_de_uso.md#cu-28--gestionar-el-catálogo-global-de-merchandising) | R11F01, R11F02, R11F03 | Listado y consulta de productos y estados; formularios de creación y edición, categorías predefinidas e imágenes; publicación, retirada y nueva publicación conforme a los requisitos del producto. |
| IF-32 | Consulta del registro de trazabilidad | [CU-29](04_casos_de_uso.md#cu-29--consultar-el-registro-de-trazabilidad) | R12F01, R12F03, R12F04 | Listado de operaciones administrativas con fecha, responsable u origen automático, tipo y recurso afectado; consulta de información adicional cuando exista. Acceso exclusivo del administrador y comportamiento estrictamente de lectura. |

IF-26 mantiene diferenciadas la configuración estructural y la edición operativa de IF-19, sin duplicar formularios únicamente por el rol. La configuración de servicios utiliza el catálogo común de tipos, sin administrarlo mediante un ámbito independiente. Desactivar un establecimiento exige que no tenga reservas futuras confirmadas y no las cancela automáticamente.

En IF-27, cada cuenta conserva cero o un rol administrativo y cada gestor como máximo un establecimiento asignado. La desactivación de una cuenta impide sus operaciones privadas, cancela sus reservas futuras confirmadas y devuelve los créditos consumidos, conservando los datos e históricos. No se incorpora eliminación física de usuarios ni un sistema de múltiples roles simultáneos.

IF-28 se relaciona con las solicitudes personales de IF-15, sin sustituir la aceptación del usuario. La confirmación respeta condiciones aceptadas vigentes, modalidades, fechas y asignaciones de créditos; si cambia el mes pendiente, requiere recálculo y nueva aceptación. No incorpora pagos online ni renovación automática.

IF-29 distingue los ajustes de las transferencias promocionales de IF-25. Cada ajuste requiere una cantidad entera positiva, motivo predefinido, comentario y confirmación expresa; ninguna reducción puede producir saldo negativo. Los movimientos históricos no se editan ni eliminan: las correcciones generan nuevos movimientos compensatorios.

IF-30 conserva la protección del recorrido y del GPX cuando la ruta está asociada a una salida no finalizada con reservas confirmadas, también frente al administrador general. La primera publicación transfiere permanentemente la responsabilidad a gestión central; la retirada conserva esa responsabilidad y las relaciones históricas. No se crea un sistema independiente de solicitudes de publicación, modificación o retirada.

IF-31 administra el catálogo global que se consulta públicamente en IF-09 e IF-10. La publicación exige los datos e imagen principal válidos definidos en CU-28; la retirada conserva el producto. No incluye existencias, pedidos, carrito, pagos ni eliminación física de productos.

IF-32 consulta el registro común y no sustituye los historiales funcionales autorizados en las interfaces personales y de gestión local. No permite edición, eliminación, exportaciones, estadísticas ni dashboard de auditoría. La generación de registros sigue siendo un comportamiento transversal del backend, no una acción manual de esta interfaz.

Las confirmaciones, resultados y errores de estas operaciones permanecen asociados a sus ámbitos funcionales; no determinan páginas específicas ni su presentación visual.

### 3.7. Cobertura del inventario y decisiones pendientes

**Estado:** INVENTARIO FUNCIONAL INICIAL DE CU-01–CU-29 COMPLETO — CONTINÚA EL DISEÑO DE NAVEGACIÓN E INTERFACES.

Las tablas de 3.2–3.6 cubren los 29 casos de uso mediante IF-01–IF-32 y las acciones integradas, con referencias a las funciones RFTP correspondientes. Los identificadores no equivalen a un número definitivo de páginas. La parte pública y los espacios personales, de gestión local y de administración central mantienen los ámbitos y oportunidades de reutilización descritos.

[PENDIENTE DE DISEÑO]

Permanecen pendientes:

- La organización detallada de áreas y navegación, las rutas URL y sus jerarquías, los elementos del menú y los mecanismos visuales de cambio entre espacios.
- Los recorridos por actor, los layouts y componentes compartidos, la identidad visual y el diseño de pantallas y formularios, incluida la presentación de la selección de establecimiento y los filtros de la Agenda.
- Responsive, accesibilidad y estados concretos de interacción, confirmaciones, errores y resultados.
- Los diagramas y wireframes.
- **Consulta administrativa de participantes:** ubicación en las fichas de actividad, en una sección general o en ambas, pendiente de acordar.
- Las demás decisiones expresamente abiertas en los documentos de referencia, sin considerarlas resueltas por completar el inventario.

La recuperación de contraseña continúa pendiente de decisión funcional y no se incorpora al inventario confirmado. El nombre «Agenda» es provisional; se conserva «Mi cuenta» para el área personal, sin introducir terminología de marca adicional.

El cierre del inventario funcional inicial no finaliza la fase de navegación e interfaces ni acredita implementación o pruebas. Los apartados 4 a 11 mantienen su estado pendiente de desarrollo.

## 4. Áreas, rutas y mapa de navegación

[PENDIENTE DE DISEÑO]

Definir la organización de las áreas públicas, personales y administrativas.

Establecer la jerarquía de URLs, navegación entre vistas, rutas dinámicas, accesos protegidos y comportamiento ante rutas inexistentes.

Elaborar un diagrama esquemático de navegación coherente con React Router y con el inventario de interfaces aprobado.

## 5. Recorridos principales por actor

[PENDIENTE DE DISEÑO]

Documentar los recorridos necesarios para completar las interacciones principales de visitantes, usuarios registrados, socios, gestores y administradores.

Incluir las transiciones relacionadas con autenticación, membresías, reservas y restricciones de acceso cuando afecten a la experiencia de navegación.

Reutilizar las especificaciones existentes de los casos de uso sin reproducir íntegramente sus flujos.

## 6. Layouts y navegación compartida

[PENDIENTE DE DISEÑO]

Definir las estructuras compartidas de las áreas de la aplicación, incluyendo cabeceras, pies, menús, navegación contextual y distribución del contenido.

Determinar los elementos reutilizables y su adaptación a los distintos actores y dispositivos.

## 7. Identidad visual y componentes

[PENDIENTE DE DISEÑO]

Explorar y seleccionar una dirección visual coherente con la identidad de CafeRacer y su temática motera.

Concretar paleta cromática, tipografía, jerarquía visual, espaciado, iconografía y demás elementos necesarios.

Establecer el sistema inicial de Design Tokens y los criterios de diseño para los componentes compartidos, de acuerdo con AT-15.

La identidad visual definitiva todavía no está decidida.

## 8. Diseño funcional de las pantallas

[PENDIENTE DE DISEÑO]

Describir las estructuras, contenidos y acciones de las principales interfaces identificadas.

Precisar campos, agrupaciones, controles y comportamientos de interacción cuando sea necesario para su implementación.

Respetar las validaciones, estados y restricciones funcionales establecidos en el RFTP y en los casos de uso.

## 9. Diseño responsive y accesibilidad

[PENDIENTE DE DISEÑO]

Definir la adaptación a móvil, tablet y escritorio, incluyendo cambios en distribución, navegación, tablas, formularios y componentes cuando corresponda.

Establecer criterios de accesibilidad y usabilidad aplicables a la interfaz: semántica, navegación por teclado, foco, contraste, etiquetado y comunicación accesible de estados y errores.

Concretar los criterios de validación durante el diseño y ejecutar las comprobaciones correspondientes durante la implementación.

## 10. Estados de interfaz e interacción

[PENDIENTE DE DISEÑO]

Definir el comportamiento visual y funcional ante:

- Carga y actualización de datos.
- Ausencia de resultados.
- Validaciones y errores de formularios.
- Confirmación o rechazo de operaciones.
- Errores de comunicación y respuestas del servidor.
- Sesión expirada o cuenta desactivada.
- Acceso no autorizado o recurso inexistente.
- Restricciones de membresía, disponibilidad, reservas y créditos.

Distinguir las respuestas de interfaz de las reglas de negocio y garantías de seguridad que deberá ejecutar el backend.

## 11. Diagramas, wireframes y seguimiento

Los recursos existentes se consultan en sus documentos de origen: los cuatro [diagramas UML de casos de uso](04_casos_de_uso.md#6-diagramas-de-casos-de-uso), el [modelo conceptual E/R](05_modelo_de_datos.md#313-diagrama-entidad-relación), el [modelo lógico-relacional](05_modelo_de_datos.md#46-diagrama-de-la-base-de-datos) y los [diagramas UML de componentes y despliegue](06_arquitectura.md#10-diagramas-de-arquitectura). No se duplican en esta fase.

El diagrama de navegación y los wireframes representativos corresponden a este documento y todavía no se han elaborado. Se utilizará preferentemente Draw.io para los diagramas técnicos, conservando fuentes `.drawio` y exportaciones SVG en `docs/diagrams/`, según el [índice documental](00_indice.md#2-diagramas-y-recursos-técnicos).

La necesidad de un diagrama de clases para la memoria académica permanece pendiente de valoración; esta revisión no decide su elaboración ni su contenido.

### 11.1. Diagrama de navegación

[PENDIENTE]

Elaborar un diagrama esquemático de navegación que refleje las áreas, vistas y principales conexiones aprobadas.

Conservar una fuente editable en Draw.io y una exportación SVG legible para documentación y memoria.

### 11.2. Wireframes e interfaces representativas

[PENDIENTE]

Preparar representaciones de las interfaces principales y su adaptación a diferentes dispositivos.

Seleccionar las vistas representativas una vez aprobado el inventario, priorizando estructuras reutilizables y recorridos funcionalmente significativos.

No se establece inicialmente una cantidad fija de wireframes.

### 11.3. Registro de decisiones y aspectos pendientes

[SEGUIMIENTO ACTIVO]

Mantener identificadas las decisiones confirmadas de esta fase, sus fundamentos y las cuestiones todavía pendientes.

Registrar las relaciones con los requisitos, casos de uso y decisiones técnicas afectadas cuando corresponda.

Las modificaciones futuras conservarán la coherencia con la documentación estable y distinguirán el diseño previsto de la implementación y las pruebas efectivamente realizadas.
