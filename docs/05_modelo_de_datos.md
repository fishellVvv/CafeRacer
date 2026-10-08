# 05 · Modelo de datos

## Estado del documento

**Estado:** EN DESARROLLO — DISEÑO CONCEPTUAL

Este documento recoge el diseño progresivo del modelo de datos de CafeRacer, desde la identificación de las entidades del dominio hasta la definición del esquema relacional y su futura implementación en PostgreSQL.

El modelo deberá representar los requisitos funcionales y las reglas de negocio ya establecidos, manteniendo la integridad de la información, la conservación de los históricos y las restricciones de acceso correspondientes.

La documentación distingue entre decisiones confirmadas, propuestas técnicas y aspectos pendientes de definición.

La implementación de la base de datos todavía no ha comenzado.

---

## 1. Documentación de referencia

El diseño del modelo de datos se fundamenta en la documentación estable del proyecto:

- `01_contexto_y_alcance.md`: dominio de la aplicación, funcionalidades y reglas de negocio.
- `02_actores_y_permisos.md`: identidad, roles administrativos, membresías y restricciones de autorización.
- `03_requisitos_rftp.md`: requisitos, funciones, tareas y pruebas previstas.
- `04_casos_de_uso.md`: interacciones funcionales y entidades conceptuales identificadas.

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

El diseño se realizará de forma progresiva, evitando introducir entidades, relaciones o funcionalidades que no estén justificadas por los requisitos existentes.

Se distinguirán tres niveles:

**Modelo conceptual:** entidades del dominio, atributos conceptuales y relaciones, independientemente de su implementación.

**Modelo lógico o relacional:** transformación del modelo conceptual en tablas, claves y restricciones relacionales.

**Modelo físico:** definición concreta de las estructuras de almacenamiento, tipos de datos y mecanismos de integridad en PostgreSQL.

---

## 3. Modelo conceptual

**Estado:** EN DESARROLLO

### 3.1. Inventario inicial de entidades

El inventario identifica los principales conceptos que deben representarse en el modelo.

Su inclusión no implica necesariamente la creación de una tabla independiente por cada elemento.

| Ámbito funcional   | Entidades y conceptos identificados                                       | Requisitos    |
| ------------------ | ------------------------------------------------------------------------- | ------------- |
| Identidad y acceso | Cuenta de usuario, credenciales, rol administrativo, asignación de gestor | R01, R02      |
| Membresías         | Membresía, solicitud de membresía, periodos de vigencia                   | R03           |
| Establecimientos   | Establecimiento, servicios e información operativa                        | R05           |
| Créditos           | Cuenta de créditos, movimiento de créditos                                | R04           |
| Rutas              | Ruta, punto del recorrido, imágenes y archivo GPX                         | R06           |
| Actividades        | Evento, salida organizada, bloque de aparcamiento                         | R07, R08, R09 |
| Reservas           | Reserva y relaciones con movimientos de créditos                          | R10           |
| Merchandising      | Producto, categoría predefinida e imágenes                                | R11           |
| Trazabilidad       | Registro de operación administrativa                                      | R12           |

La definición definitiva de estas entidades y sus atributos se realizará durante la revisión individual de cada ámbito funcional.

### 3.2. Identidad y acceso

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D04)

CafeRacer utilizará un modelo de identidad basado en cuentas
de usuario, con una asignación administrativa opcional.

La identidad, el estado de la cuenta, la membresía y el rol
administrativo serán conceptos independientes.

#### 3.2.1. Cuenta de usuario

La cuenta de usuario representará la identidad registrada
en CafeRacer.

Deberá conservar la información necesaria para la
autenticación, la identificación del usuario y el control
de su estado administrativo.

Una cuenta podrá estar activa o desactivada.

La desactivación impedirá utilizar las funcionalidades
privadas, pero no eliminará la cuenta ni sus históricos.

Las credenciales deberán almacenarse de forma segura.
Los mecanismos concretos de autenticación se definirán
durante el diseño técnico.

#### 3.2.2. Roles administrativos

Cada usuario podrá tener como máximo un rol administrativo.

Se contemplan tres situaciones:

- Sin rol administrativo.
- Gestor de establecimiento.
- Administrador general.

Los roles administrativos serán independientes de la
membresía CafeRacer.

La condición de gestor o administrador no concederá
automáticamente las ventajas de una membresía activa.

Únicamente el administrador general podrá asignar,
modificar o retirar roles administrativos.

No se contempla un sistema genérico de múltiples roles
o permisos configurables.

#### 3.2.3. Asignación de gestores

Cada usuario con rol de gestor podrá tener asignado
como máximo un establecimiento.

