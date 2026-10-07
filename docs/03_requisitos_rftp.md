# 03 · Requisitos RFTP

## Estado del documento

**Estado:** BORRADOR INICIAL — REQUISITOS R CERRADOS, DESARROLLO F/T/P EN CURSO

Este documento define la estructura inicial del RFTP de CafeRacer.

La referencia funcional actual del proyecto está formada por:

- `01_contexto_y_alcance.md`;
- `02_actores_y_permisos.md`.

El anteproyecto constituye la línea base inicial del TFG, pero las decisiones posteriores confirmadas en la documentación estable prevalecen cuando concretan o modifican aspectos planteados inicialmente.

El RFTP evolucionará de forma iterativa junto con el desarrollo. No deberán incorporarse como requisitos confirmados funcionalidades futuras, ideas pendientes ni decisiones todavía no adoptadas expresamente.

---

## 1. Criterios del RFTP

La estructura utilizada sigue el modelo RFTP establecido en la documentación oficial del TFG:

- **R · Requisito:** capacidad que debe ofrecer el programa, expresada en lenguaje funcional o coloquial.
- **F · Función:** desglose técnico o subrequisito asociado a un requisito.
- **T · Tarea:** trabajo necesario para implementar una función.
- **P · Prueba:** comprobación planificada para verificar el cumplimiento de una tarea.

La trazabilidad del proyecto deberá mantenerse mediante la cadena: **Requisito → Función → Tarea → Prueba → Código → Commit**.

En esta versión inicial se consideran cerrados los requisitos principales `R`. Las funciones `F`, tareas `T` y pruebas `P` se desarrollan progresivamente a partir de estos requisitos, manteniendo la trazabilidad definida en este documento.

Las referencias a código y commits se incorporarán únicamente cuando exista una implementación real. No se crearán nombres de archivos, endpoints, pruebas, tareas o commits hipotéticos con el único objetivo de completar la estructura documental.

### 1.1 Criterios de elaboración

Los requisitos deberán:

- estar respaldados por el alcance funcional confirmado del proyecto;
- representar capacidades reconocibles del sistema;
- evitar solapamientos entre requisitos;
- mantener una granularidad suficiente para poder descomponerse posteriormente en varias funciones;
- mantener separadas las funcionalidades confirmadas de las posibles ampliaciones futuras;
- respetar los actores, permisos y restricciones establecidos en `02_actores_y_permisos.md`.

Las restricciones de acceso no se convertirán de forma automática en requisitos independientes. Cuando corresponda, se desarrollarán dentro de las funciones de autorización y mediante pruebas positivas y negativas.

Las cuestiones marcadas como pendientes solo se incorporarán al RFTP cuando exista una decisión confirmada o cuando su resolución sea necesaria para cerrar una función, tarea o prueba concreta.

---

## 2. Resumen de requisitos

| ID  | Requisito                              |
| --- | -------------------------------------- |
| R01 | Cuenta de usuario y perfil             |
| R02 | Autenticación, autorización y permisos |
| R03 | Membresía CafeRacer                    |
| R04 | Sistema de créditos                    |
| R05 | Franquicia y establecimientos          |
| R06 | Rutas para motocicletas                |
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

- creación de una cuenta gratuita;
- existencia de un perfil propio;
- consulta de los datos personales;
- modificación de nombre, apellidos, teléfono, correo electrónico y contraseña;
- existencia de un estado administrativo de la cuenta;
- consulta de cuentas por parte del administrador general;
- activación y desactivación de cuentas;
- conservación de los datos y del historial cuando una cuenta sea desactivada.

La gestión avanzada de bajas y la eliminación definitiva de cuentas no forman parte del alcance inicial.

#### R01F01 · Registro de cuenta

El sistema debe permitir que un visitante cree gratuitamente una cuenta de usuario proporcionando como datos obligatorios:

- nombre;
- apellidos;
- teléfono;
- correo electrónico;
- contraseña.

El correo electrónico deberá identificar de forma única a la cuenta.

Una cuenta creada correctamente quedará activa desde el momento del registro.

##### R01F01T01 · Definir la persistencia de las cuentas de usuario

Implementar la estructura de persistencia necesaria para almacenar los datos de la cuenta, incluyendo los datos personales requeridos, las credenciales y el estado administrativo de la cuenta.

El correo electrónico deberá disponer de una restricción que impida que existan dos cuentas asociadas a la misma dirección.

La contraseña deberá almacenarse de forma segura y no conservarse como texto legible.

- **R01F01T01P01:** comprobar que puede almacenarse una cuenta con todos los datos obligatorios.
- **R01F01T01P02:** comprobar que una cuenta nueva queda registrada con estado activo.
- **R01F01T01P03:** intentar registrar una segunda cuenta con un correo electrónico ya utilizado y comprobar que la operación es rechazada.
- **R01F01T01P04:** comprobar que la contraseña almacenada no coincide con la contraseña original en texto legible.

##### R01F01T02 · Implementar la lógica de registro

Implementar en el backend la operación de creación de cuentas, validando los datos recibidos antes de almacenarlos.

La operación deberá comprobar como mínimo:

- presencia de todos los datos obligatorios;
- formato válido del correo electrónico;
- inexistencia de otra cuenta con el mismo correo;
- validez de los datos conforme a las reglas establecidas para cada campo.

- **R01F01T02P01:** enviar datos de registro válidos y comprobar que la cuenta se crea correctamente.
- **R01F01T02P02:** omitir individualmente cada dato obligatorio y comprobar que el sistema rechaza el registro.
- **R01F01T02P03:** introducir un correo con formato no válido y comprobar que el sistema rechaza el registro.
- **R01F01T02P04:** intentar registrar un correo ya utilizado y comprobar que el sistema rechaza la operación.

##### R01F01T03 · Implementar la interfaz de registro

Crear la interfaz que permita introducir los datos necesarios y solicitar la creación de una cuenta.

La interfaz deberá informar al usuario cuando los datos introducidos no permitan completar el registro.

- **R01F01T03P01:** comprobar que el formulario muestra todos los campos obligatorios definidos para el registro.
- **R01F01T03P02:** completar el formulario con datos válidos y comprobar que permite finalizar correctamente el registro.
- **R01F01T03P03:** provocar un error de validación y comprobar que la interfaz informa del problema sin crear la cuenta.

---

#### R01F02 · Consulta del perfil propio

El sistema debe permitir que un usuario autenticado consulte los datos personales asociados a su propia cuenta.

La identificación y autorización del usuario se resolverán mediante las funcionalidades definidas en `R02 · Autenticación, autorización y permisos`.

##### R01F02T01 · Implementar la consulta de los datos del perfil

Implementar en el backend la operación necesaria para recuperar los datos personales correspondientes a la cuenta autenticada.

La respuesta deberá limitarse a los datos que deban estar disponibles en el perfil del propio usuario y no deberá exponer información interna o sensible innecesaria.

