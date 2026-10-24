# 05 · Modelo de datos

## Estado del documento

**Estado:** MODELOS CONCEPTUAL Y LÓGICO DOCUMENTADOS Y REVISADOS — DISEÑO FÍSICO E IMPLEMENTACIÓN PENDIENTES

Este documento recoge los modelos conceptual y lógico de datos de CafeRacer, documentados y revisados, y mantiene diferenciados los aspectos pendientes del diseño físico y de su futura implementación en PostgreSQL.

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

- Implementación de los roles administrativos definidos en users.
- Implementación de las claves y restricciones de asignación del apartado 4.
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

Las solicitudes admitirán las modalidades mensual, trimestral, semestral y anual.

La primera activación comienza al confirmar el administrador. La solicitud determina inicialmente el calendario: entre los días 1 y 15 el mes en curso cuenta como primero; desde el 16 se añade el tramo proporcional más todos los meses de la modalidad. Si cambia el mes pendiente, se conserva la solicitud y se exige nueva aceptación de las condiciones recalculadas; su fecha fija la nueva referencia, repitiendo el proceso ante otro cambio de mes.

Las modalidades tienen uno, tres, seis y doce meses, tarifas totales de 10,00 €, 27,00 €, 48,00 € y 84,00 €, y equivalentes mensuales de 10,00 €, 9,00 €, 8,00 € y 7,00 €, respectivamente. Los importes son informativos, sin pagos reales. Las reglas completas y los ejemplos se recogen en el apartado 1.3 de [contexto y alcance](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer).

Los periodos se expresan con fechas de inicio inclusivo y fin exclusivo, siempre el día 1, usando el calendario Europe/Madrid. El instante exacto de confirmación se conserva por separado. Los días facturables y de créditos parten de la confirmación, contando completo ese día y sin días anteriores. El importe proporcional utiliza el equivalente mensual y solo se redondea a dos decimales al final.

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

**PENDIENTE:**

- Implementación de las tablas definidas en el apartado 4.
- Implementación de las claves y restricciones documentadas en el apartado 4.
- Implementación de la relación definida entre solicitudes confirmadas y periodos generados.
- Implementación de la comparación de fechas de cobertura y confirmación, con los tipos y extremos ya definidos.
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

- Implementación de establishments, service_types y establishment_services conforme al apartado 4.
- Revisión física e implementación de los atributos definidos en el apartado 4.
- Implementación de la disponibilidad operativa del servicio concreto.
- Restricciones de integridad entre entidades.
- Datos concretos de los establecimientos ficticios.
- Implementación de las asociaciones de archivos definidas en D05 y en el apartado 4.

**Trazabilidad:** R02, R05, R09, R10, CU-01, CU-16 y CU-23.

### 3.5. Créditos

**Estado:** MODELO CONCEPTUAL CONSOLIDADO (D02) — MODELO LÓGICO EN EL APARTADO 4 — IMPLEMENTACIÓN PENDIENTE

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

- Implementación del XOR de titularidad definido en credit_accounts.
- Implementación de las claves y restricciones de integridad definidas en el apartado 4.
- Implementación de la actualización transaccional del saldo actual y del saldo resultante de cada movimiento.
- Formato del identificador común y garantía física de la pareja de transferencia.
- Mecanismos transaccionales y control de concurrencia.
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

Los mecanismos relacionales para garantizar estas restricciones se definirán durante el diseño lógico.

#### 3.6.9. Aspectos pendientes

- Implementación de routes conforme al apartado 4.
- Implementación de las claves y restricciones de integridad definidas en el apartado 4.
- Implementación de route_points y sus restricciones de coordenadas, orden y recorrido completo.
- Implementación de las referencias diferenciadas de origen y responsabilidad.
- Restricciones para impedir la reversión de la gestión central después de la primera publicación.
- Validaciones de publicación y retirada.
- Comprobaciones de protección mediante las relaciones con salidas organizadas y reservas confirmadas.
- Integración de los cambios administrativos con el registro común de trazabilidad.

No se contempla un sistema independiente de solicitudes de aprobación, modificación o retirada de rutas oficiales.

**Trazabilidad:** R02, R06, R08, R10, R12, CU-03, CU-15, CU-19 y CU-27.

### 3.7. Eventos, salidas organizadas y aparcamiento

**Estado:** MODELO CONCEPTUAL CONFIRMADO — MODELO LÓGICO EN EL APARTADO 4 — IMPLEMENTACIÓN PENDIENTE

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

#### 3.7.6. Aspectos pendientes de implementación

- Implementación de los atributos definidos en el apartado 4.
- Implementación de las cardinalidades y obligatoriedad confirmadas.
- Implementación de los estados y modalidades documentados.
- Mecanismos para garantizar las restricciones de capacidad y solapamiento temporal.
- Implementación de los vínculos definidos con el modelo común de reservas.
- Control de concurrencia y operaciones transaccionales.

**Trazabilidad:** R05, R07, R08, R09, R10, CU-04, CU-11, CU-12, CU-13, CU-17, CU-18 y CU-20.

### 3.8. Reservas

**Estado:** MODELO CONCEPTUAL CONFIRMADO (D01) — MODELO LÓGICO EN EL APARTADO 4 — IMPLEMENTACIÓN PENDIENTE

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

La identificación histórica se representa mediante la FK conservada rsv_est_historical_id definida en el apartado 4, validada al confirmar; su implementación permanece pendiente.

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

