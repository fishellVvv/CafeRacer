# 02 · Actores y permisos

## Estado del documento

**Estado:** VERSIÓN INICIAL CERRADA

Este documento define los actores funcionales de CafeRacer, las acciones que puede realizar cada uno y los límites de autorización aplicables a los distintos recursos de la plataforma.

La definición parte del contexto y alcance establecidos en `01_contexto_y_alcance.md`.

---

## 1. Modelo general de acceso

[CONFIRMADO]

CafeRacer diferenciará cinco actores funcionales principales:

- visitante
- usuario registrado
- socio con membresía activa
- gestor de establecimiento
- administrador general

La autorización de un usuario dependerá de tres conceptos diferenciados:

- la existencia y estado de su cuenta
- el estado de su membresía
- el rol administrativo que tenga asignado, cuando corresponda

Estos conceptos serán independientes entre sí.

Una cuenta registrada podrá existir sin disponer de una membresía activa.

Del mismo modo, disponer de un rol interno de gestor o administrador no implicará automáticamente disponer de las ventajas comerciales asociadas a una membresía CafeRacer.

Cuando una cuenta con un rol interno disponga además de una membresía activa, podrá acceder también a las ventajas correspondientes a dicha membresía.

### 1.1 Cuenta de usuario

El registro en CafeRacer será gratuito.

Para crear una cuenta será obligatorio proporcionar:

- nombre
- apellidos
- teléfono
- correo electrónico
- contraseña

El correo electrónico deberá identificar de forma única a la cuenta.

Una cuenta creada correctamente quedará activa desde el momento del registro.

Una cuenta activa permitirá al usuario autenticarse y acceder a las funcionalidades privadas disponibles para usuarios registrados.

El inicio de sesión se realizará mediante correo electrónico y contraseña.

Un usuario autenticado podrá cerrar su sesión cuando lo desee. El cierre de sesión deberá impedir el acceso posterior a funcionalidades privadas hasta que el usuario vuelva a autenticarse.

El administrador general podrá activar o desactivar cuentas.

Una cuenta desactivada no podrá utilizar las funcionalidades privadas de la plataforma mientras permanezca en ese estado.

La desactivación de una cuenta no se considerará una eliminación de sus datos ni de su historial.

Cuando el administrador general desactive una cuenta, las reservas futuras confirmadas del usuario se cancelarán automáticamente y se devolverán los créditos efectivamente consumidos.

Los créditos devueltos permanecerán en el saldo de la cuenta desactivada.

La desactivación conservará las reservas históricas y los movimientos de créditos del usuario.

La gestión avanzada de bajas y eliminación definitiva de cuentas no forma parte del alcance inicial.

### 1.2 Membresía

La membresía CafeRacer será opcional y estará asociada a una cuenta de usuario.

El usuario podrá seleccionar una modalidad:

- mensual
- trimestral
- semestral
- anual

Dentro del alcance del TFG no se realizará un proceso de pago real.

La contratación y renovación se representarán mediante un flujo controlado dentro de la aplicación.

El usuario podrá solicitar una membresía seleccionando una modalidad. La solicitud permanecerá pendiente hasta que el administrador general la confirme.

Cada usuario podrá disponer como máximo de una solicitud pendiente y podrá modificar la modalidad seleccionada mientras no haya sido confirmada.

En una primera activación, la vigencia comenzará en la fecha de confirmación administrativa. El calendario contratado se determina por la solicitud o por la nueva aceptación si cambió el mes; el vencimiento exclusivo será el día 1 conforme a las reglas y tarifas del apartado 1.3 de [contexto y alcance](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer). El usuario acepta las condiciones recalculadas antes de que el administrador pueda confirmar, sin crear otra solicitud.

Cuando se confirme una renovación:

- si la membresía continúa activa, se añaden los meses completos contratados a partir de la fecha de finalización vigente
- si la membresía ya ha expirado, se aplican las reglas de activación inicial desde la confirmación

El usuario podrá seleccionar una modalidad diferente al renovar.

Dentro del alcance del TFG no se realizará un proceso de pago real.

Mientras la membresía esté activa, el usuario dispondrá de las ventajas exclusivas definidas para los socios.

Cuando expire, la cuenta continuará funcionando como una cuenta registrada ordinaria y conservará sus datos, historial y créditos.

### 1.3 Roles administrativos

Cada usuario podrá tener cero o un rol administrativo. Los roles posibles serán:

- gestor de establecimiento
- administrador general

La membresía será independiente del rol administrativo. No se contempla un sistema de múltiples roles.

Cada gestor podrá tener como máximo un establecimiento asignado. Sin esa asignación no podrá realizar operaciones de gestión local. Un establecimiento podrá tener varios gestores.

Solo el administrador general podrá asignar, modificar o retirar roles y asignaciones de establecimientos.

Una reasignación sustituirá la asignación anterior y cambiará el ámbito de autorización del gestor, sin modificar la pertenencia histórica de los recursos. Los cambios relevantes quedarán sujetos a la trazabilidad de R12, sin un historial independiente de asignaciones. No será necesario asignar un establecimiento a los administradores generales, cuyo ámbito será global.

### 1.4 Autorización

La autorización deberá comprobarse en el backend y no depender únicamente de los elementos visibles en la interfaz.

Ocultar una opción en la interfaz no será suficiente para impedir una operación.

El servidor deberá comprobar en cada operación protegida:

- la identidad del usuario
- el estado de su cuenta
- su rol cuando la operación lo requiera
- el estado de su membresía cuando el recurso sea exclusivo para miembros
- la relación del gestor con el establecimiento afectado
- las demás reglas de negocio correspondientes al recurso