La asignación será necesaria para ejercer las funciones
de gestión local.

Un gestor sin establecimiento asignado no podrá realizar
operaciones administrativas sobre establecimientos.

Un establecimiento podrá tener varios gestores asignados.
No se establecerá una restricción de un único gestor
por establecimiento.

El administrador general podrá asignar o modificar el
establecimiento correspondiente a cada gestor.

Los administradores generales no necesitarán una
asignación de establecimiento, puesto que sus permisos
tendrán alcance global.

#### 3.2.4. Relaciones y cardinalidades

Se establecen las siguientes relaciones conceptuales:

- Cada cuenta podrá tener cero o un rol administrativo.
- Cada gestor podrá tener cero o un establecimiento
  asignado durante su configuración.
- Para ejercer funciones de gestión, el gestor deberá
  tener exactamente un establecimiento asignado.
- Cada establecimiento podrá tener cero o varios gestores.
- La membresía será independiente del rol administrativo.

La asignación de establecimiento se representará como
una relación entre el usuario gestor y el establecimiento.

No se establece por ahora la necesidad de una entidad
independiente para almacenar dicha asignación.

#### 3.2.5. Autorización y cambios administrativos

Las comprobaciones de autorización deberán realizarse
en el backend.

Cada operación protegida deberá verificar, según
corresponda:

- La identidad del usuario.
- El estado de su cuenta.
- Su rol administrativo.
- La vigencia de su membresía.
- El establecimiento asignado al gestor.
- Las reglas de negocio del recurso afectado.

Cuando el administrador reasigne un gestor, este pasará
a disponer de permisos de gestión sobre el nuevo
establecimiento y dejará de tenerlos sobre el anterior.

La reasignación no modificará la pertenencia de los
recursos gestionados anteriormente.

Los cambios relevantes de roles y asignaciones deberán
quedar reflejados en el registro común de trazabilidad
previsto en R12.

No se considera necesario incorporar un histórico
independiente de asignaciones de gestores.

#### 3.2.6. Aspectos pendientes

**PENDIENTE:**

- Representación relacional de los roles administrativos.
- Definición de claves y restricciones de asignación.
- Validación de la coherencia entre el rol de gestor
  y su establecimiento asignado.
- Mecanismos concretos de autenticación y sesiones.
- Implementación de la autorización en el backend.
- Integración de los cambios administrativos con
  el registro común de trazabilidad.

**Trazabilidad:** R01, R02, R12 y CU-24.

### 3.3. Membresías

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D03)

CafeRacer utilizará un modelo de membresías que permita conservar
las solicitudes y los distintos periodos de vigencia de cada usuario.

La membresía será opcional e independiente de la cuenta de usuario
y del rol administrativo.

#### 3.3.1. Entidades conceptuales

Se identifican tres entidades principales:

- **Membresía:** representa la membresía asociada a un usuario.
  Permite agrupar sus periodos de vigencia.
- **Solicitud de membresía:** registra la petición de activación
  o renovación, la modalidad seleccionada y su estado.
- **Periodo de membresía:** representa un tramo de vigencia
  confirmado, con su modalidad y fechas de inicio y finalización.

Cada periodo conservará la modalidad que originó su vigencia,
aunque el usuario seleccione otra diferente en renovaciones posteriores.

#### 3.3.2. Relaciones y cardinalidades

Se establecen las siguientes relaciones conceptuales:

- Un usuario podrá tener cero o una membresía.
- Un usuario podrá presentar varias solicitudes de membresía
  a lo largo del tiempo.
- Cada solicitud pertenecerá a un único usuario.
- Cada usuario podrá tener como máximo una solicitud pendiente.
- Una membresía podrá contener varios periodos de vigencia.
- Cada periodo pertenecerá a una única membresía.
- Una solicitud confirmada dará lugar a un nuevo periodo
  de vigencia asociado a la membresía correspondiente.

Las solicitudes se relacionarán con el usuario, de manera que
puedan registrarse incluso antes de que se confirme su primera
membresía.

Los periodos confirmados no deberán solaparse, aunque podrán
ser consecutivos.

#### 3.3.3. Activación y renovación

Las solicitudes admitirán las modalidades mensual, trimestral
y anual.

La primera activación comenzará en la fecha de confirmación
administrativa.

Cuando se confirme una renovación:

- Si la membresía continúa vigente, el nuevo periodo comenzará
  al finalizar la cobertura ya confirmada.
- Si la membresía ha expirado, el nuevo periodo comenzará en
  la fecha de confirmación administrativa.

La modalidad de renovación podrá ser distinta de la anterior.