- Implementación de las tres FK excluyentes definidas en reservations.
- Implementación de las claves y restricciones de integridad definidas en el apartado 4.
- Implementación de la unicidad condicionada de reservas confirmadas.
- Control transaccional de capacidad y concurrencia.
- Implementación de las referencias definidas desde credit_movements.
- Implementación del origen de cancelación y responsable definidos en el apartado 4.
- Coordinación de cancelaciones múltiples y devoluciones.
- Implementación de consultas según los permisos.

**Trazabilidad:** R02, R03, R04, R07, R08, R09, R10, R12, CU-11, CU-12, CU-13, CU-14, CU-21 y CU-24.

### 3.9. Merchandising

**Estado:** MODELO CONCEPTUAL CONSOLIDADO — MODELO LÓGICO EN EL APARTADO 4 — IMPLEMENTACIÓN PENDIENTE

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

Las categorías se representan mediante mpr_category en el apartado 4; su codificación física permanece pendiente.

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

- Revisión física e implementación de los atributos de merchandise_products.
- Codificación física de los valores de categoría ya definidos.
- Representación de características descriptivas.
- Precisión física del tipo decimal de precios, con dos decimales.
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

- Implementación de operation_records conforme al apartado 4.
- Implementación de las claves y restricciones documentadas en el apartado 4.
- Implementación de las referencias al responsable y la distinción de sistema definidas en el apartado 4.
- Implementación de las FK específicas y su XOR, con el cargo al establecimiento como principal de la transferencia promocional.
- Estructura de los datos de cambios relevantes.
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
- Implementación de las cinco asociaciones específicas definidas en el apartado 4.
- Implementación de la unicidad de principal, archivo y posición por contenido.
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

La representación de la exclusividad, la unicidad de reservas confirmadas y las referencias históricas se define en el apartado 4; sus mecanismos físicos e implementación permanecen pendientes.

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

El apartado 4 define su transformación en las 23 tablas, las claves, atributos, tipos y restricciones. Permanecen pendientes los detalles técnicos expresamente señalados, especialmente formatos físicos de algunos atributos, seguridad e implementación de los mecanismos de concurrencia e integridad ya definidos. Los tipos temporales, extremos de membresía, coordenadas y reglas de imágenes ya están definidos.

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

**Estado:** DEFINICIÓN LÓGICA CONSOLIDADA — IMPLEMENTACIÓN PENDIENTE

La base acordada comprende 18 tablas principales y cinco tablas asociativas de imágenes, para un total inicial de 23 tablas. Se mantienen D01–D08 y las decisiones lógicas confirmadas: cuentas y reservas comunes con titularidad o recurso excluyentes, saldo almacenado, movimientos inmutables, referencias de créditos desde los movimientos, imágenes mediante asociaciones específicas y GPX opcional desde la ruta.

El inventario, nombres de tablas, prefijos, claves primarias y decisiones funcionales recogidas están confirmados. Los tipos y representaciones de atributos no fijados expresamente se documentan como propuesta lógica para revisión, sin introducir límites funcionales nuevos. Los detalles aún no resueltos se señalan como **PENDIENTE**. No existe implementación, SQL ni migraciones de este esquema.

### 4.1. Transformación de entidades en tablas

Las 23 tablas utilizan una PK propia BIGINT GENERATED ALWAYS AS IDENTITY. Los nombres son ingleses, plurales y snake_case; todas las columnas llevan el prefijo único de tres letras de su tabla, también las PK y FK. Las FK incorporan el prefijo del destino y, si hay varias referencias al mismo destino, un calificador semántico. Las asociaciones de imágenes conservan además la unicidad contenido–archivo.

En «Carácter», **O** indica obligatoriedad, **C** obligatoriedad condicionada por la regla indicada, **Opcional** admite ausencia y **PENDIENTE** identifica una decisión que no queda cerrada. Los valores derivados se recogen en 4.5 y no se añaden como columnas persistentes por defecto. «FK» identifica una referencia a la clave primaria de otra tabla.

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

Los tipos de texto, enteros de capacidad y representaciones descriptivas no fijados por una decisión expresa son propuestas lógicas; longitudes, unidades aún no definidas y límites físicos se revisarán antes de implementar. DATE representa calendario; TIMESTAMPTZ representa instantes con referencia UTC. Las reglas de calendario y presentación usan Europe/Madrid.

#### 4.1.1. `users`

Representa la identidad, las credenciales y la asignación administrativa actual; corresponde a R01, R02 y D04.

| Campo o campos                                        | Tipo lógico                         | Carácter | Finalidad y relación                                                                                        |
| ----------------------------------------------------- | ----------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| `usr_id`                                              | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación estable de la cuenta                                                                         |
| `usr_name`, `usr_last_name`, `usr_phone`, `usr_email` | TEXT                                | O        | Datos exigidos en el registro; el correo identifica una única cuenta                                        |
| `usr_password_hash`                                   | TEXT                                | O        | Representación segura de la contraseña; algoritmo pendiente del diseño de seguridad                         |
| `usr_active`                                          | BOOLEAN                             | O        | Estado administrativo, independiente de membresía y rol                                                     |
| `usr_administrative_role`                             | TEXT                                | Opcional | Un único valor controlado: gestor de establecimiento o administrador general; ausencia para cuentas sin rol |
| `usr_est_managed_id`                                  | BIGINT                              | Opcional | FK → `establishments.est_id`; solamente puede informarse para un gestor                                     |

No se introduce una tabla de roles ni de asignaciones. No habrá unicidad sobre `usr_est_managed_id`, puesto que un local admite varios gestores. La normalización del correo y su comparación para garantizar unicidad permanecen **PENDIENTES**; la unicidad no debe limitarse a una comprobación previa en la aplicación.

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