Un usuario no deberá poder acceder a información o ejecutar operaciones no autorizadas mediante la modificación manual de una URL, un identificador o los datos enviados a la API.

---

## 2. Visitante

[CONFIRMADO]

El visitante representa a cualquier persona que utiliza CafeRacer sin iniciar sesión.

No necesita disponer de una cuenta.

### 2.1 Contenidos públicos

El visitante podrá:

- consultar información general sobre CafeRacer
- consultar los establecimientos de la franquicia
- consultar la ubicación, horarios y servicios de cada establecimiento
- consultar eventos y actividades publicados
- consultar las salidas organizadas publicadas
- consultar el catálogo público de rutas
- consultar la información pública de las rutas
- consultar el catálogo de merchandising
- consultar los precios, imágenes y características de los productos publicados
- utilizar la función para identificar el establecimiento CafeRacer más cercano, previa autorización de geolocalización
- consultar información sobre la membresía CafeRacer

### 2.2 Restricciones

El visitante no podrá:

- realizar reservas
- disponer de créditos
- recibir recompensas en créditos
- descargar recursos exclusivos para miembros
- consultar información privada de otros usuarios
- acceder a zonas de gestión
- crear o modificar contenidos de la plataforma

Para utilizar servicios que requieran identificación deberá registrarse.

---

## 3. Usuario registrado

[CONFIRMADO]

El usuario registrado dispone de una cuenta gratuita en CafeRacer.

Además de todas las funcionalidades públicas, podrá acceder a servicios que requieran identificación y participar en el sistema interno de créditos.

No será necesario disponer de una membresía activa para mantener la cuenta ni para utilizar las funcionalidades generales destinadas a usuarios registrados.

### 3.1 Perfil

El usuario podrá consultar y modificar sus propios datos permitidos.

Dentro del alcance inicial podrá modificar:

- nombre
- apellidos
- teléfono
- correo electrónico
- contraseña

Estas operaciones deberán aplicar las correspondientes reglas de validación y seguridad.

El cambio de correo electrónico requerirá que el usuario introduzca su contraseña actual.

El nuevo correo deberá tener un formato válido y no podrá estar asociado a otra cuenta.

Dentro del alcance inicial no será necesario verificar la propiedad del nuevo buzón mediante el envío de un correo electrónico externo.

El usuario no podrá modificar directamente:

- su rol
- el estado administrativo de su cuenta
- el estado de su membresía fuera del flujo previsto para su contratación o renovación
- su saldo de créditos

### 3.2 Créditos

Todo usuario registrado podrá disponer de un saldo de créditos.

Podrá:

- consultar su saldo
- consultar su historial de movimientos
- recibir recompensas procedentes de establecimientos
- recibir asignaciones realizadas por el administrador general
- utilizar créditos en servicios para los que tenga autorización

Los créditos no caducarán por la ausencia o expiración de una membresía.

Disponer de saldo suficiente no otorgará acceso a un servicio cuando este requiera además una membresía activa.

El usuario no podrá:

- crear créditos
- modificar directamente su saldo
- transferir créditos a otros usuarios
- consultar el saldo privado de otros usuarios
- consultar el saldo promocional de los establecimientos

### 3.3 Eventos

El usuario registrado podrá consultar todos los eventos publicados cuya información sea pública.

Los eventos informativos no permitirán realizar reservas.

Los eventos reservables deberán indicar sus condiciones de acceso, disponibilidad y coste en créditos cuando corresponda.

Cuando un evento permita reservas para usuarios registrados podrá:

- consultar su disponibilidad
- realizar una reserva
- utilizar créditos cuando exista un coste asociado
- consultar su propia reserva
- cancelarla dentro de las condiciones establecidas

No podrá reservar eventos identificados como exclusivos para miembros cuando no disponga de una membresía activa.

### 3.4 Aparcamiento

El usuario registrado podrá:

- consultar bloques de aparcamiento disponibles
- consultar fecha, franja horaria, disponibilidad y coste
- reservar una plaza
- utilizar créditos cuando exista un coste asociado
- consultar su reserva
- cancelarla dentro de las condiciones establecidas

La reserva ordinaria de aparcamiento no requerirá una membresía activa.

Los bloques admitirán nuevas reservas desde su creación hasta el comienzo de la franja horaria, siempre que se encuentren disponibles.

Cada reserva corresponderá a una plaza dentro del bloque, sin asignación de un hueco físico concreto.

Los bloques cancelados o cuya franja horaria ya haya comenzado no admitirán nuevas reservas.

### 3.5 Salidas organizadas

El usuario registrado podrá consultar la información pública de las salidas organizadas por CafeRacer.

La reserva de una plaza estará reservada a usuarios con una membresía activa.

### 3.6 Rutas

El usuario registrado podrá consultar el mismo catálogo público de rutas disponible para los visitantes.

La existencia de una cuenta no será suficiente para acceder a los recursos reservados a miembros, como la descarga de archivos GPX.

---

## 4. Socio con membresía activa

[CONFIRMADO]

El socio con membresía activa es un usuario registrado que mantiene vigente una membresía CafeRacer.

Dispone de todos los permisos correspondientes a un usuario registrado y, adicionalmente, de las ventajas exclusivas vinculadas a la membresía.

### 4.1 Créditos asociados a la membresía

Mientras la membresía permanezca activa, el socio tendrá derecho a recibir créditos calculados por mes natural.

La primera asignación se realizará al confirmar la activación y será proporcional a los días de vigencia restantes del mes, contando completo ese día. La base es de 1.200 créditos enteros por mes completo; se redondea al entero más cercano con los medios hacia arriba y se controla el acumulado por usuario y mes.

Al comenzar cada mes posterior, el sistema asignará los créditos correspondientes al periodo de vigencia cubierto durante ese mes.

