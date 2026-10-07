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

La trazabilidad del proyecto deberá mantenerse mediante la cadena:

**Requisito → Función → Tarea → Prueba → Código → Commit**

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

**Requisito**

CafeRacer debe permitir que una persona cree una cuenta gratuita y gestione sus datos personales, manteniendo su información e historial mientras la cuenta exista. La administración debe poder consultar, activar y desactivar las cuentas de usuario.

**Ámbito confirmado**

Este requisito comprende:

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

**Requisito**

CafeRacer debe controlar el acceso a las funcionalidades privadas y de gestión según la identidad del usuario, el estado de su cuenta, su membresía, su rol administrativo y, cuando corresponda, el establecimiento que tenga asignado.

**Ámbito confirmado**

Este requisito comprende:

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

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R03 · Membresía CafeRacer

**Requisito**

CafeRacer debe permitir que un usuario registrado solicite una membresía mensual, trimestral o anual y que la administración gestione su activación y renovación, concediendo sus ventajas únicamente mientras permanezca activa.

**Ámbito confirmado**

Este requisito comprende:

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

Las funciones concretas asociadas a este requisito se desarrollarán posteriormente.

---

### R04 · Sistema de créditos

**Requisito**

CafeRacer debe disponer de un sistema interno de créditos que permita mantener saldos de usuarios y establecimientos, registrar sus movimientos y utilizar los créditos en los servicios autorizados de la plataforma.

**Ámbito confirmado**

Este requisito comprende:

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

**Requisito**

CafeRacer debe permitir consultar públicamente la información de la franquicia y sus establecimientos y proporcionar a los perfiles autorizados las herramientas necesarias para administrar la información correspondiente a cada local.

**Ámbito confirmado**

Este requisito comprende:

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

**Requisito**

CafeRacer debe permitir consultar un catálogo público de rutas para motocicletas, utilizar rutas en las actividades de la franquicia y ofrecer a los miembros activos acceso a los recursos exclusivos asociados a ellas.

**Ámbito confirmado**

Este requisito comprende:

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

**Requisito**

CafeRacer debe permitir publicar y gestionar eventos asociados a sus establecimientos, diferenciando entre actividades informativas, eventos reservables por usuarios registrados y eventos cuya reserva sea exclusiva para miembros activos.

**Ámbito confirmado**

Este requisito comprende:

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

**Requisito**

CafeRacer debe permitir publicar y gestionar salidas en motocicleta organizadas por sus establecimientos, vinculadas a una ruta y reservadas a usuarios con una membresía activa.

**Ámbito confirmado**

Este requisito comprende:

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

**Requisito**

CafeRacer debe permitir consultar y gestionar la disponibilidad de aparcamiento para motocicletas mediante bloques asociados a un establecimiento, una fecha, una franja horaria, una capacidad y, cuando corresponda, un coste en créditos.

**Ámbito confirmado**

Este requisito comprende:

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

**Requisito**

CafeRacer debe permitir que los usuarios registrados realicen, consulten y cancelen sus propias reservas en los servicios autorizados, aplicando las condiciones de acceso, disponibilidad, capacidad y créditos correspondientes, y permitiendo su gestión administrativa cuando sea necesario.

**Ámbito confirmado**

Este requisito comprende las reservas de:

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

**Requisito**

CafeRacer debe ofrecer un catálogo público de merchandising con información de los productos, sus precios y su disponibilidad por establecimiento, permitiendo a la administración gestionar el catálogo global y a cada gestor administrar únicamente la disponibilidad de su local.

**Ámbito confirmado**

Este requisito comprende:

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

**Requisito**

CafeRacer debe conservar la información necesaria para reconstruir las operaciones relevantes realizadas sobre créditos, reservas, membresías y recursos gestionados, evitando que las modificaciones o cancelaciones eliminen su historial.

**Ámbito confirmado**

Este requisito establece una regla transversal aplicable, cuando corresponda, a:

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
- mecanismo detallado de contratación, activación y renovación dentro del flujo ya definido;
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