La modalidad solamente podrá modificarse mientras la solicitud esté pendiente. Se impedirá más de una solicitud pendiente por usuario mediante unicidad condicionada. Un cambio de modalidad actualiza las condiciones y su aceptación. Si cambia el mes local, se conserva la solicitud y se recalculan las condiciones; la nueva aceptación fija su propia fecha de referencia y calendario. La confirmación exige versión aceptada coincidente y aceptación del mes vigente, comprobadas en la misma transacción. Las condiciones confirmadas se conservan históricamente y no se añaden estados de rechazo o cancelación. Los campos de versión e importes son la representación lógica propuesta de estas reglas, sin una tabla adicional.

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

| Campo o campos                                                                           | Tipo lógico                         | Carácter | Finalidad y relación                                                              |
| ---------------------------------------------------------------------------------------- | ----------------------------------- | -------- | --------------------------------------------------------------------------------- |
| `est_id`                                                                                 | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación estable del local                                                  |
| `est_trade_name`, `est_address`                                                          | TEXT                                | O        | Identificación, ubicación y estado administrativo                                 |
| `est_active`                                                                             | BOOLEAN                             | O        | Identificación, ubicación y estado administrativo                                 |
| `est_description`                                                                        | TEXT                                | Opcional | Información pública descriptiva                                                   |
| `est_latitude`, `est_longitude`                                                          | NUMERIC(9,6)                        | C        | Necesarias para búsqueda por proximidad; obligatoriedad para todo local pendiente |
| `est_opening_hours`, `est_contact_phone`, `est_contact_email`, `est_operational_notices` | TEXT                                | Opcional | Información operativa y de contacto; estructura de horarios pendiente             |

Las coordenadas serán coherentes entre sí y válidas cuando se informen. No se almacena la ubicación temporal del visitante ni se duplica el saldo promocional en esta tabla.

#### 4.1.6. `service_types`

Representa el catálogo común de tipos de servicio.

| Campo o campos | Tipo lógico                         | Carácter | Finalidad y relación                         |
| -------------- | ----------------------------------- | -------- | -------------------------------------------- |
| `stp_id`       | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación del tipo                      |
| `stp_name`     | TEXT                                | O        | Denominación controlada del tipo de servicio |

La composición inicial del catálogo y la eventual unicidad de su denominación permanecen **PENDIENTES**. No se incorpora un módulo independiente de administración de tipos.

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
| `cmv_reason_type`, `cmv_comment`                     | TEXT                                | C        | Obligatorios en ajustes administrativos; valores controlados de motivo pendientes                                                                                 |
| `cmv_origin`                                         | TEXT                                | O        | Identificación del origen, incluido el sistema en operaciones automáticas                                                                                         |
| `cmv_usr_responsible_id`                             | BIGINT                              | C        | FK → `users.usr_id`; responsable administrativo cuando proceda                                                                                                    |
| `cmv_rsv_id`                                         | BIGINT                              | C        | FK → `reservations.rsv_id`; obligatoria para consumos y devoluciones de reservas                                                                                  |
| `cmv_cmv_original_consumption_id`                    | BIGINT                              | C        | FK autorreferente → `credit_movements.cmv_id`; obligatoria para una devolución de reserva                                                                         |
| `cmv_transfer_operation_id`                          | TEXT                                | C        | Identificador común obligatorio de los dos movimientos de transferencia; no es FK. TEXT es propuesta de representación                                            |
| `cmv_mpe_id`                                         | BIGINT                              | C        | FK → `membership_periods.mpe_id`; obligatoria para cada abono por membresía, con selección determinista según 4.3.3; no limita la cobertura mensual a ese periodo |
| `cmv_allocation_month`                               | DATE                                | C        | Mes natural de asignación, representado por su primer día; obligatorio en asignaciones por membresía                                                              |
| `cmv_balance_after`                                  | INTEGER                             | O        | Saldo no negativo de la cuenta tras el movimiento; instantánea histórica inmutable                                                                                |

Las operaciones siguen siendo asignación por membresía, incremento o reducción administrativa, transferencia promocional, consumo y devolución. Se propone separar tipo y sentido y validar su coherencia. Los campos de enlace solamente se informarán en los tipos que correspondan; los comentarios podrán informarse en otras operaciones sin convertirse en un requisito nuevo.

Las reservas no almacenarán referencias inversas duplicadas a sus movimientos: consumo y devolución se recuperarán desde `credit_movements.cmv_rsv_id` y su tipo. La devolución conservará además el consumo original. La referencia común de transferencia agrupa dos movimientos sin otra tabla; su formato y restricciones se revisan en 4.3.

#### 4.1.10. `routes`

Representa el recorrido reutilizable y distingue origen y responsabilidad actual, conforme a R06 y D07.

| Campo o campos                                                                                   | Tipo lógico                         | Carácter | Finalidad y relación                                                                         |
| ------------------------------------------------------------------------------------------------ | ----------------------------------- | -------- | -------------------------------------------------------------------------------------------- |
| `rte_id`                                                                                         | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación estable de la ruta                                                            |
| `rte_name`, `rte_difficulty`, `rte_route_type`, `rte_publication_status`                         | TEXT                                | O        | Identificación y valores controlados del recorrido y su publicación                          |
| `rte_short_description`, `rte_full_description`, `rte_geographic_area`, `rte_estimated_duration` | TEXT                                | Opcional | Características informativas; obligatoriedad detallada pendiente de revisar con las columnas |
| `rte_approximate_distance`, `rte_offroad_percentage`                                             | NUMERIC                             | Opcional | Características informativas; obligatoriedad detallada pendiente de revisar con las columnas |
| `rte_est_origin_id`                                                                              | BIGINT                              | Opcional | FK → `establishments.est_id`; procedencia conservada                                         |
| `rte_est_responsible_id`                                                                         | BIGINT                              | Opcional | FK → `establishments.est_id`; ausencia para gestión central                                  |
| `rte_fil_gpx_id`                                                                                 | BIGINT                              | Opcional | FK → `files.fil_id`; un GPX como máximo por ruta                                             |