Cuando una renovación amplíe los días cubiertos por una membresía dentro del mismo mes, el usuario recibirá únicamente los créditos adicionales que correspondan.

Estos créditos se acumularán con el resto de su saldo.

Cuando la membresía expire, dejarán de generarse nuevas asignaciones por los periodos no cubiertos.

Los créditos obtenidos anteriormente permanecerán disponibles.

### 4.2 Eventos exclusivos

El socio podrá reservar plazas en eventos identificados expresamente como exclusivos para miembros.

La reserva estará sujeta a las mismas comprobaciones generales de:

- disponibilidad
- capacidad
- periodo de reserva
- ausencia de una reserva equivalente
- saldo suficiente cuando exista coste en créditos

### 4.3 Salidas organizadas

El socio podrá:

- consultar las salidas organizadas publicadas
- consultar el recorrido y condiciones de participación
- reservar una plaza
- utilizar créditos cuando exista un coste asociado
- consultar su reserva
- cancelarla dentro de las condiciones establecidas

La participación en las salidas organizadas por CafeRacer requerirá una membresía activa en el momento de realizar la reserva.

### 4.4 Rutas y archivos GPX

El socio podrá acceder a los recursos de rutas identificados como exclusivos para miembros.

Dentro del alcance inicial, la principal funcionalidad exclusiva será la descarga ordinaria de archivos GPX cuando estén disponibles; la revisión administrativa de 6.5 mantiene su autorización específica.

La descarga podrá realizarse desde:

- las fichas de rutas publicadas
- la información de salidas organizadas que utilicen rutas no publicadas con un archivo GPX asociado

La descarga requerirá una membresía activa y deberá estar protegida mediante autorización en el backend.

### 4.5 Expiración de la membresía

Cuando la membresía deje de estar activa:

- la cuenta permanecerá activa
- el usuario conservará sus datos
- conservará su historial
- conservará sus créditos
- podrá continuar utilizando las funcionalidades generales para usuarios registrados
- dejará de recibir la asignación mensual de créditos
- no podrá realizar nuevas operaciones que requieran una membresía activa

La renovación de la membresía restaurará el acceso a estas ventajas.

Las reservas exclusivas confirmadas mientras la membresía estaba activa conservarán su validez aunque esta expire antes de celebrarse la actividad.

La expiración no provocará la cancelación de estas reservas ni la devolución automática de los créditos consumidos.

Mientras su cuenta permanezca activa, el usuario podrá consultar estas reservas y cancelarlas voluntariamente dentro del plazo establecido.

Para confirmar nuevas reservas exclusivas deberá disponer nuevamente de una membresía activa.

---

## 5. Gestor de establecimiento

[CONFIRMADO]

El gestor de establecimiento es un usuario interno autorizado para administrar determinados contenidos y servicios de un establecimiento concreto.

El rol será asignado por el administrador general.

Un gestor solo podrá realizar operaciones de gestión sobre el establecimiento que tenga asignado.

### 5.1 Información del establecimiento

El gestor podrá modificar información relacionada con el funcionamiento habitual de su establecimiento, entre ella:

- horarios
- información de contacto
- imágenes
- disponibilidad operativa de los servicios existentes
- avisos
- información operativa

No podrá modificar información estructural o corporativa como:

- nombre comercial
- descripción general
- dirección
- identidad del establecimiento
- configuración global y configuración estructural de los servicios asociados
- estado de actividad del establecimiento

Estas operaciones corresponderán al administrador general.

### 5.2 Eventos

El gestor podrá administrar los eventos pertenecientes a su establecimiento.

Podrá:

- crear eventos
- modificar su información
- establecer fecha y hora de inicio
- establecer fecha y hora de finalización prevista
- establecer capacidad
- definir el periodo de reserva
- establecer un coste en créditos
- decidir su condición de acceso
- publicarlos
- retirarlos
- cancelarlos
- consultar las reservas asociadas
- consultar los participantes

El gestor podrá decidir de manera independiente si un evento:

- tiene únicamente carácter informativo y público
- permite reservas para cualquier usuario registrado
- requiere una membresía activa para poder reservar

No será necesaria la aprobación del administrador general para establecer esta condición.

Los eventos informativos no admitirán nuevas reservas ni tendrán capacidad reservable, periodo de inscripción o coste en créditos; podrán conservar reservas canceladas anteriores a su conversión.

Los eventos reservables podrán establecer un coste de cero créditos.

Cuando existan reservas confirmadas, el gestor podrá modificar las descripciones y las imágenes del evento.

También podrá aumentar o reducir su capacidad, siempre que no quede por debajo del número de reservas confirmadas.

Mientras existan reservas confirmadas, no podrá modificar:

- fecha y hora de inicio
- fecha y hora de finalización prevista
- establecimiento organizador
- condición de acceso
- coste en créditos

La retirada de un evento del catálogo únicamente estará permitida cuando no existan reservas futuras confirmadas.

Si un evento con reservas confirmadas debe dejar de celebrarse, el gestor deberá cancelarlo. La cancelación provocará la anulación de las reservas afectadas y la devolución de los créditos consumidos.

La cancelación de un evento, con o sin reservas confirmadas, únicamente estará permitida antes de su fecha y hora de finalización prevista.

Esta restricción también será aplicable al administrador general.

Estas operaciones deberán conservar la información histórica correspondiente.

### 5.3 Salidas organizadas

El gestor podrá administrar las salidas organizadas por su establecimiento.

Podrá:

- crear salidas
- modificar su información
- establecer fecha y hora de inicio
- establecer fecha y hora de finalización prevista
- establecer el punto de encuentro
- definir capacidad
- definir periodo de inscripción
- establecer coste en créditos
- establecer condiciones de participación
- publicar o retirar la actividad
- cancelar la salida
- consultar reservas
- consultar participantes

