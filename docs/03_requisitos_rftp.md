# 03 · Requisitos RFTP

## Estado del documento

**Estado:** DEFINICIÓN FUNCIONAL COMPLETADA — R01–R12 Y F/T/P DEFINIDOS — IMPLEMENTACIÓN Y PRUEBAS ACREDITADAS POR INCREMENTO EN EL APARTADO 5

Este documento recoge la definición funcional consolidada del RFTP de CafeRacer y sus tareas y pruebas previstas.

La referencia funcional actual del proyecto está formada por:

- `01_contexto_y_alcance.md`
- `02_actores_y_permisos.md`

El anteproyecto constituye la línea base inicial del TFG, pero las decisiones posteriores confirmadas en la documentación estable prevalecen cuando concretan o modifican aspectos planteados inicialmente.

El RFTP evolucionará de forma iterativa junto con el desarrollo. No deberán incorporarse como requisitos confirmados funcionalidades futuras, ideas pendientes ni decisiones todavía no adoptadas expresamente.

---

## 1. Criterios del RFTP

La estructura utilizada sigue el modelo RFTP establecido en la documentación oficial del TFG:

- **R · Requisito:** capacidad que debe ofrecer el programa, expresada en lenguaje funcional o coloquial
- **F · Función:** desglose técnico o subrequisito asociado a un requisito
- **T · Tarea:** trabajo necesario para implementar una función
- **P · Prueba:** comprobación planificada para verificar el cumplimiento de una tarea

La trazabilidad del proyecto deberá mantenerse mediante la cadena: **Requisito → Función → Tarea → Prueba → Código → Commit**.

Los requisitos principales `R`, funciones `F`, tareas `T` y pruebas `P` están definidos documentalmente. Las tareas y pruebas representan trabajo previsto; el apartado 5 distingue la implementación y verificación acreditadas de los pendientes. El RFTP se mantendrá actualizado durante el desarrollo, conservando la trazabilidad definida en este documento.

Las referencias a código y commits se incorporarán únicamente cuando exista una implementación real. No se crearán nombres de archivos, endpoints, pruebas, tareas o commits hipotéticos con el único objetivo de completar la estructura documental.

### 1.1 Criterios de elaboración

Los requisitos deberán:

- estar respaldados por el alcance funcional confirmado del proyecto
- representar capacidades reconocibles del sistema
- evitar solapamientos entre requisitos
- mantener una granularidad suficiente para poder descomponerse posteriormente en varias funciones
- mantener separadas las funcionalidades confirmadas de las posibles ampliaciones futuras
- respetar los actores, permisos y restricciones establecidos en `02_actores_y_permisos.md`

Las restricciones de acceso no se convertirán de forma automática en requisitos independientes. Cuando corresponda, se desarrollarán dentro de las funciones de autorización y mediante pruebas positivas y negativas.

Las cuestiones marcadas como pendientes solo se incorporarán al RFTP cuando exista una decisión confirmada o cuando su resolución sea necesaria para cerrar una función, tarea o prueba concreta.

La gestión de imágenes de R05, R06, R07, R08 y R11 aplica las asociaciones específicas de D05: archivos reutilizables, principal y orden por asociación, sin repetir archivo ni posición por contenido y con un máximo de una principal. Los archivos referenciados, incluidos los GPX, no se eliminan físicamente. La principal es obligatoria para publicar merchandising; no se amplía esa obligación a otros contenidos.

---

## 2. Resumen de requisitos

| ID  | Requisito                              |
| --- | -------------------------------------- |
| R01 | Cuenta de usuario y perfil             |
| R02 | Autenticación, autorización y permisos |
| R03 | Membresía CafeRacer                    |
| R04 | Sistema de créditos                    |
| R05 | Franquicia y establecimientos          |
| R06 | Rutas para motos                       |
| R07 | Eventos                                |
| R08 | Salidas organizadas                    |
| R09 | Aparcamiento                           |
| R10 | Sistema de reservas                    |
| R11 | Merchandising                          |
| R12 | Trazabilidad de operaciones            |

---

## 3. Requisitos RFTP

### R01 · Cuenta de usuario y perfil

**Requisito:** CafeRacer debe permitir que una persona cree una cuenta gratuita y gestione sus datos personales, manteniendo su información e historial mientras la cuenta exista. La administración debe poder consultar, activar y desactivar las cuentas de usuario.

**Ámbito confirmado:** este requisito comprende:

- creación de una cuenta gratuita
- existencia de un perfil propio
- consulta de los datos personales
- modificación de nombre, apellidos, teléfono, correo electrónico y contraseña
- existencia de un estado administrativo de la cuenta
- consulta de cuentas por parte del administrador general
- activación y desactivación de cuentas
- conservación de los datos y del historial cuando una cuenta sea desactivada

La gestión avanzada de bajas y la eliminación definitiva de cuentas no forman parte del alcance inicial.

#### R01F01 · Registro de cuenta

El sistema debe permitir que un visitante cree gratuitamente una cuenta de usuario proporcionando como datos obligatorios:

- nombre
- apellidos
- teléfono
- correo electrónico
- contraseña

El correo electrónico deberá identificar de forma única a la cuenta.

Una cuenta creada correctamente quedará activa desde el momento del registro.

##### R01F01T01 · Definir la persistencia de las cuentas de usuario

Implementar la estructura de persistencia necesaria para almacenar los datos de la cuenta, incluyendo los datos personales requeridos, las credenciales y el estado administrativo de la cuenta.

El correo electrónico deberá disponer de una restricción que impida que existan dos cuentas asociadas a la misma dirección.

La contraseña deberá almacenarse de forma segura y no conservarse como texto legible.

- **R01F01T01P01:** comprobar que puede almacenarse una cuenta con todos los datos obligatorios
- **R01F01T01P02:** comprobar que una cuenta nueva queda registrada con estado activo
- **R01F01T01P03:** intentar registrar una segunda cuenta con un correo electrónico ya utilizado y comprobar que la operación es rechazada
- **R01F01T01P04:** comprobar que la contraseña almacenada no coincide con la contraseña original en texto legible

##### R01F01T02 · Implementar la lógica de registro

Implementar en el backend la operación de creación de cuentas, validando los datos recibidos antes de almacenarlos.

La operación deberá comprobar como mínimo:

- presencia de todos los datos obligatorios
- formato válido del correo electrónico
- inexistencia de otra cuenta con el mismo correo
- validez de los datos conforme a las reglas establecidas para cada campo

- **R01F01T02P01:** enviar datos de registro válidos y comprobar que la cuenta se crea correctamente
- **R01F01T02P02:** omitir individualmente cada dato obligatorio y comprobar que el sistema rechaza el registro
- **R01F01T02P03:** introducir un correo con formato no válido y comprobar que el sistema rechaza el registro
- **R01F01T02P04:** intentar registrar un correo ya utilizado y comprobar que el sistema rechaza la operación

##### R01F01T03 · Implementar la interfaz de registro

Crear la interfaz que permita introducir los datos necesarios y solicitar la creación de una cuenta.

La interfaz deberá informar al usuario cuando los datos introducidos no permitan completar el registro.

- **R01F01T03P01:** comprobar que el formulario muestra todos los campos obligatorios definidos para el registro
- **R01F01T03P02:** completar el formulario con datos válidos y comprobar que permite finalizar correctamente el registro
- **R01F01T03P03:** provocar un error de validación y comprobar que la interfaz informa del problema sin crear la cuenta

---

#### R01F02 · Consulta del perfil propio

El sistema debe permitir que un usuario autenticado consulte los datos personales asociados a su propia cuenta.

La identificación y autorización del usuario se resolverán mediante las funcionalidades definidas en `R02 · Autenticación, autorización y permisos`.

##### R01F02T01 · Implementar la consulta de los datos del perfil

Implementar en el backend la operación necesaria para recuperar los datos personales correspondientes a la cuenta autenticada.

La respuesta deberá limitarse a los datos que deban estar disponibles en el perfil del propio usuario y no deberá exponer información interna o sensible innecesaria.

- **R01F02T01P01:** consultar el perfil de un usuario autenticado y comprobar que se recuperan los datos correspondientes a su propia cuenta
- **R01F02T01P02:** comprobar que la respuesta no expone información sensible que no deba formar parte del perfil

##### R01F02T02 · Implementar la interfaz del perfil

Crear la interfaz privada que permita al usuario visualizar los datos asociados a su cuenta.

- **R01F02T02P01:** acceder al perfil con una cuenta autenticada y comprobar que se muestran correctamente sus datos personales
- **R01F02T02P02:** comprobar que los datos mostrados coinciden con los almacenados para la cuenta autenticada

---

#### R01F03 · Modificación de datos personales

El sistema debe permitir que un usuario autenticado modifique los datos de su propio perfil autorizados dentro del alcance inicial:

- nombre
- apellidos
- teléfono
- correo electrónico

El usuario no podrá modificar mediante esta funcionalidad su rol, el estado administrativo de su cuenta, su membresía ni su saldo de créditos.

##### R01F03T01 · Implementar la modificación de los datos generales del perfil

Implementar en el backend la actualización de nombre, apellidos y teléfono, aplicando las validaciones correspondientes antes de almacenar los cambios.

- **R01F03T01P01:** modificar correctamente el nombre, apellidos y teléfono y comprobar que los nuevos valores quedan almacenados
- **R01F03T01P02:** enviar datos no válidos y comprobar que la modificación es rechazada
- **R01F03T01P03:** intentar incluir en la operación campos no autorizados del usuario y comprobar que no pueden modificarse

##### R01F03T02 · Implementar el cambio de correo electrónico

Implementar la modificación del correo electrónico solicitando:

- contraseña actual
- nuevo correo electrónico

Antes de realizar el cambio, el sistema deberá comprobar:

- que la contraseña actual es correcta
- que el nuevo correo tiene un formato válido
- que el nuevo correo no pertenece a otra cuenta

Dentro del alcance inicial no será necesario enviar un mensaje externo para verificar la propiedad del nuevo buzón.

- **R01F03T02P01:** introducir la contraseña correcta y un correo válido y disponible y comprobar que el cambio se realiza
- **R01F03T02P02:** introducir una contraseña incorrecta y comprobar que el correo no se modifica
- **R01F03T02P03:** intentar utilizar el correo de otra cuenta y comprobar que el cambio es rechazado
- **R01F03T02P04:** introducir un correo con formato no válido y comprobar que el cambio es rechazado

##### R01F03T03 · Implementar la interfaz de edición del perfil

Crear la interfaz que permita modificar los datos personales autorizados y comunicar los errores de validación producidos durante la operación.

- **R01F03T03P01:** modificar desde la interfaz los datos generales del perfil y comprobar que los cambios se reflejan correctamente
- **R01F03T03P02:** solicitar un cambio de correo y comprobar que la interfaz requiere la contraseña actual
- **R01F03T03P03:** provocar un error de validación y comprobar que la interfaz informa del problema sin aplicar cambios incorrectos

---

#### R01F04 · Cambio de contraseña

El sistema debe permitir que un usuario autenticado cambie la contraseña asociada a su propia cuenta.

La modificación deberá requerir la contraseña actual antes de aceptar una nueva contraseña.

La recuperación de una contraseña olvidada no forma parte de esta función mientras dicha funcionalidad permanezca pendiente de decisión.

##### R01F04T01 · Implementar la modificación segura de la contraseña

Implementar en el backend la operación de cambio de contraseña.

Antes de almacenar la nueva credencial, el sistema deberá comprobar la contraseña actual y aplicar las reglas de validación y seguridad establecidas para las contraseñas.

La nueva contraseña deberá almacenarse de forma segura y no como texto legible.

- **R01F04T01P01:** proporcionar la contraseña actual correcta y una nueva contraseña válida y comprobar que el cambio se realiza
- **R01F04T01P02:** proporcionar una contraseña actual incorrecta y comprobar que el cambio es rechazado
- **R01F04T01P03:** comprobar que después del cambio la nueva contraseña es válida para la autenticación y la anterior deja de serlo
- **R01F04T01P04:** comprobar que la nueva contraseña no queda almacenada como texto legible

##### R01F04T02 · Implementar la interfaz de cambio de contraseña

Crear la interfaz que permita introducir la contraseña actual y la nueva contraseña y mostrar el resultado de la operación.

- **R01F04T02P01:** realizar correctamente un cambio de contraseña desde la interfaz
- **R01F04T02P02:** introducir una contraseña actual incorrecta y comprobar que la interfaz informa del error y no modifica la contraseña

---

#### R01F05 · Administración de cuentas

El sistema debe permitir que el administrador general consulte las cuentas existentes y pueda activar o desactivar una cuenta.

La desactivación no implicará la eliminación de sus datos ni de su historial.

El efecto de una cuenta desactivada sobre el acceso a funcionalidades privadas se desarrollará dentro de `R02 · Autenticación, autorización y permisos`.

##### R01F05T01 · Implementar la consulta administrativa de cuentas

Implementar en el backend las operaciones necesarias para que el administrador general pueda consultar las cuentas existentes y acceder a la información necesaria para su administración.

- **R01F05T01P01:** consultar el listado de cuentas como administrador y comprobar que la paginación y los filtros combinables funcionan conforme a [API-69](api/b02_usuarios_autenticacion_y_seguridad.md#api-69--listado-administrativo-de-usuarios)
- **R01F05T01P02:** consultar una cuenta concreta y comprobar que se obtiene la información necesaria para su administración

##### R01F05T02 · Implementar la activación y desactivación de cuentas

Implementar las operaciones administrativas que permitan modificar el estado de una cuenta entre activa y desactivada sin eliminar sus datos.

La operación respetará la [protección de administradores generales](02_actores_y_permisos.md#62-usuarios): no permitirá la desactivación propia de un administrador general y, sobre otra cuenta con ese rol, exigirá otro administrador general activo distinto del afectado. Tras cualquier operación administrativa deberá conservarse al menos un administrador general activo, también ante concurrencia.

**Criterios de aceptación complementarios de esta tarea, sin nuevos identificadores de prueba:** rechazar la autodesactivación; permitir la actuación válida sobre otro administrador conservando el mínimo; impedir que dos desactivaciones mutuas concurrentes dejen cero administradores activos; y comprobar que un rechazo no modifica parcialmente datos, invalida indebidamente sesiones ni registra una operación funcional completada. Son comprobaciones previstas, no resultados ejecutados.

- **R01F05T02P01:** desactivar una cuenta activa y comprobar que su estado cambia correctamente
- **R01F05T02P02:** comprobar que la desactivación conserva los datos de la cuenta
- **R01F05T02P03:** reactivar una cuenta desactivada y comprobar que vuelve al estado activo
- **R01F05T02P04:** comprobar que la operación de desactivación no elimina físicamente la cuenta

##### R01F05T03 · Implementar la interfaz administrativa de cuentas

Crear la interfaz de administración necesaria para consultar las cuentas y ejecutar las operaciones de activación y desactivación.

- **R01F05T03P01:** acceder como administrador al listado de cuentas y comprobar que puede consultarse
- **R01F05T03P02:** desactivar una cuenta desde la interfaz y comprobar que se refleja su nuevo estado
- **R01F05T03P03:** reactivar una cuenta desde la interfaz y comprobar que el cambio queda reflejado

---

### R02 · Autenticación, autorización y permisos

**Requisito:** CafeRacer debe controlar el acceso a las funcionalidades privadas y de gestión según la identidad del usuario, el estado de su cuenta, su membresía, su rol administrativo y, cuando corresponda, el establecimiento que tenga asignado.

**Ámbito confirmado:** Este requisito comprende:

- autenticación de usuarios registrados
- restricción del acceso privado para cuentas desactivadas
- separación entre cuenta, membresía y rol administrativo
- gestión de los roles de gestor de establecimiento y administrador general
- asignación, modificación y retirada del rol administrativo por parte del administrador general
- asignación de como máximo un establecimiento por gestor, admitiendo varios gestores por establecimiento
- comprobación de permisos en el backend
- restricción de los gestores al establecimiento que tengan asignado
- protección de recursos privados pertenecientes a otros usuarios
- protección frente a intentos de acceso mediante manipulación de URLs, identificadores o datos enviados a la API

La ocultación de opciones en la interfaz no sustituirá a las comprobaciones de autorización del servidor.

#### R02F01 · Inicio de sesión

El sistema debe permitir que un usuario registrado inicie sesión utilizando su correo electrónico y contraseña.

La autenticación únicamente deberá completarse cuando las credenciales sean válidas y la cuenta se encuentre activa.

El mecanismo técnico para mantener la autenticación entre peticiones queda definido mediante sesiones de servidor persistidas en PostgreSQL en [AT-09 de arquitectura](06_arquitectura.md#61-at-09--autenticación-y-sesiones-gestionadas-por-el-servidor). I02.6 acredita su implementación y verificación local.

##### R02F01T01 · Implementar la autenticación de credenciales

Implementar en el backend la operación de inicio de sesión mediante correo electrónico y contraseña.

La operación deberá:

- localizar la cuenta asociada al correo indicado
- comprobar la contraseña proporcionada mediante el mecanismo seguro utilizado para las credenciales almacenadas
- comprobar que la cuenta se encuentra activa
- rechazar la autenticación cuando alguna de estas condiciones no se cumpla

- **R02F01T01P01:** introducir un correo y una contraseña válidos de una cuenta activa y comprobar que la autenticación es aceptada
- **R02F01T01P02:** introducir una contraseña incorrecta y comprobar que la autenticación es rechazada
- **R02F01T01P03:** introducir un correo no asociado a ninguna cuenta y comprobar que la autenticación es rechazada
- **R02F01T01P04:** utilizar credenciales válidas de una cuenta desactivada y comprobar que la autenticación es rechazada

##### R02F01T02 · Crear el contexto de usuario autenticado

Implementar el mecanismo que permita identificar al usuario autenticado durante las operaciones privadas posteriores al inicio de sesión.

El mecanismo deberá permitir recuperar de forma fiable la identidad de la cuenta asociada a cada petición protegida.

- **R02F01T02P01:** iniciar sesión correctamente y comprobar que una petición privada posterior identifica al usuario autenticado
- **R02F01T02P02:** realizar una petición privada sin autenticación válida y comprobar que el sistema rechaza el acceso
- **R02F01T02P03:** comprobar que la identidad utilizada por el backend procede del contexto de autenticación y no de un identificador de usuario proporcionado libremente por el cliente

##### R02F01T03 · Implementar la interfaz de inicio de sesión

Crear la interfaz que permita introducir correo electrónico y contraseña e iniciar la autenticación.

La interfaz deberá informar cuando no sea posible completar el acceso sin exponer información sensible innecesaria.

- **R02F01T03P01:** iniciar sesión desde la interfaz con credenciales válidas y comprobar que se accede al área privada correspondiente
- **R02F01T03P02:** introducir credenciales incorrectas y comprobar que la interfaz informa de que no puede completarse el acceso
- **R02F01T03P03:** intentar iniciar sesión con una cuenta desactivada y comprobar que no se concede acceso a la zona privada

---

#### R02F02 · Cierre de sesión

El sistema debe permitir que un usuario autenticado cierre su sesión cuando lo desee.

El cierre deberá eliminar o invalidar el contexto de autenticación utilizado por la sesión actual, de forma que las operaciones privadas posteriores requieran una nueva autenticación.

##### R02F02T01 · Implementar el cierre de la sesión autenticada

Implementar en el backend la operación necesaria para finalizar o invalidar la autenticación actual del usuario.

- **R02F02T01P01:** cerrar una sesión autenticada y comprobar que la operación se completa correctamente
- **R02F02T01P02:** intentar acceder a una funcionalidad privada después de cerrar sesión y comprobar que se requiere una nueva autenticación

##### R02F02T02 · Implementar la acción de cierre de sesión en la interfaz

Incorporar a la zona autenticada una acción que permita al usuario cerrar su sesión.

Tras completar la operación, la interfaz deberá dejar de presentar al usuario como autenticado.

- **R02F02T02P01:** utilizar la acción de cierre de sesión desde la interfaz y comprobar que se abandona correctamente el área privada
- **R02F02T02P02:** comprobar que después del cierre no permanecen accesibles mediante la interfaz acciones que requieran una sesión autenticada

---

#### R02F03 · Control del estado de la cuenta

El sistema debe impedir el uso de funcionalidades privadas cuando la cuenta del usuario se encuentre desactivada.

La comprobación del estado de la cuenta deberá realizarse en el backend en las operaciones protegidas y no depender únicamente del estado existente en la interfaz.

##### R02F03T01 · Incorporar la comprobación de cuenta activa a las operaciones protegidas

Implementar un control reutilizable que compruebe que la cuenta identificada mediante la autenticación continúa activa antes de permitir una operación privada.

Esta comprobación deberá aplicarse aunque el usuario hubiese iniciado sesión antes de que su cuenta fuera desactivada.

- **R02F03T01P01:** utilizar una cuenta activa y comprobar que puede continuar accediendo a las funcionalidades privadas para las que tenga autorización
- **R02F03T01P02:** desactivar una cuenta y comprobar que las operaciones privadas posteriores son rechazadas
- **R02F03T01P03:** comprobar que disponer de un contexto de autenticación previo no permite a una cuenta desactivada seguir utilizando funcionalidades privadas

---

#### R02F04 · Gestión de roles administrativos y asignación de gestores

El sistema debe permitir que únicamente el administrador general asigne, modifique o retire los roles administrativos y las asignaciones de gestores.

Cada usuario podrá tener cero o un rol administrativo: gestor de establecimiento o administrador general. La membresía será independiente de ese rol y no se contempla un sistema de múltiples roles.

Cada gestor podrá tener como máximo un establecimiento asignado y cada establecimiento podrá tener varios gestores. Sin establecimiento asignado, el gestor no podrá realizar operaciones de gestión local.

Una reasignación sustituirá la asignación anterior y cambiará los permisos del gestor sin modificar la pertenencia histórica de los recursos. Los cambios relevantes se integrarán con la trazabilidad de R12, sin un historial independiente de asignaciones.

##### R02F04T01 · Representar los roles y asignaciones administrativas

Implementar la persistencia necesaria para conocer:

- qué usuarios disponen de un rol administrativo
- qué rol tienen asignado
- qué establecimiento corresponde a un gestor cuando proceda, sin superar una asignación por gestor y admitiendo varios gestores por establecimiento

La representación relacional está definida en el apartado 4 del [modelo de datos](05_modelo_de_datos.md), conforme a D04. El apartado 5 describe el esquema materializado en PostgreSQL.

- **R02F04T01P01:** comprobar que puede identificarse correctamente a un usuario con rol de gestor y a otro sin rol administrativo
- **R02F04T01P02:** comprobar que puede identificarse correctamente a un usuario con rol de administrador general
- **R02F04T01P03:** comprobar que un gestor puede tener cero o un establecimiento asignado y que un establecimiento admite varios gestores
- **R02F04T01P04:** comprobar que el rol administrativo y el estado de membresía pueden mantenerse de forma independiente

##### R02F04T02 · Implementar la asignación y retirada de roles

Implementar las operaciones administrativas que permitan al administrador general asignar, modificar o retirar el rol administrativo de una cuenta, sin acumular más de un rol.

Estas operaciones deberán estar protegidas para impedir que otros perfiles modifiquen roles administrativos.

Se aplicará la misma [protección de administradores generales](02_actores_y_permisos.md#62-usuarios): el actor no podrá retirarse ni sustituirse su propio rol `general_administrator`; sobre otra cuenta con ese rol deberá actuar un administrador general activo distinto del afectado, conservando siempre al menos uno activo mediante protección transaccional.

**Criterios de aceptación complementarios de esta tarea, sin nuevos identificadores de prueba:** comprobar el rechazo de la retirada o sustitución propia del rol, los cambios autorizados sobre otro administrador y la conservación del mínimo ante cambios de rol concurrentes o combinados con desactivaciones de R01F05T02. Un rechazo no tendrá efectos parciales, invalidaciones indebidas de sesión ni registro de operación completada. Se conservan los procedimientos personales de perfil y contraseña; estas comprobaciones permanecen previstas.

- **R02F04T02P01:** asignar o cambiar el rol administrativo como administrador general y comprobar que queda registrado sin acumular más de un rol
- **R02F04T02P02:** retirar un rol administrativo como administrador general y comprobar que deja de estar disponible
- **R02F04T02P03:** intentar modificar roles con un usuario sin permisos de administrador general y comprobar que la operación es rechazada

##### R02F04T03 · Implementar la asignación de gestores a establecimientos

Implementar las operaciones necesarias para que únicamente el administrador general asigne, modifique o retire el establecimiento de un gestor conforme a las cardinalidades de D04. La reasignación deberá sustituir la relación anterior sin trasladar los recursos que pertenezcan al establecimiento previo.

- **R02F04T03P01:** asignar varios gestores a un mismo establecimiento y comprobar que las relaciones quedan registradas sin que cada gestor tenga más de un establecimiento asignado
- **R02F04T03P02:** reasignar un gestor y comprobar que la nueva relación sustituye a la anterior, cambia su ámbito de autorización y conserva la pertenencia de los recursos del establecimiento previo
- **R02F04T03P03:** intentar asignar, modificar o retirar una asignación sin permisos de administrador general y comprobar que la operación es rechazada

##### R02F04T04 · Implementar la interfaz administrativa de roles y gestores

Crear la interfaz necesaria para que el administrador general pueda consultar y gestionar los roles y las asignaciones de gestores.

- **R02F04T04P01:** asignar y retirar un rol desde la interfaz administrativa y comprobar que el resultado se refleja correctamente
- **R02F04T04P02:** asignar, modificar o retirar el establecimiento de un gestor desde la interfaz y comprobar que la relación resultante es correcta
- **R02F04T04P03:** comprobar que estas acciones no se encuentran disponibles para perfiles no autorizados

---

#### R02F05 · Autorización por rol, membresía y establecimiento

El sistema debe determinar si un usuario autenticado puede realizar una operación protegida teniendo en cuenta, según corresponda:

- el estado de su cuenta
- su rol administrativo
- el estado de su membresía
- la relación del gestor con el establecimiento afectado
- las reglas de negocio específicas del recurso

Disponer de un rol administrativo no concederá automáticamente las ventajas asociadas a una membresía.

Del mismo modo, disponer de una membresía activa no concederá permisos administrativos.

##### R02F05T01 · Implementar el control de acceso por rol

Implementar en el backend las comprobaciones necesarias para limitar las operaciones administrativas a los roles autorizados.

El administrador general deberá disponer de acceso global a las operaciones administrativas contempladas por el proyecto.

Los gestores únicamente podrán realizar las operaciones correspondientes a su ámbito de gestión.

- **R02F05T01P01:** realizar una operación reservada al administrador general con dicho rol y comprobar que es autorizada
- **R02F05T01P02:** intentar la misma operación con un gestor y comprobar que es rechazada
- **R02F05T01P03:** intentar una operación administrativa con un usuario registrado sin rol interno y comprobar que es rechazada

##### R02F05T02 · Implementar el control de acceso por membresía

Implementar en el backend la comprobación del estado de membresía cuando una funcionalidad requiera expresamente una membresía activa.

La gestión del alta, renovación y expiración de la membresía se desarrollará dentro de `R03 · Membresía CafeRacer`.

- **R02F05T02P01:** acceder a una funcionalidad exclusiva para miembros con una membresía activa y comprobar que el control de acceso la autoriza
- **R02F05T02P02:** intentar acceder a la misma funcionalidad con una cuenta registrada sin membresía activa y comprobar que el acceso es rechazado
- **R02F05T02P03:** comprobar que un gestor sin membresía activa no obtiene ventajas exclusivas para miembros por disponer de un rol administrativo
- **R02F05T02P04:** comprobar que un administrador sin membresía activa no obtiene ventajas exclusivas para miembros por disponer de un rol administrativo

##### R02F05T03 · Implementar la restricción de los gestores por establecimiento

Implementar en el backend la comprobación que limite las operaciones de cada gestor a los recursos pertenecientes al establecimiento que tenga asignado. Un gestor sin asignación no podrá realizar operaciones de gestión local.

- **R02F05T03P01:** realizar como gestor una operación autorizada sobre un recurso de su establecimiento y comprobar que se permite; repetirla sin establecimiento asignado y comprobar que se rechaza
- **R02F05T03P02:** intentar como gestor la misma operación sobre un recurso perteneciente a otro establecimiento y comprobar que se rechaza
- **R02F05T03P03:** comprobar que modificar manualmente el identificador del establecimiento o del recurso no permite superar esta restricción

##### R02F05T04 · Adaptar la interfaz a los permisos del usuario

Configurar la interfaz para mostrar las zonas y acciones correspondientes a las capacidades del usuario autenticado.

Esta adaptación tendrá carácter de presentación y usabilidad y no sustituirá las comprobaciones de autorización realizadas en el backend.

- **R02F05T04P01:** acceder como usuario registrado y comprobar que no se muestran acciones administrativas
- **R02F05T04P02:** acceder como gestor y comprobar que se muestran las herramientas correspondientes a su ámbito de gestión
- **R02F05T04P03:** acceder como administrador general y comprobar que se encuentran disponibles las herramientas globales previstas
- **R02F05T04P04:** intentar ejecutar directamente desde la API una operación oculta por la interfaz y comprobar que el backend sigue aplicando la autorización correspondiente

---

#### R02F06 · Protección de recursos privados y operaciones de la API

El sistema debe impedir que un usuario acceda a información privada o ejecute operaciones sobre recursos para los que no dispone de autorización, aunque intente modificar manualmente URLs, identificadores o datos enviados al backend.

Los controles deberán aplicarse sobre los recursos propios de los usuarios y sobre los recursos administrados por los perfiles internos.

##### R02F06T01 · Comprobar la propiedad de los recursos privados de usuario

Implementar las comprobaciones necesarias para garantizar que un usuario solo accede o actúa sobre sus propios recursos privados cuando la funcionalidad así lo requiera.

La identidad del propietario deberá contrastarse en el backend con el usuario autenticado.

- **R02F06T01P01:** consultar un recurso privado propio y comprobar que el acceso es autorizado
- **R02F06T01P02:** modificar manualmente el identificador para intentar consultar un recurso privado de otro usuario y comprobar que el acceso es rechazado
- **R02F06T01P03:** intentar modificar o cancelar un recurso privado perteneciente a otro usuario y comprobar que la operación es rechazada

##### R02F06T02 · Proteger las operaciones frente a manipulación del cliente

Implementar la validación de autorización en el backend sin confiar en permisos, identificadores o estados enviados únicamente desde la interfaz.

Las peticiones directas a la API deberán estar sometidas a las mismas reglas que las operaciones iniciadas desde la interfaz web.

- **R02F06T02P01:** enviar directamente una petición a una operación protegida sin autenticación y comprobar que es rechazada
- **R02F06T02P02:** enviar una petición autenticada con un rol insuficiente y comprobar que es rechazada
- **R02F06T02P03:** modificar manualmente identificadores de usuario, establecimiento o recurso y comprobar que no se obtiene acceso no autorizado
- **R02F06T02P04:** comprobar que una operación válida realizada mediante la interfaz y la misma operación realizada directamente contra la API aplican las mismas reglas de autorización

---

### R03 · Membresía CafeRacer

**Requisito:** CafeRacer debe permitir que un usuario registrado solicite una membresía mensual, trimestral, semestral o anual y que la administración gestione su activación y renovación, concediendo sus ventajas únicamente mientras permanezca activa.

**Ámbito confirmado:** Este requisito comprende:

- membresía opcional asociada a una cuenta
- modalidades mensual, trimestral, semestral y anual
- selección de modalidad por parte del usuario
- confirmación administrativa de la activación
- renovación de la membresía
- consulta de su vigencia
- expiración de la membresía
- conservación de la cuenta, datos, historial y créditos tras la expiración
- recuperación de las ventajas exclusivas cuando la membresía vuelva a estar activa

Dentro del alcance del TFG no se procesarán pagos económicos reales.

Las ventajas concretas asociadas a una membresía activa se implementarán dentro de los requisitos correspondientes a créditos, eventos, salidas y rutas.

#### R03F01 · Solicitud de membresía

El sistema debe permitir que un usuario registrado solicite una membresía CafeRacer seleccionando una de las modalidades disponibles:

- mensual
- trimestral
- semestral
- anual

La solicitud no activará inmediatamente la membresía. Deberá permanecer pendiente hasta que sea confirmada por el administrador general. Las cuatro modalidades, sus tarifas y los ejemplos de cálculo se definen en el apartado 1.3 de [contexto y alcance](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer).

El usuario acepta las condiciones de contratación. La fecha de solicitud determina inicialmente el tramo hasta el día 15 inclusive o desde el 16 y su vencimiento. Si cambia el mes antes de confirmar, se conserva la solicitud, se recalculan las condiciones y se exige nueva aceptación; su fecha pasa a ser la referencia de calendario. Cada nuevo cambio de mes exige repetir esta actualización y aceptación.

Cada usuario podrá disponer como máximo de una solicitud de membresía pendiente.

Mientras una solicitud permanezca pendiente, el usuario podrá modificar la modalidad seleccionada.

##### R03F01T01 · Representar la información de membresía y solicitudes

Implementar la persistencia necesaria para conservar la información asociada a la membresía de un usuario y a sus solicitudes.

El sistema deberá poder conocer, cuando corresponda:

- la modalidad seleccionada
- si existe una solicitud pendiente
- la modalidad incluida en dicha solicitud
- la fecha de inicio de la membresía
- la fecha de finalización
- si la membresía se encuentra vigente

La representación lógica se recoge en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional). La persistencia se materializó en I00.2; I04.2 implementa las consultas y la creación y modificación de solicitudes pendientes, sin confirmar membresías ni crear periodos. Su trazabilidad se recoge en el [seguimiento de implementación](#5-seguimiento-de-implementación).

- **R03F01T01P01:** comprobar que puede conservarse una solicitud de membresía con su modalidad asociada
- **R03F01T01P02:** comprobar que puede almacenarse la información necesaria para conocer el periodo de vigencia de una membresía
- **R03F01T01P03:** comprobar que la existencia de una membresía y el rol administrativo del usuario pueden mantenerse de forma independiente

##### R03F01T02 · Implementar la creación de solicitudes de membresía

Implementar en el backend la operación que permita a un usuario registrado solicitar una membresía indicando la modalidad elegida.

La operación deberá impedir la creación de más de una solicitud pendiente para el mismo usuario.

La solicitud no deberá modificar las ventajas actuales del usuario hasta que sea confirmada.

- **R03F01T02P01:** solicitar una membresía mensual y comprobar que queda registrada como pendiente
- **R03F01T02P02:** solicitar una membresía trimestral y comprobar que queda registrada con la modalidad correcta
- **R03F01T02P03:** solicitar una membresía anual y comprobar que queda registrada con la modalidad correcta
- **R03F01T02P04:** intentar crear una segunda solicitud mientras existe otra pendiente y comprobar que no se genera una nueva solicitud
- **R03F01T02P05:** comprobar que una solicitud pendiente no concede todavía las ventajas de una membresía activa
- **R03F01T02P06:** solicitar una modalidad semestral y comprobar duración de seis meses, tarifa total de 48,00 € y equivalente mensual de 8,00 €
- **R03F01T02P07:** mantener una solicitud pendiente al cambiar de mes y comprobar que conserva su identidad, exige condiciones recalculadas y nueva aceptación, cuya fecha determina el calendario

##### R03F01T03 · Implementar la modificación de una solicitud pendiente

Implementar la operación que permita al usuario cambiar la modalidad seleccionada mientras su solicitud continúe pendiente de confirmación.

La modificación deberá actuar sobre la solicitud existente y no crear una solicitud adicional.

- **R03F01T03P01:** cambiar una solicitud pendiente de modalidad mensual a trimestral y comprobar que se actualiza correctamente
- **R03F01T03P02:** cambiar una solicitud pendiente a modalidad anual y comprobar que continúa existiendo una única solicitud
- **R03F01T03P03:** intentar modificar una solicitud que ya haya sido confirmada y comprobar que la operación es rechazada
- **R03F01T03P04:** cambiar de modalidad pendiente y comprobar que se muestran y aceptan las condiciones actualizadas de esa modalidad

##### R03F01T04 · Implementar la interfaz de solicitud de membresía

Crear la interfaz privada que permita consultar las modalidades disponibles, seleccionar una de ellas y solicitar la membresía.

Cuando exista una solicitud pendiente, la interfaz deberá mostrar su estado y permitir modificar la modalidad seleccionada.

- **R03F01T04P01:** seleccionar una modalidad desde la interfaz y comprobar que la solicitud queda registrada
- **R03F01T04P02:** acceder con una solicitud pendiente y comprobar que su estado y modalidad se muestran correctamente
- **R03F01T04P03:** modificar desde la interfaz la modalidad de una solicitud pendiente y comprobar que el cambio queda reflejado
- **R03F01T04P04:** consultar las cuatro modalidades y comprobar tarifas de 10,00 €, 27,00 €, 48,00 € y 84,00 €, así como sus condiciones e importes informativos
- **R03F01T04P05:** aceptar de nuevo una solicitud pendiente tras cambiar de mes y comprobar que la interfaz conserva la solicitud original y muestra el vencimiento actualizado

---

#### R03F02 · Activación de la membresía

El sistema debe permitir que el administrador general confirme una solicitud pendiente de membresía.

En una primera activación, la vigencia comenzará al confirmar el administrador la solicitud. Para importes informativos y créditos, el día de confirmación cuenta completo y no se incluyen días anteriores. El instante exacto se conserva para trazabilidad.

La fecha de fin es exclusiva y siempre el día 1. Si la referencia de contratación cae entre los días 1 y 15, el mes en curso cuenta como el primero; desde el 16 se añade su tramo proporcional más todos los meses completos de la modalidad. Se aplica el calendario `Europe/Madrid`, sin aniversarios de días 29, 30 o 31. La confirmación solo admite condiciones aceptadas correspondientes al mes actual.

El importe informativo usa los días facturables del primer mes sobre sus días naturales, multiplicados por el equivalente mensual, más los meses completos incluidos; solo se redondea el resultado final a dos decimales. No se calculan importes por fracciones horarias.

La duración se determinará según la modalidad seleccionada:

- mensual: un mes
- trimestral: tres meses
- semestral: seis meses
- anual: doce meses

La confirmación administrativa representa dentro del alcance del TFG el hito que permitiría activar la membresía tras un proceso de contratación. No se realizará ningún pago económico real.

##### R03F02T01 · Implementar la confirmación administrativa de una primera membresía

Implementar en el backend la operación que permita al administrador general confirmar una solicitud pendiente correspondiente a un usuario que no dispone de una membresía activa.

La confirmación deberá:

- utilizar la modalidad seleccionada en la solicitud
- establecer como inicio la fecha de confirmación
- calcular la fecha de finalización según modalidad y referencia de contratación, sin desplazarla por una confirmación posterior dentro del mismo mes
- comprobar la aceptación vigente y registrar las condiciones e importe informativo confirmados
- dejar de considerar pendiente la solicitud
- permitir que la membresía pase a considerarse activa

- **R03F02T01P01:** confirmar una solicitud mensual del 10/10/2026 el 20/10/2026 y comprobar inicio efectivo el día 20 y fin exclusivo el 01/11/2026
- **R03F02T01P02:** confirmar una solicitud trimestral con referencia 15/10/2026 y comprobar fin exclusivo el 01/01/2027
- **R03F02T01P03:** confirmar una solicitud anual con referencia 16/10/2026 y comprobar fin exclusivo el 01/11/2027
- **R03F02T01P04:** comprobar que después de la confirmación deja de existir una solicitud pendiente
- **R03F02T01P05:** intentar confirmar una membresía con un usuario sin permisos de administrador general y comprobar que la operación es rechazada
- **R03F02T01P06:** confirmar una modalidad semestral con solicitud y confirmación el 15/10/2026 y comprobar 44,39 € y fin exclusivo 01/04/2027
- **R03F02T01P07:** confirmar una modalidad semestral con solicitud y confirmación el 16/10/2026 y comprobar 52,13 € y fin exclusivo 01/05/2027
- **R03F02T01P08:** solicitar una semestral el 15/10/2026 y confirmarla el 16/10/2026, comprobando 44,13 €, fin exclusivo 01/04/2027 y ningún día anterior al 16 facturado ni acreditado
- **R03F02T01P09:** conservar una solicitud mensual del 10/05/2027, aceptarla de nuevo el 17/06/2027 y confirmarla el 18/06/2027, comprobando fin exclusivo 01/08/2027 y cómputo desde el día 18
- **R03F02T01P10:** intentar confirmar después de cambiar de mes sin nueva aceptación y comprobar que se rechaza, incluso si ya hubo una aceptación en otro mes anterior
- **R03F02T01P11:** confirmar en distintos horarios del mismo día local y comprobar iguales días facturables y de créditos, conservando los instantes exactos
- **R03F02T01P12:** calcular vencimientos con referencias los días 29, 30 y 31 y en febrero bisiesto y no bisiesto, comprobando meses naturales y ausencia de redondeos monetarios intermedios

##### R03F02T02 · Implementar la consulta administrativa de solicitudes pendientes

Implementar en el backend las operaciones necesarias para que el administrador general pueda consultar las solicitudes de membresía pendientes y la modalidad elegida por cada usuario.

- **R03F02T02P01:** consultar las solicitudes pendientes como administrador y comprobar que se recuperan correctamente
- **R03F02T02P02:** comprobar que cada solicitud permite conocer el usuario y la modalidad seleccionada

##### R03F02T03 · Implementar la interfaz administrativa de activación

Crear la interfaz que permita al administrador general consultar las solicitudes pendientes y confirmar su activación.

- **R03F02T03P01:** consultar desde la interfaz una solicitud pendiente y comprobar que se muestra su modalidad
- **R03F02T03P02:** confirmar una solicitud desde la interfaz y comprobar que la membresía pasa a estar activa
- **R03F02T03P03:** comprobar que las acciones de confirmación no están disponibles para perfiles sin permisos de administrador general

---

#### R03F03 · Renovación de la membresía

El sistema debe permitir que un usuario solicite la renovación de su membresía seleccionando cualquiera de las modalidades disponibles.

La modalidad elegida para la renovación podrá ser diferente de la que tuviera anteriormente.

La renovación permanecerá pendiente hasta su confirmación por parte del administrador general.

Cuando la renovación se confirme:

- si la membresía continúa activa, se añaden los meses completos de la modalidad a partir de su fecha de finalización actual
- si la membresía ya ha expirado, se aplican las reglas de activación inicial, con inicio efectivo en la confirmación administrativa

Si una renovación pendiente se presentó con membresía activa y esta expira antes de confirmar, se conservará la misma solicitud y se exigirá nueva aceptación cuando cambien las condiciones económicas o el periodo ofrecidos, incluso dentro del mismo mes. La administración no podrá confirmar las condiciones anteriores. La reducción ordinaria de días facturables por una confirmación posterior dentro del mismo mes no exige por sí sola nueva aceptación, conforme a [1.3 de contexto](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer). Esta concreción se integra en las tareas existentes de solicitud, renovación activa y renovación expirada, sin nuevos estados ni identificadores de prueba.

##### R03F03T01 · Implementar la solicitud de renovación

Implementar en el backend la operación que permita solicitar una renovación y seleccionar la modalidad correspondiente.

La operación deberá utilizar la misma regla de una única solicitud pendiente por usuario.

Mientras la solicitud permanezca pendiente, el usuario podrá modificar la modalidad seleccionada.

- **R03F03T01P01:** solicitar la renovación de una membresía activa y comprobar que la solicitud queda pendiente
- **R03F03T01P02:** solicitar la renovación de una membresía expirada y comprobar que la solicitud queda pendiente
- **R03F03T01P03:** seleccionar para la renovación una modalidad diferente a la anterior y comprobar que la solicitud conserva la nueva modalidad
- **R03F03T01P04:** modificar la modalidad de una renovación pendiente y comprobar que no se crea una segunda solicitud

##### R03F03T02 · Implementar la renovación de una membresía todavía activa

Implementar la confirmación administrativa de una renovación cuando la membresía continúe activa en el momento de la confirmación.

El nuevo periodo deberá comenzar a partir de la fecha de finalización vigente, evitando que el usuario pierda los días que todavía tenga disponibles.

- **R03F03T02P01:** renovar por un mes una membresía todavía activa y comprobar que un mes se añade a su fecha de finalización actual
- **R03F03T02P02:** renovar con modalidad trimestral y comprobar que se añaden tres meses a la fecha de finalización actual
- **R03F03T02P03:** renovar con modalidad anual y comprobar que se añade un año a la fecha de finalización actual
- **R03F03T02P04:** cambiar de modalidad durante la renovación y comprobar que la ampliación utiliza la nueva modalidad seleccionada
- **R03F03T02P05:** renovar anticipadamente con modalidad semestral y comprobar que se añaden seis meses completos desde el vencimiento vigente, con importe informativo de 48,00 € y sin tramo proporcional adicional

##### R03F03T03 · Implementar la renovación de una membresía expirada

Implementar la confirmación administrativa de una renovación cuando la membresía haya expirado antes de ser confirmada.

En este caso, el nuevo periodo deberá comenzar en la fecha de confirmación y no en la antigua fecha de finalización. El vencimiento, las condiciones aceptadas y el importe siguen las reglas de activación inicial, conservando la misma membresía y su historial.

- **R03F03T03P01:** renovar una membresía expirada y comprobar que el nuevo inicio coincide con la fecha de confirmación
- **R03F03T03P02:** comprobar que el fin exclusivo se calcula conforme a la modalidad y referencia de contratación, aplicando las reglas de activación inicial
- **R03F03T03P03:** solicitar una renovación mientras la membresía está activa, dejar que expire antes de confirmarla y comprobar que al confirmarse comienza un nuevo periodo desde dicha confirmación

##### R03F03T04 · Implementar la interfaz de renovación

Crear la interfaz que permita al usuario solicitar la renovación, seleccionar una modalidad y consultar el estado pendiente de la solicitud.

- **R03F03T04P01:** solicitar una renovación desde la interfaz y comprobar que queda pendiente
- **R03F03T04P02:** seleccionar una modalidad diferente a la anterior y comprobar que la solicitud refleja correctamente el cambio
- **R03F03T04P03:** modificar una renovación pendiente y comprobar que la interfaz muestra la nueva modalidad seleccionada

---

#### R03F04 · Consulta y vigencia de la membresía

El sistema debe permitir conocer si un usuario dispone de una membresía activa y consultar la información básica sobre su vigencia.

La condición de miembro activo deberá determinarse a partir del periodo vigente de la membresía.

Cuando dicho periodo finalice, el usuario deberá dejar de disponer de las funcionalidades que requieran una membresía activa sin perder su cuenta, datos, historial, reservas anteriores ni créditos acumulados.

##### R03F04T01 · Determinar la vigencia de la membresía

Implementar la lógica que permita determinar si la membresía de un usuario se encuentra activa en el momento de realizar una operación.

La comprobación deberá considerar el inicio inclusivo y el fin exclusivo del periodo confirmado en el calendario de `Europe/Madrid`, sin conceder acceso antes de la confirmación efectiva.

No será necesario depender de una modificación manual realizada por el administrador cuando llegue la fecha de expiración.

- **R03F04T01P01:** comprobar que una membresía dentro de su periodo de vigencia se considera activa
- **R03F04T01P02:** comprobar que una membresía cuyo periodo haya finalizado deja de considerarse activa
- **R03F04T01P03:** comprobar que una solicitud pendiente no se considera una membresía activa
- **R03F04T01P04:** comprobar que una renovación confirmada vuelve a proporcionar una membresía activa durante su nuevo periodo
- **R03F04T01P05:** consultar justo antes y desde el día de fin exclusivo en Europe/Madrid, incluyendo cambios de horario, y comprobar el límite de vigencia sin anticipar la activación a la confirmación

##### R03F04T02 · Implementar la consulta de la membresía propia

Implementar en el backend la operación que permita al usuario consultar la información correspondiente a su propia membresía.

La consulta deberá permitir conocer, cuando corresponda:

- modalidad vigente
- fecha de inicio
- fecha de finalización
- estado de vigencia
- existencia y modalidad de una solicitud pendiente

- **R03F04T02P01:** consultar una membresía activa y comprobar que se muestran correctamente su modalidad y periodo
- **R03F04T02P02:** consultar una membresía expirada y comprobar que se identifica como no vigente
- **R03F04T02P03:** consultar una cuenta sin membresía y comprobar que el sistema representa correctamente dicha situación
- **R03F04T02P04:** consultar una cuenta con una solicitud pendiente y comprobar que puede conocerse su modalidad y estado

##### R03F04T03 · Implementar la interfaz de estado de membresía

Crear la interfaz privada que permita al usuario consultar el estado de su membresía y, cuando corresponda, la solicitud pendiente asociada.

- **R03F04T03P01:** acceder con una membresía activa y comprobar que la interfaz muestra correctamente su vigencia
- **R03F04T03P02:** acceder con una membresía expirada y comprobar que la interfaz muestra que ya no se encuentra activa
- **R03F04T03P03:** acceder con una solicitud pendiente y comprobar que la interfaz diferencia dicha solicitud de una membresía ya activa

---

#### R03F05 · Aplicación de los efectos de la membresía

El sistema debe utilizar el estado de vigencia de la membresía para determinar si están disponibles las funcionalidades reservadas a miembros activos.

Mientras la membresía permanezca activa, el usuario podrá cumplir la condición de acceso a:

- asignación mensual de créditos
- salidas organizadas por CafeRacer
- eventos o actividades exclusivos para miembros
- descarga de archivos GPX exclusivos

La lógica específica de cada una de estas funcionalidades se desarrollará en sus respectivos requisitos.

Cuando la membresía expire, el usuario deberá conservar:

- su cuenta
- sus datos personales
- su historial
- sus reservas anteriores
- su saldo de créditos

##### R03F05T01 · Proporcionar el estado de membresía a las funcionalidades dependientes

Implementar un mecanismo reutilizable que permita al resto de funcionalidades determinar si el usuario dispone de una membresía activa.

El control de autorización correspondiente se integrará con `R02 · Autenticación, autorización y permisos`.

- **R03F05T01P01:** consultar el estado de una membresía activa desde una funcionalidad dependiente y comprobar que se identifica correctamente
- **R03F05T01P02:** realizar la misma comprobación con una membresía expirada y comprobar que se identifica como no activa
- **R03F05T01P03:** comprobar que disponer de una solicitud pendiente no satisface una condición que requiera membresía activa

##### R03F05T02 · Conservar los datos al expirar la membresía

Implementar el comportamiento necesario para que la expiración de una membresía no elimine ni modifique indebidamente la información que debe conservar el usuario.

- **R03F05T02P01:** dejar expirar una membresía y comprobar que la cuenta continúa activa
- **R03F05T02P02:** comprobar que los datos personales del usuario se conservan
- **R03F05T02P03:** comprobar que el historial anterior permanece disponible
- **R03F05T02P04:** comprobar que el saldo de créditos acumulado no se elimina ni se reinicia
- **R03F05T02P05:** comprobar que las reservas anteriores se conservan

---

### R04 · Sistema de créditos

**Requisito:** CafeRacer debe disponer de un sistema interno de créditos que permita mantener saldos de usuarios y establecimientos, registrar sus movimientos y utilizar los créditos en los servicios autorizados de la plataforma.

**Ámbito confirmado:** Este requisito comprende:

- saldo de créditos para usuarios registrados
- historial de movimientos
- asignación de créditos por membresía calculada proporcionalmente por mes natural
- ajustes administrativos positivos y negativos sobre saldos de usuarios y establecimientos
- saldo promocional propio de cada establecimiento
- transferencia de créditos promocionales desde un establecimiento a un usuario registrado
- consumo de créditos en servicios autorizados
- devolución de créditos cuando corresponda por una cancelación válida
- conservación de créditos cuando una membresía expire
- control para impedir saldos negativos
- registro del origen, destino, cantidad, tipo y motivo de los movimientos

Los créditos no representan dinero real ni podrán convertirse en dinero.

Disponer de saldo suficiente no concederá por sí mismo acceso a un servicio si no se cumplen además las condiciones de autorización correspondientes.

Quedan fuera del alcance inicial la compra directa de créditos, las transferencias entre usuarios, la caducidad de créditos y la generación automática de créditos mediante TPV u otros sistemas externos.

#### R04F01 · Saldos e historial de créditos

El sistema debe mantener un saldo de créditos para cada usuario registrado y un saldo promocional para cada establecimiento CafeRacer. Saldos, movimientos y costes en créditos son enteros; las cantidades fraccionarias introducidas en operaciones se rechazan, sin confundirlas con el redondeo del cálculo proporcional automático.

Todo cambio en un saldo deberá producirse mediante una operación de créditos registrada. Los saldos no podrán modificarse mediante la edición o eliminación de movimientos históricos.

Los créditos no utilizados no caducarán y la expiración de una membresía no deberá eliminar ni bloquear el saldo acumulado.

##### R04F01T01 · Representar los saldos y movimientos de créditos

Implementar la persistencia necesaria para mantener los saldos de usuarios y establecimientos y registrar los movimientos que los modifican.

Cada movimiento conservará siempre la fecha y hora, cantidad y saldo resultante; el resto de la información se conserva cuando corresponda:

- fecha y hora
- tipo de operación
- cantidad
- origen
- destino
- motivo o concepto
- comentario cuando la operación lo requiera
- saldo resultante
- relación con el recurso u operación que haya originado el movimiento cuando exista

La representación lógica se recoge en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); las cuentas, saldos y movimientos cuentan con persistencia y consultas implementadas localmente, según el [seguimiento](#5-seguimiento-de-implementación).

- **R04F01T01P01:** comprobar que un usuario registrado puede disponer de un saldo de créditos
- **R04F01T01P02:** comprobar que un establecimiento puede disponer de un saldo promocional independiente
- **R04F01T01P03:** registrar un movimiento y comprobar que conserva la información necesaria para reconstruir la operación
- **R04F01T01P04:** comprobar que los movimientos de usuarios y establecimientos pueden distinguirse correctamente
- **R04F01T01P05:** comprobar que todo movimiento conserva obligatoriamente el saldo resultante de su cuenta, también en transferencias, ajustes, consumos y devoluciones

##### R04F01T02 · Implementar la consulta del saldo y movimientos propios

Implementar en el backend las operaciones que permitan a un usuario registrado consultar su saldo actual y su historial de movimientos.

El usuario únicamente podrá consultar la información correspondiente a su propia cuenta.

- **R04F01T02P01:** consultar el saldo propio y comprobar que coincide con los movimientos registrados
- **R04F01T02P02:** consultar el historial propio y comprobar que se recuperan sus movimientos
- **R04F01T02P03:** intentar consultar el saldo o movimientos privados de otro usuario y comprobar que el acceso es rechazado

##### R04F01T03 · Implementar la interfaz de créditos del usuario

Crear la interfaz privada que permita consultar el saldo disponible y el historial de movimientos.

Cada movimiento deberá mostrar la información necesaria para que el usuario pueda identificar su naturaleza y efecto sobre el saldo.

- **R04F01T03P01:** consultar desde la interfaz el saldo de un usuario y comprobar que se muestra correctamente
- **R04F01T03P02:** comprobar que el historial presenta los movimientos asociados a la cuenta autenticada
- **R04F01T03P03:** realizar una operación que modifique el saldo y comprobar que la interfaz refleja el nuevo saldo y movimiento

---

#### R04F02 · Asignación de créditos por membresía

Los usuarios con una membresía activa recibirán una cantidad de créditos definida para cada mes natural.

La cantidad base es de 1.200 créditos enteros por mes natural completamente cubierto.

La asignación deberá ser proporcional al número de días del mes natural durante los que la membresía se encuentre activa.

La cantidad correspondiente a un mes se calculará a partir de:

- la cantidad base mensual de créditos
- el número total de días del mes
- los días de ese mes cubiertos por una membresía activa

Si la membresía cubre el mes natural completo, corresponderá la asignación mensual completa.

Si solo cubre una parte del mes, corresponderá la parte proporcional.

Las asignaciones proporcionales se redondean al entero más cercano, con los medios hacia arriba. Para cada usuario y mes se calcula el total correspondiente a los días cubiertos y se resta lo ya asignado, generando únicamente una diferencia positiva. No se suman prorrateos redondeados de forma independiente que alteren el total mensual.

##### R04F02T01 · Calcular la asignación correspondiente a un mes natural

Implementar la lógica que determine la cantidad de créditos correspondiente a un usuario para un mes natural según los días durante los que disponga de una membresía activa.

El cálculo deberá tener en cuenta las fechas de inicio y finalización de la membresía.

- **R04F02T01P01:** utilizar una membresía activa durante todo un mes y comprobar que corresponde la asignación mensual completa
- **R04F02T01P02:** utilizar una membresía que comience durante el mes y comprobar que la asignación se calcula únicamente sobre los días cubiertos
- **R04F02T01P03:** utilizar una membresía con fin exclusivo el primer día del mes siguiente y comprobar que ese día no se incluye en la cobertura del mes anterior
- **R04F02T01P04:** comprobar el cálculo en meses con diferente número de días
- **R04F02T01P05:** cubrir un mes completo y comprobar exactamente 1.200 créditos enteros; cubrir los 16 días desde el 16/10/2026 y comprobar 619 créditos

##### R04F02T02 · Realizar la primera asignación al activar una membresía

Cuando el administrador confirme una primera activación, implementar la generación inmediata de los créditos correspondientes a los días cubiertos desde el inicio de la membresía hasta el final del mes natural.

La operación deberá registrarse como una asignación por membresía.

- **R04F02T02P01:** activar una membresía el primer día del mes y comprobar que se genera la asignación mensual completa
- **R04F02T02P02:** activar una membresía durante el mes y comprobar que se genera únicamente la cantidad proporcional correspondiente
- **R04F02T02P03:** comprobar que la asignación incrementa el saldo del usuario
- **R04F02T02P04:** comprobar que se registra un movimiento identificable como asignación por membresía

##### R04F02T03 · Implementar la asignación periódica al inicio de cada mes

Implementar el proceso que, al comenzar un mes natural, determine los días de dicho mes que están cubiertos por la membresía vigente y genere la asignación correspondiente.

Si en ese momento la membresía cubre el mes completo, se asignará la cantidad mensual completa.

El día de fin exclusivo no aporta cobertura. Si el periodo termina el primer día del mes que comienza, no corresponde una asignación para ese nuevo mes.

- **R04F02T03P01:** comenzar un mes con una membresía que cubra todo el periodo y comprobar que se genera la asignación completa
- **R04F02T03P02:** comenzar un mes en la fecha de fin exclusivo de una membresía y comprobar que no se asignan créditos por el periodo terminado
- **R04F02T03P03:** comenzar un mes sin una membresía activa y comprobar que no se genera una asignación
- **R04F02T03P04:** comprobar que ejecutar nuevamente el proceso para el mismo usuario y periodo no duplica una asignación ya realizada

##### R04F02T04 · Ajustar la asignación cuando una renovación amplíe la cobertura del mes

Implementar la lógica necesaria para que una renovación confirmada durante un mes pueda completar la asignación correspondiente cuando amplíe los días de membresía activa de ese mismo mes.

El sistema deberá calcular la diferencia entre los créditos que corresponden con la nueva cobertura y los que ya hayan sido asignados para ese mes.

Únicamente deberá generarse la diferencia positiva pendiente.

Esta operación deberá quedar registrada como parte de la asignación de créditos por membresía.

- **R04F02T04P01:** haber recibido una asignación parcial y renovar posteriormente de forma que la membresía cubra todo el mes, comprobando que se asigna únicamente la diferencia pendiente
- **R04F02T04P02:** renovar una membresía sin ampliar los días cubiertos del mes actual y comprobar que no se generan créditos adicionales para dicho mes
- **R04F02T04P03:** comprobar que la suma de las asignaciones realizadas para un mismo mes coincide con la cantidad que corresponde a los días finalmente cubiertos
- **R04F02T04P04:** comprobar que una renovación no provoca una asignación duplicada del mismo periodo
- **R04F02T04P05:** comprobar que el nuevo abono es la diferencia entre el total proporcional redondeado y lo ya abonado, y que el acumulado coincide con la cobertura sin sumar redondeos independientes
- **R04F02T04P06:** ejecutar concurrentemente dos procesamientos de ampliación para el mismo usuario y mes y comprobar que la diferencia se concede una sola vez

##### R04F02T05 · Gestionar una reactivación dentro de un mes ya iniciado

Cuando una membresía expirada vuelva a activarse mediante una renovación confirmada, implementar la asignación correspondiente a los nuevos días cubiertos del mes natural.

Se conservan el saldo y los movimientos anteriores. La asignación del mes reactivado considera exclusivamente los días cubiertos desde la confirmación y descuenta cualquier asignación ya registrada para ese usuario y mes.

- **R04F02T05P01:** dejar caducar una membresía el día 1 y reactivarla durante ese mes, comprobando que se asignan créditos únicamente desde el día de confirmación
- **R04F02T05P02:** comprobar que los créditos recibidos anteriormente durante ese mes no se eliminan ni se vuelven a generar
- **R04F02T05P03:** comprobar que la asignación total del mes corresponde al conjunto de días en los que existió una membresía activa

---

#### R04F03 · Ajustes administrativos sobre créditos de usuarios

El administrador general debe poder incrementar o reducir de forma controlada el saldo de un usuario registrado.

El incremento y la reducción se implementarán como operaciones distintas para evitar ambigüedades en la gestión.

Cada ajuste deberá requerir:

- una cantidad positiva introducida para la operación
- la selección de un tipo de motivo entre los disponibles
- un comentario obligatorio
- una confirmación explícita antes de ejecutar el movimiento

La reducción nunca podrá provocar un saldo inferior a cero.

Un movimiento confirmado no podrá editarse ni eliminarse posteriormente.

Si se detecta un error después de confirmar la operación, deberá realizarse un nuevo movimiento compensatorio.

##### R04F03T01 · Implementar el incremento administrativo de créditos de un usuario

Implementar en el backend una operación que permita al administrador general añadir una cantidad de créditos al saldo de un usuario.

La cantidad introducida deberá ser entera y superior a cero.

La operación deberá registrar el tipo de motivo y el comentario obligatorio proporcionados por el administrador.

- **R04F03T01P01:** incrementar el saldo de un usuario y comprobar que se añade la cantidad indicada
- **R04F03T01P02:** comprobar que el movimiento registra el administrador que realiza la operación, la cantidad, el tipo de motivo y el comentario
- **R04F03T01P03:** intentar realizar el incremento sin seleccionar un tipo de motivo y comprobar que la operación es rechazada
- **R04F03T01P04:** intentar realizar el incremento sin comentario y comprobar que la operación es rechazada
- **R04F03T01P05:** intentar utilizar una cantidad fraccionaria, igual o inferior a cero y comprobar que la operación es rechazada
- **R04F03T01P06:** intentar realizar la operación con un usuario sin permisos de administrador general y comprobar que es rechazada

##### R04F03T02 · Implementar la reducción administrativa de créditos de un usuario

Implementar en el backend una operación independiente que permita al administrador general restar créditos del saldo de un usuario.

La cantidad indicada deberá ser entera y positiva y representar los créditos que se desean retirar.

La operación deberá rechazarse cuando su aplicación provocase un saldo negativo.

- **R04F03T02P01:** reducir el saldo de un usuario y comprobar que se descuenta la cantidad indicada
- **R04F03T02P02:** intentar retirar una cantidad superior al saldo disponible y comprobar que la operación es rechazada
- **R04F03T02P03:** comprobar que el saldo nunca queda por debajo de cero
- **R04F03T02P04:** intentar realizar la reducción sin tipo de motivo o sin comentario y comprobar que la operación es rechazada
- **R04F03T02P05:** comprobar que el movimiento queda registrado sin modificar movimientos anteriores

##### R04F03T03 · Implementar la confirmación de ajustes administrativos sobre usuarios

Crear en la interfaz administrativa acciones diferenciadas para añadir y retirar créditos.

Antes de enviar definitivamente cualquiera de las operaciones, la interfaz deberá mostrar una confirmación con, al menos:

- usuario afectado
- tipo de operación
- cantidad
- tipo de motivo
- comentario

- **R04F03T03P01:** preparar un incremento y comprobar que se solicita confirmación antes de ejecutarlo
- **R04F03T03P02:** preparar una reducción y comprobar que se solicita confirmación antes de ejecutarla
- **R04F03T03P03:** cancelar la confirmación y comprobar que no se genera ningún movimiento
- **R04F03T03P04:** confirmar la operación y comprobar que se genera un único movimiento

##### R04F03T04 · Corregir ajustes mediante movimientos compensatorios

Permitir que un error administrativo se corrija mediante una nueva operación de signo contrario sin modificar ni eliminar el movimiento original.

El nuevo movimiento deberá aplicar las mismas reglas de motivo, comentario y confirmación que cualquier otro ajuste administrativo.

- **R04F03T04P01:** realizar un incremento erróneo y corregirlo mediante una reducción posterior, comprobando que ambos movimientos permanecen en el historial
- **R04F03T04P02:** realizar una reducción errónea y corregirla mediante un incremento posterior, comprobando que ambos movimientos permanecen registrados
- **R04F03T04P03:** comprobar que el movimiento original no puede editarse ni eliminarse como mecanismo de corrección

---

#### R04F04 · Créditos promocionales de establecimientos

Cada establecimiento CafeRacer debe disponer de un saldo de créditos promocionales independiente.

El administrador general podrá incrementar o reducir este saldo mediante operaciones administrativas diferenciadas.

Estas operaciones deberán aplicar las mismas reglas de control utilizadas en los ajustes administrativos sobre usuarios:

- cantidad positiva
- tipo de motivo seleccionado
- comentario obligatorio
- confirmación previa
- conservación permanente del movimiento original

Una reducción no podrá provocar un saldo promocional negativo.

##### R04F04T01 · Implementar el incremento administrativo del saldo de un establecimiento

Implementar en el backend una operación que permita al administrador general añadir créditos promocionales a un establecimiento.

- **R04F04T01P01:** incrementar el saldo promocional y comprobar que la cantidad indicada queda disponible
- **R04F04T01P02:** comprobar que el movimiento conserva el tipo de motivo y comentario
- **R04F04T01P03:** intentar realizar la operación sin los datos obligatorios y comprobar que es rechazada
- **R04F04T01P04:** intentar realizar la operación sin permisos de administrador general y comprobar que es rechazada

##### R04F04T02 · Implementar la reducción administrativa del saldo de un establecimiento

Implementar una operación independiente que permita al administrador general retirar créditos promocionales de un establecimiento.

La cantidad indicada deberá ser entera y positiva y la reducción se rechazará si supera el saldo disponible.

- **R04F04T02P01:** reducir el saldo promocional y comprobar que se descuenta la cantidad indicada
- **R04F04T02P02:** intentar retirar más créditos de los disponibles y comprobar que la operación es rechazada
- **R04F04T02P03:** comprobar que el saldo promocional nunca queda por debajo de cero
- **R04F04T02P04:** comprobar que la reducción se conserva como un nuevo movimiento independiente

##### R04F04T03 · Implementar la interfaz administrativa de ajustes de establecimientos

Crear acciones diferenciadas para añadir y retirar créditos de un establecimiento.

La interfaz deberá solicitar tipo de motivo y comentario y mostrar una confirmación antes de ejecutar el ajuste.

- **R04F04T03P01:** preparar un incremento y comprobar que se solicita confirmación
- **R04F04T03P02:** preparar una reducción y comprobar que se solicita confirmación
- **R04F04T03P03:** cancelar la confirmación y comprobar que el saldo permanece sin cambios
- **R04F04T03P04:** confirmar el ajuste y comprobar que se genera el movimiento correspondiente

##### R04F04T04 · Consultar el saldo y movimientos promocionales

Implementar las operaciones necesarias para consultar el saldo y el historial de créditos de los establecimientos.

El administrador general podrá consultar cualquier establecimiento.

Un gestor únicamente podrá consultar el saldo y los movimientos del establecimiento que tenga asignado.

- **R04F04T04P01:** consultar como administrador el saldo y movimientos de un establecimiento
- **R04F04T04P02:** consultar como gestor los créditos promocionales de su propio establecimiento
- **R04F04T04P03:** intentar como gestor consultar el saldo promocional de otro establecimiento y comprobar que el acceso es rechazado

---

#### R04F05 · Transferencia de créditos promocionales a usuarios

El gestor de un establecimiento debe poder transferir créditos desde el saldo promocional de su establecimiento al saldo de cualquier usuario registrado como recompensa.

La transferencia no requerirá que el usuario beneficiario disponga de una membresía activa.

La cantidad transferida deberá ser positiva, no podrá superar el saldo disponible del establecimiento y deberá incluir un motivo o concepto.

El gestor no podrá crear créditos durante esta operación ni utilizar créditos pertenecientes a otro establecimiento.

##### R04F05T01 · Implementar la transferencia promocional

Implementar en el backend una operación que retire créditos del saldo promocional del establecimiento y añada la misma cantidad al saldo del usuario beneficiario.

Ambas modificaciones y sus movimientos contrapuestos deberán formar parte de una única transacción, asociados mediante un identificador común de operación. Cada movimiento conservará su saldo resultante y no podrá completarse únicamente uno de los dos cambios.

- **R04F05T01P01:** transferir créditos a un usuario registrado y comprobar que disminuye el saldo del establecimiento y aumenta en la misma cantidad el saldo del usuario
- **R04F05T01P02:** realizar una transferencia a un usuario sin membresía activa y comprobar que la operación es válida
- **R04F05T01P03:** intentar transferir una cantidad superior al saldo del establecimiento y comprobar que la operación es rechazada
- **R04F05T01P04:** intentar transferir una cantidad fraccionaria, igual o inferior a cero y comprobar que la operación es rechazada
- **R04F05T01P05:** intentar realizar la transferencia sin indicar un motivo o concepto y comprobar que es rechazada
- **R04F05T01P06:** comprobar que cargo y abono comparten identificador de operación y conservan sus respectivos saldos resultantes; provocar un fallo intermedio y comprobar reversión completa

##### R04F05T02 · Aplicar la restricción del gestor por establecimiento

Integrar la transferencia promocional con las reglas de autorización de `R02 · Autenticación, autorización y permisos`.

El gestor únicamente podrá utilizar el saldo promocional del establecimiento que tenga asignado.

- **R04F05T02P01:** transferir como gestor créditos pertenecientes a su establecimiento y comprobar que la operación es autorizada
- **R04F05T02P02:** intentar utilizar créditos de otro establecimiento y comprobar que la operación es rechazada
- **R04F05T02P03:** modificar manualmente el identificador del establecimiento en la petición y comprobar que no se supera la restricción

##### R04F05T03 · Implementar la interfaz de recompensas promocionales

Crear la interfaz que permita al gestor identificar a un usuario registrado, indicar la cantidad de créditos y registrar el motivo de la recompensa.

La interfaz deberá mostrar el saldo promocional disponible del establecimiento gestionado.

- **R04F05T03P01:** realizar una recompensa desde la interfaz y comprobar que la transferencia se completa correctamente
- **R04F05T03P02:** intentar indicar una cantidad superior al saldo disponible y comprobar que la operación no puede completarse
- **R04F05T03P03:** comprobar que el gestor únicamente dispone de las opciones correspondientes a su establecimiento

---

#### R04F06 · Consumo de créditos

El sistema debe permitir consumir créditos cuando un usuario realice una operación autorizada con un coste asociado.

Dentro del alcance inicial, el consumo podrá producirse en reservas de:

- aparcamiento
- eventos
- salidas organizadas

El saldo suficiente no deberá conceder por sí mismo permiso para utilizar un recurso.

Las reglas de autenticación, membresía, disponibilidad, capacidad y demás condiciones de la reserva deberán comprobarse antes de realizar el consumo.

La lógica que determina si una reserva puede confirmarse se desarrollará en `R10 · Sistema de reservas`.

##### R04F06T01 · Implementar el débito de créditos por una operación autorizada

Implementar una operación reutilizable que descuente del saldo del usuario el coste en créditos correspondiente a una operación previamente autorizada.

El débito deberá registrar el recurso u operación que lo origina.

- **R04F06T01P01:** realizar una operación autorizada con saldo suficiente y comprobar que se descuenta el coste correspondiente
- **R04F06T01P02:** comprobar que el movimiento queda asociado a la operación que produjo el consumo
- **R04F06T01P03:** intentar consumir una cantidad superior al saldo disponible y comprobar que la operación es rechazada
- **R04F06T01P04:** comprobar que el saldo nunca queda por debajo de cero

##### R04F06T02 · Mantener la consistencia entre la operación y el consumo de créditos

Integrar el consumo de créditos de forma que la operación principal y el movimiento económico interno no queden en estados incompatibles.

Una reserva que requiera créditos no deberá quedar confirmada si el débito correspondiente no puede completarse.

Del mismo modo, no deberá descontarse el saldo si la operación principal finalmente no se confirma.

- **R04F06T02P01:** provocar un fallo antes de confirmar una reserva y comprobar que no se descuentan créditos
- **R04F06T02P02:** provocar un fallo en el débito y comprobar que la reserva no queda confirmada
- **R04F06T02P03:** completar correctamente la operación y comprobar que existe tanto la reserva como su movimiento de consumo asociado

---

#### R04F07 · Devolución de créditos

Cuando una reserva que haya consumido créditos sea cancelada en condiciones que den derecho a devolución, el sistema deberá reintegrar al usuario los créditos efectivamente consumidos por dicha reserva.

La devolución deberá basarse en el movimiento original y no en el coste actual que pudiera tener el recurso.

La determinación de cuándo una cancelación da derecho a devolución se desarrollará en `R10 · Sistema de reservas`.

##### R04F07T01 · Implementar la devolución asociada a una cancelación

Implementar una operación que genere un nuevo movimiento de devolución y añada al saldo del usuario los créditos consumidos por la reserva correspondiente.

El movimiento de consumo original deberá conservarse.

- **R04F07T01P01:** cancelar una reserva con derecho a devolución y comprobar que se reintegra la cantidad originalmente consumida
- **R04F07T01P02:** comprobar que el movimiento de consumo original permanece en el historial
- **R04F07T01P03:** comprobar que se crea un movimiento independiente de devolución vinculado a la reserva
- **R04F07T01P04:** cancelar una reserva con derecho a devolución y, cuando el recurso ya no tenga reservas confirmadas, modificar su coste en créditos. Comprobar que el movimiento de devolución conserva el importe originalmente consumido, sin alterarse por el cambio posterior

##### R04F07T02 · Impedir devoluciones duplicadas

Implementar las comprobaciones necesarias para que una misma operación de consumo no pueda ser devuelta más de una vez.

- **R04F07T02P01:** procesar una devolución válida y comprobar que incrementa el saldo una única vez
- **R04F07T02P02:** intentar procesar nuevamente la devolución de la misma reserva y comprobar que no se genera un segundo reintegro

##### R04F07T03 · Mantener la consistencia entre cancelación y devolución

Integrar la devolución con el proceso de cancelación correspondiente de forma que el estado de la reserva y los movimientos de créditos permanezcan coherentes.

- **R04F07T03P01:** completar una cancelación con devolución y comprobar que se conserva tanto el nuevo estado de la reserva como el movimiento de reintegro
- **R04F07T03P02:** comprobar que una cancelación que no dé derecho a devolución no genera un movimiento de reintegro

---

#### R04F08 · Integridad y trazabilidad de los movimientos de créditos

El sistema debe conservar de forma permanente el historial necesario para reconstruir las modificaciones producidas sobre los saldos.

Los movimientos confirmados no deberán editarse ni eliminarse como mecanismo ordinario de gestión o corrección.

Cualquier corrección deberá representarse mediante un movimiento adicional que conserve la evolución completa del saldo.

##### R04F08T01 · Impedir la modificación destructiva del historial

Implementar la gestión de movimientos de forma que las operaciones confirmadas no puedan editarse o eliminarse mediante las funcionalidades normales de la aplicación.

- **R04F08T01P01:** registrar un movimiento y comprobar que no existe una operación ordinaria para modificar su cantidad
- **R04F08T01P02:** registrar un movimiento y comprobar que no puede eliminarse para alterar el historial
- **R04F08T01P03:** realizar una corrección y comprobar que aparece como un nuevo movimiento independiente

##### R04F08T02 · Garantizar la consistencia de los saldos

Implementar las operaciones que modifican créditos de forma que la validación del saldo y su modificación se ejecuten de manera consistente.

Dos operaciones concurrentes no deberán permitir consumir o retirar una cantidad de créditos superior a la realmente disponible.

- **R04F08T02P01:** intentar realizar una operación que produciría saldo negativo y comprobar que es rechazada
- **R04F08T02P02:** ejecutar operaciones concurrentes sobre un saldo limitado y comprobar que no se permite consumir más créditos de los disponibles
- **R04F08T02P03:** comprobar que el saldo final es coherente con los movimientos confirmados

##### R04F08T03 · Evitar la duplicación de operaciones automáticas

Implementar mecanismos que permitan identificar las operaciones automáticas ya procesadas para impedir que una repetición técnica genere movimientos duplicados.

Esta protección deberá aplicarse, como mínimo, a:

- asignaciones por membresía
- consumos asociados a una misma operación
- devoluciones asociadas a una misma operación

- **R04F08T03P01:** repetir el procesamiento de una asignación mensual ya realizada y comprobar que no se duplica
- **R04F08T03P02:** repetir el procesamiento del consumo correspondiente a una misma reserva y comprobar que no se genera un segundo débito
- **R04F08T03P03:** repetir una devolución ya realizada y comprobar que no se genera un segundo reintegro

---

### R05 · Franquicia y establecimientos

**Implementación parcial:** el [cierre local de I03.1](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad) en `67fb446` acredita R05F01 (portada estática IF-01) y R05F06 (proximidad opcional de IF-02 sobre el listado activo existente). La [trazabilidad](#5-seguimiento-de-implementación) distingue pruebas React y cálculo de la integración real local; no completa gestión, imágenes ni el conjunto de R05.

**Requisito:** CafeRacer debe permitir consultar públicamente la información de la franquicia y sus establecimientos y proporcionar a los perfiles autorizados las herramientas necesarias para administrar la información correspondiente a cada local.

**Ámbito confirmado:** Este requisito comprende:

- información general sobre CafeRacer
- listado de establecimientos
- ficha individual de cada establecimiento
- ubicación
- horarios
- información de contacto
- catálogo común de tipos de servicio y servicios concretos de cada establecimiento
- imágenes
- avisos e información operativa
- gestión de la información estructural por parte del administrador general
- gestión de la información operativa por parte del gestor del establecimiento
- restricción de cada gestor al establecimiento que tenga asignado
- configuración estructural de servicios por parte del administrador general
- utilización opcional de la geolocalización del usuario para identificar el establecimiento CafeRacer más cercano
- desactivación y reactivación de establecimientos por el administrador general
- bloqueo de la desactivación cuando existan reservas futuras confirmadas
- exclusión de establecimientos inactivos del catálogo público y de la búsqueda por proximidad
- conservación de los datos y del historial de los establecimientos desactivados

El gestor no podrá modificar información estructural o corporativa como el nombre comercial, la descripción general, la dirección, la identidad del establecimiento o su configuración global.

La geolocalización requerirá autorización del usuario y no deberá utilizarse para mantener un historial de posiciones.

Los establecimientos ficticios utilizados como datos de demostración no constituyen requisitos independientes.

#### R05F01 · Información pública de la franquicia

El sistema debe ofrecer información general sobre CafeRacer y su concepto de franquicia de temática motera.

Dentro del alcance inicial, esta información será contenido estático definido en la aplicación.

No será necesario desarrollar un sistema de gestión de contenidos para modificarla desde una interfaz administrativa.

##### R05F01T01 · Implementar la presentación de la franquicia

Crear las páginas o secciones públicas necesarias para presentar CafeRacer, su identidad y el concepto general de sus establecimientos.

La información deberá ser accesible sin autenticación.

- **R05F01T01P01:** acceder a la información general de CafeRacer sin iniciar sesión y comprobar que se muestra correctamente
- **R05F01T01P02:** comprobar que la navegación pública permite acceder a las secciones informativas previstas
- **R05F01T01P03:** comprobar que la consulta de esta información no requiere disponer de una cuenta registrada

---

#### R05F02 · Consulta pública de establecimientos

El sistema debe permitir consultar los establecimientos activos de CafeRacer mediante un listado público y una ficha individual para cada establecimiento.

La información disponible incluirá, cuando corresponda:

- nombre comercial
- descripción
- dirección y ubicación
- horarios
- información de contacto
- servicios
- imágenes
- avisos e información operativa

Existirá un catálogo común de tipos de servicio. Cada establecimiento podrá tener servicios concretos clasificados por esos tipos. Cada servicio concreto podrá disponer de nombre propio, descripción y disponibilidad operativa. Su información se integrará en la ficha pública del establecimiento.

No se desarrollarán fichas independientes por servicio, reservas, pagos ni módulos específicos para servicios adicionales, ni una administración independiente de los tipos. La disponibilidad informativa de los servicios no sustituirá los bloques de aparcamiento de R09.

Los establecimientos inactivos no deberán aparecer en el catálogo público.

##### R05F02T01 · Representar la información de establecimientos

Implementar la persistencia necesaria para almacenar la información de los establecimientos CafeRacer.

El modelo deberá permitir distinguir entre:

- información estructural o corporativa
- información operativa
- tipos de servicio del catálogo común y servicios concretos asociados a cada establecimiento
- imágenes
- estado activo o inactivo

Cada establecimiento deberá disponer de la información de ubicación necesaria para identificarlo y utilizar posteriormente la funcionalidad de geolocalización.

La representación relacional de estos datos está definida en el apartado 4 del [modelo de datos](05_modelo_de_datos.md), conforme a D06, y materializada físicamente en I00.2. Las pruebas de persistencia y consulta pública de I01.5 se registran en la [bitácora](10_bitacora_de_desarrollo.md#i015--integración-y-pruebas-del-recorrido-público), con la cobertura parcial de imágenes delimitada por API-47; no se declara completo R05F02.

- **R05F02T01P01:** almacenar un establecimiento y comprobar que se conservan sus datos principales
- **R05F02T01P02:** comprobar que pueden registrarse distintos horarios e imágenes y servicios concretos de un mismo tipo para diferentes establecimientos, conservando sus nombres, descripciones y disponibilidades
- **R05F02T01P03:** comprobar que puede conocerse el estado activo o inactivo de cada establecimiento
- **R05F02T01P04:** comprobar que cada establecimiento puede disponer de coordenadas geográficas asociadas

##### R05F02T02 · Implementar la consulta pública de establecimientos activos

Implementar en el backend las operaciones necesarias para obtener el listado de establecimientos activos y la información pública de cada uno.

Las consultas públicas deberán excluir los establecimientos inactivos.

La consulta administrativa de establecimientos inactivos se contemplará de forma independiente.

- **R05F02T02P01:** consultar el listado público y comprobar que devuelve los establecimientos activos
- **R05F02T02P02:** consultar un establecimiento activo y comprobar que se recupera correctamente su información pública
- **R05F02T02P03:** desactivar un establecimiento y comprobar que deja de aparecer en el listado público
- **R05F02T02P04:** intentar consultar desde la API pública la ficha de un establecimiento inactivo y comprobar que no se ofrece como establecimiento disponible

##### R05F02T03 · Implementar el listado y las fichas públicas

Crear las interfaces públicas necesarias para presentar el listado de establecimientos y sus fichas individuales.

El listado deberá permitir acceder a la información detallada de cada establecimiento activo.

- **R05F02T03P01:** acceder al listado público y comprobar que se muestran los establecimientos activos
- **R05F02T03P02:** seleccionar un establecimiento y comprobar que se presenta su información correspondiente
- **R05F02T03P03:** comprobar que los horarios, imágenes y datos de contacto se muestran correctamente y que los nombres, descripciones y disponibilidades de los servicios concretos se integran en la ficha del establecimiento, sin fichas independientes
- **R05F02T03P04:** comprobar que un establecimiento inactivo no se presenta como disponible en la navegación pública

---

#### R05F03 · Administración general de establecimientos

**Estado:** IMPLEMENTADA Y VERIFICADA LOCALMENTE EN I03.5; revisión global y despliegue pendientes. La relación de tareas y pruebas efectivamente acreditadas se recoge en [seguimiento](#5-seguimiento-de-implementación).

El sistema debe permitir que el administrador general cree establecimientos y modifique su información estructural y operativa.

La información estructural comprende los datos que identifican y configuran globalmente un establecimiento, como:

- nombre comercial
- descripción general
- dirección
- coordenadas geográficas
- identidad y configuración general
- configuración de los servicios concretos asociados: tipo, nombre propio y descripción

La configuración utilizará el catálogo común de tipos de servicio y no requerirá una administración independiente de dicho catálogo.

El administrador general también podrá modificar los datos operativos que correspondan.

La eliminación física de establecimientos no formará parte del alcance inicial. Para retirarlos de la actividad pública se utilizará el mecanismo de desactivación.

##### R05F03T01 · Implementar la creación administrativa de establecimientos

Implementar en el backend una operación que permita al administrador general registrar un nuevo establecimiento.

La operación deberá validar la información obligatoria definida para su creación.

No permitirá crear establecimientos desde perfiles sin permisos administrativos suficientes.

- **R05F03T01P01:** crear un establecimiento como administrador general y comprobar que queda registrado
- **R05F03T01P02:** comprobar que se conservan correctamente los datos estructurales proporcionados
- **R05F03T01P03:** intentar crear un establecimiento sin completar información obligatoria y comprobar que se rechaza la operación
- **R05F03T01P04:** intentar crear un establecimiento como gestor y comprobar que la operación es rechazada
- **R05F03T01P05:** intentar crear un establecimiento como usuario registrado sin rol administrativo y comprobar que la operación es rechazada

##### R05F03T02 · Implementar la modificación administrativa de establecimientos

Implementar en el backend las operaciones necesarias para que el administrador general modifique los datos estructurales y operativos de cualquier establecimiento.

Las modificaciones deberán conservar la identidad del establecimiento y sus relaciones con otros recursos.

- **R05F03T02P01:** modificar el nombre o descripción de un establecimiento y comprobar que los cambios quedan registrados
- **R05F03T02P02:** modificar su dirección o coordenadas y comprobar que se actualizan correctamente
- **R05F03T02P03:** modificar como administrador general el tipo, nombre propio o descripción de un servicio concreto del establecimiento y comprobar que se conserva la configuración
- **R05F03T02P04:** modificar información operativa como horarios o contacto y comprobar que se actualiza
- **R05F03T02P05:** intentar realizar estas modificaciones sin autorización de administrador general y comprobar que se aplican las restricciones correspondientes

##### R05F03T03 · Implementar la interfaz administrativa de establecimientos

Crear una interfaz que permita al administrador general consultar los establecimientos registrados, crear nuevos establecimientos y modificar su información.

La consulta administrativa deberá incluir tanto establecimientos activos como inactivos.

- **R05F03T03P01:** acceder como administrador general y comprobar que se muestra el listado administrativo de establecimientos
- **R05F03T03P02:** crear un establecimiento desde la interfaz y comprobar que queda registrado
- **R05F03T03P03:** modificar información estructural y operativa desde la interfaz y comprobar que los cambios se conservan
- **R05F03T03P04:** comprobar que se pueden consultar administrativamente los establecimientos inactivos

---

#### R05F04 · Gestión operativa del establecimiento

**Estado:** PARCIALMENTE IMPLEMENTADA Y VERIFICADA LOCALMENTE EN I03.5; la gestión de imágenes se incorporó en I06.1. Véase [seguimiento](#5-seguimiento-de-implementación).

El sistema debe permitir que un gestor modifique únicamente la información operativa del establecimiento que tenga asignado.

Entre los datos operativos que podrá gestionar se encuentran:

- horarios
- información de contacto
- imágenes
- disponibilidad operativa de los servicios existentes
- avisos
- información relacionada con el funcionamiento habitual del establecimiento

El gestor no podrá modificar el nombre comercial, la descripción general, la dirección, las coordenadas, la identidad ni la configuración estructural del establecimiento o de sus servicios asociados. La disponibilidad informativa de los servicios no sustituirá la gestión de bloques de aparcamiento de R09.

Tampoco podrá modificar información de establecimientos distintos al que tenga asignado.

##### R05F04T01 · Implementar la modificación de información operativa

Implementar en el backend las operaciones necesarias para actualizar los datos operativos permitidos.

El sistema deberá impedir que estas operaciones modifiquen campos reservados al administrador general.

- **R05F04T01P01:** modificar como gestor los horarios de su establecimiento y comprobar que se actualizan
- **R05F04T01P02:** modificar la información de contacto y comprobar que los cambios se conservan
- **R05F04T01P03:** actualizar imágenes o avisos operativos y comprobar que se refleja la nueva información
- **R05F04T01P04:** modificar la disponibilidad operativa de un servicio existente de su establecimiento y comprobar que se actualiza sin alterar su configuración estructural
- **R05F04T01P05:** intentar modificar el nombre comercial, la dirección o la configuración estructural de los servicios como gestor y comprobar que la operación es rechazada

##### R05F04T02 · Restringir la gestión al establecimiento asignado

Integrar las operaciones de gestión operativa con las comprobaciones de autorización de `R02 · Autenticación, autorización y permisos`.

El backend deberá determinar el establecimiento que corresponde al gestor autenticado.

No deberá confiar únicamente en el identificador de establecimiento enviado desde la interfaz.

- **R05F04T02P01:** modificar como gestor información de su establecimiento y comprobar que la operación es autorizada
- **R05F04T02P02:** intentar modificar información de otro establecimiento y comprobar que la operación es rechazada
- **R05F04T02P03:** modificar manualmente el identificador del establecimiento en una petición y comprobar que no se supera la restricción
- **R05F04T02P04:** comprobar que un usuario sin rol administrativo no puede utilizar las operaciones de gestión

##### R05F04T03 · Implementar la interfaz de gestión operativa

Crear la interfaz privada que permita al gestor consultar y modificar los datos operativos de su establecimiento.

La interfaz no deberá presentar como editables los campos estructurales reservados al administrador general.

- **R05F04T03P01:** acceder como gestor y comprobar que se muestra el establecimiento que tiene asignado
- **R05F04T03P02:** modificar un dato operativo desde la interfaz y comprobar que se guarda correctamente
- **R05F04T03P03:** comprobar que el gestor no dispone de acciones para modificar información estructural
- **R05F04T03P04:** comprobar que la interfaz no permite seleccionar otros establecimientos para administrarlos

---

#### R05F05 · Desactivación y reactivación de establecimientos

**Estado:** IMPLEMENTACIÓN LOCAL VERIFICADA PARA EL ALCANCE ACTUAL; verificación conjunta de la coordinación con confirmaciones de eventos y salidas, coordinación global y despliegue pendientes. Véase [seguimiento](#5-seguimiento-de-implementación).

El sistema debe permitir que el administrador general desactive y reactive establecimientos sin eliminar sus datos.

Un establecimiento inactivo:

- no aparecerá en el catálogo público
- no participará en la búsqueda del establecimiento más cercano
- no admitirá nuevas reservas de aparcamiento, eventos o salidas organizadas
- conservará su información e historial

La desactivación no deberá modificar ni eliminar automáticamente los recursos y movimientos históricos asociados al establecimiento.

No se permitirá desactivar un establecimiento que tenga reservas futuras confirmadas.

En ese caso, el administrador deberá resolver previamente las reservas existentes mediante los procedimientos previstos en los requisitos correspondientes.

##### R05F05T01 · Implementar el estado de actividad del establecimiento

Implementar la representación y consulta del estado activo o inactivo de cada establecimiento.

Este estado deberá estar disponible para las operaciones que necesiten comprobar si el establecimiento continúa operativo.

- **R05F05T01P01:** comprobar que puede identificarse correctamente un establecimiento activo
- **R05F05T01P02:** comprobar que puede identificarse correctamente un establecimiento inactivo
- **R05F05T01P03:** comprobar que el estado de actividad puede consultarse desde las operaciones que lo requieran

##### R05F05T02 · Comprobar las reservas antes de desactivar un establecimiento

Implementar en el backend la comprobación que determine si existen reservas futuras confirmadas asociadas al establecimiento.

La comprobación deberá considerar los recursos reservables incluidos en CafeRacer:

- eventos
- salidas organizadas
- bloques de aparcamiento

Si existe alguna reserva futura confirmada, la desactivación deberá rechazarse.

Las reservas canceladas no deberán considerarse reservas activas que impidan esta operación.

- **R05F05T02P01:** intentar desactivar un establecimiento con una reserva futura confirmada de un evento y comprobar que se rechaza
- **R05F05T02P02:** intentar desactivar un establecimiento con una reserva futura confirmada de una salida y comprobar que se rechaza
- **R05F05T02P03:** intentar desactivar un establecimiento con una reserva futura confirmada de aparcamiento y comprobar que se rechaza
- **R05F05T02P04:** comprobar que una reserva futura cancelada no impide por sí sola la desactivación
- **R05F05T02P05:** desactivar un establecimiento sin reservas futuras confirmadas y comprobar que la operación es autorizada
- **R05F05T02P06:** comprobar que una desactivación rechazada no modifica el estado del establecimiento

##### R05F05T03 · Implementar la desactivación y reactivación administrativa

Implementar las operaciones que permitan al administrador general cambiar el estado de actividad de un establecimiento.

Estas operaciones no deberán eliminar su información ni romper las relaciones existentes con reservas, eventos, salidas, créditos u otros recursos asociados.

- **R05F05T03P01:** desactivar un establecimiento como administrador general y comprobar que pasa a estar inactivo
- **R05F05T03P02:** reactivar un establecimiento y comprobar que vuelve a estar activo
- **R05F05T03P03:** comprobar que la desactivación conserva sus datos e historial
- **R05F05T03P04:** intentar desactivar o reactivar un establecimiento como gestor y comprobar que la operación es rechazada
- **R05F05T03P05:** comprobar que no se realiza una eliminación física del establecimiento

##### R05F05T04 · Aplicar las restricciones de los establecimientos inactivos

Implementar o integrar las comprobaciones necesarias para que los establecimientos inactivos queden excluidos de las funcionalidades que requieren un establecimiento operativo.

La creación de nuevas reservas deberá comprobar el estado de actividad del establecimiento asociado.

La lógica general de las reservas se desarrollará dentro de `R10 · Sistema de reservas`.

- **R05F05T04P01:** desactivar un establecimiento y comprobar que desaparece del listado público
- **R05F05T04P02:** comprobar que el establecimiento inactivo queda excluido de los resultados de proximidad
- **R05F05T04P03:** intentar realizar una nueva reserva vinculada a un establecimiento inactivo y comprobar que es rechazada
- **R05F05T04P04:** reactivar un establecimiento y comprobar que vuelve a aparecer en el catálogo público
- **R05F05T04P05:** comprobar que la reactivación no elimina ni altera los recursos históricos conservados

##### R05F05T05 · Implementar la interfaz administrativa de activación y desactivación

Incorporar al área administrativa acciones para activar y desactivar establecimientos.

La interfaz deberá identificar su estado actual e informar cuando una desactivación no pueda completarse debido a la existencia de reservas futuras confirmadas.

- **R05F05T05P01:** desactivar un establecimiento desde la interfaz administrativa y comprobar que el cambio se refleja
- **R05F05T05P02:** intentar desactivar un establecimiento con reservas futuras confirmadas y comprobar que se informa del impedimento
- **R05F05T05P03:** reactivar un establecimiento desde la interfaz y comprobar que vuelve a mostrarse como activo
- **R05F05T05P04:** comprobar que estas acciones no están disponibles para perfiles distintos del administrador general

---

#### R05F06 · Localización del establecimiento más cercano

El sistema debe permitir que cualquier visitante o usuario registrado utilice opcionalmente la ubicación de su dispositivo para identificar el establecimiento CafeRacer activo más cercano.

La funcionalidad deberá solicitar autorización antes de acceder a la ubicación del dispositivo.

El cálculo inicial se basará en la distancia geográfica aproximada entre las coordenadas del usuario y las de los establecimientos activos.

No será necesario calcular rutas por carretera, tiempos de desplazamiento ni información de tráfico.

La posición del usuario utilizada para la consulta no deberá almacenarse como un historial de ubicaciones.

##### R05F06T01 · Obtener la ubicación del usuario con su autorización

Implementar la solicitud de geolocalización mediante las capacidades disponibles en el navegador.

La ubicación solo deberá consultarse cuando el usuario solicite expresamente la funcionalidad.

Si el usuario deniega el permiso o la geolocalización no está disponible, la aplicación deberá continuar permitiendo consultar los establecimientos manualmente.

- **R05F06T01P01:** solicitar la búsqueda del establecimiento más cercano y comprobar que se solicita autorización para acceder a la ubicación
- **R05F06T01P02:** conceder el permiso y comprobar que se obtiene una posición utilizable
- **R05F06T01P03:** denegar el permiso y comprobar que la aplicación continúa funcionando
- **R05F06T01P04:** utilizar la funcionalidad en un entorno sin geolocalización disponible y comprobar que sigue siendo posible consultar manualmente los establecimientos
- **R05F06T01P05:** comprobar que la consulta puede iniciarse sin disponer de una cuenta registrada

##### R05F06T02 · Calcular la distancia a los establecimientos activos

Implementar el cálculo de distancia geográfica aproximada entre la posición obtenida y las coordenadas de los establecimientos activos.

El sistema deberá identificar el establecimiento situado a menor distancia.

Los establecimientos inactivos deberán excluirse del cálculo.

- **R05F06T02P01:** utilizar una posición de prueba y varios establecimientos con coordenadas conocidas y comprobar que se identifica el más cercano
- **R05F06T02P02:** comprobar que las distancias aproximadas se calculan utilizando las coordenadas correspondientes
- **R05F06T02P03:** desactivar el establecimiento más cercano y comprobar que el sistema selecciona el siguiente establecimiento activo
- **R05F06T02P04:** comprobar que no se devuelve como establecimiento disponible uno que se encuentre inactivo

##### R05F06T03 · Implementar la interfaz de búsqueda por proximidad

Incorporar a la zona pública una acción que permita localizar el establecimiento CafeRacer más cercano.

Cuando la geolocalización se complete correctamente, la interfaz deberá presentar el establecimiento identificado y su distancia aproximada.

También podrá mostrar las distancias respecto a otros establecimientos activos.

La consulta manual del listado y de las fichas deberá permanecer disponible.

- **R05F06T03P01:** utilizar la acción de búsqueda y comprobar que se muestra el establecimiento activo más cercano
- **R05F06T03P02:** comprobar que se indica una distancia aproximada comprensible para el usuario
- **R05F06T03P03:** denegar el permiso de ubicación y comprobar que se mantiene el acceso al catálogo manual
- **R05F06T03P04:** comprobar que la interfaz no presenta establecimientos inactivos como resultados disponibles

##### R05F06T04 · Evitar la conservación innecesaria de la ubicación del usuario

Implementar la funcionalidad de forma que las coordenadas obtenidas se utilicen únicamente para realizar la consulta solicitada.

No deberá generarse un historial de posiciones del usuario asociado a su cuenta.

- **R05F06T04P01:** realizar una consulta de proximidad y comprobar que no se crea un registro de historial de ubicación del usuario
- **R05F06T04P02:** realizar consultas sucesivas y comprobar que no se almacenan como una secuencia histórica de desplazamientos
- **R05F06T04P03:** comprobar que la funcionalidad no requiere disponer de una cuenta para guardar o identificar al usuario

---

### R06 · Rutas para motos

**Requisito:** CafeRacer debe permitir consultar un catálogo público de rutas para motos, utilizar rutas en las actividades de la franquicia y ofrecer a los miembros activos acceso a los recursos exclusivos asociados a ellas.

**Ámbito confirmado:** Este requisito comprende:

- catálogo público de rutas
- consulta de información general y detallada
- nombre y descripciones
- imágenes
- zona geográfica
- punto de salida y punto de llegada
- puntos de interés intermedios
- distancia aproximada
- duración estimada
- dificultad
- tipo de recorrido
- porcentaje aproximado de recorrido offroad
- archivo GPX cuando esté disponible
- descarga ordinaria de GPX exclusiva para miembros activos y revisión administrativa directa conforme a R06F05
- creación y edición de rutas por perfiles autorizados
- creación de rutas por gestores para las actividades de su establecimiento
- utilización de rutas no publicadas en salidas organizadas
- reutilización de una misma ruta en distintas salidas
- publicación y retirada de rutas del catálogo general exclusivamente por parte del administrador general
- transferencia de la gestión de una ruta a la administración central tras su primera publicación
- conservación de la gestión central cuando una ruta sea retirada del catálogo
- descarga de GPX desde salidas organizadas que utilicen rutas no publicadas, exclusivamente para miembros activos

Las solicitudes de modificación o retirada de rutas oficiales se resolverán fuera de la aplicación. No se desarrollará un sistema interno de solicitudes para este propósito.

La retirada de una ruta del catálogo no deberá eliminar la información histórica necesaria para conservar las salidas asociadas.

Cuando una ruta esté asociada a una salida no finalizada con reservas confirmadas, quedarán protegidos los datos que definen su recorrido y su archivo GPX.

La protección incluirá los puntos de salida, llegada e intermedios y su orden, la zona geográfica, la distancia, la duración estimada, la dificultad, el tipo de recorrido y el porcentaje offroad.

No podrán modificarse estos datos ni incorporar o sustituir el GPX mientras exista alguna salida asociada que cumpla dichas condiciones.

La restricción se aplicará tanto a gestores como al administrador general, con independencia del estado de publicación de la ruta.

Las reservas canceladas no bloquearán por sí solas estas modificaciones.

Las descripciones e imágenes podrán modificarse siempre que no se alteren las características esenciales del recorrido.

Las comprobaciones deberán realizarse en el backend utilizando las relaciones con R08 y las reservas confirmadas de R10.

Quedan fuera del alcance inicial la navegación GPS, las indicaciones giro a giro, el cálculo automático de recorridos, la generación automática de GPX, el seguimiento en tiempo real, la integración con tráfico o meteorología y la creación de rutas por parte de usuarios registrados.

**Implementación parcial:** el [cierre local de I03.2](10_bitacora_de_desarrollo.md#i032--cierre-local-del-catálogo-y-fichas-públicas-de-rutas) acredita las consultas públicas de R06F01/R06F02 e IF-04/IF-05 en `cc728c1` y `0888677`; la gestión se implementó posteriormente en I03.6; I06.1 incorpora imágenes y GPX.

#### R06F01 · Información y estructura de las rutas

El sistema debe permitir almacenar rutas para motos como recorridos reutilizables, independientes de una salida organizada concreta.

Cada ruta deberá contar con un punto de salida y un punto de llegada.

La información contemplada incluirá, según corresponda:

- nombre
- descripción breve
- descripción completa
- imagen principal
- imágenes adicionales
- zona geográfica
- punto de salida
- punto de llegada
- puntos de interés intermedios
- distancia aproximada
- duración estimada
- dificultad
- tipo de recorrido
- porcentaje aproximado de recorrido offroad
- archivo GPX opcional
- estado de publicación

La dificultad utilizará inicialmente los valores fácil, media y difícil.

El tipo de recorrido distinguirá entre circular y lineal.

La distancia, duración y proporción offroad tendrán carácter informativo. Serán introducidas durante la gestión de la ruta y no se calcularán mediante servicios externos.

##### R06F01T01 · Representar las rutas y sus características

Implementar la persistencia necesaria para almacenar la información general y las características de cada ruta.

El modelo deberá permitir conocer también:

- el establecimiento que creó o gestiona inicialmente una ruta, cuando corresponda
- si la ruta está publicada
- si ha pasado a estar bajo gestión exclusiva de la administración central

El estado de publicación deberá distinguirse de la responsabilidad sobre la gestión de la ruta.

La representación lógica se recoge en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional) y está materializada en PostgreSQL.

- **R06F01T01P01:** registrar una ruta y comprobar que se conservan sus datos principales
- **R06F01T01P02:** comprobar que pueden almacenarse rutas con dificultades diferentes
- **R06F01T01P03:** comprobar que pueden distinguirse rutas circulares y lineales
- **R06F01T01P04:** comprobar que se conservan correctamente los valores informativos de distancia, duración y porcentaje offroad
- **R06F01T01P05:** comprobar que puede distinguirse entre una ruta no publicada gestionada por un establecimiento y una ruta gestionada por la administración central

##### R06F01T02 · Representar los puntos del recorrido

Implementar la estructura necesaria para almacenar el punto de salida, el punto de llegada y los posibles puntos de interés intermedios.

Los puntos deberán tener posición única en su ruta y coordenadas propias obligatorias, incluso si referencian un establecimiento. Latitud y longitud se representan mediante NUMERIC(9,6), con rangos de −90 a 90 y de −180 a 180 respectivamente. Se permiten coordenadas y establecimientos repetidos en distintos puntos; no se incorpora PostGIS ni un catálogo independiente de lugares.

No será obligatorio que los puntos correspondan a establecimientos CafeRacer.

- **R06F01T02P01:** registrar una ruta con punto de salida y llegada y comprobar que ambos se conservan
- **R06F01T02P02:** registrar varios puntos intermedios y comprobar que mantienen el orden establecido
- **R06F01T02P03:** comprobar que puede registrarse una ruta sin puntos intermedios
- **R06F01T02P04:** comprobar que puede identificarse un establecimiento CafeRacer como punto del recorrido cuando corresponda
- **R06F01T02P05:** registrar puntos con coordenadas o establecimientos repetidos y comprobar que mantienen identidades y posiciones distintas
- **R06F01T02P06:** rechazar coordenadas ausentes o fuera de rango y posiciones duplicadas; cambiar las coordenadas del establecimiento y comprobar que no se derivan ni alteran las del punto

##### R06F01T03 · Validar la información de las rutas

Implementar en el backend las validaciones correspondientes a los campos obligatorios y a los valores restringidos de las rutas.

Como mínimo, deberán comprobarse:

- existencia de un nombre
- exactamente un punto de salida y uno de llegada correctamente ordenados al publicar o asociar a una salida; los borradores pueden estar incompletos
- dificultad perteneciente a los valores admitidos
- tipo de recorrido válido
- porcentaje offroad comprendido entre 0 y 100 cuando se informe

- **R06F01T03P01:** crear una ruta con datos válidos y comprobar que la operación es aceptada
- **R06F01T03P02:** intentar crear una ruta sin nombre y comprobar que se rechaza
- **R06F01T03P03:** guardar un borrador sin punto de salida o llegada y comprobar que se permite, rechazando su publicación o asociación a una salida mientras esté incompleto
- **R06F01T03P04:** introducir una dificultad o tipo de recorrido no admitidos y comprobar que se rechazan
- **R06F01T03P05:** introducir un porcentaje offroad fuera del intervalo permitido y comprobar que se rechaza

---

#### R06F02 · Catálogo público de rutas

El sistema debe ofrecer un catálogo público de rutas para motos.

Cualquier visitante podrá consultar las rutas publicadas y acceder a sus fichas detalladas sin iniciar sesión.

Las rutas no publicadas no aparecerán como contenido independiente dentro del catálogo público.

La presentación del recorrido utilizará información descriptiva, imágenes y puntos de paso ordenados.

Dentro del alcance inicial no será necesario representar gráficamente el trazado completo sobre un mapa interactivo.

##### R06F02T01 · Implementar la consulta pública de rutas

Implementar en el backend las operaciones necesarias para obtener las rutas publicadas y consultar su información pública.

Las rutas no publicadas deberán quedar excluidas de estas consultas.

- **R06F02T01P01:** consultar el catálogo sin autenticación y comprobar que devuelve las rutas publicadas
- **R06F02T01P02:** comprobar que una ruta no publicada no aparece en el catálogo
- **R06F02T01P03:** consultar la ficha de una ruta publicada y comprobar que se recuperan sus datos
- **R06F02T01P04:** intentar acceder directamente a la ficha pública de una ruta no publicada y comprobar que no se ofrece como contenido del catálogo

##### R06F02T02 · Implementar la interfaz del catálogo

Crear una interfaz pública que presente las rutas disponibles y permita acceder a sus fichas individuales.

La presentación deberá permitir identificar las principales características de cada recorrido.

- **R06F02T02P01:** acceder al catálogo público y comprobar que se muestran las rutas publicadas
- **R06F02T02P02:** seleccionar una ruta y comprobar que se accede a su ficha
- **R06F02T02P03:** comprobar que se muestran correctamente sus características principales
- **R06F02T02P04:** comprobar que no se necesita autenticación para consultar la información pública

##### R06F02T03 · Implementar la presentación del recorrido

Mostrar en la ficha los puntos de salida y llegada y, cuando existan, los puntos de interés intermedios.

Los puntos deberán presentarse respetando el orden establecido en la ruta.

No será necesario calcular indicaciones de navegación ni dibujar un trazado interactivo.

- **R06F02T03P01:** consultar una ruta con puntos intermedios y comprobar que aparecen ordenados correctamente
- **R06F02T03P02:** consultar una ruta sin puntos intermedios y comprobar que se muestran su salida y llegada
- **R06F02T03P03:** comprobar que los datos descriptivos del recorrido pueden consultarse sin utilizar servicios externos de navegación

---

#### R06F03 · Creación y gestión de rutas por establecimientos

El gestor de un establecimiento debe poder crear rutas para utilizarlas en las actividades organizadas por su local.

Estas rutas no se incorporarán automáticamente al catálogo público de CafeRacer.

Mientras una ruta permanezca bajo gestión del establecimiento, su gestor podrá modificar sus datos, imágenes, puntos del recorrido y archivo GPX.

El gestor únicamente podrá administrar rutas pertenecientes a su ámbito de gestión.

Una vez que una ruta haya sido publicada por primera vez por el administrador general, pasará a estar bajo gestión exclusiva de la administración central.

Desde ese momento, el gestor que la creó dejará de poder modificarla, aunque posteriormente sea retirada del catálogo público.

##### R06F03T01 · Implementar la creación de rutas por gestores

Implementar en el backend la operación que permita a un gestor crear una ruta asociada a su establecimiento.

Las nuevas rutas creadas por gestores deberán permanecer inicialmente fuera del catálogo público.

- **R06F03T01P01:** crear una ruta como gestor y comprobar que queda asociada a su establecimiento
- **R06F03T01P02:** comprobar que la ruta creada no aparece automáticamente en el catálogo público
- **R06F03T01P03:** comprobar que la ruta creada puede ser consultada desde el área de gestión correspondiente
- **R06F03T01P04:** intentar crear una ruta como usuario registrado sin rol administrativo y comprobar que la operación es rechazada

##### R06F03T02 · Implementar la modificación de rutas gestionadas por un establecimiento

Implementar las operaciones que permitan al gestor modificar las rutas que continúen bajo gestión de su establecimiento.

La modificación deberá abarcar la información descriptiva y los puntos del recorrido.

Las imágenes y el archivo GPX se gestionarán mediante sus operaciones correspondientes.

Las modificaciones deberán respetar la protección de los datos esenciales del recorrido cuando existan salidas asociadas no finalizadas con reservas confirmadas.

- **R06F03T02P01:** modificar una ruta propia todavía no publicada y comprobar que los cambios se conservan
- **R06F03T02P02:** modificar los puntos del recorrido y comprobar que se actualizan correctamente
- **R06F03T02P03:** intentar modificar una ruta gestionada por otro establecimiento y comprobar que la operación es rechazada
- **R06F03T02P04:** intentar modificar una ruta que ya haya pasado a gestión central y comprobar que la operación es rechazada
- **R06F03T02P05:** intentar modificar los puntos de una ruta asociada a una salida no finalizada con reservas confirmadas y comprobar que se rechaza
- **R06F03T02P06:** modificar la descripción o las imágenes de esa ruta sin alterar el recorrido y comprobar que se permite

##### R06F03T03 · Aplicar las restricciones de gestión de rutas

Integrar las operaciones de rutas con las comprobaciones de autorización definidas en R02.

El backend deberá comprobar tanto la relación con el establecimiento como la responsabilidad actual sobre la ruta.

El identificador del creador original no concederá permisos permanentes de edición.

- **R06F03T03P01:** modificar una ruta propia todavía gestionada por el establecimiento y comprobar que la operación es autorizada
- **R06F03T03P02:** intentar modificar una ruta de otro establecimiento cambiando su identificador y comprobar que se rechaza
- **R06F03T03P03:** comprobar que el creador original pierde el permiso de modificación cuando la ruta pasa a gestión central
- **R06F03T03P04:** retirar una ruta publicada del catálogo y comprobar que dicha retirada no devuelve al gestor original los permisos de edición

##### R06F03T04 · Implementar la interfaz de gestión de rutas del establecimiento

Crear una interfaz privada desde la que el gestor pueda consultar sus rutas y crear o modificar aquellas sobre las que conserve permisos de gestión.

Las rutas transferidas a gestión central deberán diferenciarse de las que todavía pueda editar.

- **R06F03T04P01:** acceder como gestor y comprobar que puede consultar las rutas de su establecimiento
- **R06F03T04P02:** crear una ruta desde la interfaz y comprobar que queda registrada
- **R06F03T04P03:** editar una ruta todavía gestionada por el establecimiento y comprobar que se guardan los cambios
- **R06F03T04P04:** comprobar que una ruta transferida a gestión central no presenta acciones de modificación para el gestor

---

#### R06F04 · Administración central y publicación de rutas

El administrador general debe poder consultar y gestionar todas las rutas registradas en CafeRacer.

Será el único perfil autorizado para decidir qué rutas se incorporan al catálogo público oficial.

Antes de publicar una ruta creada por un gestor, el administrador podrá revisar sus características y modificar la información que considere necesario.

La primera publicación supondrá que la ruta pasa a estar gestionada exclusivamente por la administración central.

Esta responsabilidad se mantendrá incluso si posteriormente se retira la ruta del catálogo.

La revisión y publicación se resolverán mediante las herramientas administrativas existentes, sin desarrollar un sistema independiente de solicitudes o aprobaciones.

##### R06F04T01 · Implementar la consulta administrativa de rutas

Implementar las operaciones necesarias para que el administrador general consulte todas las rutas, incluidas las no publicadas y las creadas por gestores.

- **R06F04T01P01:** consultar como administrador las rutas publicadas
- **R06F04T01P02:** consultar como administrador las rutas no publicadas creadas por gestores
- **R06F04T01P03:** comprobar que puede conocerse el establecimiento de origen de una ruta cuando corresponda
- **R06F04T01P04:** intentar utilizar estas operaciones administrativas sin permisos suficientes y comprobar que el acceso es rechazado

##### R06F04T02 · Implementar la creación y edición global de rutas

Implementar las operaciones que permitan al administrador general crear rutas y modificar cualquiera de las existentes, independientemente de su origen o estado de publicación.

La administración general deberá respetar las mismas restricciones de protección del recorrido aplicables a las rutas utilizadas en salidas no finalizadas con reservas confirmadas.

- **R06F04T02P01:** crear una ruta como administrador general y comprobar que queda registrada
- **R06F04T02P02:** modificar una ruta creada por un gestor y comprobar que los cambios se conservan
- **R06F04T02P03:** modificar una ruta publicada y comprobar que se actualiza correctamente
- **R06F04T02P04:** modificar una ruta retirada del catálogo y comprobar que conserva su gestión central
- **R06F04T02P05:** intentar modificar como administrador general las características esenciales de una ruta protegida por reservas confirmadas y comprobar que se rechaza

##### R06F04T03 · Implementar la publicación de rutas

Implementar una operación exclusiva del administrador general que permita publicar una ruta en el catálogo oficial.

Antes de publicarla deberán comprobarse los datos obligatorios necesarios para presentar correctamente su ficha pública.

En la primera publicación, la ruta pasará a estar bajo gestión central.

- **R06F04T03P01:** publicar una ruta válida como administrador general y comprobar que aparece en el catálogo público
- **R06F04T03P02:** intentar publicar una ruta con información obligatoria incompleta y comprobar que se rechaza
- **R06F04T03P03:** intentar publicar una ruta como gestor y comprobar que la operación es rechazada
- **R06F04T03P04:** publicar una ruta creada por un gestor y comprobar que pasa a gestión central
- **R06F04T03P05:** comprobar que el gestor original deja de poder editarla después de la publicación
- **R06F04T03P06:** rechazar la publicación con extremos ausentes, duplicados o incorrectamente ordenados y permitirla cuando el recorrido esté completo

##### R06F04T04 · Implementar la retirada de rutas del catálogo

Implementar una operación que permita al administrador general retirar una ruta del catálogo público sin eliminar su información.

La retirada deberá conservar la gestión central y las relaciones existentes con salidas organizadas.

- **R06F04T04P01:** retirar una ruta publicada y comprobar que deja de aparecer en el catálogo público
- **R06F04T04P02:** comprobar que la ruta retirada continúa disponible para su gestión administrativa
- **R06F04T04P03:** comprobar que la retirada no devuelve permisos de modificación al gestor original
- **R06F04T04P04:** comprobar que la retirada no elimina las relaciones históricas con salidas organizadas
- **R06F04T04P05:** volver a publicar una ruta retirada y comprobar que recupera su visibilidad pública

##### R06F04T05 · Implementar la interfaz de administración central

Crear la interfaz administrativa para consultar, crear, revisar, modificar, publicar y retirar rutas.

La interfaz deberá diferenciar las rutas publicadas de las no publicadas y permitir identificar su origen cuando corresponda.

- **R06F04T05P01:** consultar desde la interfaz administrativa rutas creadas por distintos establecimientos
- **R06F04T05P02:** modificar una ruta desde el área administrativa y comprobar que se conservan los cambios
- **R06F04T05P03:** publicar una ruta desde la interfaz y comprobar que aparece en el catálogo
- **R06F04T05P04:** retirar una ruta y comprobar que deja de mostrarse públicamente
- **R06F04T05P05:** comprobar que las acciones de publicación y retirada no están disponibles para gestores

---

#### R06F05 · Gestión y descarga de archivos GPX

El sistema debe permitir asociar opcionalmente un archivo GPX a una ruta.

Los gestores podrán incorporar o sustituir el archivo GPX de las rutas que todavía administren.

El administrador general podrá gestionar los archivos GPX de cualquier ruta. El administrador general autenticado y con cuenta activa puede descargar directamente el GPX asociado a cualquier ruta existente para revisarlo, antes o después de publicar y sin membresía activa, según [API-183](api/b06_rutas_y_archivos_gpx.md#api-183--descarga-desde-ruta-publicada). La excepción no se concede al gestor por administrar una ruta ni se aplica a la descarga desde salidas organizadas.

La incorporación o sustitución de un GPX estará bloqueada cuando la ruta se encuentre protegida por su asociación con alguna salida no finalizada que tenga reservas confirmadas.

La descarga para uso del usuario estará reservada a cuentas con una membresía activa.

Un miembro activo podrá descargar el GPX:

- desde la ficha de una ruta publicada
- desde la información de una salida organizada cuando esta utilice una ruta no publicada que disponga de GPX

La autorización de descarga deberá comprobarse en el backend. La existencia de una dirección directa al archivo no deberá permitir eludir las condiciones de acceso.

CafeRacer no generará automáticamente archivos GPX.

##### R06F05T01 · Implementar la incorporación de archivos GPX

Implementar las operaciones necesarias para asociar un archivo GPX existente a una ruta.

La operación deberá validar que el archivo proporcionado corresponde al formato admitido y aplicar las restricciones de gestión de la ruta.

- **R06F05T01P01:** adjuntar un archivo GPX válido a una ruta y comprobar que queda asociado
- **R06F05T01P02:** intentar adjuntar un archivo de formato no admitido y comprobar que se rechaza
- **R06F05T01P03:** adjuntar un GPX como gestor a una ruta que administra y comprobar que se permite
- **R06F05T01P04:** intentar adjuntar un GPX como gestor a una ruta transferida a gestión central y comprobar que se rechaza
- **R06F05T01P05:** adjuntar un GPX como administrador general a una ruta y comprobar que se permite
- **R06F05T01P06:** intentar incorporar un GPX a una ruta protegida por una salida no finalizada con reservas confirmadas y comprobar que se rechaza

##### R06F05T02 · Implementar la sustitución de archivos GPX

Permitir que los perfiles autorizados sustituyan el archivo GPX asociado a una ruta.

La sustitución deberá respetar la responsabilidad actual sobre su gestión.

- **R06F05T02P01:** sustituir el GPX de una ruta administrada por un establecimiento y comprobar que queda asociado el nuevo archivo
- **R06F05T02P02:** sustituir el GPX de una ruta publicada como administrador general y comprobar que se actualiza
- **R06F05T02P03:** intentar sustituir el GPX de una ruta publicada como gestor y comprobar que se rechaza
- **R06F05T02P04:** intentar sustituir el GPX de una ruta protegida por una salida no finalizada con reservas confirmadas y comprobar que se rechaza

##### R06F05T03 · Implementar la descarga protegida para miembros

Implementar en el backend la descarga ordinaria de GPX con membresía activa y contexto autorizado, y la revisión administrativa directa de ruta de API-183, reservada al administrador general autenticado y activo sin exigir membresía. La excepción permite revisar cualquier publicación y no modifica la descarga desde salidas de R06F05T04.

La consulta pública de la información de una ruta no concederá permiso para descargar su GPX.

- **R06F05T03P01:** descargar el GPX de una ruta publicada con una membresía activa y comprobar que se obtiene correctamente
- **R06F05T03P02:** intentar descargarlo sin autenticación y comprobar que se rechaza
- **R06F05T03P03:** intentar la descarga ordinaria con una cuenta registrada sin membresía activa ni rol de administrador general y comprobar que se rechaza
- **R06F05T03P04:** intentar la descarga ordinaria con una membresía expirada y sin rol de administrador general y comprobar que se rechaza
- **R06F05T03P05:** intentar acceder directamente al recurso protegido mediante una petición manipulada y comprobar que no se eluden los permisos

##### R06F05T04 · Permitir el acceso al GPX desde salidas organizadas

Implementar la posibilidad de descargar el GPX de una ruta no publicada cuando esté asociada a una salida organizada accesible y el usuario disponga de una membresía activa.

Esta funcionalidad no supondrá que la ruta pase a estar publicada dentro del catálogo general.

- **R06F05T04P01:** acceder como miembro activo a una salida con ruta no publicada y comprobar que puede descargarse su GPX cuando exista
- **R06F05T04P02:** comprobar que la ruta utilizada en la salida continúa excluida del catálogo público
- **R06F05T04P03:** intentar descargar el GPX desde la salida sin membresía activa y comprobar que se rechaza
- **R06F05T04P04:** intentar obtener el GPX de una ruta no publicada que no corresponda al contexto autorizado y comprobar que se rechaza

##### R06F05T05 · Implementar las interfaces de gestión y descarga de GPX

Incorporar las acciones necesarias para adjuntar o sustituir archivos GPX desde las interfaces de gestión de rutas, y la descarga de revisión administrativa de IF-30/CU-27. En las tareas existentes R06F05T03 y R06F05T05 se verificará la excepción directa en los tres estados de publicación, el rechazo a gestores sin membresía y la conservación de la membresía obligatoria en el endpoint de salida, sin nuevos identificadores de prueba.

En IF-05, mostrar «Descargar GPX» cuando exista archivo asociado; si el usuario no está autorizado, presentar la explicación prevista y orientar hacia registro, inicio de sesión o membresía, conforme a la [decisión posterior de IF-05](07_navegacion_e_interfaces.md#83-familia-3--fichas-públicas). La acción no concede acceso al archivo: la descarga efectiva conserva la autorización del backend. En las salidas organizadas se mantienen el contexto autorizado y la membresía activa obligatoria, también para administradores.

La ausencia de un archivo GPX no deberá impedir consultar la información de la ruta.

- **R06F05T05P01:** adjuntar un GPX desde una interfaz de gestión autorizada y comprobar que queda asociado
- **R06F05T05P02:** acceder como miembro activo a una ruta publicada con GPX y comprobar que puede descargarlo
- **R06F05T05P03:** comprobar que un usuario sin autorización ve en IF-05 la explicación al usar «Descargar GPX», sin obtener el archivo; conservar las condiciones de membresía y la excepción administrativa directa de API-183
- **R06F05T05P04:** consultar una ruta sin GPX y comprobar que su información permanece disponible
- **R06F05T05P05:** comprobar que los controles visuales no sustituyen las restricciones aplicadas por el backend

---

#### R06F06 · Reutilización de rutas en salidas organizadas

Las rutas deben poder asociarse a salidas organizadas por CafeRacer.

Una misma ruta podrá utilizarse en distintas salidas, con fechas y condiciones de participación diferentes.

Los gestores podrán utilizar:

- rutas publicadas del catálogo general
- rutas no publicadas que pertenezcan al ámbito de gestión de su establecimiento

El administrador general podrá gestionar las asociaciones dentro de su ámbito global de administración.

Una ruta no publicada podrá utilizarse en una salida sin que ello implique incorporarla al catálogo oficial, siempre que el recorrido esté completo, con salida y llegada únicas y correctamente ordenadas.

La retirada de una ruta del catálogo público no deberá eliminar las asociaciones ni la información necesaria para conservar el historial de las salidas.

##### R06F06T01 · Implementar la asociación de rutas con salidas

Implementar la relación necesaria para que una salida organizada disponga de una ruta asociada.

La creación y gestión de la salida se desarrollará dentro de `R08 · Salidas organizadas`.

- **R06F06T01P01:** asociar una ruta publicada a una salida y comprobar que la relación queda registrada
- **R06F06T01P02:** asociar una ruta no publicada del establecimiento a una salida propia y comprobar que se permite
- **R06F06T01P03:** asociar la misma ruta a varias salidas y comprobar que se conservan todas las relaciones
- **R06F06T01P04:** intentar asociar como gestor una ruta no publicada de otro establecimiento y comprobar que se rechaza
- **R06F06T01P05:** intentar asociar un borrador de ruta incompleto a una salida y comprobar que se rechaza hasta completar y ordenar su recorrido

##### R06F06T02 · Presentar la información del recorrido desde una salida

Implementar la consulta de las características de la ruta asociada a una salida.

Aunque la ruta no esté publicada en el catálogo general, la información pública de la salida deberá permitir conocer las características necesarias del recorrido.

Esta consulta no concederá acceso general a la administración de la ruta ni a la descarga de su archivo GPX.

- **R06F06T02P01:** consultar una salida con una ruta publicada y comprobar que puede mostrarse su información
- **R06F06T02P02:** consultar una salida con una ruta no publicada y comprobar que se muestran los datos necesarios del recorrido
- **R06F06T02P03:** comprobar que mostrar una ruta no publicada dentro de una salida no la incorpora al catálogo público
- **R06F06T02P04:** comprobar que la consulta pública de la salida no permite descargar directamente un GPX exclusivo

##### R06F06T03 · Conservar las relaciones históricas entre rutas y salidas

Implementar las asociaciones de forma que la retirada de una ruta del catálogo no elimine los datos necesarios para reconstruir las salidas que la hayan utilizado.

No se permitirá una eliminación física que destruya información requerida por salidas históricas.

- **R06F06T03P01:** vincular una ruta a una salida y retirar posteriormente la ruta del catálogo, comprobando que la relación se conserva
- **R06F06T03P02:** comprobar que una salida histórica continúa identificando la ruta utilizada
- **R06F06T03P03:** comprobar que las operaciones de gestión no eliminan físicamente rutas cuando ello supondría perder asociaciones históricas

---

### R07 · Eventos

**Requisito:** CafeRacer debe permitir publicar y gestionar eventos asociados a sus establecimientos, diferenciando entre actividades informativas, eventos reservables por usuarios registrados y eventos cuya reserva sea exclusiva para miembros activos.

**Ámbito confirmado:** Este requisito comprende:

- consulta pública de eventos publicados
- creación de eventos
- modificación de su información
- establecimiento de fecha y hora de inicio y de finalización prevista
- capacidad
- periodo de reserva
- coste en créditos
- condición de acceso
- publicación
- retirada
- cancelación
- gestión de los eventos del propio establecimiento por parte de su gestor
- gestión global por parte del administrador general

El gestor podrá decidir si un evento:

- tiene únicamente carácter informativo
- puede ser reservado por cualquier usuario registrado
- requiere una membresía activa para reservar

La lógica común de creación, consulta y cancelación de reservas se desarrollará dentro de `R10 · Sistema de reservas`.

Los eventos podrán ser informativos, reservables por cualquier usuario registrado o reservables exclusivamente por miembros con una membresía activa.

Los eventos informativos no admitirán nuevas reservas ni tendrán capacidad reservable, periodo de inscripción o coste en créditos. Podrán conservar reservas históricas canceladas anteriores a su conversión desde una modalidad reservable.

Los eventos reservables dispondrán de capacidad, periodo de reserva y coste configurable en créditos, que podrá ser igual a cero.

Cuando existan reservas confirmadas, podrán modificarse los contenidos descriptivos y las imágenes del evento.

La capacidad podrá aumentarse o reducirse siempre que no quede por debajo del número de reservas confirmadas.

Los cambios de fecha, horario, establecimiento o condición de acceso quedarán bloqueados mientras existan reservas confirmadas.

La retirada de un evento del catálogo público solo estará permitida cuando no existan reservas futuras confirmadas.

Cuando deba dejar de celebrarse un evento con reservas confirmadas, deberá utilizarse la cancelación del evento, que invalidará las reservas asociadas y devolverá los créditos consumidos mediante el sistema general de reservas.

No se desarrollarán mecanismos adicionales de notificación automática ni reprogramación de eventos dentro del alcance inicial.

**Implementación parcial:** el [cierre local de I03.3](10_bitacora_de_desarrollo.md#i033--cierre-local-de-agenda-y-fichas-públicas-de-actividades) acredita lectura pública de eventos y salidas en `0b07882`, sin acreditar creación, gestión ni confirmación de reservas.

#### R07F01 · Información y modalidades de eventos

El sistema debe permitir almacenar eventos asociados a establecimientos CafeRacer.

Cada evento dispondrá de información que permita identificarlo, describirlo y establecer cuándo se celebra.

Los eventos deberán diferenciar tres modalidades:

- evento informativo, sin nuevas reservas
- evento reservable por cualquier usuario registrado
- evento reservable exclusivamente por miembros activos

La modalidad determinará si deben configurarse capacidad, periodo de reserva y coste en créditos.

##### R07F01T01 · Representar la información de los eventos

Implementar la persistencia necesaria para almacenar los eventos y su relación con los establecimientos.

La información contemplada incluirá:

- identificador
- establecimiento organizador
- título
- descripción
- fecha y hora de inicio
- fecha y hora de finalización prevista
- imágenes, cuando corresponda
- modalidad del evento
- capacidad, cuando admita reservas
- periodo de reserva, cuando corresponda
- coste en créditos, cuando corresponda
- estado de publicación
- estado de cancelación

La representación lógica se recoge en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional) y está materializada en PostgreSQL.

- **R07F01T01P01:** registrar un evento y comprobar que se conservan sus datos principales
- **R07F01T01P02:** comprobar que el evento queda asociado al establecimiento correspondiente
- **R07F01T01P03:** registrar eventos de las tres modalidades y comprobar que pueden distinguirse
- **R07F01T01P04:** comprobar que pueden identificarse los estados de publicación y cancelación del evento
- **R07F01T01P05:** registrar un evento y comprobar que conserva correctamente sus fechas y horas de inicio y finalización prevista

##### R07F01T02 · Validar la información según la modalidad

Implementar las validaciones necesarias para asegurar que los datos de cada evento son coherentes con su modalidad.

Los eventos informativos tendrán ausentes la capacidad reservable, el periodo de inscripción y el coste en créditos, tanto al crearlos como al convertir un evento reservable. La conversión no eliminará ni modificará las reservas históricas canceladas ni sus referencias.

Los eventos reservables requerirán una capacidad válida, un periodo de reserva coherente y un coste en créditos entero y no negativo.

La modalidad deberá pertenecer a los valores admitidos.

Todos los eventos deberán disponer de una fecha y hora de inicio y otra de finalización prevista.

La finalización prevista deberá ser posterior al inicio. Se permitirán eventos que terminen en una fecha posterior a la de comienzo.

En eventos reservables, el periodo de inscripción tendrá apertura inclusiva y cierre exclusivo, `[apertura, cierre)`, con apertura anterior al cierre. El cierre deberá ser anterior o igual al inicio de la actividad; el cierre exacto queda fuera de las inscripciones admitidas.

Estas comprobaciones se realizarán en el backend. Los eventos informativos conservan ausentes sus campos de inscripción.

- **R07F01T02P01:** registrar un evento informativo sin datos de reserva y comprobar que se acepta; rechazar capacidad, periodo de inscripción o coste informados en esa modalidad
- **R07F01T02P02:** registrar un evento reservable con capacidad, periodo y coste válidos
- **R07F01T02P03:** registrar un evento reservable con coste de cero créditos y comprobar que se acepta
- **R07F01T02P04:** intentar registrar un evento reservable sin capacidad válida y comprobar que se rechaza
- **R07F01T02P05:** introducir apertura igual o posterior al cierre, o cierre posterior al inicio del evento, y comprobar que se rechaza
- **R07F01T02P06:** introducir un coste negativo o una modalidad no admitida y comprobar que se rechaza
- **R07F01T02P07:** intentar registrar un evento cuya finalización prevista sea anterior o igual al inicio y comprobar que se rechaza
- **R07F01T02P08:** registrar un evento que comience un día y termine al siguiente y comprobar que se acepta
- **R07F01T02P09:** intentar registrar un evento sin fecha y hora de finalización prevista y comprobar que se rechaza
- **R07F01T02P10:** registrar un evento reservable cuyo cierre de inscripción coincida con el inicio del evento, manteniendo apertura anterior, y comprobar que se acepta

---

#### R07F02 · Consulta pública de eventos

El sistema debe permitir consultar los eventos publicados de CafeRacer sin necesidad de autenticación.

La información pública deberá permitir conocer las características del evento, su establecimiento organizador, las fechas y horas de inicio y finalización prevista y las condiciones de participación.

Los eventos reservables deberán mostrar su condición de acceso y la información necesaria sobre disponibilidad y coste.

Los eventos informativos no deberán presentar acciones de reserva.

La creación efectiva de reservas corresponderá a R10.

##### R07F02T01 · Implementar la consulta pública de eventos

Implementar en el backend las operaciones necesarias para recuperar los eventos publicados y consultar su información individual.

Los eventos no publicados no deberán ofrecerse como contenido independiente en la agenda pública.

- **R07F02T01P01:** consultar los eventos publicados sin autenticación y comprobar que se obtienen correctamente
- **R07F02T01P02:** comprobar que los eventos no publicados quedan excluidos de la agenda pública
- **R07F02T01P03:** consultar la información de un evento publicado y comprobar que se recuperan sus datos
- **R07F02T01P04:** comprobar que puede identificarse la modalidad de cada evento publicado

##### R07F02T02 · Implementar la agenda y las fichas de eventos

Crear las interfaces públicas necesarias para consultar los eventos y acceder a sus fichas individuales.

La interfaz deberá diferenciar los eventos informativos de los reservables y comunicar las condiciones de acceso correspondientes.

- **R07F02T02P01:** acceder a la agenda pública sin iniciar sesión
- **R07F02T02P02:** seleccionar un evento y comprobar que se muestra su información detallada
- **R07F02T02P03:** consultar un evento informativo y comprobar que no presenta acciones de reserva
- **R07F02T02P04:** consultar un evento reservable y comprobar que muestra su modalidad de acceso y coste
- **R07F02T02P05:** comprobar que los datos públicos se corresponden con los registrados para el evento
- **R07F02T02P06:** consultar la ficha de un evento y comprobar que muestra correctamente las fechas y horas de inicio y finalización prevista

---

#### R07F03 · Gestión de eventos por perfiles autorizados

El sistema debe permitir que los gestores creen y administren eventos correspondientes a su establecimiento.

El administrador general podrá gestionar los eventos de cualquier establecimiento.

Los gestores podrán determinar la modalidad de los eventos que organizan sin requerir aprobación previa del administrador general.

Las operaciones deberán respetar las restricciones de modificación, publicación y cancelación definidas para los eventos.

##### R07F03T01 · Implementar la creación de eventos

Implementar en el backend una operación que permita crear eventos a los perfiles autorizados.

Cuando la operación sea realizada por un gestor, el evento deberá quedar asociado al establecimiento que tiene asignado.

El administrador general podrá crear eventos para cualquier establecimiento.

- **R07F03T01P01:** crear un evento como gestor y comprobar que queda asociado a su establecimiento
- **R07F03T01P02:** crear un evento como administrador general para un establecimiento determinado
- **R07F03T01P03:** comprobar que un gestor puede crear eventos de cualquiera de las tres modalidades
- **R07F03T01P04:** intentar crear un evento sin permisos de gestión y comprobar que se rechaza

##### R07F03T02 · Implementar la edición de eventos

Implementar las operaciones necesarias para modificar la información de los eventos por parte de los perfiles autorizados.

La edición deberá respetar las restricciones que correspondan cuando existan reservas confirmadas. Un evento reservable podrá pasar a informativo solo cuando no tenga ninguna confirmada, aunque conserve canceladas. La operación mantendrá estas filas y sus referencias históricas, dejará ausentes capacidad, periodo de inscripción y coste, y comprobará el estado de forma transaccional coordinada con nuevas confirmaciones.

- **R07F03T02P01:** modificar un evento propio como gestor y comprobar que se conservan los cambios permitidos; en particular, convertir un evento reservable con reservas únicamente canceladas en informativo; comprobar que se conservan las reservas y sus referencias históricas, quedan ausentes capacidad, periodo de inscripción y coste y se rechazan nuevas reservas
- **R07F03T02P02:** modificar como administrador general un evento perteneciente a otro establecimiento y comprobar que la conversión a informativo respeta las mismas condiciones de ausencia de confirmadas y conservación histórica
- **R07F03T02P03:** modificar información descriptiva e imágenes y comprobar que se actualizan correctamente
- **R07F03T02P04:** comprobar que las operaciones de edición aplican las validaciones correspondientes; rechazar una conversión incompatible con la modalidad o con reservas confirmadas y comprobar que un fallo revierte conjuntamente los cambios del evento, sin alterar reservas históricas

##### R07F03T03 · Restringir la gestión al establecimiento autorizado

Integrar las operaciones de eventos con las comprobaciones de autenticación y autorización de R02.

Un gestor únicamente podrá administrar eventos asociados a su establecimiento.

La autorización deberá comprobarse en el backend, independientemente de las restricciones visibles en la interfaz.

- **R07F03T03P01:** modificar como gestor un evento propio y comprobar que se permite
- **R07F03T03P02:** intentar modificar un evento de otro establecimiento y comprobar que se rechaza
- **R07F03T03P03:** manipular el identificador del evento en una petición y comprobar que no se elude la autorización
- **R07F03T03P04:** comprobar que el administrador general puede gestionar eventos de distintos establecimientos
- **R07F03T03P05:** comprobar que un usuario registrado sin rol administrativo no puede crear ni modificar eventos

##### R07F03T04 · Implementar las interfaces de gestión de eventos

Crear las interfaces privadas necesarias para que los perfiles autorizados consulten, creen y editen eventos.

El gestor deberá trabajar únicamente con los eventos de su establecimiento.

La interfaz deberá adaptar los campos disponibles a la modalidad seleccionada.

Los formularios de creación y edición deberán permitir introducir las fechas y horas de inicio y finalización prevista, aplicando las validaciones temporales correspondientes.

- **R07F03T04P01:** acceder como gestor y comprobar que se muestran sus eventos
- **R07F03T04P02:** crear un evento desde la interfaz y comprobar que queda registrado
- **R07F03T04P03:** seleccionar la modalidad informativa y comprobar que no se exigen campos de reserva
- **R07F03T04P04:** seleccionar una modalidad reservable y comprobar que se solicitan capacidad, periodo y coste
- **R07F03T04P05:** acceder como administrador general y comprobar que puede gestionar eventos de distintos establecimientos
- **R07F03T04P06:** crear un evento desde la interfaz y comprobar que se solicitan y validan las fechas y horas de inicio y finalización prevista

---

#### R07F04 · Protección de eventos con reservas confirmadas

El sistema debe impedir que las modificaciones de un evento invaliden las condiciones esenciales de las reservas ya confirmadas.

Cuando existan reservas confirmadas:

- podrán modificarse las descripciones y las imágenes
- podrá aumentarse la capacidad
- podrá reducirse la capacidad sin bajar del número de reservas confirmadas
- no podrán modificarse las fechas y horas de inicio y finalización prevista, el establecimiento ni la condición de acceso

Estas comprobaciones deberán integrarse con la información de reservas gestionada por R10.

El coste en créditos de un evento no podrá modificarse mientras existan reservas confirmadas. Esta restricción se integra con R10F05T04.

##### R07F04T01 · Consultar las reservas confirmadas de un evento

Implementar la consulta necesaria para determinar si un evento tiene reservas confirmadas y conocer su número.

La comprobación utilizará los datos del sistema general de reservas.

Las reservas canceladas no deberán contarse como plazas confirmadas.

- **R07F04T01P01:** consultar un evento sin reservas y comprobar que el número de reservas confirmadas es cero
- **R07F04T01P02:** consultar un evento con varias reservas confirmadas y comprobar que se obtiene el número correcto
- **R07F04T01P03:** cancelar una reserva y comprobar que deja de contar como confirmada
- **R07F04T01P04:** comprobar que la consulta se utiliza al validar modificaciones que dependan de las reservas existentes

##### R07F04T02 · Bloquear modificaciones de condiciones esenciales

Impedir la modificación de las fechas y horas de inicio y finalización prevista, el establecimiento y la modalidad de acceso cuando el evento tenga reservas confirmadas.

El bloqueo deberá aplicarse desde el backend.

- **R07F04T02P01:** intentar modificar la fecha de un evento con reservas confirmadas y comprobar que se rechaza
- **R07F04T02P02:** intentar modificar las horas de inicio o finalización prevista de un evento con reservas confirmadas y comprobar que ambas operaciones se rechazan
- **R07F04T02P03:** intentar cambiar su establecimiento y comprobar que se rechaza
- **R07F04T02P04:** intentar modificar la modalidad de acceso de un evento con reservas confirmadas, incluida su conversión a informativo, y comprobar que se rechaza, conservando su modalidad, datos de reserva e históricos
- **R07F04T02P05:** comprobar que las operaciones rechazadas conservan los valores originales; ejecutar simultáneamente una conversión a informativo y una confirmación de reserva; comprobar que no se confirma una reserva en un evento convertido ni se convierte uno con reservas confirmadas, y que la operación rechazada conserva los valores originales
- **R07F04T02P06:** intentar modificar la fecha de finalización prevista de un evento con reservas confirmadas y comprobar que se rechaza

##### R07F04T03 · Controlar las modificaciones de capacidad

Permitir que la capacidad de un evento reservable aumente o disminuya, siempre que el resultado no sea inferior al número de reservas confirmadas.

La comprobación deberá realizarse de forma consistente con el estado de las reservas para evitar que una operación concurrente invalide el límite.

- **R07F04T03P01:** aumentar la capacidad de un evento y comprobar que se actualiza
- **R07F04T03P02:** reducir la capacidad manteniéndola por encima del número de reservas confirmadas y comprobar que se permite
- **R07F04T03P03:** establecer una capacidad igual al número de reservas confirmadas y comprobar que se permite
- **R07F04T03P04:** intentar reducirla por debajo del número de reservas confirmadas y comprobar que se rechaza
- **R07F04T03P05:** comprobar que la capacidad no queda por debajo de las reservas confirmadas ante operaciones simultáneas

##### R07F04T04 · Permitir modificaciones descriptivas

Permitir la actualización de descripciones e imágenes de un evento aunque ya tenga reservas confirmadas.

Estas modificaciones no deberán alterar las condiciones esenciales protegidas.

- **R07F04T04P01:** modificar la descripción de un evento con reservas confirmadas y comprobar que se permite
- **R07F04T04P02:** modificar sus imágenes y comprobar que los cambios se conservan
- **R07F04T04P03:** comprobar que la edición descriptiva no modifica las fechas y horas de inicio y finalización prevista, el establecimiento ni la condición de acceso

---

#### R07F05 · Publicación, retirada y cancelación de eventos

El sistema debe permitir publicar, retirar del catálogo y cancelar eventos mediante operaciones diferenciadas.

Los gestores podrán realizar estas operaciones sobre los eventos de su establecimiento.

El administrador general podrá realizarlas sobre cualquier establecimiento.

La retirada de un evento del catálogo público no deberá utilizarse para eludir la gestión de reservas futuras confirmadas.

Cuando existan reservas futuras confirmadas y el evento deba dejar de celebrarse, se deberá utilizar la cancelación.

La cancelación del evento deberá integrarse con R10 para cancelar las reservas afectadas y con R04 para devolver los créditos correspondientes.

La cancelación de un evento únicamente estará permitida antes de su fecha y hora de finalización prevista, incluso cuando no existan reservas confirmadas.

Una vez alcanzada la finalización prevista, el evento conservará su estado y su historial. Las posibles compensaciones posteriores se realizarán mediante los ajustes administrativos de créditos de R04, sin cancelar las reservas históricas.

Las operaciones deberán conservar la información histórica necesaria para su trazabilidad.

##### R07F05T01 · Implementar la publicación de eventos

Implementar la operación que permita publicar un evento válido desde los perfiles autorizados.

La publicación deberá hacer que el evento sea accesible desde la agenda pública.

El gestor podrá publicar directamente los eventos de su establecimiento, sin aprobación del administrador general.

- **R07F05T01P01:** publicar un evento como gestor y comprobar que aparece en la agenda pública
- **R07F05T01P02:** publicar un evento como administrador general y comprobar que se permite
- **R07F05T01P03:** intentar publicar un evento con información obligatoria incompleta y comprobar que se rechaza
- **R07F05T01P04:** intentar publicar un evento de otro establecimiento como gestor y comprobar que se rechaza

##### R07F05T02 · Implementar la retirada de eventos

Implementar una operación que permita retirar un evento del catálogo público cuando no existan reservas futuras confirmadas.

La retirada no eliminará físicamente el evento ni su información histórica.

- **R07F05T02P01:** retirar un evento sin reservas futuras confirmadas y comprobar que deja de aparecer en la agenda pública
- **R07F05T02P02:** intentar retirar un evento con reservas futuras confirmadas y comprobar que se rechaza
- **R07F05T02P03:** comprobar que las reservas canceladas no impiden por sí solas la retirada
- **R07F05T02P04:** retirar un evento sin reservas futuras confirmadas, pero con reservas históricas, y comprobar que estas se conservan
- **R07F05T02P05:** comprobar que una retirada rechazada mantiene el estado anterior del evento

##### R07F05T03 · Implementar la cancelación de eventos

Implementar la operación que permita cancelar un evento cuando no vaya a celebrarse o deba interrumpirse antes de su finalización prevista.

La cancelación solamente podrá realizarse antes de la fecha y hora de finalización prevista del evento.

El backend deberá comprobar este límite temporal y rechazar la cancelación cuando el evento ya haya finalizado, aunque no tenga reservas confirmadas.

La cancelación deberá impedir nuevas reservas.

Cuando el evento tenga reservas confirmadas, la operación se integrará con R10 para cancelarlas y con R04 para devolver los créditos efectivamente consumidos.

La cancelación del evento y las operaciones asociadas deberán mantener un estado consistente.

- **R07F05T03P01:** cancelar un evento sin reservas y comprobar que queda registrado como cancelado
- **R07F05T03P02:** cancelar un evento con reservas confirmadas y comprobar que estas dejan de estar activas
- **R07F05T03P03:** comprobar que los créditos consumidos por las reservas canceladas son devueltos
- **R07F05T03P04:** comprobar que no se producen devoluciones duplicadas
- **R07F05T03P05:** intentar realizar una nueva reserva sobre un evento cancelado y comprobar que se rechaza
- **R07F05T03P06:** comprobar que una operación de cancelación fallida no deja incoherentes el evento, sus reservas y los movimientos de créditos
- **R07F05T03P07:** cancelar un evento después de su inicio, pero antes de su finalización prevista, y comprobar que se permite
- **R07F05T03P08:** intentar cancelar un evento exactamente en su fecha y hora de finalización prevista y comprobar que se rechaza
- **R07F05T03P09:** intentar cancelar un evento finalizado sin reservas confirmadas y comprobar que se rechaza
- **R07F05T03P10:** comprobar que una cancelación rechazada por finalización conserva el estado del evento, sus reservas y los movimientos de créditos

##### R07F05T04 · Conservar el historial de los eventos

Implementar la conservación de los datos y estados necesarios para identificar los eventos retirados o cancelados.

La cancelación no deberá eliminar los registros históricos de las reservas ni los movimientos de créditos asociados.

- **R07F05T04P01:** retirar un evento y comprobar que continúa disponible para consulta administrativa
- **R07F05T04P02:** cancelar un evento y comprobar que se conserva su información
- **R07F05T04P03:** comprobar que se mantiene la relación histórica entre el evento y sus reservas canceladas
- **R07F05T04P04:** comprobar que los movimientos de créditos asociados a las cancelaciones pueden consultarse en su historial

##### R07F05T05 · Implementar las acciones de publicación y cancelación en la interfaz

Incorporar a las interfaces de gestión las acciones necesarias para publicar, retirar y cancelar eventos.

Cuando una retirada sea rechazada por la existencia de reservas futuras confirmadas, deberá informarse del motivo.

Las acciones disponibles deberán respetar los permisos del perfil autenticado.

La interfaz no deberá permitir completar la cancelación de eventos cuya fecha y hora de finalización prevista ya se haya alcanzado.

La comprobación definitiva corresponderá al backend.

- **R07F05T05P01:** publicar un evento desde la interfaz y comprobar que aparece públicamente
- **R07F05T05P02:** retirar un evento sin reservas futuras confirmadas y comprobar que desaparece de la agenda
- **R07F05T05P03:** intentar retirar un evento con reservas futuras confirmadas y comprobar que se informa del impedimento
- **R07F05T05P04:** cancelar un evento desde la interfaz y comprobar que se refleja su nuevo estado
- **R07F05T05P05:** comprobar que un gestor no dispone de acciones de gestión sobre eventos de otros establecimientos
- **R07F05T05P06:** consultar desde la interfaz administrativa un evento finalizado y comprobar que no puede completarse su cancelación

---

### R08 · Salidas organizadas

**Requisito:** CafeRacer debe permitir publicar y gestionar salidas en moto organizadas por sus establecimientos, vinculadas a una ruta y reservadas a usuarios con una membresía activa.

**Ámbito confirmado:** Este requisito comprende:

- consulta pública de salidas publicadas
- establecimiento organizador
- ruta asociada
- fecha y hora de inicio
- fecha y hora de finalización prevista
- punto de encuentro
- capacidad
- periodo de inscripción
- coste en créditos
- condiciones o información específica de participación
- publicación
- retirada
- cancelación
- gestión de las salidas del propio establecimiento por parte de su gestor
- gestión global por parte del administrador general
- publicación directa de salidas por los gestores autorizados
- utilización de rutas publicadas o rutas no publicadas gestionadas por el establecimiento
- protección de las condiciones esenciales cuando existan reservas confirmadas
- modificación de capacidad sin reducirla por debajo de las reservas confirmadas
- retirada condicionada a la ausencia de reservas futuras confirmadas
- cancelación de reservas asociadas y devolución de créditos cuando se cancele la salida
- conservación del historial y de la ruta asociada

Toda salida organizada por CafeRacer deberá disponer de una ruta asociada.

La reserva de una plaza requerirá una membresía activa.

La creación de salidas por parte de usuarios registrados, socios, grupos de amigos o clubes queda fuera del alcance inicial de la aplicación.

La lógica común de reservas se desarrollará dentro de `R10 · Sistema de reservas`.

Las salidas organizadas tendrán una ruta asociada obligatoria, que podrá ser una ruta publicada del catálogo general o una ruta no publicada gestionada por el establecimiento organizador.

Los gestores podrán publicar directamente las salidas de su establecimiento, sin aprobación previa del administrador general.

La consulta de las salidas publicadas será pública, pero la reserva de plazas requerirá una membresía activa.

Las salidas tendrán capacidad limitada y un coste configurable en créditos, que podrá ser igual a cero.

Cuando existan reservas confirmadas, podrán modificarse los contenidos descriptivos y las imágenes de la salida.

La capacidad podrá aumentarse o reducirse siempre que no quede por debajo del número de reservas confirmadas.

Los cambios de las fechas y horas de inicio y finalización prevista, del punto de encuentro, del establecimiento organizador o de la ruta asociada quedarán bloqueados mientras existan reservas confirmadas.

La retirada de una salida del catálogo público solo estará permitida cuando no existan reservas futuras confirmadas.

Cuando una salida con reservas confirmadas deba dejar de celebrarse, deberá cancelarse. Esta operación invalidará las reservas asociadas y devolverá los créditos consumidos mediante el sistema general de reservas.

No se desarrollarán mecanismos adicionales de notificación automática ni reprogramación de salidas dentro del alcance inicial.

#### R08F01 · Información y estructura de las salidas organizadas

El sistema debe permitir almacenar salidas en moto organizadas por los establecimientos CafeRacer.

Una salida representa una actividad programada con fecha y hora de inicio y de finalización prevista, vinculada a un establecimiento y a una ruta existente.

Cada salida dispondrá de:

- título
- establecimiento organizador
- ruta asociada
- fecha y hora de inicio
- fecha y hora de finalización prevista
- punto de encuentro
- capacidad máxima
- periodo de inscripción
- coste en créditos
- condiciones o información específica de participación
- imágenes, cuando corresponda
- estado de publicación
- estado de cancelación

La ruta asociada será obligatoria y podrá reutilizarse en diferentes salidas.

##### R08F01T01 · Representar la información de las salidas

Implementar la persistencia necesaria para almacenar las salidas organizadas y sus características.

El modelo deberá conservar las relaciones de cada salida con su establecimiento organizador y su ruta asociada.

También deberá permitir distinguir su estado de publicación y cancelación.

La representación lógica se recoge en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional) y está materializada en PostgreSQL.

- **R08F01T01P01:** registrar una salida y comprobar que se conservan sus datos principales
- **R08F01T01P02:** comprobar que la salida queda asociada al establecimiento correspondiente
- **R08F01T01P03:** comprobar que la salida conserva su relación con la ruta seleccionada
- **R08F01T01P04:** registrar distintas salidas asociadas a una misma ruta y comprobar que todas las relaciones se conservan
- **R08F01T01P05:** comprobar que pueden distinguirse los estados de publicación y cancelación
- **R08F01T01P06:** registrar una salida y comprobar que conserva correctamente sus fechas y horas de inicio y finalización prevista

##### R08F01T02 · Validar la información de las salidas

Implementar en el backend las validaciones necesarias para registrar y modificar salidas organizadas.

Como mínimo, deberán comprobarse:

- existencia de un título
- establecimiento organizador válido
- ruta asociada válida
- fecha y hora de inicio
- fecha y hora de finalización prevista
- punto de encuentro
- capacidad positiva
- periodo de inscripción coherente con la fecha de la actividad
- coste en créditos entero y no negativo

La fecha y hora de finalización prevista deberán ser posteriores a las de inicio.

Se permitirán salidas que comiencen un día y finalicen en una fecha posterior.

El periodo de inscripción tendrá apertura inclusiva y cierre exclusivo, `[apertura, cierre)`, con apertura anterior al cierre. El cierre deberá ser anterior o igual al inicio de la actividad; el cierre exacto queda fuera de las inscripciones admitidas.

Estas comprobaciones deberán realizarse en el backend.

- **R08F01T02P01:** registrar una salida con información válida y comprobar que se acepta
- **R08F01T02P02:** intentar registrar una salida sin ruta asociada y comprobar que se rechaza
- **R08F01T02P03:** intentar registrar una salida sin punto de encuentro y comprobar que se rechaza
- **R08F01T02P04:** introducir una capacidad nula o negativa y comprobar que se rechaza
- **R08F01T02P05:** introducir apertura igual o posterior al cierre, o cierre posterior al inicio de la salida, y comprobar que se rechaza
- **R08F01T02P06:** registrar una salida con coste de cero créditos y comprobar que se acepta
- **R08F01T02P07:** introducir un coste negativo y comprobar que se rechaza
- **R08F01T02P08:** intentar registrar una salida cuya finalización prevista sea anterior o igual al inicio y comprobar que se rechaza
- **R08F01T02P09:** registrar una salida que comience un día y finalice al siguiente y comprobar que se acepta
- **R08F01T02P10:** intentar registrar una salida sin fecha y hora de finalización prevista y comprobar que se rechaza
- **R08F01T02P11:** registrar una salida cuyo cierre de inscripción coincida con el inicio de la actividad, manteniendo apertura anterior, y comprobar que se acepta

##### R08F01T03 · Validar la ruta asociada

Integrar la selección de rutas con las reglas de gestión y autorización establecidas en R06.

Un gestor podrá asociar a las salidas de su establecimiento:

- rutas publicadas del catálogo general
- rutas no publicadas que continúen bajo gestión de su establecimiento

El administrador general podrá utilizar las rutas disponibles dentro de su ámbito global de gestión.

La existencia de una ruta no publicada no impedirá utilizarla en una salida autorizada, pero deberá tener el recorrido completo y correctamente ordenado antes de asociarla.

- **R08F01T03P01:** asociar una ruta publicada a una salida y comprobar que se permite
- **R08F01T03P02:** asociar una ruta no publicada gestionada por el mismo establecimiento y comprobar que se permite
- **R08F01T03P03:** intentar asociar como gestor una ruta no publicada de otro establecimiento y comprobar que se rechaza
- **R08F01T03P04:** comprobar que una ruta asociada a una salida no se publica automáticamente en el catálogo general
- **R08F01T03P05:** comprobar que las relaciones con las rutas se mantienen cuando estas son retiradas posteriormente del catálogo público
- **R08F01T03P06:** intentar asociar una ruta no publicada incompleta y comprobar que se rechaza; completar y ordenar el recorrido y comprobar que se admite dentro del ámbito autorizado

---

#### R08F02 · Consulta pública de salidas organizadas

El sistema debe ofrecer una consulta pública de las salidas organizadas publicadas por CafeRacer.

Cualquier visitante podrá consultar su información sin iniciar sesión.

Las fichas deberán mostrar los datos de la actividad y las características necesarias del recorrido asociado.

La ruta podrá ser pública o no estar publicada en el catálogo general.

La consulta pública de una salida no concederá permiso para reservar una plaza ni para descargar recursos exclusivos para miembros.

##### R08F02T01 · Implementar la consulta pública de salidas

Implementar en el backend las operaciones necesarias para obtener las salidas publicadas y consultar su información individual.

Las salidas no publicadas deberán quedar excluidas de estas consultas públicas.

- **R08F02T01P01:** consultar las salidas publicadas sin autenticación y comprobar que se obtienen correctamente
- **R08F02T01P02:** comprobar que las salidas no publicadas quedan excluidas del listado
- **R08F02T01P03:** consultar una salida publicada y comprobar que se recupera su información
- **R08F02T01P04:** comprobar que la respuesta permite identificar su establecimiento y su ruta asociada

##### R08F02T02 · Implementar el listado y las fichas públicas

Crear las interfaces públicas necesarias para consultar las salidas organizadas y acceder a sus fichas.

Las fichas deberán presentar:

- título y descripción
- establecimiento organizador
- fechas y horas de inicio y finalización prevista
- punto de encuentro
- características del recorrido
- condiciones de participación
- capacidad y disponibilidad
- coste en créditos

La disponibilidad de plazas se obtendrá del sistema general de reservas.

- **R08F02T02P01:** acceder al listado de salidas sin iniciar sesión
- **R08F02T02P02:** seleccionar una salida y comprobar que se presenta su información
- **R08F02T02P03:** comprobar que se muestran correctamente las condiciones de participación
- **R08F02T02P04:** comprobar que se informa de la necesidad de disponer de una membresía activa para reservar
- **R08F02T02P05:** comprobar que la consulta pública no requiere disponer de una cuenta registrada
- **R08F02T02P06:** consultar la ficha pública de una salida y comprobar que muestra correctamente las fechas y horas de inicio y finalización prevista

##### R08F02T03 · Mostrar el recorrido de la salida

Integrar la ficha de la salida con la información de la ruta asociada definida en R06.

La presentación deberá mostrar las principales características del recorrido y sus puntos de paso, aunque la ruta no se encuentre publicada de forma independiente.

No será necesario desarrollar un visor de navegación adicional.

El acceso a archivos GPX continuará sometido a las condiciones de autorización definidas en R06.

- **R08F02T03P01:** consultar una salida vinculada a una ruta publicada y comprobar que se muestra la información del recorrido
- **R08F02T03P02:** consultar una salida vinculada a una ruta no publicada y comprobar que se muestran sus características
- **R08F02T03P03:** comprobar que los puntos del recorrido se presentan en el orden establecido
- **R08F02T03P04:** comprobar que mostrar una ruta no publicada desde una salida no la incorpora al catálogo general
- **R08F02T03P05:** comprobar que la consulta pública de la salida no permite obtener un archivo GPX exclusivo sin autorización

---

#### R08F03 · Gestión de salidas por perfiles autorizados

El sistema debe permitir que los gestores creen y administren las salidas organizadas por su establecimiento.

El administrador general podrá gestionar las salidas de cualquier establecimiento.

Las operaciones de creación y modificación deberán respetar las validaciones y restricciones de las salidas.

La creación de actividades por usuarios registrados, socios o grupos externos queda fuera del alcance inicial.

##### R08F03T01 · Implementar la creación de salidas

Implementar en el backend la operación que permita crear salidas organizadas a los perfiles autorizados.

Cuando la operación sea realizada por un gestor, la salida deberá quedar vinculada a su establecimiento.

El administrador general podrá crear salidas para cualquiera de los establecimientos.

- **R08F03T01P01:** crear una salida como gestor y comprobar que queda asociada a su establecimiento
- **R08F03T01P02:** crear una salida como administrador general para otro establecimiento y comprobar que se permite
- **R08F03T01P03:** comprobar que la salida creada conserva su ruta y condiciones de participación
- **R08F03T01P04:** intentar crear una salida como usuario registrado sin rol administrativo y comprobar que se rechaza

##### R08F03T02 · Implementar la modificación de salidas

Implementar las operaciones necesarias para que los perfiles autorizados modifiquen la información de las salidas.

Las modificaciones deberán respetar las restricciones aplicables cuando existan reservas confirmadas.

- **R08F03T02P01:** modificar una salida propia como gestor y comprobar que se conservan los cambios permitidos
- **R08F03T02P02:** modificar una salida como administrador general y comprobar que se permite
- **R08F03T02P03:** comprobar que pueden modificarse las condiciones de una salida sin reservas confirmadas
- **R08F03T02P04:** comprobar que la edición aplica las validaciones correspondientes

##### R08F03T03 · Restringir la gestión al establecimiento autorizado

Integrar las operaciones de salidas con las comprobaciones de autenticación y autorización de R02.

Un gestor únicamente podrá administrar las salidas pertenecientes a su establecimiento.

Las comprobaciones deberán realizarse en el backend y no depender exclusivamente de la interfaz.

- **R08F03T03P01:** modificar como gestor una salida de su establecimiento y comprobar que se permite
- **R08F03T03P02:** intentar modificar una salida de otro establecimiento y comprobar que se rechaza
- **R08F03T03P03:** manipular el identificador de la salida en una petición y comprobar que no se elude la autorización
- **R08F03T03P04:** comprobar que el administrador general puede gestionar salidas de distintos establecimientos
- **R08F03T03P05:** comprobar que un usuario sin permisos administrativos no puede utilizar las operaciones de gestión

##### R08F03T04 · Implementar las interfaces de gestión de salidas

Crear las interfaces privadas necesarias para consultar, crear y modificar salidas organizadas.

La selección de rutas deberá respetar las restricciones de R06.

El gestor deberá trabajar únicamente con las salidas correspondientes a su establecimiento.

Los formularios de creación y edición deberán permitir introducir las fechas y horas de inicio y finalización prevista, aplicando las validaciones temporales correspondientes.

- **R08F03T04P01:** acceder como gestor y comprobar que puede consultar las salidas de su establecimiento
- **R08F03T04P02:** crear una salida desde la interfaz y comprobar que queda registrada
- **R08F03T04P03:** seleccionar una ruta publicada y comprobar que puede asociarse a una nueva salida
- **R08F03T04P04:** seleccionar una ruta no publicada propia y comprobar que puede utilizarse
- **R08F03T04P05:** comprobar que no se ofrecen al gestor rutas no publicadas de otros establecimientos
- **R08F03T04P06:** acceder como administrador general y comprobar que puede gestionar salidas de distintos establecimientos
- **R08F03T04P07:** crear una salida desde la interfaz y comprobar que se solicitan y validan las fechas y horas de inicio y finalización prevista

---

#### R08F04 · Protección de salidas con reservas confirmadas

El sistema debe impedir que las modificaciones de una salida alteren las condiciones esenciales de las reservas ya confirmadas.

Cuando existan reservas confirmadas:

- podrán modificarse las descripciones y las imágenes
- podrá aumentarse la capacidad
- podrá reducirse la capacidad sin bajar del número de reservas confirmadas
- no podrán modificarse las fechas y horas de inicio y finalización prevista, el punto de encuentro, el establecimiento ni la ruta asociada

Las comprobaciones deberán utilizar la información del sistema general de reservas definido en R10.

La protección también se extenderá indirectamente al recorrido de la ruta asociada, conforme a R06, para impedir que se modifiquen sus características esenciales sin sustituir formalmente la ruta de la salida.

El coste en créditos de una salida organizada no podrá modificarse mientras existan reservas confirmadas. Esta restricción se integra con R10F05T04.

##### R08F04T01 · Consultar las reservas confirmadas de una salida

Implementar la consulta necesaria para determinar si una salida tiene reservas confirmadas y conocer su número.

Las reservas canceladas no deberán contar como plazas confirmadas.

- **R08F04T01P01:** consultar una salida sin reservas y comprobar que su número de reservas confirmadas es cero
- **R08F04T01P02:** consultar una salida con varias reservas confirmadas y comprobar que se obtiene el número correcto
- **R08F04T01P03:** cancelar una reserva y comprobar que deja de contar como confirmada
- **R08F04T01P04:** comprobar que esta información se utiliza al validar las modificaciones de la salida

##### R08F04T02 · Bloquear modificaciones de condiciones esenciales

Impedir la modificación de las fechas y horas de inicio y finalización prevista, el punto de encuentro, el establecimiento y la ruta asociada cuando existan reservas confirmadas.

La restricción deberá aplicarse en el backend.

- **R08F04T02P01:** intentar modificar la fecha de una salida con reservas confirmadas y comprobar que se rechaza
- **R08F04T02P02:** intentar modificar las horas de inicio o finalización prevista de una salida con reservas confirmadas y comprobar que ambas operaciones se rechazan
- **R08F04T02P03:** intentar modificar el punto de encuentro y comprobar que se rechaza
- **R08F04T02P04:** intentar cambiar el establecimiento organizador y comprobar que se rechaza
- **R08F04T02P05:** intentar sustituir la ruta asociada y comprobar que se rechaza
- **R08F04T02P06:** comprobar que las operaciones rechazadas conservan los valores originales
- **R08F04T02P07:** intentar modificar la fecha de finalización prevista de una salida con reservas confirmadas y comprobar que se rechaza
- **R08F04T02P08:** intentar alterar indirectamente el recorrido de una salida no finalizada con reservas confirmadas mediante la modificación de su ruta asociada y comprobar que se rechaza

##### R08F04T03 · Controlar las modificaciones de capacidad

Permitir que la capacidad de una salida aumente o disminuya siempre que el resultado no sea inferior al número de reservas confirmadas.

La comprobación deberá mantener la consistencia de la capacidad frente a operaciones de reserva simultáneas.

- **R08F04T03P01:** aumentar la capacidad de una salida y comprobar que se actualiza
- **R08F04T03P02:** reducir la capacidad manteniéndola por encima del número de reservas confirmadas y comprobar que se permite
- **R08F04T03P03:** establecer una capacidad igual al número de reservas confirmadas y comprobar que se permite
- **R08F04T03P04:** intentar reducirla por debajo del número de reservas confirmadas y comprobar que se rechaza
- **R08F04T03P05:** comprobar que las operaciones simultáneas no producen una capacidad inferior al número de reservas confirmadas

##### R08F04T04 · Permitir modificaciones descriptivas

Permitir la actualización de descripciones e imágenes aunque una salida tenga reservas confirmadas.

Estas modificaciones no deberán alterar las condiciones esenciales protegidas.

- **R08F04T04P01:** modificar la descripción de una salida con reservas confirmadas y comprobar que se permite
- **R08F04T04P02:** modificar sus imágenes y comprobar que los cambios se conservan
- **R08F04T04P03:** comprobar que una modificación descriptiva no altera las fechas y horas de inicio y finalización prevista, la ruta, el punto de encuentro ni el establecimiento organizador

---

#### R08F05 · Publicación, retirada y cancelación de salidas

El sistema debe permitir publicar, retirar del catálogo y cancelar salidas organizadas mediante operaciones diferenciadas.

Los gestores podrán realizar estas operaciones sobre las salidas de su establecimiento.

El administrador general podrá realizarlas sobre las salidas de cualquier establecimiento.

La retirada de una salida del catálogo público no deberá utilizarse para eludir la gestión de reservas futuras confirmadas.

Cuando existan reservas futuras confirmadas y la salida deba dejar de celebrarse, deberá utilizarse la cancelación.

La cancelación de una salida deberá integrarse con R10 para cancelar las reservas afectadas y con R04 para devolver los créditos correspondientes.

La cancelación de una salida únicamente estará permitida antes de su fecha y hora de finalización prevista, incluso cuando no existan reservas confirmadas.

Una vez alcanzada la finalización prevista, la salida conservará su estado y su historial. Las posibles compensaciones posteriores se realizarán mediante los ajustes administrativos de créditos de R04, sin cancelar las reservas históricas.

Las operaciones deberán conservar el historial necesario para su trazabilidad.

##### R08F05T01 · Implementar la publicación de salidas

Implementar la operación que permita publicar una salida válida desde los perfiles autorizados.

La publicación hará que la salida resulte accesible desde la consulta pública.

El gestor podrá publicar directamente las salidas de su establecimiento.

- **R08F05T01P01:** publicar una salida como gestor y comprobar que aparece en el listado público
- **R08F05T01P02:** publicar una salida como administrador general y comprobar que se permite
- **R08F05T01P03:** intentar publicar una salida sin ruta asociada y comprobar que se rechaza
- **R08F05T01P04:** intentar publicar una salida con información obligatoria incompleta y comprobar que se rechaza
- **R08F05T01P05:** intentar publicar como gestor una salida de otro establecimiento y comprobar que se rechaza

##### R08F05T02 · Implementar la retirada de salidas

Implementar una operación que permita retirar una salida del catálogo público cuando no existan reservas futuras confirmadas.

La retirada no eliminará físicamente la salida ni su información histórica.

- **R08F05T02P01:** retirar una salida sin reservas futuras confirmadas y comprobar que deja de aparecer públicamente
- **R08F05T02P02:** intentar retirar una salida con reservas futuras confirmadas y comprobar que se rechaza
- **R08F05T02P03:** comprobar que las reservas canceladas no impiden por sí solas la retirada
- **R08F05T02P04:** retirar una salida con reservas históricas y comprobar que estas se conservan
- **R08F05T02P05:** comprobar que una retirada rechazada mantiene el estado anterior de la salida

##### R08F05T03 · Implementar la cancelación de salidas

Implementar la operación que permita cancelar una salida cuando no vaya a celebrarse o deba interrumpirse antes de su finalización prevista.

La cancelación solamente podrá realizarse antes de la fecha y hora de finalización prevista de la salida.

El backend deberá comprobar este límite temporal y rechazar la cancelación cuando la salida ya haya finalizado, aunque no tenga reservas confirmadas.

La cancelación deberá impedir nuevas reservas.

Cuando existan reservas confirmadas, la operación se integrará con R10 para cancelarlas y con R04 para devolver los créditos efectivamente consumidos.

La cancelación de la salida y sus operaciones asociadas deberán mantener un estado consistente.

- **R08F05T03P01:** cancelar una salida sin reservas y comprobar que queda registrada como cancelada
- **R08F05T03P02:** cancelar una salida con reservas confirmadas y comprobar que estas dejan de estar activas
- **R08F05T03P03:** comprobar que se devuelven los créditos consumidos por las reservas canceladas
- **R08F05T03P04:** comprobar que no se producen devoluciones duplicadas
- **R08F05T03P05:** intentar reservar una plaza en una salida cancelada y comprobar que se rechaza
- **R08F05T03P06:** comprobar que una cancelación fallida no deja incoherentes la salida, sus reservas y los movimientos de créditos
- **R08F05T03P07:** cancelar una salida después de su inicio, pero antes de su finalización prevista, y comprobar que se permite
- **R08F05T03P08:** intentar cancelar una salida exactamente en su fecha y hora de finalización prevista y comprobar que se rechaza
- **R08F05T03P09:** intentar cancelar una salida finalizada sin reservas confirmadas y comprobar que se rechaza
- **R08F05T03P10:** comprobar que una cancelación rechazada por finalización conserva el estado de la salida, sus reservas y los movimientos de créditos

##### R08F05T04 · Conservar el historial de salidas

Implementar la conservación de los datos necesarios para identificar las salidas retiradas o canceladas.

La cancelación no deberá eliminar los registros históricos de las reservas ni los movimientos de créditos asociados.

La relación entre la salida y su ruta deberá conservarse para permitir consultar posteriormente el recorrido previsto.

- **R08F05T04P01:** retirar una salida y comprobar que sigue disponible para consulta administrativa
- **R08F05T04P02:** cancelar una salida y comprobar que se conserva su información
- **R08F05T04P03:** comprobar que se mantiene la relación histórica entre una salida y su ruta
- **R08F05T04P04:** comprobar que se conservan sus reservas canceladas
- **R08F05T04P05:** comprobar que los movimientos de créditos asociados pueden consultarse en el historial correspondiente

##### R08F05T05 · Implementar las acciones de publicación y cancelación en la interfaz

Incorporar a las interfaces de gestión las acciones necesarias para publicar, retirar y cancelar salidas.

Cuando una retirada sea rechazada por la existencia de reservas futuras confirmadas, deberá informarse del motivo.

Las acciones disponibles deberán respetar los permisos del perfil autenticado.

La interfaz no deberá permitir completar la cancelación de salidas cuya fecha y hora de finalización prevista ya se haya alcanzado.

La comprobación definitiva corresponderá al backend.

- **R08F05T05P01:** publicar una salida desde la interfaz y comprobar que aparece públicamente
- **R08F05T05P02:** retirar una salida sin reservas futuras confirmadas y comprobar que desaparece del listado público
- **R08F05T05P03:** intentar retirar una salida con reservas futuras confirmadas y comprobar que se informa del impedimento
- **R08F05T05P04:** cancelar una salida desde la interfaz y comprobar que se refleja su nuevo estado
- **R08F05T05P05:** comprobar que un gestor no dispone de acciones de gestión sobre salidas de otros establecimientos
- **R08F05T05P06:** consultar desde la interfaz administrativa una salida finalizada y comprobar que no puede completarse su cancelación

---

### R09 · Aparcamiento

**Requisito:** CafeRacer debe permitir consultar y gestionar la disponibilidad de aparcamiento para motos mediante bloques asociados a un establecimiento, una fecha, una franja horaria, una capacidad y, cuando corresponda, un coste en créditos.

**Implementación:** alcance local de I05.1 cerrado en `059d5e6` y `42ef9b7` para información, disponibilidad, gestión y edición de bloques e IF-18/IF-23. I05.4 añade confirmación y consumo de créditos, con el alcance de [API-B09](api/b09_reservas.md#estado-de-implementación-al-cierre-de-i054). I05.6 incorpora las cancelaciones completas con reintegros de R09F05; I05.7 verifica conjuntamente los escenarios descritos en su cierre local. Las evidencias y los límites se consolidan en el [seguimiento de implementación](#5-seguimiento-de-implementación) y en el [estado de API-B08](api/b08_aparcamiento.md#estado-de-implementación-al-cierre-de-i051), sin declarar R09 completo ni ejecutar todas sus pruebas previstas.

**Ámbito confirmado:** Este requisito comprende:

- bloques de disponibilidad por establecimiento
- fecha
- franja horaria
- capacidad
- coste en créditos configurable
- creación y modificación de bloques
- cancelación de bloques
- consulta de las reservas asociadas por perfiles autorizados
- gestión de los bloques del propio establecimiento por parte de su gestor
- gestión global por parte del administrador general
- reserva de bloques desde su creación hasta el comienzo de la franja horaria
- ausencia de solapamientos entre bloques activos de un mismo establecimiento
- protección de fecha, horario y establecimiento cuando existan reservas confirmadas
- modificación de capacidad sin reducirla por debajo de las reservas confirmadas
- cancelación de bloques con anulación de reservas y devolución de créditos
- conservación del historial de los bloques cancelados

CafeRacer gestionará la disponibilidad y capacidad de los bloques, pero no asignará al usuario un hueco físico concreto dentro del aparcamiento.

La lógica común de reservas se desarrollará dentro de `R10 · Sistema de reservas`.

Los bloques de aparcamiento estarán asociados a un establecimiento y dispondrán de una fecha, hora de inicio, hora de fin, capacidad y coste configurable en créditos, que podrá ser igual a cero.

Cada bloque estará disponible para nuevas reservas desde su creación hasta el comienzo de su franja horaria, siempre que no esté cancelado, existan plazas disponibles y se cumplan las condiciones generales de reserva.

No podrán existir bloques activos con franjas horarias solapadas dentro de un mismo establecimiento.

Los usuarios registrados podrán reservar una plaza sin necesidad de disponer de una membresía activa.

Cuando un bloque tenga reservas confirmadas, podrá modificarse su capacidad siempre que no quede por debajo del número de plazas reservadas.

Mientras existan reservas confirmadas, no podrán modificarse su fecha, horario ni establecimiento.

El coste en créditos de un bloque de aparcamiento no podrá modificarse mientras existan reservas confirmadas.

Los gestores podrán cancelar bloques de su establecimiento, incluso cuando existan reservas confirmadas.

La cancelación de un bloque provocará la cancelación de sus reservas y la devolución de los créditos efectivamente consumidos mediante los mecanismos generales de reservas y créditos.

No será necesario desarrollar un sistema independiente de publicación o retirada de bloques.

#### R09F01 · Información y estructura de los bloques de aparcamiento

El sistema debe permitir almacenar bloques de disponibilidad de aparcamiento asociados a los establecimientos CafeRacer.

Cada bloque representará un conjunto de plazas disponibles durante una franja horaria determinada.

La información incluirá:

- identificador
- establecimiento
- fecha
- hora de inicio
- hora de fin
- capacidad
- coste en créditos
- estado de cancelación

Los bloques no representarán plazas físicas individuales.

##### R09F01T01 · Representar los bloques de aparcamiento

Implementar la persistencia necesaria para almacenar los bloques y su relación con los establecimientos.

El modelo deberá permitir conocer la capacidad de cada bloque y distinguir los bloques disponibles de aquellos que hayan sido cancelados.

La representación lógica se recoge en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); la persistencia y representación de bloques se implementan en I05.1, con el alcance del [seguimiento](#5-seguimiento-de-implementación).

- **R09F01T01P01:** registrar un bloque y comprobar que se conservan sus datos principales
- **R09F01T01P02:** comprobar que queda asociado al establecimiento correspondiente
- **R09F01T01P03:** registrar varios bloques en diferentes fechas y comprobar que pueden distinguirse
- **R09F01T01P04:** comprobar que se conserva su capacidad y coste en créditos
- **R09F01T01P05:** comprobar que puede identificarse si un bloque está cancelado

##### R09F01T02 · Validar la información de los bloques

Implementar las validaciones necesarias para asegurar que los bloques presentan datos coherentes.

Como mínimo, deberán comprobarse:

- existencia de un establecimiento válido
- fecha y horario válidos
- coherencia entre el inicio y el fin de la franja
- capacidad positiva
- coste en créditos entero y no negativo

- **R09F01T02P01:** crear un bloque con datos válidos y comprobar que se acepta
- **R09F01T02P02:** intentar crear un bloque sin establecimiento válido y comprobar que se rechaza
- **R09F01T02P03:** intentar crear un bloque con una franja horaria incoherente y comprobar que se rechaza
- **R09F01T02P04:** introducir una capacidad nula o negativa y comprobar que se rechaza
- **R09F01T02P05:** crear un bloque con coste de cero créditos y comprobar que se acepta
- **R09F01T02P06:** introducir un coste negativo y comprobar que se rechaza

##### R09F01T03 · Impedir solapamientos entre bloques

Implementar una comprobación que impida registrar bloques activos con franjas horarias solapadas dentro de un mismo establecimiento.

La comprobación deberá aplicarse tanto durante la creación como al modificar los horarios de un bloque.

Los bloques cancelados no deberán impedir por sí solos la creación de nuevos bloques para la misma franja.

Se permitirán bloques consecutivos siempre que sus intervalos horarios no se superpongan.

- **R09F01T03P01:** crear dos bloques con franjas diferentes en un mismo establecimiento y comprobar que se permite
- **R09F01T03P02:** intentar crear dos bloques activos con horarios parcialmente solapados y comprobar que se rechaza
- **R09F01T03P03:** intentar crear un bloque con el mismo horario que otro activo del establecimiento y comprobar que se rechaza
- **R09F01T03P04:** crear bloques coincidentes en establecimientos diferentes y comprobar que se permite
- **R09F01T03P05:** crear dos bloques consecutivos sin solapamiento y comprobar que se permite
- **R09F01T03P06:** cancelar un bloque y comprobar que puede registrarse uno nuevo para la misma franja
- **R09F01T03P07:** intentar modificar un bloque provocando un solapamiento y comprobar que se rechaza

---

#### R09F02 · Consulta de disponibilidad de aparcamiento

El sistema debe permitir que los usuarios registrados consulten los bloques de aparcamiento disponibles.

La consulta deberá mostrar la fecha, la franja horaria, las plazas disponibles y el coste en créditos.

Un bloque comenzará a admitir reservas desde su creación, sin requerir una operación adicional de publicación.

Dejará de admitir nuevas reservas al comenzar su franja horaria.

Los bloques cancelados no estarán disponibles para nuevas reservas.

La disponibilidad efectiva deberá calcularse teniendo en cuenta las reservas confirmadas y la capacidad de cada bloque.

La creación efectiva de reservas corresponderá a R10.

##### R09F02T01 · Implementar la consulta de bloques disponibles

Implementar en el backend las operaciones necesarias para consultar los bloques de aparcamiento de los establecimientos.

La información deberá permitir distinguir los bloques disponibles de aquellos que ya no admitan nuevas reservas.

- **R09F02T01P01:** consultar los bloques de un establecimiento y comprobar que se obtienen correctamente
- **R09F02T01P02:** crear un bloque futuro y comprobar que queda disponible sin necesidad de publicarlo
- **R09F02T01P03:** comprobar que un bloque cancelado no se ofrece para nuevas reservas
- **R09F02T01P04:** comprobar que un bloque cuya franja ya ha comenzado no admite nuevas reservas
- **R09F02T01P05:** comprobar que se identifica correctamente el establecimiento al que pertenece cada bloque

##### R09F02T02 · Calcular las plazas disponibles

Integrar la capacidad de los bloques con las reservas confirmadas gestionadas por R10.

La disponibilidad se determinará a partir de la capacidad del bloque y del número de reservas confirmadas.

Las reservas canceladas no deberán ocupar plazas.

- **R09F02T02P01:** consultar un bloque sin reservas y comprobar que todas sus plazas están disponibles
- **R09F02T02P02:** consultar un bloque con reservas confirmadas y comprobar que se descuentan de la disponibilidad
- **R09F02T02P03:** cancelar una reserva y comprobar que deja de ocupar una plaza
- **R09F02T02P04:** consultar un bloque cuya capacidad esté completa y comprobar que no ofrece nuevas plazas
- **R09F02T02P05:** comprobar que la disponibilidad nunca presenta un número negativo de plazas

##### R09F02T03 · Implementar la interfaz de consulta de aparcamiento

Crear las interfaces necesarias para que el usuario registrado consulte la disponibilidad de aparcamiento por establecimiento y franja horaria.

La presentación deberá permitir conocer las condiciones de cada bloque antes de realizar una reserva.

- **R09F02T03P01:** consultar los bloques disponibles de un establecimiento desde la interfaz
- **R09F02T03P02:** comprobar que se muestran la fecha y las horas correspondientes
- **R09F02T03P03:** comprobar que se presentan la capacidad disponible y el coste en créditos
- **R09F02T03P04:** comprobar que un bloque sin plazas disponibles no permite iniciar una nueva reserva válida
- **R09F02T03P05:** comprobar que los bloques cancelados no aparecen como opciones reservables

---

#### R09F03 · Gestión de bloques por perfiles autorizados

El sistema debe permitir que los gestores creen y administren bloques de aparcamiento correspondientes a su establecimiento.

El administrador general podrá administrar los bloques de cualquier establecimiento.

Las operaciones deberán comprobar los permisos del perfil autenticado y respetar las validaciones del recurso.

##### R09F03T01 · Implementar la creación de bloques

Implementar en el backend una operación que permita crear bloques de aparcamiento a los perfiles autorizados.

Cuando la operación sea realizada por un gestor, el bloque deberá quedar asociado a su establecimiento.

El administrador general podrá crear bloques para cualquier establecimiento.

- **R09F03T01P01:** crear un bloque como gestor y comprobar que queda asociado a su establecimiento
- **R09F03T01P02:** crear un bloque como administrador general para otro establecimiento
- **R09F03T01P03:** comprobar que el bloque queda disponible para reservas desde su creación, cuando corresponda
- **R09F03T01P04:** intentar crear un bloque como usuario registrado sin rol administrativo y comprobar que se rechaza

##### R09F03T02 · Restringir la gestión al establecimiento autorizado

Integrar las operaciones de aparcamiento con las comprobaciones de autenticación y autorización definidas en R02.

Un gestor únicamente podrá administrar bloques pertenecientes a su establecimiento.

Las restricciones deberán aplicarse en el backend, independientemente de la interfaz.

- **R09F03T02P01:** gestionar como gestor un bloque de su establecimiento y comprobar que se permite
- **R09F03T02P02:** intentar modificar un bloque de otro establecimiento y comprobar que se rechaza
- **R09F03T02P03:** manipular el identificador de un bloque en una petición y comprobar que no se elude la autorización
- **R09F03T02P04:** comprobar que el administrador general puede gestionar bloques de distintos establecimientos
- **R09F03T02P05:** comprobar que un usuario sin permisos administrativos no puede utilizar las operaciones de gestión

##### R09F03T03 · Implementar la interfaz de gestión de aparcamiento

Crear una interfaz privada para que los gestores consulten y administren los bloques de su establecimiento.

El administrador general podrá utilizar las herramientas de gestión correspondientes sobre cualquier establecimiento.

- **R09F03T03P01:** acceder como gestor y comprobar que puede consultar los bloques de su establecimiento
- **R09F03T03P02:** crear un bloque desde la interfaz y comprobar que queda registrado
- **R09F03T03P03:** introducir información inválida y comprobar que se informa del error
- **R09F03T03P04:** intentar crear un bloque solapado y comprobar que la interfaz informa del rechazo
- **R09F03T03P05:** acceder como administrador general y comprobar que puede gestionar bloques de distintos establecimientos

---

#### R09F04 · Modificación de bloques con reservas confirmadas

El sistema debe permitir modificar los bloques de aparcamiento no cancelados antes de su finalización, respetando las reservas ya confirmadas. A partir del instante de fin inclusive, el gestor y el administrador general solo pueden consultar el histórico; tampoco se modifican bloques cancelados.

Cuando un bloque tenga reservas confirmadas:

- podrá aumentarse su capacidad
- podrá reducirse su capacidad sin quedar por debajo del número de reservas confirmadas
- no podrán modificarse su fecha, horario ni establecimiento

Cuando no existan reservas confirmadas, podrán modificarse estos datos respetando las validaciones generales y la ausencia de solapamientos.

La restricción de modificación del coste en créditos se integrará con R10F05T04.

##### R09F04T01 · Consultar las reservas confirmadas de un bloque

Implementar la consulta necesaria para determinar cuántas reservas confirmadas tiene un bloque.

Las reservas canceladas no deberán considerarse plazas ocupadas.

- **R09F04T01P01:** consultar un bloque sin reservas y comprobar que su número de reservas confirmadas es cero
- **R09F04T01P02:** consultar un bloque con reservas confirmadas y comprobar que se obtiene el número correcto
- **R09F04T01P03:** cancelar una reserva y comprobar que deja de contar como confirmada
- **R09F04T01P04:** comprobar que esta información se utiliza al validar las modificaciones del bloque

##### R09F04T02 · Proteger la fecha, el horario y el establecimiento

Impedir que se modifiquen la fecha, las horas o el establecimiento de un bloque que tenga reservas confirmadas.

La restricción deberá aplicarse en el backend.

- **R09F04T02P01:** intentar modificar la fecha de un bloque con reservas confirmadas y comprobar que se rechaza
- **R09F04T02P02:** intentar modificar su hora de inicio y comprobar que se rechaza
- **R09F04T02P03:** intentar modificar su hora de fin y comprobar que se rechaza
- **R09F04T02P04:** intentar modificar su establecimiento y comprobar que se rechaza
- **R09F04T02P05:** comprobar que las operaciones rechazadas conservan los valores originales

##### R09F04T03 · Controlar las modificaciones de capacidad

Permitir que la capacidad de un bloque aumente o disminuya siempre que el resultado no sea inferior al número de reservas confirmadas.

La comprobación deberá mantener la consistencia frente a nuevas reservas realizadas simultáneamente.

- **R09F04T03P01:** aumentar la capacidad de un bloque y comprobar que se actualiza
- **R09F04T03P02:** reducir su capacidad manteniéndola por encima del número de reservas confirmadas y comprobar que se permite
- **R09F04T03P03:** establecer una capacidad igual al número de reservas confirmadas y comprobar que se permite
- **R09F04T03P04:** intentar reducirla por debajo del número de reservas confirmadas y comprobar que se rechaza
- **R09F04T03P05:** comprobar que las operaciones simultáneas no producen una capacidad inferior a las reservas confirmadas

##### R09F04T04 · Implementar la edición de bloques

Implementar las operaciones y controles de interfaz necesarios para modificar bloques respetando las restricciones establecidas. Verificar el límite temporal en backend y presentar sin acciones de modificación los bloques finalizados o cancelados.

El detalle modal compartido por IF-23 e IF-33 utiliza el mismo formulario de gestión y conserva los históricos de solo lectura. La validación, los permisos y las protecciones transaccionales se contrastan con [API-B08](api/b08_aparcamiento.md#api-b084--edición-y-protección-por-reservas); las integraciones PostgreSQL del incremento están pendientes de ejecución y las comprobaciones ordinarias comunicadas se recogen en la [bitácora](10_bitacora_de_desarrollo.md#protección-de-bloques-de-aparcamiento-finalizados).

La interfaz deberá informar cuando una modificación no sea válida debido a reservas confirmadas o solapamientos.

- **R09F04T04P01:** modificar un bloque sin reservas y comprobar que se conservan los cambios
- **R09F04T04P02:** modificar la capacidad de un bloque con reservas confirmadas dentro de los límites permitidos
- **R09F04T04P03:** intentar modificar su horario con reservas confirmadas y comprobar que se informa del rechazo
- **R09F04T04P04:** intentar modificar un horario provocando un solapamiento y comprobar que se rechaza
- **R09F04T04P05:** comprobar que la interfaz no permite eludir las validaciones del backend

---

#### R09F05 · Cancelación de bloques de aparcamiento

El sistema debe permitir cancelar bloques de aparcamiento mediante una operación administrativa.

Los gestores podrán cancelar los bloques de su establecimiento.

El administrador general podrá cancelar bloques de cualquier establecimiento.

Un bloque podrá cancelarse aunque existan reservas confirmadas.

La cancelación de un bloque solamente estará permitida antes de la fecha y hora de finalización de su franja, incluso cuando no existan reservas confirmadas.

Podrá cancelarse un bloque cuya franja ya haya comenzado, siempre que todavía no haya finalizado.

Una vez alcanzada la finalización de la franja, el bloque conservará su estado y su historial. Las posibles compensaciones posteriores se realizarán mediante los ajustes administrativos de créditos de R04, sin modificar las reservas históricas.

La cancelación impedirá nuevas reservas y deberá integrarse con R10 para cancelar las reservas asociadas y con R04 para devolver los créditos efectivamente consumidos.

No será necesario desarrollar operaciones independientes de retirada o despublicación de bloques.

La cancelación deberá conservar el bloque y sus relaciones históricas.

##### R09F05T01 · Implementar la cancelación de bloques

Implementar una operación que permita cancelar un bloque de aparcamiento antes de la finalización de su franja horaria.

El backend deberá comprobar que la fecha y hora actuales sean anteriores a la finalización del bloque.

La cancelación deberá rechazarse cuando la franja haya finalizado, aunque no existan reservas confirmadas.

La cancelación deberá impedir nuevas reservas.

Cuando existan reservas confirmadas, deberán cancelarse mediante el sistema general de reservas y devolverse los créditos correspondientes.

El cambio de estado del bloque y las operaciones asociadas deberán mantener un resultado consistente.

- **R09F05T01P01:** cancelar un bloque sin reservas y comprobar que queda registrado como cancelado
- **R09F05T01P02:** cancelar un bloque con reservas confirmadas y comprobar que estas dejan de estar activas
- **R09F05T01P03:** comprobar que se devuelven los créditos consumidos por las reservas canceladas
- **R09F05T01P04:** comprobar que no se producen devoluciones duplicadas
- **R09F05T01P05:** intentar realizar una nueva reserva sobre un bloque cancelado y comprobar que se rechaza
- **R09F05T01P06:** comprobar que una cancelación fallida no deja incoherentes el bloque, sus reservas y los movimientos de créditos
- **R09F05T01P07:** cancelar un bloque después del comienzo de su franja, pero antes de su finalización, y comprobar que se permite
- **R09F05T01P08:** intentar cancelar un bloque exactamente en su fecha y hora de finalización y comprobar que se rechaza
- **R09F05T01P09:** intentar cancelar un bloque finalizado sin reservas confirmadas y comprobar que se rechaza
- **R09F05T01P10:** comprobar que una cancelación rechazada por finalización conserva el estado del bloque, sus reservas y los movimientos de créditos

##### R09F05T02 · Conservar el historial de los bloques

Implementar la conservación de los datos necesarios para identificar los bloques cancelados.

La cancelación no deberá eliminar físicamente el bloque ni los registros históricos de sus reservas y movimientos de créditos.

- **R09F05T02P01:** cancelar un bloque y comprobar que continúa disponible para consulta administrativa
- **R09F05T02P02:** comprobar que se conserva la relación entre el bloque y sus reservas canceladas
- **R09F05T02P03:** comprobar que los movimientos de créditos asociados permanecen consultables
- **R09F05T02P04:** comprobar que los bloques cancelados no impiden por sí solos crear nuevos bloques para la misma franja horaria

##### R09F05T03 · Implementar la cancelación desde la interfaz

Incorporar a la interfaz administrativa una acción para cancelar bloques de aparcamiento.

La interfaz deberá reflejar el estado de cancelación y evitar presentar el bloque como disponible para nuevas reservas.

La interfaz no deberá permitir completar la cancelación de bloques cuya fecha y hora de finalización ya se haya alcanzado.

La comprobación definitiva corresponderá al backend.

- **R09F05T03P01:** cancelar un bloque desde la interfaz de gestión y comprobar que se actualiza su estado
- **R09F05T03P02:** cancelar un bloque con reservas y comprobar que se refleja su cancelación
- **R09F05T03P03:** comprobar que un gestor no puede cancelar bloques pertenecientes a otros establecimientos
- **R09F05T03P04:** comprobar que el administrador general puede cancelar bloques de cualquier establecimiento
- **R09F05T03P05:** comprobar que los bloques cancelados continúan siendo identificables en las consultas administrativas
- **R09F05T03P06:** consultar desde la interfaz administrativa un bloque finalizado y comprobar que no puede completarse su cancelación

---

### R10 · Sistema de reservas

**Requisito:** CafeRacer debe permitir que los usuarios registrados realicen, consulten y cancelen sus propias reservas en los servicios autorizados, aplicando las condiciones de acceso, disponibilidad, capacidad y créditos correspondientes, y permitiendo su gestión administrativa cuando sea necesario.

**Implementación parcial:** el [cierre local de I05.4](10_bitacora_de_desarrollo.md#i054--cierre-local-de-confirmación-de-reservas-de-aparcamiento) acredita confirmación y consumo transaccionales de aparcamiento, IF-18 y consultas propias anticipadas de I05.5. Los cierres posteriores incorporan eventos y [salidas](api/b09_reservas.md#estado-de-implementación-al-cierre-local-de-i053); el [cierre de I05.5](api/b09_reservas.md#estado-de-implementación-al-cierre-local-de-i055) incorpora IF-17 y consultas administrativas/de participantes; I05.6 incorpora las cancelaciones individuales y sus reintegros; no se declara completo R10.

**Ámbito confirmado:** Este requisito comprende las reservas de:

- plazas de aparcamiento
- eventos
- salidas organizadas

Antes de confirmar una reserva, el sistema deberá comprobar:

- que el usuario está registrado y autenticado
- que cumple las condiciones de acceso al recurso
- que la membresía está activa cuando sea necesaria
- que el recurso existe y se encuentra disponible
- que el periodo de reserva continúa abierto
- que existen plazas disponibles
- que el usuario no dispone ya de una reserva activa equivalente
- que dispone de saldo suficiente cuando exista un coste en créditos

Cada reserva corresponderá a una única plaza para el propio usuario.

El requisito comprende además:

- consulta de las reservas propias
- cancelación por el propio usuario dentro de las condiciones permitidas
- conservación del estado de las reservas
- consulta administrativa de reservas
- cancelación administrativa por parte de gestores dentro de su ámbito
- cancelación administrativa global por parte del administrador
- devolución automática de créditos cuando corresponda
- conservación del historial de reservas canceladas
- cancelación de reservas asociadas cuando se cancele el recurso correspondiente

Las reglas específicas todavía pendientes de concretar se documentan en el apartado correspondiente de este documento.

Un usuario no podrá mantener dos reservas confirmadas para el mismo evento, la misma salida organizada o el mismo bloque de aparcamiento.

La reserva de eventos generales y de aparcamiento estará disponible para usuarios registrados con cuentas activas.

Las reservas de eventos exclusivos y salidas organizadas requerirán una membresía activa en el momento de su confirmación.

Cuando una membresía expire después de haberse confirmado una reserva exclusiva, dicha reserva continuará siendo válida. La expiración impedirá realizar nuevas reservas exclusivas mientras no se renueve la membresía.

Si el administrador general desactiva una cuenta, las reservas futuras confirmadas del usuario se cancelarán automáticamente y se devolverán los créditos consumidos. La cuenta y su historial se conservarán.

Los plazos de cancelación voluntaria serán:

- eventos: hasta 24 horas antes de su inicio
- salidas organizadas: hasta 24 horas antes de su inicio
- aparcamiento: hasta el comienzo de la franja reservada

Las cancelaciones administrativas no estarán sujetas a los plazos de cancelación voluntaria, pero únicamente podrán realizarse antes de que finalice el servicio correspondiente.

Para determinar este límite se utilizará la fecha y hora de finalización prevista de los eventos y las salidas organizadas, o la fecha y hora de fin del bloque de aparcamiento.

Una vez alcanzada la finalización del servicio, sus reservas permanecerán en el historial y no podrán cancelarse mediante las operaciones ordinarias.

Cuando sea necesario compensar posteriormente a un usuario, el administrador general podrá utilizar los ajustes administrativos de créditos definidos en R04, sin modificar el estado histórico de la reserva.

Toda cancelación administrativa válida devolverá automáticamente los créditos efectivamente consumidos.

Cuando un evento, salida organizada o bloque de aparcamiento tenga reservas confirmadas, no podrá modificarse su coste en créditos.

El importe consumido por una reserva deberá conservarse para permitir una devolución correcta, independientemente de los cambios posteriores que pudiera experimentar el recurso.

Las operaciones deberán mantener la consistencia entre las reservas, la disponibilidad de plazas y los movimientos de créditos.

La gestión de saldos, consumos y devoluciones de créditos corresponderá a R04. La autorización de perfiles se integrará con R02 y las operaciones sobre eventos, salidas y bloques de aparcamiento respetarán las reglas definidas en R07, R08 y R09.

#### R10F01 · Información y estados de las reservas

El sistema debe almacenar las reservas realizadas por los usuarios sobre los recursos autorizados de CafeRacer.

Cada reserva deberá identificar al usuario, al recurso reservado y al establecimiento correspondiente.

Dentro del alcance inicial, una reserva podrá encontrarse confirmada o cancelada.

La cancelación no eliminará la información histórica de la reserva.

##### R10F01T01 · Representar las reservas y sus relaciones

Implementar la persistencia necesaria para almacenar reservas correspondientes a eventos, salidas organizadas y bloques de aparcamiento.

La información deberá permitir identificar:

- reserva
- usuario titular
- tipo de recurso
- recurso reservado
- establecimiento asociado
- fecha y hora de confirmación
- estado de la reserva
- créditos consumidos, cuando corresponda
- movimiento de consumo asociado, cuando exista
- fecha y origen de la cancelación, cuando corresponda
- movimiento de devolución asociado, cuando exista

La representación lógica se recoge en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional) y está materializada en PostgreSQL.

- **R10F01T01P01:** registrar una reserva de evento y comprobar que queda vinculada al usuario y al evento
- **R10F01T01P02:** registrar una reserva de salida y comprobar que se conserva su relación con la actividad
- **R10F01T01P03:** registrar una reserva de aparcamiento y comprobar que queda asociada al bloque correspondiente
- **R10F01T01P04:** comprobar que puede identificarse el establecimiento asociado a cada reserva
- **R10F01T01P05:** registrar una reserva con consumo de créditos y comprobar que conserva la referencia al movimiento correspondiente

##### R10F01T02 · Gestionar los estados de las reservas

Implementar la representación de los estados confirmado y cancelado.

Una reserva confirmada ocupará una plaza del recurso correspondiente.

Una reserva cancelada no ocupará una plaza y deberá conservarse en el historial.

El cambio de estado deberá producirse mediante las operaciones autorizadas.

- **R10F01T02P01:** confirmar una reserva y comprobar que queda registrada con el estado correspondiente
- **R10F01T02P02:** cancelar una reserva y comprobar que cambia de estado
- **R10F01T02P03:** comprobar que una reserva cancelada permanece almacenada
- **R10F01T02P04:** comprobar que una reserva cancelada deja de ocupar una plaza
- **R10F01T02P05:** intentar modificar directamente el estado sin utilizar una operación autorizada y comprobar que se rechaza

---

#### R10F02 · Confirmación y validación de reservas

El sistema debe permitir confirmar reservas cuando el usuario y el recurso cumplan todas las condiciones establecidas.

Las comprobaciones deberán realizarse en el backend.

La confirmación deberá impedir reservas no autorizadas, duplicadas, fuera de plazo o que superen la capacidad disponible.

Cuando exista un coste en créditos, la reserva solamente podrá quedar confirmada si el consumo correspondiente se completa correctamente.

##### R10F02T01 · Comprobar la identidad y el acceso del usuario

Implementar las comprobaciones de autenticación, estado de cuenta y permisos necesarias para realizar reservas.

No se permitirá reservar sin autenticación ni desde cuentas desactivadas.

La comprobación de la membresía dependerá del recurso:

- evento general: cuenta registrada y activa
- evento exclusivo: cuenta registrada y membresía activa
- salida organizada: cuenta registrada y membresía activa
- aparcamiento: cuenta registrada y activa

Disponer de créditos suficientes no sustituirá los requisitos de acceso.

- **R10F02T01P01:** intentar reservar sin iniciar sesión y comprobar que se rechaza
- **R10F02T01P02:** reservar un evento general desde una cuenta registrada activa sin membresía y comprobar que se permite
- **R10F02T01P03:** intentar reservar un evento exclusivo sin membresía activa y comprobar que se rechaza
- **R10F02T01P04:** intentar reservar una salida organizada sin membresía activa y comprobar que se rechaza
- **R10F02T01P05:** reservar aparcamiento sin membresía activa y comprobar que se permite
- **R10F02T01P06:** intentar reservar desde una cuenta desactivada y comprobar que se rechaza
- **R10F02T01P07:** comprobar que disponer de créditos suficientes no permite eludir las restricciones de membresía

##### R10F02T02 · Validar la disponibilidad y el periodo de reserva

Comprobar que el recurso existe, pertenece a un establecimiento activo y admite nuevas reservas.

Los eventos reservables y salidas deberán encontrarse publicados y dentro de `[apertura, cierre)`: se incluye la apertura y se excluye el cierre, que no podrá ser posterior al inicio de la actividad. La confirmación comprobará el instante vigente; en el cierre exacto ya no se admite la reserva.

Los eventos informativos no permitirán nuevas reservas; conservarán las históricas canceladas anteriores a su conversión.

Los bloques de aparcamiento admitirán reservas desde su creación hasta el comienzo de su franja horaria, siempre que no estén cancelados.

Los recursos cancelados no admitirán nuevas reservas.

- **R10F02T02P01:** reservar un evento publicado dentro de su periodo de inscripción y comprobar que se permite
- **R10F02T02P02:** intentar reservar un evento informativo y comprobar que se rechaza
- **R10F02T02P03:** intentar reservar un evento o salida no publicados y comprobar que se rechaza
- **R10F02T02P04:** intentar reservar antes de abrirse el periodo de inscripción y comprobar que se rechaza
- **R10F02T02P05:** intentar reservar un evento o salida en el instante exacto de cierre de inscripción o después, incluido cuando el cierre coincida con el inicio de la actividad, y comprobar que se rechaza
- **R10F02T02P06:** reservar un bloque de aparcamiento futuro disponible y comprobar que se permite
- **R10F02T02P07:** intentar reservar un bloque cuando su franja ya ha comenzado y comprobar que se rechaza
- **R10F02T02P08:** intentar reservar un recurso cancelado y comprobar que se rechaza
- **R10F02T02P09:** intentar reservar un recurso de un establecimiento inactivo y comprobar que se rechaza
- **R10F02T02P10:** reservar un evento o salida exactamente en la apertura de inscripción y comprobar que se admite si cumple las demás condiciones

##### R10F02T03 · Controlar la capacidad y las reservas duplicadas

Implementar las comprobaciones necesarias para asegurar que cada reserva confirmada ocupa una única plaza.

El sistema deberá impedir superar la capacidad del recurso y mantener más de una reserva confirmada equivalente para un mismo usuario.

Las reservas canceladas no deberán consumir capacidad.

Las comprobaciones deberán seguir siendo válidas cuando diferentes usuarios intenten reservar simultáneamente.

- **R10F02T03P01:** confirmar una reserva y comprobar que disminuye la disponibilidad del recurso
- **R10F02T03P02:** intentar reservar un recurso completo y comprobar que se rechaza
- **R10F02T03P03:** intentar confirmar una segunda reserva para el mismo usuario y evento y comprobar que se rechaza
- **R10F02T03P04:** intentar confirmar una segunda reserva para el mismo usuario y salida y comprobar que se rechaza
- **R10F02T03P05:** intentar confirmar una segunda reserva para el mismo usuario y bloque de aparcamiento y comprobar que se rechaza
- **R10F02T03P06:** cancelar una reserva y comprobar que la plaza vuelve a estar disponible
- **R10F02T03P07:** comprobar que una reserva cancelada no impide por sí sola realizar una nueva reserva válida del mismo recurso
- **R10F02T03P08:** realizar intentos simultáneos sobre la última plaza disponible y comprobar que no se supera la capacidad

##### R10F02T04 · Integrar la confirmación con el consumo de créditos

Integrar la confirmación de reservas con las operaciones de consumo establecidas en R04.

Cuando el recurso tenga un coste superior a cero, deberá comprobarse el saldo del usuario y realizarse el consumo correspondiente.

La confirmación de la reserva y el movimiento de créditos deberán formar parte de una operación consistente.

Los recursos con coste de cero créditos no requerirán un débito.

Las operaciones deberán impedir consumos duplicados como consecuencia de peticiones repetidas o simultáneas.

- **R10F02T04P01:** confirmar una reserva con saldo suficiente y comprobar que se descuentan los créditos correspondientes
- **R10F02T04P02:** intentar reservar con saldo insuficiente y comprobar que se rechaza sin crear una reserva confirmada
- **R10F02T04P03:** confirmar una reserva gratuita y comprobar que no se descuentan créditos
- **R10F02T04P04:** provocar un fallo durante el consumo y comprobar que la reserva no queda confirmada
- **R10F02T04P05:** provocar un fallo durante la confirmación y comprobar que no se conserva un consumo de créditos sin reserva
- **R10F02T04P06:** repetir una petición de confirmación y comprobar que no se generan reservas ni débitos duplicados
- **R10F02T04P07:** comprobar que el consumo queda asociado a la reserva que lo originó

##### R10F02T05 · Implementar la confirmación desde la interfaz

Incorporar las acciones necesarias para que un usuario pueda consultar las condiciones de un recurso y confirmar su reserva.

Antes de confirmar, la interfaz deberá informar de las condiciones de acceso y del coste en créditos, cuando exista.

Las restricciones de la interfaz no sustituirán las validaciones del backend.

- **R10F02T05P01:** iniciar una reserva desde la ficha de un evento reservable y comprobar que puede confirmarse
- **R10F02T05P02:** iniciar una reserva desde una salida organizada y comprobar que se exige una membresía activa
- **R10F02T05P03:** iniciar una reserva de aparcamiento y comprobar que se identifica el bloque seleccionado
- **R10F02T05P04:** comprobar que el usuario puede conocer el coste antes de confirmar
- **R10F02T05P05:** intentar reservar sin cumplir las condiciones y comprobar que se informa del rechazo
- **R10F02T05P06:** confirmar correctamente una reserva y comprobar que se presenta su resultado

---

#### R10F03 · Consulta de reservas y autorización

El sistema debe permitir que cada usuario consulte sus propias reservas.

Los gestores podrán consultar las reservas correspondientes a los recursos de su establecimiento.

El administrador general podrá consultar reservas de cualquier establecimiento.

La consulta deberá respetar las restricciones de acceso a datos privados.

##### R10F03T01 · Implementar la consulta de reservas propias

Implementar las operaciones necesarias para recuperar las reservas correspondientes a la cuenta autenticada.

La consulta deberá incluir las reservas confirmadas y canceladas, conservando la información necesaria para identificar el recurso y las condiciones de la reserva.

- **R10F03T01P01:** consultar las reservas de un usuario y comprobar que se recuperan correctamente
- **R10F03T01P02:** comprobar que se distinguen las reservas confirmadas de las canceladas
- **R10F03T01P03:** comprobar que se identifica el recurso correspondiente a cada reserva
- **R10F03T01P04:** intentar consultar las reservas privadas de otro usuario y comprobar que se rechaza

##### R10F03T02 · Implementar la consulta administrativa de reservas

Permitir a los gestores consultar las reservas de los recursos asociados a su establecimiento.

El administrador general podrá consultar las reservas de todos los establecimientos.

La información de los participantes deberá limitarse a los datos necesarios para la gestión de las reservas.

- **R10F03T02P01:** consultar como gestor las reservas de un evento propio y comprobar que se obtienen
- **R10F03T02P02:** consultar como gestor las reservas de una salida de su establecimiento
- **R10F03T02P03:** consultar como gestor las reservas de un bloque de aparcamiento propio
- **R10F03T02P04:** intentar consultar reservas de otro establecimiento como gestor y comprobar que se rechaza
- **R10F03T02P05:** consultar como administrador general reservas de distintos establecimientos y comprobar que se permite

##### R10F03T03 · Implementar las interfaces de consulta

Crear una interfaz privada que permita al usuario consultar sus reservas y su estado.

Incorporar a las herramientas de gestión las consultas de reservas correspondientes al ámbito de cada perfil autorizado.

- **R10F03T03P01:** consultar desde la cuenta de usuario sus reservas confirmadas
- **R10F03T03P02:** consultar una reserva cancelada y comprobar que continúa apareciendo en el historial
- **R10F03T03P03:** acceder como gestor a las reservas de su establecimiento
- **R10F03T03P04:** acceder como administrador general a las reservas de diferentes establecimientos
- **R10F03T03P05:** comprobar que la interfaz no permite acceder a reservas ajenas sin autorización

---

#### R10F04 · Cancelación individual y devolución de créditos

El sistema debe permitir la cancelación voluntaria de reservas dentro de los plazos establecidos.

Los gestores y el administrador general podrán cancelar reservas individuales dentro de sus respectivos ámbitos de autorización cuando exista una necesidad operativa.

Las cancelaciones administrativas no estarán sujetas a los plazos de cancelación voluntaria, pero deberán realizarse antes de la finalización del servicio correspondiente.

Cuando corresponda devolver créditos, el reintegro utilizará la cantidad efectivamente consumida por la reserva y se realizará mediante R04.

Toda cancelación deberá conservar el historial de la operación.

##### R10F04T01 · Implementar la cancelación voluntaria de reservas

Permitir que un usuario autenticado cancele sus propias reservas confirmadas dentro del plazo correspondiente.

Los límites serán:

- eventos: hasta 24 horas antes del inicio
- salidas organizadas: hasta 24 horas antes del inicio
- aparcamiento: hasta el comienzo de la franja reservada

Una vez superado el plazo, la cancelación voluntaria deberá rechazarse.

La comprobación se realizará en el backend utilizando las fechas y horas del recurso.

- **R10F04T01P01:** cancelar un evento con más de 24 horas de antelación y comprobar que se permite
- **R10F04T01P02:** cancelar un evento exactamente 24 horas antes y comprobar que se permite
- **R10F04T01P03:** intentar cancelar un evento con menos de 24 horas de antelación y comprobar que se rechaza
- **R10F04T01P04:** cancelar una salida organizada dentro del plazo permitido
- **R10F04T01P05:** intentar cancelar una salida fuera del plazo y comprobar que se rechaza
- **R10F04T01P06:** cancelar una reserva de aparcamiento antes del comienzo de su franja
- **R10F04T01P07:** intentar cancelar una reserva de aparcamiento cuando la franja ya ha comenzado y comprobar que se rechaza
- **R10F04T01P08:** intentar cancelar una reserva perteneciente a otro usuario y comprobar que se rechaza

##### R10F04T02 · Implementar la cancelación administrativa individual

Permitir que un gestor cancele reservas de los recursos de su establecimiento.

El administrador general podrá cancelar reservas correspondientes a cualquier establecimiento.

Estas cancelaciones no dependerán de los plazos de cancelación voluntaria, pero solamente se permitirán mientras no haya finalizado el servicio correspondiente.

La comprobación deberá realizarse en el backend utilizando las fechas y horas del recurso.

Una vez alcanzada la finalización del servicio, la cancelación administrativa deberá rechazarse.

Las cancelaciones válidas deberán conservar la identificación de su origen administrativo.

- **R10F04T02P01:** cancelar como gestor una reserva perteneciente a su establecimiento
- **R10F04T02P02:** cancelar administrativamente una reserva fuera del plazo voluntario, pero antes de la finalización del servicio, y comprobar que se permite
- **R10F04T02P03:** intentar cancelar como gestor una reserva de otro establecimiento y comprobar que se rechaza
- **R10F04T02P04:** cancelar como administrador general una reserva de cualquier establecimiento
- **R10F04T02P05:** comprobar que se conserva la información necesaria para identificar el origen administrativo de la cancelación
- **R10F04T02P06:** cancelar administrativamente una reserva de evento después de su inicio y antes de su finalización prevista y comprobar que se permite
- **R10F04T02P07:** intentar cancelar administrativamente una reserva de evento una vez alcanzada su finalización prevista y comprobar que se rechaza
- **R10F04T02P08:** intentar cancelar administrativamente una reserva de salida organizada finalizada y comprobar que se rechaza
- **R10F04T02P09:** intentar cancelar administrativamente una reserva de aparcamiento cuya franja ya ha finalizado y comprobar que se rechaza
- **R10F04T02P10:** comprobar que el rechazo de una cancelación administrativa de un servicio finalizado conserva el estado de la reserva y no genera devoluciones de créditos

##### R10F04T03 · Integrar las devoluciones de créditos

Integrar las cancelaciones con el mecanismo de devolución de créditos definido en R04.

Las cancelaciones voluntarias válidas y las cancelaciones administrativas devolverán los créditos efectivamente consumidos por la reserva.

La devolución deberá vincularse al movimiento original y no depender del coste actual del recurso.

Las operaciones deberán impedir devoluciones duplicadas y mantener la consistencia entre el estado de la reserva y el saldo del usuario.

- **R10F04T03P01:** cancelar una reserva válida con coste en créditos y comprobar que se reintegra la cantidad consumida
- **R10F04T03P02:** cancelar una reserva gratuita y comprobar que no se genera un reintegro
- **R10F04T03P03:** realizar una cancelación administrativa y comprobar que se devuelven los créditos consumidos
- **R10F04T03P04:** intentar cancelar nuevamente una reserva cancelada y comprobar que no se produce otra devolución
- **R10F04T03P05:** comprobar que se conservan los movimientos originales de consumo y devolución
- **R10F04T03P06:** provocar un fallo durante la devolución y comprobar que la cancelación y los movimientos de créditos no quedan en estados incompatibles

##### R10F04T04 · Implementar la cancelación individual desde la interfaz

Incorporar a la cuenta de usuario la posibilidad de cancelar sus reservas dentro de los plazos establecidos.

Las herramientas administrativas deberán permitir cancelar reservas dentro del ámbito de gestión correspondiente.

La interfaz deberá reflejar el estado final de la reserva y el resultado de la devolución cuando exista.

- **R10F04T04P01:** cancelar una reserva propia desde la interfaz y comprobar que cambia su estado
- **R10F04T04P02:** consultar una reserva fuera de plazo y comprobar que no puede completarse su cancelación voluntaria
- **R10F04T04P03:** cancelar administrativamente una reserva desde el panel de un gestor autorizado
- **R10F04T04P04:** comprobar que el usuario puede consultar una reserva cancelada en su historial
- **R10F04T04P05:** comprobar que se informa correctamente de los errores de autorización o plazo

---

#### R10F05 · Protección de reservas y operaciones asociadas

El sistema debe aplicar las reglas generales de reservas cuando se produzcan cambios sobre los recursos reservados, las membresías o las cuentas de usuario.

Estas operaciones deberán mantener la consistencia entre la disponibilidad, los estados de las reservas y los movimientos de créditos.

##### R10F05T01 · Cancelar reservas al cancelar un recurso

Integrar la cancelación administrativa de eventos, salidas organizadas y bloques de aparcamiento con el sistema general de reservas.

La cancelación de un recurso completo solamente estará permitida antes de que finalice el servicio correspondiente, incluso cuando no tenga reservas confirmadas.

El límite temporal se determinará mediante:

- fecha y hora de finalización prevista del evento
- fecha y hora de finalización prevista de la salida organizada
- fecha y hora de fin del bloque de aparcamiento

La comprobación deberá realizarse en el backend.

Cuando se cancele un recurso antes de su finalización y existan reservas confirmadas, estas deberán cancelarse y los créditos efectivamente consumidos deberán devolverse automáticamente.

La cancelación del recurso y de sus reservas deberá ejecutarse de forma consistente.

Una vez alcanzada la finalización del servicio, no podrá utilizarse la cancelación administrativa ordinaria para modificar su estado ni el de sus reservas históricas.

Las posibles compensaciones posteriores se gestionarán mediante los ajustes administrativos de créditos de R04, sin modificar los registros históricos de las reservas.

- **R10F05T01P01:** cancelar un evento con reservas confirmadas y comprobar que todas las reservas afectadas se cancelan
- **R10F05T01P02:** cancelar una salida con reservas confirmadas y comprobar que se anulan sus reservas
- **R10F05T01P03:** cancelar un bloque de aparcamiento con reservas confirmadas y comprobar que se anulan sus reservas
- **R10F05T01P04:** comprobar que los usuarios reciben los créditos efectivamente consumidos por las reservas canceladas
- **R10F05T01P05:** comprobar que no se producen devoluciones duplicadas ante operaciones repetidas
- **R10F05T01P06:** provocar un fallo durante una cancelación múltiple y comprobar que no quedan estados inconsistentes entre el recurso, sus reservas y los créditos
- **R10F05T01P07:** cancelar un evento antes de su finalización prevista y comprobar que se permite
- **R10F05T01P08:** intentar cancelar un evento cuya finalización prevista ya se ha alcanzado y comprobar que se rechaza
- **R10F05T01P09:** intentar cancelar una salida organizada finalizada y comprobar que se rechaza
- **R10F05T01P10:** intentar cancelar un bloque de aparcamiento cuya franja ya ha terminado y comprobar que se rechaza
- **R10F05T01P11:** intentar cancelar un recurso finalizado sin reservas confirmadas y comprobar que también se rechaza
- **R10F05T01P12:** comprobar que una cancelación rechazada conserva el estado del recurso, las reservas históricas y los movimientos de créditos

##### R10F05T02 · Gestionar las reservas al desactivar una cuenta

Integrar la desactivación administrativa de cuentas con la gestión de reservas.

Cuando una cuenta sea desactivada, sus reservas futuras confirmadas deberán cancelarse automáticamente. En I06.4 se confirmó que solo comprende reservas con inicio estrictamente posterior al instante de decisión; las ya iniciadas y las coincidentes con ese instante se conservan, según [5.4.10 del modelo](05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones).

Los créditos consumidos por esas reservas deberán devolverse al saldo del usuario, aunque la cuenta deje de estar habilitada para acceder a las funcionalidades privadas.

Las reservas históricas y los movimientos de créditos deberán conservarse.

- **R10F05T02P01:** desactivar una cuenta con reservas futuras confirmadas y comprobar que se cancelan
- **R10F05T02P02:** comprobar que se devuelven los créditos consumidos por esas reservas
- **R10F05T02P03:** desactivar una cuenta sin reservas futuras y comprobar que no se generan cancelaciones innecesarias
- **R10F05T02P04:** comprobar que las reservas históricas del usuario se conservan
- **R10F05T02P05:** comprobar que la devolución de créditos se conserva en el saldo y el historial de la cuenta desactivada
- **R10F05T02P06:** comprobar que una desactivación fallida no deja reservas canceladas sin sus devoluciones correspondientes

##### R10F05T03 · Conservar las reservas ante la expiración de una membresía

Implementar la regla que mantiene válidas las reservas exclusivas confirmadas mientras la membresía del usuario estaba activa.

La expiración posterior de la membresía no cancelará estas reservas ni provocará una devolución de créditos.

El usuario podrá consultar la reserva y cancelarla voluntariamente dentro del plazo permitido mientras su cuenta permanezca activa.

La membresía deberá estar activa para confirmar nuevas reservas exclusivas.

- **R10F05T03P01:** confirmar una reserva exclusiva con membresía activa y comprobar que se permite
- **R10F05T03P02:** provocar la expiración posterior de la membresía y comprobar que la reserva continúa confirmada
- **R10F05T03P03:** comprobar que la expiración no provoca una devolución automática de créditos
- **R10F05T03P04:** intentar realizar una nueva reserva exclusiva con la membresía expirada y comprobar que se rechaza
- **R10F05T03P05:** cancelar dentro de plazo una reserva exclusiva previamente confirmada y comprobar que se permite aunque la membresía haya expirado

##### R10F05T04 · Proteger el coste de los recursos con reservas confirmadas

Integrar las operaciones de modificación de eventos, salidas organizadas y bloques de aparcamiento con la información del sistema de reservas.

Mientras un recurso tenga reservas confirmadas, su coste en créditos no podrá modificarse.

Cuando no existan reservas confirmadas, el coste podrá modificarse respetando las validaciones correspondientes al recurso.

Las reservas históricas deberán conservar la cantidad efectivamente consumida.

- **R10F05T04P01:** intentar modificar el coste de un evento con reservas confirmadas y comprobar que se rechaza
- **R10F05T04P02:** intentar modificar el coste de una salida con reservas confirmadas y comprobar que se rechaza
- **R10F05T04P03:** intentar modificar el coste de un bloque de aparcamiento con reservas confirmadas y comprobar que se rechaza
- **R10F05T04P04:** modificar el coste de un recurso sin reservas confirmadas y comprobar que se permite
- **R10F05T04P05:** comprobar que las reservas canceladas no bloquean por sí solas la modificación del coste
- **R10F05T04P06:** comprobar que un cambio de coste posterior no altera la cantidad consumida por reservas históricas
- **R10F05T04P07:** comprobar que una modificación simultánea del coste y una confirmación de reserva no produce una reserva con un importe incoherente

---

### R11 · Merchandising

**Requisito:** CafeRacer debe ofrecer un catálogo público de merchandising que permita consultar productos, características, imágenes y precios, con gestión centralizada por parte del administrador general y sin operaciones de comercio electrónico.

**Ámbito confirmado:** Este requisito comprende:

- catálogo público de productos
- nombre y descripción
- categoría predefinida
- precio único para toda la franquicia
- imagen principal
- imágenes adicionales, cuando corresponda
- tallas, colores y otras características descriptivas opcionales
- búsqueda por nombre
- filtro por categoría
- ficha pública de cada producto
- creación de productos como borradores
- modificación de productos
- publicación y retirada del catálogo
- recuperación de productos retirados
- consulta administrativa de productos no publicados
- gestión exclusiva por parte del administrador general
- conservación de productos retirados sin eliminación física

El catálogo será común para todos los establecimientos CafeRacer y podrá consultarse sin autenticación ni membresía.

Las categorías iniciales serán:

- Ropa
- Accesorios
- Complementos
- Otros

Estas categorías serán valores predefinidos. No se desarrollará un sistema independiente de administración de categorías.

Cada producto tendrá un precio positivo en euros, expresado con dos decimales y mostrado con IVA incluido.

No se desarrollarán cálculos fiscales, descuentos, promociones comerciales ni precios diferenciados por establecimiento.

Las tallas, colores y otras características se almacenarán como información descriptiva opcional, sin generar variantes independientes de producto.

Los productos podrán encontrarse en los siguientes estados:

- borrador
- publicado
- retirado

Los borradores podrán conservar información incompleta. Para publicar un producto será obligatorio disponer de nombre, descripción, categoría válida, precio válido e imagen principal.

Los productos publicados serán visibles en el catálogo público. Los borradores y productos retirados solamente podrán consultarse desde las herramientas administrativas autorizadas.

La retirada de un producto no provocará su eliminación física y permitirá volver a publicarlo posteriormente.

La aplicación no gestionará existencias ni disponibilidad por establecimiento.

Las fichas mostrarán el mensaje «Consulta disponibilidad en tu establecimiento CafeRacer» y podrán ofrecer un enlace al listado de establecimientos.

No se implementarán operaciones de compra, reserva de artículos o solicitud de pedidos.

Quedan fuera del alcance inicial:

- control de inventario y stock
- disponibilidad por establecimiento
- variantes independientes de productos
- administración dinámica de categorías
- filtros avanzados
- carrito de compra
- checkout
- pedidos
- envíos
- pagos online
- comercio electrónico completo

La disponibilidad por establecimiento y las funcionalidades comerciales podrán considerarse posibles ampliaciones futuras.

#### R11F01 · Información y validación de productos

El sistema debe permitir almacenar la información necesaria para identificar y describir los productos del catálogo.

La persistencia deberá contemplar los campos obligatorios para la publicación, los datos descriptivos opcionales y el estado de cada producto.

Las validaciones deberán realizarse en el backend, sin depender exclusivamente de las comprobaciones de la interfaz.

##### R11F01T01 · Representar la información de los productos

Implementar la persistencia necesaria para almacenar los productos de merchandising.

La información contemplada incluirá:

- identificador
- nombre
- descripción
- categoría
- precio en euros
- imagen principal
- imágenes adicionales, cuando corresponda
- tallas, colores y características descriptivas opcionales
- estado de publicación

El modelo deberá permitir conservar productos incompletos como borradores y distinguir los productos publicados de los retirados.

Las categorías utilizarán los valores predefinidos, sin requerir una entidad administrativa independiente.

Las características descriptivas no representarán variantes con precios, identificadores o existencias independientes.

La representación lógica se recoge en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional) y está materializada en PostgreSQL.

- **R11F01T01P01:** registrar un producto y comprobar que se conservan sus datos principales
- **R11F01T01P02:** comprobar que cada producto dispone de un identificador que permite distinguirlo de los demás
- **R11F01T01P03:** registrar productos de diferentes categorías y comprobar que se conserva su clasificación
- **R11F01T01P04:** almacenar tallas, colores y características descriptivas y comprobar que no generan variantes independientes
- **R11F01T01P05:** registrar un borrador incompleto y comprobar que puede conservarse
- **R11F01T01P06:** comprobar que pueden distinguirse los estados de borrador, publicado y retirado

##### R11F01T02 · Validar la información y las imágenes de los productos

Implementar las validaciones necesarias para garantizar la coherencia de los datos almacenados y publicados.

La publicación requerirá:

- nombre
- descripción
- categoría perteneciente a los valores admitidos
- precio positivo en euros con dos decimales
- imagen principal válida

Los datos opcionales podrán omitirse sin impedir la publicación.

Los precios deberán tratarse mediante una representación decimal adecuada para evitar errores de precisión.

Las imágenes deberán validarse en el backend antes de incorporarse al catálogo.

La validación incluirá el tipo de archivo y los límites de tamaño configurados para la aplicación. Los formatos y límites concretos se determinarán durante el diseño técnico.

Los borradores podrán conservar campos obligatorios sin completar, pero los valores proporcionados deberán respetar las validaciones aplicables.

- **R11F01T02P01:** validar un producto con todos los datos obligatorios y comprobar que se acepta
- **R11F01T02P02:** intentar publicar un producto sin nombre o descripción y comprobar que se rechaza
- **R11F01T02P03:** intentar publicar un producto sin categoría o con una categoría no admitida y comprobar que se rechaza
- **R11F01T02P04:** intentar publicar un producto con precio ausente, igual a cero o negativo y comprobar que se rechaza
- **R11F01T02P05:** introducir un precio con más de dos decimales y comprobar que se rechaza
- **R11F01T02P06:** comprobar que el precio válido se conserva sin errores de precisión decimal
- **R11F01T02P07:** intentar publicar un producto sin imagen principal y comprobar que se rechaza
- **R11F01T02P08:** intentar incorporar una imagen de tipo no admitido o que supere el límite configurado y comprobar que se rechaza
- **R11F01T02P09:** publicar un producto sin imágenes adicionales, tallas ni colores y comprobar que se permite
- **R11F01T02P10:** comprobar que un borrador puede conservar campos obligatorios incompletos sin hacerse público

#### R11F02 · Gestión administrativa del catálogo

El sistema debe permitir al administrador general crear y modificar productos desde las herramientas privadas de administración.

La gestión será global para toda la franquicia.

Los gestores de establecimientos no tendrán facultades administrativas sobre los productos, sus precios, imágenes o estados.

##### R11F02T01 · Implementar la creación de borradores

Implementar la operación que permita registrar nuevos productos en estado de borrador.

La creación no exigirá completar todos los datos necesarios para la publicación.

El producto creado deberá permanecer fuera del catálogo público hasta que se publique expresamente.

- **R11F02T01P01:** crear un producto como administrador general y comprobar que se registra como borrador
- **R11F02T01P02:** crear un borrador incompleto y comprobar que se permite
- **R11F02T01P03:** comprobar que un borrador recién creado no aparece en el catálogo público
- **R11F02T01P04:** consultar administrativamente el borrador y comprobar que sus datos se conservan
- **R11F02T01P05:** completar posteriormente los datos de un borrador y comprobar que pueden guardarse

##### R11F02T02 · Implementar la modificación de productos

Permitir al administrador general modificar los datos de los productos existentes.

Las modificaciones podrán afectar a:

- nombre y descripción
- categoría
- precio
- imagen principal
- imágenes adicionales
- tallas, colores y otras características descriptivas

El sistema deberá permitir incorporar, sustituir y retirar imágenes adicionales, así como sustituir la imagen principal.

Las modificaciones de productos publicados deberán respetar los requisitos obligatorios para mantener su publicación.

Los cambios realizados sobre un producto deberán persistirse sin alterar accidentalmente otros productos del catálogo.

- **R11F02T02P01:** modificar el nombre y la descripción de un producto y comprobar que se guardan los cambios
- **R11F02T02P02:** cambiar la categoría de un producto y comprobar que se actualiza
- **R11F02T02P03:** modificar el precio de un producto y comprobar que se conserva el nuevo importe
- **R11F02T02P04:** incorporar imágenes adicionales y comprobar que quedan asociadas al producto correcto
- **R11F02T02P05:** sustituir la imagen principal de un producto y comprobar que se actualiza su referencia
- **R11F02T02P06:** modificar las tallas, colores o características descriptivas y comprobar que se conservan
- **R11F02T02P07:** intentar guardar una modificación que deje inválido un producto publicado y comprobar que se rechaza
- **R11F02T02P08:** modificar un producto y comprobar que no se alteran los datos de otros productos
- **R11F02T02P09:** reutilizar una imagen en contenidos distintos y comprobar que principal y orden son independientes en cada asociación
- **R11F02T02P10:** rechazar archivo repetido, posición repetida o más de una principal en un mismo contenido; impedir eliminar físicamente un archivo aún referenciado y dejar intactas las demás asociaciones al retirar una imagen

##### R11F02T03 · Implementar las interfaces de administración de productos

Desarrollar las interfaces necesarias para que el administrador general pueda consultar, crear y editar productos.

La interfaz deberá permitir:

- consultar los productos independientemente de su estado
- identificar los borradores, publicados y retirados
- acceder a la información de un producto
- crear borradores
- modificar sus datos
- gestionar las imágenes
- introducir características descriptivas

Los formularios deberán mostrar los errores de validación y diferenciar el guardado de un borrador de su publicación.

- **R11F02T03P01:** acceder como administrador general al listado de gestión y comprobar que muestra productos en diferentes estados
- **R11F02T03P02:** crear un borrador desde la interfaz y comprobar que queda registrado
- **R11F02T03P03:** editar un producto desde la interfaz y comprobar que se muestran los cambios
- **R11F02T03P04:** incorporar y sustituir imágenes desde la interfaz y comprobar que se actualiza su visualización
- **R11F02T03P05:** introducir datos inválidos y comprobar que la interfaz informa del motivo del rechazo
- **R11F02T03P06:** comprobar que el guardado de un borrador no provoca su publicación automática

#### R11F03 · Publicación, retirada y conservación de productos

El sistema debe permitir diferenciar los productos disponibles en el catálogo público de aquellos que todavía se encuentran en preparación o han sido retirados.

La publicación y la retirada serán operaciones administrativas exclusivas del administrador general.

La retirada conservará los datos del producto y permitirá su recuperación posterior.

##### R11F03T01 · Implementar la publicación de productos

Implementar la operación que permita publicar productos válidos desde el panel administrativo.

Antes de publicar deberá comprobarse en el backend que se cumplen todos los requisitos obligatorios.

La publicación hará que el producto pueda consultarse desde el catálogo público.

No se permitirá publicar productos incompletos o con datos inválidos.

- **R11F03T01P01:** publicar un borrador válido y comprobar que cambia al estado publicado
- **R11F03T01P02:** comprobar que un producto recién publicado aparece en el catálogo público
- **R11F03T01P03:** intentar publicar un borrador sin los datos obligatorios y comprobar que se rechaza
- **R11F03T01P04:** intentar publicar un producto con precio inválido y comprobar que se rechaza
- **R11F03T01P05:** intentar publicar un producto sin imagen principal válida y comprobar que se rechaza
- **R11F03T01P06:** comprobar que una publicación rechazada conserva el estado anterior del producto

##### R11F03T02 · Implementar la retirada y nueva publicación

Implementar una operación que permita retirar productos del catálogo público sin eliminarlos.

La retirada impedirá su consulta pública, pero mantendrá el producto accesible para el administrador general.

Un producto retirado podrá volver a publicarse cuando cumpla los requisitos correspondientes.

- **R11F03T02P01:** retirar un producto publicado y comprobar que cambia al estado retirado
- **R11F03T02P02:** comprobar que un producto retirado deja de aparecer en el catálogo público
- **R11F03T02P03:** comprobar que el administrador general puede seguir consultando un producto retirado
- **R11F03T02P04:** volver a publicar un producto retirado válido y comprobar que reaparece públicamente
- **R11F03T02P05:** intentar volver a publicar un producto retirado con datos inválidos y comprobar que se rechaza
- **R11F03T02P06:** comprobar que una retirada no elimina la información ni las imágenes asociadas al producto

##### R11F03T03 · Conservar los productos sin eliminación física

Implementar la conservación de los registros de productos independientemente de su estado de publicación.

La interfaz administrativa y la API no ofrecerán operaciones ordinarias de eliminación física de productos.

La retirada será el procedimiento utilizado cuando un producto deba dejar de ofrecerse públicamente.

Las operaciones relevantes de gestión deberán respetar las reglas de trazabilidad que se concreten en R12.

- **R11F03T03P01:** retirar un producto y comprobar que su registro permanece almacenado
- **R11F03T03P02:** comprobar que un producto retirado conserva su identificador y sus datos
- **R11F03T03P03:** comprobar que no existe una acción de eliminación física de productos en la interfaz administrativa
- **R11F03T03P04:** comprobar que la retirada y recuperación de un producto conservan su continuidad como registro
- **R11F03T03P05:** comprobar que no existe una operación administrativa que permita eliminar físicamente un producto mediante una petición directa al backend

**Implementación parcial:** el [cierre local de I03.4](10_bitacora_de_desarrollo.md#i034--cierre-local-del-catálogo-y-fichas-públicas-de-merchandising) acredita catálogo y ficha públicos en `1486cd8`; I06.1 incorpora la entrega de imágenes y la revisión visual global queda acreditada en el cierre de entrega.

#### R11F04 · Consulta pública del catálogo

El sistema debe permitir consultar los productos publicados desde la zona pública de CafeRacer.

La consulta estará disponible para visitantes, usuarios registrados y miembros, sin diferencias de acceso.

El catálogo tendrá carácter informativo y no permitirá realizar operaciones comerciales.

##### R11F04T01 · Implementar el listado público de productos

Desarrollar la consulta de productos publicados y su presentación mediante tarjetas.

Cada tarjeta deberá mostrar información suficiente para identificar el producto y acceder a su ficha.

La información principal comprenderá:

- imagen principal
- nombre
- categoría
- precio en euros con IVA incluido

Los productos que no estén publicados deberán excluirse de la consulta pública.

- **R11F04T01P01:** acceder al catálogo sin autenticación y comprobar que se muestra correctamente
- **R11F04T01P02:** consultar varios productos publicados y comprobar que aparecen sus tarjetas
- **R11F04T01P03:** comprobar que cada tarjeta muestra nombre, imagen principal, categoría y precio
- **R11F04T01P04:** comprobar que los borradores y productos retirados no aparecen en el listado
- **R11F04T01P05:** consultar el catálogo sin productos publicados y comprobar que se muestra un estado vacío adecuado

##### R11F04T02 · Implementar la búsqueda y el filtro por categoría

Incorporar una búsqueda de productos por nombre y un filtro basado en las categorías predefinidas.

La búsqueda permitirá localizar productos publicados mediante coincidencias parciales en su nombre, sin distinguir mayúsculas y minúsculas.

El filtro por categoría limitará el listado a los productos de la categoría seleccionada.

Ambos mecanismos podrán utilizarse conjuntamente.

No se implementarán filtros avanzados por atributos, disponibilidad o establecimiento.

- **R11F04T02P01:** buscar un producto por su nombre y comprobar que aparece en los resultados
- **R11F04T02P02:** realizar una búsqueda parcial y comprobar que encuentra los productos correspondientes
- **R11F04T02P03:** buscar utilizando diferentes combinaciones de mayúsculas y minúsculas y comprobar que el resultado es equivalente
- **R11F04T02P04:** seleccionar una categoría y comprobar que solamente aparecen productos publicados de esa categoría
- **R11F04T02P05:** combinar búsqueda por nombre y filtro por categoría y comprobar que se aplican ambas condiciones
- **R11F04T02P06:** realizar una búsqueda sin coincidencias y comprobar que se muestra un resultado vacío adecuado
- **R11F04T02P07:** comprobar que las búsquedas y los filtros no muestran borradores ni productos retirados

##### R11F04T03 · Implementar las fichas públicas de productos

Desarrollar una ficha pública para consultar la información detallada de cada producto publicado.

La ficha deberá mostrar:

- nombre
- descripción
- categoría
- precio en euros con IVA incluido
- imagen principal
- imágenes adicionales, cuando existan
- tallas, colores y otras características descriptivas, cuando correspondan

Cuando existan varias imágenes, deberán poder consultarse mediante una galería sencilla.

Las características opcionales no deberán presentarse como opciones de selección para una compra.

La ficha deberá mantener una presentación adaptable a diferentes tamaños de pantalla.

- **R11F04T03P01:** abrir la ficha de un producto publicado y comprobar que muestra su información principal
- **R11F04T03P02:** consultar un producto con imágenes adicionales y comprobar que pueden visualizarse
- **R11F04T03P03:** consultar un producto sin imágenes adicionales y comprobar que su ficha funciona correctamente
- **R11F04T03P04:** comprobar que las tallas y colores aparecen como información descriptiva y no como variantes seleccionables
- **R11F04T03P05:** consultar un producto sin características opcionales y comprobar que no aparecen campos vacíos innecesarios
- **R11F04T03P06:** comprobar que la ficha resulta utilizable en una pantalla de escritorio y en un dispositivo móvil

##### R11F04T04 · Mostrar la información sobre disponibilidad y compra presencial

Incorporar a la ficha un mensaje que informe de que la disponibilidad debe consultarse en los establecimientos CafeRacer.

La ficha podrá ofrecer un enlace al listado público de establecimientos.

No se mostrarán existencias, cantidades disponibles ni información de disponibilidad individual por local.

Tampoco se incluirán acciones de compra, reserva de artículos o realización de pedidos.

- **R11F04T04P01:** consultar la ficha de un producto y comprobar que informa sobre la consulta presencial de disponibilidad
- **R11F04T04P02:** comprobar que, cuando se incluya un enlace al listado de establecimientos, este dirige correctamente a dicho listado
- **R11F04T04P03:** comprobar que la ficha no muestra existencias ni disponibilidad por establecimiento
- **R11F04T04P04:** comprobar que el catálogo y las fichas no ofrecen operaciones de compra, reserva de artículos o pedidos

#### R11F05 · Autorización y protección del catálogo

El sistema debe garantizar que la gestión administrativa del merchandising corresponda exclusivamente al administrador general.

Las restricciones deberán aplicarse en el backend y no depender solamente de la ocultación de controles en la interfaz.

La consulta pública estará limitada a productos publicados.

##### R11F05T01 · Restringir la gestión al administrador general

Integrar las operaciones administrativas de R11 con el sistema de autenticación y autorización de R02.

Solamente el administrador general podrá crear, modificar, publicar y retirar productos.

Los gestores de establecimientos, usuarios registrados y visitantes no podrán utilizar las operaciones administrativas, aunque intenten invocarlas directamente.

- **R11F05T01P01:** crear un producto como administrador general y comprobar que se permite
- **R11F05T01P02:** intentar crear un producto como gestor de establecimiento y comprobar que se rechaza
- **R11F05T01P03:** intentar modificar el precio de un producto como gestor y comprobar que se rechaza
- **R11F05T01P04:** intentar publicar o retirar un producto como usuario registrado sin permisos administrativos y comprobar que se rechaza
- **R11F05T01P05:** intentar realizar una operación administrativa sin autenticación y comprobar que se rechaza
- **R11F05T01P06:** comprobar que las restricciones se aplican también al invocar directamente las operaciones del backend

##### R11F05T02 · Proteger la visibilidad y la integridad de los productos

Aplicar en las consultas y operaciones del backend las restricciones correspondientes al estado de publicación y a la validez de los datos.

Las consultas públicas solamente podrán devolver productos publicados.

Las consultas administrativas autorizadas podrán acceder a borradores y productos retirados.

No deberá ser posible modificar estados o datos protegidos evitando las validaciones del sistema mediante peticiones directas.

- **R11F05T02P01:** solicitar públicamente la ficha de un borrador y comprobar que no se permite acceder a su información privada
- **R11F05T02P02:** solicitar públicamente la ficha de un producto retirado y comprobar que no se permite acceder a ella
- **R11F05T02P03:** consultar como administrador general un producto no publicado y comprobar que puede accederse a sus datos
- **R11F05T02P04:** intentar publicar directamente un producto incompleto mediante el backend y comprobar que se rechaza
- **R11F05T02P05:** comprobar que una operación administrativa rechazada no modifica el estado ni los datos del producto

---

### R12 · Trazabilidad de operaciones

**Requisito:** CafeRacer debe conservar la información necesaria para identificar y reconstruir las operaciones relevantes realizadas sobre cuentas, roles, membresías, créditos, reservas y recursos gestionados, garantizando la integridad del historial y una consulta administrativa autorizada.

**Ámbito confirmado:** Este requisito comprende:

- identificación de operaciones relevantes que modifican datos o estados
- conservación de la fecha y hora de las operaciones
- identificación del usuario responsable o del sistema automático
- identificación del tipo de operación y recurso afectado
- conservación de información relevante sobre los cambios
- registro común de operaciones administrativas
- integración con los historiales funcionales existentes
- diferenciación entre operaciones de negocio y registros técnicos de errores
- consulta administrativa del registro común
- protección frente a modificaciones y eliminaciones del historial
- consistencia entre las operaciones y sus registros de trazabilidad
- minimización de datos personales y exclusión de información sensible

La trazabilidad funcional se aplicará a las operaciones completadas correctamente que modifiquen información relevante.

Comprenderá, cuando corresponda, operaciones relacionadas con:

- activación y desactivación de cuentas
- asignación y retirada de roles administrativos
- activación, renovación y cambios de estado de membresías
- movimientos y ajustes de créditos
- confirmación y cancelación de reservas
- gestión de establecimientos
- gestión de rutas
- gestión de eventos y salidas organizadas
- gestión de bloques de aparcamiento
- gestión de productos de merchandising

Las consultas ordinarias, la navegación y la visualización de contenidos no requerirán registros específicos de trazabilidad.

El requisito aprovechará los historiales existentes de R04 y R10, así como los estados y relaciones conservados por los demás requisitos.

Estos mecanismos se complementarán con un registro común para las operaciones administrativas cuando resulte necesario identificar su responsable, el recurso afectado y el cambio realizado.

No se duplicarán innecesariamente los datos que ya se encuentren conservados en los historiales funcionales.

Los registros de trazabilidad no podrán modificarse ni eliminarse mediante las operaciones ordinarias de la aplicación.

El administrador general podrá consultar el registro común mediante una interfaz sencilla de solo lectura.

Los gestores y usuarios conservarán los permisos de consulta de sus respectivos historiales funcionales, sin acceso al registro común.

Los errores e intentos fallidos se tratarán mediante registros técnicos separados, sin desarrollar un sistema avanzado de auditoría de seguridad.

No se implementarán cuadros de mando de auditoría, exportaciones específicas, alertas automáticas ni registros exhaustivos de navegación.

La trazabilidad de operaciones de la aplicación será independiente de la trazabilidad del desarrollo basada en la relación `R → F → T → P → Código → Commit`.

#### R12F01 · Información de trazabilidad

El sistema debe representar la información necesaria para identificar las operaciones relevantes realizadas sobre los recursos de CafeRacer.

El registro común deberá conservar los datos mínimos que permitan conocer el origen y resultado de una operación administrativa sin duplicar innecesariamente los historiales existentes.

##### R12F01T01 · Representar el registro común de operaciones

Implementar la persistencia necesaria para almacenar registros de trazabilidad de operaciones administrativas.

La información contemplada incluirá:

- identificador del registro
- fecha y hora de la operación
- identificador del usuario responsable, cuando corresponda
- identificación del sistema como origen, cuando la operación sea automática
- tipo de operación
- tipo de recurso afectado
- identificador del recurso afectado
- información relevante del cambio realizado
- valores anteriores y nuevos, cuando sean necesarios
- referencias a registros funcionales relacionados, cuando corresponda

No será obligatorio almacenar todos los valores anteriores y nuevos de un recurso cuando su modificación pueda reconstruirse mediante la información ya conservada.

La representación utiliza claves foráneas específicas a los tipos de recursos administrativos auditables, con exactamente un recurso principal informado. Las referencias funcionales complementarias no representan nuevos registros de auditoría para una misma operación.

- **R12F01T01P01:** registrar una operación administrativa y comprobar que se conserva su fecha y hora
- **R12F01T01P02:** comprobar que puede identificarse al usuario responsable de la operación
- **R12F01T01P03:** comprobar que se conserva el tipo de operación realizada
- **R12F01T01P04:** registrar operaciones sobre recursos diferentes y comprobar que puede identificarse el tipo e identificador del recurso afectado
- **R12F01T01P05:** registrar una modificación que requiera conservar valores anteriores y nuevos y comprobar que pueden consultarse
- **R12F01T01P06:** comprobar que un registro puede conservar referencias a movimientos o recursos relacionados sin duplicar sus datos completos
- **R12F01T01P07:** rechazar un registro sin recurso principal, con más de uno o con una referencia inexistente, conservando la distinción entre responsable humano y origen automático

##### R12F01T02 · Limitar la información registrada a los datos necesarios

Definir y aplicar los criterios de minimización de información utilizada para la trazabilidad.

Los registros deberán almacenar únicamente la información necesaria para identificar y reconstruir las operaciones relevantes.

No deberán incluir:

- contraseñas
- tokens de autenticación o sesión
- credenciales
- copias innecesarias de datos personales
- contenido ajeno a la operación registrada

Los datos anteriores y nuevos solamente se conservarán cuando resulten necesarios para comprender la modificación.

Las operaciones de consulta y navegación ordinaria no generarán registros funcionales específicos.

- **R12F01T02P01:** registrar una modificación administrativa y comprobar que solamente se conservan los datos necesarios para su trazabilidad
- **R12F01T02P02:** realizar una operación relacionada con una cuenta y comprobar que no se almacenan contraseñas ni credenciales
- **R12F01T02P03:** comprobar que los registros no incluyen tokens de autenticación o sesión
- **R12F01T02P04:** consultar contenidos públicos y comprobar que no se generan registros funcionales de trazabilidad por la simple navegación
- **R12F01T02P05:** registrar una operación que no requiera valores anteriores y nuevos y comprobar que no se almacenan datos adicionales innecesarios

#### R12F02 · Registro de operaciones relevantes

El sistema debe incorporar la trazabilidad a las operaciones administrativas y a los mecanismos funcionales que ya conservan información histórica.

El registro deberá producirse en el backend y no depender de las acciones realizadas desde una interfaz concreta.

##### R12F02T01 · Registrar las operaciones administrativas relevantes

Integrar el registro común de trazabilidad con las operaciones administrativas que modifiquen información relevante.

La integración comprenderá, cuando corresponda:

- activación y desactivación de cuentas
- asignación y retirada de roles
- activación y renovación administrativa de membresías
- gestión de establecimientos
- gestión de rutas
- gestión de eventos y salidas organizadas
- gestión de bloques de aparcamiento
- gestión de productos de merchandising

El registro deberá identificar al administrador o gestor autorizado que ejecuta la operación.

Las operaciones deberán respetar los permisos establecidos en R02 y en los requisitos específicos de cada recurso.

No se exigirá un comentario obligatorio para todas las operaciones administrativas. Se conservarán los motivos y comentarios cuando formen parte de las reglas particulares de la funcionalidad correspondiente.

- **R12F02T01P01:** desactivar una cuenta y comprobar que se registra la operación y su responsable
- **R12F02T01P02:** asignar o retirar un rol administrativo y comprobar que queda identificado el cambio
- **R12F02T01P03:** activar o renovar administrativamente una membresía y comprobar que se conserva la información relevante de la operación
- **R12F02T01P04:** modificar un establecimiento y comprobar que se genera el registro administrativo correspondiente
- **R12F02T01P05:** modificar una ruta, evento o salida organizada y comprobar que puede identificarse el recurso afectado y el responsable
- **R12F02T01P06:** cancelar un bloque de aparcamiento mediante una operación válida y comprobar que queda registrada
- **R12F02T01P07:** publicar o retirar un producto de merchandising y comprobar que se conserva la trazabilidad administrativa

##### R12F02T02 · Integrar la trazabilidad con los historiales funcionales

Aprovechar los mecanismos de historial y conservación de información definidos en los requisitos anteriores.

Los movimientos de créditos mantendrán su historial específico conforme a R04.

Las reservas y cancelaciones conservarán sus estados, relaciones y movimientos asociados conforme a R10.

El registro común identificará las intervenciones administrativas relevantes cuando resulte necesario complementar esos historiales. Cada operación administrativa completa sujeta a auditoría genera un único registro común, aunque afecte a varias entidades; los demás cambios permanecen en sus históricos funcionales.

La integración no deberá generar movimientos de créditos o reservas adicionales únicamente para representar un registro de trazabilidad.

- **R12F02T02P01:** realizar un ajuste administrativo de créditos y comprobar que el historial de R04 conserva el movimiento correspondiente
- **R12F02T02P02:** comprobar que puede identificarse al administrador responsable de un ajuste de créditos
- **R12F02T02P03:** confirmar una reserva y comprobar que R10 conserva la información necesaria para identificarla
- **R12F02T02P04:** cancelar administrativamente una reserva y comprobar que pueden identificarse la cancelación, su origen y la devolución correspondiente
- **R12F02T02P05:** comprobar que el registro común puede referenciar una operación administrativa sin duplicar movimientos económicos internos
- **R12F02T02P06:** comprobar que una corrección mediante movimientos compensatorios conserva los registros originales y los nuevos movimientos de R04

##### R12F02T03 · Identificar las operaciones automáticas y separar los errores técnicos

Permitir que las operaciones automáticas puedan distinguirse de las realizadas directamente por un usuario.

Los mecanismos funcionales correspondientes deberán identificar el origen automático cuando resulte necesario para reconstruir la operación.

Los errores de ejecución y los intentos fallidos se tratarán mediante registros técnicos separados de los registros funcionales de operaciones completadas.

Se utilizarán mecanismos de registro técnico proporcionados por la aplicación y sus herramientas habituales, sin desarrollar una plataforma independiente de auditoría de seguridad.

Los registros técnicos deberán respetar las restricciones de información sensible definidas en R12F01.

- **R12F02T03P01:** ejecutar una asignación automática de créditos y comprobar que su historial permite identificar el origen automático
- **R12F02T03P02:** ejecutar una operación administrativa y comprobar que puede distinguirse de una operación automática
- **R12F02T03P03:** provocar el rechazo de una operación inválida y comprobar que no aparece como operación de negocio completada
- **R12F02T03P04:** provocar un error técnico controlado y comprobar que puede registrarse mediante los mecanismos técnicos correspondientes
- **R12F02T03P05:** comprobar que un registro técnico de error no incluye contraseñas, tokens ni credenciales

#### R12F03 · Consulta administrativa de la trazabilidad

El sistema debe permitir al administrador general consultar el registro común de operaciones administrativas.

Esta consulta tendrá carácter exclusivamente informativo y no permitirá modificar los registros.

El acceso deberá limitarse al perfil autorizado.

##### R12F03T01 · Implementar la consulta autorizada del registro común

Desarrollar una operación de backend que permita recuperar los registros de trazabilidad administrativa.

La consulta deberá devolver la información necesaria para identificar:

- fecha y hora
- responsable u origen automático
- tipo de operación
- recurso afectado
- cambio registrado

Los registros podrán presentarse ordenados desde los más recientes.

La consulta aplicará filtros combinables por responsable, tipo de operación, recurso principal y periodo sobre el registro completo antes de paginar. El contrato [API-277](api/b12_trazabilidad_y_resumenes.md#api-277--consulta-del-historial) define los parámetros, la búsqueda literal y los límites temporales.

La consulta estará reservada al administrador general.

Los gestores, usuarios registrados y visitantes no podrán acceder al registro común, aunque intenten invocar directamente la operación del backend.

Esta restricción no afectará al acceso a los historiales funcionales que los distintos perfiles tengan autorizados.

- **R12F03T01P01:** consultar el registro común como administrador general y comprobar que se permite
- **R12F03T01P02:** comprobar que la consulta devuelve los datos necesarios para identificar las operaciones registradas
- **R12F03T01P03:** recuperar varios registros y comprobar que pueden ordenarse cronológicamente
- **R12F03T01P04:** intentar consultar el registro común como gestor y comprobar que se rechaza
- **R12F03T01P05:** intentar consultar el registro común como usuario registrado o visitante y comprobar que se rechaza
- **R12F03T01P06:** comprobar que la restricción de acceso se aplica también a las peticiones directas al backend
- **R12F03T01P07:** comprobar los filtros individuales y combinados antes de paginar, la búsqueda literal, los límites en los cambios de horario y el rechazo de parámetros inválidos

##### R12F03T02 · Implementar la interfaz de consulta administrativa

Crear una interfaz sencilla que permita al administrador general consultar los registros disponibles.

La interfaz incluirá:

- listado de operaciones registradas
- fecha y hora
- responsable
- tipo de operación
- recurso afectado
- filtros combinables de responsable, operación, entidad y periodo
- acceso a la información adicional del registro, cuando exista

La interfaz será exclusivamente de lectura.

No se desarrollarán herramientas de edición, eliminación, exportación, estadísticas ni cuadros de mando avanzados de auditoría.

- **R12F03T02P01:** acceder como administrador general a la interfaz y comprobar que muestra los registros
- **R12F03T02P02:** consultar diferentes operaciones y comprobar que se identifican sus responsables y recursos
- **R12F03T02P03:** consultar un registro con información adicional y comprobar que puede visualizarse
- **R12F03T02P04:** comprobar que la interfaz no ofrece acciones para modificar o eliminar registros
- **R12F03T02P05:** comprobar que un gestor no puede acceder a la interfaz administrativa de trazabilidad
- **R12F03T02P06:** combinar los filtros, verificar que una modificación efectiva vuelve a la primera página y comprobar el estado de resultados vacíos

#### R12F04 · Integridad y protección de la trazabilidad

El sistema debe proteger los registros de trazabilidad frente a modificaciones o eliminaciones mediante operaciones ordinarias.

Las operaciones que requieran un registro común deberán mantener la consistencia entre el cambio realizado y su trazabilidad.

##### R12F04T01 · Mantener la consistencia entre la operación y su registro

Integrar la escritura de los registros comunes con las operaciones administrativas correspondientes.

Cuando una operación requiera un registro común, su ejecución y el almacenamiento de la trazabilidad deberán mantenerse consistentes.

Se utilizarán los mecanismos transaccionales adecuados cuando las operaciones afecten a datos que deban confirmarse conjuntamente.

No deberá quedar registrada como completada una operación administrativa que finalmente haya sido rechazada o revertida.

Tampoco deberá confirmarse una modificación que requiera trazabilidad si falla la persistencia de su registro correspondiente.

Las operaciones que afecten además a créditos o reservas deberán mantener las garantías específicas definidas en R04 y R10.

- **R12F04T01P01:** completar una operación administrativa y comprobar que se conserva tanto el cambio como su registro
- **R12F04T01P02:** provocar un fallo al registrar la trazabilidad y comprobar que no se confirma una modificación que requiera ese registro
- **R12F04T01P03:** provocar un fallo en la operación principal y comprobar que no aparece como operación completada en el registro común
- **R12F04T01P04:** comprobar que una operación rechazada por falta de permisos no produce un registro funcional de operación completada
- **R12F04T01P05:** realizar una cancelación administrativa con devolución de créditos y comprobar la consistencia de sus registros e historiales
- **R12F04T01P06:** comprobar que una operación administrativa repetida no genera registros que representen falsamente modificaciones adicionales
- **R12F04T01P07:** completar una operación administrativa que modifique varias entidades y comprobar que genera un único registro común y conserva los demás cambios en sus históricos funcionales

##### R12F04T02 · Impedir modificaciones y eliminaciones de los registros

Proteger el registro común frente a operaciones ordinarias que pretendan modificar o eliminar su historial.

La aplicación no ofrecerá funciones administrativas de edición o eliminación de estos registros.

Las operaciones de consulta deberán mantener intacta la información almacenada.

Las restricciones deberán aplicarse en el backend y no depender únicamente de la interfaz.

La protección del registro común se complementará con las reglas de conservación específicas de los movimientos de créditos, reservas y demás recursos.

- **R12F04T02P01:** registrar una operación y comprobar que no existe una función ordinaria para modificar su contenido
- **R12F04T02P02:** comprobar que no existe una función ordinaria para eliminar registros del historial común
- **R12F04T02P03:** intentar modificar un registro mediante una petición directa al backend y comprobar que no se permite
- **R12F04T02P04:** intentar eliminar un registro mediante una petición directa al backend y comprobar que no se permite
- **R12F04T02P05:** consultar repetidamente un registro y comprobar que permanece inalterado
- **R12F04T02P06:** comprobar que una operación posterior no sobrescribe ni destruye la información de trazabilidad de una operación anterior

---

## 4. Aspectos pendientes relacionados con el RFTP

Los siguientes aspectos aparecen identificados como pendientes en la documentación estable del proyecto.

No reabren la definición de requisitos, funciones, tareas y pruebas previstas. Los detalles técnicos se concretarán antes de implementar las operaciones afectadas; los datos de demostración se prepararán antes de sus pruebas. La recuperación de contraseña conserva su decisión de alcance pendiente.

### 4.1 Cuenta y autenticación

- decisión sobre la incorporación y funcionamiento de la recuperación de contraseña
- Sesiones y roles verificados localmente en I02.6, con desactivación completa en I06.4. La asignación excepcional del primer administrador consta como actuación manual comunicada en Development y Production.

### 4.2 Membresía

- I04.4 verifica localmente la asignación mensual y la recuperación histórica. En Production, la [primera invocación automática](10_bitacora_de_desarrollo.md#primera-ejecución-automática-del-cron--anotación-final) del proceso diario devolvió HTTP 200. El resultado económico de esa invocación no está acreditado.

### 4.3 Créditos

Los ajustes con motivos `correction`, `promotion` y `other` y las transferencias promocionales están implementados y verificados localmente en [I04.5](10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales). La migración técnica `20261110133000` se aplicó también en Development y Neon Production. La verificación productiva de ajustes y transferencias sigue pendiente. Véase el [seguimiento de implementación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación).

- cantidades utilizadas en los datos de demostración

### 4.4 Reservas

- costes en créditos utilizados en los datos de demostración
- identificación de los eventos de demostración que serán generales o exclusivos para miembros

### 4.5 Establecimientos y datos de demostración

El rediseño posterior de IF-03 y sus verificaciones locales para R05F02T03P02–P03 se recogen en la [bitácora](10_bitacora_de_desarrollo.md#revisión-del-rediseño-de-if-03), sin ampliar la cobertura histórica de PostgreSQL.

Los datos de Sevilla, Málaga y Granada y el [catálogo común de nueve tipos y dieciocho servicios](01_contexto_y_alcance.md#584-catálogo-común-de-los-tres-establecimientos) están confirmados y cargados en desarrollo, con comprobaciones SQL/API/React puntuales. No se reabren requisitos, funciones ni pruebas RFTP; esta carga no declara completa la integración de I01.5. Permanecen pendientes:

- imágenes y recursos adicionales de demostración todavía no aprobados
- revisión visual global y comprobación conjunta de la coordinación entre establecimientos y confirmaciones de actividades

I03.5 acredita la gestión de establecimientos y servicios. El [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx) incorpora las galerías y distingue las comprobaciones de Development de la integración productiva pendiente.

### 4.6 Trazabilidad

- I06.2 consolida el mecanismo común de auditoría e I06.3 incorpora las consultas de API-B12. Queda pendiente su verificación íntegra en Production. La [trazabilidad por tarea](#5-seguimiento-de-implementación) delimita la cobertura local.

---

## 5. Seguimiento de implementación

El [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) actualiza la evidencia local de los recorridos incluidos en la regresión y consolida la revisión visual de IF-01–IF-34. La tabla conserva la trazabilidad específica de cada incremento, incluidas las limitaciones de sus primeras comprobaciones. R01–R12 y sus funciones, tareas y pruebas previstas definen el alcance y no constituyen por sí mismos evidencia de ejecución.

Las entradas de este apartado conservan el alcance y los pendientes de cada cierre local. El [seguimiento de implementación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) reúne el estado vigente hasta I06.4 y las comprobaciones de infraestructura del cierre técnico mínimo de I06.5.

El [cierre local de I06.3](10_bitacora_de_desarrollo.md#i063--cierre-local-de-consultas-y-dashboards) añade al final de la tabla R12F03T01/R12F03T02, CU-29, IF-32 y los resúmenes IF-33/IF-34 derivados de funciones y tareas existentes, conforme a API-277–API-286/API-289 y P-03. Se distinguen pruebas RFTP previstas, selección ejecutada ahora, evidencias anteriores reutilizadas y comprobaciones manuales comunicadas; no se afirma ejecución íntegra de cada identificador. Permanecen pendientes las verificaciones visuales y transversales indicadas en la bitácora, sin declarar completos R12, API-B12 ni I06.

El [cierre local de I06.2](10_bitacora_de_desarrollo.md#i062--cierre-local-del-mecanismo-común-de-auditoría), sobre `58cbbef` y `071a2a8`, consolida la trazabilidad de R12F01/R12F02/R12F04 del mecanismo común implementado. Los registros anteriores conservan el alcance histórico de cada cierre, incluidas las consultas que entonces permanecían pendientes y se incorporan después en I06.3.

El [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx), sobre `a481e40`, `0af19a5` y `d25afa8`, añade al final de la tabla la trazabilidad de imágenes, archivos y GPX. Las referencias anteriores conservan el alcance histórico de cada cierre; sus pendientes de imágenes y GPX se incorporan posteriormente en I06.1. Las pruebas previstas se vinculan con código y evidencia disponible sin afirmar ejecución íntegra de cada identificador: se separan las pruebas ejecutadas ahora, las reutilizadas y las comprobaciones manuales comunicadas de Development. El cierre no acredita borrado físico real, eliminación de huérfanos, Production ni validación global de AT-21.

El [cierre local de I05.1](10_bitacora_de_desarrollo.md#i051--cierre-local-de-gestión-y-disponibilidad-de-aparcamiento), sobre `059d5e6` y `42ef9b7`, añade las relaciones R09/R12 indicadas al final de la tabla. Se reutilizan sus evidencias de PostgreSQL, frontend e integración; las reservas de fixture no acreditan servicios de confirmación/cancelación ni consumo/reintegro de créditos.

El [cierre local de I05.4](10_bitacora_de_desarrollo.md#i054--cierre-local-de-confirmación-de-reservas-de-aparcamiento) añade las relaciones R10/R04 de aparcamiento: confirmación real, consumo único, consultas propias y recuperación de estado persistido desde IF-18. La bitácora separa las ejecuciones de servicio, HTTP, React simulado e integración Chrome/PostgreSQL; este cierre reutiliza esos resultados sin repetir pruebas ni atribuir cobertura a eventos, salidas o cancelaciones.

El [cierre local de I03.1](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad) añade R05F01 y R05F06 en `67fb446`; reutiliza las evidencias separadas de portada, proximidad e integración, sin nuevas ejecuciones funcionales. La observación de publicación de IF-01 no acredita pruebas remotas de R05F06.

El [cierre local de I03.2](10_bitacora_de_desarrollo.md#i032--cierre-local-del-catálogo-y-fichas-públicas-de-rutas) añade la trazabilidad de R06F01/R06F02 para lectura pública; las pruebas se distinguen por unidad y no acreditan operaciones de escritura ni despliegue productivo.

La [revisión posterior de IF-04 e IF-05](10_bitacora_de_desarrollo.md#revisión-de-las-pantallas-públicas-de-rutas) conserva estas reglas y las condiciones de descarga R06F05, con presentación renovada y pruebas focalizadas.

El [cierre local de I03.3](10_bitacora_de_desarrollo.md#i033--cierre-local-de-agenda-y-fichas-públicas-de-actividades) añade la trazabilidad de R07/R08 para Agenda y fichas; separa las ejecuciones y no acredita operaciones de escritura ni despliegue productivo.

El [cierre local de I03.4](10_bitacora_de_desarrollo.md#i034--cierre-local-del-catálogo-y-fichas-públicas-de-merchandising) añade la trazabilidad de R11F04 para consulta pública; distingue referencias de imágenes y marcadores de la entrega real pendiente, sin acreditar operaciones administrativas o comerciales.

El [cierre local de I03.5](10_bitacora_de_desarrollo.md#i035--cierre-local-de-gestión-de-establecimientos-y-servicios) relaciona R05F03–R05F05 con IF-19/IF-26, HTTP/PostgreSQL y el recorrido integrado. Las pruebas enumeradas como referencias mantienen sus límites; la gestión de imágenes y las confirmaciones de eventos y salidas no quedan acreditadas.

El [cierre local de I03.6](10_bitacora_de_desarrollo.md#i036--cierre-local-de-gestión-de-rutas) incorpora gestión local y central de rutas y auditoría; las pruebas de referencia siguientes se relacionan con la evidencia disponible sin afirmar la ejecución íntegra de cada prueba prevista. GPX, imágenes y coordinación global siguen pendientes.

El [cierre local de I03.7](10_bitacora_de_desarrollo.md#i037--cierre-local-de-gestión-de-eventos-y-salidas-organizadas) relaciona R07/R08 con la gestión contextual y sus pruebas existentes; los escenarios citados son referencias y no implican ejecutar íntegramente las pruebas previstas. Las confirmaciones se incorporan después en I05.2/I05.3; las cancelaciones individuales se incorporan después en I05.6; imágenes, GPX y coordinación global siguen pendientes.

El [cierre local de I03.8](10_bitacora_de_desarrollo.md#i038--cierre-local-de-administración-de-merchandising) relaciona R11/R12 con la administración y sus pruebas existentes. Las referencias siguientes no acreditan la ejecución íntegra de las pruebas previstas: carga, validación real, autorización de asociaciones y entrega de imágenes siguen pendientes de API-B11.

El [cierre local de I05.2](10_bitacora_de_desarrollo.md#i052--cierre-local-de-confirmación-de-reservas-de-eventos) añade confirmación de eventos, consultas propias combinadas e IF-07; los escenarios citados se relacionan con las pruebas existentes sin atribuir ejecución íntegra a todas las pruebas previstas. Las salidas se incorporan después en I05.3; las cancelaciones individuales se incorporan después en I05.6 y la validación global sigue pendiente.

La cadena `R → F → T → P → Código → Commit` se consolida progresivamente con referencias existentes. Los cierres de [I02.6](10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad), [I04.1](10_bitacora_de_desarrollo.md#i041--cierre-local-de-consultas-de-créditos), [I04.2](10_bitacora_de_desarrollo.md#i042--cierre-local-de-solicitudes-de-membresía), [I04.3](10_bitacora_de_desarrollo.md#i043--cierre-local-de-confirmación-de-membresías), [I04.4](10_bitacora_de_desarrollo.md#i044--cierre-local-de-asignación-mensual-y-recuperación), [I04.5](10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales), [I04.6](10_bitacora_de_desarrollo.md#i046--cierre-local-de-servicios-de-consumo-y-devolución) e [I04.7](10_bitacora_de_desarrollo.md#i047--verificación-conjunta-y-cierre-local-de-i04) delimitan la ejecución acreditada; las pruebas previstas en cada tarea no se presentan como ejecutadas por el mero cierre documental.

| Requisito, función y tareas                                                                                                                                                        | Código y pruebas versionadas de referencia                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Commits disponibles y límite                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R07F01T02, R07F03T01–T03 y R07F04T02–T03 · Modalidades, gestión autorizada y protección; referencias R07F03T01P01–P04 y R07F03T03P01–P05                                           | [servicio](../backend/src/modules/activities/activities.service.js), [HTTP/PostgreSQL](../backend/tests/managed-events-postgres.test.js), [IF-20](../frontend/src/features/management/ManagedEventsPage/ManagedEventsPage.test.jsx) e [integración](../frontend/tests/integration/managed-events-browser-postgres.test.jsx)                                                                                                                                                                                                                              | `2230647`, `73563f3`; imágenes y confirmación individual pendientes                                                                                                                                                                                                                                                                                                                                                                                                              |
| R08F01T03, R08F03T01–T03 y R08F04T02–T03 · Salidas, selección de recorrido y protección; referencias R08F03T01P01–P04 y R08F01T03P01–P06                                           | [servicio](../backend/src/modules/activities/activities.service.js), [HTTP/PostgreSQL](../backend/tests/managed-rides-postgres.test.js), [IF-21](../frontend/src/features/management/ManagedRidesPage/ManagedRidesPage.test.jsx) e [integración](../frontend/tests/integration/managed-rides-browser-postgres.test.jsx)                                                                                                                                                                                                                                  | `9594ac4`, `0935a80`; GPX e imágenes pendientes; confirmación posterior en I05.3 y cancelación individual en I05.6                                                                                                                                                                                                                                                                                                                                                               |
| R07F05T01–T03 y R08F05T01–T04 · Publicación, retirada y cancelación completa; referencias R07F05T02P01–P05 y R08F05T02P01–P05                                                      | [servicio](../backend/src/modules/activities/activities.service.js), [publicación](../backend/tests/activity-publication-postgres.test.js), [cancelación de eventos](../backend/tests/event-cancellation-postgres.test.js) y [salidas](../backend/tests/ride-cancellation-postgres.test.js)                                                                                                                                                                                                                                                              | `2357d76`, `bf5f78b`, `73563f3`, `0935a80`; reintegros históricos locales; cancelación individual incorporada después en I05.6 y AT-21 global pendiente                                                                                                                                                                                                                                                                                                                          |
| R06F01T01–T03, R06F03T01–T04 · Datos, puntos y gestión local; referencias R06F03T02P01–P05 y R06F03T04P01–P04                                                                      | [servicio](../backend/src/modules/routes/routes.service.js), [PostgreSQL](../backend/tests/admin-establishments-postgres.test.js), [IF-22](../frontend/src/features/management/ManagedRoutesPage/ManagedRoutesPage.test.jsx) e [integración](../frontend/tests/integration/managed-routes-browser-postgres.test.jsx)                                                                                                                                                                                                                                     | c77a0aa, 6d379c3; imágenes, GPX y coordinación futura con salidas pendientes                                                                                                                                                                                                                                                                                                                                                                                                     |
| R06F04T01–T05 · Gestión, publicación y retirada; referencias R06F04T03P01–P06 y R06F04T04P01–P05                                                                                   | [servicio](../backend/src/modules/routes/routes.service.js), [PostgreSQL](../backend/tests/admin-establishments-postgres.test.js), [IF-30](../frontend/src/features/admin/AdminRoutesPage/AdminRoutesPage.test.jsx) e [integración](../frontend/tests/integration/admin-routes-browser-postgres.test.jsx)                                                                                                                                                                                                                                                | c77a0aa, 76974ef; verificación local, sin acreditar despliegue                                                                                                                                                                                                                                                                                                                                                                                                                   |
| R12F02T01P05 y R12F04T01 · Auditoría y atomicidad de rutas                                                                                                                         | [servicio de rutas](../backend/src/modules/routes/routes.service.js), [auditoría](../backend/src/modules/audit/audit.service.js) y [PostgreSQL](../backend/tests/admin-establishments-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                  | c77a0aa; alcance limitado a rutas, AT-21 global pendiente                                                                                                                                                                                                                                                                                                                                                                                                                        |
| R01F01T01–T03 · Registro                                                                                                                                                           | [users](../backend/src/modules/users/users.routes.js), [PostgreSQL](../backend/tests/users-postgres.test.js) y [React](../frontend/src/features/auth/RegistrationPage/RegistrationPage.test.jsx)                                                                                                                                                                                                                                                                                                                                                         | b6702cb, cdb4a52; sin privilegios administrativos desde el registro                                                                                                                                                                                                                                                                                                                                                                                                              |
| R02F01T01–T03, R02F02T01–T02, R02F03T01 · Sesión y cuenta activa                                                                                                                   | [auth](../backend/src/modules/auth/auth.routes.js), [sesiones](../backend/tests/sessions-postgres.test.js), [autenticación/perfil](../backend/tests/auth-postgres.test.js) y [límites](../backend/tests/request-limits-postgres.test.js)                                                                                                                                                                                                                                                                                                                 | b014227, 4f5ebb9, f22db1a, dad0574, b14470f; aa6184f: login/logout y sesión tras recarga comprobados manualmente en producción según I06.5, sin acreditar todas las restricciones o pruebas de seguridad                                                                                                                                                                                                                                                                         |
| R01F02T01–T02, R01F03T01–T03, R01F04T01–T02 · Perfil y credenciales                                                                                                                | [servicio](../backend/src/modules/users/users.service.js), [correo](../backend/tests/email-change-postgres.test.js), [contraseña](../backend/tests/password-change-postgres.test.js) y [Chrome](../frontend/tests/integration/login-browser-postgres.test.jsx)                                                                                                                                                                                                                                                                                           | a635b84, b03a656, c64f75d, df5046f, 52f5b88, c61cd36; recuperación de contraseña olvidada no definida                                                                                                                                                                                                                                                                                                                                                                            |
| R01F05T01, R02F05T01, R02F06T02 · Consulta y acceso administrativo                                                                                                                 | [controlador](../backend/src/modules/users/users.controller.js) y [pruebas](../backend/tests/admin-users-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                                                                                               | 74cd2b7; cobertura limitada al ámbito de cuentas                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| R02F04T01–T04, R01F05T02–T03, R12F01T02, R12F02T01, R12F04T01 · Roles, reactivación y auditoría                                                                                    | [servicio](../backend/src/modules/users/users.service.js), [auditoría](../backend/src/modules/audit/audit.service.js), [integración](../backend/tests/administration-postgres.test.js) e [IF-27](../frontend/src/features/admin/AdminUsersPage/AdminUsersPage.test.jsx)                                                                                                                                                                                                                                                                                  | d882f91, 5876f82, 6b0839c; desactivación completa incorporada después en I06.4; otras auditorías pendientes                                                                                                                                                                                                                                                                                                                                                                      |
| R02F01T03 · Retorno REC-02                                                                                                                                                         | [validación](../frontend/src/features/auth/auth.js) y [recorridos React](../frontend/src/features/auth/LoginPage/LoginPage.test.jsx)                                                                                                                                                                                                                                                                                                                                                                                                                     | 4c1f596, 00a9cc4, ea182db y b3ab3eb; rutas privadas personales y /admin/usuarios y /admin/membresias implementadas                                                                                                                                                                                                                                                                                                                                                               |
| R03F01T01–T03, R03F03T01 · Solicitudes y nueva aceptación                                                                                                                          | [servicio](../backend/src/modules/memberships/memberships.service.js), [repositorio](../backend/src/modules/memberships/memberships.repository.js) y [HTTP/PostgreSQL](../backend/tests/membership-quote-postgres.test.js)                                                                                                                                                                                                                                                                                                                               | 5d15922, 7911cb2; condiciones, identidad conservada, versiones, titularidad, CSRF, POST/PATCH concurrentes y rollback verificados; cobertura de T01 de lectura y solicitud pendiente, sin confirmar periodos ni completar renovaciones                                                                                                                                                                                                                                           |
| R03F04T01–T02 · Estado y condiciones personales; P01–P05 de vigencia y P01–P04 de consulta, con periodos de fixture                                                                | [servicio y cálculo](../backend/src/modules/memberships/memberships.service.js), [cálculo puro](../backend/tests/membership-quote.test.js), [modalidades HTTP](../backend/tests/membership-plans.test.js) y [HTTP/PostgreSQL](../backend/tests/membership-quote-postgres.test.js)                                                                                                                                                                                                                                                                        | 5d15922, 7911cb2; ausencia, periodos activos, expirados y futuros, límites de Madrid y tres contextos de estimación; no acredita la operación de confirmación ni las autorizaciones de módulos dependientes                                                                                                                                                                                                                                                                      |
| R03F01T04 · P01–P05 y R03F04T03 · P01–P03; IF-15 y resumen IF-13                                                                                                                   | [consultas compartidas](../frontend/src/features/account/membership.js), [IF-15 y pruebas](../frontend/src/features/account/MembershipPage/MembershipPage.test.jsx), [IF-13](../frontend/src/features/account/AccountSummaryPage/AccountSummaryPage.jsx) y [pruebas del resumen](../frontend/src/features/account/AccountSummaryPage/AccountSummaryPage.test.jsx)                                                                                                                                                                                        | ea182db, 31202e8; React con HTTP simulado: selección, aceptación, POST/PATCH, conflictos, recuperación y caché privada; recorrido principal integrado verificado en I04.3, sin aprobación visual definitiva                                                                                                                                                                                                                                                                      |
| R03F02T01–T02, R03F03T02–T03 · Confirmación, listado y renovaciones                                                                                                                | [servicio](../backend/src/modules/memberships/memberships.service.js), [cálculo](../backend/src/modules/memberships/memberships.calculations.js), [pruebas puras](../backend/tests/membership-quote.test.js) y [HTTP/PostgreSQL](../backend/tests/membership-quote-postgres.test.js)                                                                                                                                                                                                                                                                     | 780c213; primera activación, renovación activa y expirada, periodos e historial, permisos, versión y aceptación; R03F02T02P01–P02 y ejemplo R03F02T01P08 verificados, sin atribuir ejecución individual a todos los ejemplos previstos                                                                                                                                                                                                                                           |
| R03F02T03 · P01–P03; IF-28 y REC-03                                                                                                                                                | [IF-28 y pruebas React](../frontend/src/features/admin/AdminMembershipRequestsPage/AdminMembershipRequestsPage.test.jsx) y [recorrido Chrome integrado](../frontend/tests/integration/login-browser-postgres.test.jsx)                                                                                                                                                                                                                                                                                                                                   | b3ab3eb; React con HTTP simulado: paginación, revisión, cancelación, CSRF, resultado, conflictos, incertidumbre y privacidad; caso integrado REC-03 añadido en este cierre, pendiente de commit, con HTTP/PostgreSQL reales                                                                                                                                                                                                                                                      |
| R04F02T01–T02, T04–T05; R12F02T01P03 y R12F04T01 · Asignación inmediata y atomicidad                                                                                               | [asignación](../backend/src/modules/credits/credits.service.js), [cálculo y pruebas](../backend/tests/membership-allocation.test.js), [auditoría](../backend/src/modules/audit/audit.service.js) y [concurrencia/rollback](../backend/tests/membership-quote-postgres.test.js)                                                                                                                                                                                                                                                                           | 780c213; unión de días y diferencia positiva mensual, sin movimientos cero ni futuros; cuenta bloqueada antes de leer acumulados, saldo/movimiento/periodo/solicitud/auditoría atómicos y solapamientos reales comprobados; ampliación periódica verificada posteriormente en I04.4                                                                                                                                                                                              |
| R04F02T03 · P01–P04; R04F02T01/T04/T05 y R12F04T01 · Asignación mensual y recuperación                                                                                             | [servicio compartido](../backend/src/modules/credits/credits.service.js), [meses y persistencia](../backend/src/modules/credits/credits.repository.js), [ruta técnica](../backend/src/modules/credits/credits.controller.js), [pruebas puras](../backend/tests/membership-allocation.test.js) y [HTTP/PostgreSQL](../backend/tests/membership-quote-postgres.test.js)                                                                                                                                                                                    | fa2a208; meses actuales e históricos de membresías expiradas, proporcionalidad y acumulados, origen system/human, repetición, solapamiento real, rollback y recuperación parcial verificados localmente; Bearer/CRON_SECRET, HTTP y ausencia de sesiones comprobados; programación y ejecución en Vercel pendientes                                                                                                                                                              |
| R04F01T01 · Representación; P01–P05, alcance de lectura                                                                                                                            | [repositorio](../backend/src/modules/credits/credits.repository.js), [representación](../backend/src/modules/credits/credits.mapper.js) y [HTTP/PostgreSQL](../backend/tests/credits-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                   | 77ac325, 16a5a4e, d0174e7; cuentas reales y saldos resultantes por movimiento verificados con fixtures controladas, sin acreditar operaciones de escritura de negocio                                                                                                                                                                                                                                                                                                            |
| R04F01T02 · Consulta propia; P01–P03; R02F05T01 · Ámbito administrativo                                                                                                            | [servicio](../backend/src/modules/credits/credits.service.js), [rutas](../backend/src/modules/credits/credits.routes.js) y [HTTP/PostgreSQL](../backend/tests/credits-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                                  | 77ac325, 16a5a4e, d0174e7; consultas personales y administrativas verificadas; no exige membresía ni sesión del usuario consultado                                                                                                                                                                                                                                                                                                                                               |
| R04F01T03 · IF-16; P01–P03, alcance de asignación por confirmación; saldo de IF-13                                                                                                 | [IF-16](../frontend/src/features/account/CreditsPage/CreditsPage.jsx), [resumen](../frontend/src/features/account/AccountSummaryPage/AccountSummaryPage.jsx), [pruebas IF-16](../frontend/src/features/account/CreditsPage/CreditsPage.test.jsx) y [pruebas IF-13](../frontend/src/features/account/AccountSummaryPage/AccountSummaryPage.test.jsx)                                                                                                                                                                                                      | 00a9cc4; React con HTTP simulado y privacidad; P03 verificada en el recorrido integrado de I04.3 para saldo y movimiento tras confirmación, sin extender el resultado a otras escrituras ni aprobación visual definitiva                                                                                                                                                                                                                                                         |
| R04F04T04 · Consulta promocional; P01–P03                                                                                                                                          | [autorización y consulta](../backend/src/modules/credits/credits.service.js) y [HTTP/PostgreSQL](../backend/tests/credits-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                                                                              | c07fedc, d0174e7; backend verificado para administrador y gestor asignado; IF-25 e IF-29 verificadas posteriormente en I04.5                                                                                                                                                                                                                                                                                                                                                     |
| R04F03T01–T04 y R04F04T01–T03 · Incrementos, reducciones y compensación; R12F02/R12F04 · Atomicidad                                                                                | [servicio](../backend/src/modules/credits/credits.service.js), [auditoría](../backend/src/modules/audit/audit.service.js) y [HTTP/PostgreSQL](../backend/tests/credit-adjustments-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                      | 929c03c; cuatro operaciones, permisos/CSRF, motivo/comentario, saldo no negativo, movimientos inmutables, auditoría única, rollback y reducciones solapadas reales; no acredita despliegue remoto                                                                                                                                                                                                                                                                                |
| R04F05T01–T02 y R04F08T02 · Transferencias, titularidad e idempotencia                                                                                                             | [servicio](../backend/src/modules/credits/credits.service.js), [límites](../backend/src/security/request-limits.js), [migración técnica](../backend/db/migrations/20261110133000_recipient_lookup_limits.sql) y [HTTP/PostgreSQL](../backend/tests/promotional-transfers-postgres.test.js)                                                                                                                                                                                                                                                               | d0e6396; correo exacto y respuesta mínima, límites independientes de login/registro, 201/200/409, resultado histórico, UUID concurrentes, saldo/dos movimientos/auditoría atómicos y rollback; migración aplicada solo en caferacer_test                                                                                                                                                                                                                                         |
| R04F03T03, R04F04T03–T04 y R04F05T03 · IF-29 e IF-25                                                                                                                               | [IF-29 y pruebas React](../frontend/src/features/admin/AdminCreditsPage/AdminCreditsPage.test.jsx), [IF-25 y pruebas React](../frontend/src/features/management/PromotionalCreditsPage/PromotionalCreditsPage.test.jsx) y [Chrome integrado](../frontend/tests/integration/login-browser-postgres.test.jsx)                                                                                                                                                                                                                                              | 7293b38; HTTP simulado para estados, selección, validación, confirmación/cancelación, privacidad y resultados inciertos; recorrido focalizado React/HTTP/PostgreSQL real y revisión a 1440/390 px satisfactorios, sin acreditar conformidad WCAG completa ni despliegue                                                                                                                                                                                                          |
| R05F03T01–T03 · Alta, edición e IF-26; P01–P05 de T01, P01–P05 de T02 y P01–P04 de T03 como escenarios cubiertos en las pruebas enlazadas                                          | [API](../backend/src/modules/establishments/establishments.routes.js), [HTTP/PostgreSQL](../backend/tests/admin-establishments-postgres.test.js), [IF-26 y React](../frontend/src/features/admin/AdminEstablishmentsPage/AdminEstablishmentsPage.test.jsx) e [integración](../frontend/tests/integration/establishment-management-browser-postgres.test.jsx)                                                                                                                                                                                             | API-145 anticipada en `7293b38`; `5dffedd`, `07eceea`: locales activos/inactivos, alta atómica, edición y servicios; sin despliegue acreditado                                                                                                                                                                                                                                                                                                                                   |
| R05F04T01–T03 · Operación y autorización; T01P01–P02/P04–P05, T02P01–P04 y T03P01–P04; T01P03 solo avisos                                                                          | [servicio](../backend/src/modules/establishments/establishments.service.js), [HTTP/PostgreSQL](../backend/tests/admin-establishments-postgres.test.js), [IF-19 y React](../frontend/src/features/management/OperationalInfoPage/OperationalInfoPage.test.jsx) e [integración](../frontend/tests/integration/establishment-management-browser-postgres.test.jsx)                                                                                                                                                                                          | `5dffedd`, `07eceea`: horario, contacto, avisos y disponibilidad con ámbito asignado; imágenes de T01P03 pendientes de API-B11                                                                                                                                                                                                                                                                                                                                                   |
| R05F05T01–T05 · Estado, comprobación de reservas, restricciones e IF-26; T02P01–P06 y T03P01–P05; T04/T05 en el alcance local                                                      | [coordinación](../backend/src/modules/establishments/establishments.service.js), [HTTP/PostgreSQL y concurrencia](../backend/tests/admin-establishments-postgres.test.js), [IF-26 y React](../frontend/src/features/admin/AdminEstablishmentsPage/AdminEstablishmentsPage.test.jsx) e [integración](../frontend/tests/integration/establishment-management-browser-postgres.test.jsx)                                                                                                                                                                    | `5dffedd`, `07eceea`: conflicto para las tres modalidades con fixtures y concurrencia real con aparcamiento; verificación conjunta de confirmaciones de eventos/salidas y protocolo global pendientes; proximidad deriva del catálogo público activo                                                                                                                                                                                                                             |
| R04F06T01 · P01–P04 y T02 · Alcance transaccional interno                                                                                                                          | [servicio](../backend/src/modules/credits/credits.service.js), [repositorio](../backend/src/modules/credits/credits.repository.js) y [PostgreSQL real](../backend/tests/reservation-consumption-postgres.test.js)                                                                                                                                                                                                                                                                                                                                        | e73a722; consumo sobre titular y coste histórico almacenados, saldo suficiente/exacto/insuficiente, gratuidad, referencia a reserva, duplicados, concurrencia real y rollback de la transacción del llamador; reservas de fixture, sin acreditar autorización ni confirmación funcional de I05                                                                                                                                                                                   |
| R04F07T01–T02 y T03 · Alcance transaccional interno; R04F08T02–T03 · Saldo e historial                                                                                             | [servicios de consumo/devolución](../backend/src/modules/credits/credits.service.js) y [PostgreSQL real](../backend/tests/reservation-consumption-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                                                      | e73a722; 22 pruebas conjuntas satisfactorias: reintegro histórico a la cuenta original, vínculos a reserva/consumo, origen human/system, historial conservado, ausencia de consumo e incoherencias, reintegros duplicados y solapados, compatibilidad consumo/devolución y rollback; derecho a reintegro, plazos, aforo, coordinación completa y auditoría de I05 pendientes                                                                                                     |
| R04F08T02 · P01–P03; R04F08T01/T03 y R12 · Evidencias previas reutilizadas                                                                                                         | [ajustes/consumo concurrentes](../backend/tests/credit-adjustments-postgres.test.js), [transferencia/reducción concurrentes](../backend/tests/promotional-transfers-postgres.test.js) y [cierre conjunto](10_bitacora_de_desarrollo.md#i047--verificación-conjunta-y-cierre-local-de-i04)                                                                                                                                                                                                                                                                | 8ad5623; cuatro pruebas PostgreSQL reales adicionales, con ambos órdenes de precedencia, verifican saldo limitado, movimientos y saldos resultantes, rechazo sin efectos y auditoría de operaciones confirmadas; se reutilizan consultas, cálculos, inmutabilidad, duplicados y rollback de I04.1–I04.6, sin acreditar integración funcional de I05, protocolo global ni verificaciones remotas de I06                                                                           |
| R09F01T01–T03 · Datos, validación y solapamientos                                                                                                                                  | [validación](../backend/src/modules/parking/parking.validation.js), [persistencia](../backend/src/modules/parking/parking.repository.js) y [HTTP/PostgreSQL](../backend/tests/parking-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                  | 059d5e6; representación, capacidad/coste, calendario local, extremos, consecutivos y solapamientos en alta/edición/reasignación, incluida creación realmente concurrente; reutilización de franja cancelada mediante fixture, sin acreditar el flujo de R09F01T03P06                                                                                                                                                                                                             |
| R09F02T01–T03 · Consulta e IF-18, alcance previo de CU-13                                                                                                                          | [consulta](../backend/src/modules/parking/parking.service.js), [IF-18](../frontend/src/features/parking/ParkingAvailabilityPage/ParkingAvailabilityPage.jsx), [fechas/transporte](../frontend/src/features/parking/parking.test.js) y [pruebas React](../frontend/src/features/parking/ParkingAvailabilityPage/ParkingAvailabilityPage.test.jsx)                                                                                                                                                                                                         | 059d5e6, 42ef9b7; autenticación sin membresía, selección de establecimiento/fecha, plazas calculadas desde confirmadas y coste; no confirma reservas ni consume créditos                                                                                                                                                                                                                                                                                                         |
| R09F03T01–T03 · Gestión autorizada e IF-23                                                                                                                                         | [rutas](../backend/src/modules/parking/parking.routes.js), [IF-23](../frontend/src/features/parking/ParkingManagementPage/ParkingManagementPage.jsx) y [Chrome integrado](../frontend/tests/integration/parking-browser-postgres.test.jsx)                                                                                                                                                                                                                                                                                                               | 059d5e6, 42ef9b7; listado, detalle y alta, permisos locales/globales, contexto vigente, CSRF y navegación privada, incluidos establecimientos inactivos en gestión; cancelación completa incorporada después en I05.6                                                                                                                                                                                                                                                            |
| R09F04T01–T04; R10F05T04 · Edición y protección del coste                                                                                                                          | [servicio](../backend/src/modules/parking/parking.service.js), [formulario](../frontend/src/features/parking/ParkingManagementPage/ManagementPanel/BlockForm/BlockForm.jsx) y [PostgreSQL](../backend/tests/parking-postgres.test.js)                                                                                                                                                                                                                                                                                                                    | 059d5e6, 42ef9b7; capacidad hasta el número de confirmadas, horario/establecimiento/coste protegidos, recuento tras espera real y reasignación administrativa sin reescribir históricos; confirmadas/canceladas de fixture, sin acreditar confirmación concurrente por API-B09                                                                                                                                                                                                   |
| R12F02T01, R12F04T01 · Auditoría de gestión de bloques                                                                                                                             | [auditoría común](../backend/src/modules/audit/audit.service.js) y [rollback PostgreSQL](../backend/tests/parking-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                                                                                      | 059d5e6; un registro create/update por actuación, con reversión conjunta ante fallo; cancelación y consultas de auditoría pendientes de sus bloques                                                                                                                                                                                                                                                                                                                              |
| R07F01/R10F01T01–T02, R10F02T01–T04 y R04F06T01–T02 · Confirmación y consumo de eventos                                                                                            | [servicio](../backend/src/modules/reservations/reservations.service.js) y [HTTP/PostgreSQL](../backend/tests/event-reservation-http-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                                                                    | `fee5dd0`, `209e5cc`; cuenta, modalidad, membresía, aforo, duplicidad, consumo y coordinación con cancelación completa; confirmación de salidas posterior en I05.3 y AT-21 global pendiente                                                                                                                                                                                                                                                                                      |
| R10F03T01 · Consultas propias de eventos y aparcamiento; referencias P01–P04                                                                                                       | [repositorio](../backend/src/modules/reservations/reservations.repository.js) y [HTTP/PostgreSQL](../backend/tests/own-reservations-http-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                                                               | `209e5cc`; orden y paginación global, titularidad, histórico y `Location`; salidas incorporadas después en I05.3 e IF-17 de consulta en I05.5; cancelación incorporada después en I05.6                                                                                                                                                                                                                                                                                          |
| R08F01/R08F02, R10F01T01–T02, R10F02T01–T05, R10F03T01 y R04F06T01–T02 · Confirmación, consultas propias e IF-08                                                                   | [servicio](../backend/src/modules/reservations/reservations.service.js), [HTTP/PostgreSQL](../backend/tests/ride-reservation-http-postgres.test.js), [React simulado](../frontend/src/features/activities/RideReservation.test.jsx) e [integración Chrome](../frontend/tests/integration/ride-reservation-browser-postgres.test.jsx)                                                                                                                                                                                                                     | `80136d7`, `5bd4bbc`; CU-12/REC-05, membresía, recorrido, consumo, histórico y recuperación; cancelaciones individuales incorporadas después en I05.6; AT-21 global pendiente                                                                                                                                                                                                                                                                                                    |
| R10F03T01–T03 · Consultas propias y administrativas; referencias T01P01–P04, T02P01–P05 y T03P01–P05                                                                               | [backend](../backend/src/modules/reservations/reservations.service.js), [HTTP/PostgreSQL](../backend/tests/managed-reservations-postgres.test.js), [IF-17](../frontend/src/features/account/ReservationsPage/ReservationsPage.test.jsx), [IF-24](../frontend/src/features/management/ManagedReservationsPage/ManagedReservationsPage.test.jsx) e [integración](../frontend/tests/integration/managed-reservations-browser-postgres.test.jsx)                                                                                                             | `750b395`, `98c25ec`, `60e80c0`; CU-14/CU-21, titularidad, ámbito actual, histórico y participante mínimo; cancelaciones incorporadas después en I05.6                                                                                                                                                                                                                                                                                                                           |
| R10F03T02–T03; R10F04T02 y R04F07 · Refinamiento de IF-24                                                                                                                          | [interfaz y pruebas](../frontend/src/features/management/ManagedReservationsPage/ManagedReservationsPage.test.jsx), [cancelación](../frontend/src/features/reservations/CancellationAction.jsx)                                                                                                                                                                                                                                                                                                                                                          | CU-21 y API-232; filtros dependientes y confirmación modal; diseño aprobado, regresión local ordinaria y con PostgreSQL superada; refinamiento descrito en la [bitácora](10_bitacora_de_desarrollo.md#revisión-de-if-24--reservas-y-participantes)                                                                                                                                                                                                                               |
| R01F05T02–T03; R10F05T02; R04F07; R02 y R12 · Desactivación completa; referencias R01F05T02P01–P04, T03P01–P03 y R10F05T02P01–P06                                                  | [servicio](../backend/src/modules/users/users.service.js), [HTTP/PostgreSQL](../backend/tests/account-deactivation-http-postgres.test.js), [IF-27 React](../frontend/src/features/admin/AdminUsersPage/AdminUsersPage.test.jsx) e [integración Chrome](../frontend/tests/integration/admin-users-deactivation-browser-postgres.test.jsx)                                                                                                                                                                                                                 | `472964a`, `9ef0deb`; CU-24, inicio estricto, reintegros, sesiones, autorización, auditoría y rollback; [evidencias](10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas); AT-21 global pendiente                                                                                                                                                                                                                                               |
| R09F05T01; R10F01T02, R10F04T01–T03 y R10F05T01/T04; R04F07T01–T02; R12 · Coordinación y reintegros; referencias R09F05T01P02–P04/P06, R10F05T01P01–P06 y T04P05–P07               | [aparcamiento](../backend/tests/parking-cancellation-postgres.test.js), [eventos](../backend/tests/event-reservation-http-postgres.test.js), [salidas](../backend/tests/ride-reservation-http-postgres.test.js) y [servicio común](../backend/src/modules/reservations/reservations.service.js)                                                                                                                                                                                                                                                          | `8bc9f76`; siete cruces con esperas PostgreSQL observadas, estado, créditos y auditoría según escenario; [ejecuciones y límites](10_bitacora_de_desarrollo.md#i057--verificación-conjunta-y-cierre-local-de-i05); I06.4 incorporado posteriormente; AT-21 global pendiente                                                                                                                                                                                                       |
| R10F04T01–T04; R04F07T01–T02; R12 · Cancelaciones individuales y reintegros; referencias R10F04T01P01–P08, T02P01–P10 y T03P01–P06                                                 | [servicio](../backend/src/modules/reservations/reservations.service.js), [voluntaria HTTP/PostgreSQL](../backend/tests/own-cancellation-http-postgres.test.js), [administrativa HTTP/PostgreSQL](../backend/tests/admin-cancellation-http-postgres.test.js) y [acción React](../frontend/src/features/reservations/CancellationAction.jsx)                                                                                                                                                                                                               | `fb6f50e`, `b87c097`, `dfbc091`; CU-14/CU-21, IF-17/IF-24, plazo, autorización, reintegro histórico y auditoría; evidencias por unidad en [I05.6](10_bitacora_de_desarrollo.md#i056--cierre-local-de-cancelaciones-y-reintegros); AT-21 global pendiente                                                                                                                                                                                                                         |
| R09F05T01–T03; R10F05T01; R04F07; R12 · Cancelación completa de aparcamiento; referencias R09F05T01P01–P10, T02P01–P04 y T03P01–P06                                                | [servicio](../backend/src/modules/parking/parking.service.js), [HTTP/PostgreSQL](../backend/tests/parking-cancellation-postgres.test.js), [IF-23](../frontend/src/features/parking/ParkingManagementPage/ManagementPanel/BlockCancellation/BlockCancellation.jsx), [React simulado](../frontend/src/features/parking/ParkingAvailabilityPage/ParkingAvailabilityPage.test.jsx) e [integración Chrome](../frontend/tests/integration/parking-browser-postgres.test.jsx)                                                                                   | `bbf755a`, `816f79e`, `cda2468`; CU-20, historial, reintegros, rollback y recuperación incierta; verificación conjunta local en I05.7 y AT-21 global pendiente                                                                                                                                                                                                                                                                                                                   |
| R10F02T05 · Confirmación IF-07 y recuperación; referencias P01/P04–P06                                                                                                             | [interfaz](../frontend/src/features/activities/EventReservation.jsx), [React simulado](../frontend/src/features/activities/EventReservation.test.jsx) e [integración Chrome](../frontend/tests/integration/event-reservation-browser-postgres.test.jsx)                                                                                                                                                                                                                                                                                                  | `d404770`; revisión expresa, retorno tras login, resultado, actualización y consulta de incertidumbre sin reenviar; no acredita IF-17 ni cancelación individual                                                                                                                                                                                                                                                                                                                  |
| R10F01T01–T02; R10F02T01–T04; R04F06T01–T02 · Confirmación y consumo de aparcamiento                                                                                               | [servicio](../backend/src/modules/reservations/reservations.service.js), [PostgreSQL](../backend/tests/reservation-confirmation-postgres.test.js), [POST HTTP](../backend/src/modules/reservations/reservations.controller.js) y [pruebas HTTP](../backend/tests/reservation-confirmation-http-postgres.test.js)                                                                                                                                                                                                                                         | fee5dd0, 4893ab6; una plaza propia, acceso, plazos, aforo y duplicidad concurrentes, revalidación y reserva/consumo/saldo atómicos; R10F01T02 cubierto solo para confirmación y lectura de historial de fixture, sin cancelación operativa; esta evidencia no acredita eventos ni salidas                                                                                                                                                                                        |
| R10F03T01 · Consultas propias de aparcamiento                                                                                                                                      | [repositorio](../backend/src/modules/reservations/reservations.repository.js) y [HTTP/PostgreSQL](../backend/tests/own-reservations-http-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                                                               | d440088; backend anticipado de I05.5: titularidad, historial, inactivos, orden/paginación y canCancel; en ese cierre no completaba IF-17 ni consultas de los tres tipos, administrativas o participantes; I05.3 incorpora después el tercer tipo                                                                                                                                                                                                                                 |
| R10F02T05; R09F02T03 · Confirmación IF-18 y comprobación de resultados                                                                                                             | [interfaz](../frontend/src/features/parking/ParkingAvailabilityPage/ReservationPanel/ReservationPanel.jsx), [React simulado](../frontend/src/features/parking/ParkingAvailabilityPage/ReservationPanel/ReservationPanel.test.jsx) y [Chrome integrado](../frontend/tests/integration/parking-reservations-browser-postgres.test.jsx)                                                                                                                                                                                                                     | 02f7d98; revisión expresa, CSRF, envío único, resultado, disponibilidad/créditos y comprobación GET de respuesta incierta tras COMMIT real, sin otro POST; cierre local de I05.4, sin cancelación ni verificación global                                                                                                                                                                                                                                                         |
| R05F01T01 · P01–P03, alcance de portada pública                                                                                                                                    | [IF-01](../frontend/src/features/home/HomePage/HomePage.jsx), [React](../frontend/src/features/home/HomePage/HomePage.test.jsx) e [integración Chrome](../frontend/tests/integration/home-proximity-browser-postgres.test.jsx)                                                                                                                                                                                                                                                                                                                           | 67fb446; información estática anónima, identidad, layout público y navegación a destinos operativos; secciones futuras diferenciadas, sin CMS; recursos gráficos y revisión visual incorporados posteriormente                                                                                                                                                                                                                                                                   |
| R05F06T01–T04 · P01–P05 de T01, P01–P04 de T02/T03 y P01–P03 de T04                                                                                                                | [Haversine](../frontend/src/features/establishments/EstablishmentsPage/ProximitySearch/proximity.js), [pruebas puras](../frontend/src/features/establishments/EstablishmentsPage/ProximitySearch/proximity.test.js), [interfaz](../frontend/src/features/establishments/EstablishmentsPage/ProximitySearch/ProximitySearch.jsx) y [React](../frontend/src/features/establishments/EstablishmentsPage/ProximitySearch/ProximitySearch.test.jsx) e [integración Chrome](../frontend/tests/integration/home-proximity-browser-postgres.test.jsx)            | 67fb446; posición solo por acción expresa, cálculo/selección local, activos y distancia aproximada, excepciones y consulta manual, privacidad sin envío ni persistencia de coordenadas; posición/permisos emulados, sin verificación remota ni precisión GPS real acreditadas                                                                                                                                                                                                    |
| R06F02T01 · P01–P04; R06F02T02 · P01–P04                                                                                                                                           | [consultas](../backend/src/modules/routes/routes.controller.js), [HTTP/PostgreSQL](../backend/tests/routes-postgres.test.js), [IF-04](../frontend/src/features/routes/RoutesPage.jsx), [IF-05](../frontend/src/features/routes/RouteDetailPage.jsx) y [Chrome integrado](../frontend/tests/integration/routes-browser-postgres.test.jsx)                                                                                                                                                                                                                 | cc728c1, 0888677; catálogo y ficha públicos, estados y navegación; no acredita gestión, imágenes ni despliegue                                                                                                                                                                                                                                                                                                                                                                   |
| R06F01T01P04 y R06F01T02P02/P04–P06 · lectura parcial; R06F02T03P01/P03                                                                                                            | [repositorio](../backend/src/modules/routes/routes.repository.js), [representación](../backend/src/modules/routes/routes.mapper.js), [React](../frontend/src/features/routes/routes.test.jsx) y [Chrome](../frontend/tests/integration/routes-browser-postgres.test.jsx)                                                                                                                                                                                                                                                                                 | cc728c1, 0888677; unidades y puntos ordenados con coordenadas propias y establecimiento opcional; persistencia de fixture, sin acreditar validaciones de escritura ni R06F02T03P02 completa                                                                                                                                                                                                                                                                                      |
| R07F02T01–T02; R08F02T01–T02 · consulta e interfaces públicas                                                                                                                      | [backend](../backend/src/modules/activities/activities.controller.js), [HTTP Agenda](../backend/tests/activities-postgres.test.js), [HTTP fichas](../backend/tests/activity-details-postgres.test.js), [IF-06](../frontend/src/features/activities/AgendaPage.jsx), [IF-07/IF-08](../frontend/src/features/activities/ActivityDetailPage.jsx), [React](../frontend/src/features/activities/activities.test.jsx) e [integración Chrome](../frontend/tests/integration/activities-browser-postgres.test.jsx)                                               | 0b07882; lectura de publicadas, filtro temporal, modalidades, disponibilidad y navegación; no acredita operaciones de reserva, gestión o cancelación                                                                                                                                                                                                                                                                                                                             |
| R07F01T01 y R08F01T01 · lectura parcial; R08F02T03P02–P05 · alcance parcial del recorrido contextual                                                                               | [consultas](../backend/src/modules/activities/activities.repository.js), [fichas](../backend/tests/activity-details-postgres.test.js) e [integración](../frontend/tests/integration/activities-browser-postgres.test.jsx)                                                                                                                                                                                                                                                                                                                                | 0b07882; datos y estados de fixture, ruta no publicada con puntos ordenados y sin descarga operativa; escritura, gestión y autorización de GPX permanecen pendientes                                                                                                                                                                                                                                                                                                             |
| R11F01T01–T02, R11F02T01–T03 · Datos, borradores y edición; referencias R11F01T01P01–P06 y R11F02T01P01–P05                                                                        | [servicio](../backend/src/modules/merchandise/merchandise.service.js), [HTTP/PostgreSQL](../backend/tests/admin-merchandise-postgres.test.js), [IF-31 y React](../frontend/src/features/admin/AdminMerchandisePage/AdminMerchandisePage.test.jsx) e [integración](../frontend/tests/integration/admin-merchandise-browser-postgres.test.jsx)                                                                                                                                                                                                             | `c8e7eef`, `e7d29bd`; imágenes de R11F02T02P04/P05/P09/P10 y T03P04 pendientes de API-B11                                                                                                                                                                                                                                                                                                                                                                                        |
| R11F03T01–T03 y R11F05T01–T02 · Publicación, retirada, visibilidad y permisos; referencias R11F03T01P01–P06 y R11F03T02P01–P06                                                     | [rutas y controlador](../backend/src/modules/merchandise/merchandise.controller.js), [HTTP/PostgreSQL](../backend/tests/admin-merchandise-postgres.test.js), [IF-31 y React](../frontend/src/features/admin/AdminMerchandisePage/AdminMerchandisePage.test.jsx) e [integración](../frontend/tests/integration/admin-merchandise-browser-postgres.test.jsx)                                                                                                                                                                                               | `c8e7eef`, `e7d29bd`; asociaciones de fixture, sin acreditar carga ni validación real de bytes; AT-21 global pendiente                                                                                                                                                                                                                                                                                                                                                           |
| R12F02T01P07 y R12F04T01 · Auditoría de gestión de productos                                                                                                                       | [auditoría](../backend/src/modules/audit/audit.service.js) y [rollback HTTP/PostgreSQL](../backend/tests/admin-merchandise-postgres.test.js)                                                                                                                                                                                                                                                                                                                                                                                                             | `c8e7eef`; auditoría transaccional local, consultas API-B12 pendientes                                                                                                                                                                                                                                                                                                                                                                                                           |
| R05F04; R06F05; R07F04; R08F04; R11F02 · Refinamiento de galerías                                                                                                                  | [editor compartido](../frontend/src/components/ManagedImageGallery/ManagedImageGallery.jsx), [establecimientos](../frontend/src/features/management/OperationalInfoPage/EstablishmentGallery/EstablishmentGallery.test.jsx), [actividades](../frontend/src/features/management/ManagedActivityGallery/ManagedActivityGallery.test.jsx), [rutas](../frontend/src/features/routes/ManagedRouteGallery/ManagedRouteGallery.test.jsx) y [merchandising](../frontend/src/features/admin/AdminMerchandisePage/AdminMerchandisePage.test.jsx)                   | API-262–API-267 y API-275; borrador y guardado conjunto; diseño aprobado y pruebas pendientes según [bitácora](10_bitacora_de_desarrollo.md#refinamiento-de-gestión-y-editor-de-galerías)                                                                                                                                                                                                                                                                                        |
| R11F04T01–T02 · catálogo y filtros; T03–T04 · ficha parcial                                                                                                                        | [backend](../backend/src/modules/merchandise/merchandise.controller.js), [HTTP/PostgreSQL](../backend/tests/merchandise-postgres.test.js), [IF-09](../frontend/src/features/merchandise/MerchandisePage.jsx), [IF-10](../frontend/src/features/merchandise/MerchandiseDetailPage.jsx), [React](../frontend/src/features/merchandise/merchandise.test.jsx) y [Chrome integrado](../frontend/tests/integration/merchandise-browser-postgres.test.jsx)                                                                                                      | 1486cd8; lectura, filtros, precio y referencias; galería incorporada posteriormente en API-B11 y revisión visual aprobada. La evaluación completa de accesibilidad y la verificación integral en Production quedan fuera de la evidencia. No hay operaciones comerciales                                                                                                                                                                                                         |
| R05F02T01–T03; R05F04T01P03 y T02–T03 · Imágenes de establecimientos                                                                                                               | [gestión y pruebas React](../frontend/src/features/management/OperationalInfoPage/EstablishmentGallery/EstablishmentGallery.test.jsx), [consulta pública y pruebas](../frontend/src/features/establishments/PublicEstablishmentImages/PublicEstablishmentImages.test.jsx) y [galería compartida](../frontend/src/components/ManagedImageGallery/ManagedImageGallery.jsx)                                                                                                                                                                                 | `17b6486`, `cc9e2e9`; integración con componentes compartidos en `a481e40`; consulta, principal, orden, desvinculación, permisos y errores. React con HTTP simulado ejecutado en este cierre y recorrido real de Development comunicado; límites en I06.1                                                                                                                                                                                                                        |
| R06F03T02–T04; R06F04T02/T05; R06F02T01–T03 · Imágenes de rutas                                                                                                                    | [gestión y pruebas React](../frontend/src/features/routes/ManagedRouteGallery/ManagedRouteGallery.test.jsx), [consulta pública y pruebas](../frontend/src/features/routes/public-route-images.test.jsx) y [HTTP/PostgreSQL](../backend/tests/route-gallery-postgres.test.js)                                                                                                                                                                                                                                                                             | `8d60ab6`, `03d17c9`, `a481e40`; responsabilidad efectiva, ruta transferida, orden, principal y visibilidad. React y PostgreSQL aislado con Blob simulado ejecutados; comprobación real de Development comunicada, sin acreditar Production                                                                                                                                                                                                                                      |
| R07F03T02–T04; R08F03T02–T04; R07F04T04P02; R08F04T04P02; R07F02/R08F02 · Imágenes de actividades                                                                                  | [gestión y pruebas React](../frontend/src/features/management/ManagedActivityGallery/ManagedActivityGallery.test.jsx), [consulta pública y pruebas](../frontend/src/features/activities/public-activity-images.test.jsx), [presentación compartida](../frontend/src/components/PublicImageGallery/PublicImageGallery.jsx) y [servicio común](../backend/src/modules/files/activity-gallery.service.js)                                                                                                                                                   | `a481e40`; IF-20/IF-21 e IF-06–IF-08, permisos y modificación descriptiva con reservas sin alterar sus datos protegidos. React con HTTP simulado ejecutado y recorridos reales de Development comunicados; no implica reejecución de toda API-B07                                                                                                                                                                                                                                |
| R11F02T02P04/P05/P09/P10 y T03P04; R11F04T03P02/P03 · Galería de merchandising                                                                                                     | [IF-31 y pruebas React](../frontend/src/features/admin/AdminMerchandisePage/AdminMerchandisePage.test.jsx), [consulta pública y pruebas](../frontend/src/features/merchandise/merchandise.test.jsx), [HTTP/PostgreSQL](../backend/tests/merchandise-gallery-postgres.test.js) y [carga y pruebas](../backend/tests/files-upload-postgres.test.js)                                                                                                                                                                                                        | `954d29c`, `a20c70c`, `a481e40`; galería completa, comprobante temporal, principal válida de publicados y conservación de asociaciones. React y PostgreSQL aislado con Blob simulado ejecutados; almacenamiento real de Development comunicado. Las referencias a reutilización entre contenidos no incorporan una interfaz de selección manual de archivos                                                                                                                      |
| R06F05T01–T05; R08F02T03 · Incorporación, sustitución y descarga GPX                                                                                                               | [gestión y pruebas React](../frontend/src/features/routes/ManagedRouteGpx/ManagedRouteGpx.test.jsx), [descargas y pruebas React](../frontend/src/features/routes/GpxDownload/GpxDownload.test.jsx), [asociación HTTP/PostgreSQL](../backend/tests/route-gpx-postgres.test.js) y [descarga HTTP/PostgreSQL](../backend/tests/route-gpx-download-postgres.test.js)                                                                                                                                                                                         | `2ea0cae`, `34f4fbd`, `0af19a5`; cuerpo estricto, comprobante, responsabilidad, reservas, membresía y descarga contextual. React y PostgreSQL aislado con Blob simulado ejecutados; incorporación y descarga reales comunicadas. `hasGpx` no identifica la versión tras sustitución incierta; límites en I06.1                                                                                                                                                                   |
| R11F02T02P10; R06F05T02 · Conservación de referencias y mantenimiento API-271–API-276                                                                                              | [archivos registrados](../backend/src/modules/files/registered-file-cleanup.js), [pruebas PostgreSQL](../backend/tests/registered-file-cleanup-postgres.test.js), [inspección de huérfanos](../backend/src/modules/files/orphan-file-inspection.js) y [pruebas PostgreSQL](../backend/tests/orphan-file-inspection-postgres.test.js)                                                                                                                                                                                                                     | `c50bdc8`, `d25afa8`; 54 pruebas anteriores reutilizadas, ocho con PostgreSQL aislado y Blob simulado, sin repetirlas. Inspección real comunicada: nueve recientes, sin clasificación completa ni borrado; eliminación de huérfanos bloqueada y borrado físico de registrados sin acreditar                                                                                                                                                                                      |
| R12F01T01P01–P06; R12F01T02P01–P05 · Atribución y minimización                                                                                                                     | [servicio común](../backend/src/modules/audit/audit.service.js), [persistencia](../backend/src/modules/audit/audit.repository.js), [pruebas unitarias](../backend/tests/audit.test.js) y [contacto HTTP/PostgreSQL](../backend/tests/admin-establishments-postgres.test.js)                                                                                                                                                                                                                                                                              | `071a2a8`; política central, campos anidados de imágenes/puntos, texto funcional permitido y resumen de contacto sin valores personales. 17 unitarias ejecutadas en este cierre; contacto, atribución y rollback HTTP/PostgreSQL reutilizados de la implementación; representación y consultas API-B12 pendientes de I06.3                                                                                                                                                       |
| R12F02T01P01–P07; R12F04T01P01–P04/P06 · Operaciones administrativas reales y repetición                                                                                           | [roles y asignaciones](../backend/tests/administration-postgres.test.js), [establecimientos, servicios y rutas](../backend/tests/admin-establishments-postgres.test.js), [eventos](../backend/tests/managed-events-postgres.test.js), [salidas](../backend/tests/managed-rides-postgres.test.js), [productos](../backend/tests/admin-merchandise-postgres.test.js) y [GPX](../backend/tests/route-gpx-postgres.test.js)                                                                                                                                  | `58cbbef`, `071a2a8`; evidencia de no cambios, edición/publicación, galerías, permisos y rollback reutilizada: 125 pruebas en el primer informe y 17 unitarias/140 HTTP-PostgreSQL en el segundo, sin sumar ejecuciones solapadas. La selección nueva comprueba roles y otras operaciones representativas según la bitácora; no repite todas esas suites                                                                                                                         |
| R12F02T01P03; R12F02T02P01–P06; R12F02T03P01–P04; R12F04T01P05/P07 · Históricos, reintegros y registro único                                                                       | [membresías](../backend/tests/membership-quote-postgres.test.js), [ajustes](../backend/tests/credit-adjustments-postgres.test.js), [transferencias](../backend/tests/promotional-transfers-postgres.test.js), [desactivación](../backend/tests/account-deactivation-http-postgres.test.js), [cancelación administrativa](../backend/tests/admin-cancellation-http-postgres.test.js), [cancelaciones completas](../backend/tests/event-cancellation-postgres.test.js) y [reservas ordinarias](../backend/tests/reservation-confirmation-postgres.test.js) | Consolidación en I06.2, con antecedentes versionados en las filas de I04/I05/I06.4; selección ejecutada de confirmaciones iniciales y renovaciones, atribución humana/sistema, créditos, reintegros, repetición y rollback. Las salidas y bloques se comprueban también en sus pruebas de cancelación. 39 casos PostgreSQL seleccionados en total, con archivos y límites en la bitácora; no se añade auditoría administrativa a reservas ordinarias ni asignaciones automáticas |
| R12F04T02 · Inmutabilidad y conservación del registro                                                                                                                              | [permisos de aplicación](../backend/db/security/app-privileges.sql), [verificación PostgreSQL](../backend/tests/verification-postgres.test.js) y [operaciones con el rol ordinario](../backend/tests/db/app-privileges-validation.js)                                                                                                                                                                                                                                                                                                                    | I06.2 ejecuta el caso de identidades, históricos y permisos: lectura/inserción autorizadas y UPDATE/DELETE denegados con `42501`; ausencia de TRUNCATE contrastada en permisos. Las consultas de auditoría y su lectura repetida, así como las comprobaciones HTTP específicas pendientes de R12F03/R12F04T02, no quedan acreditadas antes de I06.3; sin prueba en Production                                                                                                    |
| R12 → R12F03 → R12F03T01 · P01–P06; R12F04T02; CU-29; API-277/API-278                                                                                                              | [consultas protegidas](../backend/src/modules/audit/audit.routes.js), [repositorio](../backend/src/modules/audit/audit.repository.js), [representaciones](../backend/src/modules/audit/audit.mapper.js) y [pruebas HTTP/PostgreSQL](../backend/tests/audit-queries-postgres.test.js)                                                                                                                                                                                                                                                                     | `da57673`; listado paginado, detalle, orden/desempate, BIGINT, origen, valores NULL, privacidad y lectura sin escritura. Suite ejecutada en este cierre junto con dashboards: 14 casos PostgreSQL en total; 31 pruebas anteriores reutilizadas del informe de la unidad. No se atribuye ejecución íntegra a todos los casos RFTP                                                                                                                                                 |
| R12 → R12F03 → R12F03T02 · P01–P05; CU-29; IF-32                                                                                                                                   | [AdminAuditPage](../frontend/src/features/admin/AdminAuditPage/AdminAuditPage.jsx) y [pruebas React](../frontend/src/features/admin/AdminAuditPage/AdminAuditPage.test.jsx)                                                                                                                                                                                                                                                                                                                                                                              | `70f9a4e`; consulta de listado y detalle, responsables/recursos, paginación, errores y pérdida de autorización, sin controles de escritura. Incluida en los 41 casos React ejecutados en este cierre con HTTP simulado; 38 anteriores reutilizados. Revisión visual aprobada posteriormente; evaluación completa de accesibilidad no acreditada                                                                                                                                  |
| R04/R05/R07/R08/R09/R10 → R04F04, R05F04, R07F03, R08F03, R09F03, R10F03 → R04F04T04, R05F04T03, R07F03T04, R08F03T04, R09F03T03, R10F03T03 · IF-33; P-03; API-283/API-284/API-289 | [resumen SQL](../backend/src/modules/dashboards/dashboards.repository.js), [HTTP/PostgreSQL](../backend/tests/dashboards-postgres.test.js), [IF-33](../frontend/src/features/management/EstablishmentDashboardPage/EstablishmentDashboardPage.jsx), [entrada contextual](../frontend/src/features/management/EstablishmentDashboardPage/ManagementEntryPage.jsx) y [React](../frontend/src/features/management/EstablishmentDashboardPage/EstablishmentDashboardPage.test.jsx)                                                                           | `4c2372f`, `3dc067e`; resumen de consultas existentes, sin nuevas tareas RFTP: permisos, establecimiento actual, cinco indicadores, dos listas limitadas, saldo y snapshot. Incluido en los 14 casos PostgreSQL y 41 React del cierre; 14 HTTP/PostgreSQL y 187 React anteriores reutilizados, sin sumar solapamientos. Comprobación local comunicada de un establecimiento diferenciada; variantes y validación global pendientes                                               |
| R01/R03/R05/R06/R12 → R01F05, R03F02, R05F03, R06F04, R12F03 → R01F05T01, R03F02T02, R05F03T03, R06F04T01, R12F03T01/T02 · IF-34; P-03; API-285/API-286/API-289                    | [resumen SQL](../backend/src/modules/dashboards/dashboards.repository.js), [HTTP/PostgreSQL](../backend/tests/dashboards-postgres.test.js), [IF-34](../frontend/src/features/admin/AdminDashboardPage/AdminDashboardPage.jsx), [React](../frontend/src/features/admin/AdminDashboardPage/AdminDashboardPage.test.jsx) y [navegación de sesión](../frontend/src/app/App/PublicLayout/SessionControls/SessionControls.test.jsx)                                                                                                                            | `4c2372f`, `104f05d`; cuatro indicadores, solicitudes y operaciones recientes, representación común, coherencia y `/admin` como entrada. Incluido en los 14 casos PostgreSQL y 41 React del cierre; 59 React anteriores reutilizados. Revisión visual de IF-34 aprobada posteriormente; validación integral en Production no acreditada                                                                                                                                          |

### Revisión de Agenda y fichas públicas de actividades

La revisión de IF-06–IF-08 mantiene R07F02/R08F02 y R10F01–R10F02, relacionados con CU-04, CU-11, CU-12 y CU-15. Los componentes [Agenda](../frontend/src/features/activities/AgendaPage.jsx), [fichas](../frontend/src/features/activities/ActivityDetailPage.jsx) y [reserva](../frontend/src/features/activities/EventReservation.jsx) se contrastan con las pruebas de [lectura](../frontend/src/features/activities/activities.test.jsx), [evento](../frontend/src/features/activities/EventReservation.test.jsx), [salida](../frontend/src/features/activities/RideReservation.test.jsx) y [GPX](../frontend/src/features/routes/GpxDownload/GpxDownload.test.jsx). La [bitácora](10_bitacora_de_desarrollo.md#revisión-de-agenda-y-fichas-de-actividades) distingue la evidencia simulada de las verificaciones pendientes.

### Revisión del área personal IF-13–IF-17

La revisión posterior de IF-13–IF-17 conserva R01F02–R01F04, R03F01–R03F04, R04F01 y R10F03–R10F04, relacionados con CU-08–CU-10 y CU-14. La evidencia React se localiza en las pruebas de [layout](../frontend/src/features/account/AccountPage/AccountPage.test.jsx), [resumen](../frontend/src/features/account/AccountSummaryPage/AccountSummaryPage.test.jsx), [perfil](../frontend/src/features/account/ProfilePage/ProfilePage.test.jsx), [membresía](../frontend/src/features/account/MembershipPage/MembershipPage.test.jsx), [créditos](../frontend/src/features/account/CreditsPage/CreditsPage.test.jsx) y [reservas](../frontend/src/features/account/ReservationsPage/ReservationsPage.test.jsx). La [bitácora](10_bitacora_de_desarrollo.md#revisión-del-área-personal-if-13if-17) distingue los resultados simulados de la integración pendiente, sin atribuir requisitos nuevos ni un commit todavía inexistente.

### Evidencia transversal de regresión local

El [cierre de regresión](10_bitacora_de_desarrollo.md#cierre-de-la-regresión-local-y-revisión-visual) actualiza las referencias anteriores a integraciones locales pendientes para los recorridos incluidos en las baterías ordinarias y PostgreSQL. La evidencia incluye el foco de IF-26 en el recorrido de desactivación de R05F05 y la conservación de archivos WebP tras desvincular imágenes de establecimientos y rutas, vinculada a R05F04 y R06F01. Se mantienen los requisitos y la trazabilidad existentes. La validación en producción conserva su estado pendiente.