- **R01F02T01P01:** consultar el perfil de un usuario autenticado y comprobar que se recuperan los datos correspondientes a su propia cuenta.
- **R01F02T01P02:** comprobar que la respuesta no expone información sensible que no deba formar parte del perfil.

##### R01F02T02 · Implementar la interfaz del perfil

Crear la interfaz privada que permita al usuario visualizar los datos asociados a su cuenta.

- **R01F02T02P01:** acceder al perfil con una cuenta autenticada y comprobar que se muestran correctamente sus datos personales.
- **R01F02T02P02:** comprobar que los datos mostrados coinciden con los almacenados para la cuenta autenticada.

---

#### R01F03 · Modificación de datos personales

El sistema debe permitir que un usuario autenticado modifique los datos de su propio perfil autorizados dentro del alcance inicial:

- nombre;
- apellidos;
- teléfono;
- correo electrónico.

El usuario no podrá modificar mediante esta funcionalidad su rol, el estado administrativo de su cuenta, su membresía ni su saldo de créditos.

##### R01F03T01 · Implementar la modificación de los datos generales del perfil

Implementar en el backend la actualización de nombre, apellidos y teléfono, aplicando las validaciones correspondientes antes de almacenar los cambios.

- **R01F03T01P01:** modificar correctamente el nombre, apellidos y teléfono y comprobar que los nuevos valores quedan almacenados.
- **R01F03T01P02:** enviar datos no válidos y comprobar que la modificación es rechazada.
- **R01F03T01P03:** intentar incluir en la operación campos no autorizados del usuario y comprobar que no pueden modificarse.

##### R01F03T02 · Implementar el cambio de correo electrónico

Implementar la modificación del correo electrónico solicitando:

- contraseña actual;
- nuevo correo electrónico.

Antes de realizar el cambio, el sistema deberá comprobar:

- que la contraseña actual es correcta;
- que el nuevo correo tiene un formato válido;
- que el nuevo correo no pertenece a otra cuenta.

Dentro del alcance inicial no será necesario enviar un mensaje externo para verificar la propiedad del nuevo buzón.

- **R01F03T02P01:** introducir la contraseña correcta y un correo válido y disponible y comprobar que el cambio se realiza.
- **R01F03T02P02:** introducir una contraseña incorrecta y comprobar que el correo no se modifica.
- **R01F03T02P03:** intentar utilizar el correo de otra cuenta y comprobar que el cambio es rechazado.
- **R01F03T02P04:** introducir un correo con formato no válido y comprobar que el cambio es rechazado.

##### R01F03T03 · Implementar la interfaz de edición del perfil

Crear la interfaz que permita modificar los datos personales autorizados y comunicar los errores de validación producidos durante la operación.

- **R01F03T03P01:** modificar desde la interfaz los datos generales del perfil y comprobar que los cambios se reflejan correctamente.
- **R01F03T03P02:** solicitar un cambio de correo y comprobar que la interfaz requiere la contraseña actual.
- **R01F03T03P03:** provocar un error de validación y comprobar que la interfaz informa del problema sin aplicar cambios incorrectos.

---

#### R01F04 · Cambio de contraseña

El sistema debe permitir que un usuario autenticado cambie la contraseña asociada a su propia cuenta.

La modificación deberá requerir la contraseña actual antes de aceptar una nueva contraseña.

La recuperación de una contraseña olvidada no forma parte de esta función mientras dicha funcionalidad permanezca pendiente de decisión.

##### R01F04T01 · Implementar la modificación segura de la contraseña

Implementar en el backend la operación de cambio de contraseña.

Antes de almacenar la nueva credencial, el sistema deberá comprobar la contraseña actual y aplicar las reglas de validación y seguridad establecidas para las contraseñas.

La nueva contraseña deberá almacenarse de forma segura y no como texto legible.

- **R01F04T01P01:** proporcionar la contraseña actual correcta y una nueva contraseña válida y comprobar que el cambio se realiza.
- **R01F04T01P02:** proporcionar una contraseña actual incorrecta y comprobar que el cambio es rechazado.
- **R01F04T01P03:** comprobar que después del cambio la nueva contraseña es válida para la autenticación y la anterior deja de serlo.
- **R01F04T01P04:** comprobar que la nueva contraseña no queda almacenada como texto legible.

##### R01F04T02 · Implementar la interfaz de cambio de contraseña

Crear la interfaz que permita introducir la contraseña actual y la nueva contraseña y mostrar el resultado de la operación.

- **R01F04T02P01:** realizar correctamente un cambio de contraseña desde la interfaz.
- **R01F04T02P02:** introducir una contraseña actual incorrecta y comprobar que la interfaz informa del error y no modifica la contraseña.

---

#### R01F05 · Administración de cuentas

El sistema debe permitir que el administrador general consulte las cuentas existentes y pueda activar o desactivar una cuenta.

La desactivación no implicará la eliminación de sus datos ni de su historial.

El efecto de una cuenta desactivada sobre el acceso a funcionalidades privadas se desarrollará dentro de `R02 · Autenticación, autorización y permisos`.

##### R01F05T01 · Implementar la consulta administrativa de cuentas

Implementar en el backend las operaciones necesarias para que el administrador general pueda consultar las cuentas existentes y acceder a la información necesaria para su administración.

- **R01F05T01P01:** consultar el listado de cuentas como administrador y comprobar que se recuperan las cuentas existentes.
- **R01F05T01P02:** consultar una cuenta concreta y comprobar que se obtiene la información necesaria para su administración.

##### R01F05T02 · Implementar la activación y desactivación de cuentas

Implementar las operaciones administrativas que permitan modificar el estado de una cuenta entre activa y desactivada sin eliminar sus datos.

- **R01F05T02P01:** desactivar una cuenta activa y comprobar que su estado cambia correctamente.
- **R01F05T02P02:** comprobar que la desactivación conserva los datos de la cuenta.
- **R01F05T02P03:** reactivar una cuenta desactivada y comprobar que vuelve al estado activo.
- **R01F05T02P04:** comprobar que la operación de desactivación no elimina físicamente la cuenta.

##### R01F05T03 · Implementar la interfaz administrativa de cuentas

Crear la interfaz de administración necesaria para consultar las cuentas y ejecutar las operaciones de activación y desactivación.

- **R01F05T03P01:** acceder como administrador al listado de cuentas y comprobar que puede consultarse.
- **R01F05T03P02:** desactivar una cuenta desde la interfaz y comprobar que se refleja su nuevo estado.
- **R01F05T03P03:** reactivar una cuenta desde la interfaz y comprobar que el cambio queda reflejado.

---

### R02 · Autenticación, autorización y permisos

**Requisito:** CafeRacer debe controlar el acceso a las funcionalidades privadas y de gestión según la identidad del usuario, el estado de su cuenta, su membresía, su rol administrativo y, cuando corresponda, el establecimiento que tenga asignado.

**Ámbito confirmado:** Este requisito comprende:

- autenticación de usuarios registrados;
- restricción del acceso privado para cuentas desactivadas;
- separación entre cuenta, membresía y rol administrativo;
- gestión de los roles de gestor de establecimiento y administrador general;
- asignación y retirada de roles por parte del administrador general;
- asociación de gestores a establecimientos;
- comprobación de permisos en el backend;
- restricción de los gestores al establecimiento que tengan asignado;
- protección de recursos privados pertenecientes a otros usuarios;
- protección frente a intentos de acceso mediante manipulación de URLs, identificadores o datos enviados a la API.

La ocultación de opciones en la interfaz no sustituirá a las comprobaciones de autorización del servidor.

#### R02F01 · Inicio de sesión

El sistema debe permitir que un usuario registrado inicie sesión utilizando su correo electrónico y contraseña.

La autenticación únicamente deberá completarse cuando las credenciales sean válidas y la cuenta se encuentre activa.

El mecanismo técnico utilizado para mantener la autenticación entre peticiones se definirá posteriormente junto con la arquitectura de seguridad del proyecto.

##### R02F01T01 · Implementar la autenticación de credenciales

Implementar en el backend la operación de inicio de sesión mediante correo electrónico y contraseña.

La operación deberá:

- localizar la cuenta asociada al correo indicado;
- comprobar la contraseña proporcionada mediante el mecanismo seguro utilizado para las credenciales almacenadas;
- comprobar que la cuenta se encuentra activa;
- rechazar la autenticación cuando alguna de estas condiciones no se cumpla.

- **R02F01T01P01:** introducir un correo y una contraseña válidos de una cuenta activa y comprobar que la autenticación es aceptada.
- **R02F01T01P02:** introducir una contraseña incorrecta y comprobar que la autenticación es rechazada.
- **R02F01T01P03:** introducir un correo no asociado a ninguna cuenta y comprobar que la autenticación es rechazada.
- **R02F01T01P04:** utilizar credenciales válidas de una cuenta desactivada y comprobar que la autenticación es rechazada.

##### R02F01T02 · Crear el contexto de usuario autenticado

Implementar el mecanismo que permita identificar al usuario autenticado durante las operaciones privadas posteriores al inicio de sesión.

El mecanismo deberá permitir recuperar de forma fiable la identidad de la cuenta asociada a cada petición protegida.

- **R02F01T02P01:** iniciar sesión correctamente y comprobar que una petición privada posterior identifica al usuario autenticado.
- **R02F01T02P02:** realizar una petición privada sin autenticación válida y comprobar que el sistema rechaza el acceso.
- **R02F01T02P03:** comprobar que la identidad utilizada por el backend procede del contexto de autenticación y no de un identificador de usuario proporcionado libremente por el cliente.

##### R02F01T03 · Implementar la interfaz de inicio de sesión

Crear la interfaz que permita introducir correo electrónico y contraseña e iniciar la autenticación.

La interfaz deberá informar cuando no sea posible completar el acceso sin exponer información sensible innecesaria.

- **R02F01T03P01:** iniciar sesión desde la interfaz con credenciales válidas y comprobar que se accede al área privada correspondiente.
- **R02F01T03P02:** introducir credenciales incorrectas y comprobar que la interfaz informa de que no puede completarse el acceso.
- **R02F01T03P03:** intentar iniciar sesión con una cuenta desactivada y comprobar que no se concede acceso a la zona privada.

---

#### R02F02 · Cierre de sesión

El sistema debe permitir que un usuario autenticado cierre su sesión cuando lo desee.

El cierre deberá eliminar o invalidar el contexto de autenticación utilizado por la sesión actual, de forma que las operaciones privadas posteriores requieran una nueva autenticación.

##### R02F02T01 · Implementar el cierre de la sesión autenticada

Implementar en el backend la operación necesaria para finalizar o invalidar la autenticación actual del usuario.

- **R02F02T01P01:** cerrar una sesión autenticada y comprobar que la operación se completa correctamente.
- **R02F02T01P02:** intentar acceder a una funcionalidad privada después de cerrar sesión y comprobar que se requiere una nueva autenticación.

##### R02F02T02 · Implementar la acción de cierre de sesión en la interfaz

Incorporar a la zona autenticada una acción que permita al usuario cerrar su sesión.

Tras completar la operación, la interfaz deberá dejar de presentar al usuario como autenticado.

- **R02F02T02P01:** utilizar la acción de cierre de sesión desde la interfaz y comprobar que se abandona correctamente el área privada.
- **R02F02T02P02:** comprobar que después del cierre no permanecen accesibles mediante la interfaz acciones que requieran una sesión autenticada.

---

#### R02F03 · Control del estado de la cuenta

El sistema debe impedir el uso de funcionalidades privadas cuando la cuenta del usuario se encuentre desactivada.

La comprobación del estado de la cuenta deberá realizarse en el backend en las operaciones protegidas y no depender únicamente del estado existente en la interfaz.

##### R02F03T01 · Incorporar la comprobación de cuenta activa a las operaciones protegidas

Implementar un control reutilizable que compruebe que la cuenta identificada mediante la autenticación continúa activa antes de permitir una operación privada.

Esta comprobación deberá aplicarse aunque el usuario hubiese iniciado sesión antes de que su cuenta fuera desactivada.

- **R02F03T01P01:** utilizar una cuenta activa y comprobar que puede continuar accediendo a las funcionalidades privadas para las que tenga autorización.
- **R02F03T01P02:** desactivar una cuenta y comprobar que las operaciones privadas posteriores son rechazadas.
- **R02F03T01P03:** comprobar que disponer de un contexto de autenticación previo no permite a una cuenta desactivada seguir utilizando funcionalidades privadas.

---

#### R02F04 · Gestión de roles administrativos y asignación de gestores

El sistema debe permitir que el administrador general asigne y retire los roles administrativos contemplados por CafeRacer.

También debe permitir asociar los gestores de establecimiento con el establecimiento que deban administrar y modificar dicha asignación cuando corresponda.

La condición de gestor o administrador será independiente de la existencia de una membresía activa.

##### R02F04T01 · Representar los roles y asignaciones administrativas

Implementar la persistencia necesaria para conocer:

- qué usuarios disponen de un rol administrativo;
- qué rol tienen asignado;
- qué establecimiento corresponde a un gestor cuando proceda.

La representación concreta en la base de datos se definirá al diseñar el modelo de datos.

- **R02F04T01P01:** comprobar que puede identificarse correctamente a un usuario con rol de gestor.
- **R02F04T01P02:** comprobar que puede identificarse correctamente a un usuario con rol de administrador general.
- **R02F04T01P03:** comprobar que puede conocerse el establecimiento asociado a un gestor.
- **R02F04T01P04:** comprobar que el rol administrativo y el estado de membresía pueden mantenerse de forma independiente.

##### R02F04T02 · Implementar la asignación y retirada de roles

Implementar las operaciones administrativas que permitan al administrador general asignar o retirar los roles internos definidos por CafeRacer.