Un responsable local informado exige un origen no nulo y coincidente. La gestión central no requiere un local ficticio. No se impone unicidad sobre `rte_fil_gpx_id`: un mismo archivo GPX puede reutilizarse en varias rutas, manteniendo la autorización de cada descarga y la compatibilidad de tipo.

#### 4.1.11. `route_points`

Representa cada posición ordenada de una ruta y su función.

| Campo o campos                  | Tipo lógico                         | Carácter             | Finalidad y relación                                                                                               |
| ------------------------------- | ----------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `rpt_id`                        | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK               | Identificación del punto como registro independiente                                                               |
| `rpt_rte_id`                    | BIGINT                              | O                    | FK → `routes.rte_id`                                                                                               |
| `rpt_sort_order`                | INTEGER                             | O                    | Posición única en la ruta y función: salida, intermedio o llegada                                                  |
| `rpt_point_role`                | TEXT                                | O                    | Posición única en la ruta y función: salida, intermedio o llegada                                                  |
| `rpt_est_id`                    | BIGINT                              | Opcional             | FK → `establishments.est_id`; referencia geográfica a un local                                                     |
| `rpt_name`                      | TEXT                                | Opcional · propuesta | Denominación descriptiva del punto; no sustituye sus coordenadas                                                   |
| `rpt_latitude`, `rpt_longitude` | NUMERIC(9,6)                        | O                    | Coordenadas propias: latitud entre −90 y 90, longitud entre −180 y 180, incluso si existe establecimiento asociado |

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

El punto de encuentro se propone como información propia de la salida; no se crea una tabla de lugares. Las imágenes se resuelven mediante `organized_ride_images`.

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

| Campo o campos                           | Tipo lógico                         | Carácter      | Finalidad y relación                                                                            |
| ---------------------------------------- | ----------------------------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| `rsv_id`                                 | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK        | Identificación histórica de la reserva                                                          |
| `rsv_usr_id`                             | BIGINT                              | O             | FK → `users.usr_id`; único titular de la plaza                                                  |
| `rsv_evt_id`, `rsv_ord_id`, `rsv_pbl_id` | BIGINT                              | C             | FK a sus respectivas tablas; exactamente una informada mediante XOR obligatorio                 |
| `rsv_est_historical_id`                  | BIGINT                              | O · propuesta | FK → `establishments.est_id`; local asociado al recurso al confirmar                            |
| `rsv_confirmed_at`                       | TIMESTAMPTZ                         | O             | Confirmación, estado confirmada o cancelada y consumo histórico no negativo                     |
| `rsv_status`                             | TEXT                                | O             | Confirmación, estado confirmada o cancelada y consumo histórico no negativo                     |
| `rsv_credits_spent`                      | INTEGER                             | O             | Confirmación, estado confirmada o cancelada y consumo histórico no negativo                     |
| `rsv_cancelled_at`                       | TIMESTAMPTZ                         | C             | Obligatorios cuando está cancelada                                                              |
| `rsv_cancellation_origin`                | TEXT                                | C             | Obligatorios cuando está cancelada                                                              |
| `rsv_usr_cancelled_by_id`                | BIGINT                              | C             | FK → `users.usr_id` cuando la cancelación procede de un usuario; ausente para origen automático |
| `rsv_cancellation_reason`                | TEXT                                | Opcional      | Información complementaria; no se impone un comentario obligatorio nuevo                        |

El establecimiento histórico se propone como una FK conservada e inmutable, validada contra el recurso al confirmar. No se recalcula después desde el local actual del recurso ni se exige coincidencia permanente tras cambios posteriores válidos. No se añaden copias de nombre o dirección del local.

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

| Campo o campos                         | Tipo lógico                         | Carácter             | Finalidad y relación                                             |
| -------------------------------------- | ----------------------------------- | -------------------- | ---------------------------------------------------------------- |
| `fil_id`                               | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK               | Identificación estable del archivo                               |
| `fil_file_kind`, `fil_storage_locator` | TEXT                                | O · propuesta        | Distinción entre imagen y GPX y referencia al recurso almacenado |
| `fil_original_name`, `fil_mime_type`   | TEXT                                | O · propuesta        | Metadatos de identificación y validación                         |
| `fil_size_bytes`                       | BIGINT                              | O · propuesta        | Metadatos de identificación y validación                         |
| `fil_width`, `fil_height`              | INTEGER                             | Opcional · propuesta | Dimensiones de imágenes cuando sean necesarias                   |

Los metadatos definitivos, el formato del localizador, el almacenamiento y las validaciones permanecen **PENDIENTES**. El localizador no se interpreta como dirección pública de descarga GPX. No se duplica el archivo en sus asociaciones ni se presupone exclusividad para un contenido.

#### 4.1.18. `operation_records`

Conserva la trazabilidad administrativa común prevista en R12 y D08.