Todas las salidas organizadas requerirán una membresía activa para realizar una reserva.

El gestor podrá publicar directamente las salidas de su establecimiento, sin necesitar aprobación del administrador general.

La ruta asociada podrá ser una ruta publicada del catálogo general o una ruta no publicada que continúe bajo la gestión de su establecimiento.

No podrá utilizar rutas no publicadas gestionadas por otros establecimientos.

Cuando una salida tenga reservas confirmadas, el gestor podrá modificar las descripciones y las imágenes.

También podrá aumentar o reducir su capacidad, siempre que no quede por debajo del número de reservas confirmadas.

Mientras existan reservas confirmadas, no podrá modificar:

- fecha y hora de inicio
- fecha y hora de finalización prevista
- punto de encuentro
- establecimiento organizador
- ruta asociada
- coste en créditos

La retirada de una salida del catálogo público únicamente estará permitida cuando no existan reservas futuras confirmadas.

Si una salida con reservas confirmadas debe dejar de celebrarse, el gestor deberá cancelarla. Esta operación provocará la cancelación de las reservas afectadas y la devolución de los créditos consumidos.

La cancelación de una salida, con o sin reservas confirmadas, únicamente estará permitida antes de su fecha y hora de finalización prevista.

Esta restricción también será aplicable al administrador general.

La retirada y cancelación deberán conservar el historial de la actividad, sus reservas y la ruta asociada.

### 5.4 Rutas

El gestor podrá utilizar rutas publicadas en el catálogo general para las actividades de su establecimiento.

También podrá crear rutas para sus propias salidas organizadas.

Mientras una ruta permanezca bajo gestión de su establecimiento, podrá:

- modificar su información
- modificar los puntos del recorrido
- gestionar sus imágenes
- incorporar o sustituir su archivo GPX
- utilizarla en salidas organizadas aunque no esté publicada, siempre que su recorrido esté completo y correctamente ordenado

Estas operaciones estarán sujetas a la protección del recorrido cuando la ruta esté asociada a una salida no finalizada con reservas confirmadas.

En ese caso, el gestor no podrá modificar los datos esenciales del recorrido ni incorporar o sustituir su GPX, aunque conserve los permisos de gestión sobre la ruta.

La publicación de rutas en el catálogo general corresponderá exclusivamente al administrador general.

Cuando una ruta creada por un gestor sea publicada por primera vez, pasará a estar bajo gestión exclusiva de la administración central.

El gestor original perderá desde ese momento los permisos de modificación, aunque podrá continuar utilizando la ruta en sus actividades.

La retirada posterior de la ruta del catálogo no devolverá automáticamente su gestión al establecimiento original.

El gestor no podrá:

- publicar o retirar rutas del catálogo general
- modificar rutas gestionadas por otros establecimientos
- modificar rutas que hayan pasado a gestión central
- modificar decisiones globales de publicación

Las solicitudes de modificación o retirada de rutas oficiales se gestionarán fuera de la aplicación.

### 5.5 Aparcamiento

El gestor podrá administrar los bloques de aparcamiento correspondientes a su establecimiento.

Podrá:

- crear bloques de disponibilidad
- establecer fecha
- establecer franja horaria
- definir capacidad
- establecer coste en créditos
- modificar bloques
- cancelar bloques
- consultar las reservas asociadas

Los bloques estarán disponibles para reservas desde su creación, sin necesidad de una publicación independiente.

El gestor no podrá crear bloques activos con franjas horarias solapadas dentro de su establecimiento.

Cuando existan reservas confirmadas, podrá modificar la capacidad siempre que no quede por debajo del número de plazas reservadas.

Mientras existan reservas confirmadas, no podrá modificar:

- fecha
- hora de inicio
- hora de fin
- establecimiento asociado
- coste en créditos

Cuando no existan reservas confirmadas, podrá modificar estos datos respetando las validaciones generales y la ausencia de solapamientos.

El gestor podrá cancelar bloques de su establecimiento, incluso cuando existan reservas confirmadas, siempre que todavía no haya finalizado su franja horaria.

Una vez alcanzada la fecha y hora de finalización del bloque, no podrá cancelarlo mediante las operaciones ordinarias, independientemente de que existan reservas confirmadas.

Esta restricción también será aplicable al administrador general.

La cancelación provocará la anulación de las reservas asociadas y la devolución de los créditos efectivamente consumidos.

Los bloques cancelados conservarán su información y su historial.

El gestor no podrá administrar bloques pertenecientes a otros establecimientos.

### 5.6 Gestión de reservas individuales

El gestor podrá cancelar una reserva individual perteneciente a un recurso de su establecimiento cuando exista una necesidad operativa.

Esta capacidad se aplicará a:

- eventos
- salidas organizadas
- bloques de aparcamiento

La cancelación administrativa deberá:

- modificar el estado de la reserva
- conservar el registro histórico
- devolver automáticamente los créditos consumidos por la reserva cuando corresponda
- registrar la operación de manera que pueda conocerse su origen

El gestor no podrá cancelar reservas correspondientes a otros establecimientos.

Las cancelaciones administrativas individuales únicamente estarán permitidas antes de la finalización del servicio correspondiente.

Esta restricción se aplicará aunque haya transcurrido el plazo de cancelación voluntaria del usuario.

Una vez finalizado el servicio, el gestor no podrá cancelar sus reservas históricas.

### 5.7 Información de participantes

El gestor podrá consultar únicamente la información necesaria para gestionar correctamente las reservas y actividades de su establecimiento.

Podrá acceder, cuando resulte necesario, a:

- nombre
- apellidos
- estado de la reserva
- fecha de la reserva
- correo electrónico
- teléfono

El correo electrónico y el teléfono deberán mostrarse únicamente cuando sean necesarios para la gestión de la actividad o reserva correspondiente.

El gestor no tendrá acceso general al perfil privado completo del usuario.

No podrá modificar:

- los datos generales de la cuenta
- roles
- membresías
- estado administrativo de la cuenta
- saldo general de créditos

### 5.8 Créditos promocionales

Cada establecimiento podrá disponer de un saldo propio de créditos promocionales.

El gestor podrá:

- consultar el saldo de su establecimiento
- consultar sus movimientos
- transferir créditos a un usuario registrado como recompensa

La recompensa podrá concederse a un usuario independientemente de que disponga o no de una membresía activa.

Toda transferencia deberá:

- utilizar únicamente créditos disponibles
- utilizar una cantidad positiva
- identificar al usuario beneficiario
- indicar la cantidad
- incluir un motivo o concepto
- conservarse en el historial de movimientos

La transferencia deberá descontar los créditos del saldo promocional del establecimiento y añadir la misma cantidad al saldo del usuario beneficiario como una única operación consistente.

El gestor no podrá:

- crear créditos
- incrementar el saldo de su establecimiento
- utilizar créditos pertenecientes a otro establecimiento
- modificar directamente el saldo general de un usuario

La asignación de créditos al establecimiento será responsabilidad del administrador general.

### 5.9 Merchandising

El catálogo de merchandising será único para toda la franquicia y estará gestionado exclusivamente por el administrador general.

Los gestores de establecimientos podrán consultar públicamente los productos publicados, al igual que cualquier visitante.

No dispondrán de permisos administrativos para:

- crear productos
- modificar sus datos, categorías o características
- establecer o modificar precios
- gestionar imágenes
- publicar o retirar productos
- modificar su estado de publicación

La versión inicial no contemplará la gestión de existencias ni de disponibilidad de productos por establecimiento.

### 5.10 Restricción por establecimiento

El gestor únicamente podrá administrar los recursos pertenecientes al establecimiento que tenga asignado.

No podrá gestionar:

- otros establecimientos
- eventos de otros establecimientos
- salidas de otros establecimientos
- aparcamiento de otros establecimientos
- créditos promocionales de otros establecimientos
- rutas privadas gestionadas por otros establecimientos

Podrá utilizar una ruta publicada en el catálogo general cuando resulte adecuada para una actividad propia.

---

## 6. Administrador general

[CONFIRMADO]

El administrador general dispone de capacidad de gestión global sobre CafeRacer.

Sus permisos no estarán restringidos a un establecimiento concreto.

Podrá realizar las operaciones administrativas necesarias sobre todos los recursos incluidos dentro del alcance del proyecto.

### 6.1 Establecimientos

El administrador general podrá:

- crear establecimientos
- modificar su información estructural
- modificar su información operativa
- configurar estructuralmente los servicios concretos asociados
- desactivar establecimientos
- reactivar establecimientos
- administrar recursos pertenecientes a cualquier establecimiento

Los servicios concretos se clasificarán mediante el catálogo común de tipos y podrán disponer de nombre propio, descripción y disponibilidad operativa. Su información se integrará en la ficha pública del establecimiento, sin páginas independientes ni reservas, pagos o módulos específicos para servicios adicionales. No se requiere una administración independiente de tipos de servicio.

La configuración estructural corresponderá al administrador general; el gestor podrá actualizar la disponibilidad operativa de los servicios existentes de su establecimiento. Esta disponibilidad informativa no sustituirá los bloques de aparcamiento de R09.

La desactivación de un establecimiento únicamente estará permitida cuando no existan reservas futuras confirmadas asociadas a sus eventos, salidas organizadas o bloques de aparcamiento.

Los establecimientos inactivos no aparecerán en el catálogo público ni admitirán nuevas reservas.

La desactivación conservará la información y el historial del establecimiento. La eliminación física de establecimientos queda fuera del alcance inicial.

Solo el administrador general podrá modificar el estado de actividad de un establecimiento.

### 6.2 Usuarios

El administrador podrá:

- consultar las cuentas existentes
- activar cuentas
- desactivar cuentas
- consultar la información necesaria para su administración
- asignar o modificar el rol administrativo de una cuenta
- retirar roles administrativos
- asignar un establecimiento a cada gestor
- modificar o retirar la asignación de un gestor

La activación o desactivación de una cuenta será una operación administrativa y no equivaldrá a la eliminación definitiva de sus datos.

La administración de cuentas conservará siempre al menos un administrador general activo. Un administrador general no podrá desactivar su propia cuenta ni retirarse o sustituirse a sí mismo el rol `general_administrator`. La desactivación o retirada o sustitución de ese rol en una cuenta solo podrá realizarla otro administrador general activo, distinto del afectado, respetando la conservación del mínimo incluso ante operaciones concurrentes.