Estas operaciones deberán estar protegidas para impedir que otros perfiles modifiquen roles administrativos.

- **R02F04T02P01:** asignar un rol administrativo como administrador general y comprobar que queda registrado.
- **R02F04T02P02:** retirar un rol administrativo como administrador general y comprobar que deja de estar disponible.
- **R02F04T02P03:** intentar modificar roles con un usuario sin permisos de administrador general y comprobar que la operación es rechazada.

##### R02F04T03 · Implementar la asignación de gestores a establecimientos

Implementar las operaciones necesarias para asociar un gestor al establecimiento que deba administrar y modificar dicha asociación.

- **R02F04T03P01:** asignar un gestor a un establecimiento y comprobar que la relación queda registrada.
- **R02F04T03P02:** modificar la asignación de un gestor y comprobar que la nueva relación sustituye a la anterior conforme al modelo definido.
- **R02F04T03P03:** intentar modificar una asignación sin permisos de administrador general y comprobar que la operación es rechazada.

##### R02F04T04 · Implementar la interfaz administrativa de roles y gestores

Crear la interfaz necesaria para que el administrador general pueda consultar y gestionar los roles y las asignaciones de gestores.

- **R02F04T04P01:** asignar y retirar un rol desde la interfaz administrativa y comprobar que el resultado se refleja correctamente.
- **R02F04T04P02:** asignar o modificar el establecimiento de un gestor desde la interfaz y comprobar que la relación resultante es correcta.
- **R02F04T04P03:** comprobar que estas acciones no se encuentran disponibles para perfiles no autorizados.

---

#### R02F05 · Autorización por rol, membresía y establecimiento

El sistema debe determinar si un usuario autenticado puede realizar una operación protegida teniendo en cuenta, según corresponda:

- el estado de su cuenta;
- su rol administrativo;
- el estado de su membresía;
- la relación del gestor con el establecimiento afectado;
- las reglas de negocio específicas del recurso.

Disponer de un rol administrativo no concederá automáticamente las ventajas asociadas a una membresía.

Del mismo modo, disponer de una membresía activa no concederá permisos administrativos.

##### R02F05T01 · Implementar el control de acceso por rol

Implementar en el backend las comprobaciones necesarias para limitar las operaciones administrativas a los roles autorizados.

El administrador general deberá disponer de acceso global a las operaciones administrativas contempladas por el proyecto.

Los gestores únicamente podrán realizar las operaciones correspondientes a su ámbito de gestión.

- **R02F05T01P01:** realizar una operación reservada al administrador general con dicho rol y comprobar que es autorizada.
- **R02F05T01P02:** intentar la misma operación con un gestor y comprobar que es rechazada.
- **R02F05T01P03:** intentar una operación administrativa con un usuario registrado sin rol interno y comprobar que es rechazada.

##### R02F05T02 · Implementar el control de acceso por membresía

Implementar en el backend la comprobación del estado de membresía cuando una funcionalidad requiera expresamente una membresía activa.

La gestión del alta, renovación y expiración de la membresía se desarrollará dentro de `R03 · Membresía CafeRacer`.

- **R02F05T02P01:** acceder a una funcionalidad exclusiva para miembros con una membresía activa y comprobar que el control de acceso la autoriza.
- **R02F05T02P02:** intentar acceder a la misma funcionalidad con una cuenta registrada sin membresía activa y comprobar que el acceso es rechazado.
- **R02F05T02P03:** comprobar que un gestor sin membresía activa no obtiene ventajas exclusivas para miembros por disponer de un rol administrativo.
- **R02F05T02P04:** comprobar que un administrador sin membresía activa no obtiene ventajas exclusivas para miembros por disponer de un rol administrativo.

##### R02F05T03 · Implementar la restricción de los gestores por establecimiento

Implementar en el backend la comprobación que limite las operaciones de cada gestor a los recursos pertenecientes al establecimiento que tenga asignado.

- **R02F05T03P01:** realizar como gestor una operación autorizada sobre un recurso de su establecimiento y comprobar que se permite.
- **R02F05T03P02:** intentar como gestor la misma operación sobre un recurso perteneciente a otro establecimiento y comprobar que se rechaza.
- **R02F05T03P03:** comprobar que modificar manualmente el identificador del establecimiento o del recurso no permite superar esta restricción.

##### R02F05T04 · Adaptar la interfaz a los permisos del usuario

Configurar la interfaz para mostrar las zonas y acciones correspondientes a las capacidades del usuario autenticado.

Esta adaptación tendrá carácter de presentación y usabilidad y no sustituirá las comprobaciones de autorización realizadas en el backend.

- **R02F05T04P01:** acceder como usuario registrado y comprobar que no se muestran acciones administrativas.
- **R02F05T04P02:** acceder como gestor y comprobar que se muestran las herramientas correspondientes a su ámbito de gestión.
- **R02F05T04P03:** acceder como administrador general y comprobar que se encuentran disponibles las herramientas globales previstas.
- **R02F05T04P04:** intentar ejecutar directamente desde la API una operación oculta por la interfaz y comprobar que el backend sigue aplicando la autorización correspondiente.

---

#### R02F06 · Protección de recursos privados y operaciones de la API

El sistema debe impedir que un usuario acceda a información privada o ejecute operaciones sobre recursos para los que no dispone de autorización, aunque intente modificar manualmente URLs, identificadores o datos enviados al backend.

Los controles deberán aplicarse sobre los recursos propios de los usuarios y sobre los recursos administrados por los perfiles internos.

##### R02F06T01 · Comprobar la propiedad de los recursos privados de usuario

Implementar las comprobaciones necesarias para garantizar que un usuario solo accede o actúa sobre sus propios recursos privados cuando la funcionalidad así lo requiera.

La identidad del propietario deberá contrastarse en el backend con el usuario autenticado.

- **R02F06T01P01:** consultar un recurso privado propio y comprobar que el acceso es autorizado.
- **R02F06T01P02:** modificar manualmente el identificador para intentar consultar un recurso privado de otro usuario y comprobar que el acceso es rechazado.
- **R02F06T01P03:** intentar modificar o cancelar un recurso privado perteneciente a otro usuario y comprobar que la operación es rechazada.

##### R02F06T02 · Proteger las operaciones frente a manipulación del cliente

Implementar la validación de autorización en el backend sin confiar en permisos, identificadores o estados enviados únicamente desde la interfaz.

Las peticiones directas a la API deberán estar sometidas a las mismas reglas que las operaciones iniciadas desde la interfaz web.

- **R02F06T02P01:** enviar directamente una petición a una operación protegida sin autenticación y comprobar que es rechazada.
- **R02F06T02P02:** enviar una petición autenticada con un rol insuficiente y comprobar que es rechazada.
- **R02F06T02P03:** modificar manualmente identificadores de usuario, establecimiento o recurso y comprobar que no se obtiene acceso no autorizado.
- **R02F06T02P04:** comprobar que una operación válida realizada mediante la interfaz y la misma operación realizada directamente contra la API aplican las mismas reglas de autorización.