| Campo o campos                                                | Tipo lógico                         | Carácter | Finalidad y relación                                                  |
| ------------------------------------------------------------- | ----------------------------------- | -------- | --------------------------------------------------------------------- |
| `orc_id`                                                      | BIGINT GENERATED ALWAYS AS IDENTITY | O · PK   | Identificación inmutable del registro                                 |
| `orc_occurred_at`                                             | TIMESTAMPTZ                         | O        | Momento, operación y origen humano o automático                       |
| `orc_operation_type`, `orc_origin`                            | TEXT                                | O        | Momento, operación y origen humano o automático                       |
| `orc_usr_responsible_id`                                      | BIGINT                              | C        | FK → `users.usr_id`; obligatorio para origen humano                   |
| `orc_system_origin`                                           | TEXT                                | C        | Identificación obligatoria del sistema para origen automático         |
| `orc_usr_id`                                                  | BIGINT                              | C        | FK → `users.usr_id`; cuenta o rol como recurso principal              |
| `orc_mbr_id`                                                  | BIGINT                              | C        | FK → `memberships.mbr_id`; membresía como recurso principal           |
| `orc_est_id`                                                  | BIGINT                              | C        | FK → `establishments.est_id`; establecimiento como recurso principal  |
| `orc_rte_id`                                                  | BIGINT                              | C        | FK → `routes.rte_id`; ruta como recurso principal                     |
| `orc_evt_id`                                                  | BIGINT                              | C        | FK → `events.evt_id`; evento como recurso principal                   |
| `orc_ord_id`                                                  | BIGINT                              | C        | FK → `organized_rides.ord_id`; salida como recurso principal          |
| `orc_pbl_id`                                                  | BIGINT                              | C        | FK → `parking_blocks.pbl_id`; bloque como recurso principal           |
| `orc_mpr_id`                                                  | BIGINT                              | C        | FK → `merchandise_products.mpr_id`; producto como recurso principal   |
| `orc_change_summary`, `orc_previous_values`, `orc_new_values` | TEXT                                | C        | Información mínima necesaria del cambio; estructura técnica pendiente |
| `orc_rsv_id`                                                  | BIGINT                              | C        | FK → `reservations.rsv_id`; reserva como recurso principal            |
| `orc_cmv_id`                                                  | BIGINT                              | C        | FK → `credit_movements.cmv_id`; movimiento como recurso principal     |

Exactamente una de las diez FK de recurso principal estará informada, excluyendo de ese conjunto `orc_usr_responsible_id`. Cada recurso puede ser principal de cero o varios registros; cada registro apunta a un solo recurso. El tipo se deduce de la FK informada, sin identificador polimórfico ni tabla por tipo de operación. La confirmación o renovación se vincula a su membresía; la cuenta o rol a su usuario; la gestión de recursos a su entidad correspondiente. Cada operación administrativa completa que requiera auditoría genera un único registro transaccional, aunque afecte a varias entidades. Los demás cambios se reconstruyen desde sus relaciones e históricos. En una transferencia promocional, `orc_cmv_id` referencia el cargo al establecimiento; el abono al usuario se recupera por el identificador común `cmv_transfer_operation_id`. Los dos movimientos, ambos saldos y este único registro se confirman transaccionalmente, conservando exactamente una FK principal informada. Las reglas de principal de las demás operaciones se mantienen. Permanece pendiente el formato de representación de los cambios mínimos necesarios, sin duplicar históricos.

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

Se mantienen las claves alternativas únicas confirmadas: correo, usuario de una membresía, solicitud de origen de un periodo, titular de cuenta y pares contenido–archivo y contenido–posición. La unicidad condicionada se desarrolla en 4.4.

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

Las referencias a usuarios, establecimientos, solicitudes, periodos, recursos y movimientos deberán conservar los históricos. Desactivar, retirar o cancelar no provocará borrados en cascada de esos datos. Se impide el borrado físico que destruya históricos referenciados. Las acciones referenciales concretas y su posible comprobación diferida se detallarán en el diseño físico, conservando este principio.

La retirada o sustitución de imágenes y GPX mantendrá la integridad de asociaciones. Solo se permiten eliminaciones físicas auxiliares seguras y archivos sin ninguna referencia. Las cascadas se reservan a relaciones auxiliares justificadas; nunca eliminarán históricos funcionales. Quedan pendientes los detalles de limpieza de recursos físicos y acciones concretas por FK.

### 4.3. Relaciones y tablas asociativas

#### 4.3.1. Membresías y confirmación de solicitudes

Un usuario tendrá cero o una membresía y cero o varias solicitudes. Cada membresía existente tendrá uno o varios periodos. Cada periodo pertenecerá a una sola membresía y procederá de una sola solicitud confirmada. Una solicitud confirmada generará exactamente un periodo; mientras esté pendiente, no tendrá ninguno.

La confirmación comprobará el mismo titular en solicitud y membresía y conservará la modalidad aprobada. Crear la primera membresía, crear el periodo, actualizar la solicitud, asignar los créditos procedentes y registrar la trazabilidad requerida formará una operación consistente. La unicidad de la solicitud de origen garantiza como máximo un periodo; su existencia y la ausencia de membresías vacías necesitan comprobación coordinada.

#### 4.3.2. Titularidad de cuentas y relaciones entre movimientos

Las dos referencias opcionales de `credit_accounts` se someten a XOR obligatorio. Cada usuario y cada establecimiento tendrá exactamente una cuenta, pero cada cuenta pertenecerá a uno de esos titulares, nunca a ambos.

