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
| Establecimientos   | Establecimiento, tipo de servicio, servicio concreto y datos operativos   | R05           |
| Créditos           | Cuenta de créditos, movimiento de créditos                                | R04           |
| Rutas              | Ruta, punto del recorrido, imágenes y archivo GPX                         | R06           |
| Actividades        | Evento, salida organizada, bloque de aparcamiento                         | R07, R08, R09 |
| Reservas           | Reserva y relaciones con movimientos de créditos                          | R10           |
| Merchandising      | Producto, categoría predefinida e imágenes                                | R11           |
| Trazabilidad       | Registro de operación administrativa                                      | R12           |

La definición definitiva de estas entidades y sus atributos se realizará durante la revisión individual de cada ámbito funcional.

### 3.2. Identidad y acceso

**Estado:** MODELO CONCEPTUAL GENERAL CONFIRMADO (D04)

CafeRacer utilizará un modelo de identidad basado en cuentas de usuario, con una asignación administrativa opcional.

La identidad, el estado de la cuenta, la membresía y el rol administrativo serán conceptos independientes.

#### 3.2.1. Cuenta de usuario

La cuenta de usuario representará la identidad registrada en CafeRacer.

Deberá conservar la información necesaria para la autenticación, la identificación del usuario y el control de su estado administrativo.

Una cuenta podrá estar activa o desactivada.

La desactivación impedirá utilizar las funcionalidades privadas, pero no eliminará la cuenta ni sus históricos.

Las credenciales deberán almacenarse de forma segura. Los mecanismos concretos de autenticación se definirán durante el diseño técnico.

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

**PENDIENTE:**

- Representación relacional de los roles administrativos.
- Definición de claves y restricciones de asignación.
- Validación de la coherencia entre el rol de gestor y su establecimiento asignado.
- Mecanismos concretos de autenticación y sesiones.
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

Las solicitudes admitirán las modalidades mensual, trimestral y anual.

La primera activación comenzará en la fecha de confirmación administrativa.

Cuando se confirme una renovación:

- Si la membresía continúa vigente, el nuevo periodo comenzará al finalizar la cobertura ya confirmada.
- Si la membresía ha expirado, el nuevo periodo comenzará en la fecha de confirmación administrativa.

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

**PENDIENTE:**

- Transformación de las entidades conceptuales en tablas.
- Definición de claves y restricciones relacionales.
- Representación técnica de la relación entre solicitudes confirmadas y periodos generados.
- Precisión temporal y tratamiento de los límites de vigencia.
- Mecanismos para impedir periodos solapados.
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

Los valores iniciales se definirán al preparar los datos de demostración, respetando los servicios contemplados en el alcance del proyecto.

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

- Representación relacional de establecimientos, tipos de servicio y servicios concretos.
- Definición de los atributos definitivos.
- Representación de la disponibilidad operativa.
- Restricciones de integridad entre entidades.
- Datos concretos de los establecimientos ficticios.
- Integración con las relaciones de archivos definidas en D05 cuando corresponda.

**Trazabilidad:** R02, R05, R09, R10, CU-01, CU-16 y CU-23.

### 3.5. Créditos

**Estado:** MODELO CONCEPTUAL CONSOLIDADO (D02) — DISEÑO RELACIONAL PENDIENTE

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
- Saldo resultante, cuando corresponda.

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

Las asignaciones por membresía deberán conservar información suficiente para identificar el periodo y el mes natural al que correspondan.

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

- Representación relacional de la titularidad exclusiva de las cuentas.
- Definición de claves y restricciones de integridad.
- Determinación del almacenamiento y actualización del saldo disponible.
- Representación técnica de la relación entre los movimientos de una transferencia.
- Mecanismos transaccionales y control de concurrencia.
- Identificación técnica de operaciones ya procesadas.
- Precisión numérica y reglas de redondeo de créditos.
- Relaciones definitivas con reservas y periodos de membresía.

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

Cada ruta deberá disponer de:

- Un punto de salida.
- Un punto de llegada.
- Cero o varios puntos intermedios.

Los puntos deberán conservar su orden dentro del recorrido.