---

### R03 · Membresía CafeRacer

**Requisito:** CafeRacer debe permitir que un usuario registrado solicite una membresía mensual, trimestral o anual y que la administración gestione su activación y renovación, concediendo sus ventajas únicamente mientras permanezca activa.

**Ámbito confirmado:** Este requisito comprende:

- membresía opcional asociada a una cuenta;
- modalidades mensual, trimestral y anual;
- selección de modalidad por parte del usuario;
- confirmación administrativa de la activación;
- renovación de la membresía;
- consulta de su vigencia;
- expiración de la membresía;
- conservación de la cuenta, datos, historial y créditos tras la expiración;
- recuperación de las ventajas exclusivas cuando la membresía vuelva a estar activa.

Dentro del alcance del TFG no se procesarán pagos económicos reales.

Las ventajas concretas asociadas a una membresía activa se implementarán dentro de los requisitos correspondientes a créditos, eventos, salidas y rutas.

#### R03F01 · Solicitud de membresía

El sistema debe permitir que un usuario registrado solicite una membresía CafeRacer seleccionando una de las modalidades disponibles:

- mensual;
- trimestral;
- anual.

La solicitud no activará inmediatamente la membresía. Deberá permanecer pendiente hasta que sea confirmada por el administrador general.

Cada usuario podrá disponer como máximo de una solicitud de membresía pendiente.

Mientras una solicitud permanezca pendiente, el usuario podrá modificar la modalidad seleccionada.

##### R03F01T01 · Representar la información de membresía y solicitudes

Implementar la persistencia necesaria para conservar la información asociada a la membresía de un usuario y a sus solicitudes.

El sistema deberá poder conocer, cuando corresponda:

- la modalidad seleccionada;
- si existe una solicitud pendiente;
- la modalidad incluida en dicha solicitud;
- la fecha de inicio de la membresía;
- la fecha de finalización;
- si la membresía se encuentra vigente.

La representación concreta de estos datos y estados en la base de datos se definirá posteriormente al diseñar el modelo de datos.

- **R03F01T01P01:** comprobar que puede conservarse una solicitud de membresía con su modalidad asociada.
- **R03F01T01P02:** comprobar que puede almacenarse la información necesaria para conocer el periodo de vigencia de una membresía.
- **R03F01T01P03:** comprobar que la existencia de una membresía y el rol administrativo del usuario pueden mantenerse de forma independiente.

##### R03F01T02 · Implementar la creación de solicitudes de membresía

Implementar en el backend la operación que permita a un usuario registrado solicitar una membresía indicando la modalidad elegida.

La operación deberá impedir la creación de más de una solicitud pendiente para el mismo usuario.

La solicitud no deberá modificar las ventajas actuales del usuario hasta que sea confirmada.

- **R03F01T02P01:** solicitar una membresía mensual y comprobar que queda registrada como pendiente.
- **R03F01T02P02:** solicitar una membresía trimestral y comprobar que queda registrada con la modalidad correcta.
- **R03F01T02P03:** solicitar una membresía anual y comprobar que queda registrada con la modalidad correcta.
- **R03F01T02P04:** intentar crear una segunda solicitud mientras existe otra pendiente y comprobar que no se genera una nueva solicitud.
- **R03F01T02P05:** comprobar que una solicitud pendiente no concede todavía las ventajas de una membresía activa.

##### R03F01T03 · Implementar la modificación de una solicitud pendiente

Implementar la operación que permita al usuario cambiar la modalidad seleccionada mientras su solicitud continúe pendiente de confirmación.

La modificación deberá actuar sobre la solicitud existente y no crear una solicitud adicional.

- **R03F01T03P01:** cambiar una solicitud pendiente de modalidad mensual a trimestral y comprobar que se actualiza correctamente.
- **R03F01T03P02:** cambiar una solicitud pendiente a modalidad anual y comprobar que continúa existiendo una única solicitud.
- **R03F01T03P03:** intentar modificar una solicitud que ya haya sido confirmada y comprobar que la operación es rechazada.

##### R03F01T04 · Implementar la interfaz de solicitud de membresía

Crear la interfaz privada que permita consultar las modalidades disponibles, seleccionar una de ellas y solicitar la membresía.

Cuando exista una solicitud pendiente, la interfaz deberá mostrar su estado y permitir modificar la modalidad seleccionada.

- **R03F01T04P01:** seleccionar una modalidad desde la interfaz y comprobar que la solicitud queda registrada.
- **R03F01T04P02:** acceder con una solicitud pendiente y comprobar que su estado y modalidad se muestran correctamente.
- **R03F01T04P03:** modificar desde la interfaz la modalidad de una solicitud pendiente y comprobar que el cambio queda reflejado.

---

#### R03F02 · Activación de la membresía

El sistema debe permitir que el administrador general confirme una solicitud pendiente de membresía.

En una primera activación, la vigencia comenzará en la fecha en que el administrador confirme la solicitud.

La duración se determinará según la modalidad seleccionada:

- mensual: un mes;
- trimestral: tres meses;
- anual: un año.

La confirmación administrativa representa dentro del alcance del TFG el hito que permitiría activar la membresía tras un proceso de contratación. No se realizará ningún pago económico real.

##### R03F02T01 · Implementar la confirmación administrativa de una primera membresía

Implementar en el backend la operación que permita al administrador general confirmar una solicitud pendiente correspondiente a un usuario que no dispone de una membresía activa.

La confirmación deberá:

- utilizar la modalidad seleccionada en la solicitud;
- establecer como inicio la fecha de confirmación;
- calcular la fecha de finalización según la modalidad;
- dejar de considerar pendiente la solicitud;
- permitir que la membresía pase a considerarse activa.

- **R03F02T01P01:** confirmar una solicitud mensual y comprobar que la membresía comienza en la fecha de confirmación y tiene una duración de un mes.
- **R03F02T01P02:** confirmar una solicitud trimestral y comprobar que su periodo de vigencia corresponde a tres meses.
- **R03F02T01P03:** confirmar una solicitud anual y comprobar que su periodo de vigencia corresponde a un año.
- **R03F02T01P04:** comprobar que después de la confirmación deja de existir una solicitud pendiente.
- **R03F02T01P05:** intentar confirmar una membresía con un usuario sin permisos de administrador general y comprobar que la operación es rechazada.

##### R03F02T02 · Implementar la consulta administrativa de solicitudes pendientes

Implementar en el backend las operaciones necesarias para que el administrador general pueda consultar las solicitudes de membresía pendientes y la modalidad elegida por cada usuario.

- **R03F02T02P01:** consultar las solicitudes pendientes como administrador y comprobar que se recuperan correctamente.
- **R03F02T02P02:** comprobar que cada solicitud permite conocer el usuario y la modalidad seleccionada.

##### R03F02T03 · Implementar la interfaz administrativa de activación

Crear la interfaz que permita al administrador general consultar las solicitudes pendientes y confirmar su activación.