Una transferencia producirá exactamente dos movimientos: cargo al establecimiento y abono de igual cantidad al usuario. `cmv_transfer_operation_id` será común y podrá combinarse con el sentido para impedir dos cargos o dos abonos de la misma operación. La pareja completa, los tipos de titulares, la igualdad de cantidades, las dos actualizaciones de saldo y el registro obligatorio de auditoría se confirman en una misma transacción. Se genera exactamente un registro en `operation_records`, cuyo recurso principal es el movimiento de cargo al establecimiento mediante `orc_cmv_id`. El abono al usuario se identifica por el mismo `cmv_transfer_operation_id`. No se incorpora una tabla de transferencias ni se duplica la auditoría.

Las devoluciones de reservas referenciarán un consumo original y la misma reserva. La cantidad devuelta coincidirá con el consumo histórico y se abonará en la cuenta que soportó el cargo. Se impedirá más de una devolución por consumo y más de un consumo o devolución ordinarios por reserva. Se conservará al responsable cuando proceda, sin exigir que mantenga actualmente el rol con el que actuó.

#### 4.3.3. Asignaciones por membresía

Cada abono por membresía es un movimiento independiente en `credit_movements`, con `cmv_allocation_month` y `cmv_mpe_id` obligatorios. El mes se identifica mediante su primer día y la FK apunta a `membership_periods.mpe_id`, de la membresía del usuario titular de la cuenta personal. Cada asignación tiene exactamente un periodo asociado; un periodo puede asociarse a cero o varios abonos. En los movimientos de otros tipos esta referencia no se informa.

El periodo asociado se selecciona entre los periodos confirmados del usuario que aportan días de cobertura al mes: se toma el de mayor `mpe_start_date` y, a igualdad de inicio, el de menor `mpe_id`. Este criterio determinista identifica el periodo asociado al abono, pero no implica que toda la cobertura mensual proceda de él ni modifica el cálculo global.

La cobertura acreditable se obtiene de la unión de las intersecciones de todos los periodos confirmados del usuario con el mes natural, respetando inicio inclusivo y fin exclusivo. Cada día cubierto se cuenta una sola vez. No se almacenan columnas independientes de cobertura por movimiento: esta se deduce de esos periodos.

El total del mes se calcula como 1.200 créditos multiplicados por los días de esa unión y divididos entre los días naturales del mes. Se redondea una sola vez al entero más cercano, con los medios hacia arriba. Se resta la suma de los abonos por membresía ya registrados para ese usuario y mes, con independencia del periodo asociado a cada movimiento y del saldo que quede disponible. Solo se registra un nuevo abono si la diferencia es positiva; consumos, transferencias y ajustes de otros tipos no forman parte de esa suma.

El diseño exige una transacción que adquiera el bloqueo de la cuenta personal antes de consultar la cobertura y el acumulado, calcule la diferencia y, cuando proceda, registre el movimiento con su saldo resultante y actualice el saldo. Los procesos concurrentes y los reintentos deben volver a consultar el acumulado confirmado tras adquirir el bloqueo: el primer abono incrementa el acumulado y un reintento sin nueva cobertura obtiene diferencia cero. Las confirmaciones de periodos que puedan generar asignaciones participan en esta coordinación sobre la misma cuenta. La implementación deberá garantizar lecturas coherentes con ese orden y mantener el bloqueo hasta confirmar o revertir la transacción.

No se introduce una tabla de asignaciones ni unicidad por usuario–mes o periodo–mes: un usuario puede recibir varios abonos legítimos del mismo mes al ampliarse su cobertura. El mecanismo anterior define la prevención de duplicados sin impedir esas diferencias válidas; su implementación permanece pendiente.

#### 4.3.4. Reservas, recursos y establecimiento histórico

Cada reserva tendrá un usuario y exactamente una de sus tres FK de recurso informada. Cada recurso admitirá cero o varias reservas históricas, salvo eventos informativos, que no admitirán ninguna. La exclusividad por usuario y recurso se aplicará solo a las confirmadas.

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

| Asociación                                      | Concreción disponible                                                                                                                                       | Estado                                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Reserva–movimientos                             | FK desde cada consumo o devolución a una reserva; por reserva, cero o un consumo y cero o una devolución, obligatorios cuando proceda                       | Regla confirmada; columnas y mecanismos propuestos                                        |
| Devolución–consumo                              | Cada devolución se vincula a un consumo; un consumo admite como máximo una devolución ordinaria                                                             | Regla confirmada                                                                          |
| Transferencia                                   | Pareja de cargo y abono por operación, sin otra tabla                                                                                                       | Confirmado; formato de referencia pendiente                                               |
| Periodo–asignaciones                            | Un periodo asociado por abono de membresía; cero o varios abonos por periodo. Cobertura acumulada por usuario y mes, con selección determinista del periodo | Confirmado; FK obligatoria en asignaciones, sin unicidad que impida varios abonos válidos |
| Contenido–asociación de imagen                  | Cero o varias asociaciones por contenido; cada asociación tiene un contenido y un archivo                                                                   | Confirmado                                                                                |
| Archivo–contenidos o rutas con GPX              | Un archivo puede participar en cero o varios contenidos; cada ruta tiene cero o un GPX                                                                      | Reutilización confirmada                                                                  |
| Usuario–movimientos o registros con responsable | Se identifica al responsable cuando procede y uno en cada registro humano; se propone FK sin unicidad sobre usuario                                         | Participación humana definida; representación propuesta                                   |
| Registro–recurso principal                      | Exactamente un recurso por registro; cada recurso admite cero o varios registros                                                                            | Confirmado, mediante FK específicas y XOR                                                 |

Se mantienen exactamente las 23 tablas. Las decisiones confirmadas no requieren nuevas entidades de pagos, transferencias, auditoría por tipo ni lugares. Cualquier necesidad adicional se informará como incidencia antes de cambiar el catálogo.