Un punto podrá corresponder a un establecimiento CafeRacer, pero esta relación no será obligatoria.

La representación concreta de los puntos, sus atributos geográficos y sus relaciones se determinará durante el diseño lógico.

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

La descarga del GPX estará sujeta a los controles de membresía y autorización establecidos en R06.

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

- Cada ruta tendrá exactamente un punto de salida.
- Cada ruta tendrá exactamente un punto de llegada.
- Cada ruta podrá tener cero o varios puntos intermedios.
- Cada punto pertenecerá exactamente a una ruta.
- Los puntos conservarán su orden dentro del recorrido.
- Cada punto podrá estar asociado a cero o un establecimiento CafeRacer.
- Un establecimiento podrá aparecer como referencia en distintos puntos de diferentes rutas.

Respecto a las salidas organizadas:

- Una ruta podrá utilizarse en cero o varias salidas.
- Cada salida organizada tendrá exactamente una ruta.
- Las rutas publicadas podrán utilizarse en salidas de distintos establecimientos.
- Las rutas no publicadas bajo gestión local solamente podrán utilizarse en salidas del establecimiento que las administra.

Respecto a los archivos:

- Cada ruta podrá disponer de cero o un archivo GPX.
- Las imágenes se relacionarán con la ruta mediante las asociaciones específicas definidas en D05.

El estado de publicación, el establecimiento de origen y la responsabilidad administrativa deberán mantenerse diferenciados.

La protección de las características esenciales del recorrido se determinará mediante las relaciones con salidas organizadas no finalizadas y sus reservas confirmadas.

No será necesario almacenar una entidad o estado independiente para representar el bloqueo.

Los mecanismos relacionales para garantizar estas restricciones se definirán durante el diseño lógico.

#### 3.6.9. Aspectos pendientes

- Representación relacional de la entidad Ruta.
- Definición de claves y restricciones de integridad.
- Estructura y ordenación de los puntos del recorrido.
- Representación técnica del origen y la responsabilidad.
- Restricciones para impedir la reversión de la gestión central después de la primera publicación.
- Validaciones de publicación y retirada.
- Comprobaciones de protección mediante las relaciones con salidas organizadas y reservas confirmadas.
- Integración de los cambios administrativos con el registro común de trazabilidad.

No se contempla un sistema independiente de solicitudes de aprobación, modificación o retirada de rutas oficiales.

**Trazabilidad:** R02, R06, R08, R10, R12, CU-03, CU-15, CU-19 y CU-27.

### 3.7. Eventos, salidas organizadas y aparcamiento

**Estado:** MODELO CONCEPTUAL CONFIRMADO — DISEÑO RELACIONAL PENDIENTE

CafeRacer distinguirá tres tipos de recursos vinculados a los establecimientos: eventos, salidas organizadas y bloques de aparcamiento.

Cada tipo conservará sus características y reglas de negocio, compartiendo el sistema de reservas definido en D01 cuando admita reservas.

#### 3.7.1. Eventos

La entidad Evento representará una actividad programada por un establecimiento CafeRacer.

Cada evento tendrá un establecimiento organizador, información descriptiva y fechas y horas de inicio y finalización prevista.

Se distinguirán tres modalidades:

- Evento informativo, sin reservas.
- Evento reservable por usuarios registrados.
- Evento reservable exclusivamente por miembros activos.

Los eventos informativos no tendrán capacidad reservable, periodo de inscripción ni coste en créditos.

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

Los eventos informativos no admitirán reservas.

La disponibilidad efectiva de un recurso se determinará a partir de su capacidad y del número de reservas confirmadas.

Las reservas canceladas no consumirán capacidad.

La confirmación de reservas deberá respetar las condiciones específicas de acceso, inscripción, disponibilidad y créditos de cada recurso.

#### 3.7.5. Restricciones de modificación y cancelación

Cuando existan reservas confirmadas, deberán protegerse las condiciones esenciales del recurso correspondiente.

La capacidad podrá modificarse siempre que no quede por debajo del número de reservas confirmadas.

Los cambios de fechas, horarios, establecimiento, condiciones de acceso o ruta asociada quedarán sujetos a las restricciones específicas de R07, R08 y R09.