Mientras una solicitud permanezca pendiente, el usuario podrá
modificar su modalidad sin generar una segunda solicitud.

Una solicitud pendiente no concederá beneficios ni modificará
los periodos de vigencia confirmados.

#### 3.3.4. Consulta de vigencia

La condición de miembro activo se determinará mediante las fechas
de los periodos confirmados.

Una membresía se considerará activa cuando exista un periodo
que cubra la fecha de consulta.

No será necesario modificar manualmente su estado al llegar
la fecha de expiración.

La expiración no eliminará la cuenta del usuario, los periodos
anteriores, las reservas históricas ni los créditos acumulados.

#### 3.3.5. Relación con los créditos

Los periodos de membresía permitirán determinar los días de
cobertura correspondientes a cada mes natural.

Las asignaciones de créditos deberán considerar:

- Los días del mes cubiertos por una membresía activa.
- Las ampliaciones de cobertura derivadas de renovaciones.
- Los intervalos de inactividad entre periodos.
- Los créditos ya asignados para evitar duplicidades.

La confirmación de una solicitud y los movimientos de créditos
que correspondan deberán mantener la consistencia de la operación.

#### 3.3.6. Aspectos pendientes

**PENDIENTE:**

- Transformación de las entidades conceptuales en tablas.
- Definición de claves y restricciones relacionales.
- Representación técnica de la relación entre solicitudes
  confirmadas y periodos generados.
- Precisión temporal y tratamiento de los límites de vigencia.
- Mecanismos para impedir periodos solapados.
- Integración transaccional con las asignaciones de créditos.

**Trazabilidad:** R03, R04F02, CU-09 y CU-25.

### 3.4. Establecimientos

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D06)

CafeRacer dispondrá de establecimientos asociados a una
franquicia común, con información estructural, operativa
y servicios propios.

Los establecimientos compartirán una identidad corporativa,
pero podrán diferenciarse por su ubicación, características
y servicios disponibles.

#### 3.4.1. Entidad conceptual de establecimiento

La entidad Establecimiento representará cada local
perteneciente a la franquicia CafeRacer.

Deberá conservar la información necesaria para identificar
el establecimiento y gestionar su funcionamiento.

Se distinguirán:

- Información estructural o corporativa.
- Información operativa.
- Estado de actividad.
- Servicios asociados.
- Recursos y actividades pertenecientes al establecimiento.

La información incluirá, cuando corresponda, nombre
comercial, descripción, dirección, coordenadas geográficas,
horarios, contacto, imágenes y avisos operativos.

La desactivación de un establecimiento no implicará su
eliminación física ni la pérdida de sus datos históricos.

#### 3.4.2. Catálogo común de tipos de servicio

Se identifica la entidad conceptual Servicio.

Representará los tipos de servicio que pueden encontrarse
en los establecimientos de la franquicia, como cafetería,
restaurante, barbería, estudio de tatuajes o librería.

El catálogo será común para toda la aplicación.

No será necesario implementar una administración
independiente de tipos de servicio.

Los valores iniciales se definirán al preparar los datos
de demostración, respetando los servicios contemplados
en el alcance del proyecto.

#### 3.4.3. Servicios concretos de cada establecimiento

Se identifica la entidad conceptual Servicio de
establecimiento.

Representará un servicio concreto asociado a un
establecimiento y clasificado mediante un tipo de servicio
del catálogo común.

Cada servicio concreto podrá tener un nombre propio que
lo identifique dentro del establecimiento.

Por ejemplo, un establecimiento podría disponer de un
estudio de tatuajes denominado Tinta & Pistones, mientras
que otro podría ofrecer un servicio del mismo tipo con
un nombre diferente.

Los servicios concretos podrán disponer de información
descriptiva y de disponibilidad operativa.

Esta información se integrará en la ficha pública del
establecimiento al que pertenezcan.

No se desarrollarán páginas independientes, reservas
específicas ni módulos funcionales particulares para
los servicios adicionales.

#### 3.4.4. Relaciones y cardinalidades

Se establecen las siguientes relaciones conceptuales:

- Un establecimiento podrá disponer de varios servicios
  concretos.
- Cada servicio concreto pertenecerá a un único
  establecimiento.
- Cada servicio concreto corresponderá a un tipo
  del catálogo común.
- Un tipo de servicio podrá utilizarse en diferentes
  establecimientos.

El modelo distinguirá entre la existencia de un servicio
en un establecimiento y su disponibilidad operativa.

Los bloques de aparcamiento y sus reservas continuarán
gestionándose mediante las entidades específicas
establecidas para R09 y R10.

#### 3.4.5. Responsabilidades de administración