El backend aplicará esta protección de forma transaccional. Un rechazo no producirá cambios parciales, invalidaciones indebidas de sesión ni registros funcionales de operación completada. Los procedimientos personales autorizados de perfil y contraseña siguen disponibles; no se eliminan cuentas ni históricos. El contrato de rechazo `409 Conflict` se concreta en [API-87](api/b02_usuarios_autenticacion_y_seguridad.md#api-87--protección-de-administradores-generales).

El registro público no asigna roles administrativos. La asignación inicial se comunicó como actuación manual en Development, donde se documenta el [procedimiento local](11_entorno_local.md#104-preparación-manual-excepcional-del-primer-administrador-de-desarrollo). La [intervención excepcional en Production](10_bitacora_de_desarrollo.md#i065--preparación-excepcional-del-primer-administrador-de-production-comunicada) consta por separado en la bitácora.

### 6.3 Membresías

El administrador podrá gestionar el estado de las membresías. Solo podrá confirmar condiciones aceptadas y vigentes en el mes de confirmación; un cambio de mes obliga a recalcular y obtener nueva aceptación del usuario.

Dentro del flujo previsto para el TFG podrá:

- consultar la modalidad seleccionada por el usuario
- confirmar la activación de una membresía
- confirmar su renovación
- consultar su vigencia

No se procesará un pago económico real dentro de CafeRacer.

La gestión de la membresía deberá mantenerse diferenciada de la gestión del rol del usuario.

### 6.4 Créditos

El administrador general podrá:

- consultar los saldos y movimientos necesarios para administrar el sistema
- incrementar el saldo de créditos de un usuario registrado
- reducir el saldo de créditos de un usuario registrado
- incrementar el saldo promocional de un establecimiento
- reducir el saldo promocional de un establecimiento

Los incrementos y reducciones serán operaciones diferenciadas.

El administrador general autenticado y activo podrá realizar estos ajustes también sobre cuentas de titulares desactivados, según [API-130](api/b04_sistema_de_creditos.md#api-130--validación-permisos-e-integridad-de-ajustes). Esta intervención no reactiva al titular ni le permite utilizar funcionalidades privadas; conserva los datos e históricos existentes.

Cada ajuste requerirá una cantidad positiva, un tipo de motivo seleccionado de una lista predefinida y un comentario obligatorio.

Antes de ejecutarlo, el administrador deberá confirmar expresamente la operación.

Ninguna reducción podrá provocar que un saldo quede por debajo de cero.

Los movimientos confirmados no podrán editarse ni eliminarse. Las correcciones se realizarán mediante nuevos movimientos compensatorios que conserven la trazabilidad.

### 6.5 Rutas

El administrador podrá:

- consultar todas las rutas
- crear rutas
- modificar rutas
- administrar rutas independientemente del establecimiento que las haya creado
- publicar rutas en el catálogo general
- retirar rutas del catálogo

La capacidad de gestión global del administrador general no permitirá eludir la protección de las rutas asociadas a salidas no finalizadas con reservas confirmadas.

Las modificaciones del recorrido y de sus archivos GPX estarán sometidas a las mismas restricciones que las operaciones realizadas por los gestores.

El administrador general autenticado y con cuenta activa puede descargar directamente el GPX asociado a cualquier ruta existente para revisarlo, antes o después de publicar y sin membresía activa, según [API-183](api/b06_rutas_y_archivos_gpx.md#api-183--descarga-desde-ruta-publicada). La excepción no se concede al gestor por administrar una ruta ni se aplica a la descarga desde salidas organizadas.

El administrador general será el único perfil autorizado para publicar rutas en el catálogo oficial.

Antes de su publicación podrá revisar y modificar las rutas creadas por los gestores. Puede guardar borradores incompletos; publicar o asociar una ruta a una salida exige salida y llegada únicas y correctamente ordenadas.

La primera publicación transferirá la gestión de la ruta a la administración central. Esta condición se mantendrá aunque la ruta sea retirada posteriormente del catálogo público.

La retirada de una ruta del catálogo no deberá eliminar la información necesaria para conservar las salidas históricas asociadas a ella.

### 6.6 Eventos y salidas organizadas

El administrador podrá administrar los eventos y salidas de cualquier establecimiento.

Podrá:

- crear
- modificar
- publicar
- retirar
- cancelar
- consultar reservas
- consultar participantes

También podrá intervenir cuando sea necesario en la condición de acceso de los eventos.

La gestión de eventos realizada por el administrador general estará sometida a las mismas restricciones de modificación, retirada y cancelación aplicables a los gestores.

Su ámbito de actuación será global, pero no podrá modificar las condiciones protegidas de un evento con reservas confirmadas ni retirarlo del catálogo cuando existan reservas futuras confirmadas.

La cancelación administrativa de un evento deberá conservar su historial y gestionar las reservas y devoluciones de créditos correspondientes.

La gestión de salidas organizadas realizada por el administrador general estará sometida a las mismas restricciones de modificación, retirada y cancelación aplicables a los gestores.

Su ámbito de actuación será global, pero no podrá modificar las condiciones protegidas de una salida con reservas confirmadas ni retirarla del catálogo cuando existan reservas futuras confirmadas.

La cancelación administrativa de una salida deberá conservar su historial, mantener la relación con su ruta y gestionar las reservas y devoluciones de créditos correspondientes.

### 6.7 Aparcamiento

El administrador podrá consultar y administrar los bloques de aparcamiento de cualquier establecimiento.

El administrador general podrá crear, modificar y cancelar bloques de aparcamiento de cualquier establecimiento.

Estas operaciones estarán sometidas a las mismas restricciones de validación, solapamientos, capacidad y protección de reservas confirmadas aplicables a los gestores.

La cancelación administrativa de un bloque deberá conservar su historial y gestionar las reservas y devoluciones de créditos correspondientes.

### 6.8 Reservas

El administrador podrá consultar las reservas existentes cuando sea necesario para gestionar la plataforma.

También podrá cancelar reservas individuales de cualquier establecimiento.

La capacidad de cancelación administrativa del administrador general estará sujeta al mismo límite temporal que la de los gestores: solamente podrá ejercerse antes de la finalización del servicio.

Una vez finalizado, las reservas conservarán su estado histórico. Las posibles compensaciones posteriores deberán gestionarse mediante los ajustes administrativos de créditos definidos en R04.

Cuando una cancelación administrativa afecte a una reserva que haya consumido créditos:

- la reserva conservará su historial
- cambiará al estado correspondiente
- los créditos serán devueltos automáticamente
- la operación deberá quedar registrada

### 6.9 Merchandising

El administrador general será el único perfil autorizado para gestionar el catálogo global de merchandising.

Podrá:

- crear productos como borradores
- modificar la información de los productos
- asignar categorías predefinidas
- establecer y modificar precios
- gestionar imágenes principales y adicionales
- publicar productos que cumplan los requisitos obligatorios
- retirar productos del catálogo público
- volver a publicar productos retirados
- consultar los productos independientemente de su estado de publicación

La publicación requerirá que el producto disponga de nombre, descripción, categoría, precio válido e imagen principal.

Los borradores podrán conservar información incompleta, pero no serán visibles en el catálogo público.

La retirada de un producto impedirá su consulta pública sin eliminar sus datos.

No se permitirá la eliminación física de productos desde la interfaz administrativa.

Los gestores de establecimientos no tendrán permisos para administrar el catálogo.

### 6.10 Trazabilidad de operaciones

El administrador general podrá consultar el registro común de trazabilidad de operaciones administrativas.

La consulta permitirá conocer la fecha y hora, el responsable, el tipo de operación, el recurso afectado y la información relevante del cambio realizado.

Esta consulta será exclusivamente de lectura.

El administrador general no podrá modificar ni eliminar registros de trazabilidad mediante las operaciones ordinarias de la aplicación.

Los gestores de establecimientos no dispondrán de acceso al registro común.

La consulta de historiales funcionales de créditos, reservas y otros recursos continuará regulada por los permisos específicos de cada requisito.

---

## 7. Reglas transversales de permisos

[CONFIRMADO]

### 7.1 Acceso al recurso antes que saldo de créditos

Disponer de créditos suficientes no implicará tener autorización para utilizar cualquier servicio.

Antes de comprobar el saldo, el sistema deberá determinar si el usuario puede acceder al recurso.

Por ejemplo, un usuario registrado con créditos suficientes no podrá reservar una salida organizada si no dispone de una membresía activa.

La confirmación de cualquier reserva requerirá comprobar en el backend que la cuenta está activa, el recurso admite reservas, el periodo correspondiente está abierto y existen plazas disponibles.

El sistema deberá impedir que un usuario mantenga dos reservas confirmadas para el mismo recurso.

Estas comprobaciones deberán mantener su validez ante solicitudes repetidas o simultáneas, evitando superar la capacidad del recurso o generar consumos duplicados de créditos.

La confirmación de la reserva y el consumo de créditos correspondiente deberán mantener un resultado consistente.

### 7.2 Recursos propios del usuario

Un usuario registrado únicamente podrá modificar o cancelar sus propios recursos privados cuando la funcionalidad lo permita.

No podrá acceder a reservas, movimientos de créditos o información privada perteneciente a otro usuario.

### 7.3 Recursos de establecimiento

Toda operación realizada por un gestor deberá comprobar que el recurso pertenece al establecimiento que tiene asignado.

La comprobación deberá realizarse en el backend incluso cuando la interfaz no muestre recursos pertenecientes a otros establecimientos.

### 7.4 Cancelaciones y créditos

Los usuarios registrados podrán cancelar únicamente sus propias reservas confirmadas dentro del plazo establecido para cada servicio.

Los límites de cancelación voluntaria serán:

- eventos: hasta 24 horas antes del inicio
- salidas organizadas: hasta 24 horas antes del inicio
- aparcamiento: hasta el comienzo de la franja reservada

Una vez superado el plazo correspondiente, la cancelación voluntaria no estará permitida.

Los gestores podrán cancelar administrativamente las reservas de los recursos de su establecimiento cuando exista una necesidad operativa.

El administrador general podrá cancelar administrativamente reservas de cualquier establecimiento.

Las cancelaciones administrativas no estarán sujetas a los plazos de cancelación voluntaria, pero solamente podrán realizarse antes de que finalice el servicio correspondiente.

El límite temporal se determinará mediante:

- fecha y hora de finalización prevista de los eventos
- fecha y hora de finalización prevista de las salidas organizadas
- fecha y hora de fin de los bloques de aparcamiento

Esta restricción será aplicable tanto a la cancelación administrativa de reservas individuales como a la cancelación de recursos completos, incluso cuando estos últimos no tengan reservas confirmadas.

Una vez alcanzada la finalización del servicio, las operaciones ordinarias no permitirán cancelar el recurso ni sus reservas históricas.

Las posibles compensaciones posteriores corresponderán al administrador general mediante los ajustes de créditos definidos en R04, sin modificar el estado histórico de las reservas.

Las comprobaciones temporales deberán realizarse en el backend.

Toda cancelación válida, voluntaria o administrativa, devolverá los créditos efectivamente consumidos por la reserva cuando corresponda.

La devolución deberá utilizar el movimiento original de consumo y no el coste actual del recurso.

Las operaciones deberán impedir devoluciones duplicadas y mantener la consistencia entre el estado de la reserva y los movimientos de créditos.

Mientras un evento, salida organizada o bloque de aparcamiento tenga reservas confirmadas, su coste en créditos no podrá modificarse.

Las cancelaciones conservarán el historial de las reservas, sus movimientos de créditos y la información necesaria para identificar el origen de cada operación.

### 7.5 Mínimo acceso a datos personales

Los perfiles internos deberán acceder únicamente a los datos personales necesarios para realizar sus funciones.

Un gestor no tendrá acceso general a la cuenta completa de los participantes de una actividad.

### 7.6 Trazabilidad

Cada operación administrativa completa sujeta a auditoría genera un único registro con un recurso principal, conservando los demás cambios en los históricos funcionales. La operación y la auditoría obligatoria se confirman conjuntamente.

Las operaciones que modifiquen información relevante de cuentas, roles, membresías, créditos, reservas y recursos gestionados deberán conservar la información necesaria para reconstruir su origen y evolución.

Cada operación registrada deberá permitir identificar:

- fecha y hora
- usuario responsable o sistema automático
- tipo de operación
- recurso afectado
- cambio realizado
- valores anteriores y nuevos cuando sean necesarios

La trazabilidad deberá aprovechar los historiales funcionales existentes y complementarlos con un registro común de operaciones administrativas cuando corresponda.

No se registrarán como operaciones de negocio las simples consultas o acciones de navegación.

Los registros técnicos de errores e intentos fallidos permanecerán diferenciados de la trazabilidad funcional.

Los registros confirmados no podrán modificarse ni eliminarse mediante las operaciones ordinarias.

El registro deberá mantenerse consistente con la operación que lo origina.

La información almacenada se limitará a la necesaria para la trazabilidad y no incluirá contraseñas, tokens ni datos personales innecesarios.

Solamente el administrador general podrá consultar el registro común desde una interfaz de solo lectura.

Los demás perfiles conservarán exclusivamente los permisos de consulta de historiales establecidos para sus funcionalidades.

---

## 8. Matriz general de permisos

La siguiente tabla resume los permisos principales definidos para cada actor.

| Recurso o acción                         | Visitante | Usuario registrado              | Socio con membresía activa | Gestor                           | Administrador                    |
| ---------------------------------------- | --------- | ------------------------------- | -------------------------- | -------------------------------- | -------------------------------- |
| Consultar información pública            | Sí        | Sí                              | Sí                         | Sí                               | Sí                               |
| Crear cuenta                             | Sí        | —                               | —                          | —                                | —                                |
| Modificar perfil propio                  | No        | Sí                              | Sí                         | Sí, sobre su cuenta              | Sí, sobre su cuenta              |
| Consultar créditos propios               | No        | Sí                              | Sí                         | Sí, si dispone de saldo personal | Sí, si dispone de saldo personal |
| Recibir recompensas                      | No        | Sí                              | Sí                         | Sí como usuario                  | Sí como usuario                  |
| Recibir créditos mensuales               | No        | No                              | Sí                         | Solo con membresía activa        | Solo con membresía activa        |
| Reservar aparcamiento                    | No        | Sí                              | Sí                         | Sí como usuario                  | Sí como usuario                  |
| Reservar evento general                  | No        | Sí                              | Sí                         | Sí como usuario                  | Sí como usuario                  |
| Reservar evento exclusivo                | No        | No                              | Sí                         | Solo con membresía activa        | Solo con membresía activa        |
| Reservar salida organizada               | No        | No                              | Sí                         | Solo con membresía activa        | Solo con membresía activa        |
| Descargar GPX exclusivo                  | No        | No                              | Sí                         | Solo con membresía activa        | Membresía o revisión de 6.5      |
| Gestionar establecimiento                | No        | No                              | No                         | Solo el asignado                 | Todos                            |
| Activar/desactivar establecimientos      | No        | No                              | No                         | No                               | Sí                               |
| Gestionar eventos                        | No        | No                              | No                         | Solo los propios                 | Todos                            |
| Definir acceso de eventos                | No        | No                              | No                         | Solo los propios                 | Todos                            |
| Gestionar salidas                        | No        | No                              | No                         | Solo las propias                 | Todas                            |
| Crear rutas para actividades             | No        | No                              | No                         | Sí, para su establecimiento      | Sí                               |
| Publicar rutas en catálogo               | No        | No                              | No                         | No                               | Sí                               |
| Gestionar aparcamiento                   | No        | No                              | No                         | Solo el propio                   | Todos                            |
| Cancelar reserva de otro usuario         | No        | No                              | No                         | Solo recursos propios            | Sí                               |
| Consultar participantes                  | No        | No                              | No                         | Solo actividades propias         | Sí                               |
| Transferir créditos promocionales        | No        | No                              | No                         | Desde su establecimiento         | Gestión global                   |
| Asignar créditos a establecimientos      | No        | No                              | No                         | No                               | Sí                               |
| Gestionar catálogo de merchandising      | No        | No                              | No                         | No                               | Sí                               |
| Consultar registro común de trazabilidad | No        | No                              | No                         | No                               | Sí                               |
| Gestionar disponibilidad local           | No        | No                              | No                         | Solo el propio establecimiento   | Todos                            |
| Gestionar cuentas                        | No        | Solo la propia                  | Solo la propia             | No                               | Sí                               |
| Activar o desactivar cuentas             | No        | No                              | No                         | No                               | Sí                               |
| Gestionar membresías                     | No        | Solicitar/seleccionar modalidad | Solicitar renovación       | No                               | Sí                               |
| Asignar roles                            | No        | No                              | No                         | No                               | Sí                               |
| Asignar gestores a establecimientos      | No        | No                              | No                         | No                               | Sí                               |

---

## 9. Aspectos pendientes de concretar

[PENDIENTE]

El modelo general de actores y permisos queda definido.

Permanecen pendientes los siguientes aspectos:

- decisión sobre la incorporación y el procedimiento de recuperación de contraseña, conforme a R01F04; no forma parte del alcance confirmado
- implementación y pruebas de los estados de cuenta, membresía y roles ya definidos en el [modelo de datos](05_modelo_de_datos.md), con autenticación y sesiones según AT-09 de [arquitectura](06_arquitectura.md#61-at-09--autenticación-y-sesiones-gestionadas-por-el-servidor); sus concreciones de configuración e integración siguen pendientes

Estas cuestiones no modifican la separación general de responsabilidades y permisos establecida en este documento.