### 4.4. Restricciones de integridad

#### 4.4.1. Restricciones declarativas sobre filas y referencias

| Ámbito                  | Restricción prevista                                                                                                                                                                             | Mecanismo y límite                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Identidad               | PK única y no nula; FK válida cuando se informa                                                                                                                                                  | PK, FK y `NOT NULL` según obligatoriedad aprobada                                                      |
| Usuario                 | Correo único; rol opcional controlado; asignación informada exige gestor                                                                                                                         | Unicidad y `CHECK` de la fila; comparación del correo pendiente                                        |
| Membresía               | Una por usuario, un periodo por solicitud confirmada, modalidades y tarifas coherentes; inicio inclusivo anterior al fin exclusivo, siempre el día 1                                             | Unicidad, FK, validaciones de fechas y valores controlados; aceptación vigente al confirmar            |
| Cuenta                  | Exactamente un titular, saldo no negativo y como máximo una cuenta por titular                                                                                                                   | `CHECK` de XOR y saldo; unicidad separada de ambas FK                                                  |
| Movimiento              | Cantidad entera positiva, saldo resultante entero no negativo, sentido coherente, referencias y comentario obligatorios cuando proceda; periodo y mes obligatorios para asignación por membresía | `CHECK`, FK y nulabilidad condicionada; titularidad del periodo y cálculo acumulado entre filas aparte |
| Recursos                | Capacidades positivas, costes no negativos, fin posterior al inicio y datos de reserva según modalidad                                                                                           | `CHECK`, `NOT NULL` o condiciones explícitas según el caso                                             |
| Reserva                 | Exactamente una FK de recurso; consumo no negativo; estado y cancelación coherentes                                                                                                              | `CHECK` y FK; verificar evento reservable exige otra tabla                                             |
| Ruta                    | Dificultad y tipo válidos; offroad entre 0 y 100 si se informa; responsable local exige origen no nulo e igual                                                                                   | Restricciones de la fila; transiciones y protección aparte                                             |
| Puntos                  | Función válida, coordenadas propias obligatorias con rango válido y orden único por ruta                                                                                                         | NOT NULL, validaciones de rango y unicidad ruta–orden; sin unicidad de coordenadas ni establecimiento  |
| Producto                | Categoría válida, precio correcto si se informa y datos propios obligatorios al publicar                                                                                                         | Restricciones de la fila; imagen principal en otra tabla                                               |
| Archivos y asociaciones | FK válidas, asociación no duplicada, tamaño no negativo y dimensiones positivas si se informan; orden válido                                                                                     | PK propia, unicidad de pares y de posición; compatibilidad de archivo aparte                           |
| Trazabilidad            | Usuario para origen humano o sistema para automático; recurso principal identificado                                                                                                             | FK específicas, XOR del recurso principal y distinción explícita de responsable u origen automático    |

Un `CHECK` con resultado nulo no sustituye a `NOT NULL`. Los XOR exigirán exactamente una referencia no nula y las condiciones comprobarán presencia explícita. No se usará un `CHECK` que consulte otras filas para simular garantías entre tablas, conforme a la [documentación de restricciones de PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html).

#### 4.4.2. Unicidad condicionada y ausencia de solapamientos

| Regla                                              | Propuesta de garantía                                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Una solicitud pendiente por usuario                | Índice único parcial sobre usuario para solicitudes pendientes                             |
| Una reserva confirmada por usuario y evento        | Índice único parcial sobre usuario y evento para confirmadas con esa FK informada          |
| Una reserva confirmada por usuario y salida        | Índice único parcial equivalente sobre usuario y salida                                    |
| Una reserva confirmada por usuario y bloque        | Índice único parcial equivalente sobre usuario y bloque                                    |
| Un consumo y una devolución ordinarios por reserva | Unicidad condicionada por reserva y tipo; una devolución tampoco repetirá consumo original |
| Como máximo una imagen principal por contenido     | Índice único parcial sobre FK del contenido cuando el indicador de principal sea verdadero |
| Como máximo una salida y una llegada por ruta      | Unicidad parcial por ruta para cada función extrema                                        |
| Orden de galería                                   | Unicidad por contenido y posición, incluida la principal                                   |
| Periodos sin solapamiento por membresía            | Posible exclusión sobre membresía e intervalo de vigencia                                  |
| Bloques no cancelados sin solapamiento por local   | Posible exclusión condicionada por establecimiento e intervalo                             |