El administrador general podrá crear establecimientos,
modificar su información estructural y configurar
los servicios asociados.

Los gestores podrán modificar únicamente la información
operativa del establecimiento que tengan asignado.

Esto incluirá la actualización de la disponibilidad
de los servicios existentes.

La configuración estructural de los servicios
corresponderá al administrador general.

Las comprobaciones de autorización se realizarán
en el backend conforme a R02 y R05.

#### 3.4.6. Aspectos pendientes

- Representación relacional de establecimientos,
  tipos de servicio y servicios concretos.
- Definición de los atributos definitivos.
- Representación de la disponibilidad operativa.
- Restricciones de integridad entre entidades.
- Datos concretos de los establecimientos ficticios.
- Integración con las relaciones de archivos definidas
  en D05 cuando corresponda.

**Trazabilidad:** R02, R05, R09, R10, CU-01,
CU-16 y CU-23.

### 3.5. Créditos

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO

CafeRacer utilizará un modelo común de cuentas de créditos.

Se identifican dos entidades conceptuales principales:

#### 3.5.1. Cuenta de créditos

Representa el saldo interno de créditos perteneciente a un usuario registrado o a un establecimiento CafeRacer.

Cada usuario registrado dispondrá de una cuenta de créditos personal y cada establecimiento de una cuenta promocional propia.

Una cuenta de créditos pertenecerá exclusivamente a uno de esos dos tipos de titular.

#### 3.5.2. Movimiento de créditos

Representa una operación que modifica uno o varios saldos de créditos.

El modelo deberá permitir registrar asignaciones por membresía, consumos por reservas, devoluciones, transferencias promocionales y ajustes administrativos.

Los movimientos conservarán la información necesaria para reconstruir el historial de operaciones, incluyendo origen, destino, cantidad, tipo, motivo y relaciones con las operaciones que los generan, cuando corresponda.

Las transferencias entre establecimientos y usuarios deberán mantener la consistencia entre ambos saldos.

#### 3.5.3. Aspectos pendientes

- Representación relacional de las cuentas y movimientos.
- Determinación de cómo se almacena o calcula el saldo.
- Representación de los efectos de una operación sobre una o varias cuentas.
- Precisión y reglas de redondeo de los créditos.
- Restricciones técnicas para evitar saldos negativos y operaciones duplicadas.

### 3.6. Rutas

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D07)

CafeRacer utilizará un modelo de rutas reutilizables que
permita representar sus características, puntos del recorrido,
archivos asociados, responsabilidad administrativa y estado
de publicación.

Las rutas podrán existir independientemente de las salidas
organizadas y reutilizarse en distintas actividades.

#### 3.6.1. Entidad conceptual de ruta

La entidad Ruta representará un recorrido para motos
registrado en CafeRacer.

Deberá conservar la información necesaria para describir
el recorrido y sus características principales.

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

Las distancias, duraciones y demás características
informativas serán introducidas durante la gestión de
las rutas y no se calcularán automáticamente mediante
servicios externos.

#### 3.6.2. Puntos del recorrido

Se identifica la entidad conceptual Punto del recorrido.

Cada ruta deberá disponer de:

- Un punto de salida.
- Un punto de llegada.
- Cero o varios puntos intermedios.

Los puntos deberán conservar su orden dentro del recorrido.

Un punto podrá corresponder a un establecimiento CafeRacer,
pero esta relación no será obligatoria.

La representación concreta de los puntos, sus atributos
geográficos y sus relaciones se determinará durante
el diseño lógico.

#### 3.6.3. Origen y responsabilidad administrativa

El modelo distinguirá entre el establecimiento de origen
de una ruta y su responsabilidad administrativa actual.

El establecimiento de origen permitirá identificar la
procedencia de las rutas creadas por gestores.

Este dato se conservará aunque la ruta pase posteriormente
a estar administrada por la central.

Las rutas creadas directamente por el administrador
general no necesitarán un establecimiento de origen.

La responsabilidad administrativa distinguirá entre:

- Gestión de un establecimiento.
- Gestión de la administración central.

Una ruta bajo gestión de un establecimiento solo podrá
ser modificada por un gestor autorizado de dicho local
o por el administrador general, respetando las reglas
de protección del recorrido.

Las rutas bajo gestión central no podrán ser modificadas
por el gestor del establecimiento que las creó.

El origen de una ruta no determinará por sí solo
los permisos de modificación.

#### 3.6.4. Publicación y transferencia de gestión

El estado de publicación será independiente de la
responsabilidad administrativa.

El modelo permitirá distinguir las siguientes
situaciones:

- Ruta no publicada.
- Ruta publicada en el catálogo oficial.
- Ruta retirada del catálogo tras haber sido publicada.