- **R03F02T03P01:** consultar desde la interfaz una solicitud pendiente y comprobar que se muestra su modalidad.
- **R03F02T03P02:** confirmar una solicitud desde la interfaz y comprobar que la membresía pasa a estar activa.
- **R03F02T03P03:** comprobar que las acciones de confirmación no están disponibles para perfiles sin permisos de administrador general.

---

#### R03F03 · Renovación de la membresía

El sistema debe permitir que un usuario solicite la renovación de su membresía seleccionando cualquiera de las modalidades disponibles.

La modalidad elegida para la renovación podrá ser diferente de la que tuviera anteriormente.

La renovación permanecerá pendiente hasta su confirmación por parte del administrador general.

Cuando la renovación se confirme:

- si la membresía continúa activa, el nuevo periodo se añadirá a partir de su fecha de finalización actual;
- si la membresía ya ha expirado, el nuevo periodo comenzará en la fecha de confirmación administrativa.

##### R03F03T01 · Implementar la solicitud de renovación

Implementar en el backend la operación que permita solicitar una renovación y seleccionar la modalidad correspondiente.

La operación deberá utilizar la misma regla de una única solicitud pendiente por usuario.

Mientras la solicitud permanezca pendiente, el usuario podrá modificar la modalidad seleccionada.

- **R03F03T01P01:** solicitar la renovación de una membresía activa y comprobar que la solicitud queda pendiente.
- **R03F03T01P02:** solicitar la renovación de una membresía expirada y comprobar que la solicitud queda pendiente.
- **R03F03T01P03:** seleccionar para la renovación una modalidad diferente a la anterior y comprobar que la solicitud conserva la nueva modalidad.
- **R03F03T01P04:** modificar la modalidad de una renovación pendiente y comprobar que no se crea una segunda solicitud.

##### R03F03T02 · Implementar la renovación de una membresía todavía activa

Implementar la confirmación administrativa de una renovación cuando la membresía continúe activa en el momento de la confirmación.

El nuevo periodo deberá comenzar a partir de la fecha de finalización vigente, evitando que el usuario pierda los días que todavía tenga disponibles.

- **R03F03T02P01:** renovar por un mes una membresía todavía activa y comprobar que un mes se añade a su fecha de finalización actual.
- **R03F03T02P02:** renovar con modalidad trimestral y comprobar que se añaden tres meses a la fecha de finalización actual.
- **R03F03T02P03:** renovar con modalidad anual y comprobar que se añade un año a la fecha de finalización actual.
- **R03F03T02P04:** cambiar de modalidad durante la renovación y comprobar que la ampliación utiliza la nueva modalidad seleccionada.

##### R03F03T03 · Implementar la renovación de una membresía expirada

Implementar la confirmación administrativa de una renovación cuando la membresía haya expirado antes de ser confirmada.

En este caso, el nuevo periodo deberá comenzar en la fecha de confirmación y no en la antigua fecha de finalización.

- **R03F03T03P01:** renovar una membresía expirada y comprobar que el nuevo inicio coincide con la fecha de confirmación.
- **R03F03T03P02:** comprobar que la nueva fecha de finalización se calcula desde el nuevo inicio conforme a la modalidad seleccionada.
- **R03F03T03P03:** solicitar una renovación mientras la membresía está activa, dejar que expire antes de confirmarla y comprobar que al confirmarse comienza un nuevo periodo desde dicha confirmación.

##### R03F03T04 · Implementar la interfaz de renovación

Crear la interfaz que permita al usuario solicitar la renovación, seleccionar una modalidad y consultar el estado pendiente de la solicitud.

- **R03F03T04P01:** solicitar una renovación desde la interfaz y comprobar que queda pendiente.
- **R03F03T04P02:** seleccionar una modalidad diferente a la anterior y comprobar que la solicitud refleja correctamente el cambio.
- **R03F03T04P03:** modificar una renovación pendiente y comprobar que la interfaz muestra la nueva modalidad seleccionada.

---

#### R03F04 · Consulta y vigencia de la membresía

El sistema debe permitir conocer si un usuario dispone de una membresía activa y consultar la información básica sobre su vigencia.

La condición de miembro activo deberá determinarse a partir del periodo vigente de la membresía.

Cuando dicho periodo finalice, el usuario deberá dejar de disponer de las funcionalidades que requieran una membresía activa sin perder su cuenta, datos, historial, reservas anteriores ni créditos acumulados.

##### R03F04T01 · Determinar la vigencia de la membresía

Implementar la lógica que permita determinar si la membresía de un usuario se encuentra activa en el momento de realizar una operación.

La comprobación deberá considerar las fechas de inicio y finalización correspondientes al periodo vigente.

No será necesario depender de una modificación manual realizada por el administrador cuando llegue la fecha de expiración.

- **R03F04T01P01:** comprobar que una membresía dentro de su periodo de vigencia se considera activa.
- **R03F04T01P02:** comprobar que una membresía cuyo periodo haya finalizado deja de considerarse activa.
- **R03F04T01P03:** comprobar que una solicitud pendiente no se considera una membresía activa.
- **R03F04T01P04:** comprobar que una renovación confirmada vuelve a proporcionar una membresía activa durante su nuevo periodo.

##### R03F04T02 · Implementar la consulta de la membresía propia

Implementar en el backend la operación que permita al usuario consultar la información correspondiente a su propia membresía.

La consulta deberá permitir conocer, cuando corresponda:

- modalidad vigente;
- fecha de inicio;
- fecha de finalización;
- estado de vigencia;
- existencia y modalidad de una solicitud pendiente.

- **R03F04T02P01:** consultar una membresía activa y comprobar que se muestran correctamente su modalidad y periodo.
- **R03F04T02P02:** consultar una membresía expirada y comprobar que se identifica como no vigente.
- **R03F04T02P03:** consultar una cuenta sin membresía y comprobar que el sistema representa correctamente dicha situación.
- **R03F04T02P04:** consultar una cuenta con una solicitud pendiente y comprobar que puede conocerse su modalidad y estado.

##### R03F04T03 · Implementar la interfaz de estado de membresía

Crear la interfaz privada que permita al usuario consultar el estado de su membresía y, cuando corresponda, la solicitud pendiente asociada.

- **R03F04T03P01:** acceder con una membresía activa y comprobar que la interfaz muestra correctamente su vigencia.
- **R03F04T03P02:** acceder con una membresía expirada y comprobar que la interfaz muestra que ya no se encuentra activa.
- **R03F04T03P03:** acceder con una solicitud pendiente y comprobar que la interfaz diferencia dicha solicitud de una membresía ya activa.

---

#### R03F05 · Aplicación de los efectos de la membresía

El sistema debe utilizar el estado de vigencia de la membresía para determinar si están disponibles las funcionalidades reservadas a miembros activos.

Mientras la membresía permanezca activa, el usuario podrá cumplir la condición de acceso a:

- asignación mensual de créditos;
- salidas organizadas por CafeRacer;
- eventos o actividades exclusivos para miembros;
- descarga de archivos GPX exclusivos.

La lógica específica de cada una de estas funcionalidades se desarrollará en sus respectivos requisitos.

Cuando la membresía expire, el usuario deberá conservar:

- su cuenta;
- sus datos personales;
- su historial;
- sus reservas anteriores;
- su saldo de créditos.

##### R03F05T01 · Proporcionar el estado de membresía a las funcionalidades dependientes

Implementar un mecanismo reutilizable que permita al resto de funcionalidades determinar si el usuario dispone de una membresía activa.

El control de autorización correspondiente se integrará con `R02 · Autenticación, autorización y permisos`.

- **R03F05T01P01:** consultar el estado de una membresía activa desde una funcionalidad dependiente y comprobar que se identifica correctamente.
- **R03F05T01P02:** realizar la misma comprobación con una membresía expirada y comprobar que se identifica como no activa.
- **R03F05T01P03:** comprobar que disponer de una solicitud pendiente no satisface una condición que requiera membresía activa.

##### R03F05T02 · Conservar los datos al expirar la membresía

Implementar el comportamiento necesario para que la expiración de una membresía no elimine ni modifique indebidamente la información que debe conservar el usuario.

- **R03F05T02P01:** dejar expirar una membresía y comprobar que la cuenta continúa activa.
- **R03F05T02P02:** comprobar que los datos personales del usuario se conservan.
- **R03F05T02P03:** comprobar que el historial anterior permanece disponible.
- **R03F05T02P04:** comprobar que el saldo de créditos acumulado no se elimina ni se reinicia.
- **R03F05T02P05:** comprobar que las reservas anteriores se conservan.

---

### R04 · Sistema de créditos

**Requisito:** CafeRacer debe disponer de un sistema interno de créditos que permita mantener saldos de usuarios y establecimientos, registrar sus movimientos y utilizar los créditos en los servicios autorizados de la plataforma.

**Ámbito confirmado:** Este requisito comprende:

- saldo de créditos para usuarios registrados;
- historial de movimientos;
- asignación mensual de créditos a miembros activos;
- asignaciones realizadas por el administrador general;
- saldo promocional propio de cada establecimiento;
- transferencia de créditos promocionales desde un establecimiento a un usuario registrado;
- consumo de créditos en servicios autorizados;
- devolución de créditos cuando corresponda por una cancelación válida;
- conservación de créditos cuando una membresía expire;
- control para impedir saldos negativos;
- registro del origen, destino, cantidad, tipo y motivo de los movimientos.

Los créditos no representan dinero real ni podrán convertirse en dinero.

Disponer de saldo suficiente no concederá por sí mismo acceso a un servicio si no se cumplen además las condiciones de autorización correspondientes.

Quedan fuera del alcance inicial la compra directa de créditos, las transferencias entre usuarios, la caducidad de créditos y la generación automática de créditos mediante TPV u otros sistemas externos.

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R05 · Franquicia y establecimientos

**Requisito:** CafeRacer debe permitir consultar públicamente la información de la franquicia y sus establecimientos y proporcionar a los perfiles autorizados las herramientas necesarias para administrar la información correspondiente a cada local.

**Ámbito confirmado:** Este requisito comprende:

- información general sobre CafeRacer;
- listado de establecimientos;
- ficha individual de cada establecimiento;
- ubicación;
- horarios;
- información de contacto;
- servicios;
- imágenes;
- avisos e información operativa;
- gestión de la información estructural por parte del administrador general;
- gestión de la información operativa por parte del gestor del establecimiento;
- restricción de cada gestor al establecimiento que tenga asignado;
- configuración de servicios;
- utilización opcional de la geolocalización del usuario para identificar el establecimiento CafeRacer más cercano.

El gestor no podrá modificar información estructural o corporativa como el nombre comercial, la descripción general, la dirección, la identidad del establecimiento o su configuración global.

La geolocalización requerirá autorización del usuario y no deberá utilizarse para mantener un historial de posiciones.

Los establecimientos ficticios utilizados como datos de demostración no constituyen requisitos independientes.

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R06 · Rutas para motocicletas

**Requisito:** CafeRacer debe permitir consultar un catálogo público de rutas para motocicletas, utilizar rutas en las actividades de la franquicia y ofrecer a los miembros activos acceso a los recursos exclusivos asociados a ellas.

**Ámbito confirmado:** Este requisito comprende:

- catálogo público de rutas;
- consulta de información general y detallada;
- nombre y descripciones;
- imágenes;
- zona geográfica;
- punto de salida y punto de llegada;
- puntos de interés intermedios;
- distancia aproximada;
- duración estimada;
- dificultad;
- tipo de recorrido;
- porcentaje aproximado de recorrido offroad;
- archivo GPX cuando esté disponible;
- acceso exclusivo de los miembros activos a la descarga de GPX;
- creación y edición de rutas por perfiles autorizados;
- creación de rutas por gestores para las actividades de su establecimiento;
- utilización de rutas no publicadas en salidas organizadas;
- reutilización de una misma ruta en distintas salidas;
- publicación y retirada de rutas del catálogo general exclusivamente por parte del administrador general.

La retirada de una ruta del catálogo no deberá eliminar la información histórica necesaria para conservar las salidas asociadas.

Quedan fuera del alcance inicial la navegación GPS, las indicaciones giro a giro, el cálculo automático de recorridos, la generación automática de GPX, el seguimiento en tiempo real, la integración con tráfico o meteorología y la creación de rutas por parte de usuarios registrados.

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R07 · Eventos

**Requisito:** CafeRacer debe permitir publicar y gestionar eventos asociados a sus establecimientos, diferenciando entre actividades informativas, eventos reservables por usuarios registrados y eventos cuya reserva sea exclusiva para miembros activos.

**Ámbito confirmado:** Este requisito comprende:

- consulta pública de eventos publicados;
- creación de eventos;
- modificación de su información;
- establecimiento de fecha y horario;
- capacidad;
- periodo de reserva;
- coste en créditos;
- condición de acceso;
- publicación;
- retirada;
- cancelación;
- gestión de los eventos del propio establecimiento por parte de su gestor;
- gestión global por parte del administrador general.

El gestor podrá decidir si un evento:

- tiene únicamente carácter informativo;
- puede ser reservado por cualquier usuario registrado;
- requiere una membresía activa para reservar.

La lógica común de creación, consulta y cancelación de reservas se desarrollará dentro de `R10 · Sistema de reservas`.

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R08 · Salidas organizadas

**Requisito:** CafeRacer debe permitir publicar y gestionar salidas en motocicleta organizadas por sus establecimientos, vinculadas a una ruta y reservadas a usuarios con una membresía activa.

**Ámbito confirmado:** Este requisito comprende:

- consulta pública de salidas publicadas;
- establecimiento organizador;
- ruta asociada;
- fecha y hora;
- punto de encuentro;
- capacidad;
- periodo de inscripción;
- coste en créditos;
- condiciones o información específica de participación;
- publicación;
- retirada;
- cancelación;
- gestión de las salidas del propio establecimiento por parte de su gestor;
- gestión global por parte del administrador general.

Toda salida organizada por CafeRacer deberá disponer de una ruta asociada.

La reserva de una plaza requerirá una membresía activa.

La creación de salidas por parte de usuarios registrados, socios, grupos de amigos o clubes queda fuera del alcance inicial de la aplicación.

La lógica común de reservas se desarrollará dentro de `R10 · Sistema de reservas`.

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R09 · Aparcamiento

**Requisito:** CafeRacer debe permitir consultar y gestionar la disponibilidad de aparcamiento para motocicletas mediante bloques asociados a un establecimiento, una fecha, una franja horaria, una capacidad y, cuando corresponda, un coste en créditos.

**Ámbito confirmado:** Este requisito comprende:

- bloques de disponibilidad por establecimiento;
- fecha;
- franja horaria;
- capacidad;
- coste en créditos configurable;
- creación y modificación de bloques;
- cancelación de bloques;
- consulta de las reservas asociadas por perfiles autorizados;
- gestión de los bloques del propio establecimiento por parte de su gestor;
- gestión global por parte del administrador general.

CafeRacer gestionará la disponibilidad y capacidad de los bloques, pero no asignará al usuario un hueco físico concreto dentro del aparcamiento.

La lógica común de reservas se desarrollará dentro de `R10 · Sistema de reservas`.

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R10 · Sistema de reservas

**Requisito:** CafeRacer debe permitir que los usuarios registrados realicen, consulten y cancelen sus propias reservas en los servicios autorizados, aplicando las condiciones de acceso, disponibilidad, capacidad y créditos correspondientes, y permitiendo su gestión administrativa cuando sea necesario.

**Ámbito confirmado:** Este requisito comprende las reservas de:

- plazas de aparcamiento;
- eventos;
- salidas organizadas.

Antes de confirmar una reserva, el sistema deberá comprobar:

- que el usuario está registrado y autenticado;
- que cumple las condiciones de acceso al recurso;
- que la membresía está activa cuando sea necesaria;
- que el recurso existe y se encuentra disponible;
- que el periodo de reserva continúa abierto;
- que existen plazas disponibles;
- que el usuario no dispone ya de una reserva activa equivalente;
- que dispone de saldo suficiente cuando exista un coste en créditos.

Cada reserva corresponderá a una única plaza para el propio usuario.

El requisito comprende además:

- consulta de las reservas propias;
- cancelación por el propio usuario dentro de las condiciones permitidas;
- conservación del estado de las reservas;
- consulta administrativa de reservas;
- cancelación administrativa por parte de gestores dentro de su ámbito;
- cancelación administrativa global por parte del administrador;
- devolución automática de créditos cuando corresponda;
- conservación del historial de reservas canceladas;
- cancelación de reservas asociadas cuando se cancele el recurso correspondiente.

Las reglas específicas todavía pendientes de concretar se documentan en el apartado correspondiente de este documento.

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R11 · Merchandising

**Requisito:** CafeRacer debe ofrecer un catálogo público de merchandising con información de los productos, sus precios y su disponibilidad por establecimiento, permitiendo a la administración gestionar el catálogo global y a cada gestor administrar únicamente la disponibilidad de su local.

**Ámbito confirmado:** Este requisito comprende:

- catálogo público;
- nombre del producto;
- descripción;
- categoría;
- precio;
- imagen principal;
- imágenes adicionales cuando proceda;
- estado de publicación;
- disponibilidad por establecimiento;
- creación y modificación de productos por parte del administrador general;
- gestión de precios e imágenes;
- publicación y retirada;
- administración de la disponibilidad global por parte del administrador;
- modificación de la disponibilidad local por parte del gestor de cada establecimiento.

Los gestores no podrán crear productos, eliminarlos, modificar su información general ni modificar precios.

La disponibilidad tendrá carácter informativo y no representará un sistema completo de control de inventario.

Quedan fuera del alcance inicial el carrito de compra, checkout, pagos online, pedidos, envíos, control detallado de stock y comercio electrónico completo.

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R12 · Trazabilidad de operaciones

**Requisito:** CafeRacer debe conservar la información necesaria para reconstruir las operaciones relevantes realizadas sobre créditos, reservas, membresías y recursos gestionados, evitando que las modificaciones o cancelaciones eliminen su historial.

**Ámbito confirmado:** Este requisito establece una regla transversal aplicable, cuando corresponda, a:

- movimientos de créditos;
- reservas;
- cancelaciones realizadas por usuarios;
- cancelaciones administrativas;
- membresías;
- operaciones de gestión de recursos.

La trazabilidad deberá permitir conservar la información suficiente para conocer el estado y la evolución de las operaciones relevantes.

Las cancelaciones no deberán eliminar registros cuando dicha eliminación impida reconstruir el historial de la operación.

Los detalles técnicos concretos que deban registrarse en cada operación se definirán posteriormente.

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

## 4. Aspectos pendientes relacionados con el RFTP

Los siguientes aspectos aparecen identificados como pendientes en la documentación estable del proyecto.

No modifican los requisitos principales ya definidos, pero deberán resolverse antes de cerrar las funciones, tareas o pruebas a las que afecten.

### 4.1 Cuenta y autenticación

- decisión sobre la incorporación y funcionamiento de la recuperación de contraseña;
- representación concreta de los estados de cuenta y roles en la base de datos.

### 4.2 Membresía

- importe de las modalidades mensual, trimestral y anual;
- representación concreta de los estados de membresía en la base de datos.

### 4.3 Créditos

- cantidad de créditos asignada mensualmente a una membresía activa;
- cantidades utilizadas en los datos de demostración.

### 4.4 Reservas

- comportamiento de una reserva futura exclusiva cuando la membresía del usuario expire después de haber sido confirmada;
- tratamiento de las reservas existentes cuando una cuenta sea desactivada;
- plazos concretos de cancelación de cada tipo de reserva;
- costes en créditos utilizados en los datos de demostración;
- identificación de los eventos de demostración que serán generales o exclusivos para miembros.

### 4.5 Establecimientos y datos de demostración

- direcciones;
- coordenadas;
- horarios;
- servicios concretos;
- imágenes;
- resto de datos definitivos de los establecimientos ficticios de Sevilla, Málaga y Granada.

### 4.6 Trazabilidad

- información técnica concreta que deberá registrarse en las acciones administrativas para reconstruir correctamente su origen y evolución.

---

## 5. Seguimiento de implementación

La relación con código y commits se completará durante el desarrollo.

No se incluirán referencias hipotéticas antes de que exista una implementación real.

La estructura prevista será:

`R → F → T → P → Código → Commit`

El detalle de funciones, tareas y pruebas se incorporará progresivamente a este documento conforme se cierre cada requisito y se avance en su implementación.