Los [índices únicos parciales](https://www.postgresql.org/docs/current/indexes-partial.html) impiden duplicidades en el subconjunto definido. No garantizan existencia obligatoria ni aforo.

Las [restricciones de exclusión sobre intervalos](https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT) permiten expresar ausencia de solapamiento. Su adopción, operadores y posibles extensiones siguen **PENDIENTES**. Los periodos de membresía ya usan DATE e intervalo de inicio inclusivo y fin exclusivo; los instantes de actividades y bloques usan TIMESTAMPTZ, sin extrapolarles reglas de cierre de membresía. Periodos y bloques consecutivos deberán coexistir conforme a sus reglas; una consulta previa aislada no garantiza esto frente a concurrencia.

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

El bloqueo de cuenta y la consulta del acumulado de asignaciones están confirmados en 4.3.3. **PENDIENTE DE IMPLEMENTACIÓN:** materialización de ese bloqueo y de la visibilidad de las lecturas; protocolo concreto para las demás operaciones de cuentas y recursos, orden de adquisición coherente y tratamiento de reintentos, con aislamiento y corrección comprobados. Al crear intervalos sin fila previa que bloquear, como dos bloques nuevos, habrá que coordinarse sobre el establecimiento o usar una restricción que impida solapamiento. La [documentación de bloqueos de PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html) describe mecanismos disponibles; aquí no se fija el protocolo.

La autorización se comprobará en el backend: identidad, estado de cuenta, rol, local asignado, acceso al recurso y membresía cuando proceda. Una FK válida no acredita permisos. La vigencia se evaluará al confirmar y su expiración posterior no invalidará reservas exclusivas confirmadas. Las comprobaciones sensibles a concurrencia conservarán su validez hasta completar la operación.

#### 4.4.5. Decisiones pendientes, por prioridad

| Prioridad | Detalle técnico pendiente                                                                                                                                            |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1         | Implementación y pruebas del bloqueo de cuenta y de las lecturas del acumulado; granularidad, selección del periodo y prevención de duplicados ya definidas en 4.3.3 |
| 2         | Comparación del correo, longitudes y codificación física de dominios y datos de configuración de los catálogos previstos; formato de horarios y duración informativa |
| 3         | Formato del identificador común de transferencia y garantía física de la pareja; saldo resultante y ejecución transaccional ya confirmados                           |
| 4         | Metadatos y localización de archivos, sustituciones y limpieza física; reutilización, principal, posición y protección de referenciados ya confirmadas               |
| 5         | Formato físico y minimización de los datos de cambios; recurso principal de transferencias, FK específicas, XOR y auditoría única ya definidos                       |
| 6         | Implementación y pruebas de las transiciones irreversibles de gestión de rutas y su auditoría, sin marcador adicional de primera publicación                         |
| 7         | Protocolo de bloqueo, exclusión temporal, disparadores, comprobaciones diferidas y acciones referenciales concretas, respetando conservación histórica               |

Autenticación y sesiones continúan pendientes del diseño de seguridad. No se deduce una tabla de sesiones ni se modifica el catálogo de 23 tablas.

### 4.5. Normalización y control de redundancias

Se propone una estructura orientada a tercera forma normal, pendiente de validación formal tras aprobar columnas y dependencias definitivas. Cada fila representa una entidad o asociación identificable. Los datos de usuario, establecimiento, tipo, recurso y archivo se conservan en su tabla y se referencian mediante claves.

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

### 4.6. Diagrama de la base de datos

**Estado:** DIAGRAMA LÓGICO ELABORADO Y REVISADO — DISEÑO FÍSICO E IMPLEMENTACIÓN PENDIENTES

El siguiente diagrama representa el modelo lógico-relacional actual de CafeRacer: 23 tablas, 206 atributos y 51 referencias mediante claves foráneas, de las cuales 50 corresponden a relaciones confirmadas y una a la referencia histórica provisional de reservas.

![Diagrama lógico-relacional de la base de datos de CafeRacer](diagrams/data-model/database-schema.svg)

Fuente editable: [database-schema.drawio](diagrams/data-model/database-schema.drawio).

La representación conserva los nombres y tipos lógicos del apartado 4.1, con indicadores `PK` y `FK` y una fila por atributo. Las PK identity se muestran como `BIGINT` por concisión; su definición completa se mantiene en 4.1. La obligatoriedad y las restricciones detalladas se consultan en 4.1–4.4.

La marca `†` identifica los atributos señalados expresamente como propuesta en 4.1. La FK `reservations.rsv_est_historical_id` hacia `establishments.est_id` conserva su carácter provisional y se distingue mediante una línea discontinua. Los restantes aspectos técnicos pendientes mantienen su identificación en el texto.

Se ha revisado la correspondencia documental y gráfica del diagrama, incluidas sus cardinalidades y la coherencia cromática con el modelo conceptual. Esta revisión del diseño lógico no constituye una implementación ni una validación de una base de datos real. El diseño físico, la implementación de los mecanismos de integridad y concurrencia, el SQL y las pruebas de la aplicación continúan pendientes conforme a 4.4.5 y al apartado 5.

---

## 5. Diseño físico en PostgreSQL

**Estado:** PENDIENTE

### 5.1. Definición de tablas y columnas

PENDIENTE.

### 5.2. Tipos de datos

Los tipos lógicos se documentan en 4.1. Están confirmados BIGINT GENERATED ALWAYS AS IDENTITY para PK, DATE para calendario, TIMESTAMPTZ para instantes y NUMERIC(9,6) para coordenadas de puntos. Se conserva referencia UTC y calendario Europe/Madrid. Quedan pendientes las precisiones, longitudes y decisiones físicas no cerradas; no se genera DDL.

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

D01–D08 se mantienen. Su transformación lógica y las concreciones confirmadas sobre calendario, tarifas, créditos, nomenclatura, archivos, auditoría e integridad se recogen en el apartado 4; únicamente siguen pendientes los detalles expresamente señalados. No se consideran implementadas.

---

## 9. Aspectos pendientes y evolución

**Estado:** ABIERTO

Las decisiones de modelado pendientes se resolverán progresivamente, manteniendo la coherencia con los requisitos, permisos y casos de uso existentes.

Los valores de configuración y datos de demostración todavía no determinados se completarán cuando resulten necesarios para el diseño físico o las pruebas.

Cualquier modificación que afecte a decisiones funcionales ya establecidas deberá contrastarse con los documentos anteriores y reflejarse en ellos cuando corresponda.

No se considerarán implementadas ni probadas las estructuras descritas hasta que exista código y evidencia de las verificaciones correspondientes.