Las rutas creadas por gestores permanecerán inicialmente
sin publicar y bajo gestión de su establecimiento.

El administrador general será el único perfil autorizado
para publicar rutas en el catálogo oficial o retirarlas.

La primera publicación oficial transferirá de forma
permanente la responsabilidad de gestión a la
administración central.

La retirada posterior del catálogo público no devolverá
la responsabilidad al establecimiento de origen.

Una ruta retirada podrá publicarse nuevamente sin que
cambie su responsabilidad administrativa.

Las rutas creadas directamente por el administrador
general estarán bajo gestión central desde su creación,
aunque todavía no se hayan publicado.

La publicación y retirada no eliminarán las relaciones
existentes con salidas organizadas.

#### 3.6.5. Relaciones con salidas organizadas

Cada salida organizada deberá estar asociada a una ruta.

Una misma ruta podrá utilizarse en varias salidas
organizadas, incluidas actividades de diferentes
establecimientos cuando se cumplan las condiciones
de acceso y gestión establecidas.

Las salidas podrán utilizar:

- Rutas publicadas en el catálogo oficial.
- Rutas no publicadas que continúen bajo gestión
  del establecimiento organizador.

La información necesaria del recorrido podrá mostrarse
desde la ficha de una salida autorizada aunque la ruta
no esté publicada como contenido independiente.

Esta consulta no supondrá la publicación de la ruta
en el catálogo oficial.

#### 3.6.6. Protección de los recorridos

Cuando una ruta esté asociada a una salida no finalizada
con reservas confirmadas, deberán protegerse sus
características esenciales.

La protección comprenderá:

- Los puntos del recorrido y su orden.
- La zona geográfica.
- La distancia aproximada.
- La duración estimada.
- La dificultad.
- El tipo de recorrido.
- El porcentaje offroad.
- La incorporación o sustitución del archivo GPX.

Estas modificaciones estarán bloqueadas mientras exista
alguna salida asociada que cumpla las condiciones
anteriores.

La restricción será aplicable tanto a los gestores
como al administrador general.

Podrán modificarse las descripciones y las imágenes
siempre que no se alteren las características esenciales
del recorrido.

La protección se determinará a partir de las relaciones
entre Ruta, Salida organizada y Reserva.

No será necesario almacenar un estado permanente de
bloqueo de la ruta.

Las reservas canceladas no bloquearán por sí solas
estas modificaciones.

#### 3.6.7. Relación con archivos multimedia

Las rutas podrán disponer de una imagen principal,
imágenes adicionales y un archivo GPX opcional.

La representación general de los archivos y sus
asociaciones se recoge en el apartado 3.11.

Cada ruta podrá tener como máximo un archivo GPX
asociado en un momento determinado.

La descarga del GPX estará sujeta a los controles
de membresía y autorización establecidos en R06.

La existencia de una ruta publicada no concederá
por sí sola permiso para descargar su GPX.

#### 3.6.8. Relaciones y cardinalidades

Se establecen las siguientes relaciones conceptuales:

- Un establecimiento podrá ser origen de varias rutas.
- Una ruta podrá tener cero o un establecimiento de origen.
- Una ruta tendrá una única responsabilidad administrativa
  vigente: establecimiento o administración central.
- Una ruta deberá tener puntos de salida y llegada.
- Una ruta podrá tener varios puntos intermedios ordenados.
- Una ruta podrá utilizarse en cero o varias salidas.
- Cada salida organizada tendrá exactamente una ruta.
- Una ruta podrá disponer de cero o un archivo GPX.

La responsabilidad administrativa y el estado de
publicación deberán mantenerse diferenciados.

#### 3.6.9. Aspectos pendientes

- Representación relacional de la entidad Ruta.
- Definición de claves y restricciones de integridad.
- Estructura y ordenación de los puntos del recorrido.
- Representación técnica del origen y la responsabilidad.
- Restricciones para impedir la reversión de la gestión
  central después de la primera publicación.
- Validaciones de publicación y retirada.
- Comprobaciones de protección mediante las relaciones
  con salidas organizadas y reservas confirmadas.
- Integración de los cambios administrativos con el
  registro común de trazabilidad.

No se contempla un sistema independiente de solicitudes
de aprobación, modificación o retirada de rutas oficiales.

**Trazabilidad:** R02, R06, R08, R10, R12,
CU-03, CU-15, CU-19 y CU-27.

### 3.7. Eventos, salidas organizadas y aparcamiento

**Estado:** PENDIENTE DE DISEÑO DETALLADO

El modelo distinguirá tres tipos de recursos funcionales:

- Eventos.
- Salidas organizadas.
- Bloques de aparcamiento.

Cada tipo conservará sus características y reglas específicas de disponibilidad, capacidad, participación y cancelación.

Los tres tipos podrán estar relacionados con el sistema común de reservas.

### 3.8. Reservas

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO

CafeRacer utilizará una única entidad conceptual **Reserva** para los tres tipos de recursos reservables:

- Eventos.
- Salidas organizadas.
- Bloques de aparcamiento.

Cada reserva corresponderá a un único usuario registrado y a una única plaza de uno de estos recursos.

La entidad común deberá permitir conservar:

- Identificación del usuario titular.
- Identificación del recurso reservado.
- Establecimiento asociado.
- Fecha y hora de confirmación.
- Estado de la reserva.
- Información de cancelación cuando corresponda.
- Créditos efectivamente consumidos.
- Relaciones con los movimientos de consumo y devolución cuando existan.

Cada usuario podrá mantener una única reserva confirmada sobre un mismo recurso.

Las reservas canceladas permanecerán almacenadas, dejarán de ocupar capacidad y no impedirán realizar una nueva reserva válida sobre el mismo recurso.

#### 3.8.1. Aspectos pendientes

- Representación relacional de las referencias a los tres tipos de recurso.
- Restricciones de exclusividad e integridad referencial.
- Mecanismos para impedir reservas confirmadas duplicadas.
- Control transaccional de capacidad y concurrencia.
- Relaciones definitivas con los movimientos de créditos.

### 3.9. Merchandising

**Estado:** PENDIENTE DE DISEÑO DETALLADO

El modelo deberá representar un catálogo global de productos, sus características descriptivas, imágenes, precios y estados de publicación.

Las categorías serán predefinidas y no requerirán administración independiente.

No se contemplarán pedidos, pagos, existencias por establecimiento ni variantes comerciales independientes.

### 3.10. Trazabilidad de operaciones

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D08)

CafeRacer utilizará un registro común de operaciones
administrativas relevantes, complementario a los
históricos funcionales de la aplicación.

El objetivo será conservar la información necesaria
para identificar quién realizó una operación, cuándo
se produjo, qué recurso resultó afectado y qué
modificación se llevó a cabo.

El registro deberá mantener una estructura sencilla,
evitando duplicidades y funcionalidades de auditoría
avanzada que excedan el alcance del TFG.

#### 3.10.1. Entidad conceptual de registro de operación

Se identifica la entidad conceptual Registro de operación.

Cada registro representará una operación administrativa
relevante completada correctamente.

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
- Referencias a registros funcionales relacionados,
  cuando corresponda.

No será necesario conservar copias completas de los
recursos cuando la operación pueda reconstruirse
mediante referencias y datos concretos del cambio.

#### 3.10.2. Relaciones conceptuales

Un usuario con permisos administrativos podrá ser
responsable de varias operaciones registradas.

Cada operación realizada directamente por un usuario
tendrá un responsable identificable.

Las operaciones automáticas deberán poder distinguirse
de las realizadas por usuarios.

Cada registro identificará el tipo y el identificador
del recurso principal afectado.

Cuando corresponda, podrá conservar referencias a
movimientos de créditos, reservas u otros registros
funcionales relacionados.

La representación relacional de las referencias a
diferentes tipos de recursos se determinará durante
el diseño lógico.

#### 3.10.3. Integración con los históricos funcionales

El registro común complementará los mecanismos de
conservación histórica definidos en otros ámbitos.

En particular:

- Los movimientos de créditos conservarán su historial
  específico conforme a R04.
- Las reservas mantendrán sus estados, fechas, causas
  de cancelación y movimientos asociados conforme a R10.
- Las solicitudes y periodos de membresía conservarán
  su información histórica conforme a R03.

Las intervenciones administrativas relevantes podrán
quedar identificadas en el registro común sin duplicar
innecesariamente la información de estas entidades.

No se generarán movimientos de créditos ni reservas
adicionales únicamente para registrar trazabilidad.

#### 3.10.4. Operaciones sujetas a trazabilidad

El registro común contemplará las operaciones
administrativas relevantes que modifiquen datos
o estados de la plataforma.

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

Los ajustes de créditos y las cancelaciones
administrativas se integrarán con sus respectivos
históricos funcionales, incorporando trazabilidad
complementaria cuando resulte necesaria.

Las operaciones automáticas deberán conservar la
identificación de su origen en los mecanismos
funcionales correspondientes.

Las consultas ordinarias y las acciones de navegación
no requerirán registros funcionales específicos.

#### 3.10.5. Integridad y conservación