El coste en créditos no podrá modificarse mientras existan reservas confirmadas.

Las cancelaciones válidas de recursos deberán cancelar las reservas afectadas y devolver los créditos efectivamente consumidos, conservando sus históricos.

Las cancelaciones administrativas solamente podrán realizarse antes de la finalización prevista del recurso.

Las modificaciones y cancelaciones deberán comprobarse en el backend y mantener la consistencia de los datos.

#### 3.7.6. Aspectos pendientes de diseño relacional

- Representación relacional de los atributos conceptuales.
- Restricciones relacionales para las cardinalidades y la obligatoriedad confirmadas.
- Representación relacional de estados y modalidades.
- Mecanismos para garantizar las restricciones de capacidad y solapamiento temporal.
- Representación relacional de los vínculos con el modelo común de reservas.
- Control de concurrencia y operaciones transaccionales.

**Trazabilidad:** R05, R07, R08, R09, R10, CU-04, CU-11, CU-12, CU-13, CU-17, CU-18 y CU-20.

### 3.8. Reservas

**Estado:** MODELO CONCEPTUAL CONFIRMADO (D01) — DISEÑO RELACIONAL PENDIENTE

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

Cada reserva estará asociada exactamente a uno de los siguientes tipos de recurso:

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

Los eventos informativos no admitirán reservas.

Un usuario podrá mantener como máximo una reserva confirmada sobre un mismo recurso.

Esta restricción se aplicará independientemente del tipo de recurso reservado.

Las reservas canceladas permanecerán almacenadas y no impedirán realizar posteriormente una nueva reserva válida sobre el mismo recurso.

Cada reserva deberá conservar la identificación histórica del establecimiento al que estaba asociado el recurso en el momento de su confirmación, con independencia de las modificaciones posteriores del recurso.

La representación técnica de esta identificación histórica se determinará durante el diseño lógico.

La representación relacional utilizará referencias que permitan garantizar la integridad de las asociaciones y su exclusividad.

Los mecanismos técnicos concretos se definirán durante el diseño lógico para PostgreSQL.

#### 3.8.3. Exclusividad y control de capacidad

Cada reserva confirmada ocupará una única plaza de su recurso.

Un mismo usuario no podrá mantener más de una reserva confirmada para un mismo evento, salida organizada o bloque de aparcamiento.

Las reservas canceladas permanecerán almacenadas, pero no ocuparán capacidad.

Una reserva cancelada no impedirá que su titular realice posteriormente otra reserva válida sobre el mismo recurso.

La capacidad disponible se determinará considerando la capacidad máxima del recurso y sus reservas confirmadas.

La confirmación deberá impedir que las reservas superen la capacidad disponible, incluso cuando se produzcan solicitudes simultáneas.

Los mecanismos concretos para garantizar estas restricciones se definirán en el modelo lógico y durante la implementación.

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

Los eventos informativos no admitirán reservas.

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
- Aparcamiento: hasta el comienzo de la franja reservada.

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

- Representación relacional de las referencias excluyentes a los tres tipos de recurso.
- Definición de claves y restricciones de integridad.
- Mecanismo de unicidad para reservas confirmadas.
- Control transaccional de capacidad y concurrencia.
- Representación relacional de los vínculos con movimientos de créditos.
- Identificación técnica del origen de cancelación.
- Coordinación de cancelaciones múltiples y devoluciones.
- Implementación de consultas según los permisos.

**Trazabilidad:** R02, R03, R04, R07, R08, R09, R10, R12, CU-11, CU-12, CU-13, CU-14, CU-21 y CU-24.

### 3.9. Merchandising

**Estado:** MODELO CONCEPTUAL CONSOLIDADO — DISEÑO RELACIONAL PENDIENTE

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

La representación técnica de las categorías se determinará durante el diseño lógico.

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

- Definición de atributos y columnas definitivas.
- Representación técnica de las categorías.
- Representación de características descriptivas.
- Definición del tipo decimal para los precios.
- Restricciones de publicación y validación.
- Relaciones definitivas con las imágenes de D05.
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

Cada registro identificará el tipo y el identificador del recurso principal afectado.

