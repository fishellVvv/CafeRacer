# 07 · Navegación e interfaces

## Estado del documento

**Estado:** DISEÑO PREVIO APROBADO — INVENTARIO IF-01–IF-34 — IMPLEMENTACIÓN VERIFICADA POR INCREMENTOS. REVISIÓN VISUAL Y ACCESIBILIDAD GLOBAL PENDIENTES.

Este documento define progresivamente la navegación, organización funcional, interfaces y sistema visual de CafeRacer.

Su objetivo es proporcionar una referencia estable para implementar el frontend y elaborar los apartados correspondientes de la memoria académica del TFG.

El cierre documental del 01/11/2026 registra la aprobación definitiva por el autor de ambos mapas de navegación y del diseño visual representativo realizado en Figma. Se distinguen las decisiones funcionales confirmadas, los valores utilizados en las maquetas, los recursos gráficos provisionales y las concreciones técnicas y verificaciones todavía pendientes. Las maquetas actuales constituyen la referencia visual previa a la implementación.

El [seguimiento de implementación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) delimita las interfaces verificadas en local. I01–I03 cubren la consulta pública, la identidad y la gestión de contenidos. I04 e I05 añaden membresías, créditos y reservas. I06.1 incorpora galerías y GPX con comprobaciones manuales en Development, I06.3 la consulta de auditoría IF-32 y los dashboards IF-33 e IF-34, e I06.4 la desactivación completa desde IF-27. El autor confirma la revisión visual de IF-01–IF-34 y la regresión local integra los recorridos adaptados, conforme a la [bitácora](10_bitacora_de_desarrollo.md#cierre-de-la-regresión-local-y-revisión-visual). Quedan pendientes la evaluación completa de accesibilidad y el cierre de la validación en producción.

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

Este documento concretará las interfaces de las funcionalidades ya confirmadas. Las vistas de resumen IF-33 e IF-34 y las revisiones de navegación de P-03 reutilizan información y operaciones existentes, sin nuevos requisitos, casos de uso, permisos, reglas de negocio, entidades ni decisiones arquitectónicas.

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
- Publicación oficial de rutas exclusiva del administrador, con transferencia permanente a gestión central desde la primera publicación, y descarga GPX ordinaria protegida por membresía, con revisión administrativa directa de IF-30 según API-183 (R06; CU-15, CU-19 y CU-27).
- Merchandising informativo de gestión central y registro común de trazabilidad de solo lectura, reservado al administrador general (R11 y R12; CU-28 y CU-29).

Las reglas completas se mantienen en los documentos de referencia. La incorporación de recuperación de contraseña continúa pendiente de decisión conforme a R01F04; no se presupone una interfaz para ella.

### 2.3. Restricciones de arquitectura

Conforme a AT-01, AT-09 y AT-13–AT-15 de arquitectura:

- React SPA con JavaScript/JSX y Vite.
- React Router Data Mode con `createBrowserRouter` y `RouterProvider`, rutas anidadas y layouts compartidos; implementados y verificados localmente según AT-13.
- Organización del frontend por funcionalidades.
- TanStack Query y `fetch` para datos del servidor.
- CSS Modules, CSS estándar y Design Tokens mediante propiedades personalizadas.
- Diseño responsive mediante capacidades nativas de CSS.
- Sesiones gestionadas por el backend.
- Autorización efectiva y validación obligatoria en el servidor.

React y la API utilizarán el mismo origen web. Las rutas del frontend permanecerán diferenciadas de `/api/*`, reservado para la API; el acceso directo y la recarga de rutas deberán respetar el fallback de la SPA, la API y los recursos estáticos, conforme a AT-13.

Se mantienen HTML semántico, accesibilidad y SEO básico compatible con CSR según AT-13. AC-01 fija WCAG 2.2 AA como objetivo en 9; EI-01 define en 10 el tratamiento común de validaciones y errores conforme a AT-08. Los textos y la presentación final de los mensajes siguen pendientes.

Las áreas y rutas principales se definen en 4; los recorridos y layouts, en 5 y 6; identidad, componentes conceptuales y familias, en 7 y 8; responsive y accesibilidad, en 9; y estados de interacción, en 10. El diseño representativo y sus recursos se recogen en 11.2; permanecen pendientes su traducción técnica, los ajustes justificados y las comprobaciones reales.

---

## 3. Inventario de interfaces y trazabilidad

**Estado:** INVENTARIO IF-01–IF-34 COMPLETO — CU-01–CU-29 Y DOS VISTAS ADICIONALES DE RESUMEN — PATRONES FUNCIONALES DOCUMENTADOS.

### 3.1. Criterios generales de identificación

[CONFIRMADO]

Este inventario registra las vistas, ámbitos funcionales, secciones, formularios y acciones acordados para el área pública, la cuenta personal, la gestión de establecimientos y la administración general. Se apoya en las [especificaciones de CU-01–CU-29](04_casos_de_uso.md#5-especificación-detallada-de-casos-de-uso) y en sus [funciones RFTP](03_requisitos_rftp.md#3-requisitos-rftp), sin reproducir sus flujos ni modificar sus reglas.

- Los identificadores `IF-XX` son referencias propias del inventario documental. No identifican rutas implementadas, componentes ni endpoints.
- Una entrada puede representar una vista, un ámbito funcional, una sección o un formulario. La identificación funcional no decide por sí sola su separación en páginas ni fija el número definitivo de pantallas.
- Las tablas recogen las relaciones funcionales principales. Se mantienen las condiciones transversales de estado de cuenta, autorización y protección de recursos privados de R02F03, R02F05 y R02F06.
- Las fichas públicas de establecimientos, rutas, eventos, salidas y productos se comparten entre visitantes y usuarios autenticados. Sus acciones se adaptarán a autenticación, membresía y permisos; la autorización efectiva seguirá correspondiendo al backend.
- Las confirmaciones, errores y resultados no originan automáticamente nuevas páginas: podrán resolverse mediante estados o componentes, cuya presentación queda pendiente.

Las vistas e integraciones descritas a continuación están acordadas. El apartado 4 concreta áreas, rutas principales, accesos y navegación contextual; 5 y 6 desarrollan recorridos y layouts; 7 y 8 establecen identidad visual y patrones funcionales. Los apartados 9 y 10 completan el diseño general responsive, de accesibilidad y estados. Las maquetas representativas completan el diseño visual previo según 11.2; el seguimiento por incremento registra su implementación y las pruebas ejecutadas.

Dentro de la misma SPA se diferencian tres espacios funcionales privados, junto con la consulta pública ya inventariada:

- **Mi cuenta:** espacio personal de todos los usuarios autenticados con cuenta activa.
- **Gestión de establecimientos:** operaciones de gestión local compartidas por gestores y administradores, dentro de sus respectivos ámbitos autorizados.
- **Administración general:** operaciones centrales exclusivas del administrador general.

El administrador conserva su cuenta personal, utiliza las interfaces compartidas seleccionando el establecimiento correspondiente y accede a las operaciones centrales. El gestor solo administra su establecimiento asignado y no accede a Administración general. La membresía permanece independiente del rol y la autorización efectiva corresponde siempre al backend. Esta separación funcional pertenece a una sola SPA. P-03 confirma dos dashboards sencillos como entradas de gestión y administración, IF-33 e IF-34, sin funciones analíticas adicionales; su navegación se concreta en el apartado 4.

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
| IF-06 | Agenda unificada de actividades | CU-04 | R07F02, R08F02 | Consulta conjunta de eventos y salidas publicados; filtro Todos, Eventos y Salidas, con próximas actividades como presentación inicial según P-04. |
| IF-07 | Ficha individual de evento | CU-04 | R07F01, R07F02 | Información del evento y sus condiciones; reserva solo si es reservable. |
| IF-08 | Ficha individual de salida organizada | CU-04 | R08F01, R08F02 | Información de la actividad y del recorrido asociado, aunque la ruta no esté publicada. |
| IF-09 | Catálogo de merchandising | CU-05 | R11F04 | Productos publicados, con búsqueda por nombre y filtro por categoría integrados. |
| IF-10 | Ficha individual de producto | CU-05 | R11F04 | Información del producto y consulta presencial de disponibilidad, sin operaciones comerciales. |
| IF-11 | Formulario de registro | CU-06 | R01F01 | Creación de cuenta y presentación del resultado y errores, sin página de confirmación independiente acordada. |

Los eventos y las salidas compartirán una entrada pública denominada **«Agenda»**. Esta agrupación mantiene fichas individuales, tipos de actividad y reglas de negocio; sus rutas se concretan en 4.2 y el patrón de listado y filtro sencillo confirmado por P-04, en 8.2.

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

El inicio de **«Mi cuenta»** será una vista de resumen sencilla con estado y vigencia de membresía, saldo de créditos, próximas reservas y acceso a los datos del perfil y a las secciones personales. Reutiliza las consultas de CU-08, CU-09, CU-10 y CU-14; no añade gráficos estadísticos ni nuevas funcionalidades. La estructura se concreta en 6.3 y los patrones de consulta y formularios, en 8.5; su composición representativa está elaborada en Figma según 11.2, sin acreditar implementación.

El formulario de inicio de sesión permite acceder al área privada y no exige una sesión previa. Las restantes interfaces de esta tabla requieren autenticación y cuenta activa, respetando la titularidad de los datos.

El aparcamiento tendrá una entrada general y también podrá iniciarse desde IF-03, con el establecimiento preseleccionado. Tanto la consulta de disponibilidad como la reserva requieren autenticación, sin exigir membresía activa. Sus accesos y ruta independiente se concretan en 4.3 y 4.6, con presentación representativa de escritorio y móvil elaborada según 11.2.

CU-11, CU-12 y CU-15 reutilizan las fichas públicas según 3.4; no se crean versiones privadas duplicadas de esas fichas.

### 3.4. Funcionalidades integradas y acciones sin página propia

[CONFIRMADO]

| Funcionalidad o acción | Integración acordada | Casos de uso | Funciones RFTP principales |
| --- | --- | --- | --- |
| Localizar el establecimiento más cercano | En la consulta de establecimientos (IF-02), con resultado y acceso a IF-03; sin pantalla independiente. Solo se solicita autorización de geolocalización al activar la función y se conserva la consulta manual. | CU-01, CU-02 | R05F02, R05F06 |
| Consultar servicios de un establecimiento | Tipo y disponibilidad en IF-02. IF-03 muestra el detalle de los servicios disponibles. | CU-01 | R05F02 |
| Buscar y filtrar merchandising | En IF-09, mediante búsqueda por nombre y filtro por categoría. | CU-05 | R11F04 |
| Presentar el resultado del registro | Asociado a IF-11, con confirmación o errores; no se ha acordado una pantalla independiente de confirmación. | CU-06 | R01F01 |
| Cerrar sesión | Acción sobre la sesión autenticada, sin pantalla específica; integrada en la cabecera global según L-01, con presentación concreta pendiente. | CU-07 | R02F02 |
| Cambiar correo electrónico o contraseña | Procedimientos del perfil propio (IF-14), sin decidir páginas independientes para cada formulario. | CU-08 | R01F03, R01F04 |
| Reservar una plaza en un evento | Desde IF-07, con acción, confirmación y resultado; autenticación y membresía activa si el evento es exclusivo. Los eventos informativos no ofrecen reserva. | CU-11 | R07F01, R07F02, R10F01, R10F02, R04F06 |
| Reservar una plaza en una salida | Desde IF-08, con acción, confirmación y resultado; cuenta y membresía activas, aunque sea gratuita. | CU-12 | R08F01, R08F02, R10F01, R10F02, R04F06 |
| Cancelar una reserva propia | Desde IF-17, dentro de las condiciones de CU-14, conservando el historial y devolviendo los créditos consumidos cuando corresponda. | CU-14 | R10F04, R04F07 |
| Descargar un GPX | Desde IF-05 o IF-08, cuando exista archivo y el contexto esté autorizado; exige cuenta y membresía activas. Una ruta no publicada puede ofrecer el GPX desde una salida accesible sin incorporarse al catálogo público. | CU-15 | R06F05 |

Las reservas de eventos, salidas y aparcamiento conservan todas las comprobaciones de acceso, plazo, capacidad, duplicidad y créditos de sus casos de uso. Las confirmaciones, rechazos, errores y resultados se asociarán a la interfaz de origen según EI-01, con diálogos de uso selectivo conforme a 10.4. Su materialización en componentes reales y su verificación corresponden a implementación y pruebas, sin originar automáticamente nuevas páginas.

### 3.5. Inventario de gestión de establecimientos — CU-16–CU-22

[CONFIRMADO]

**«Gestión de establecimientos»** será un espacio independiente de **«Mi cuenta»**, destinado a las funciones de gestión local. Gestores y administradores conservarán su acceso normal al espacio personal y utilizarán las mismas interfaces de gestión, sin duplicar listados ni formularios únicamente por el rol.

El gestor trabajará exclusivamente sobre su establecimiento asignado; sin asignación no podrá ejercer la gestión local. El administrador general podrá seleccionar el establecimiento sobre el que desea operar. Este contexto delimita los recursos gestionados y se identifica en la URL según 4.4, sin decidir la presentación de la selección. El backend comprobará la cuenta activa, los permisos, el ámbito autorizado y las restricciones de cada operación conforme a [actores y permisos](02_actores_y_permisos.md#5-gestor-de-establecimiento).

IF-19–IF-25 identifican ámbitos de consulta, listados, formularios y acciones sin presuponer una única página por ámbito. IF-33 es la vista adicional de resumen confirmada por P-03 y la entrada habitual al establecimiento, sin ampliar las funciones locales.

| ID | Ámbito funcional acordado | Caso de uso | Funciones RFTP principales | Alcance y elementos de interfaz |
| --- | --- | --- | --- | --- |
| IF-19 | Información operativa del establecimiento | [CU-16](04_casos_de_uso.md#cu-16--gestionar-información-operativa-del-establecimiento) | R05F04 | Consulta y formularios de edición de horarios, contacto, imágenes, disponibilidad operativa de servicios existentes y avisos. No comprende datos corporativos ni estructurales. |
| IF-20 | Gestión de eventos | [CU-17](04_casos_de_uso.md#cu-17--gestionar-eventos-del-establecimiento) | R07F01, R07F03, R07F04, R07F05, R10F05, R04F07 | Listado y consulta de estados; formularios de creación y edición según modalidad; acciones de publicación, retirada y cancelación completa, sujetas al estado y las reservas. |
| IF-21 | Gestión de salidas organizadas | [CU-18](04_casos_de_uso.md#cu-18--gestionar-salidas-organizadas) | R08F01, R08F03, R08F04, R08F05, R06F06, R10F05, R04F07 | Listado y consulta de salidas; formularios de creación y edición con selección de ruta autorizada; publicación, retirada y cancelación completa conforme a sus restricciones. |
| IF-22 | Gestión de rutas del establecimiento | [CU-19](04_casos_de_uso.md#cu-19--crear-y-gestionar-rutas-del-establecimiento) | R06F01, R06F03, R06F05, R06F06 | Consulta de rutas y responsabilidad actual, distinguiendo las modificables; formularios de creación y edición, puntos ordenados, imágenes y GPX opcional, con protección del recorrido cuando corresponda. |
| IF-23 | Gestión de bloques de aparcamiento | [CU-20](04_casos_de_uso.md#cu-20--gestionar-bloques-de-aparcamiento) | R09F01, R09F03, R09F04, R09F05, R10F05, R04F07 | Listado de bloques y estados; formularios de creación y modificación de fecha, franja, capacidad y coste; cancelación completa. No existe publicación ni retirada independiente de bloques. |
| IF-24 | Gestión de reservas y participantes | [CU-21](04_casos_de_uso.md#cu-21--gestionar-reservas-y-participantes-del-establecimiento) | R10F01, R10F03, R10F04, R04F07 | Consulta de reservas, estados y participantes de eventos, salidas y bloques del ámbito autorizado; datos personales mínimos y acción de cancelación administrativa individual antes de finalizar el servicio. |
| IF-25 | Gestión de créditos promocionales | [CU-22](04_casos_de_uso.md#cu-22--gestionar-créditos-promocionales-del-establecimiento) | R04F01, R04F04, R04F05 | Consulta de saldo e historial promocionales; formulario de transferencia con beneficiario, cantidad y motivo o concepto; presentación del resultado y saldo actualizado. No incluye ajustes administrativos de saldo. |
| IF-33 | Dashboard del establecimiento | CU-17, CU-18, CU-20, CU-21, CU-22 | R07F03, R08F03, R09F03, R10F03, R04F01 | Resúmenes de próximos eventos y salidas, reservas futuras confirmadas, próximos bloques y saldo promocional; listados breves de actividades y bloques y accesos a crear eventos, salidas y bloques. Datos limitados al establecimiento autorizado; desarrollo en 8.7. |

**Implementación local de I03.5:** [IF-19](../frontend/src/features/management/OperationalInfoPage/OperationalInfoPage.jsx), en `/gestion/establecimientos/:establecimientoId/informacion`, consulta y edita horarios, contacto, avisos y disponibilidad de servicios en el ámbito autorizado. La gestión de imágenes se incorporó después en I06.1. La [verificación integrada](10_bitacora_de_desarrollo.md#i035--cierre-local-de-gestión-de-establecimientos-y-servicios) no acredita accesibilidad global ni IF-33.

La Agenda pública unificada no unifica las operaciones administrativas de eventos y salidas: IF-20 e IF-21 conservan sus respectivos formularios, modalidades, datos y restricciones. Para seleccionar la ruta de una salida, el gestor podrá utilizar rutas publicadas del catálogo o rutas no publicadas que continúen bajo gestión de su establecimiento, con recorrido completo y correctamente ordenado; la selección respetará el ámbito autorizado de cada actor.

**Estado local de I03.7:** [IF-20](../frontend/src/features/management/ManagedEventsPage/ManagedEventsPage.jsx) e [IF-21](../frontend/src/features/management/ManagedRidesPage/ManagedRidesPage.jsx) implementan consulta, creación, edición y acciones de publicación, retirada y cancelación completa en el ámbito autorizado, con integración de Agenda y fichas públicas. La [bitácora](10_bitacora_de_desarrollo.md#i037--cierre-local-de-gestión-de-eventos-y-salidas-organizadas) recoge evidencias y límites; I06.1 incorpora las galerías y la descarga de GPX desde la salida autorizada; las cancelaciones individuales se incorporan después en I05.6; las confirmaciones se incorporan después en I05.2 e I05.3.

La retirada de publicación y la cancelación completa son acciones distintas. La retirada conserva el recurso y su historial y respeta la protección de reservas futuras confirmadas; la cancelación gestiona las reservas afectadas y las devoluciones de créditos cuando correspondan. Las reglas completas permanecen en CU-17, CU-18 y CU-20. La cancelación individual de IF-24 se mantiene diferenciada de la cancelación completa del recurso.

**Estado local de I03.6:** IF-22 permite consultar, crear y editar datos generales y puntos cuando corresponde, con protección de borradores; I06.1 incorpora la gestión de imágenes y GPX. La evidencia y sus límites constan en la [bitácora](10_bitacora_de_desarrollo.md#i036--cierre-local-de-gestión-de-rutas).

IF-22 no incorpora la publicación oficial de rutas como operación del gestor. Esta corresponde exclusivamente al administrador general en CU-27; la primera publicación transfiere permanentemente la responsabilidad a la administración central y una retirada posterior no devuelve la gestión al establecimiento original. La administración global y la publicación oficial se recogen en IF-30.

IF-24 limita los datos personales a los necesarios para gestionar la actividad o reserva, sin acceso general al perfil privado del participante. N-05 confirma una consulta común del establecimiento, con enlaces contextuales desde eventos, salidas y bloques, según 4.4 y 4.6. La consulta se implementa posteriormente en I05.5; la cancelación individual se incorpora después en I05.6.

**Implementación de I04.5:** IF-25 está disponible en `/gestion/establecimientos/:establecimientoId/creditos`, con enlace contextual para el gestor asignado y retorno interno seguro. Revalida sesión, cuenta activa y asignación antes de consultar saldo e historial paginado; la consulta administrativa no habilita transferencias. La identificación por correo exacto muestra solo los datos autorizados y contempla el límite 429. La cantidad positiva y el concepto se revisan antes de confirmar con CSRF. Una intención incierta conserva su UUID en memoria privada durante la navegación y permite recuperación expresa con ese mismo UUID; no se inicia otra transferencia automáticamente. Se advierte al abandonar o recargar mientras siga incierta; no se persiste esa intención en almacenamiento del navegador. El resultado confirmado actualiza las consultas afectadas. La [verificación de I04.5](10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales) distingue React con HTTP simulado del recorrido real local y la revisión de escritorio/móvil. No implementa IF-33 ni las demás secciones de gestión.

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
| IF-30 | Administración global de rutas | [CU-27](04_casos_de_uso.md#cu-27--administrar-rutas-y-su-publicación-oficial) | R06F01, R06F04, R06F05 | Consulta de todas las rutas, origen, estado y responsabilidad de gestión; creación y edición administrativa de datos, puntos, imágenes y GPX; descarga directa para revisión de cualquier publicación sin membresía, publicación oficial y retirada. Reutiliza los elementos de edición de IF-22 cuando corresponda. |
| IF-31 | Administración de merchandising | [CU-28](04_casos_de_uso.md#cu-28--gestionar-el-catálogo-global-de-merchandising) | R11F01, R11F02, R11F03 | Listado y consulta de productos y estados; formularios de creación y edición, categorías predefinidas e imágenes; publicación, retirada y nueva publicación conforme a los requisitos del producto. |
| IF-32 | Consulta del registro de trazabilidad | [CU-29](04_casos_de_uso.md#cu-29--consultar-el-registro-de-trazabilidad) | R12F01, R12F03, R12F04 | Listado de operaciones administrativas con fecha, responsable u origen automático, tipo y recurso afectado; consulta de información adicional cuando exista. Acceso exclusivo del administrador y comportamiento estrictamente de lectura. |
| IF-34 | Dashboard de administración general | CU-23, CU-24, CU-25, CU-27, CU-28, CU-29 | R05F03, R01F05, R03F02, R06F04, R11F02, R12F03 | Indicadores de establecimientos activos, usuarios activos, solicitudes pendientes y rutas publicadas; solicitudes y trazabilidad recientes, y accesos a crear establecimientos, gestionar usuarios y merchandising. Resumen global de datos existentes; desarrollo en 8.8. |

IF-26 mantiene diferenciadas la configuración estructural y la edición operativa de IF-19, sin duplicar formularios únicamente por el rol. La configuración de servicios utiliza el catálogo común de tipos, sin administrarlo mediante un ámbito independiente. Desactivar un establecimiento exige que no tenga reservas futuras confirmadas y no las cancela automáticamente.

**Implementación local de I03.5:** [IF-26](../frontend/src/features/admin/AdminEstablishmentsPage/AdminEstablishmentsPage.jsx), en `/admin/establecimientos`, ofrece listado, detalle, alta, edición estructural y configuración de servicios, además de desactivación y reactivación con confirmación y recuperación por consulta ante resultado incierto. Reutiliza IF-19 para información operativa. El [cierre local](10_bitacora_de_desarrollo.md#i035--cierre-local-de-gestión-de-establecimientos-y-servicios) recoge verificaciones y límites; no acredita IF-34, imágenes ni despliegue productivo.

El refinamiento visual de IF-26 presenta búsqueda y filtro de estado sobre el listado completo y abre la consulta y las operaciones en diálogos. En el alta, horarios y servicios iniciales se editan en diálogos secundarios y permanecen en el borrador hasta confirmar la creación. El autor aprueba el diseño; la ejecución de las pruebas adaptadas queda pendiente, como se recoge en la [bitácora](10_bitacora_de_desarrollo.md#refinamiento-visual-de-if-26).

IF-30 e IF-31 disponen de una primera adaptación local a los listados, diálogos y estilos compartidos de administración. Su refinamiento visual individual y la ejecución de las pruebas afectadas permanecen pendientes.

IF-27 presenta un listado compacto con búsqueda automática y filtros combinables de rol administrativo y estado. [API-69](api/b02_usuarios_autenticacion_y_seguridad.md#api-69--listado-administrativo-de-usuarios) aplica los filtros sobre toda la colección antes de paginar. Al cambiar un filtro, la interfaz vuelve a la primera página. Cada fila abre una ficha de consulta con el nombre comercial del establecimiento asignado, cuando corresponde. La edición de rol y asignación se realiza en un diálogo independiente y requiere confirmación. La interfaz oculta las acciones sobre la propia cuenta. El refinamiento está implementado y las comprobaciones quedan pendientes de ejecución.

En IF-27, cada cuenta conserva cero o un rol administrativo y cada gestor como máximo un establecimiento asignado. La desactivación de una cuenta impide sus operaciones privadas, cancela sus reservas futuras confirmadas y devuelve los créditos consumidos, conservando los datos e históricos. No se incorpora eliminación física de usuarios ni un sistema de múltiples roles simultáneos.

IF-27 respetará la [protección de administradores generales de CU-24](04_casos_de_uso.md#cu-24--administrar-cuentas-y-roles-de-usuario). Sus rechazos se comunicarán mediante los estados de error ya previstos, conservando el estado confirmado; el backend deberá garantizar la restricción, incluida la concurrencia. Esta precisión no añade pantallas, diálogos ni cambios en las maquetas.

IF-28 se relaciona con las solicitudes personales de IF-15, sin sustituir la aceptación del usuario. La confirmación respeta condiciones aceptadas vigentes, modalidades, fechas y asignaciones de créditos; si cambia el mes pendiente, requiere recálculo y nueva aceptación. No incorpora pagos online ni renovación automática.

El diseño de IF-28 cuenta con aprobación visual del autor. El listado compacto abre una ficha con la solicitud, las condiciones y los periodos confirmados. Un diálogo anidado presenta los datos aceptados antes de confirmar. La X y Escape permiten cancelar la revisión cuando no hay una operación en curso.

El diseño de IF-29 cuenta con aprobación visual del autor. El listado de destinatarios comparte filtros y consultas con IF-26 e IF-27. Cada cuenta abre un diálogo con saldo e historial paginado; el ajuste y su confirmación se realizan en diálogos anidados. La previsualización del saldo es informativa y la confirmación actualiza saldo e historial. Ante un resultado incierto se mantiene la consulta de recuperación sin repetir el envío.

**Implementación de I04.5:** IF-29 está disponible en `/admin/creditos`, integrada en la navegación administrativa y el retorno seguro. Reutiliza la protección de IF-27, las consultas privadas por usuario y su limpieza al cambiar sesión. Permite seleccionar usuarios o establecimientos activos e inactivos, consultar saldo e historial, preparar incrementos o reducciones con motivo y comentario y revisar destinatario y operación antes de confirmar con CSRF. Cancelar no escribe; la operación en curso bloquea duplicados y el resultado confirmado actualiza los datos afectados. Ante resultado incierto se conserva la advertencia y se permite consultar saldo e historial sin reenviar el ajuste ni inferir éxito de una coincidencia. API-145 se anticipa solo para la selección completa de establecimientos, sin implementar IF-26. Las [pruebas y límites](10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales) acreditan el alcance local, sin despliegue remoto ni aprobación visual definitiva.

IF-29 distingue los ajustes de las transferencias promocionales de IF-25. Cada ajuste requiere una cantidad entera positiva, motivo predefinido, comentario y confirmación expresa; ninguna reducción puede producir saldo negativo. Los movimientos históricos no se editan ni eliminan: las correcciones generan nuevos movimientos compensatorios.

**Precisión posterior aprobada en API-B13, 03/11/2026:** IF-30 permite al administrador general autenticado y activo descargar el GPX asociado a cualquier ruta para revisarlo antes de publicar, sin membresía, mediante el endpoint directo de API-183. No altera la ruta, los permisos del gestor ni la descarga desde salidas, que conserva membresía obligatoria.

**Estado local de I03.6:** IF-30 implementa consulta y creación central, edición de datos y puntos, publicación y retirada; I06.1 añade las galerías y las operaciones GPX.

IF-30 conserva la protección del recorrido y del GPX cuando la ruta está asociada a una salida no finalizada con reservas confirmadas, también frente al administrador general. La primera publicación transfiere permanentemente la responsabilidad a gestión central; la retirada conserva esa responsabilidad y las relaciones históricas. No se crea un sistema independiente de solicitudes de publicación, modificación o retirada.

**Estado local de I03.8:** [IF-31](../frontend/src/features/admin/AdminMerchandisePage/AdminMerchandisePage.jsx), en `/admin/merchandising`, permite al administrador consultar, crear, editar y cambiar el estado de productos; muestra las referencias de imágenes y el requisito de principal. La carga y gestión de galerías permanecen pendientes de API-B11. La [bitácora](10_bitacora_de_desarrollo.md#i038--cierre-local-de-administración-de-merchandising) recoge las evidencias y sus límites.

IF-31 administra el catálogo global que se consulta públicamente en IF-09 e IF-10. La publicación exige los datos e imagen principal válidos definidos en CU-28; la retirada conserva el producto. No incluye existencias, pedidos, carrito, pagos ni eliminación física de productos.

IF-32 consulta el registro común y no sustituye los historiales funcionales autorizados en las interfaces personales y de gestión local. No permite edición, eliminación, exportaciones, estadísticas ni dashboard de auditoría. La generación de registros sigue siendo un comportamiento transversal del backend, no una acción manual de esta interfaz.

El diseño del listado y del diálogo de IF-32 cuenta con aprobación visual del autor. La barra superior combina búsqueda de responsable con una espera de 300 ms, selectores de operación y entidad y un periodo. Las opciones de periodo son Todos, Hoy, Últimos 7 días, Últimos 30 días y Personalizado, que muestra Desde y Hasta. Cada cambio efectivo vuelve a la primera página. Los filtros se aplican en servidor y el listado conserva 20 registros por página según [API-277](api/b12_trazabilidad_y_resumenes.md#api-277--consulta-del-historial). Las pruebas del refinamiento y de los filtros quedan pendientes de ejecución.

**Estado de implementación de I06.3:** IF-32 está implementada en `/admin/trazabilidad`, IF-33 en `/gestion/establecimientos/:establecimientoId` con entrada contextual desde `/gestion`, e IF-34 en `/admin`. Se conservan N-03, N-04 y P-03, los permisos por rol y establecimiento y las siete secciones de cada área. El [cierre local de I06.3](10_bitacora_de_desarrollo.md#i063--cierre-local-de-consultas-y-dashboards) distingue pruebas HTTP/PostgreSQL, React con HTTP simulado y comprobaciones manuales comunicadas.

Los resúmenes refinados enlazan a las secciones correspondientes y ya no incluyen una sección separada de accesos rápidos. La implementación responsive no acredita validación en todos los dispositivos; las comprobaciones visuales y de accesibilidad todavía no ejecutadas de IF-32/IF-33 siguen pendientes. La comprobación manual local comunicada de IF-33 no cubre todas sus variantes ni la validación global.

Las confirmaciones, resultados y errores de estas operaciones permanecen asociados a sus ámbitos funcionales; no determinan páginas específicas ni su presentación visual.

### 3.7. Cobertura del inventario y decisiones pendientes

**Estado:** INVENTARIO IF-01–IF-34 Y DISEÑO GENERAL DOCUMENTADOS — DISEÑO VISUAL REPRESENTATIVO ELABORADO — CONCRECIONES TÉCNICAS Y VERIFICACIÓN PENDIENTES.

Las tablas de 3.2–3.6 cubren CU-01–CU-29 mediante IF-01–IF-32 y las acciones integradas, con referencias RFTP; incorporan además IF-33 e IF-34 como resúmenes de consultas y operaciones ya previstas, sin crear nuevos casos de uso o requisitos. Los identificadores no equivalen a un número definitivo de páginas. Las ocho familias de P-01 cubren las 34 interfaces y conservan los ámbitos y la reutilización descritos.

[SEGUIMIENTO DE CONCRECIONES]

Las 16 maquetas de 11.2 representan 12 interfaces distintas y los patrones de las ocho familias; no sustituyen ni reducen el inventario funcional de 34 interfaces. No se requiere maquetar las restantes antes de implementar. Al aprobarse el diseño se identificaron las siguientes concreciones para la implementación:

- Las rutas secundarias de detalle, creación y edición cuya separación en páginas todavía no se ha cerrado; la composición visual detallada de menús y los mecanismos concretos de cambio entre espacios.
- La traducción a componentes reales de los layouts y patrones diseñados, la materialización de la tipografía y los tokens aprobados en 7 y los recursos gráficos definitivos. El filtro visual de Agenda está representado conforme a P-04, sin añadir otros filtros.
- Los valores finales de breakpoints, dimensiones y presentación de controles, mensajes y estados, y su comprobación en componentes reales. RD-01, AC-01 y EI-01 ya definen los criterios generales de los apartados 9 y 10 a partir de L-06.
- La materialización de estados e interacciones no acreditados por las maquetas estáticas. La colección representativa de 11.2 está completada y aprobada. Los mapas se recogen en 4.8 y 11.1.
- Los parámetros de los enlaces contextuales a la consulta común de reservas y participantes, sin reabrir la ubicación funcional confirmada en N-05.
- La implementación y las pruebas de navegación, incluido el tratamiento de identificadores `BIGINT` en JavaScript sin pérdida de precisión, conforme a la representación decimal como string de API-05/API-19.
- Las demás decisiones expresamente abiertas en los documentos de referencia, sin considerarlas resueltas por completar el inventario.

La recuperación de contraseña continúa pendiente de decisión funcional y no se incorpora al inventario confirmado. Se conservan «Agenda» y «Mi cuenta» como entradas de navegación acordadas, sin introducir terminología de marca adicional.

El inventario y el diseño documental funcional y técnico de navegación están definidos, con N-03 y N-04 revisadas por P-03. Los apartados 5–10 documentan REC-01–REC-10, L-01–L-06, V-01–V-05, P-01–P-04, RD-01, AC-01 y EI-01. El [seguimiento de implementación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) recoge posteriormente la materialización y las pruebas de los recorridos, incluidos IF-17 e IF-24 en I05.5–I05.6.

## 4. Áreas, rutas y mapa de navegación

**Estado:** DISEÑO DOCUMENTAL FUNCIONAL Y TÉCNICO DE NAVEGACIÓN CERRADO — MAPAS APROBADOS DEFINITIVAMENTE — NAVEGACIÓN IMPLEMENTADA POR INCREMENTOS. REVISIÓN TRANSVERSAL PENDIENTE.

### 4.1. Criterios y arquitectura de navegación

Se confirman las siguientes decisiones de esta fase. Concretan IF-01–IF-34 sin modificar requisitos, permisos ni AT-01–AT-21. P-03 revisa expresamente las decisiones anteriores que descartaban dashboards: la base del establecimiento muestra IF-33 y `/admin` muestra IF-34, sustituyendo las entradas previas a `informacion` y `/admin/establecimientos`. Se conservan ambos ámbitos de edición y los identificadores N-03 y N-04.

| ID | Decisión confirmada | Desarrollo |
| --- | --- | --- |
| N-01 | URLs por recursos y áreas, en español, minúsculas y sin tildes | Rutas principales de 4.2–4.5; parámetros de recurso con identificadores numéricos basados en las PK `BIGINT` existentes, sin slugs. |
| N-02 | Navegación pública común, «Mi cuenta» bajo `/cuenta` y aparcamiento privado independiente | Consulta pública compartida, espacio personal para todas las cuentas autenticadas y dos accesos al aparcamiento. |
| N-03 | Gestión contextual bajo `/gestion/establecimientos/:establecimientoId` | La base muestra IF-33. `/gestion` dirige al gestor asignado a ese dashboard; sin asignación muestra información. El administrador selecciona establecimiento y reutiliza las interfaces locales, incluida `informacion` (P-03). |
| N-04 | Operaciones centrales exclusivas bajo `/admin` | `/admin` muestra IF-34 como entrada habitual; las siete áreas centrales conservan sus rutas y se reutilizan elementos locales cuando corresponda (P-03). |
| N-05 | Consulta común de reservas y participantes, retorno interno seguro y estados de acceso diferenciados | Enlaces contextuales, autenticación sin ejecución automática de operaciones y dos mapas de navegación. |

La parte pública, «Mi cuenta», «Gestión de establecimientos» y «Administración general» pertenecen a una misma SPA. Se confirma React Router Data Mode según AT-13, conservando las sesiones de servidor de AT-09, TanStack Query y `fetch` para datos del servidor según AT-14 y la estrategia CSS de AT-15. La migración y su verificación local se realizaron en I03.6. Las referencias técnicas se conservan en [arquitectura](06_arquitectura.md#34-at-13--renderizado-y-enrutamiento-del-frontend).

La protección de formularios con modificaciones pendientes utilizará `useBlocker` para navegación interna y la advertencia nativa de `beforeunload` para recarga o salida del documento, conforme a AT-13. Están implementados y verificados localmente en los formularios de IF-22 e IF-30; se conservan los destinos, recorridos y permisos establecidos, incluido N-03.

Los segmentos estáticos utilizan los nombres acordados en las tablas. Los parámetros de recurso conservan sus nombres actuales, como `:establecimientoId`, `:rutaId`, `:eventoId`, `:salidaId` y `:productoId`, y utilizarán los identificadores numéricos de las entidades basados en las claves primarias `BIGINT` del [modelo de datos](05_modelo_de_datos.md#421-identidad-de-los-registros). Este criterio se aplica a las rutas públicas, personales cuando corresponda, de gestión y de administración. No se introducirán slugs, columnas ni mecanismos alternativos de generación de identificadores para las rutas iniciales. Las tablas definen el diseño de navegación y no son contratos de API; la preparación parcial de `/` y del estado de URL inexistente se registra en [3.9 de arquitectura](06_arquitectura.md#39-preparación-parcial-de-i003-navegación-y-proveedores), sin acreditar las interfaces funcionales completas.

La validación de los identificadores y la autorización sobre el recurso corresponden al backend, independientemente de que el valor sea numérico o figure en una URL válida. Durante la implementación JavaScript deberá evitarse la pérdida de precisión al tratar valores `BIGINT`; API-05/API-19 definen su representación decimal como string; I06.3 verifica esta representación en las consultas de auditoría y dashboards.

React y Express mantienen el mismo origen web. `/api/*` queda reservado para el backend y los recursos estáticos conservan su entrega propia. El fallback de la SPA deberá permitir acceso directo y recarga de rutas del frontend sin sustituir respuestas de la API por HTML ni capturar recursos estáticos. Su configuración y comprobación real permanecen pendientes conforme a AT-13.

### 4.2. Rutas públicas

La información pública y las fichas son compartidas por visitantes y usuarios autenticados. Registro e inicio de sesión son formularios accesibles sin sesión previa.

| Ruta | Interfaz | Contenido o acceso |
| --- | --- | --- |
| `/` | IF-01 | Inicio y presentación de la franquicia. |
| `/establecimientos` | IF-02 | Listado de establecimientos activos y búsqueda opcional por proximidad. |
| `/establecimientos/:establecimientoId` | IF-03 | Ficha pública y servicios integrados del establecimiento. |
| `/rutas` | IF-04 | Catálogo de rutas publicadas. |
| `/rutas/:rutaId` | IF-05 | Ficha pública de ruta; GPX sujeto a autorización independiente. |
| `/agenda` | IF-06 | Consulta unificada de actividades publicadas, filtro de tipo y próximas actividades iniciales (P-04). |
| `/agenda/eventos/:eventoId` | IF-07 | Ficha pública de evento y entrada a reserva cuando proceda. |
| `/agenda/salidas/:salidaId` | IF-08 | Ficha pública de salida y entradas autorizadas a reserva y GPX. |
| `/merchandising` | IF-09 | Catálogo informativo con búsqueda y filtro por categoría. |
| `/merchandising/:productoId` | IF-10 | Ficha pública de producto, sin operaciones comerciales. |
| `/registro` | IF-11 | Formulario de registro y resultado. |
| `/iniciar-sesion` | IF-12 | Formulario de autenticación y resultado. |

La navegación pública principal contempla Inicio mediante el logotipo y accesos a Establecimientos, Rutas, Agenda, Merchandising y Aparcamiento. Este último acceso conduce a un servicio privado y no hace pública su disponibilidad. No se fija la composición visual de la cabecera ni de los menús. La Agenda conserva fichas diferenciadas y las reglas propias de eventos y salidas.

### 4.3. «Mi cuenta» y aparcamiento

Estas rutas requieren cuenta activa y sesión autenticada. Están disponibles también para gestores y administradores respecto a su propia cuenta; el acceso general no exige membresía activa.

| Ruta | Interfaz | Contenido o acceso |
| --- | --- | --- |
| `/cuenta` | IF-13 | Resumen personal sencillo de «Mi cuenta». |
| `/cuenta/perfil` | IF-14 | Consulta y edición del perfil propio. |
| `/cuenta/membresia` | IF-15 | Membresía y solicitudes propias. |
| `/cuenta/creditos` | IF-16 | Saldo e historial personal de créditos. |
| `/cuenta/reservas` | IF-17 | Consulta y cancelación autorizada de reservas propias. |
| `/aparcamiento` | IF-18 | Consulta privada de disponibilidad y reserva por establecimiento. |

La entrada visible del área personal se denomina **«Mi cuenta»**. El aparcamiento queda fuera del prefijo `/cuenta`: se accede desde la entrada general o desde una ficha de establecimiento. Puede recibir contexto mediante un parámetro de consulta, por ejemplo `/aparcamiento?establecimiento=123`, para preseleccionar el establecimiento mediante su identificador numérico confirmado en N-01. El valor se valida y no acredita existencia, actividad, disponibilidad ni autorización por sí solo.

Tanto la consulta de disponibilidad como la reserva de aparcamiento requieren autenticación, sin membresía activa. Las reservas de eventos y salidas y la descarga de GPX conservan sus entradas en IF-07, IF-08 e IF-05; no se añaden fichas privadas duplicadas ni rutas de confirmación obligatorias.

### 4.4. Gestión de establecimientos

El contexto base es **`/gestion/establecimientos/:establecimientoId`**. El establecimiento figura expresamente en la URL y delimita los recursos consultados; el backend comprueba el ámbito autorizado en cada operación. Conocer o modificar el parámetro no concede acceso a otro establecimiento.

| Ruta relativa al contexto base | Interfaz | Ámbito |
| --- | --- | --- |
| Sin sufijo: ruta base | IF-33 | Dashboard del establecimiento (P-03). |
| `informacion` | IF-19 | Información operativa autorizada. |
| `eventos` | IF-20 | Gestión local de eventos. |
| `salidas` | IF-21 | Gestión local de salidas organizadas. |
| `rutas` | IF-22 | Gestión de rutas del establecimiento. |
| `aparcamiento` | IF-23 | Bloques de aparcamiento. |
| `reservas` | IF-24 | Consulta común de reservas y participantes. |
| `creditos` | IF-25 | Saldo e historial promocionales y transferencias autorizadas. |

`/gestion` es un punto de entrada contextual:

- **Gestor con establecimiento asignado:** acceso directo a `/gestion/establecimientos/:establecimientoId` (IF-33), utilizando el identificador numérico de su establecimiento autorizado.
- **Gestor sin establecimiento asignado:** estado informativo, sin operaciones locales.
- **Administrador general:** selección del establecimiento, acceso a su dashboard IF-33 y a las mismas interfaces locales.

P-03 confirma IF-33 como entrada y resume datos existentes conforme a 8.7. El administrador selecciona establecimiento y accede al mismo dashboard local; `informacion` conserva IF-19 para consulta y edición operativa. El backend comprueba siempre el ámbito autorizado, independientemente de la URL. Los indicadores y filas enlazan a sus secciones sin crear recursos automáticamente. Los listados podrán enlazar a detalle, creación y edición mediante rutas anidadas cuando su separación en páginas se justifique. Sufijos como `nuevo` y `:recursoId/editar` siguen siendo patrones posibles, no rutas secundarias confirmadas.

La sección `reservas` es la consulta común de IF-24. Permite consultar reservas y filtrar participantes por evento, salida o bloque del establecimiento. Los recursos de IF-20, IF-21 e IF-23 pueden enlazar a ella conservando ese contexto; los nombres y representación de los parámetros de filtro quedan pendientes. No se crean consultas de participantes duplicadas por rol ni se amplían los datos personales autorizados por CU-21.

**Alcance local de I05.1:** se implementa la sección `/gestion/establecimientos/:establecimientoId/aparcamiento`, con listado, detalle y formularios en la misma página. El gestor dispone de acceso contextual desde la cabecera y el administrador puede acceder desde la administración de establecimientos; la gestión conserva la selección contextual de establecimientos, incluidos inactivos. IF-18 no incorpora controles de gestión. Esta entrada específica no implementa `/gestion`, IF-33 ni un dashboard administrativo; conserva el diseño previsto de 4.4.

### 4.5. Administración general

Las siguientes rutas quedan reservadas al administrador general con cuenta activa y sesión válida. Los gestores no disponen de acciones centrales autorizadas.

| Ruta | Interfaz | Ámbito |
| --- | --- | --- |
| `/admin` | IF-34 | Dashboard global de administración general (P-03). |
| `/admin/establecimientos` | IF-26 | Establecimientos y configuración estructural. |
| `/admin/usuarios` | IF-27 | Cuentas, estados, roles y asignaciones de gestores. |
| `/admin/membresias` | IF-28 | Solicitudes y confirmación administrativa de membresías. |
| `/admin/creditos` | IF-29 | Ajustes administrativos de créditos. |
| `/admin/rutas` | IF-30 | Administración global y publicación oficial de rutas. |
| `/admin/merchandising` | IF-31 | Catálogo global de merchandising. |
| `/admin/trazabilidad` | IF-32 | Registro común de operaciones, exclusivamente de lectura. |

`/admin` muestra **IF-34**, como entrada habitual confirmada por P-03 y revisión de N-04; su contenido se concreta en 8.8. El acceso permanece reservado al administrador general, que conserva «Mi cuenta» y `/gestion` para elegir establecimiento. `/admin/establecimientos` mantiene IF-26 para administración estructural. Se reutilizan IF-19 para edición operativa y los elementos de IF-22 para rutas cuando corresponda, sin cambiar permisos ni operaciones locales.

**Implementación parcial de IF-27 en I02:** `/admin/usuarios` permite consulta paginada y detalle, cambios de rol/asignación y reactivación con confirmación, CSRF y recuperación de resultados inciertos. La desactivación completa y su control se incorporan posteriormente en [I06.4](10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas), con confirmación expresa, actualización de datos, protección de sesión y recuperación por consulta ante incertidumbre. El acceso visible conduce directamente a esta pantalla mientras IF-34 siga sin implementar, sin alterar la entrada administrativa final prevista.

### 4.6. Navegación contextual y transiciones

Los enlaces entre listados y fichas conservan el recurso seleccionado. Las entradas a aparcamiento pueden preseleccionar el establecimiento y los enlaces de eventos, salidas y bloques a la consulta común de reservas conservan el contexto del recurso. El servidor vuelve a comprobar existencia, estado, permisos y reglas de negocio; un filtro de navegación no es una autorización.

El acceso privado sin sesión válida conduce a `/iniciar-sesion` con el parámetro `returnTo`. El alcance implementado hasta I05.1 admite las rutas exactas `/cuenta`, `/cuenta/perfil`, `/cuenta/creditos`, `/cuenta/membresia`, `/admin/usuarios`, `/admin/membresias` y `/admin/creditos`; las administrativas exigen el rol de administrador general confirmado por la sesión. Se admiten también `/gestion/establecimientos/:establecimientoId/creditos` y `/gestion/establecimientos/:establecimientoId/aparcamiento`, con identificador válido y permiso del gestor asignado o administrador, y `/aparcamiento`, opcionalmente con un único `establecimiento` válido como contexto. Esta es la única consulta admitida en el destino de retorno. Valores externos, absolutos, duplicados, malformados, con fragmentos, consultas ajenas o rutas no implementadas se descartan y utilizan `/cuenta`. Se decodifica una sola vez el parámetro, sin normalizar URLs o segmentos de ruta. Los demás destinos se incorporarán con sus respectivos bloques.

Tras autenticarse, se podrá volver al destino original si continúa existiendo y el usuario está autorizado. **Volver al destino no ejecuta automáticamente la operación pendiente:** reservas, ajustes, transferencias y demás operaciones sensibles deben iniciarse o confirmarse expresamente conforme a sus casos de uso. No se reproducen mutaciones como efecto de una redirección o de recuperar la sesión.

Los cambios de sesión, rol, asignación de establecimiento, membresía o estado de cuenta deberán reflejarse en las opciones y accesos disponibles. I02 implementa la revalidación de entrada, navegación por sesión y limpieza de caché privada al perder o cambiar identidad, rol o asignación, conforme a AT-14. I05 integra los controles de acceso y membresía de reservas, e I06.1 los de descarga de GPX.

### 4.7. Acceso protegido y estados especiales

Se mantienen R02F01–R02F06, las restricciones de titularidad y ámbito de [actores y permisos](02_actores_y_permisos.md#1-modelo-general-de-acceso) y CU-07, CU-11–CU-15 y CU-16–CU-29. Las protecciones del frontend organizan la experiencia de navegación; no sustituyen la autorización, validación y reglas de negocio del backend.

| Situación | Tratamiento de navegación previsto |
| --- | --- |
| Sesión pendiente de comprobación | Diferenciar el estado de carga de una sesión confirmada; no presentar acceso privado como autorizado por anticipado. |
| Ausencia de autenticación | Exigir inicio de sesión para rutas privadas, con posible retorno interno validado. La consulta pública continúa disponible. |
| Sesión expirada | Identificar la pérdida de una sesión previa, requerir nueva autenticación y evitar continuar operaciones automáticamente. |
| Cuenta desactivada | Impedir el acceso a funciones privadas incluso con sesión previa; conservar los efectos funcionales de CU-24, sin inventar un nuevo flujo de cuenta. |
| Usuario autenticado sin autorización | Tratar el acceso como denegado sin exponer datos ajenos; incluye rol insuficiente o establecimiento fuera del ámbito autorizado. |
| Ausencia de membresía activa | Diferenciarla de la falta de sesión. Restringir GPX y reservas exclusivas; mantener públicas las fichas y accesibles los servicios generales autorizados. |
| Recurso inexistente o no disponible públicamente | No mostrar como contenido público recursos inexistentes, inactivos cuando corresponda, retirados o no publicados; no revelar información protegida. |
| URL inexistente | Presentar un tratamiento de página no encontrada, sin confundirlo con falta de sesión o de permisos. |

Las reservas de salidas y eventos exclusivos y las descargas GPX ordinarias requieren membresía activa según sus propias reglas; la revisión administrativa directa conserva la excepción de IF-30; no es un requisito general de las fichas públicas ni del aparcamiento privado. La expiración posterior de membresía conserva las reservas exclusivas ya confirmadas conforme a CU-14. EI-01 define el tratamiento común de estos estados en 10.3. Las comprobaciones de acceso a reservas y archivos se delimitan en I05 e I06.1.

La diferenciación funcional de cuenta desactivada en operaciones privadas no implica revelar ese motivo en un intento público de inicio de sesión. IF-12 aplica el rechazo genérico definido en [8.4](#84-familia-4--registro-y-autenticación) y API-61; el backend mantiene las comprobaciones y los efectos de CU-24.

### 4.8. Diagramas de navegación

Se han elaborado dos vistas complementarias en una [fuente editable de Draw.io con dos páginas](diagrams/navigation/navigation.drawio). Representan áreas y conexiones principales, no cada formulario, confirmación o error. Los colores distinguen condiciones de acceso del diagrama técnico y no fijan la identidad visual de la aplicación.

El mapa general revisado conserva las agrupaciones públicas, de acceso, autenticadas y restringidas por rol. Incluye IF-33 como dashboard del establecimiento autorizado desde `/gestion` e IF-34 como dashboard general en `/admin`, sin desarrollar los ámbitos del segundo mapa. Los parámetros de las fichas son relativos al prefijo de su catálogo y las secciones personales, a `/cuenta`; las tablas anteriores conservan las rutas completas y los identificadores numéricos.

En ambos esquemas, la flecha continua representa navegación o acceso según permisos y la discontinua, un enlace contextual. Las conexiones entre agrupaciones no obligan a recorrer cada pantalla. Se conservan el retorno seguro y la ausencia de ejecución automática de operaciones de 4.6 y las restricciones de membresía de 4.7, sin repetir esas explicaciones dentro del gráfico.

![Mapa general de navegación de CafeRacer](diagrams/navigation/general.svg)

El mapa de gestión revisado conserva el acceso contextual por `/gestion`, la asignación o selección del establecimiento, el dashboard IF-33 y los siete ámbitos locales, los enlaces a la consulta común de reservas y el acceso independiente del administrador a IF-34 en `/admin` y sus siete ámbitos centrales. Se han retirado el título, subtítulo, nota contextual y leyenda externos al esquema; las condiciones de acceso, filtros pendientes y minimización de datos ya se recogen en 3.5 y 4.4–4.7. La exportación recoge la última revisión del autor de tamaños, posiciones y trazado de conectores, manteniendo los contenidos y relaciones funcionales.

![Mapa de navegación de gestión y administración de CafeRacer](diagrams/navigation/management.svg)

Ambos mapas están elaborados y publicados, con lienzos ajustados al contenido, aproximadamente 20 px de margen exterior y SVG independientes con fondo transparente, sin proporción A4 obligatoria. La verificación técnica de la fuente y las exportaciones está realizada según las comprobaciones documentadas en 11.1. **Ambos mapas han sido revisados y aprobados definitivamente por el autor del TFG el 01/11/2026**, en su composición y contenido actuales. La aprobación y las comprobaciones técnicas no acreditan navegación implementada ni pruebas ejecutadas.

Ambas páginas y sus SVG están aprobados como representación de las rutas y permisos vigentes, sin títulos, subtítulos ni notas externas. Se conservan encabezados funcionales, nodos, relaciones, nombres, IF y rutas; la corrección de los rótulos de entrada del segundo mapa refleja P-03 sin añadir nodos ni operaciones. Los rellenos pastel se armonizan con los diagramas consolidados de arquitectura y modelo de datos, manteniendo el reparto semántico y los colores de texto, bordes y conectores. `informacion` y `/admin/establecimientos` conservan sus funciones de edición.

## 5. Recorridos principales por actor

**Estado:** REC-01–REC-10 DOCUMENTADOS — RECORRIDOS EJECUTADOS Y LÍMITES EN EL SEGUIMIENTO POR INCREMENTO.

Los recorridos siguientes concretan transiciones entre las interfaces del apartado 3 y las rutas del apartado 4. Son representativos de los cinco actores funcionales y reutilizan los [casos de uso](04_casos_de_uso.md) y su [trazabilidad RFTP](03_requisitos_rftp.md); los resultados descritos son los previstos, sin acreditar ejecución. Las reglas completas siguen en esas fuentes y en [actores y permisos](02_actores_y_permisos.md).

En todos ellos se mantienen N-01–N-05: las fichas públicas son compartidas y las acciones se adaptan a autenticación, membresía y permisos. El retorno tras iniciar sesión solo admite destinos internos seguros y autorizados; recuperar la sesión nunca ejecuta automáticamente una reserva u otra operación sensible. El backend comprueba identidad, cuenta activa, rol, establecimiento y membresía cuando corresponda. El gestor actúa solo sobre su establecimiento asignado; el administrador tiene ámbito global dentro de las mismas reglas de negocio.

La comprobación de sesión, su ausencia o expiración, la cuenta desactivada, el acceso denegado, la membresía insuficiente y el recurso inexistente se distinguen según 4.7. Los recorridos identifican también errores de validación y negocio, sin fijar mensajes, controles ni páginas adicionales.

### 5.1. REC-01 · Descubrimiento de contenidos públicos

**Actor y acceso:** visitante, sin registro ni sesión. **Objetivo:** conocer la franquicia y localizar contenidos publicados.

**Secuencia:** Inicio `/` (IF-01) → `/establecimientos` (IF-02) → `/establecimientos/:establecimientoId` (IF-03). Desde la navegación pública puede continuar por `/rutas` (IF-04) → `/rutas/:rutaId` (IF-05), `/agenda` (IF-06) → `/agenda/eventos/:eventoId` (IF-07) o `/agenda/salidas/:salidaId` (IF-08), y `/merchandising` (IF-09) → `/merchandising/:productoId` (IF-10).

**Alternativas y restricciones:** en IF-02 puede activar la búsqueda por proximidad; solo entonces se solicita permiso de geolocalización. Si no lo concede, falla la localización o prefiere no usarla, mantiene la consulta manual. IF-03 incluye la dirección y el detalle de los servicios. Las fichas permiten conocer condiciones, pero las reservas, disponibilidad de aparcamiento y GPX requieren su autorización específica. El merchandising es informativo, sin compra ni operaciones privadas del visitante.

**Trazabilidad:** CU-01–CU-05; R05F01, R05F02, R05F06, R06F01, R06F02, R07F02, R08F02 y R11F04.

**Resultado previsto:** acceso a la ficha pública elegida y a sus condiciones, conservando la relación con su listado.

### 5.2. REC-02 · Registro, autenticación y acceso

**Actor y acceso:** visitante que desea registrarse o usuario registrado con cuenta activa. **Objetivo:** acceder a su espacio personal y gestionar su sesión.

**Secuencia:** `/registro` (IF-11) → presentación del resultado del registro → `/iniciar-sesion` (IF-12) → `/cuenta` (IF-13), o retorno interno autorizado conforme a 4.6. Desde el resumen accede a `/cuenta/perfil` (IF-14) para consultar o modificar los datos propios permitidos y a `/cuenta/creditos` (IF-16) para consultar saldo e historial. El cierre de sesión es una acción integrada de la cabecera, sin página propia.

**Alternativas y restricciones:** una cuenta existente pasa directamente a IF-12. Registro y autenticación son operaciones distintas: el registro no presupone inicio automático de sesión. Un acceso privado sin sesión requiere autenticarse; las credenciales incorrectas, el correo inexistente o la cuenta desactivada impiden completarlo y comparten el rechazo público genérico de 8.4. El retorno no admite destinos externos ni concede permisos; la acción sensible se solicita de nuevo expresamente. El cambio de correo o contraseña mantiene sus validaciones y exige la contraseña actual. Al cerrar sesión se invalida la sesión del servidor y se limpiarán los datos privados temporales según AT-09 y AT-14; su mecanismo concreto sigue pendiente.

**Trazabilidad:** CU-06–CU-08 y CU-10; R01F01–R01F04, R02F01–R02F03 y R04F01.

**Resultado previsto:** cuenta registrada o sesión autenticada con acceso autorizado; tras cerrarla, las operaciones privadas vuelven a requerir autenticación.

### 5.3. REC-03 · Solicitud y renovación de membresía

**Actores y acceso:** usuario autenticado con cuenta activa y, en una etapa separada, administrador general autorizado. **Objetivo:** solicitar o renovar la membresía y consultar su vigencia tras confirmación.

**Secuencia:** `/cuenta` (IF-13) → `/cuenta/membresia` (IF-15) → selección de modalidad y aceptación de condiciones → solicitud pendiente. En su sesión administrativa, el administrador consulta `/admin/membresias` (IF-28), revisa la solicitud y confirma cuando proceda. Después, el usuario consulta la vigencia en IF-15 y los movimientos correspondientes en `/cuenta/creditos` (IF-16).

**Alternativas y restricciones:** se conserva como máximo una solicitud pendiente, modificable conforme a CU-09. Un cambio de mes desde la solicitud o última aceptación exige recálculo y nueva aceptación del usuario antes de confirmar. La activación inicial o tras caducar comienza en la confirmación; el vencimiento respeta modalidad y tramo de aceptación. La renovación anticipada añade meses desde el vencimiento vigente. CU-25 determina fechas, cobertura inclusiva/exclusiva y créditos proporcionales por mes, con redondeo y asignación solo de la diferencia acumulada, sin duplicados. No hay confirmación o renovación automática ni pagos reales.

**Trazabilidad:** CU-09, CU-10 y CU-25; R03F01–R03F04, R04F01 y R04F02. Las reglas de cálculo se mantienen en CU-09, CU-25 y sus referencias al contexto.

**Resultado previsto:** solicitud pendiente hasta la confirmación válida; posteriormente, vigencia y créditos que correspondan según las reglas existentes.

**Implementación de I04.3:** REC-03 permite solicitar desde IF-15, revisar y confirmar expresamente desde IF-28 y consultar después la membresía y los créditos propios. El [cierre local](10_bitacora_de_desarrollo.md#i043--cierre-local-de-confirmación-de-membresías) verifica este recorrido principal con React en Chrome, HTTP y PostgreSQL reales; las variantes de conflicto y resultado incierto se prueban en React con HTTP simulado y la integridad concurrente en HTTP con PostgreSQL aislado. No se ejecutan confirmaciones automáticamente al navegar.

### 5.4. REC-04 · Reserva de evento

**Actor y acceso:** usuario registrado con cuenta activa; además, membresía activa si el evento es exclusivo. **Objetivo:** reservar una plaza propia en un evento reservable.

**Secuencia:** `/agenda` (IF-06) → `/agenda/eventos/:eventoId` (IF-07) → consulta de modalidad, condiciones, plazo, capacidad y coste → solicitud y confirmación expresa de reserva → `/cuenta/reservas` (IF-17).

**Alternativas y restricciones:** el evento informativo no admite reservas; el general admite cuentas activas sin exigir membresía y el exclusivo exige membresía activa al confirmar. Sin sesión se aplica REC-02 y se vuelve a la ficha sin reservar automáticamente. El backend revalida publicación, establecimiento activo, plazo de inscripción, disponibilidad, ausencia de duplicados y saldo cuando exista coste. La falta de membresía, cierre de plazo, capacidad agotada, duplicidad o saldo insuficiente impiden confirmar. Si el coste es cero no hay consumo de créditos.

**Trazabilidad:** CU-04 y CU-11; R07F01, R07F02, R10F01, R10F02 y R04F06.

**Resultado previsto:** reserva confirmada consultable en IF-17 y consumo consistente de créditos cuando corresponda, o rechazo sin reserva parcial.

**Implementación local de I05.2:** IF-07 permite revisar y confirmar una plaza, mostrar el resultado y comprobar mediante consultas propias una respuesta incierta sin repetir el POST. La consulta de IF-17 se incorpora después en I05.5; la cancelación individual se incorpora después en I05.6. Las [evidencias y límites](10_bitacora_de_desarrollo.md#i052--cierre-local-de-confirmación-de-reservas-de-eventos) distinguen pruebas simuladas e integración real.

### 5.5. REC-05 · Salida organizada y archivo GPX

**Actor y acceso:** socio autenticado con cuenta y membresía activas. **Objetivo:** reservar una salida y obtener su GPX cuando exista y esté autorizado.

**Secuencia:** `/agenda` (IF-06) → `/agenda/salidas/:salidaId` (IF-08) → consulta del recorrido y condiciones → solicitud y confirmación expresa de reserva → `/cuenta/reservas` (IF-17). Como acción independiente, puede descargar el GPX existente desde `/rutas/:rutaId` (IF-05), si la ruta está publicada, o desde IF-08 si una salida accesible utiliza una ruta no publicada.

**Alternativas y restricciones:** la membresía activa es obligatoria para reservar incluso con coste cero. Se comprueban publicación, establecimiento, plazo, capacidad, duplicidad y saldo, además de la vigencia al confirmar. La descarga exige autorización propia y membresía activa en ese momento; no deriva automáticamente de tener reserva ni publica una ruta fuera del catálogo. Si no existe GPX, continúa la consulta sin descarga. No se genera un archivo automáticamente ni se permite eludir el control mediante una URL directa.

**Implementación local de I05.3:** IF-08 permite revisar y confirmar una plaza con membresía activa, regresar tras autenticación y consultar el resultado incierto sin repetir el POST. Las plazas y créditos se actualizan; la consulta de IF-17 se incorpora después en I05.5; la cancelación individual se incorpora después en I05.6. I06.1 incorpora la descarga autorizada de GPX. Las [evidencias](10_bitacora_de_desarrollo.md#i053--cierre-local-de-reservas-de-salidas-organizadas) distinguen HTTP simulado de integración real.

**Trazabilidad:** CU-03, CU-04, CU-12 y CU-15; R06F01, R06F02, R06F05, R08F01, R08F02, R10F01, R10F02 y R04F06.

**Resultado previsto:** reserva consultable y, por separado, descarga del archivo existente cuando se autorice.

### 5.6. REC-06 · Reserva de aparcamiento

**Actor y acceso:** usuario autenticado con cuenta activa, sin exigir membresía. **Objetivo:** reservar una plaza genérica de un bloque disponible.

**Secuencia:** entrada general `/aparcamiento` (IF-18) → selección de establecimiento → consulta de fecha y bloques. Como alternativa, `/establecimientos/:establecimientoId` (IF-03) → `/aparcamiento?establecimiento=123` (IF-18), con preselección conforme a 4.6. Tras elegir franja, consultar capacidad y coste y confirmar expresamente, accede a `/cuenta/reservas` (IF-17).

**Alternativas y restricciones:** tanto disponibilidad como reserva requieren sesión; si falta, se aplica REC-02 sin ejecutar la reserva al volver. La preselección no concede autorización ni garantiza disponibilidad. Se valida establecimiento activo, bloque no cancelado y todavía no iniciado, horario, capacidad, ausencia de duplicados y saldo para el coste aplicable. Un bloque no disponible o datos no válidos impiden confirmar. No se elige una plaza física individual ni se exige membresía activa.

**Trazabilidad:** CU-01 y CU-13; R05F01, R05F02, R09F01, R09F02, R10F01, R10F02 y R04F06.

**Resultado previsto:** reserva propia confirmada para el bloque seleccionado, con el consumo de créditos que proceda.

### 5.7. REC-07 · Consulta y cancelación de reservas propias

**Actor y acceso:** usuario autenticado con cuenta activa. **Objetivo:** consultar sus reservas y cancelar voluntariamente una confirmada cuando esté permitido.

**Secuencia:** `/cuenta` (IF-13) → `/cuenta/reservas` (IF-17) → consulta de reservas confirmadas o canceladas y sus condiciones → solicitud expresa de cancelación autorizada → consulta del estado actualizado. Si hubo consumo, puede consultar su devolución en `/cuenta/creditos` (IF-16).

**Alternativas y restricciones:** solo se accede a reservas propias. Para eventos y salidas se permite cancelar hasta 24 horas antes del inicio, incluido el límite exacto; para aparcamiento, estrictamente antes del comienzo de la franja. Fuera del plazo no se realiza una cancelación voluntaria. Una reserva ya cancelada no vuelve a cancelar ni a devolver créditos. Se reintegran una sola vez los créditos efectivamente consumidos, conservando reserva e historial. La expiración posterior de la membresía no cancela reservas exclusivas confirmadas ni impide consultarlas o cancelarlas dentro del plazo con cuenta activa.

**Implementación local de I05.6:** IF-17 e IF-24 ofrecen cancelación individual con confirmación expresa y recuperación incierta; IF-23 incorpora cancelación completa irreversible y recuperación protegida. Los [resultados y límites](10_bitacora_de_desarrollo.md#i056--cierre-local-de-cancelaciones-y-reintegros) distinguen las pruebas simuladas y la integración real.

**Implementación local de I05.5:** IF-17 presenta listado y detalle propios de los tres recursos, con historial, paginación y plazo informativo. La cancelación voluntaria se incorpora después en I05.6; el [cierre](10_bitacora_de_desarrollo.md#i055--cierre-local-de-consultas-de-reservas-y-participantes) registra la evidencia.

**Trazabilidad:** CU-10 y CU-14; R04F01, R04F07, R10F01, R10F03, R10F04 y R10F05.

**Resultado previsto:** consulta del historial propio y, si se permite cancelar, reserva cancelada con devolución consistente del consumo original.

### 5.8. REC-08 · Gestión local de actividades y participantes

**Actores y acceso:** gestor autenticado con cuenta activa y establecimiento asignado; administrador general al trabajar en contexto local. **Objetivo:** gestionar actividades y sus participantes sin duplicar interfaces por rol.

**Secuencia:** `/gestion` → el gestor asignado entra en `/gestion/establecimientos/:establecimientoId` (IF-33); el administrador selecciona establecimiento y accede al mismo dashboard local. Desde sus resúmenes y navegación acceden a `eventos` (IF-20), `salidas` (IF-21) o `aparcamiento` (IF-23) → consulta, creación y edición → acción de estado permitida → `reservas` (IF-24). Los accesos desde una actividad aplican filtros contextuales a esa consulta común, sin fijar todavía sus parámetros.

**Alternativas y restricciones:** el gestor sin asignación recibe información y no opera. Eventos y salidas permiten publicar, retirar cuando no hay reservas futuras confirmadas o cancelar íntegramente antes de su fin previsto. La cancelación completa cancela sus reservas confirmadas y devuelve los consumos; retirar conserva el recurso y no equivale a cancelar. Los bloques permiten crear, editar y cancelar antes del fin de la franja, sin publicación ni retirada. Se mantienen las restricciones de edición con reservas confirmadas, capacidad y horarios; las salidas requieren una ruta válida. En IF-24 la cancelación administrativa individual solo afecta a la reserva elegida y exige que el servicio no haya finalizado, aunque haya vencido el plazo voluntario. Se conserva el historial y se limita la información personal a lo necesario para gestionar participantes.

**Implementación local de I05.5:** IF-24 ofrece consulta común y detalle por establecimiento, con filtros de tipo e identificador, participantes mínimos e indicadores de plazo diferenciados. La cancelación administrativa se incorpora después en I05.6; el [cierre](10_bitacora_de_desarrollo.md#i055--cierre-local-de-consultas-de-reservas-y-participantes) registra la evidencia.

**Trazabilidad:** CU-17, CU-18, CU-20 y CU-21; funciones de R07, R08, R09 y R10 y R06F06 y R04F07, según las referencias exactas de IF-20, IF-21, IF-23 e IF-24 en 3.5.

**Resultado previsto:** actividad actualizada mediante una operación permitida o consulta y gestión autorizada de sus reservas, manteniendo ámbito local e historial.

### 5.9. REC-09 · Información, rutas y créditos promocionales locales

**Actores y acceso:** gestor autenticado con cuenta activa y establecimiento asignado; administrador general en contexto local. **Objetivo:** mantener información operativa, gestionar rutas permitidas y conceder recompensas promocionales.

**Secuencia:** `/gestion` → dashboard del contexto autorizado `/gestion/establecimientos/:establecimientoId` (IF-33) → `informacion` (IF-19), `rutas` (IF-22) o `creditos` (IF-25). En IF-19 consulta y edita los datos operativos permitidos. En IF-22 consulta o crea una ruta y edita sus datos, puntos ordenados, imágenes y GPX opcional mientras conserva permisos. En IF-25 consulta saldo e historial promocionales, identifica beneficiario, indica cantidad y motivo y solicita la transferencia.

**Alternativas y restricciones:** la edición operativa no modifica los datos estructurales reservados a IF-26. Las rutas locales no se publican oficialmente por el gestor; su primera publicación transfiere permanentemente la gestión a la administración central, incluso tras retirarlas. Una salida no finalizada con reservas confirmadas protege el recorrido y la incorporación o sustitución de GPX, también frente al administrador. La transferencia exige cantidad entera positiva, motivo, beneficiario válido y fondos suficientes; el beneficiario no necesita membresía activa. El débito promocional y abono personal deben ser consistentes. El gestor no crea fondos ni ajusta arbitrariamente saldos: el ajuste central corresponde a IF-29, separado de la transferencia.

**Trazabilidad:** CU-16, CU-19 y CU-22; R05F04, R06F01, R06F03, R06F05, R06F06, R04F01, R04F04 y R04F05. Las diferencias con gestión central se delimitan en CU-23, CU-26 y CU-27.

**Resultado previsto:** información o ruta modificada dentro de los permisos vigentes, o transferencia registrada con origen, destino y motivo, sin ampliar competencias locales.

### 5.10. REC-10 · Administración general

**Actor y acceso:** administrador general autenticado con cuenta activa. **Objetivo:** realizar las operaciones centrales autorizadas y consultar su trazabilidad.

**Secuencia:** `/admin` (IF-34) → consulta del resumen global, solicitudes pendientes y actividad administrativa reciente → acceso al ámbito correspondiente mediante sus enlaces o la navegación compartida. La navegación propia permite estas siete variantes; los detalles, formularios y confirmaciones permanecen dentro de sus ámbitos funcionales, sin añadir rutas secundarias:

| Área y ruta | Interfaz y referencia | Variante principal |
| --- | --- | --- |
| Establecimientos · `/admin/establecimientos` | IF-26; CU-23; R05F03, R05F05 | Consulta, creación, edición estructural, desactivación o reactivación; acceso al contexto local compartido cuando corresponda. |
| Usuarios y roles · `/admin/usuarios` | IF-27; CU-24; R01F05, R02F03, R02F04, R10F05 | Consulta y estado de cuentas, rol administrativo y asignación de establecimiento a gestores. |
| Membresías · `/admin/membresias` | IF-28; CU-25; R03F02–R03F04, R04F02 | Revisión y confirmación de solicitudes aceptadas, enlazando con la etapa administrativa de REC-03. |
| Créditos · `/admin/creditos` | IF-29; CU-26; R04F03, R04F04 | Ajuste de saldo personal o promocional con destinatario, operación, cantidad positiva, motivo válido, comentario y confirmación expresa. |
| Rutas · `/admin/rutas` | IF-30; CU-27; R06F01, R06F04, R06F05 | Consulta y gestión global, publicación oficial o retirada, reutilizando los elementos de edición de rutas. |
| Merchandising · `/admin/merchandising` | IF-31; CU-28; R11F01–R11F03 | Consulta, creación, edición, publicación o retirada del catálogo global, con las validaciones de publicación existentes. |
| Trazabilidad · `/admin/trazabilidad` | IF-32; CU-29; R12F01, R12F03, R12F04 | Consulta del registro y de sus datos relacionados, exclusivamente de lectura. |

**Alternativas y restricciones:** desactivar una cuenta impide operaciones privadas y cancela automáticamente sus reservas futuras confirmadas con devolución; desactivar un establecimiento exige que no existan esas reservas y no las cancela automáticamente. La reactivación conserva el historial sin restaurar reservas canceladas. Los ajustes no pueden dejar saldo negativo ni editar movimientos anteriores: requieren confirmación expresa y las correcciones se registran como movimientos compensatorios. Cancelar la confirmación no ejecuta el ajuste. La confirmación de membresía exige condiciones vigentes aceptadas por el usuario. La protección de rutas con reservas se aplica también aquí; la primera publicación centraliza su gestión permanentemente. Las acciones se solicitan expresamente y se presenta su resultado, sin confundirlas con la navegación. La trazabilidad no admite edición o borrado; el merchandising no incorpora ventas.

**Trazabilidad:** CU-23–CU-29 y funciones RFTP indicadas en la tabla, con especificación completa en 3.6 y en cada caso de uso.

**Resultado previsto:** operación central confirmada dentro de sus reglas o consulta autorizada; conservación de datos e historial y rechazo funcional cuando no se cumplan las condiciones.

## 6. Layouts y navegación compartida

**Estado:** L-01–L-06 CONFIRMADAS Y DOCUMENTADAS — LAYOUTS PÚBLICOS Y PRIVADOS EN USO. REVISIÓN VISUAL GLOBAL PENDIENTE.

Se define la estructura común de las áreas, coherente con las interfaces y rutas de 3 y 4. Según [AT-13, AT-14 y AT-15](06_arquitectura.md#34-at-13--renderizado-y-enrutamiento-del-frontend), se utilizarán React Router Data Mode, rutas anidadas, organización por funcionalidades y elementos reutilizables; la migración a `createBrowserRouter` y `RouterProvider` está implementada y verificada localmente. Estas decisiones no fijan todavía carpetas, nombres o inventario definitivo de componentes React, endpoints ni rutas adicionales.

### 6.1. L-01 · Cabecera global compartida

La cabecera global reúne la identidad de CafeRacer con enlace a Inicio y los accesos principales de 4.2: Establecimientos, Rutas, Agenda, Merchandising y Aparcamiento. Este último conduce a un servicio privado, sin hacer pública su disponibilidad. Ofrece «Iniciar sesión» a visitantes y conserva el acceso al registro desde IF-12. Para usuarios autenticados, el menú de cuenta ofrece «Mi cuenta» y el cierre de sesión. Gestión se ofrece a gestores y administradores, y Administración general solo al administrador general. Un gestor sin asignación conserva el acceso informativo de `/gestion` definido en N-03, sin operaciones locales.

Las opciones reflejan el estado autenticado y los permisos vigentes, sin sustituir la comprobación del backend. El cierre de sesión aplica REC-02 y AT-09; no añade una pantalla. Los criterios cromáticos se concretan en V-02 y la composición representativa en 11.2; la adaptación y las dimensiones de los controles reales se comprobarán al implementar.

El acceso a la cuenta comparte dimensiones y estilo en ambos estados. En escritorio mide 40 px de alto y muestra un icono de perfil con «Iniciar sesión» o un avatar cuadrado con el nombre. En móvil mide 48 × 48 px y muestra solo el icono o el avatar, en una caja de 28 × 28 px. Queda junto al botón del menú principal y fuera de su desplegable. El acceso conserva su nombre accesible y el indicador de foco.

### 6.2. L-02 · Layout público

Inicio, establecimientos, rutas, Agenda y merchandising comparten cabecera, navegación principal, contenedor de contenido adaptable y pie público. No tendrán menú lateral permanente. El contenido conserva la relación entre cada listado y sus fichas y utiliza las mismas fichas para visitantes y usuarios autenticados, adaptando las acciones disponibles a sus permisos.

Registro e inicio de sesión emplean la estructura general de la aplicación con sus formularios funcionales, sin crear una aplicación o navegación pública duplicada. Los patrones funcionales de listados, fichas y formularios se concretan en 8 y su diseño visual representativo aprobado se recoge en 11.2. Su materialización y verificación corresponden a implementación y pruebas.

### 6.3. L-03 · Layout de «Mi cuenta»

`/cuenta` (IF-13) es la entrada al resumen personal sencillo de 3.3. Su estructura combina la cabecera global, navegación secundaria personal y área principal de contenido. La navegación secundaria ofrece el resumen y las secciones Perfil, Membresía, Créditos y Reservas (IF-14–IF-17) en las rutas de N-02.

En escritorio se utiliza un menú lateral adherente y en móvil un selector desplegable adherente bajo la cabecera, con la separación lateral como referencia. El encabezado identifica la sección activa. La navegación interna conserva el layout y actualiza su contenido mediante React Router; la entrada directa, la recarga y el regreso desde otra área verifican la sesión con el servidor antes de mostrar información privada. El selector comunica su estado y permite cerrar con Escape o mediante interacción exterior. El layout no concede funciones de gestión por disponer de membresía.

### 6.4. L-04 · Layout de gestión de establecimientos

Gestión mantiene la cabecera global, una navegación secundaria propia, identificación clara del establecimiento de trabajo y un área principal reutilizable. La navegación incluye la entrada al dashboard IF-33 y las siete secciones Información, Eventos, Salidas, Rutas, Aparcamiento, Reservas y participantes y Créditos promocionales (IF-19–IF-25), con las rutas de N-03 y la consulta común de N-05.

El gestor asignado entra en IF-33 en la base de su establecimiento; sin asignación, `/gestion` presenta información sin operaciones. El administrador puede seleccionar otro establecimiento y utiliza el mismo dashboard y las mismas interfaces locales. IF-33 combina indicadores y listas breves según 8.7; `informacion` conserva la edición operativa. Cada consulta y operación valida el establecimiento y los permisos en el backend. P-03 revisa expresamente la anterior exclusión de este dashboard, manteniendo la separación respecto a «Mi cuenta» y los ámbitos centrales.

### 6.5. L-05 · Layout de administración general

`/admin` muestra IF-34 como entrada habitual. El área combina cabecera global, acceso al dashboard, navegación propia para las siete secciones IF-26–IF-32 y contenido compartido de listados, detalles y formularios. P-03 revisa expresamente la anterior redirección y exclusión del dashboard en N-04; su estructura funcional se documenta en 8.8.

La reutilización de elementos de gestión, como la edición de rutas o la información operativa local, conserva sus reglas y evita duplicar interfaces por rol. El cambio al contexto de un establecimiento utiliza L-04; no convierte sus funciones locales en ámbitos centrales nuevos. Las opciones y acciones de cada sección respetan su autorización y las consultas de solo lectura. IF-34 reutiliza información existente sin funciones analíticas nuevas; la navegación toma como referencia el diseño aprobado de 11.2; su materialización e interacción se comprobarán al implementar.

### 6.6. L-06 · Navegación responsive

La estructura conservará las funcionalidades autorizadas y las relaciones entre áreas en escritorio, tabletas y móviles. Los menús laterales previstos en escritorio, incluido el personal, se adaptarán al espacio disponible; el cambio de formato no ocultará definitivamente secciones o acciones autorizadas.

La jerarquía entre navegación principal, secundaria y contenido deberá ser comprensible. Los controles deberán permitir uso con teclado y tecnologías de asistencia, manteniendo las opciones que correspondan a los permisos del usuario. RD-01 y AC-01 desarrollan estos criterios en 9; no acreditan accesibilidad ni comportamiento responsive probados.

V-01–V-05 y las familias del apartado 8 establecen la base visual y funcional. RD-01 y AC-01 concretan en 9 el enfoque mobile-first, la adaptación y accesibilidad; EI-01 define en 10 el tratamiento general de estados, foco y confirmaciones. Breakpoints, dimensiones, iconografía, valores finales de estilos y materialización de interacciones siguen pendientes de concreción y verificación. Se mantienen CSS estándar, CSS Modules y tokens mediante CSS Custom Properties de AT-15.

### 6.7. Responsabilidades compartidas y reutilización

Las estructuras anteriores organizan áreas y navegación; los componentes funcionales presentan datos y operaciones de cada ámbito. La reutilización se define por responsabilidad, sin imponer todavía una estructura física de carpetas o un componente React por fila:

| Responsabilidad conceptual | Criterio compartido |
| --- | --- |
| Cabecera global y navegación principal | Identidad, secciones públicas y accesos autenticados de L-01, con visibilidad según permisos. |
| Navegación secundaria por área | Secciones personales, locales o centrales, manteniendo rutas y contexto propios. |
| Contenedor de contenido | Área principal adaptable donde se presenta la interfaz elegida, con jerarquía respecto de la navegación. |
| Pie de página | Compartido en el área pública. Podrá adoptar una versión mínima en gestión y administración para priorizar el espacio de trabajo. Los controles «Contacto» y «Privacidad» abren sus respectivos diálogos informativos en la página actual, con cierre mediante botón o Escape y retorno del foco al control que los abrió. Su presentación general figura en las maquetas. |
| Contexto de usuario autenticado | Información necesaria para presentar opciones y estado de sesión; no es autoridad de permisos ni almacena credenciales. |
| Contexto del establecimiento gestionado | Identificación y navegación del establecimiento autorizado, con selección para el administrador y tratamiento informativo del gestor sin asignación. |
| Indicaciones de ubicación o jerarquía | Orientación dentro del área cuando aporte claridad, sin fijar todavía un patrón visual o control concreto. |
| Presentación funcional de listados, fichas y formularios | Reutilización cuando coincidan responsabilidades, preservando validaciones, diferencias de ámbito y acciones autorizadas. No cierra su catálogo de componentes. |

Los datos procedentes del servidor seguirán gestionándose según AT-14, separados del estado local o compartido de interfaz; React Context se utilizará cuando sea necesario, sin replicar la autoridad del backend. El contexto de usuario y la caché privada respetarán AT-09 y AT-14, incluida la limpieza de datos al cerrar sesión o cambiar de identidad. Esta estructura no resuelve la configuración concreta de consultas, caché, mutaciones o sesiones.

L-01–L-06 concretan estructura y responsabilidades y se complementan con la base visual de 7, las familias de 8 y los criterios generales RD-01, AC-01 y EI-01 de 9 y 10. L-04 y L-05 conservan los dashboards confirmados por P-03. La composición representativa está elaborada según 11.2; permanecen pendientes los ajustes de adaptación en componentes reales, la implementación y las pruebas. Ambos mapas incorporan P-03, cuentan con exportaciones regeneradas y están aprobados definitivamente por el autor.

## 7. Identidad visual y componentes

**Estado:** V-01–V-05 DOCUMENTADAS — FUNDAMENTOS CSS Y FUENTES INCORPORADOS EN I00.3 — COMPONENTES Y PANTALLAS INCORPORADOS POR INCREMENTOS. VALIDACIÓN VISUAL GLOBAL PENDIENTE.

La referencia visual aprobada es el diseño editable de Figma y sus exportaciones, localizados en 11.2. La página «00 · Guía visual» reúne fundamentos y biblioteca. Las decisiones siguientes concretan AT-15 para la parte pública, «Mi cuenta», gestión y administración, sin acreditar CSS ni componentes implementados. Se distinguen las referencias históricas de las maquetas de las concreciones posteriores aprobadas para implementación, que prevalecen donde revisan expresamente aquellas referencias. Se conserva el resto del diseño aprobado; sus ajustes durante el desarrollo deberán estar justificados y comprobados.

### 7.1. V-01 · Dirección estética

**Estado:** CONFIRMADO.

CafeRacer adoptará una identidad de garaje urbano contemporáneo, inspirada en la cultura café racer y scrambler, el diseño industrial clásico y las prendas deportivas vintage. Debe transmitir personalidad motera, comunidad, carácter comercial y calidad, sin representar un motoclub tradicional.

Ladrillo rojo visto, maderas cálidas, cuero, acero, motocicletas clásicas y neorretro, iluminación ambiental cálida y azules oscuros de prendas deportivas clásicas orientan la fotografía y la atmósfera. La expresión será sobria y reconocible: más editorial en la portada y más contenida en formularios, tablas y herramientas de trabajo, manteniendo una misma identidad.

La fotografía podrá tener protagonismo en la portada y acompañar tarjetas y fichas cuando haya imágenes. Su encuadre y tratamiento deben preservar la lectura de los textos. Texturas, iconos y motivos industriales serán apoyos puntuales, sin recargar los controles ni sustituir etiquetas comprensibles.

Los recursos gráficos y contenidos de ejemplo de las maquetas no se consideran recursos definitivos de producción ni añaden funcionalidades. El alcance no incluye búsqueda global, funciones sociales, aportaciones de usuarios, directorios de negocios externos ni acciones de comunidad ajenas al proyecto. Los accesos de la portada remiten a las secciones existentes.

### 7.2. V-02 · Esquema cromático

**Estado:** PALETAS Y COLORES SEMÁNTICOS CONSERVADOS E INCORPORADOS COMO TOKENS CSS — VERIFICACIÓN VISUAL DE CONTRASTE PENDIENTE.

Se mantienen las cuatro paletas primitivas Pizarra, Café, Acero y Teja, representadas históricamente en Figma por `palette/pizarra`, `palette/cafe`, `palette/acero` y `palette/teja`, separadas de los tokens semánticos `color/*`. La nomenclatura CSS aprobada es inglesa, sin alias españoles duplicados:

| Nombre histórico en Figma | Nombre CSS | Prefijo de propiedades | Niveles conservados |
| --- | --- | --- | --- |
| Pizarra | Slate | `--palette-slate-*` | 100–900, cada 100: nueve valores. |
| Café | Coffee | `--palette-coffee-*` | 100–900, cada 100: nueve valores. |
| Acero | Steel | `--palette-steel-*` | 100–900, cada 100, más 825, 850 y 875: doce valores. |
| Teja | Rust | `--palette-rust-*` | 100–900, cada 100: nueve valores. |

Los 39 valores y su numeración se conservan íntegros en [`palette.css`](../frontend/src/styles/tokens/palette.css). La consulta histórica del 01/11/2026 permitió registrar los alias siguientes; la consulta directa de consolidación confirma las 23 variables semánticas y completa su cobertura, manteniendo la excepción de `icon-outline` descrita en 7.5.1. Los nombres de la tabla corresponden a Figma; en CSS se utiliza la correspondencia inglesa anterior mediante `var()`. La incorporación de tokens no acredita contraste visual verificado.

| Token semántico de Figma | Referencia de paleta | Valor del diseño |
| --- | --- | --- |
| `color/background`, `color/on-action-primary` | `palette/pizarra/900` | `#171D23` |
| `color/surface` | `palette/pizarra/800` | `#2F3A44` |
| `color/surface-alt` | `palette/pizarra/700` | `#4C5862` |
| `color/body`, `color/surface-card`, `color/button-secondary` | `palette/acero/850` | `#13242F` |
| `color/header` | `palette/acero/875` | `#101F29` |
| `color/text-primary` | `palette/cafe/100` | `#F3E8D5` |
| `color/text-secondary` | `palette/acero/300` | `#9CB2C3` |
| `color/action-primary`, `color/text-display` | `palette/cafe/200` | `#EBE2D2` |
| `color/accent` | `palette/teja/500` | `#CC6047` |
| `color/accent-text` | `palette/teja/300` | `#DA9477` |
| `color/text-tertiary` | `palette/acero/400` | `#7F97A9` |
| `color/border` | `palette/acero/700` | `#30475D` |
| `color/border-control` | `palette/acero/500` | `#67788B` |
| `color/image-placeholder` | `palette/pizarra/900` | `#171D23` |
| `color/divider` | `palette/acero/700` | `#30475D` |
| `color/icon-muted` | `palette/acero/300` | `#9CB2C3` |
| `color/border-emphasis`, `color/brand-mark` | `palette/cafe/200` | `#EBE2D2` |

La tabla resume responsabilidades y alias comprobados; el catálogo completo permanece en la fuente Figma. La traducción a CSS verificará su uso real, legibilidad y contraste. Si una combinación presenta problemas, se registrará la necesidad de revisarla durante la implementación, sin cambiar unilateralmente la paleta aprobada.

La interfaz utiliza colores sólidos en fondos, tarjetas, superficies y botones. Los héroes fotográficos, la sección editorial de Merchandising y las tarjetas de exploración de Inicio conservan su tratamiento fotográfico para favorecer la lectura.

Las secciones convencionales de las páginas públicas dejan visible el azul corporativo de los [estilos base](../frontend/src/styles/base.css), definido por el token `--color-body` (Acero 850). El espaciado y la jerarquía del contenido separan las secciones. Paneles, tarjetas y controles conservan sus propias superficies. Titulares y textos principales utilizan crema o blanco cálido y la información secundaria mantiene su tratamiento de contraste.

Las acciones principales tendrán relleno crema y texto oscuro. Las secundarias usarán superficies oscuras, bordes y textos con contraste suficiente. El rojo teja se reservará para pequeños iconos, líneas, etiquetas o motivos puntuales: no será dominante ni el estilo habitual de los botones principales. El acero azulado servirá de apoyo, sin asumir que cualquier uso como borde o texto tiene contraste suficiente.

Los colores de estado tendrán significado funcional y no se emplearán indiscriminadamente como decoración. El acento de marca no determina por sí solo el color de error, advertencia o acción destructiva. Las combinaciones y sus variantes de interacción deberán comprobarse según AC-01; cualquier ajuste necesario se registrará y revisará antes de modificar los valores aprobados.

### 7.3. V-03 · Tema visual

**Estado:** CONFIRMADO.

Se utilizará un tema principal oscuro en todas las áreas de la aplicación, incluidos los dashboards. Fotografías luminosas, acentos cálidos y controles crema establecerán la jerarquía sobre las superficies oscuras.

El alcance inicial no incluye selector claro/oscuro, un segundo tema ni persistencia de preferencias de tema. La capacidad técnica de sobrescribir tokens descrita en AT-15 se mantiene como capacidad de la arquitectura, sin convertirla en una función de producto.

### 7.4. V-04 · Tipografía y jerarquía

**Estado:** ANTONIO Y MANROPE LOCALES Y ESCALAS CSS INCORPORADAS EN I00.3 — RENDERIZADO, LEGIBILIDAD Y ACCESIBILIDAD PENDIENTES DE VERIFICACIÓN.

#### 7.4.1. Referencia histórica del diseño Figma

Las maquetas aprobadas utilizan Inter, Oswald, Barlow Condensed y Lobster. La consulta de los estilos locales de Figma confirmó 21 estilos tipográficos organizados en `typography/brand`, `heading`, `body`, `navigation`, `action` y `meta`. Se conservan ejemplos representativos como trazabilidad del diseño previo; no constituyen la selección vigente para implementar el frontend:

| Uso y estilo de Figma, bajo `typography/` | Familia y peso actuales | Tamaño / interlineado en Figma |
| --- | --- | --- |
| Marca · `brand/wordmark` | Lobster Regular | 43 px / automático |
| Navegación · `navigation/main` | Inter Medium | 14 px / automático |
| Introducción · `body/lead` | Inter Regular | 21 / 29 px |
| Texto de tarjeta · `body/card` | Inter Regular | 14 / 21 px |
| Titular de portada · `heading/hero` | Oswald SemiBold | 96 / 116 px |
| Titular móvil · `heading/mobile-hero` | Oswald SemiBold | 52 / 62 px |
| Botón · `action/button` | Oswald Medium | 15 px / automático |
| Sección · `heading/section` | Barlow Condensed Bold | 35 px / automático |
| Tarjeta · `heading/card` | Barlow Condensed Bold | 29 px / automático |

#### 7.4.2. Selección aprobada para implementación

Se aprueban Antonio para titulares y Manrope para textos e interfaz. El logotipo utilizará su propio recurso gráfico. Esta selección sustituye las familias y medidas tipográficas anteriores como referencia de implementación, sin modificar los archivos Figma ni sus exportaciones en esta intervención.

| Familia | Uso | Escritorio | Móvil | Peso |
| --- | --- | --- | --- | --- |
| Antonio | Hero | 80 px | 48 px | 700 |
| Antonio | Título de página | 64 px | 40 px | 700 |
| Antonio | Título de sección | 24 px | 20 px | 700 |
| Antonio | Título de tarjeta | 26,4 px | 24 px | 700 |
| Manrope | Navegación | 10 px | 10 px | 500 |
| Manrope | Introducción hero | 20 px | 20 px | 400 |
| Manrope | Texto general | 14 px | 14 px | 400 |
| Manrope | Descripción de tarjetas | 12 px | 12 px | 400 |
| Manrope | Título de actividades | 14 px | 14 px | 600 |
| Manrope | Metadatos de actividades | 10 px | 10 px | 500 |
| Manrope | Descripción de actividades | 10 px | 10 px | 400 |
| Manrope | Botones y enlaces de acción | 14 px | 14 px | 700 |

Las medidas aprobadas se trasladarán a `rem`. Se emplearán tamaños fluidos mediante `clamp()` donde resulte conveniente, principalmente en los titulares de Antonio; I00.3 concreta la interpolación inicial en 3.10 de arquitectura. El tamaño compartido de títulos de tarjeta se ajusta posteriormente a `clamp(1.5rem, 1.375rem + 0.5vw, 1.65rem)` para la portada; su efecto en otras secciones se acepta provisionalmente hasta la revisión individual de estas. Se mantendrán constantes los tamaños indicados de Manrope: los textos de 10 px no aumentarán en móvil por decisión visual expresa. La legibilidad, ampliación y accesibilidad se comprobarán en la aplicación real; cualquier modificación visual adicional deberá revisarse antes de incorporarla. Los interlineados CSS tampoco quedan fijados por el interlineado automático de las maquetas. I00.3 incorpora los binarios originales, sus rangos de peso y licencias SIL OFL 1.1, con [procedencia verificable](../frontend/public/fonts/README.md), precarga y `font-display: swap`. Disponibilidad, licencia y glifos españoles quedan contrastados; renderizado, sustitución tipográfica, rendimiento y efecto sobre CLS siguen pendientes de comprobación en navegador.

La jerarquía distinguirá título de página, encabezados de sección, información principal, texto de apoyo, etiquetas y valores. En los dashboards, el indicador y su denominación deben leerse conjuntamente; en tablas y formularios prevalecen claridad y comparación. Los encabezados visuales deberán corresponder a una estructura semántica coherente.

### 7.5. V-05 · Design Tokens y sistema de componentes

**Estado:** TOKENS Y ORGANIZACIÓN INICIAL CSS IMPLEMENTADOS EN I00.3 — AMPLIACIÓN A COMPONENTES Y VERIFICACIÓN VISUAL PENDIENTES.

Se utilizarán CSS estándar, CSS Modules y CSS Custom Properties según [AT-15](06_arquitectura.md#36-at-15--estrategia-css-y-sistema-de-design-tokens). Los primitivos expresarán valores de referencia; los semánticos, su finalidad; los tokens específicos de componente serán opcionales cuando aporten una diferencia real. Los componentes consumirán preferentemente tokens semánticos, evitando colores dispersos y alias innecesarios.

Los tokens se separarán por responsabilidad: paleta, colores semánticos, espaciado, tamaños y tipografía, conforme a la organización aprobada en AT-15. Se adopta una base de espaciado de 8 px, con incrementos de 4 px cuando sean necesarios, utilizando `rem` para espaciados y tamaños tipográficos. Las referencias numéricas siguientes conservan la procedencia de Figma; la selección tipográfica vigente es la de 7.4.2 y las concreciones de controles y estados se recogen en 7.8. No se exige un archivo ni un token por cada propiedad.

| Categoría | Referencia actual en Figma | Traducción prevista |
| --- | --- | --- |
| Paleta y colores semánticos | `palette/*` y `color/*`, con alias de 7.2 | Valores y responsabilidades separados en `palette.css` y `colors.css`, conforme a 3.10 de arquitectura. |
| Tipografía | Estilos históricos `typography/*` de 7.4.1 | Aplicar la selección aprobada de 7.4.2; incorporar y comprobar familias, pesos y jerarquías compartidos. |
| Espaciado | `spacing/4`, `/8`, `/16`, `/24`, `/32`, `/40`, `/48`, `/64`, `/80`, `/96`, `/128` | Valores respectivos de 4–128 px en el diseño; reutilizar la escala necesaria en CSS. |
| Radios | `radius/4`, `/8`, `/16`, `/24` | 4, 8, 16 y 24 px en Figma, ajustables al materializar los componentes. |
| Alturas de controles | `size/control/40`, `/48`, `/56` | 40, 48 y 56 px en las referencias; no fijan por sí solas todos los tamaños responsive. |
| Alturas de referencia de tarjetas | `size/card/feature-height`, `/activity-height`, `/parking-step-height` | 200, 120 y 128 px, trasladados a `--size-card-feature-height: 12.5rem`, `--size-card-activity-height: 7.5rem` y `--size-card-parking-step-height: 8rem`. Referencias reutilizables, sin imponer alturas rígidas a los componentes. |
| Trazos | `stroke/default`, `stroke/accent` | 1 y 3 px en el diseño actual. |
| Estados y foco | Criterios de AC-01 y EI-01 | Completar y verificar sus combinaciones reales; la biblioteca visual no acredita todos los estados implementados. |

La consulta directa confirmó las escalas numéricas resumidas. Figma conserva las demás variables, estilos y dimensiones de componentes; no se exige transcribirlos exhaustivamente ni crear un token CSS por propiedad. Conforme a AT-15, el sistema básico deberá materializarse desde el primer incremento del frontend mediante CSS Custom Properties, con ajustes justificados y comprobados. La [base visual de I00.3](06_arquitectura.md#310-base-visual-inicial-de-i003) materializa los valores documentados en seis grupos de tokens, con fuentes, reset y estilos base separados. No se establece una correspondencia automática con todo el catálogo Figma ni se crean componentes sin uso.

#### 7.5.1. Cobertura de los fundamentos y excepciones

La consulta de solo lectura del [archivo conectado](https://www.figma.com/design/j5ZOtK31ZRnd1DoxBc5oIR/CafeRacer) confirma 85 variables: 39 colores primitivos, 23 colores semánticos y 23 medidas. La consolidación de I00.3 contrasta nombres, valores y alias con los archivos CSS; conserva las decisiones posteriores de tipografía, estados, foco, contenedores e iconografía y no modifica Figma ni reincorpora las tipografías históricas sustituidas.

| Fundamento de Figma | Cobertura inicial en `9322cc3` | Cobertura tras consolidar |
| --- | --- | --- |
| Primitivos cromáticos | 13 de 39 | 39 de 39; 26 valores añadidos y 13 renombrados sin alterar sus colores. |
| Colores semánticos | 17 de 23 | 22 de 23; cinco responsabilidades añadidas y una excepción registrada. |
| Medidas | 20 de 23 | 23 de 23: once espaciados, cuatro radios, tres controles, dos trazos y tres referencias de tarjetas. |
| Total de propiedades CSS, incluidas decisiones posteriores | 99 | 134; este total no representa el número de variables Figma. |

Los semánticos `image-placeholder`, `divider`, `icon-muted`, `border-emphasis` y `brand-mark` usan primitivos mediante `var()`. El token posterior `--color-action-primary-hover` referencia Coffee 100 (`#F3E8D5`), conservando el color anterior del hover sin vincular el fondo de la acción al texto principal. Se mantienen los cuatro estados de mensajes, su texto descriptivo y los demás semánticos posteriores; las responsabilidades distintas no se fusionan por compartir un mismo color.

**Excepción pendiente — `color/icon-outline`:** Figma registra negro `#000000` en `VariableID:48:2`, con alcance `STROKE_COLOR` y sin descripción. No se encuentran vínculos directos a esa variable en las tres páginas consultadas, por lo que no se acredita su pertenencia a un recurso gráfico específico ni se generaliza su uso. Se conserva documentada y se excluye del CSS semántico del tema oscuro hasta aclarar el contexto; no se crea un primitivo negro ni se sustituye por otro color.

Las medidas de tarjetas son referencias históricas, no tamaños obligatorios para todas las anchuras. Los componentes decidirán su aplicación responsive cuando se implementen. La disponibilidad de fundamentos todavía no consumidos es intencionada; no obliga a crear componentes ni nuevas abstracciones. `StatusBadge neutral`, la adopción de Lucide y la revisión visual siguen pendientes en sus apartados correspondientes.

### 7.6. Catálogo inicial de componentes conceptuales

La página «00 · Guía visual» contiene una biblioteca de **41 componentes reutilizables**, contando cada conjunto de variantes como una unidad y sin sumar sus variantes como componentes independientes. El recuento se ha comprobado mediante el conector de Figma. Se organiza por responsabilidades: identidad y layouts; navegación y cuenta; acciones y formularios; cabeceras y rótulos; filtros y actividades; tarjetas e información; rutas y GPX; filas operativas y paneles; y aparcamiento. Incluye variantes cuando corresponden, como cabecera, botones, enlaces, Agenda, indicadores y franjas.

El catálogo siguiente resume esas responsabilidades y complementa L-01–L-06, sin reproducir las 41 fichas. Los componentes Figma son recursos de diseño: no equivalen a componentes React implementados ni fijan nombres, carpetas o bibliotecas de código.

| Elemento | Criterio visual | Responsabilidad funcional |
| --- | --- | --- |
| Botones y enlaces | Jerarquía principal crema y secundaria oscura; foco e interacción distinguibles | Diferenciar navegación de ejecución de acciones; texto que identifique el destino o la operación. |
| Campos y controles de formulario | Etiquetas, ayudas y agrupaciones consistentes; lectura clara sobre fondo oscuro | Captura y selección de datos permitidos, obligatoriedad y validación; no depender del placeholder como etiqueta. |
| Tarjetas | Superficie diferenciada, imagen cuando corresponda e información jerarquizada | Resumen de un recurso y acceso a su ficha, sin reproducir todas sus operaciones. |
| Listados y tablas | Encabezados y valores comparables, con densidad adecuada al trabajo | Consultar colecciones y estados; ofrecer únicamente las acciones y filtros confirmados para cada ámbito. |
| Etiquetas de estado | Texto y apoyo visual coherentes, sin depender solo del color | Identificar estado de cuenta, solicitud, publicación, cancelación o reserva según su dominio. |
| Mensajes de validación | Asociación reconocible con el campo o la operación, lectura accesible | Explicar el problema y orientar su corrección sin exponer datos protegidos. |
| Diálogos de confirmación | Operación, destinatario o recurso e impacto claramente diferenciados | Obtener confirmación expresa cuando corresponda y permitir desistir sin ejecutar la operación. Tratamiento común en 10.4, pendiente de materialización y verificación en componentes reales. |
| Navegación contextual | Jerarquía y ubicación actual comprensibles | Mantener área, establecimiento o recurso seleccionado y respetar permisos. |
| Contenedores y encabezados de sección | Separaciones y tipografía compartidas | Agrupar contenido relacionado y orientar su lectura, sin añadir ámbitos funcionales. |
| Indicadores de resumen | Valor y denominación legibles; presentación sobria | Mostrar datos o recuentos existentes de IF-13, IF-33 e IF-34, sin analítica avanzada. |
| Presentación de imágenes | Encuadre coherente y lectura de contenido adyacente | Respetar principal y orden disponibles; prever ausencia de imagen y alternativas textuales según su función. |

La distinción visual de un control no modifica autorizaciones, validaciones ni garantías transaccionales. Los diálogos y estados asociados no crean por sí solos nuevas páginas. El estilo y la escala de iconografía se concretan en 7.9; Lucide permanece como biblioteca propuesta y los recursos gráficos concretos siguen pendientes, sin incorporar dependencias no confirmadas.

### 7.7. Estados visuales y concreciones pendientes

La identidad deberá admitir carga, listados vacíos, errores de validación, confirmación, rechazo por reglas de negocio, sesión expirada y restricciones de autorización o membresía. Las etiquetas no confundirán carga con cero resultados ni una operación solicitada con una operación confirmada por el servidor.

Se mantiene como objetivo una legibilidad y contraste compatibles con [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/), con texto legible sobre imágenes y comunicación que no dependa solo del color. La [referencia de contraste de W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum) orientará la comprobación de las combinaciones reales. No se afirma conformidad ni pruebas superadas a partir de la paleta o las maquetas.

El diseño visual representativo y sus referencias históricas se conservan. La selección y las escalas tipográficas y las concreciones de controles y estados quedan aprobadas en 7.4.2 y 7.8; el estilo y las referencias de iconografía, en 7.9. Las fuentes, los tokens y la presentación CSS de las dos vistas técnicas se incorporan en I00.3, sin implementar IF-01 ni el catálogo de componentes. Permanecen pendientes la adopción concreta de la biblioteca propuesta y los recursos gráficos definitivos, la verificación de legibilidad y los ajustes revisados de composición y adaptación responsive que exija la implementación. RD-01 y AC-01 definen adaptación, accesibilidad y comprobación prevista en 9; EI-01 define estados y confirmaciones en 10, con criterios de foco y comunicación accesible. La materialización de estados e interacciones, su implementación y pruebas siguen pendientes. Los apartados 7 y 8 conservan la base visual y funcional de ese trabajo.

### 7.8. Concreciones aprobadas para controles y estados

**Estado:** APROBADAS DOCUMENTALMENTE — IMPLEMENTACIÓN Y VERIFICACIÓN PENDIENTES.

Estos componentes base se reutilizarán y especializarán por funcionalidad mediante composición, variantes explícitas y sobrescrituras controladas, conforme a AT-15. Los nombres siguientes identifican los patrones aprobados; no crean componentes React ni amplían el inventario funcional o las 41 unidades históricas de Figma.

#### 7.8.1. Botones y enlaces de acción

Se distinguen `Button`, para acciones, y `ActionLink`, para navegación, con semántica separada y presentación visual compartida. La variante principal utiliza crema con texto oscuro y, al pasar el puntero o activar, Rust 700 con texto crema. La secundaria utiliza azul oscuro, texto y borde crema y, en esos estados, fondo Steel 700. Las transiciones de color duran 200 ms y se desactivan si se solicita movimiento reducido. Los estados compartidos se aplican mediante [CSS Modules](../frontend/src/styles/actionStates.module.css) a las acciones que corresponden a estos patrones; los controles de navegación y selección conservan su tratamiento propio.

La referencia habitual de escritorio es altura de 40 px, radio de 8 px y Manrope de 14 px con peso 700. Se contemplan estados `hover`, `active`, `focus` y `disabled`, con contorno de foco visible en teja. Las acciones táctiles conservarán objetivos accesibles y podrán requerir dimensiones distintas en móvil, pendientes de comprobación según AC-01.

#### 7.8.2. Formularios

Los campos de texto y selectores tendrán como referencia una altura de 40 px y radio de 8 px, manteniendo colores y bordes aprobados. El texto de campo utilizará Manrope de 14 px y peso 400; las etiquetas, 12 px y peso 500; las ayudas, 11 px y peso 400. Se aplicará la revisión de legibilidad y adaptación de 7.4.2.

El selector será nativo, con flecha personalizada centrada verticalmente, sin alterar su comportamiento accesible. Las textareas tendrán altura adaptable; checkbox y radio dispondrán de zonas de interacción adecuadas. Se utilizarán componentes base reutilizables, con especializaciones cuando correspondan, conservando etiquetas, ayudas, errores y asociaciones accesibles de AC-01.

#### 7.8.3. Mensajes de estado

Se aprueban las variantes `success`, `error`, `warning` e `info` y los siguientes valores semánticos, pendientes de implementación y comprobación de contraste:

| Variante | Fondo | Borde | Texto destacado e icono |
| --- | --- | --- | --- |
| `success` | `#132C2A` | `#35655A` | `#9CDBB8` |
| `error` | `#302326` | `#77474B` | `#EFA8A2` |
| `warning` | `#312C22` | `#75613C` | `#F0CB87` |
| `info` | `#152B3A` | `#38596D` | `#AACADD` |

El texto descriptivo utilizará `#C4D2DD`. Las referencias de composición son padding vertical de 12 px y horizontal de 24 px, separación de icono y texto de 8 px y de título y descripción de 4 px, título Manrope de 14 px con peso 600, descripción de 12 px con peso 400, icono de 16 px, radio de 8 px y borde de 1 px. Los espaciados y tamaños tipográficos se trasladarán a `rem` según V-05.

Los mensajes incorporarán texto e icono: su significado nunca dependerá solamente del color. La aprobación de estos valores no acredita contraste ni accesibilidad verificados; se comprobarán las combinaciones reales conforme a AC-01 y se conservarán las garantías de comunicación de EI-01.

#### 7.8.4. Notificaciones

Los mensajes integrados permanecerán visibles mientras sean relevantes. Las notificaciones temporales o *toast* tendrán cierre manual y se situarán en la esquina inferior derecha en escritorio. Compartirán el lenguaje visual de los mensajes de estado de 7.8.3.

El cierre de sesión confirmado se comunica mediante una notificación flotante que no recibe el foco ni ocupa espacio en la cabecera. El patrón compartido presenta éxitos e información durante cuatro segundos y utiliza un anuncio no intrusivo. El cierre puede ser manual y la expiración se pausa mientras el control de cierre tiene el foco. Los errores que se presentan con este patrón no caducan automáticamente y tienen prioridad sobre las notificaciones temporales. Las validaciones, las advertencias que requieren intervención y los resultados inciertos permanecen en su contexto conforme a EI-01. La presentación se adapta al ancho disponible y a la preferencia de movimiento reducido.

#### 7.8.5. Carga y ausencia de contenido

Se aprueban los patrones reutilizables `Skeleton` y `EmptyState`. El skeleton se adaptará a la estructura definitiva del contenido. La ausencia de resultados tras una consulta correcta se distinguirá del error de carga según EI-01, sin incorporar acciones o funciones no previstas.

Se minimizará el desplazamiento acumulado del diseño (CLS) como criterio transversal: reservar dimensiones de imágenes y otros contenidos asíncronos, utilizar proporciones y espacios estables y evitar saltos de posición al sustituir placeholders por contenido real. Su aplicación en la composición responsive y su comportamiento en navegador se verificarán conforme a RD-01; esta aprobación no acredita mediciones ni pruebas realizadas.

#### 7.8.6. Dialog

Se aprueba `Dialog` con anchura máxima de 440 px, padding de 24 px y radio de 8 px. El título utilizará Antonio de 24 px y peso 700; el cuerpo, Manrope de 14 px y peso 400. La separación de título y cuerpo será de 16 px y la de cuerpo y acciones, de 24 px. Los botones tendrán altura de 40 px y separación de 8 px. Espaciados y tamaños tipográficos se trasladarán a `rem` conforme a V-05.

La gestión del foco, el cierre mediante Escape cuando proceda y la confirmación de acciones sensibles respetarán AC-01 y el uso selectivo de [10.4](#104-diálogos-de-confirmación-de-uso-selectivo). Esta concreción no añade confirmaciones a operaciones que no las requieren ni acredita comportamiento accesible implementado.

#### 7.8.7. StatusBadge

Se aprueba `StatusBadge` con Manrope de 10 px y peso 600, padding vertical de 4 px y horizontal de 8 px, borde de 1 px y radio de 16 px. Sus variantes serán `success`, `error`, `warning`, `info` y `neutral`, utilizando los tokens pertinentes del sistema y una identificación textual comprensible. La correspondencia cromática concreta de `neutral` queda pendiente; no se inventan nuevos valores de paleta. Se aplicarán las convenciones de unidades y la comprobación de contraste de V-05 y AC-01.

#### 7.8.8. Tabs

Se aprueba `Tabs` con Manrope de 12 px y peso 600, altura de 40 px e indicador inferior activo de 3 px en Teja 500 (`#CC6047`). No tendrá subrayado adicional ni fondo de tipo píldora. La implementación deberá contemplar foco visible y navegación por teclado, con semántica y comportamiento concretos según el uso, pendientes de implementación y verificación conforme a AC-01.

### 7.9. Iconografía

**Estado:** ESTILO Y TAMAÑOS DE REFERENCIA APROBADOS DOCUMENTALMENTE — LUCIDE COMO REFERENCIA Y BIBLIOTECA PROPUESTA, SIN DEPENDENCIA INCORPORADA.

Se utilizarán iconos SVG de trazo sencillo y redondeado, tomando Lucide como referencia y biblioteca propuesta. Se mantendrán la identidad gráfica y los recursos propios de CafeRacer y se utilizarán los colores del sistema de tokens.

| Tamaño de referencia | Uso |
| --- | --- |
| 12 px | Metadatos e información auxiliar. |
| 20 px | Acciones, botones y controles habituales. |
| 28 px | Iconos destacados de tarjetas y secciones. |

La escala orienta el uso y no constituye una restricción absoluta para casos especiales; conserva, por ejemplo, el icono de 16 px aprobado para mensajes en 7.8.3. Un SVG pequeño no determina el tamaño de su área de interacción: los controles mantendrán objetivos adecuados y nombres accesibles según AC-01. La selección concreta de iconos, la adopción de la biblioteca y su incorporación técnica quedan pendientes; esta fase no añade dependencias ni componentes.

## 8. Diseño funcional de las pantallas

**Estado:** OCHO FAMILIAS CON DISEÑO VISUAL REPRESENTATIVO ELABORADO — P-01–P-04 REGISTRADAS — PANTALLAS IMPLEMENTADAS POR INCREMENTOS. REVISIÓN VISUAL GLOBAL PENDIENTE.

Las familias agrupan patrones reutilizables para IF-01–IF-34; no equivalen a ocho pantallas únicas ni fijan el número final de páginas. Se aplican L-01–L-06 y V-01–V-05. El inventario del apartado 3 mantiene la trazabilidad exacta con [RFTP](03_requisitos_rftp.md#3-requisitos-rftp) y [casos de uso](04_casos_de_uso.md#5-especificación-detallada-de-casos-de-uso); aquí se concretan presentación, agrupaciones y relaciones sin repetir todas sus reglas.

| ID | Decisión y estado | Aplicación |
| --- | --- | --- |
| P-01 | ACEPTACIÓN INICIAL · organización en ocho familias | Base de 8.1–8.8, con cobertura de las 34 interfaces y reutilización de patrones. Las maquetas aprobadas de 11.2 representan sus patrones. |
| P-02 | CONFIRMADO · fichas públicas compartidas con acciones adaptadas | Una misma ficha según sesión, membresía y permisos, manteniendo la autorización del backend. |
| P-03 | CONFIRMADO · dos dashboards sencillos como entradas habituales | IF-33 en la base del establecimiento e IF-34 en `/admin`; revisa expresamente las entradas anteriores de N-03, N-04, L-04 y L-05. |
| P-04 | CONFIRMADO · filtro sencillo de tipo en Agenda | Todos, eventos y salidas; próximas actividades como presentación inicial, sin calendario avanzado. |

Los campos y relaciones proceden del [modelo lógico-relacional](05_modelo_de_datos.md#41-transformación-de-entidades-en-tablas): identidad y estados de cuenta, solicitudes y periodos de membresía, cuentas y movimientos de créditos, recursos de establecimiento, reservas, productos, archivos y trazabilidad. Los resúmenes nuevos se obtienen de esos recursos, sin nuevas entidades, estados de negocio ni campos persistidos para indicadores. Contratos de consulta, tamaño de listados breves y ventana temporal de los resúmenes se concretarán al preparar la implementación, sin convertirlos en herramientas analíticas.

### 8.1. Familia 1 · Portada pública

**Implementación local de I03.1:** [IF-01](../frontend/src/features/home/HomePage/HomePage.jsx) sustituye la vista técnica de `/` por presentación de la franquicia, con Antonio/Manrope, tokens y layout público compartidos. En I03.1 los accesos operativos conducían a Establecimientos y Aparcamiento; posteriormente se incorporaron los enlaces a Rutas, Agenda y Merchandising. La cabecera conserva los controles de sesión existentes sin condicionar la lectura pública. El [cierre de I03.1](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad) distingue pruebas locales y observación de publicación. El autor aprueba el diseño actual de las cinco secciones; la [bitácora](10_bitacora_de_desarrollo.md#revisión-final-de-home-if-01) recoge las verificaciones y sus límites.

La [sección fotográfica compartida](../frontend/src/components/PhotoSection/PhotoSection.jsx) proporciona a los héroes y a Merchandising fotografías WebP decorativas con recorte `cover`, fondo de reserva y tres resoluciones disponibles. En móvil se utiliza la imagen de 1600 px. El tratamiento combina oscurecimiento uniforme en móvil y dos capas de degradado en escritorio, con progresión entre 600 y 768 px mediante `progress()` cuando se admite. Sin esa función, se mantiene el tratamiento móvil hasta 768 px y se aplican los degradados de escritorio desde esa anchura. Merchandising conserva su composición editorial y el enlace a su catálogo. El hero de Inicio ofrece accesos a Rutas y Agenda.

Los accesos a Establecimientos, Rutas y Agenda se presentan en tres tarjetas que se reorganizan según el espacio disponible. Cada una incorpora una fotografía decorativa WebP que cubre el fondo con un degradado azul superpuesto, icono SVG externo mediante máscara, numeración, descripción y enlace propio con flecha SVG externa. Los textos utilizan sombras y la descripción emplea `--color-text-on-image`, asociado a `--palette-steel-100`; la numeración utiliza Antonio y `--font-size-number: 1rem`.

La portada compone cinco secciones con JSX y CSS Modules próximos a cada componente, conservando en su módulo común los estilos compartidos. Próximas actividades selecciona hasta tres actividades no canceladas cuyo fin previsto sea posterior al instante actual, incluidas las ya iniciadas. Las tarjetas se construyen con los datos del [listado público de Agenda](api/b07_eventos_y_salidas_organizadas.md#api-188--representación-común) y enlazan a sus fichas. La fecha se presenta en la zona `Europe/Madrid`. La galería pública compartida solicita la [miniatura de la imagen principal](api/b11_archivos_e_imagenes.md#api-268--entrega-de-imágenes) de forma independiente del contenido de la tarjeta. El color pizarra se mantiene durante la carga o si la imagen no está disponible. Las tarjetas se distribuyen con Flexbox y dimensiones flexibles. Se distinguen los estados de carga, error y ausencia de actividades.

Aparcamiento presenta tres pasos en una lista ordenada y enlaza a `/aparcamiento`. Los botones destacados de Rutas, Merchandising y Aparcamiento comparten estados e incorporan iconos SVG decorativos y flecha; el diseño conserva su adaptación móvil y la navegación existente.

**Objetivo y ámbito:** presentar la franquicia, su propuesta de valor y las secciones principales. **Interfaz y acceso:** IF-01, pública, con la cabecera adaptada al estado de sesión.

**Estructura de información:** presentación estática de CafeRacer con una jerarquía editorial clara y accesos destacados a Establecimientos, Rutas, Agenda y Merchandising. Puede utilizar fotografía de alto impacto con texto legible y la identidad de V-01–V-04. El contenido corporativo no requiere un gestor de contenidos nuevo.

**Controles y relaciones:** enlaces a los listados públicos y acceso a la autenticación y a los espacios autorizados mediante L-01. El registro se alcanza desde IF-12. Los textos de los accesos deben corresponder a sus destinos reales; el alcance no incluye una sección social o de comunidad independiente.

**Reutilización, estados y restricciones:** contenedores, encabezados, enlaces, botones de navegación y presentación de imágenes de 7.6. La composición admite recursos gráficos pendientes y diferencia el contenido editorial de cualquier dato dinámico autorizado. No introduce publicaciones de usuarios ni servicios adicionales. Referencias: CU-01 y R05F01.

### 8.2. Familia 2 · Catálogos y listados públicos

**Implementación local de proximidad en I03.1:** IF-02 incorpora «Buscar cerca de mí» y un resultado con distancia geográfica aproximada y enlace a IF-03. Solicita ubicación solo al activar el control, calcula localmente y mantiene el listado manual y su orden ante denegación, fallo o vacío. La posición no se envía ni se almacena; resultados y solicitudes anteriores se descartan cuando se actualiza el catálogo. El [estado de API-B05](api/b05_gestion_y_localizacion_de_establecimientos.md#estado-de-implementación-al-cierre-de-i031) delimita contratos y privacidad; las [evidencias de I03.1](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad) acreditan dos anchuras, teclado y texto al 200 %, sin conformidad global de accesibilidad.

IF-02 abre con el [hero compartido con Inicio](../frontend/src/components/PhotoHero/PhotoHero.jsx), que define la tipografía, el ancho y el espaciado de ambos encabezados. La fotografía, el encuadre y el texto son propios de IF-02. La búsqueda por proximidad se presenta como sección independiente antes del listado.

**Implementación local de I03.2:** [IF-04](../frontend/src/features/routes/RoutesPage.jsx) muestra el catálogo público en el orden de la API y enlaza a IF-05; [IF-05](../frontend/src/features/routes/RouteDetailPage.jsx) presenta características, descripciones disponibles y puntos ordenados. Ambas conservan carga, vacío y error; la ficha distingue ruta no disponible. La portada y la cabecera enlazan a Rutas. En I03.2, `hasGpx` solo indicaba disponibilidad. I06.1 incorpora imágenes y descarga protegida. La revisión global de accesibilidad sigue abierta. Las [evidencias locales](10_bitacora_de_desarrollo.md#i032--cierre-local-del-catálogo-y-fichas-públicas-de-rutas) no acreditan despliegue productivo.

**Implementación local de I03.3:** [IF-06](../frontend/src/features/activities/AgendaPage.jsx) ofrece Agenda con filtro Todos/Eventos/Salidas; [IF-07/IF-08](../frontend/src/features/activities/ActivityDetailPage.jsx) presentan datos, condiciones y estados públicos, incluidos puntos de una ruta asociada no publicada. Las fechas se muestran en Europe/Madrid y las consultas permanecen públicas al resolver la sesión. En I03.3 no había acciones operativas de reserva o descarga; I05.2 incorpora después la confirmación de eventos en IF-07. I05.3 incorpora después la confirmación de salidas desde IF-08; descarga GPX, imágenes y accesibilidad global permanecen pendientes. Las [evidencias locales](10_bitacora_de_desarrollo.md#i033--cierre-local-de-agenda-y-fichas-públicas-de-actividades) no acreditan despliegue productivo.

**Revisión de Agenda y fichas:** IF-06 utiliza el hero fotográfico compartido y tres filtros de texto. Sus tarjetas son enlaces completos con fecha, tipo, establecimiento, descripción, horarios y, para salidas, encuentro; la imagen principal utiliza la miniatura pública. IF-07 e IF-08 comparten hero, descripción, carrusel y datos en dos columnas. Las fechas se presentan en Europe/Madrid; los eventos informativos omiten datos y acciones de reserva. IF-08 reutiliza características, puntos y acceso a GPX de IF-05 con el contexto de la salida, incluso si la ruta no está publicada. El diálogo común presenta condiciones según modalidad, saldo, confirmación y resultado; un saldo conocido insuficiente deshabilita la confirmación sin sustituir las comprobaciones del servidor. Ante incertidumbre, el enlace conduce a reservas propias y la intención permanece en memoria durante la navegación SPA. Los requisitos y la evidencia se relacionan en la [bitácora](10_bitacora_de_desarrollo.md#revisión-de-agenda-y-fichas-de-actividades).

En eventos reservables y salidas con inscripción disponible, el visitante dispone del mismo botón de reserva; al activarlo se abre el diálogo compartido de autenticación, con cierre, Escape y retorno seguro a la ficha tras iniciar sesión. No se crea una reserva automáticamente. Las condiciones de disponibilidad y membresía siguen vigentes.

Respecto de IF-06 en Figma, se sustituye el fondo provisional por fotografías, los filtros se presentan sin cajas y las tarjetas completas son enlaces con horarios y encuentro, sin enlaces de texto separados. IF-07 e IF-08 adoptan la composición compartida y el diálogo de reserva; las referencias gráficas no acreditan por sí solas accesibilidad global ni despliegue.

**Implementación local de I03.4 y revisión posterior:** [IF-09](../frontend/src/features/merchandise/MerchandisePage.jsx) presenta hero fotográfico adaptable, tarjetas verticales con imagen, categoría, nombre y precio, búsqueda parcial en tiempo real y categorías combinables. Los filtros se muestran horizontalmente o mediante un selector compartido según el espacio; durante la actualización se conservan los resultados anteriores y el anuncio accesible. Las imágenes del catálogo utilizan miniaturas y el listado ajusta su altura a los resultados.

[IF-10](../frontend/src/features/merchandise/MerchandiseDetailPage.jsx) conserva su identidad y URL `/merchandising/:productoId`, pero se presenta como diálogo modal sobre IF-09 tanto al acceder desde una tarjeta como directamente o al recargar. El cierre contextual conserva filtros y posición; el acceso directo retorna al catálogo. La ficha muestra imagen completa y selector de miniaturas cuando procede, descripción, características disponibles, precio con IVA y aviso de consulta presencial. Comparte recursos de diálogo y carrusel y no incorpora operaciones comerciales. Las [comprobaciones del bloque](10_bitacora_de_desarrollo.md#revisión-de-merchandising-if-09-e-if-10) distinguen las respuestas simuladas de la integración pendiente.

**Objetivo y ámbito:** explorar recursos y acceder a sus fichas. **Interfaces y acceso:** IF-02, IF-04, IF-06 e IF-09, públicas, bajo L-02.

**Estructura de información:** encabezado de sección, controles confirmados cuando existan, colección de tarjetas y estado de resultados. Las tarjetas presentan identificación, imagen disponible y datos principales del recurso, con acceso a IF-03, IF-05, IF-07, IF-08 o IF-10.

| Interfaz | Información y controles particulares |
| --- | --- |
| IF-02 · Establecimientos | Tarjetas de locales activos con fotografía principal, nombre comercial, descripción completa cuando existe y una etiqueta por servicio asociado, con el nombre del tipo y una indicación textual para los no disponibles. Los datos proceden del [resumen público de API-09](api/b01_convenciones_generales_y_consulta_publica.md#api-09--campos-de-establishmentsummary). Se conserva la búsqueda opcional por proximidad y el enlace a la ficha. |
| IF-04 · Rutas | Rutas publicadas y características disponibles, como zona, dificultad, distancia o duración; no se añaden filtros no confirmados ni un trazado interactivo obligatorio. |
| IF-06 · Agenda | Actividades publicadas con tipo, título, establecimiento y fechas. P-04 incorpora filtro Todos, Eventos y Salidas y presenta inicialmente las próximas actividades. Cada tipo conserva su ficha y condiciones. |
| IF-09 · Merchandising | Nombre, categoría, imagen y precio; búsqueda parcial por nombre sin distinguir mayúsculas y minúsculas y filtro por categoría, combinables según CU-05. |

**Relaciones y reutilización:** tarjetas, imágenes, etiquetas y controles de selección o búsqueda se comparten cuando tengan igual responsabilidad. La navegación conserva la relación listado–ficha y no crea una búsqueda global ni funciones de organización personal de Agenda.

**Estados y restricciones:** distinguir carga, colección vacía, ausencia de coincidencias y error. La geolocalización requiere acción y permiso del usuario; su rechazo o fallo no bloquea la consulta manual. Solo se muestran recursos accesibles públicamente. Referencias: CU-01–CU-05; R05F02, R05F06, R06F02, R07F02, R08F02 y R11F04; tratamiento común de estados definido en 10, pendiente de materialización y pruebas.

### 8.3. Familia 3 · Fichas públicas

**Objetivo y ámbito:** consultar un recurso y sus condiciones antes de actuar. **Interfaces y acceso:** IF-03, IF-05, IF-07, IF-08 e IF-10, compartidas por visitantes y usuarios autenticados según P-02, sin duplicar versiones privadas.

**Estructura de información:** título, imágenes cuando existan, información descriptiva, datos propios del recurso y bloque de acciones contextuales. Se conserva el acceso al listado de origen. Los datos opcionales ausentes no se sustituyen por características inventadas.

| Interfaz | Grupos de información y acciones |
| --- | --- |
| IF-03 · Establecimiento | Descripción, dirección y ubicación, horarios, contacto, avisos y servicios disponibles. |
| IF-05 · Ruta | Descripciones y características disponibles, salida, intermedios y llegada en orden, imágenes y descarga GPX cuando exista y se autorice. |
| IF-07 · Evento | Establecimiento, fechas, descripción y modalidad; capacidad, inscripción y coste solo cuando sea reservable. Acción de reserva y confirmación cuando procedan. |
| IF-08 · Salida | Establecimiento, fechas, encuentro, condiciones, inscripción, capacidad y coste, junto al recorrido asociado; reserva sujeta a membresía y GPX independiente cuando esté disponible. |
| IF-10 · Producto | Descripción, imágenes, precio en euros con IVA incluido y características opcionales; aviso de consulta presencial de disponibilidad. |

IF-03 reutiliza el [hero fotográfico de Inicio e IF-02](../frontend/src/components/PhotoHero/PhotoHero.jsx) con el enlace de retorno, el nombre comercial y la descripción completa cuando está informada. Usa como fondo la imagen principal de la galería en [variante grande](api/b11_archivos_e_imagenes.md#api-268--entrega-de-imágenes) y aplica el fondo de reserva cuando no hay principal o falla su carga.

«Más que un café» presenta el nombre comercial y enumera una vez cada tipo de servicio disponible. La galería comparte la consulta pública de imágenes con el hero y usa la variante grande. La principal se sitúa primero y las demás mantienen el orden de la galería. El [carrusel compartido](../frontend/src/components/PhotoCarousel/PhotoCarousel.jsx) desplaza la pista una foto por acción, muestra dos a partir de 64 rem y una en anchuras menores. Las flechas aparecen cuando se puede avanzar o retroceder. Se admite la navegación por teclado y mediante gestos horizontales y se respeta la preferencia de movimiento reducido.

«Qué encontrarás» muestra únicamente los servicios con `available: true`, en el orden de la respuesta pública. Las tarjetas contienen el tipo, el nombre y la descripción cuando están informados. Si el servicio carece de nombre propio, su tipo ocupa el título. Si no hay servicios disponibles, se muestra un estado vacío.

«Planea tu visita» presenta la ubicación, el horario descriptivo y el contacto en bloques de texto sobre el fondo común. El enlace externo «Ver en mapa» utiliza las coordenadas públicas del local. El horario y los avisos respetan el texto y los saltos de línea almacenados. El teléfono y el correo disponibles enlazan mediante `tel:` y `mailto:`. «Avisos del local» y su separador se muestran únicamente cuando hay contenido publicado.

«Sigue la ruta» cierra IF-03 con dos tarjetas de acceso contextual sobre el fondo común. «Ver agenda» lleva a `/agenda` y «Consultar aparcamiento» abre `/aparcamiento` con el establecimiento de la ficha preseleccionado conforme a 4.6. La consulta de aparcamiento conserva su comprobación de sesión.

Las secciones convencionales de IF-03 aportan la mitad del espaciado de sección en cada límite interior. La primera conserva el espacio completo junto al hero y la última lo conserva junto al pie de página. Esta distribución reutiliza el [estilo compartido de secciones](../frontend/src/styles/sectionLayout.module.css).

**Controles, acceso y relaciones:** la ficha comunica las condiciones de sesión o membresía de cada operación y ofrece el acceso correspondiente a autenticación o al espacio de membresía cuando proceda. Tras autenticarse se vuelve solo a un destino interno autorizado, sin ejecutar la reserva. El evento informativo no ofrece reserva; la salida exige membresía incluso gratuita. El GPX exige autorización al descargar, también si se obtiene desde una salida con ruta no publicada. La disponibilidad de aparcamiento sigue siendo privada.

**IF-05 · Acceso al GPX:** cuando existe el archivo se muestra «Descargar GPX». Ante un rechazo de autorización, un diálogo orienta al inicio de sesión o a la membresía, según corresponda; el registro sigue accesible desde el inicio de sesión. La descarga ordinaria exige cuenta y membresía activas y autorización efectiva del backend. La orientación respeta el retorno interno seguro de 4.6 y conserva la excepción de revisión administrativa de API-183.

IF-04 utiliza un hero fotográfico responsive y tarjetas con imagen, zona y características disponibles, enlazadas a la ficha. IF-05 reutiliza el hero, el carrusel y los estilos de establecimiento; presenta la descripción, las características, los puntos ordenados con coordenadas a cinco decimales y la descarga GPX. Un diálogo modal orienta al inicio de sesión o a la membresía cuando el servidor rechaza el acceso. Se desestima el mapa integrado previsto visualmente en Figma. El enlace externo a Google Maps aparece para uno a cinco puntos y utiliza sus coordenadas; el recorrido calculado por ese servicio puede diferir del GPX. Sin puntos o con más de cinco se omite el enlace. No se incorpora enlace a una aplicación GPS ni nombre de archivo, al no disponer de un mecanismo o dato público correspondiente.

**Reutilización, estados y restricciones:** encabezados, imágenes, datos, etiquetas y acciones contextuales. Se prevén recurso inexistente o no público, ausencia de imagen o GPX y rechazos de reserva conforme a 4.7 y REC-04–REC-06. No se ofrecen reservas de servicios adicionales, compra de productos ni selección de variantes comerciales. Referencias: CU-01, CU-03–CU-05, CU-11, CU-12 y CU-15; R05–R08, R10 y R11 según 3.2 y 3.4.

### 8.4. Familia 4 · Registro y autenticación

**Objetivo y ámbito:** crear una cuenta y acceder mediante credenciales. **Interfaces y acceso:** IF-11 e IF-12, accesibles sin sesión previa e integradas en L-02.

**Estructura de información:** formulario con encabezado, etiquetas, indicación de campos obligatorios, ayudas y errores asociados. Registro agrupa nombre, apellidos, teléfono, correo y contraseña; inicio de sesión solicita correo y contraseña. Las validaciones de formato, unicidad y seguridad se mantienen en CU-06 y CU-07, con comprobación obligatoria del backend.

**Presentación implementada:** IF-11 e IF-12 comparten la estructura de diálogo, controles y estados visuales. La cabecera abre IF-12 sobre la página pública y los enlaces alternan entre ambas interfaces sin superponer diálogos. Las rutas `/registro` y `/iniciar-sesion`, incluidas las redirecciones de acceso, presentan el formulario modal sobre el último contexto público disponible o Inicio si no existe. El cierre mediante X o Escape conserva el origen público; el diálogo bloquea la interacción con el fondo, gestiona el foco y permite desplazamiento interior. Al alternar formularios se conserva el retorno interno cuando existe. La [bitácora](10_bitacora_de_desarrollo.md#revisión-de-registro-e-inicio-de-sesión-if-11-e-if-12) delimita las comprobaciones y sus pendientes.

Tras crear la cuenta correctamente se muestra una notificación temporal y se abre el inicio de sesión conservando el contexto de retorno; el registro no inicia una sesión automáticamente.

**Controles y relaciones:** envío expreso del formulario y enlaces entre registro e inicio de sesión. El resultado del registro pertenece a IF-11 y no presupone autenticación automática. El acceso válido conduce a «Mi cuenta» o al destino interno autorizado de REC-02 y 4.6. El cierre de sesión permanece como acción de L-01, sin nueva pantalla.

**Reutilización, estados y restricciones:** campos, ayudas, mensajes y botones compartidos con otros formularios. Se deben distinguir errores de formato o validación, autenticación rechazada, envío en curso y resultado confirmado, sin conservar credenciales en la caché. Dentro de autenticación rechazada, IF-12 presentará el mismo mensaje público genérico ante credenciales incorrectas, correo inexistente o cuenta desactivada, conforme a [API-61](api/b02_usuarios_autenticacion_y_seguridad.md#api-61--errores-de-registro-y-autenticación); no revelará si el correo existe ni si la cuenta está desactivada. El backend seguirá diferenciando internamente los motivos y bloqueando efectivamente las cuentas desactivadas. Se conservan los estados de sesión expirada y acceso privado denegado de 4.7 y 10.3, diferenciados del rechazo de una nueva petición de login. La sesión expirada exige autenticación y nunca repite operaciones sensibles. EI-01 define el tratamiento común en 10; no se incorpora recuperación de contraseña. Referencias: CU-06 y CU-07; R01F01 y R02F01–R02F03.

### 8.5. Familia 5 · «Mi cuenta»

**Objetivo y ámbito:** consultar y gestionar información propia. **Interfaces y acceso:** IF-13–IF-17, con sesión y cuenta activas, titularidad y L-03. La membresía no es un requisito general del espacio personal.

**Implementación de I04.1:** IF-16 permite consultar saldo e historial paginado y el resumen IF-13 incorpora el saldo y un enlace al historial. Se reutilizan sesión, consultas y caché privada por usuario, con carga, error y reintento. Las pruebas React de créditos utilizan HTTP simulado, sin acreditar integración con PostgreSQL ni aprobación visual definitiva. Los resultados se recogen en el [cierre de I04.1](10_bitacora_de_desarrollo.md#i041--cierre-local-de-consultas-de-créditos).

**Implementación de I04.2:** IF-15 permite consultar membresía y solicitud pendiente, seleccionar modalidad, revisar la estimación del servidor y aceptar expresamente para crear o modificar la misma solicitud. Los conflictos y resultados inciertos recuperan estado y condiciones mediante consultas, sin repetir automáticamente el envío; un fallo de recuperación mantiene el bloqueo hasta comprobar el estado. IF-13 incorpora estado y vencimiento confirmados, solicitud pendiente y aviso de nueva aceptación, con acceso a IF-15 y sin alterar el saldo de créditos. Se reutilizan consultas y caché privada por usuario, con carga, error, reintento y limpieza de datos al cambiar o cerrar sesión. El [cierre de I04.2](10_bitacora_de_desarrollo.md#i042--cierre-local-de-solicitudes-de-membresía) distingue HTTP/PostgreSQL real en backend de React con HTTP simulado; el recorrido principal integrado se verifica posteriormente en I04.3.

**Refinamiento posterior de IF-13–IF-17:** el resumen muestra hasta tres reservas futuras confirmadas ordenadas por inicio. Como API-230 pagina el historial por confirmación descendente, consulta todas las páginas necesarias antes de seleccionar; distingue fallo de una página y ausencia real, y el coste aumenta con el historial. IF-13 e IF-15 muestran el último día incluido del vencimiento confirmado más tardío mediante el mismo cálculo de fecha civil. Perfil presenta la edición personal y los cambios diferenciados de credenciales en diálogos; Membresía presenta cobertura y solicitud pendiente separadas, con modalidades, condiciones y aceptación en un diálogo. Una solicitud sin cambios y sin necesidad de nueva aceptación no genera otro envío; API-94 no admite cancelarla. Créditos conserva el saldo y presenta movimientos paginados; Reservas utiliza filas adaptables y un diálogo de detalle con confirmación de cancelación integrada. Los diálogos reutilizan superficie, foco, cierre y bloqueo durante operaciones que exigen comprobación. La [revisión del área personal](10_bitacora_de_desarrollo.md#revisión-del-área-personal-if-13if-17) distingue las verificaciones ejecutadas y sus límites.

**Estructura de información:** navegación secundaria y contenido de la sección seleccionada, manteniendo el resumen inicial sencillo. Se agrupan estos patrones:

| Interfaz | Patrón de información y controles |
| --- | --- |
| IF-13 · Resumen | Estado y vigencia de membresía, saldo, próximas reservas y accesos al perfil y secciones; sin analíticas. |
| IF-14 · Perfil | Consulta y edición de nombre, apellidos y teléfono; procedimientos diferenciados para correo y contraseña, con contraseña actual y nuevo valor según corresponda. |
| IF-15 · Membresía | Vigencia, modalidad y solicitud existente; selección de modalidad, presentación de condiciones e importe informativo, aceptación y envío o modificación de la solicitud pendiente. |
| IF-16 · Créditos | Saldo y listado o tabla de movimientos con fecha, operación, cantidad entera y saldo resultante; origen, concepto y demás información cuando corresponda, sin edición. |
| IF-17 · Reservas | Recursos reservados, fechas, condiciones, estado confirmado o cancelado y consumo; consulta y cancelación voluntaria autorizada. |

**Relaciones y reutilización:** desde el resumen se accede a cada sección; la reserva procede de su ficha o de IF-18 y las devoluciones se consultan en IF-16. Se reutilizan indicadores, formularios, listas, tablas, etiquetas y confirmaciones cuando procedan, diferenciando datos personales de credenciales y saldos.

**Estados y restricciones:** la solicitud permanece pendiente hasta CU-25 y un cambio de mes exige recálculo y nueva aceptación sin crear otra solicitud. Las fechas y créditos respetan REC-03. La cancelación respeta REC-07: eventos y salidas hasta 24 horas antes, incluido el límite exacto; aparcamiento, antes de empezar. Expirar la membresía conserva créditos, historial y reservas exclusivas confirmadas. El perfil no permite editar rol, estado de cuenta, membresía o saldo. Referencias: CU-08–CU-10 y CU-14; R01, R03, R04 y R10 según 3.3.

### 8.6. Familia 6 · Aparcamiento privado

**Implementación local de I05.1/I05.4 y revisión posterior:** [IF-18](../frontend/src/features/parking/ParkingAvailabilityPage/ParkingAvailabilityPage.jsx) reutiliza el hero fotográfico, el selector compartido y los encabezados y botones comunes. Los controles consultan establecimiento y fecha; las franjas muestran fecha y horario en Europe/Madrid, plazas y coste, con estados disponible, seleccionado y no disponible. La fila reservable admite ratón y teclado. El resumen presenta establecimiento, franja, coste y saldo; la selección cambia al escoger otra fila y se descarta al cambiar filtros o actualizar. Una confirmación expresa muestra el resultado en la misma ficha y actualiza disponibilidad y créditos.

La revisión comprueba el saldo conocido, la disponibilidad y las reservas confirmadas propias mediante páginas de API-229; mientras se consulta el historial se deshabilita la confirmación. Un fallo de consulta permite reintentar y no reemplaza las validaciones del servidor. La confirmación conserva sesión y CSRF sin exigir membresía; bloquea envíos duplicados y mantiene una intención incierta durante la navegación SPA, con advertencia al abandonar o recargar y recuperación por consulta propia sin reenvío automático. La gestión de bloques permanece en IF-23, fuera de IF-18. El [cierre anterior de I05.4](10_bitacora_de_desarrollo.md#i054--cierre-local-de-confirmación-de-reservas-de-aparcamiento) y la [revisión posterior](10_bitacora_de_desarrollo.md#revisión-de-aparcamiento-y-acceso-a-reservas) distinguen sus respectivas evidencias.

**Objetivo y ámbito:** consultar disponibilidad y reservar una plaza genérica. **Interfaz y acceso:** IF-18, sesión y cuenta activas, sin exigir membresía.

**Estructura de información:** establecimiento seleccionado, fecha y bloques con franja, plazas disponibles y coste en créditos. La selección del bloque conduce a un resumen de establecimiento, horario, coste y operación para su confirmación expresa. No se presenta un plano de huecos físicos individuales.

**Controles y relaciones:** selección de establecimiento y fecha, consulta de bloques, selección de franja y confirmación de reserva. La entrada general es `/aparcamiento` y admite la preselección de establecimiento conforme a 4.6. El estado del acceso contextual se recoge en [8.3](#83-familia-3--fichas-públicas). El resultado confirmado se consulta en IF-17 y el consumo, si existe, en IF-16. La preselección no acredita disponibilidad ni autorización.

**Reutilización, estados y restricciones:** controles de selección, listado de franjas, resumen de operación, mensajes y confirmación. Se distinguen falta de sesión, ausencia de bloques, bloque completo, cancelado o iniciado, duplicidad y saldo insuficiente; la comprobación final corresponde al backend. Las plazas disponibles proceden de capacidad y reservas confirmadas, no de información declarativa de servicios. Las acciones en curso o rechazadas no se presentan como reservas confirmadas. Referencias: CU-13, REC-06; R09F01, R09F02, R10F01, R10F02 y R04F06.

### 8.7. Familia 7 · Gestión local

**Implementación local de I05.1:** [IF-23](../frontend/src/features/parking/ParkingManagementPage/ParkingManagementPage.jsx) incorpora listado, detalle, creación y edición parcial en el establecimiento autorizado. Comparte formulario para gestor y administrador, con reasignación solo para este último; incluye gestión de inactivos e históricos cancelados de solo lectura. Los horarios se introducen en Europe/Madrid, con elección explícita en horas repetidas y rechazo de horas inexistentes. Se reutilizan las consultas privadas, validación y tratamiento de sesión/CSRF, los estilos de trabajo trasladados sin cambios funcionales a `features/workspace.module.css` y la consulta administrativa de establecimientos compartida con créditos. Se mantienen estados de carga, errores, conflicto y resultado incierto con consulta del estado antes de decidir otro envío. La cancelación completa y sus reintegros se incorporan posteriormente en I05.6, con confirmación expresa, historial de solo lectura y recuperación por consulta sin reenvío; IF-24 incorpora consulta en I05.5 y cancelación individual en I05.6. IF-33 se incorpora posteriormente en I06.3. Las evidencias se concentran en la [bitácora](10_bitacora_de_desarrollo.md#i051--cierre-local-de-gestión-y-disponibilidad-de-aparcamiento), sin acreditar aprobación visual definitiva ni accesibilidad global.

**IF-23 · Gestión de bloques:** el listado ocupa el contenido disponible e incluye también los históricos, con una fila compartida con los próximos bloques de IF-33 y el indicador de ocupación reutilizable. Los filtros combinables de estado y periodo se aplican en frontend al listado completo, conservan su orden y distinguen próximos, en curso y finalizados según los instantes de inicio y fin; no modifican el contrato de consulta. La acción «Crear nuevo» se sitúa junto a los filtros. Las filas abren el mismo modal de detalle sin abandonar su pantalla; la creación también se realiza en un modal. El formulario compartido muestra errores después del primer intento de guardado y cierra el modal con una notificación al guardar; los errores y resultados inciertos conservan la recuperación contextual. Los bloques cancelados o finalizados desde `endsAt` se muestran como solo lectura, sin acciones de guardar o cancelar. Un conflicto durante el guardado requiere consultar el estado actualizado; los controles no sustituyen la comprobación del servidor. El diseño de escritorio y móvil está aprobado por el autor; las verificaciones técnicas pendientes se registran en la [bitácora](10_bitacora_de_desarrollo.md#protección-de-bloques-de-aparcamiento-finalizados).

**IF-24 · Reservas y participantes:** el listado presenta filas compactas accesibles y paginación en servidor. Los selectores dependientes aplican automáticamente el tipo y el recurso del establecimiento; mientras no exista una selección completa se consulta el listado general. Los eventos y salidas se recuperan recorriendo sus páginas y los bloques incluyen históricos y cancelados. El detalle se abre en una ventana modal y la cancelación administrativa, cuando está permitida, requiere una segunda confirmación con el reintegro histórico y motivo opcional. Se conservan la protección ante envíos duplicados y la consulta de resultados inciertos. El autor aprueba el diseño; las comprobaciones comunicadas y la integración PostgreSQL pendiente se detallan en la [bitácora](10_bitacora_de_desarrollo.md#revisión-de-if-24--reservas-y-participantes).

**Refinamiento aprobado de IF-25 y galerías:** IF-25 presenta saldo e historial promocional y utiliza diálogos para preparar y confirmar la transferencia autorizada, conservando la identificación exacta y la recuperación de resultados inciertos. IF-22 utiliza el recorrido compartido de solo lectura cuando no existe permiso de edición. El editor compartido de imágenes para establecimientos, actividades, rutas y merchandising utiliza un borrador local con selección múltiple, orden, principal y confirmación de desvinculación; sustituye el guardado inmediato por una composición conjunta. Los detalles de recuperación y la evidencia pendiente se recogen en la [bitácora](10_bitacora_de_desarrollo.md#refinamiento-de-gestión-y-editor-de-galerías).

**Objetivo y ámbito:** consultar rápidamente el establecimiento y gestionar sus recursos. **Interfaces y acceso:** IF-19–IF-25 e IF-33, para gestor asignado o administrador general en contexto autorizado, con sesión y cuenta activas. Se aplica L-04; el establecimiento debe permanecer identificable.

**Entrada y estructura de IF-33:** `/gestion/establecimientos/:establecimientoId` muestra el dashboard local. Reúne resúmenes de próximos eventos y salidas, reservas futuras confirmadas, próximos bloques y saldo promocional; añade un listado breve de próximas actividades y otro de próximos bloques. Los indicadores, listas y saldos proceden exclusivamente de los recursos del establecimiento autorizado.

**Acciones del dashboard:** los indicadores enlazan con sus secciones, las filas de actividades conducen a su gestión y las de bloques abren el detalle modal compartido con IF-23 sobre el resumen. El recuento de próximos bloques aparece junto al título del listado y conserva el total, aunque este muestre hasta cinco. El saldo enlaza con IF-25 y la consulta de reservas utiliza IF-24. El administrador puede cambiar de establecimiento conservando la sección; el gestor no puede elegir otro ámbito. Sin asignación se conserva el estado informativo de `/gestion`.

El layout local comparte con cuenta y administración la navegación persistente de escritorio, el selector móvil y el encabezado dinámico. El nombre del establecimiento permanece visible; el administrador abre el selector de establecimientos y el gestor asignado accede directamente a su ámbito. IF-19 utiliza un editor de horarios estructurado que conserva el texto no interpretable para evitar su pérdida. IF-20 e IF-21 comparten filtros, paginación en servidor y formularios modales; IF-22 separa la edición del recorrido, la galería y el GPX del formulario principal. Los contratos [API-B05](api/b05_gestion_y_localizacion_de_establecimientos.md), [API-B07](api/b07_eventos_y_salidas_organizadas.md) y [API-B12](api/b12_trazabilidad_y_resumenes.md) recogen las ampliaciones de datos y consultas.

**Patrones de trabajo y relaciones:**

| Ámbito | Agrupación y acciones relevantes |
| --- | --- |
| Información · IF-19 | Edición operativa de horarios, contacto, avisos, imágenes y disponibilidad de servicios existentes, separada de la configuración estructural. |
| Eventos, salidas y bloques · IF-20, IF-21 e IF-23 | Listados con estados, consulta, formularios agrupados por datos descriptivos, programación y reserva cuando corresponda, y operaciones de estado permitidas. La salida incorpora selección de ruta autorizada. |
| Rutas · IF-22 | Listado y responsabilidad de gestión, datos descriptivos y características, puntos ordenados con coordenadas, imágenes y GPX opcional. La edición respeta permisos y protección del recorrido. |
| Reservas y participantes · IF-24 | Consulta común con contexto de evento, salida o bloque, datos personales mínimos y cancelación administrativa individual autorizada. |
| Créditos promocionales · IF-25 | Saldo e historial, identificación del beneficiario, cantidad entera positiva y motivo; transferencia con resultado consistente. |

**Reutilización y restricciones:** listas, tablas, formularios, imágenes, etiquetas, indicadores y confirmaciones, sin duplicar formularios por rol. Publicación y cancelación de actividades son estados independientes; retirada y cancelación son acciones distintas. Los bloques no se publican ni retiran. Reservas confirmadas protegen datos esenciales y coste; la cancelación administrativa exige servicio no finalizado y conserva historial y devoluciones. El gestor no publica rutas oficialmente ni ajusta saldos; una primera publicación centraliza permanentemente la gestión de la ruta. Se mantienen REC-08 y REC-09, CU-16–CU-22 y sus funciones de 3.5.

**Refinamiento de IF-22:** el formulario principal de ruta conserva su borrador al abrir los diálogos independientes de recorrido, galería y GPX. En el editor local de recorrido, las posiciones y funciones se asignan por el orden visible y se requieren al menos dos puntos para guardar desde esta interfaz; el contrato sigue admitiendo borradores incompletos. Al asociar el establecimiento de origen, el formulario copia sus datos públicos disponibles al punto; no modifica el criterio del servidor ni actualiza posteriormente las coordenadas del punto. Si no pueden obtenerse esos datos, no se permite una nueva asociación desde ese control. Las asociaciones existentes con otros establecimientos se conservan. El editor utiliza los mecanismos existentes de confirmación, autorización y recuperación ante resultados inciertos.

**Estados del dashboard y formularios:** carga, vacío, cero confirmado, fallo de consulta y rechazo de operación deben distinguirse. Una carga o error no se representa como saldo o recuento cero. IF-33 no añade gráficos avanzados, estadísticas comerciales, informes ni notificaciones; es una vista de resumen de consultas existentes conforme a P-03.

### 8.8. Familia 8 · Administración general

**Objetivo y ámbito:** disponer de una entrada global y ejecutar las operaciones centrales. **Interfaces y acceso:** IF-26–IF-32 e IF-34, exclusivamente para administrador general autenticado con cuenta activa, bajo L-05.

**Implementación de I04.3:** IF-28 está disponible en `/admin/membresias`, con navegación administrativa y retorno interno seguro, reutilizando la protección de IF-27 y la caché privada por usuario. Incluye listado paginado de solicitudes pendientes, selección, solicitante, condiciones aceptadas, versión, vigencia y renovación futura; una solicitud que requiere nueva aceptación no permite confirmar. La revisión expresa puede cancelarse sin escribir. La confirmación envía únicamente la versión y CSRF, bloquea duplicados y presenta los identificadores, fechas, importe definitivo y créditos devueltos por el servidor, conservando el resultado aunque la solicitud desaparezca del listado. El importe confirmado se diferencia de la estimación aceptada.

Ante conflicto se recupera el listado y se exige nueva revisión. Ante resultado incierto se consulta el estado sin repetir la escritura; la desaparición del listado no acredita éxito y mantiene la advertencia y el bloqueo cuando no puede verificarse con los contratos existentes. Las pruebas React con HTTP simulado cubren estos recorridos, permisos, sesión y limpieza de caché; el recorrido principal real y sus límites figuran en el [cierre de I04.3](10_bitacora_de_desarrollo.md#i043--cierre-local-de-confirmación-de-membresías). No se acredita aprobación visual definitiva ni la implementación de las restantes interfaces administrativas por este cierre.

**Entrada y estructura de IF-34:** `/admin` muestra el dashboard central con indicadores de establecimientos activos, usuarios con cuenta activa, solicitudes de membresía pendientes y rutas publicadas. Se completan con un listado breve de solicitudes pendientes y actividad administrativa reciente obtenida de la trazabilidad existente, con su fecha, responsable u origen, operación y recurso cuando corresponda. Cuenta activa y membresía activa son conceptos distintos.

**Acciones del dashboard:** las solicitudes conducen a IF-28 y la actividad reciente a la consulta IF-32; los indicadores remiten a su ámbito administrativo correspondiente. Son enlaces a funciones existentes, sin ejecutar operaciones ni generar alertas. El layout persistente comparte con cuenta y gestión la navegación lateral, el selector móvil y el encabezado dinámico.

**Patrones de trabajo y relaciones:**

| Ámbito | Agrupación y acciones relevantes |
| --- | --- |
| Establecimientos · IF-26 | Listado, consulta, creación y edición estructural, servicios y cambio de estado; reutilización de IF-19 para edición operativa y acceso a IF-33 al elegir contexto local. |
| Usuarios · IF-27 | Cuenta y estado administrativo, rol y asignación de establecimiento del gestor, diferenciados de membresía y datos del perfil propio. |
| Membresías · IF-28 | Listado de solicitudes, cuenta, modalidad, condiciones aceptadas y vigencia; revisión y confirmación administrativa válida. |
| Créditos · IF-29 | Destinatario y saldo, incremento o reducción, cantidad, motivo válido y comentario; revisión y confirmación expresa antes de ejecutar. |
| Rutas · IF-30 | Consulta global de origen, responsabilidad y estado; reutilización de edición de IF-22, descarga GPX para revisión administrativa sin membresía, y publicación oficial y retirada exclusivas de administración. |
| Merchandising · IF-31 | Datos del producto, categoría predefinida, precio, características opcionales e imágenes; borrador, publicación y retirada. |
| Trazabilidad · IF-32 | Listado cronológico y consulta de datos adicionales registrados; exclusivamente lectura, sin controles de edición o borrado. |

**Reutilización y restricciones:** encabezados, indicadores, listas, tablas, formularios y diálogos compartidos, manteniendo diferencias de permisos y negocio. Las operaciones sensibles exigen confirmación expresa cuando corresponda. Se muestran sus efectos: desactivar cuenta cancela reservas futuras confirmadas y devuelve consumos; desactivar establecimiento exige resolverlas previamente. Membresías requieren aceptación vigente; ajustes no admiten saldo negativo ni edición histórica; rutas mantienen su protección también ante el administrador. Merchandising exige datos e imagen principal válidos para publicar y no incorpora ventas. Se mantienen REC-03, REC-10, CU-23–CU-29 y sus funciones de 3.6.

**Estados y límites:** resúmenes vacíos, ausencia de solicitudes o trazabilidad, carga y error deben diferenciarse del cero confirmado y del resultado de una operación. IF-34 no es un dashboard de auditoría avanzada: reutiliza datos y consultas existentes, sin nuevas alertas, informes estadísticos ni gráficas. Solo se confirman los dos dashboards de P-03. EI-01 define el tratamiento común de estados en 10; RD-01 y AC-01 concretan adaptación, accesibilidad y comprobaciones previstas en 9, sin acreditar ejecución.

## 9. Diseño responsive y accesibilidad

**Estado:** RD-01 Y AC-01 CONFIRMADAS — DISEÑO GENERAL DOCUMENTADO Y CUATRO ADAPTACIONES MÓVILES ELABORADAS — COMPROBACIONES PARCIALES EN NAVEGADOR. REVISIÓN GLOBAL PENDIENTE.

Las cuatro adaptaciones móviles de 11.2 muestran decisiones visuales a 390 px, frente a las referencias de escritorio de 1448 px; son ejemplos estáticos, no breakpoints técnicos ni pruebas responsive. Los criterios siguientes se aplican a IF-01–IF-34 y a las ocho familias del apartado 8, reutilizando L-01–L-06 y V-01–V-05. Adaptan la presentación y el acceso a los controles sin cambiar rutas, funcionalidades, titularidad, membresía o permisos. La accesibilidad se integra en los componentes compartidos de la misma aplicación, sin una versión independiente.

### 9.1. RD-01 · Diseño responsive

**Estado:** CONFIRMADO.

Se utilizará un enfoque **mobile-first** con CSS estándar, CSS Modules, CSS Grid, Flexbox y media queries, conforme a [AT-15](06_arquitectura.md#36-at-15--estrategia-css-y-sistema-de-design-tokens). La distribución partirá de superficies reducidas y aprovechará progresivamente el espacio adicional. Escritorio, tablet y móvil conservarán las mismas funciones autorizadas, incluyendo acciones administrativas y accesos de los dashboards.

Se aprueban un contenedor ancho de `82.5rem`, otro estrecho de `42rem` y margen lateral `clamp(1rem, 4vw, 4rem)`. Los puntos de ruptura se determinarán por el contenido y se utilizarán Container Queries de forma selectiva cuando corresponda. I00.3 incorpora estas referencias como tokens y en las vistas técnicas; su aplicación a los layouts funcionales y la verificación responsive siguen pendientes. No fijan todos los tamaños ni breakpoints de las interfaces.

La minimización de CLS de [7.8.5](#785-carga-y-ausencia-de-contenido) se aplica transversalmente a la composición responsive y a las cargas y actualizaciones. Su comportamiento real requiere pruebas posteriores en navegador.

#### 9.1.1. Adaptación de la navegación

| Contexto de presentación | Criterio previsto |
| --- | --- |
| Escritorio | Cabecera global de L-01 y navegación secundaria lateral en «Mi cuenta», gestión y administración, con área principal de contenido y contexto de trabajo identificable. El área pública conserva L-02, sin menú lateral permanente. |
| Tablet | Distribución ajustada al contenido; la navegación secundaria podrá ser más compacta, manteniendo su jerarquía y el acceso a todas las secciones autorizadas. |
| Móvil | Cabecera compacta y mecanismo desplegable accesible para la navegación principal. Cada área privada conserva navegación secundaria propia adaptada al espacio, sin que ambas navegaciones ocupen innecesariamente una parte permanente de la pantalla. |

Los cambios de formato no eliminarán opciones autorizadas ni modificarán el destino de `/gestion`, el dashboard local IF-33 o `/admin` con IF-34. El establecimiento gestionado y la sección activa seguirán siendo reconocibles. Los desplegables deberán poder abrirse, recorrerse y cerrarse mediante teclado y comunicar su estado, conforme a AC-01. La materialización y el comportamiento de los controles se ajustarán y verificarán durante la implementación.

#### 9.1.2. Adaptación del contenido y los controles

| Elemento o patrón | Adaptación prevista |
| --- | --- |
| Tarjetas e indicadores | Reorganización en una o varias columnas según espacio y legibilidad; conservar denominaciones, valores, relaciones y accesos de IF-13, IF-33 e IF-34. |
| Fichas públicas | Ajustar la relación entre imágenes, datos y acciones contextuales sin perder condiciones de acceso, costes o información relevante para decidir. |
| Formularios | Campos y grupos distribuidos según su contenido, sin anchuras fijas incompatibles con pantallas pequeñas; etiquetas, ayudas, errores y acciones legibles y asociados. |
| Tablas administrativas | Presentación compacta o desplazamiento horizontal accesible dentro de su contenedor cuando sea necesario, conservando encabezados, relaciones entre celdas y acciones. El desplazamiento deberá poder utilizarse con teclado y resultar comprensible. |
| Listados y formularios de gestión | Mantener datos esenciales, estado del recurso y acciones permitidas; compactar no equivale a suprimir funciones o exponer datos adicionales. |
| Diálogos, mensajes y estados | Contenido ajustado a la superficie disponible, con lectura y desplazamiento cuando se necesiten, sin impedir alcanzar la confirmación, el cierre o los controles enfocados. |
| Imágenes | Proporciones y encuadre adecuados al contenido, sin desbordamientos ni pérdida de información esencial; adaptar la relación con los textos superpuestos. |

Se evitarán desbordamientos generales de página y recortes de texto o acciones. El desplazamiento bidimensional se limitará a contenidos que lo necesiten, como determinadas tablas, respetando los criterios de reorganización de AC-01. Los puntos de ruptura responderán a las necesidades del contenido, no a una lista rígida de modelos comerciales. Breakpoints, dimensiones y tamaños finales se concretarán y comprobarán durante el desarrollo; estas previsiones no acreditan pruebas responsive realizadas.

### 9.2. AC-01 · Accesibilidad

**Estado:** CONFIRMADO — WCAG 2.2 NIVEL AA COMO OBJETIVO, SIN CONFORMIDAD ACREDITADA.

La referencia normativa será la [especificación oficial WCAG 2.2 del W3C](https://www.w3.org/TR/WCAG22/). Se establece como objetivo cumplir los criterios aplicables de niveles A y AA. Los criterios prácticos siguientes orientan el diseño y la posterior validación; su documentación y las comprobaciones automáticas aisladas no demuestran conformidad.

#### 9.2.1. Contraste y percepción

| Aplicación | Criterio de contraste |
| --- | --- |
| Texto normal | Relación mínima de 4,5:1 con su fondo, según 1.4.3. |
| Texto grande | Relación mínima de 3:1, aplicando la definición de texto grande de WCAG, según 1.4.3. |
| Controles y elementos gráficos | Al menos 3:1 respecto a colores adyacentes para la información visual necesaria para identificar controles, estados y gráficos comprendidos en 1.4.11, con las excepciones normativas correspondientes. No se exige a todo borde decorativo. |

Se mantendrá el tema oscuro único de V-03. Se comprobará cada combinación real de texto y fondo, así como bordes necesarios, iconos, foco, variantes de interacción y textos sobre fotografías. Si se detectan problemas de contraste, se registrará la combinación afectada y la necesidad de revisarla durante la implementación, sin cambiar unilateralmente la paleta aprobada. La ausencia de contraste no se resolverá presuponiendo un selector de tema.

Estados, errores y resultados se comunicarán con texto u otras señales comprensibles además del color. Los colores semánticos conservarán su significado y se distinguirán del rojo teja decorativo. La diferenciación tonal de superficies no acredita por sí sola la identificación accesible de un control.

#### 9.2.2. Semántica y orientación

Se utilizará HTML semántico, encabezados jerarquizados y regiones identificables de cabecera, navegación principal, navegación secundaria cuando exista, contenido principal y pie. Habrá un enlace para saltar al contenido principal. La sección activa y el contexto de establecimiento deberán poder identificarse también mediante tecnologías de asistencia.

Los enlaces se utilizarán para navegar y los botones para ejecutar acciones. Controles e iconos interactivos tendrán nombres accesibles que expliquen su función; la iconografía no sustituirá una identificación comprensible. La organización semántica y el orden de lectura se conservarán al reorganizar columnas o compactar tablas.

#### 9.2.3. Teclado y foco

Todas las funciones interactivas deberán ser utilizables mediante teclado, con orden de tabulación lógico y foco visible y claramente distinguible. El componente enfocado no deberá quedar totalmente oculto por contenido de la aplicación, conforme a 2.4.11. Se evitarán trampas de teclado.

Los desplegables permitirán apertura, recorrido y cierre accesibles, con indicación de su estado y retorno del foco al control que los abre cuando corresponda. En los diálogos se establecerá un foco inicial adecuado, recorrido de sus controles y salida mediante cierre; al cerrarlos se devolverá el foco al activador o a un destino lógico si este ya no existe. El tratamiento selectivo de confirmaciones se concreta en 10.4. Al cambiar de vista o comunicar errores se mantendrá una orientación comprensible, sin desplazamientos de foco inesperados.

#### 9.2.4. Formularios y comunicación de resultados

Cada campo tendrá etiqueta asociada, identificación de obligatoriedad e instrucciones cuando sean necesarias. Los errores se vincularán al campo o grupo correspondiente, explicarán el problema y permitirán corregirlo; no dependerán exclusivamente del color. El placeholder no sustituirá a la etiqueta.

Tras errores de validación se conservarán razonablemente los valores que sea adecuado y seguro mantener en el mismo contexto autorizado. No se persistirán credenciales ni datos privados para facilitar esa recuperación. Los resultados, cambios relevantes y operaciones en curso se comunicarán de forma visible y accesible, con mecanismos de anuncio adecuados a su importancia, sin robar el foco innecesariamente ni anunciar cada actualización menor. Estos criterios se aplican a los estados de EI-01.

#### 9.2.5. Imágenes, objetivos de interacción y reorganización

- Las imágenes informativas dispondrán de alternativas textuales adecuadas a su función. Las puramente decorativas se excluirán del árbol de accesibilidad, evitando información redundante o irrelevante.
- Los objetivos táctiles tendrán tamaño y separación suficientes. Se utilizarán habitualmente **40–44 px CSS como orientación de comodidad** cuando proceda, sin fijar dimensiones finales de componentes. Esta orientación no es el mínimo normativo AA: 2.5.8 establece 24 × 24 px CSS o el cumplimiento de sus alternativas y excepciones, incluida la separación admitida.
- El tamaño visible de un SVG no reducirá el área de interacción necesaria de su control, conforme a 7.9.
- Se permitirá ampliar el texto al 200 % sin pérdida de contenido o funcionalidad, conforme a 1.4.4. El zoom y los cambios de anchura deberán reorganizar el contenido adecuadamente, conservando datos y controles; las excepciones de contenido bidimensional se aplicarán conforme a 1.4.10.
- Se respetarán las preferencias de movimiento reducido, evitando animaciones innecesarias o sustituyéndolas por una presentación más sencilla sin perder información de progreso o resultado.

### 9.3. Comprobación prevista de RD-01 y AC-01

**Estado de las comprobaciones:** I01.5 acredita comprobaciones puntuales en Chrome. La revisión detallada del conjunto de interfaces permanece pendiente.

| Método previsto | Aspectos que deberá comprobar |
| --- | --- |
| Herramientas automáticas | Problemas detectables de semántica, nombres, formularios y otras barreras; complementar sus resultados con revisión manual. No se seleccionan nuevas dependencias en esta fase. |
| Recorrido manual con teclado | Acceso a navegación principal y secundaria, secciones activas, formularios, acciones, tablas con desplazamiento y diálogos; foco visible, orden y salida sin trampas. |
| Medición de contraste | Combinaciones reales de texto, superficies, imágenes, iconos, controles, bordes necesarios, foco y estados, aplicando AC-01. |
| Zoom y cambios de anchura | Texto al 200 %, reorganización, lectura y controles en superficies reducidas e intermedias; ausencia de recortes y desbordamientos generales. |
| Formularios y mensajes | Etiquetas, ayudas, errores asociados, recuperación segura de valores y comunicación de carga, procesamiento, rechazo y resultado. |
| Tecnologías de asistencia | Lectura y operación representativas de regiones, navegación, controles, formularios, tablas, mensajes y diálogos cuando corresponda. |
| Estabilidad visual y movimiento reducido | Reserva de dimensiones de imágenes y contenidos asíncronos, sustitución de placeholders sin saltos de posición y comportamiento con preferencias de movimiento reducido, conforme a RD-01, 7.8.5 y AC-01. |

La verificación deberá abarcar las familias de 8.1–8.8 y sus componentes compartidos, incluidos dashboards y estados de acceso, con cuentas y ámbitos autorizados de prueba. Se registrarán entorno, procedimiento, resultado real e incidencias cuando se ejecuten las comprobaciones, conforme a las pruebas previstas del proyecto y a AT-17. La revisión documental actual no equivale a ejecutar estos métodos ni permite declarar accesibilidad o responsive verificados.

## 10. Estados de interfaz e interacción

**Estado:** EI-01 CONFIRMADA — TRATAMIENTO GENERAL DOCUMENTADO — ESTADOS VERIFICADOS EN LOS RECORRIDOS DOCUMENTADOS. REVISIÓN GLOBAL PENDIENTE.

### 10.1. EI-01 · Criterios comunes y responsabilidades

**Estado:** CONFIRMADO.

Se utilizará un sistema coherente de estados en las interfaces públicas, personales, de gestión local y de administración general. El usuario deberá poder comprender qué está ocurriendo, cuál es el resultado conocido y qué opciones autorizadas tiene para continuar. Se aplican V-01–V-05, P-01–P-04 y AC-01, sin crear páginas independientes para cada mensaje ni nuevos estados persistidos de negocio. Por ejemplo, «operación en curso» describe la interfaz y no añade un estado pendiente a las reservas de R10.

| Responsabilidad | Alcance |
| --- | --- |
| Interfaz React | Estado local de controles y formularios, presentación de progreso, mensajes, confirmaciones y orientación del usuario, con comportamiento accesible. |
| Datos del servidor | Consultas, caché temporal, actualización e invalidación mediante TanStack Query y `fetch`, conforme a AT-14. La caché no es autoridad de permisos ni de resultados definitivos. |
| Backend y persistencia | Validación, autenticación, autorización, reglas de negocio y consistencia en Express y PostgreSQL; errores de AT-08, sesiones de AT-09, protección de AT-19 y garantías de AT-21. |

La respuesta de interfaz no sustituye ninguna comprobación del servidor. Los mensajes comunicarán información comprensible y segura, sin consultas SQL, trazas internas, credenciales, tokens ni datos privados ajenos. Se respeta el formato RFC 9457 confirmado en [AT-08](06_arquitectura.md#43-at-08--validación-de-entradas-y-gestión-centralizada-de-errores); esta sección no define endpoints, códigos internos, tipos de problema, nuevos códigos HTTP ni contratos técnicos pendientes.

### 10.2. Consulta y ejecución de operaciones

| Situación | Presentación y continuación previstas |
| --- | --- |
| Carga inicial | Indicar que se obtienen datos, mediante un indicador o skeleton cuando sea apropiado. No mostrar información inventada ni sustituir datos todavía desconocidos por saldo, disponibilidad o recuentos cero confirmados. |
| Actualización de datos | Conservar contenido anterior cuando sea adecuado y seguro e indicar discretamente que se actualiza. Distinguir información en actualización de un resultado confirmado; no usar una disponibilidad o saldo anterior como garantía de una nueva operación. |
| Ausencia de resultados | Mensaje contextual tras una consulta correcta, distinto de un error. Ofrecer una acción útil ya existente: cambiar filtros confirmados, regresar o crear un recurso si el perfil está autorizado. No añadir funcionalidades para llenar el estado vacío. |
| Errores de validación | Identificar el campo o grupo, explicar el problema y permitir corregir y reenviar. Conservar valores solo cuando sea apropiado y seguro en el mismo contexto; acompañar la señal cromática con texto y asociación accesible. |
| Operación en curso | Identificar el procesamiento y evitar activaciones repetidas accidentales del control afectado, manteniendo orientación y mensaje accesible. No anunciar éxito ni dar por cambiados saldos, reservas o estados antes de la confirmación del servidor. |
| Operación correcta | Mostrar confirmación visible y accesible tras recibir el resultado efectivo del servidor; actualizar o invalidar las consultas relacionadas según AT-14 y permitir continuar en el contexto de trabajo. No exigir una página independiente de confirmación. |
| Rechazo por reglas de negocio | Diferenciarlo del fallo técnico. Comunicar el motivo seguro y las opciones permitidas, sin presentar la operación como realizada ni el rechazo como un resultado vacío. La validación efectiva pertenece al backend. |
| Error de comunicación o fallo técnico | Informar de que no ha sido posible completar o verificar la operación según lo que se conozca. No atribuir éxito o ausencia de efectos a un resultado desconocido. Distinguir este caso de un rechazo funcional recibido y aplicar la recuperación segura de 10.5. |

Los rechazos funcionales incluyen capacidad agotada, plazo vencido, saldo insuficiente, reserva duplicada, recurso no disponible, falta de membresía activa y edición o gestión restringida por reservas existentes. Se mantienen las reglas de CU-11–CU-14, CU-17–CU-27 y sus referencias RFTP, sin modificarlas desde los controles. Un motivo solo se explicará si puede comunicarse sin revelar información protegida.

En IF-13, IF-33 e IF-34, un indicador sin cargar, una consulta fallida y un cero obtenido correctamente deberán ser distinguibles. Si falla la actualización posterior a una operación ya confirmada, se conservará la distinción entre ese éxito conocido y los datos pendientes de refrescar: el fallo de consulta no convierte la operación en fallida ni autoriza a repetirla.

### 10.3. Autenticación, autorización y recursos no disponibles

Se mantienen [4.6](#46-navegación-contextual-y-transiciones), [4.7](#47-acceso-protegido-y-estados-especiales), R02F01–R02F06 y las restricciones de [actores y permisos](02_actores_y_permisos.md#1-modelo-general-de-acceso). Los estados se diferencian funcionalmente, sin que sus mensajes revelen datos que el usuario no está autorizado a conocer.

Estos estados de sesión y acceso privado no obligan a distinguir los motivos del rechazo de una nueva petición pública de login. Para ese rechazo se aplica el mensaje genérico de [8.4](#84-familia-4--registro-y-autenticación), sin eliminar el control de cuenta activa ni los efectos de CU-24.

| Situación | Tratamiento común |
| --- | --- |
| Sesión pendiente de comprobación | Mostrar comprobación en curso; no anticipar acceso autorizado ni presentar contenido privado antes de validarlo. Un fallo de consulta no equivale a confirmar ausencia de sesión. |
| Ausencia de autenticación | Solicitar inicio de sesión para funciones privadas, con posible retorno interno seguro y autorizado. Mantener disponible la consulta pública. |
| Sesión expirada | Comunicar la pérdida de sesión, requerir nueva autenticación y gestionar peticiones y datos privados temporales según AT-09 y AT-14. No reanudar automáticamente reservas, transferencias o ajustes tras autenticarse. |
| Cuenta desactivada | Impedir las funciones privadas incluso con sesión previa. Conservar los efectos de CU-24 sobre reservas futuras y créditos, ejecutados por el backend; no crear un flujo nuevo de reactivación personal. |
| Permisos administrativos insuficientes | Presentar acceso restringido sin datos de las operaciones centrales o locales no autorizadas, ofreciendo retorno a un área permitida cuando corresponda. |
| Establecimiento ajeno | Rechazar el acceso o la operación del gestor fuera de su asignación, también ante una URL modificada, sin mostrar recursos o participantes ajenos. |
| Membresía insuficiente | Distinguir de la falta de sesión y explicar la condición de acceso cuando sea pública. Conservar fichas públicas, servicios generales autorizados y reservas exclusivas ya confirmadas conforme a REC-07. No exigir membresía al acceso general a «Mi cuenta» o al aparcamiento. |
| Recurso inexistente o no disponible públicamente | Presentar un estado de recurso no disponible sin revelar contenido protegido, retirado o no publicado. La explicación pública no debe permitir conocer datos restringidos. |
| URL inexistente | Presentar página no encontrada conforme a 4.7, diferenciada de la autenticación y sin crear una nueva ruta funcional. |

Los cambios de identidad o sesión deberán limpiar los datos privados temporales y controlar las respuestas tardías para evitar que se reponga información de una identidad anterior, conforme a AT-14. Un cambio de rol, asignación o estado de cuenta deberá reflejarse en los accesos y datos visibles; el backend seguirá comprobándolos en cada operación. Conservar contenido durante una actualización no permite conservarlo visible fuera de su contexto autorizado.

### 10.4. Diálogos de confirmación de uso selectivo

**Estado:** CONFIRMADO — CONFIRMACIÓN EXPLÍCITA CUANDO CORRESPONDA.

Se utilizarán confirmaciones para operaciones con consecuencias relevantes, respetando las exigencias de cada caso de uso. No se añadirán diálogos redundantes a todas las ediciones ordinarias ni una pantalla independiente por operación. Las reservas, solicitudes y confirmaciones de membresía mantendrán también sus pasos expresos, sin añadir confirmaciones duplicadas por aplicar este patrón.

| Operación representativa | Consecuencias conocidas que deben quedar claras |
| --- | --- |
| Cancelación de una reserva propia o administrativa | Reserva y recurso afectados, cambio de estado y devolución de los créditos efectivamente consumidos cuando corresponda, conservando historial y límites temporales (CU-14 y CU-21). |
| Cancelación completa de actividad o bloque | Recurso afectado, cancelación de sus reservas confirmadas y devolución del consumo original cuando proceda; distinguirla de la retirada de publicación (CU-17, CU-18 y CU-20). |
| Desactivación de cuenta | Pérdida de acceso privado y cancelación de reservas futuras confirmadas con devolución de sus consumos, conservando historial (CU-24). |
| Desactivación de establecimiento | Retirada de la disponibilidad pública; solo permitida sin reservas futuras confirmadas, sin cancelarlas automáticamente (CU-23). |
| Transferencia promocional | Establecimiento de origen, beneficiario, cantidad y motivo; descuento promocional y abono personal coordinados, sujetos a fondos y autorización (CU-22). |
| Ajuste administrativo de créditos | Destinatario, incremento o reducción, cantidad positiva, motivo y comentario; confirmación expresa y saldo no negativo según CU-26, sin editar movimientos previos. |

Cada diálogo identificará la operación, el recurso o destinatario y las consecuencias relevantes conocidas. Ofrecerá una acción explícita de confirmación y otra para cancelar antes del envío sin ejecutar la operación. Los datos y permisos se revalidan en el backend: aceptar el diálogo no garantiza por sí solo que la operación sea válida.

Los diálogos deberán tener nombre comprensible, foco inicial adecuado, recorrido por teclado y controles de cierre accesibles. Si son modales, el foco recorrerá su contenido mientras estén abiertos y deberá poder salir al cerrarlos, sin una trampa de teclado. Al cerrar se recuperará el activador o un destino lógico, conforme a AC-01. El resultado se comunicará únicamente tras la respuesta efectiva del servidor. Cerrar la interfaz no revierte una petición ya enviada; si su resultado es incierto se aplica 10.5.

### 10.5. Recuperación segura ante fallos y resultados inciertos

Una consulta fallida podrá ofrecer reintento cuando sea seguro, sin convertirlo en reenvío de una operación de negocio. Las mutaciones sensibles no se reintentarán automáticamente sin garantías adecuadas de idempotencia, conforme a AT-14 y [AT-21](06_arquitectura.md#54-at-21--transacciones-concurrencia-e-idempotencia).

Si se pierde la respuesta de una reserva, transferencia, ajuste o confirmación, no se asumirá que no hubo efectos. Se consultará el estado persistido autorizado antes de decidir si puede repetirse con seguridad. Una consulta de historial o un nuevo identificador de transferencia no garantizan por sí solos reconocer una operación anterior; los contratos para duplicados y resultados ambiguos están definidos en el documento 09, conforme a AT-21; su integración y verificación siguen pendientes.

La recuperación de sesión o de protección CSRF respetará AT-09 y AT-19, sin exponer tokens ni repetir indiscriminadamente operaciones sensibles. Se informará del estado conocido y de la continuación segura disponible. Mientras no pueda determinarse el resultado, no se presentará una confirmación de éxito ni se promoverá un reenvío que pueda duplicar efectos.

### 10.6. Reutilización, trazabilidad y concreciones pendientes

Los patrones se presentarán mediante mensajes de formulario, avisos contextuales, indicadores de progreso, estados vacíos, etiquetas, diálogos, controles deshabilitados o en procesamiento y mensajes de acceso restringido o recurso inexistente. Reutilizarán el catálogo conceptual de 7.6, el tema oscuro y los tokens semánticos de V-05, manteniendo nombre, estado y resultado accesibles según AC-01. No se fija una estructura definitiva de componentes ni se añaden bibliotecas.

EI-01 conecta los patrones de P-01–P-04 y los recorridos del apartado 5 con las condiciones de R02, R03, R04 y R07–R12 y sus casos de uso ya inventariados. El bloqueo de un botón o un mensaje de confirmación no sustituye validación, autorización, capacidad, saldo, protección de reservas, devolución única ni consistencia transaccional en el backend.

Quedan definidos documentalmente el tratamiento general de estados, las confirmaciones selectivas y los criterios de continuación. Las maquetas y la biblioteca aportan referencias visuales. Los cierres locales delimitan las pruebas de estados, errores, sesiones, caché y recuperación en los recorridos implementados. Permanecen pendientes la comprobación transversal del foco, los anuncios accesibles y los ajustes visuales.

## 11. Diagramas, diseño visual y seguimiento

Los recursos existentes se consultan en sus documentos de origen: los cuatro [diagramas UML de casos de uso](04_casos_de_uso.md#6-diagramas-de-casos-de-uso), el [modelo conceptual E/R](05_modelo_de_datos.md#313-diagrama-entidad-relación), el [modelo lógico-relacional](05_modelo_de_datos.md#46-diagrama-de-la-base-de-datos) y los [diagramas UML de componentes y despliegue](06_arquitectura.md#10-diagramas-de-arquitectura). No se duplican en esta fase.

Los dos mapas de navegación están elaborados y publicados y su verificación técnica está realizada. Los mapas y las maquetas representativas de 11.2 están revisados y aprobados definitivamente por el autor como referencias del diseño previo. Se utiliza Draw.io para sus fuentes `.drawio` y exportaciones SVG en `docs/diagrams/`, según el [índice documental](00_indice.md#2-diagramas-y-recursos-técnicos).

La necesidad de un diagrama de clases para la memoria académica permanece pendiente de valoración; esta revisión no decide su elaboración ni su contenido.

### 11.1. Diagrama de navegación

**Estado:** AMBOS MAPAS REVISADOS Y APROBADOS DEFINITIVAMENTE POR EL AUTOR EL 01/11/2026 — SVG VERIFICADOS TÉCNICAMENTE — NAVEGACIÓN POSTERIOR VERIFICADA EN LOS RECORRIDOS DOCUMENTADOS.

| Recurso | Archivo | Contenido |
| --- | --- | --- |
| Fuente editable | [navigation.drawio](diagrams/navigation/navigation.drawio) | Dos páginas: «01 - Navegación general» y «02 - Gestión y administración». |
| Mapa general | [general.svg](diagrams/navigation/general.svg) | Parte pública, autenticación, cuenta, aparcamiento y entradas a IF-33 e IF-34 según rol; versión aprobada. |
| Mapa de gestión | [management.svg](diagrams/navigation/management.svg) | Dashboard local IF-33, siete ámbitos locales y acceso independiente a IF-34 y los siete ámbitos centrales; versión aprobada. |

| Etapa | Estado |
| --- | --- |
| Elaboración y publicación | REALIZADAS. |
| Verificación técnica | REALIZADA para ambas páginas y sus SVG regenerados, según las comprobaciones documentadas. |
| Revisión y aprobación gráfica definitiva | REALIZADAS por el autor del TFG el 01/11/2026, para la composición y el contenido actuales de ambos mapas. |
| Implementación y pruebas de navegación | Recorridos públicos, personales y administrativos con pruebas locales según el incremento. |

Los mapas se presentan en [4.8](#48-diagramas-de-navegación). Durante su elaboración se comprobaron la estructura XML, las dos páginas y sus elementos editables, la correspondencia con IF y las rutas entonces documentadas, la apertura mediante el motor mxGraph de Draw.io instalado y el renderizado de los SVG en un navegador local. Las capturas a escala de página y los límites de texto y geometría se utilizaron como comprobación técnica de renderizado, desbordamientos y recortes, diferenciada de la aprobación gráfica del autor. No se instalaron dependencias ni se ejecutaron pruebas de aplicación.

En la revisión de ambos mapas se han comprobado la integridad XML, conservación de las dos páginas, editabilidad individual, correspondencia con IF, rutas y permisos y ausencia de los textos externos retirados. Los rótulos de gestión incorporan IF-33 e IF-34 en los nodos existentes. Se conservan geometrías, relaciones y demás estilos; los únicos cambios cromáticos son los rellenos equivalentes: azul `#EAF2FA`, verde `#E8F3ED`, crema `#FFF3DA` y gris `#F1F1F1`, comunes a las exportaciones consolidadas de arquitectura y modelo de datos. Se mantienen blanco, transparencias y todos los colores de texto, bordes y conectores.

Tras la última revisión del autor de tamaños y posiciones del mapa de gestión, ambos SVG se han regenerado desde las páginas actuales mediante el motor mxGraph local de Draw.io y se han renderizado directamente en Chrome. La fuente Draw.io se ha conservado sin modificaciones durante esta comprobación y la página embebida en cada SVG corresponde a su modelo editable actual. No se detectan textos desbordados, conectores atravesando textos ni recortes en los límites del render; la inspección visual del mapa de gestión confirma la lectura de los nodos y las agrupaciones. El mapa general mantiene su representación visual, con actualización únicamente de los metadatos embebidos. Se conservan formato vectorial, fondo transparente, paleta pastel, nombres, IF, rutas y relaciones, sin instalar dependencias.

El ajuste posterior de lienzos y exportaciones está registrado en el commit `506d757` del 01/11/2026: `general.svg` mide 783 × 893 px y `management.svg`, 703 × 883 px, con aproximadamente 20 px de margen exterior y sin proporción A4 obligatoria. Las páginas embebidas coinciden con la fuente actual. Los tres archivos ya versionados se conservan intactos durante este cierre documental.

La aprobación definitiva del autor comprende la composición y el contenido actuales de ambos mapas. Se distingue de las comprobaciones técnicas y no acredita navegación implementada ni pruebas de aplicación ejecutadas.

### 11.2. Diseño visual de interfaces representativas

**Estado:** DISEÑO VISUAL REPRESENTATIVO TERMINADO, REVISADO Y APROBADO — 16 MAQUETAS DE 12 INTERFACES DISTINTAS.

La colección constituye el diseño visual previo a la implementación: 12 maquetas de escritorio y cuatro adaptaciones móviles, seleccionadas para representar los patrones de las ocho familias funcionales, las áreas públicas y privadas y los dos dashboards. No son 16 interfaces funcionales adicionales ni una reducción del inventario IF-01–IF-34. Las interfaces restantes se desarrollarán reutilizando los patrones y reglas documentados.

La fuente se conserva en [CafeRacer.fig](../design/figma/CafeRacer.fig). El [archivo original conectado de Figma](https://www.figma.com/design/j5ZOtK31ZRnd1DoxBc5oIR/CafeRacer) contiene «00 · Guía visual», «01 · Escritorio · 12 interfaces» y «02 · Móvil · 4 adaptaciones». La guía reúne variables, estilos y biblioteca.

| Interfaz y patrón representado | Familia de 8 | Escritorio | Adaptación móvil |
| --- | --- | --- | --- |
| IF-01 · Inicio | 1 | [IF-01_home.webp](../design/interfaces/desktop/IF-01_home.webp) | [IF-01_home_m.webp](../design/interfaces/mobile/IF-01_home_m.webp) |
| IF-02 · Establecimientos | 2 | [IF-02_locations.webp](../design/interfaces/desktop/IF-02_locations.webp) | No incluida |
| IF-03 · Ficha de establecimiento | 3 | [IF-03_location_detail.webp](../design/interfaces/desktop/IF-03_location_detail.webp) | No incluida |
| IF-04 · Rutas | 2 | [IF-04_routes.webp](../design/interfaces/desktop/IF-04_routes.webp) | No incluida |
| IF-05 · Ficha de ruta | 3 | [IF-05_route_detail.webp](../design/interfaces/desktop/IF-05_route_detail.webp) | No incluida |
| IF-06 · Agenda | 2 | [IF-06_agenda.webp](../design/interfaces/desktop/IF-06_agenda.webp) | [IF-06_agenda_m.webp](../design/interfaces/mobile/IF-06_agenda_m.webp) |
| IF-12 · Inicio de sesión | 4 | [IF-12_login.webp](../design/interfaces/desktop/IF-12_login.webp) | No incluida |
| IF-13 · Mi cuenta | 5 | [IF-13_account.webp](../design/interfaces/desktop/IF-13_account.webp) | No incluida |
| IF-18 · Aparcamiento | 6 | [IF-18_parking.webp](../design/interfaces/desktop/IF-18_parking.webp) | [IF-18_parking_m.webp](../design/interfaces/mobile/IF-18_parking_m.webp) |
| IF-28 · Solicitudes de membresía | 8 | [IF-28_membership_requests.webp](../design/interfaces/desktop/IF-28_membership_requests.webp) | No incluida |
| IF-33 · Gestión local | 7 | [IF-33_local_management.webp](../design/interfaces/desktop/IF-33_local_management.webp) | [IF-33_local_management_m.webp](../design/interfaces/mobile/IF-33_local_management_m.webp) |
| IF-34 · Administración general | 8 | [IF-34_administration.webp](../design/interfaces/desktop/IF-34_administration.webp) | No incluida |

Las exportaciones de [escritorio](../design/interfaces/desktop/) tienen 1448 px de ancho y las [móviles](../design/interfaces/mobile/), 390 px, con alturas adaptadas al contenido y sufijo `_m`. Las dimensiones de los 16 archivos coinciden con las de sus frames consultados en Figma. Los nombres y la separación de carpetas permiten relacionarlos con el inventario, que conserva la trazabilidad CU/RFTP del apartado 3. El conjunto local consta de 17 archivos: fuente editable y 16 WebP.

La inspección local comprueba cantidad, nombres, dimensiones, estructura WebP e integridad del contenedor `.fig`; la consulta de solo lectura del conector confirma tres páginas, 12 frames de escritorio, cuatro móviles, 21 estilos tipográficos y 41 componentes de biblioteca. Estos resultados son comprobaciones de recursos de diseño, no pruebas de la aplicación ni una certificación de todas las propiedades de la fuente exportada.

Las maquetas muestran composición, jerarquías, navegación visible y reutilización. Mantienen espacios reservados para fotografías, mapa e iconos y datos de ejemplo, sin acreditar recursos definitivos, datos persistidos o integraciones. Los valores actuales de Figma se distinguen de su selección técnica para CSS según 7.2–7.5. El comportamiento de IF-05 se concreta en 8.3 sin modificar sus exportaciones.

Las imágenes estáticas no prueban apertura de menús, flujo completo de reserva o autenticación, validaciones, recuperación de errores, comportamiento entre anchuras, teclado, foco, anuncios accesibles ni conformidad WCAG. Las cuatro adaptaciones no sustituyen la comprobación responsive de todas las funciones autorizadas. Se mantienen las verificaciones previstas en 9.3 y los estados de 10, sin ejecución acreditada.

La memoria académica podrá incorporar una selección legible de estas maquetas, la comparación escritorio/móvil, la justificación visual y la reutilización con referencias a la colección completa. Este cierre no modifica la memoria ni acredita su actualización.

### 11.3. Registro de decisiones y aspectos pendientes

[SEGUIMIENTO ACTIVO]

N-01–N-05 se registran como decisiones confirmadas en [4.1](#41-criterios-y-arquitectura-de-navegación). Se mantienen los identificadores numéricos basados en PK `BIGINT`. P-03 revisa N-03 y L-04 para entrar a IF-33 en la base del establecimiento y N-04 y L-05 para mostrar IF-34 en `/admin`, conservando las secciones `informacion` y `/admin/establecimientos` y actualizando REC-08–REC-10. La exclusión anterior de dashboards y las entradas que fijaba quedan sustituidas por esta decisión expresa, sin nuevos requisitos, casos de uso ni entidades.

V-01–V-05 se documentan en 7: dirección de garaje urbano, conservación de las cuatro paletas y tokens semánticos de Figma, colores sólidos con las excepciones fotográficas de 7.2, tema oscuro sin selector, selección y escalas de Antonio y Manrope para implementación y sistema de tokens y componentes. Las concreciones de controles y estados de 7.8, el estilo y la escala de iconografía de 7.9 y las dimensiones y criterios responsive de RD-01 quedan aprobados documentalmente y pendientes de implementación y verificación; Lucide permanece como biblioteca propuesta. Se conserva la referencia tipográfica histórica de Figma en 7.4.1, diferenciada de la selección vigente de 7.4.2. P-01–P-04 se registran en 8: aceptación inicial de ocho familias, fichas compartidas, dos dashboards y filtro de tipo en Agenda. La colección de 11.2 acredita diseño visual elaborado, revisado y aprobado; sus referencias y estados no acreditan implementación ni pruebas de interacción.

Los apartados 9 y 10 quedan definidos documentalmente mediante RD-01, AC-01 y EI-01. El estado general se distingue de sus concreciones y verificaciones:

| Bloque | Referencia | Estado documental |
| --- | --- | --- |
| Inventario | IF-01–IF-34 · apartado 3 | Definido, con trazabilidad a CU y RFTP. |
| Navegación | N-01–N-05 · apartado 4 | Definida con P-03; ambos mapas aprobados definitivamente por el autor y SVG verificados técnicamente. |
| Recorridos | REC-01–REC-10 · apartado 5 | Definidos en el diseño y contrastados en los recorridos documentados por incremento. |
| Layouts | L-01–L-06 · apartado 6 | Estructuras compartidas definidas. |
| Identidad | V-01–V-05 · apartado 7 | Referencia Figma conservada; concreciones de tipografía, estilos, controles y estados aprobadas documentalmente; implementación y validación pendientes. |
| Familias y patrones | P-01–P-04 · apartados 8 y 11.2 | Ocho familias con diseño representativo aprobado: 12 interfaces distintas y cuatro adaptaciones móviles. |
| Responsive | [RD-01](#91-rd-01--diseño-responsive) | Enfoque y criterios de adaptación definidos. |
| Accesibilidad | [AC-01](#92-ac-01--accesibilidad) | WCAG 2.2 AA como objetivo y comprobación prevista, sin conformidad acreditada. |
| Estados | [EI-01](#101-ei-01--criterios-comunes-y-responsabilidades) | Tratamiento común y confirmaciones selectivas definidos. |

Permanecen pendientes:

- Verificación de carga visual, sustitución y rendimiento de las fuentes locales incorporadas en I00.3; aplicación de la base CSS a componentes y pantallas; recursos gráficos y recurso del logotipo definitivos, selección concreta de iconos y adopción técnica de Lucide como biblioteca propuesta; correspondencia cromática de `StatusBadge` neutral y materialización de estados e interacciones.
- Verificación visual de las escalas CSS y de la interpolación inicial de `clamp()` documentada en arquitectura, breakpoints y adaptación responsive, incluidos objetivos táctiles, uso concreto de Container Queries y comportamiento móvil y accesible de notificaciones; comprobación de contraste, ampliación, movimiento reducido y estabilidad visual en navegador. Cualquier cambio de valores aprobados requerirá revisión previa.
- Revisión de las rutas secundarias y de la navegación entre espacios en los contextos aún sin comprobar. I06.3 incorpora las entradas de gestión y administración.
- Verificación transversal de seguridad, responsive y accesibilidad de las interfaces. El diseño de los resúmenes IF-33 e IF-34 y del área personal se ha refinado y aprobado en las iteraciones indicadas; permanecen pendientes las comprobaciones visuales y accesibles restantes de IF-32 e IF-33 y la revisión individual de los aspectos no aprobados de IF-19–IF-25.

El 01/11/2026 queda cerrado el diseño previo de navegación e interfaces, con ambos mapas y el diseño visual representativo revisados y aprobados por el autor. Los pendientes anteriores corresponden a su implementación y comprobación. No declara conformidad WCAG ni funcionalidades implementadas o verificadas.

Registrar las relaciones con los requisitos, casos de uso y decisiones técnicas afectadas cuando corresponda.

Las modificaciones futuras conservarán la coherencia con la documentación estable y distinguirán el diseño previsto de la implementación y las pruebas efectivamente realizadas.