Los registros de operaciones completadas no podrán
modificarse ni eliminarse mediante las operaciones
ordinarias de CafeRacer.

La operación principal y su registro de trazabilidad
deberán mantenerse consistentes.

No deberá confirmarse una modificación administrativa
que requiera trazabilidad sin conservar el registro
correspondiente.

Los errores de ejecución y los intentos fallidos
se tratarán mediante registros técnicos separados.

La corrección de una operación funcional deberá
respetar las reglas específicas del ámbito afectado,
sin alterar indebidamente sus históricos.

#### 3.10.6. Seguridad y consulta

El registro conservará exclusivamente la información
necesaria para reconstruir las operaciones relevantes.

No incluirá:

- Contraseñas ni credenciales.
- Tokens de autenticación o sesión.
- Copias innecesarias de información personal.
- Información ajena a la operación registrada.

Únicamente el administrador general podrá consultar
el registro común.

La consulta tendrá carácter exclusivamente de lectura.

Los gestores y usuarios mantendrán acceso únicamente
a los históricos funcionales permitidos por sus roles
y relaciones con los recursos correspondientes.

La autorización deberá comprobarse en el backend.

#### 3.10.7. Límites del alcance

No se desarrollarán:

- Cuadros de mando avanzados de auditoría.
- Estadísticas específicas de operaciones.
- Exportaciones del registro.
- Sistemas automáticos de alertas.
- Auditorías de seguridad complejas.
- Registros exhaustivos de navegación.

El registro común no sustituirá los mecanismos
habituales de registro técnico de la aplicación.

#### 3.10.8. Aspectos pendientes

- Transformación de la entidad conceptual en tablas.
- Definición de claves y restricciones relacionales.
- Representación técnica del responsable o sistema.
- Identificación y validación de recursos heterogéneos.
- Estructura de los datos de cambios relevantes.
- Relaciones concretas con los históricos funcionales.
- Integración transaccional con las operaciones.
- Implementación de la consulta administrativa.

**Trazabilidad:** R02, R03, R04, R10, R12 y CU-29.

### 3.11. Archivos y recursos multimedia

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D05)

CafeRacer utilizará un modelo común para representar los
archivos asociados a los diferentes contenidos de la
aplicación.

El modelo distinguirá entre la información técnica de los
archivos, sus relaciones con las entidades del dominio y
las reglas de acceso aplicables.

#### 3.11.1. Entidad conceptual de archivo

Se identifica una entidad conceptual común:

- **Archivo:** representa un recurso almacenado y conserva
  la información necesaria para identificarlo, localizarlo
  y conocer sus características técnicas.

Esta entidad permitirá gestionar de forma coherente los
metadatos de imágenes y archivos GPX, sin duplicar
innecesariamente su representación.

Los atributos concretos y los mecanismos de almacenamiento
se definirán durante el diseño lógico y técnico.

#### 3.11.2. Relaciones de imágenes con contenidos

Las imágenes se asociarán mediante relaciones específicas
con las entidades que las utilizan.

El modelo contemplará imágenes de:

- Establecimientos.
- Rutas.
- Eventos.
- Productos de merchandising.

Cuando el recurso correspondiente lo requiera, deberá
distinguirse entre:

- Imagen principal.
- Imágenes adicionales de una galería.

Las galerías podrán conservar el orden de presentación
de sus imágenes cuando resulte necesario.

Las asociaciones deberán mantener la integridad
referencial con los contenidos correspondientes.

No se incorporará un sistema avanzado de gestión
multimedia ni un catálogo independiente de imágenes.

#### 3.11.3. Archivos GPX de rutas

Cada ruta podrá disponer de cero o un archivo GPX
asociado.

La existencia de un GPX será opcional y no condicionará
la consulta general de la información de la ruta.

El archivo se asociará directamente con la ruta a la
que corresponde.

La incorporación y sustitución de archivos GPX deberán
respetar los permisos de gestión de las rutas.

No podrán incorporarse ni sustituirse archivos GPX
cuando la ruta esté protegida por su asociación con
una salida no finalizada que tenga reservas confirmadas.

#### 3.11.4. Protección de descargas GPX

La descarga de archivos GPX estará reservada a los
usuarios que dispongan de una membresía activa y
cumplan las condiciones de acceso al recurso.

La descarga podrá realizarse desde:

- La ficha de una ruta publicada.
- Una salida organizada accesible que utilice una ruta
  no publicada con un archivo GPX asociado.

La autorización deberá comprobarse en el backend.

Los archivos GPX no deberán quedar accesibles mediante
direcciones públicas que permitan eludir esas
comprobaciones.