Cuando corresponda, podrá conservar referencias a movimientos de créditos, reservas u otros registros funcionales relacionados.

La representación relacional de las referencias a diferentes tipos de recursos se determinará durante el diseño lógico.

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

CafeRacer utilizará un modelo común para representar los archivos asociados a los diferentes contenidos de la aplicación.

El modelo distinguirá entre la información técnica de los archivos, sus relaciones con las entidades del dominio y las reglas de acceso aplicables.

#### 3.11.1. Entidad conceptual de archivo

Se identifica una entidad conceptual común:

- **Archivo:** representa un recurso almacenado y conserva la información necesaria para identificarlo, localizarlo y conocer sus características técnicas.

Esta entidad permitirá gestionar de forma coherente los metadatos de imágenes y archivos GPX, sin duplicar innecesariamente su representación.

Los atributos concretos y los mecanismos de almacenamiento se definirán durante el diseño lógico y técnico.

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

Las galerías podrán conservar el orden de presentación de sus imágenes cuando resulte necesario.

Las asociaciones deberán mantener la integridad referencial con los contenidos correspondientes.

La entidad común Archivo conservará los metadatos técnicos, mientras que las relaciones específicas identificarán el contenido al que pertenece cada imagen.

La representación relacional de estas asociaciones se determinará durante el diseño lógico.

No se incorporará un sistema avanzado de gestión multimedia ni un catálogo independiente de imágenes.

#### 3.11.3. Archivos GPX de rutas

Cada ruta podrá disponer de cero o un archivo GPX asociado.

La existencia de un GPX será opcional y no condicionará la consulta general de la información de la ruta.

El archivo se asociará directamente con la ruta a la que corresponde.

La incorporación y sustitución de archivos GPX deberán respetar los permisos de gestión de las rutas.

No podrán incorporarse ni sustituirse archivos GPX cuando la ruta esté protegida por su asociación con una salida no finalizada que tenga reservas confirmadas.

#### 3.11.4. Protección de descargas GPX

La descarga de archivos GPX estará reservada a los usuarios que dispongan de una membresía activa y cumplan las condiciones de acceso al recurso.

La descarga podrá realizarse desde:

- La ficha de una ruta publicada.
- Una salida organizada accesible que utilice una ruta no publicada con un archivo GPX asociado.

La autorización deberá comprobarse en el backend.

Los archivos GPX no deberán quedar accesibles mediante direcciones públicas que permitan eludir esas comprobaciones.

La consulta pública de una ruta no concederá por sí sola permiso para descargar su archivo GPX.

CafeRacer no generará automáticamente archivos GPX.

#### 3.11.5. Almacenamiento y decisiones técnicas pendientes

La base de datos conservará las referencias y los metadatos necesarios para gestionar los archivos.

Se propone mantener los archivos físicos en un sistema de almacenamiento independiente de PostgreSQL.

**PENDIENTE:**

- Ubicación y mecanismo concreto de almacenamiento.
- Definición de los metadatos técnicos necesarios.
- Representación relacional de las asociaciones.
- Restricciones de imagen principal y orden de galerías.
- Validación de formatos y tamaños de archivo.
- Gestión técnica de sustituciones y archivos sin uso.
- Mecanismo de entrega segura de archivos GPX.

No se contemplan funcionalidades avanzadas de versionado de archivos, carpetas virtuales o gestión independiente de permisos multimedia.

**Trazabilidad:** R05, R06, R07, R08, R11, CU-15, CU-16, CU-17, CU-18, CU-19, CU-23, CU-27 y CU-28.

### 3.12. Relaciones y cardinalidades

**Estado:** MODELO CONCEPTUAL EN CONSOLIDACIÓN

Este apartado reúne las principales relaciones entre las entidades de CafeRacer.

Su finalidad es comprobar la coherencia global del modelo y preparar la elaboración del diagrama entidad-relación.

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

Las asignaciones por membresía deberán permitir identificar su periodo de cobertura.

La representación relacional deberá garantizar la titularidad exclusiva, la integridad de los saldos y la consistencia de las operaciones relacionadas.

#### 3.12.5. Rutas y puntos del recorrido

Una ruta podrá disponer de varios puntos ordenados que describan su recorrido.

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

Los eventos informativos no admitirán reservas.

Los eventos reservables, las salidas organizadas y los bloques de aparcamiento utilizarán el sistema común de reservas.

#### 3.12.7. Reservas

Cada reserva pertenecerá exactamente a un usuario registrado.

Un usuario podrá conservar varias reservas confirmadas o canceladas en su historial.

Cada reserva corresponderá exactamente a un recurso reservable: evento, salida organizada o bloque de aparcamiento.

Las tres relaciones posibles estarán sujetas a exclusividad total (XOR).

Cada recurso podrá tener cero o varias reservas asociadas.

Un usuario solamente podrá mantener una reserva confirmada sobre el mismo recurso.

Las reservas canceladas no consumirán capacidad.

Los eventos informativos no podrán tener reservas.

El establecimiento asociado deberá poder identificarse mediante el recurso correspondiente, considerando las necesidades de conservación histórica.

Las relaciones con los movimientos de créditos deberán permitir reconstruir el consumo y, cuando corresponda, la devolución.

La representación relacional de la exclusividad, la unicidad de reservas confirmadas y las referencias históricas se concretará en el diseño lógico.

#### 3.12.8. Merchandising y archivos

Los productos pertenecerán a un catálogo global, sin vinculación comercial individual con los establecimientos.

Cada producto publicado tendrá una categoría predefinida válida.

Los establecimientos, rutas, eventos, salidas organizadas y productos de merchandising podrán disponer de imágenes asociadas.

Las asociaciones de imágenes deberán conservar, cuando corresponda, la distinción entre imagen principal e imágenes adicionales.

Cada ruta podrá tener cero o un archivo GPX.

La entidad Archivo conservará la información técnica necesaria para identificar los recursos almacenados.

Las relaciones específicas con los contenidos deberán respetar las reglas de D05.

#### 3.12.9. Trazabilidad administrativa

Cada registro de operación identificará el origen de una operación administrativa relevante.

Cuando la operación sea realizada por un usuario, deberá poder identificarse su responsable.

Las operaciones automáticas deberán conservar la identificación del sistema como origen.

Cada registro identificará el tipo y el identificador del recurso principal afectado.

El registro común complementará los históricos funcionales sin duplicar innecesariamente su contenido.

La representación técnica de las referencias a diferentes recursos se determinará durante el diseño lógico.

#### 3.12.10. Relaciones confirmadas y diseño relacional pendiente

Las relaciones conceptuales entre usuarios, membresías, solicitudes y periodos, entre cuentas y movimientos de créditos, entre el origen, la responsabilidad administrativa y la publicación de rutas, entre reservas y movimientos de créditos, y entre archivos y contenidos están confirmadas en los apartados anteriores.

Permanecen pendientes para el diseño lógico:

- Representación relacional y restricciones de integridad entre usuario, membresía, solicitudes y periodos.
- Representación relacional de los atributos y restricciones de las cuentas de créditos y sus movimientos.
- Representación relacional del origen, la responsabilidad administrativa y la publicación de rutas.
- Implementación relacional de la exclusividad de las referencias de cada reserva.
- Representación relacional de los vínculos entre reservas y movimientos de créditos.
- Representación relacional de las asociaciones específicas entre archivos y contenidos.
- Decisión sobre el almacenamiento de los atributos derivados, cuando corresponda.

Las restricciones relativas a capacidad, plazos, solapamientos, permisos y concurrencia deberán trasladarse posteriormente al diseño lógico y a las reglas de negocio del backend.

No se crearán entidades o relaciones adicionales sin una justificación funcional documentada.

**Trazabilidad:** R01-R12, CU-01 a CU-29 y D01-D08.

### 3.13. Diagrama entidad-relación

El siguiente diagrama representa el modelo conceptual
unificado de CafeRacer, con sus entidades, relaciones
y cardinalidades.

![Modelo conceptual de datos de CafeRacer](diagrams/data-model/data-model.svg)

Las cardinalidades indicadas como `n/d` permanecen
pendientes de concreción durante el diseño lógico.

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