La consulta pública de una ruta no concederá por sí sola
permiso para descargar su archivo GPX.

CafeRacer no generará automáticamente archivos GPX.

#### 3.11.5. Almacenamiento y decisiones técnicas pendientes

La base de datos conservará las referencias y los
metadatos necesarios para gestionar los archivos.

Se propone mantener los archivos físicos en un sistema
de almacenamiento independiente de PostgreSQL.

**PENDIENTE:**

- Ubicación y mecanismo concreto de almacenamiento.
- Definición de los metadatos técnicos necesarios.
- Representación relacional de las asociaciones.
- Restricciones de imagen principal y orden de galerías.
- Validación de formatos y tamaños de archivo.
- Gestión técnica de sustituciones y archivos sin uso.
- Mecanismo de entrega segura de archivos GPX.

No se contemplan funcionalidades avanzadas de
versionado de archivos, carpetas virtuales o gestión
independiente de permisos multimedia.

**Trazabilidad:** R05, R06, R07, R11,
CU-15, CU-19, CU-27 y CU-28.

### 3.12. Relaciones y cardinalidades

**Estado:** PENDIENTE DE CONSOLIDACIÓN

Las relaciones se documentarán progresivamente a medida que se validen las entidades de cada ámbito.

Se distinguirán las cardinalidades, la obligatoriedad de las relaciones y las restricciones funcionales que no puedan representarse únicamente mediante cardinalidades.

### 3.13. Diagrama entidad-relación

**Estado:** PENDIENTE

El diagrama E/R se elaborará una vez que el modelo conceptual esté suficientemente definido.

Se utilizará preferentemente Draw.io, conservando la fuente editable y una exportación SVG legible.

---

## 4. Modelo lógico y relacional

**Estado:** PENDIENTE

### 4.1. Transformación de entidades en tablas

PENDIENTE.

### 4.2. Claves primarias y foráneas

PENDIENTE.

### 4.3. Relaciones y tablas asociativas

PENDIENTE.

### 4.4. Restricciones de integridad

PENDIENTE.

### 4.5. Normalización y control de redundancias

PENDIENTE.

### 4.6. Diagrama relacional

PENDIENTE.

---

## 5. Diseño físico en PostgreSQL

**Estado:** PENDIENTE

### 5.1. Definición de tablas y columnas

PENDIENTE.

### 5.2. Tipos de datos

PENDIENTE.

### 5.3. Restricciones, índices y unicidad

PENDIENTE.

### 5.4. Transacciones y concurrencia

PENDIENTE.

### 5.5. Seguridad y control de acceso a los datos

PENDIENTE.

---

## 6. Integridad y reglas de negocio

**Estado:** PENDIENTE DE DESARROLLO

Se distinguirán las restricciones garantizables directamente por la base de datos, las reglas funcionales que debe aplicar el backend y los mecanismos que requieren coordinación entre ambas capas.

Se prestará especial atención a:

- Autenticación y autorización.
- Estado de cuentas y recursos.
- Restricciones de gestores por establecimiento.
- Vigencia de membresías.
- Integridad de saldos y movimientos de créditos.
- Capacidad y disponibilidad de reservas.
- Consistencia entre reservas, consumos y devoluciones.
- Protección de rutas y condiciones esenciales de actividades.
- Conservación de históricos.
- Trazabilidad de operaciones administrativas.
- Integridad ante operaciones simultáneas.

---

## 7. Trazabilidad del modelo de datos

**Estado:** EN DESARROLLO

El modelo conservará referencias a los requisitos y casos de uso que justifican cada entidad y relación.

La trazabilidad del diseño seguirá la secuencia:

`Requisito → Caso de uso → Entidad/relación → Tabla → Implementación → Prueba`

La relación con el código y las pruebas ejecutadas se completará durante la implementación, sin incorporar referencias hipotéticas.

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

Las decisiones confirmadas afectan por ahora al modelo conceptual. Sus detalles de implementación relacional permanecen pendientes cuando así se indique en los apartados correspondientes.

---

## 9. Aspectos pendientes y evolución

**Estado:** ABIERTO

Las decisiones de modelado pendientes se resolverán progresivamente, manteniendo la coherencia con los requisitos, permisos y casos de uso existentes.

Los valores de configuración y datos de demostración todavía no determinados se completarán cuando resulten necesarios para el diseño físico o las pruebas.

Cualquier modificación que afecte a decisiones funcionales ya establecidas deberá contrastarse con los documentos anteriores y reflejarse en ellos cuando corresponda.

No se considerarán implementadas ni probadas las estructuras descritas hasta que exista código y evidencia de las verificaciones correspondientes.
