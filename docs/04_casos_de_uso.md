# 04 · Casos de uso

## Estado del documento

**Estado:** INVENTARIO VALIDADO DE 29 CASOS DE USO — FICHAS Y DIAGRAMAS DOCUMENTADOS — IMPLEMENTACIÓN Y VERIFICACIÓN LOCAL SEGÚN EL ALCANCE DE CADA FICHA

Este documento identifica y describe los casos de uso de CafeRacer, estableciendo las principales interacciones entre los actores y la aplicación.

Su finalidad es servir como referencia funcional durante el diseño, la implementación y las pruebas, así como proporcionar una base contrastada para elaborar los diagramas y el apartado correspondiente de la memoria académica del TFG.

Las fichas conservan los resultados específicos de cada recorrido y distinguen los escenarios previstos de los ejecutados. El [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) consolida la regresión local y la revisión visual, con comprobaciones productivas de alcance limitado.

---

## 1. Documentación de referencia

La identificación y especificación de los casos de uso parte de los siguientes documentos:

- `01_contexto_y_alcance.md`: contexto, objetivos, funcionalidades y límites del proyecto.
- `02_actores_y_permisos.md`: actores funcionales, permisos y restricciones de acceso.
- `03_requisitos_rftp.md`: requisitos, funciones, tareas y pruebas previstas.
- Anteproyecto de CafeRacer: línea base inicial presentada al tutor.
- Esqueleto oficial de la memoria del TFG: referencia para la estructura de las especificaciones y diagramas.
- Criterios de evaluación del TFG: referencia para el nivel de detalle y la presentación de la solución.

Las decisiones confirmadas en la documentación estable prevalecen sobre los planteamientos iniciales del anteproyecto cuando exista una evolución documentada.

Los casos de uso no incorporarán nuevas funcionalidades ni ampliarán el alcance establecido en los requisitos.

---

## 2. Criterios de identificación y documentación

### 2.1 Definición de caso de uso

Un caso de uso representa una interacción relevante entre uno o varios actores y CafeRacer para alcanzar un objetivo funcional.

Su identificación se basa en las capacidades confirmadas del sistema y en las acciones que los actores pueden realizar conforme a sus permisos.

No se establecerá una correspondencia automática entre cada función, tarea o prueba del RFTP y un caso de uso independiente.

Las validaciones internas, comprobaciones de permisos, operaciones de persistencia y otros mecanismos técnicos se describirán dentro de los casos de uso correspondientes cuando resulte necesario.

### 2.2 Granularidad

Se utilizará una granularidad intermedia, adecuada a la complejidad y alcance del TFG.

Los casos de uso representarán objetivos funcionales relevantes de los actores. No se documentará cada operación técnica o función del RFTP como un caso independiente.

Podrán agruparse operaciones relacionadas cuando compartan un objetivo funcional, un ámbito de actuación y unas condiciones de acceso compatibles. Sus particularidades se recogerán mediante flujos alternativos, variantes y reglas de negocio.

Se mantendrán casos independientes cuando existan diferencias significativas en el objetivo perseguido, los permisos necesarios o las consecuencias funcionales de la operación.

Se aplicarán especialmente los siguientes criterios:

- Las reservas de eventos, salidas organizadas y aparcamiento se documentarán por separado debido a sus diferentes condiciones de acceso y reglas específicas.
- La consulta y cancelación de reservas propias formarán parte de un mismo caso de gestión, conservando los plazos y condiciones de cancelación.
- La gestión de eventos, salidas organizadas y bloques de aparcamiento incluirá su cancelación completa mediante flujos diferenciados, con las consecuencias correspondientes sobre reservas, créditos e historial.
- La gestión local de rutas y su publicación oficial se documentarán de forma independiente, debido a las diferencias de permisos y a la transferencia permanente de responsabilidad que produce la primera publicación.
- La consulta de reservas y participantes del establecimiento incluirá la cancelación administrativa de reservas individuales, respetando los permisos y restricciones establecidos.
- Las operaciones internas de validación, persistencia, autorización, consumo y devolución de créditos y trazabilidad se integrarán en los casos correspondientes.

La agrupación documental no supondrá la eliminación de funcionalidades, reglas de negocio ni pruebas previstas en el RFTP.

### 2.3 Identificación y trazabilidad

Cada caso de uso utilizará un identificador con el formato `CU-XX`.

La numeración será correlativa y permanecerá estable durante el desarrollo, salvo que una revisión funcional justificada requiera reorganizar el inventario.

Cada caso mantendrá referencias a los requisitos o funciones RFTP que justifican su existencia.

Una misma función RFTP podrá participar en varios casos de uso y un caso de uso podrá depender de varias funciones.

La trazabilidad con tareas, pruebas, código y commits se completará progresivamente a medida que avance la implementación.

### 2.4 Operaciones transversales

Los siguientes comportamientos se integrarán en los casos de uso correspondientes, sin generar necesariamente casos independientes:

- autenticación y autorización;
- comprobación del estado de la cuenta;
- validación de membresía activa;
- verificación de permisos administrativos y del establecimiento asignado;
- comprobación de disponibilidad y capacidad;
- consumo y devolución de créditos;
- protección de operaciones simultáneas;
- conservación del historial;
- registro de trazabilidad.

Las operaciones automáticas sin interacción directa de un actor se documentarán dentro de los requisitos y comportamientos funcionales que las originan.

### 2.5 Diseño documental y evidencia de implementación

Las especificaciones podrán identificar entidades conceptuales y recursos implicados cuando estén definidos funcionalmente.

Las tablas y campos están definidos en el [modelo de datos](05_modelo_de_datos.md), y las responsabilidades y tecnologías generales, en [arquitectura](06_arquitectura.md). No se duplican aquí esos inventarios.

El diseño general de las interfaces, la navegación y los componentes de diseño está definido en [navegación e interfaces](07_navegacion_e_interfaces.md), con una colección visual representativa que no sustituye al inventario completo. Los [contratos de API](09_contratos_api.md) están definidos documentalmente en API-B01–API-B12 y revisados transversalmente en API-B13. Las fichas remiten a estas fuentes para el diseño. El [seguimiento de implementación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) recoge las evidencias de ejecución y las limitaciones por entorno.

---

## 3. Actores del sistema

CafeRacer contempla cinco actores funcionales principales.

| Actor                      | Descripción                                                                                                 |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Visitante                  | Persona que consulta los contenidos públicos sin autenticarse.                                              |
| Usuario registrado         | Persona con una cuenta activa que puede utilizar los servicios generales privados y el sistema de créditos. |
| Socio con membresía activa | Usuario registrado que dispone adicionalmente de los beneficios exclusivos de una membresía vigente.        |
| Gestor de establecimiento  | Usuario autorizado para administrar determinados recursos del establecimiento que tiene asignado.           |
| Administrador general      | Usuario autorizado para administrar globalmente los establecimientos y recursos de CafeRacer.               |

### 3.1 Relación entre actores

El usuario registrado conserva las capacidades públicas disponibles para el visitante.

El socio con membresía activa dispone de las capacidades de un usuario registrado y de las ventajas adicionales establecidas para su membresía.

Los roles de gestor de establecimiento y administrador general son independientes del estado de la membresía.

Un usuario con un rol administrativo no adquiere automáticamente beneficios exclusivos para socios. Podrá utilizarlos cuando disponga también de una membresía activa.

Los gestores y administradores podrán utilizar las funcionalidades generales de su propia cuenta de acuerdo con estas mismas reglas.

### 3.2 Actores externos

No se identifica inicialmente ningún servicio externo obligatorio que deba incorporarse como actor independiente al inventario.

La funcionalidad de localización del establecimiento más cercano utilizará la geolocalización proporcionada por el navegador, previa autorización del usuario.

La representación del apartado 6 no introduce servicios externos para esta funcionalidad de geolocalización del navegador.

---

## 4. Inventario general de casos de uso

El inventario revisado comprende **29 casos de uso**, agrupados por ámbito funcional y actor principal.

Este inventario procede de la revisión de los 37 casos inicialmente identificados. Se han agrupado las operaciones que comparten un objetivo funcional, conservando la cobertura de los requisitos y las reglas de negocio establecidas.

Los requisitos indicados representan las relaciones principales con el RFTP. Las dependencias transversales adicionales se recogen en la especificación de cada caso.

### 4.1 Área pública

**Actor principal:** visitante.

Estas funcionalidades también estarán disponibles para los demás perfiles, conforme a las reglas generales de acceso.

| ID    | Caso de uso                                               | RFTP relacionado |
| ----- | --------------------------------------------------------- | ---------------- |
| CU-01 | Consultar información de la franquicia y establecimientos | R05F01, R05F02   |
| CU-02 | Localizar el establecimiento más cercano                  | R05F06           |
| CU-03 | Consultar catálogo y fichas de rutas                      | R06F02           |
| CU-04 | Consultar eventos y salidas organizadas                   | R07F02, R08F02   |
| CU-05 | Consultar catálogo de merchandising                       | R11F04           |
| CU-06 | Registrarse en CafeRacer                                  | R01F01           |

### 4.2 Cuenta de usuario, membresía y reservas

**Actores principales:** usuario registrado y socio con membresía activa.

La gestión de la sesión también contempla el acceso inicial a la aplicación mediante autenticación. Los gestores y administradores utilizarán las funcionalidades generales de su propia cuenta conforme a sus permisos.

Las funcionalidades exclusivas para socios requerirán una membresía activa cuando así lo establezcan sus requisitos.

| ID    | Caso de uso                                 | RFTP relacionado       |
| ----- | ------------------------------------------- | ---------------------- |
| CU-07 | Gestionar la sesión de usuario              | R02F01, R02F02         |
| CU-08 | Consultar y modificar el perfil propio      | R01F02, R01F03, R01F04 |
| CU-09 | Solicitar o renovar una membresía           | R03F01, R03F03, R03F04 |
| CU-10 | Consultar saldo e historial de créditos     | R04F01                 |
| CU-11 | Reservar una plaza en un evento             | R07F02, R10F02         |
| CU-12 | Reservar una plaza en una salida organizada | R08F02, R10F02         |
| CU-13 | Reservar una plaza de aparcamiento          | R09F02, R10F02         |
| CU-14 | Consultar y cancelar reservas propias       | R10F03, R10F04         |
| CU-15 | Descargar un archivo GPX                    | R06F05                 |

Los casos CU-11, CU-12 y CU-13 se mantienen diferenciados debido a las condiciones específicas de participación, membresía y disponibilidad de cada servicio.

CU-14 incluirá la cancelación voluntaria y las devoluciones de créditos correspondientes, respetando los límites temporales previstos para cada tipo de reserva.

### 4.3 Gestión de establecimientos

**Actores principales:** gestor de establecimiento y administrador general.

El gestor únicamente podrá actuar sobre los recursos pertenecientes a su establecimiento asignado.

El administrador general podrá ejecutar las operaciones de gestión correspondientes sobre cualquier establecimiento, respetando las restricciones funcionales de cada recurso.

| ID    | Caso de uso                                            | RFTP relacionado       |
| ----- | ------------------------------------------------------ | ---------------------- |
| CU-16 | Gestionar información operativa del establecimiento    | R05F04                 |
| CU-17 | Gestionar eventos del establecimiento                  | R07F03, R07F04, R07F05 |
| CU-18 | Gestionar salidas organizadas                          | R08F03, R08F04, R08F05 |
| CU-19 | Crear y gestionar rutas del establecimiento            | R06F03, R06F05         |
| CU-20 | Gestionar bloques de aparcamiento                      | R09F03, R09F04, R09F05 |
| CU-21 | Gestionar reservas y participantes del establecimiento | R10F03, R10F04         |
| CU-22 | Gestionar créditos promocionales del establecimiento   | R04F01, R04F05         |

Los casos CU-17, CU-18 y CU-20 incluirán las operaciones de creación, modificación y gestión de los recursos correspondientes, así como su cancelación completa cuando proceda.

Las cancelaciones completas se describirán mediante flujos específicos que contemplen la anulación de las reservas asociadas, la devolución de créditos efectivamente consumidos y la conservación del historial.

CU-19 comprenderá la creación y gestión de rutas mientras permanezcan bajo responsabilidad del establecimiento. La publicación en el catálogo oficial y la posterior gestión central corresponderán exclusivamente al administrador general.

CU-21 distinguirá la consulta de reservas y participantes de la cancelación administrativa de una reserva individual, aplicando las restricciones de acceso y los límites temporales correspondientes.

CU-22 comprenderá la consulta del saldo promocional del establecimiento y la transferencia autorizada de créditos promocionales a usuarios.

### 4.4 Administración general

**Actor principal:** administrador general.

Estos casos recogen las capacidades específicas de administración central y no duplican las operaciones de gestión local que también puede realizar el administrador.

| ID    | Caso de uso                                        | RFTP relacionado |
| ----- | -------------------------------------------------- | ---------------- |
| CU-23 | Administrar establecimientos                       | R05F03, R05F05   |
| CU-24 | Administrar cuentas y roles de usuario             | R01F05, R02F04   |
| CU-25 | Confirmar activaciones y renovaciones de membresía | R03F02, R03F03   |
| CU-26 | Realizar ajustes administrativos de créditos       | R04F03, R04F04   |
| CU-27 | Administrar rutas y su publicación oficial         | R06F04, R06F05   |
| CU-28 | Gestionar el catálogo global de merchandising      | R11F02, R11F03   |
| CU-29 | Consultar el registro de trazabilidad              | R12F03           |

CU-24 agrupará la administración del estado de las cuentas y la asignación de roles y gestores, diferenciando ambas operaciones mediante sus respectivos flujos.

CU-27 incluirá la publicación y retirada de rutas del catálogo oficial. La primera publicación de una ruta supondrá su transferencia permanente a la gestión central, conforme a las reglas establecidas en R06.

Los requisitos transversales de autenticación, autorización, membresía, integridad, créditos y trazabilidad se aplicarán dentro de los casos correspondientes, aunque no dispongan de un caso de uso independiente.

---

## 5. Especificación detallada de casos de uso

**Estado:** CU-01 A CU-29 DOCUMENTADOS — LAS FICHAS IDENTIFICAN LOS INCREMENTOS QUE ACREDITAN CADA RECORRIDO

Cada caso de uso está documentado mediante una ficha individual que recoge, cuando corresponde:

- identificador y nombre;
- actor o actores;
- descripción y objetivo;
- requisitos RFTP relacionados;
- precondiciones;
- flujo principal;
- flujos alternativos y excepciones relevantes;
- postcondiciones;
- datos de entrada;
- datos de salida;
- entidades o tablas implicadas;
- interfaces implicadas;
- componentes o clases, cuando estén definidos.

Las 29 fichas siguen la numeración del inventario y utilizan una estructura común para identificar el objetivo, los actores, los requisitos relacionados, las condiciones de ejecución, los datos implicados y los resultados de cada caso.

El nivel de detalle será proporcional a su complejidad funcional:

- Las fichas estándar recogerán de forma concisa los campos previstos, sin desarrollar excepciones o comportamientos que no aporten información relevante.
- Las fichas ampliadas detallarán los flujos alternativos, las reglas de autorización y las consecuencias sobre otros recursos cuando existan operaciones complejas, como reservas, cancelaciones, membresías o movimientos de créditos.

Todas las fichas conservarán la información requerida por la plantilla académica cuando corresponda. Los elementos técnicos todavía no definidos se identificarán expresamente como pendientes.

La documentación evitará reproducir innecesariamente las tareas y pruebas que ya se encuentran desarrolladas en el RFTP.

---

### CU-01 · Consultar información de la franquicia y establecimientos

**Estado:** PARCIAL — PORTADA Y CONSULTA PÚBLICA IMPLEMENTADAS Y VERIFICADAS LOCALMENTE; REVISIÓN VISUAL INCLUIDA EN EL CIERRE DE ENTREGA

| Campo                   | Descripción                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| Identificador           | CU-01                                                                                             |
| Nombre                  | Consultar información de la franquicia y establecimientos                                         |
| Actor principal         | Visitante                                                                                         |
| Otros actores           | Usuario registrado, socio con membresía activa, gestor de establecimiento y administrador general |
| Requisitos relacionados | R05F01, R05F02                                                                                    |

#### CU-01 · Descripción

Permite consultar la información general de CafeRacer y conocer los establecimientos activos de la franquicia.

El usuario puede acceder al contenido corporativo, visualizar el listado de establecimientos y consultar la ficha individual de cada uno, incluyendo su ubicación, horarios, servicios y demás información pública disponible. Los servicios concretos se clasificarán mediante el catálogo común de tipos y podrán mostrar nombre propio, descripción y disponibilidad operativa dentro de esa ficha.

La consulta es pública y no requiere autenticación.

#### CU-01 · Precondiciones

- La aplicación debe encontrarse disponible para su consulta pública.
- Para consultar la ficha de un establecimiento, este debe existir y encontrarse activo.

#### CU-01 · Flujo principal

1. El usuario accede a la parte pública de CafeRacer.
2. El sistema presenta la información general de la franquicia y permite acceder al apartado de establecimientos.
3. El usuario accede al listado de establecimientos.
4. El sistema recupera y muestra los establecimientos activos.
5. El usuario selecciona uno de los establecimientos disponibles.
6. El sistema recupera y presenta la información pública del establecimiento seleccionado.
7. El usuario consulta los datos disponibles, como descripción, dirección, ubicación, horarios, servicios, imágenes e información operativa.

#### CU-01 · Flujos alternativos y excepciones

##### CU-01 · FA-01 · Consulta exclusiva de información general

El usuario consulta la información corporativa de CafeRacer sin acceder al listado ni a las fichas de establecimientos. El caso finaliza sin requerir ninguna operación adicional.

##### CU-01 · FA-02 · No existen establecimientos activos

Si no existen establecimientos activos, el listado no presenta establecimientos disponibles. El usuario puede continuar consultando los demás contenidos públicos de CafeRacer.

##### CU-01 · FA-03 · Establecimiento inexistente o inactivo

Si el usuario intenta acceder a la ficha pública de un establecimiento inexistente o inactivo, el sistema no ofrece su información como establecimiento disponible.

##### CU-01 · FA-04 · Información opcional no disponible

Si un establecimiento carece de algún dato informativo opcional, su ficha presenta la información disponible sin impedir la consulta del resto de sus datos.

#### CU-01 · Postcondiciones

- El usuario ha podido consultar la información pública disponible.
- No se han modificado los datos almacenados.
- No se requiere crear una cuenta ni iniciar sesión.
- La consulta no genera registros específicos de trazabilidad funcional.

#### CU-01 · Datos de entrada

- Selección del apartado informativo o del listado de establecimientos.
- Identificador del establecimiento seleccionado, cuando se accede a una ficha individual.

No se requieren datos personales del usuario.

#### CU-01 · Datos de salida

- Información corporativa general de CafeRacer.
- Listado de establecimientos activos.
- Información pública del establecimiento seleccionado, cuando corresponda:
  - nombre comercial;
  - descripción;
  - dirección y ubicación;
  - horarios;
  - información de contacto;
  - servicios concretos con su tipo, nombre propio, descripción y disponibilidad operativa, cuando corresponda;
  - imágenes;
  - avisos e información operativa.

#### CU-01 · Entidades y tablas implicadas

Se identifican conceptualmente las siguientes entidades y recursos:

- Establecimiento.
- Información operativa, tipos de servicio del catálogo común y servicios concretos asociados al establecimiento.
- Recursos de imágenes vinculados al establecimiento.

La información corporativa general será contenido estático de la aplicación y no requerirá una entidad persistente específica.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); consultas públicas implementadas en I01 y portada estática, sin entidad persistente adicional, en I03.1.

#### CU-01 · Interfaces implicadas

Se identifican las siguientes interfaces a nivel funcional:

- Área pública de presentación de CafeRacer.
- Listado público de establecimientos.
- Ficha individual de establecimiento.

**Diseño y componentes:** véase 2.5; IF-01, IF-02 e IF-03 implementadas en sus alcances locales. El rediseño de IF-03 se describe en [8.3 de navegación e interfaces](07_navegacion_e_interfaces.md#83-familia-3--fichas-públicas); la accesibilidad completa permanece pendiente.

#### CU-01 · Componentes y clases

`home/HomePage` presenta el contenido corporativo estático bajo el layout público compartido. El módulo de establecimientos conserva listado y ficha de I01; las evidencias y límites posteriores de portada y proximidad se recogen en el [cierre local de I03.1](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad). La gestión se incorpora en I03.5 y las imágenes en I06.1.

#### CU-01 · Observaciones y límites

- Los establecimientos inactivos no serán accesibles como establecimientos disponibles mediante las consultas públicas.
- La información general de la franquicia será estática, mientras que la información específica de los establecimientos podrá modificarse mediante las funcionalidades administrativas correspondientes.
- La localización automática del establecimiento más cercano se documenta independientemente en CU-02.
- La consulta de rutas, eventos, salidas organizadas y merchandising se desarrolla en sus respectivos casos de uso.
- La consulta pública no concede permisos para modificar información o realizar operaciones privadas.
- Los servicios se presentan integrados en la ficha del establecimiento, sin páginas independientes, reservas, pagos ni módulos específicos para servicios adicionales. Su disponibilidad informativa no sustituye los bloques de aparcamiento de R09.

---

### CU-02 · Localizar el establecimiento más cercano

**Estado:** IMPLEMENTADO Y VERIFICADO LOCALMENTE EN I03.1 — SIN VERIFICACIÓN REMOTA NI ACCESIBILIDAD COMPLETA ACREDITADAS

| Campo                   | Descripción                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| Identificador           | CU-02                                                                                             |
| Nombre                  | Localizar el establecimiento más cercano                                                          |
| Actor principal         | Visitante                                                                                         |
| Otros actores           | Usuario registrado, socio con membresía activa, gestor de establecimiento y administrador general |
| Requisitos relacionados | R05F06, R05F02                                                                                    |

#### CU-02 · Descripción

Permite identificar el establecimiento CafeRacer activo más cercano a la ubicación actual del usuario.

La funcionalidad utiliza la geolocalización proporcionada por el navegador, previa autorización, y compara las coordenadas obtenidas con las de los establecimientos activos.

El resultado muestra el establecimiento más próximo y una distancia geográfica aproximada.

La búsqueda es opcional, está disponible públicamente y no requiere disponer de una cuenta.

#### CU-02 · Precondiciones

- La aplicación debe encontrarse disponible para su consulta pública.
- El usuario debe iniciar expresamente la búsqueda por proximidad.

Para completar correctamente la búsqueda, el navegador deberá poder proporcionar una ubicación utilizable, previa autorización del usuario.

#### CU-02 · Flujo principal

1. El usuario accede a la parte pública de CafeRacer.
2. El usuario selecciona la opción para localizar el establecimiento más cercano.
3. La aplicación solicita al navegador la ubicación actual del dispositivo.
4. El navegador gestiona la autorización de acceso a la ubicación.
5. Una vez autorizado el acceso, la aplicación obtiene las coordenadas del usuario.
6. El sistema obtiene la información de ubicación de los establecimientos activos.
7. El sistema calcula la distancia geográfica aproximada entre la posición del usuario y cada establecimiento activo.
8. El sistema identifica el establecimiento situado a menor distancia.
9. La aplicación muestra la información básica del establecimiento identificado y su distancia aproximada.
10. El usuario puede acceder a la ficha pública del establecimiento para consultar su información detallada.

#### CU-02 · Flujos alternativos y excepciones

##### CU-02 · FA-01 · El usuario deniega la autorización de ubicación

Si el usuario deniega el acceso a su ubicación, la búsqueda por proximidad no se completa.

La aplicación mantiene disponible la consulta manual del listado y las fichas de establecimientos.

##### CU-02 · FA-02 · La geolocalización no está disponible

Si el navegador o el dispositivo no pueden proporcionar una ubicación utilizable, el sistema no realiza el cálculo de proximidad.

El usuario puede continuar consultando los establecimientos mediante la navegación pública habitual.

##### CU-02 · FA-03 · No existen establecimientos activos

Si no hay establecimientos activos disponibles, el sistema no identifica ningún establecimiento cercano.

La aplicación informa de que no existen establecimientos disponibles para la búsqueda.

##### CU-02 · FA-04 · Consulta de otros establecimientos

Después de obtener el resultado, el usuario puede consultar manualmente otros establecimientos activos.

La aplicación también podrá mostrar las distancias aproximadas respecto a otros establecimientos, si esta opción se incorpora al diseño de la interfaz.

#### CU-02 · Postcondiciones

- Si la búsqueda se completa correctamente, el usuario conoce el establecimiento activo más cercano y su distancia geográfica aproximada.
- No se modifican los datos de los establecimientos.
- La ubicación del usuario no se incorpora a un historial de posiciones.
- No se requiere crear una cuenta ni iniciar sesión.
- Si la geolocalización falla o no se autoriza, la consulta manual de establecimientos continúa disponible.

#### CU-02 · Datos de entrada

- Solicitud expresa del usuario para iniciar la búsqueda.
- Autorización de acceso a la ubicación, gestionada mediante el navegador.
- Coordenadas geográficas del usuario obtenidas para la consulta.
- Coordenadas y estado de actividad de los establecimientos disponibles.

#### CU-02 · Datos de salida

- Identificación del establecimiento activo más cercano.
- Información pública básica del establecimiento identificado.
- Distancia geográfica aproximada respecto a la ubicación del usuario.
- Posibilidad de acceder a la ficha pública del establecimiento.

Opcionalmente, podrán mostrarse las distancias aproximadas respecto a otros establecimientos activos.

#### CU-02 · Entidades y tablas implicadas

Se identifica conceptualmente la siguiente entidad:

- Establecimiento, incluyendo su estado de actividad y sus coordenadas geográficas.

La posición obtenida del dispositivo es un dato temporal utilizado para realizar la consulta. No requiere almacenar un historial de ubicaciones.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); se reutilizan las coordenadas del catálogo público, sin tabla ni historial de posiciones del visitante.

#### CU-02 · Interfaces implicadas

Se identifican las siguientes interfaces a nivel funcional:

- Área pública de CafeRacer.
- Acción para localizar el establecimiento más cercano.
- Presentación del resultado de proximidad.
- Ficha pública del establecimiento.

**Diseño y componentes:** véase 2.5; búsqueda opcional integrada en IF-02 y enlace a IF-03, con el alcance local de I03.1.

#### CU-02 · Componentes y clases

`ProximitySearch` obtiene una posición puntual por acción expresa y `proximity.js` calcula Haversine sobre los activos del listado público existente. El [estado de API-B05](api/b05_gestion_y_localizacion_de_establecimientos.md#estado-de-implementación-al-cierre-de-i031) delimita presentación, privacidad y excepciones; las [evidencias por unidad](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad) distinguen cálculo/React controlados de Chrome/Express/PostgreSQL reales con ubicación emulada.

#### CU-02 · Observaciones y límites

- La geolocalización solo se solicitará cuando el usuario active expresamente la funcionalidad.
- La autorización de acceso a la ubicación será gestionada por el navegador.
- La búsqueda considerará exclusivamente establecimientos activos.
- El cálculo utilizará distancias geográficas aproximadas entre coordenadas.
- No se calcularán rutas por carretera, tiempos de desplazamiento ni información de tráfico.
- No se realizará seguimiento continuo de la posición del usuario.
- No se almacenará un historial de las ubicaciones obtenidas.
- La consulta manual de establecimientos seguirá disponible aunque el usuario no autorice la geolocalización.
- No será obligatoria la integración con servicios externos de mapas o navegación.
- Las ubicaciones de los tres establecimientos de demostración constan en la [guía del entorno local](11_entorno_local.md#51-establecimientos-aprobados-de-demostración).
- La consulta del listado y las fichas de establecimientos corresponde a CU-01.

---

### CU-03 · Consultar catálogo y fichas de rutas

**Estado:** IMPLEMENTACIÓN LOCAL PARCIAL — CONSULTAS E IF-04/IF-05 VERIFICADAS — GALERÍAS INCORPORADAS EN I06.1. VERIFICACIÓN INTEGRAL EN PRODUCTION NO ACREDITADA.

| Campo                   | Descripción                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| Identificador           | CU-03                                                                                             |
| Nombre                  | Consultar catálogo y fichas de rutas                                                              |
| Actor principal         | Visitante                                                                                         |
| Otros actores           | Usuario registrado, socio con membresía activa, gestor de establecimiento y administrador general |
| Requisitos relacionados | R06F02, R06F01                                                                                    |

#### CU-03 · Descripción

Permite consultar el catálogo público de rutas para motos de CafeRacer y acceder a la información detallada de los recorridos publicados, sin necesidad de autenticación.

#### CU-03 · Precondiciones

- La aplicación debe estar disponible para su consulta pública.
- La ruta seleccionada debe estar publicada para que pueda consultarse mediante el catálogo público.

#### CU-03 · Flujo principal

1. El usuario accede al catálogo público de rutas.
2. El sistema muestra las rutas publicadas y sus características principales.
3. El usuario selecciona una ruta.
4. El sistema presenta su ficha detallada, incluyendo la descripción, las características del recorrido y los puntos de salida, llegada e interés intermedios, cuando existan.
5. El usuario consulta la información del recorrido, cuyos puntos se presentan en el orden establecido.

#### CU-03 · Flujos alternativos y excepciones

- **FA-01 · Catálogo vacío:** si no existen rutas publicadas, el sistema informa de que no hay recorridos disponibles.
- **FA-02 · Ruta no disponible:** si se intenta acceder directamente a una ruta inexistente o no publicada, el sistema no ofrece su ficha como contenido público.
- **FA-03 · Ruta sin puntos intermedios:** el sistema presenta los puntos de salida y llegada, sin requerir puntos adicionales.

#### CU-03 · Postcondiciones

- El usuario ha podido consultar las rutas publicadas y, cuando corresponda, la información de la ruta seleccionada.
- No se modifican los datos almacenados.
- No se requiere autenticación ni membresía.

#### CU-03 · Datos de entrada

- Solicitud de acceso al catálogo público.
- Identificador de la ruta seleccionada, cuando se consulta una ficha.

#### CU-03 · Datos de salida

- Catálogo de rutas publicadas.
- Información de la ruta seleccionada, según los datos disponibles: nombre, descripciones, imágenes, zona geográfica, distancia aproximada, duración estimada, dificultad, tipo de recorrido y porcentaje aproximado de recorrido offroad.
- Puntos de salida y llegada y, cuando existan, puntos intermedios ordenados.

#### CU-03 · Entidades y tablas implicadas

Se identifican conceptualmente:

- Ruta.
- Puntos del recorrido y su orden.
- Imágenes asociadas a la ruta.

**Tablas y relaciones concretas:** véase el apartado 4 del [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); consultas de rutas y puntos implementadas en I03.2.

#### CU-03 · Interfaces implicadas

- Catálogo público de rutas.
- Ficha individual de ruta.

**Diseño y componentes:** IF-04 e IF-05 están implementadas localmente; véanse [interfaces](07_navegacion_e_interfaces.md#82-familia-2--catálogos-y-listados-públicos) y el [cierre de I03.2](10_bitacora_de_desarrollo.md#i032--cierre-local-del-catálogo-y-fichas-públicas-de-rutas).

#### CU-03 · Componentes y clases

Las [consultas públicas API-162–API-167](api/b06_rutas_y_archivos_gpx.md#estado-de-implementación-al-cierre-de-i032) devuelven rutas publicadas y puntos ordenados. El [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx) incorpora galerías y descarga autorizada desde la ficha.

#### CU-03 · Observaciones y límites

- Las rutas no publicadas no aparecerán como contenido independiente del catálogo público.
- La distancia, duración y proporción offroad tendrán carácter informativo y no se calcularán automáticamente.
- No será necesario representar el trazado completo sobre un mapa interactivo ni proporcionar navegación GPS.
- La consulta pública de una ruta no concede permiso para descargar su archivo GPX.
- La descarga de archivos GPX, reservada a usuarios con membresía activa, se documentará en CU-15.
- Las rutas no publicadas utilizadas en salidas organizadas podrán mostrar información del recorrido dentro de la ficha de la salida, conforme a R08, sin incorporarse al catálogo general.

---

### CU-04 · Consultar eventos y salidas organizadas

**Estado:** CONSULTA PÚBLICA IMPLEMENTADA Y VERIFICADA LOCALMENTE — GALERÍAS INCORPORADAS EN I06.1. VERIFICACIÓN INTEGRAL EN PRODUCTION NO ACREDITADA.

| Campo                   | Descripción                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| Identificador           | CU-04                                                                                             |
| Nombre                  | Consultar eventos y salidas organizadas                                                           |
| Actor principal         | Visitante                                                                                         |
| Otros actores           | Usuario registrado, socio con membresía activa, gestor de establecimiento y administrador general |
| Requisitos relacionados | R07F02, R08F02                                                                                    |

#### CU-04 · Descripción

Permite consultar la programación pública de eventos y salidas organizadas de CafeRacer, así como sus fichas individuales y condiciones de participación, sin necesidad de autenticación.

#### CU-04 · Precondiciones

- La aplicación debe estar disponible para su consulta pública.
- El evento o salida seleccionado debe encontrarse publicado.

#### CU-04 · Flujo principal

1. El usuario accede a la información pública de eventos o salidas organizadas.
2. El sistema presenta los recursos publicados.
3. El usuario selecciona un evento o una salida.
4. El sistema muestra su información detallada, establecimiento organizador, fechas y condiciones de participación.
5. Si se trata de una actividad reservable, el sistema informa de las condiciones de acceso, disponibilidad y coste en créditos.

#### CU-04 · Flujos alternativos y excepciones

- **FA-01 · Evento informativo:** se muestra su información sin ofrecer una acción de reserva.
- **FA-02 · Salida organizada:** se muestra también la información del recorrido y de su ruta asociada, aunque esta no se encuentre publicada en el catálogo general.
- **FA-03 · Contenido no publicado:** un evento o salida no publicado no se ofrece como contenido público independiente.
- **FA-04 · Listado vacío:** si no existen actividades publicadas, se presenta un estado vacío.

#### CU-04 · Postcondiciones

- El usuario puede conocer las actividades publicadas y sus condiciones de participación.
- No se crea ninguna reserva ni se modifican datos.
- La consulta no requiere autenticación ni membresía.

#### CU-04 · Datos de entrada

- Selección del apartado de eventos o salidas.
- Identificador del evento o salida seleccionado.

#### CU-04 · Datos de salida

- Listados de eventos y salidas publicados.
- Título, descripción, establecimiento, fechas y horas de inicio y finalización previstas.
- Modalidad y condiciones de participación.
- Capacidad, disponibilidad y coste, cuando corresponda.
- Información del recorrido y punto de encuentro en las salidas organizadas.

#### CU-04 · Entidades y tablas implicadas

Entidades conceptuales: evento, salida organizada, establecimiento, ruta y reserva, esta última para determinar disponibilidad.

**Tablas y relaciones concretas:** véase el apartado 4 del [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); las consultas y el cálculo de disponibilidad están implementados localmente en I03.3.

#### CU-04 · Interfaces implicadas

- Agenda pública de eventos.
- Listado público de salidas organizadas.
- Fichas individuales de eventos y salidas.

**Diseño y componentes:** IF-06/IF-07/IF-08 están implementadas localmente; véanse [interfaces](07_navegacion_e_interfaces.md#82-familia-2--catálogos-y-listados-públicos) y el [cierre de I03.3](10_bitacora_de_desarrollo.md#i033--cierre-local-de-agenda-y-fichas-públicas-de-actividades).

#### CU-04 · Componentes y clases

Las [consultas API-187–API-189](api/b07_eventos_y_salidas_organizadas.md#estado-de-implementación-al-cierre-de-i033) recuperan actividades publicadas y datos relacionados. En I03.3, las reservas de prueba sirvieron para comprobar la consulta pública. I05.2 e I05.3 incorporan la confirmación de reservas, e I05.6 su cancelación individual. I06.1 incorpora imágenes y GPX en el contexto autorizado de salidas.

#### CU-04 · Observaciones y límites

- Los eventos podrán ser informativos, reservables generales o reservables exclusivos para socios activos.
- Todas las salidas organizadas exigirán membresía activa para reservar.
- Mostrar una ruta no publicada dentro de una salida no la incorpora al catálogo general.
- La consulta no permite descargar archivos GPX protegidos.
- Las reservas se documentan en CU-11 y CU-12.

---

### CU-05 · Consultar catálogo de merchandising

**Estado:** CONSULTAS E INTERFACES IMPLEMENTADAS Y VERIFICADAS LOCALMENTE — GALERÍAS INCORPORADAS EN I06.1. VERIFICACIÓN INTEGRAL EN PRODUCTION NO ACREDITADA.

| Campo                   | Descripción                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| Identificador           | CU-05                                                                                             |
| Nombre                  | Consultar catálogo de merchandising                                                               |
| Actor principal         | Visitante                                                                                         |
| Otros actores           | Usuario registrado, socio con membresía activa, gestor de establecimiento y administrador general |
| Requisitos relacionados | R11F04                                                                                            |

#### CU-05 · Descripción

Permite consultar los productos de merchandising publicados por CafeRacer, buscar artículos por nombre, filtrarlos por categoría y acceder a sus fichas informativas.

El catálogo no incorpora comercio electrónico.

#### CU-05 · Precondiciones

- La aplicación debe encontrarse disponible.
- Los productos consultados deben estar publicados.

#### CU-05 · Flujo principal

1. El usuario accede al catálogo público de merchandising.
2. El sistema presenta los productos publicados mediante tarjetas informativas.
3. El usuario puede buscar productos por nombre o aplicar un filtro por categoría.
4. El sistema actualiza el listado según los criterios seleccionados.
5. El usuario selecciona un producto.
6. El sistema muestra su ficha, imágenes, características y precio con IVA incluido.
7. La ficha informa de que la disponibilidad debe consultarse en los establecimientos CafeRacer.

#### CU-05 · Flujos alternativos y excepciones

- **FA-01 · Sin coincidencias:** la búsqueda o el filtro no devuelve productos y se presenta un estado vacío.
- **FA-02 · Producto no publicado:** el producto no se muestra en el catálogo público.
- **FA-03 · Información opcional ausente:** la ficha omite los campos descriptivos que no correspondan al producto.

#### CU-05 · Postcondiciones

- El usuario ha podido consultar la información pública de los productos.
- No se genera ningún pedido, compra o reserva de artículos.
- No se modifican datos.

#### CU-05 · Datos de entrada

- Texto de búsqueda por nombre, cuando se utilice.
- Categoría seleccionada, cuando corresponda.
- Identificador del producto consultado.

#### CU-05 · Datos de salida

- Tarjetas de productos publicados con nombre, categoría, imagen y precio.
- Ficha con descripción, precio en euros con IVA incluido e imágenes disponibles.
- Tallas, colores y demás características informativas, cuando existan.
- Aviso sobre la consulta presencial de disponibilidad.

#### CU-05 · Entidades y tablas implicadas

Entidades conceptuales: producto de merchandising, categoría y recursos de imágenes.

**Tablas y relaciones concretas:** véase el apartado 4 del [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); las consultas públicas y referencias de imagen están implementadas localmente en I03.4.

#### CU-05 · Interfaces implicadas

- Catálogo público de merchandising.
- Búsqueda y filtro por categoría.
- Ficha individual de producto.

**Diseño y componentes:** IF-09/IF-10 están implementadas localmente, con galerías incorporadas en I06.1; véanse [interfaces](07_navegacion_e_interfaces.md#82-familia-2--catálogos-y-listados-públicos) y el [cierre de I03.4](10_bitacora_de_desarrollo.md#i034--cierre-local-del-catálogo-y-fichas-públicas-de-merchandising).

#### CU-05 · Componentes y clases

Las [consultas API-241–API-246](api/b10_merchandising.md#estado-de-implementación-al-cierre-de-i034) excluyen productos no publicados y permiten búsqueda y categoría. El [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx) acredita la entrega de imágenes en Development. La verificación productiva del catálogo sigue pendiente.

#### CU-05 · Observaciones y límites

- La búsqueda admitirá coincidencias parciales por nombre, sin distinguir mayúsculas y minúsculas.
- Los filtros por nombre y categoría podrán combinarse.
- No se mostrarán existencias ni disponibilidad individual por establecimiento.
- Las tallas y colores tendrán carácter descriptivo, sin selección de variantes para compra.
- No se implementarán carrito, pagos, pedidos ni reservas de productos.
- La administración del catálogo corresponde exclusivamente al administrador general y se documentará en CU-28.

---

### CU-06 · Registrarse en CafeRacer

**Estado:** REGISTRO CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I02.6.

| Campo                   | Descripción              |
| ----------------------- | ------------------------ |
| Identificador           | CU-06                    |
| Nombre                  | Registrarse en CafeRacer |
| Actor principal         | Visitante                |
| Requisitos relacionados | R01F01                   |

#### CU-06 · Descripción

Permite crear gratuitamente una cuenta de usuario en CafeRacer mediante un formulario de registro.

La cuenta creada queda activa y permite utilizar las funcionalidades disponibles para usuarios registrados, sin adquirir automáticamente una membresía.

#### CU-06 · Precondiciones

- El visitante debe poder acceder al formulario público de registro.
- El correo electrónico que utilice no debe estar asociado previamente a otra cuenta.

#### CU-06 · Flujo principal

1. El visitante accede al formulario de registro.
2. Introduce nombre, apellidos, teléfono, correo electrónico y contraseña.
3. Solicita la creación de la cuenta.
4. El sistema valida los datos obligatorios y su formato.
5. El sistema comprueba que el correo electrónico no esté registrado.
6. El sistema almacena los datos de la cuenta y la contraseña mediante un mecanismo seguro.
7. La cuenta queda registrada con estado activo.
8. El sistema informa de que el registro se ha completado.

#### CU-06 · Flujos alternativos y excepciones

- **FA-01 · Datos incompletos o incorrectos:** se rechaza el registro y se informa de los errores de validación.
- **FA-02 · Correo duplicado:** se impide crear otra cuenta con la misma dirección.
- **FA-03 · Error al registrar:** no se confirma la creación cuando la operación no se ha completado correctamente.

#### CU-06 · Postcondiciones

- Se ha creado una cuenta activa cuando el registro finaliza correctamente.
- El correo electrónico identifica de forma única la cuenta.
- La contraseña no queda almacenada como texto legible.
- La cuenta no dispone automáticamente de una membresía activa.

#### CU-06 · Datos de entrada

Nombre, apellidos, teléfono, correo electrónico y contraseña.

#### CU-06 · Datos de salida

Confirmación del registro o información sobre los errores encontrados.

#### CU-06 · Entidades y tablas implicadas

Entidad conceptual: cuenta de usuario, incluidos sus datos personales, credenciales y estado administrativo.

**Tablas y campos concretos:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-06 · Interfaces implicadas

- Formulario público de registro.
- Presentación del resultado y errores de validación.

**Diseño y componentes:** IF-11, con el alcance local de I02.6.

#### CU-06 · Componentes y clases

**Implementación local:** registro según el cierre de [I02.6](10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad).

Se requerirá una operación de backend para validar y registrar cuentas, con almacenamiento seguro de credenciales y control de unicidad del correo electrónico.

#### CU-06 · Observaciones y límites

- El registro es gratuito.
- La solicitud de membresía se contempla en CU-09.
- La autenticación posterior se contempla en CU-07.
- La eliminación definitiva de cuentas no forma parte del alcance inicial.

---

### CU-07 · Gestionar la sesión de usuario

**Estado:** INICIO Y CIERRE DE SESIÓN CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I02.6.

| Campo                   | Descripción                                                                   |
| ----------------------- | ----------------------------------------------------------------------------- |
| Identificador           | CU-07                                                                         |
| Nombre                  | Gestionar la sesión de usuario                                                |
| Actor principal         | Usuario registrado                                                            |
| Otros actores           | Socio con membresía activa, gestor de establecimiento y administrador general |
| Requisitos relacionados | R02F01, R02F02, R02F03                                                        |

#### CU-07 · Descripción

Permite iniciar sesión en CafeRacer mediante credenciales válidas y cerrar posteriormente la sesión, controlando el acceso a las funcionalidades privadas.

#### CU-07 · Precondiciones

- Para iniciar sesión, debe existir una cuenta registrada y activa.
- Para cerrar sesión, debe existir una sesión autenticada.

#### CU-07 · Flujo principal

1. El usuario accede al formulario de inicio de sesión.
2. Introduce su correo electrónico y contraseña.
3. El sistema valida las credenciales y comprueba que la cuenta está activa.
4. El sistema establece el contexto de autenticación.
5. El usuario accede a las funcionalidades privadas que tenga autorizadas.

#### CU-07 · Flujos alternativos y excepciones

- **FA-01 · Credenciales incorrectas:** se rechaza el acceso y se informa de que no ha podido completarse la autenticación.
- **FA-02 · Cuenta desactivada:** se impide iniciar sesión aunque las credenciales sean correctas.
- **FA-03 · Cierre de sesión:** el usuario solicita cerrar su sesión; el sistema invalida o elimina el contexto de autenticación y deja de presentarlo como autenticado.
- **FA-04 · Acceso privado sin sesión válida:** el sistema rechaza la operación y exige autenticación.

#### CU-07 · Postcondiciones

- Tras un inicio correcto, existe un contexto de autenticación válido.
- Tras el cierre, las operaciones privadas requieren una nueva autenticación.
- Ninguna operación de autenticación modifica los roles o la membresía del usuario.

#### CU-07 · Datos de entrada

- Correo electrónico y contraseña para iniciar sesión.
- Solicitud de cierre de sesión, cuando corresponda.

#### CU-07 · Datos de salida

- Resultado de la autenticación.
- Contexto que permite identificar al usuario autenticado.
- Confirmación del cierre de sesión o información del error.

#### CU-07 · Entidades y tablas implicadas

Entidad conceptual: cuenta de usuario, credenciales y estado administrativo.

**Persistencia y mecanismo de sesión:** sesiones de servidor con `express-session` y PostgreSQL mediante `connect-pg-simple`, confirmadas en [AT-09](06_arquitectura.md#61-at-09--autenticación-y-sesiones-gestionadas-por-el-servidor), integradas y verificadas localmente en I02.6.

#### CU-07 · Interfaces implicadas

- Formulario de inicio de sesión.
- Acción de cierre de sesión.
- Acceso a las áreas privadas correspondientes.

**Diseño y componentes:** IF-12, con el alcance local de I02.6.

#### CU-07 · Componentes y clases

**Implementación local:** inicio y cierre de sesión según el cierre de [I02.6](10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad).

Se requerirán mecanismos de autenticación, mantenimiento y finalización de sesión, así como comprobaciones de autorización en el backend.

#### CU-07 · Observaciones y límites

- El sistema no permitirá utilizar funcionalidades privadas desde cuentas desactivadas, aunque exista una autenticación previa.
- La identidad utilizada por el backend procederá del contexto autenticado.
- Las comprobaciones específicas de rol y membresía corresponderán a las funcionalidades protegidas.
- El mecanismo técnico de autenticación está definido en AT-09 y la protección CSRF en AT-19. Ambas protecciones se integran en I02.

---

### CU-08 · Consultar y modificar el perfil propio

**Estado:** PERFIL Y CAMBIOS DE CREDENCIALES CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I02.6.

| Campo                   | Descripción                                                                   |
| ----------------------- | ----------------------------------------------------------------------------- |
| Identificador           | CU-08                                                                         |
| Nombre                  | Consultar y modificar el perfil propio                                        |
| Actor principal         | Usuario registrado                                                            |
| Otros actores           | Socio con membresía activa, gestor de establecimiento y administrador general |
| Requisitos relacionados | R01F02, R01F03, R01F04                                                        |

#### CU-08 · Descripción

Permite consultar los datos personales de la cuenta autenticada y modificar los campos autorizados, incluido el correo electrónico y la contraseña mediante sus procedimientos específicos.

#### CU-08 · Precondiciones

- El usuario debe estar autenticado.
- La cuenta debe encontrarse activa.

#### CU-08 · Flujo principal

1. El usuario accede a su perfil.
2. El sistema recupera y muestra los datos personales de su cuenta.
3. El usuario selecciona la opción de edición.
4. Modifica nombre, apellidos o teléfono.
5. El sistema valida los valores recibidos.
6. El sistema guarda los cambios autorizados y muestra los datos actualizados.

#### CU-08 · Flujos alternativos y excepciones

- **FA-01 · Cambio de correo electrónico:** el usuario introduce su contraseña actual y el nuevo correo. El sistema valida la contraseña, el formato y la disponibilidad de la dirección antes de actualizarla.
- **FA-02 · Cambio de contraseña:** el usuario proporciona la contraseña actual y una nueva válida. El sistema comprueba la contraseña actual y almacena la nueva de forma segura.
- **FA-03 · Datos no válidos:** se rechaza la modificación y se informa del error.
- **FA-04 · Intento de modificación no autorizada:** se impide cambiar campos ajenos a la gestión del perfil propio.

#### CU-08 · Postcondiciones

- El usuario ha podido consultar su información personal.
- Los cambios válidos quedan guardados.
- Los datos no autorizados permanecen inalterados.
- Las contraseñas no se almacenan como texto legible.

#### CU-08 · Datos de entrada

- Nuevos valores de nombre, apellidos o teléfono.
- Nuevo correo electrónico y contraseña actual, cuando corresponda.
- Contraseña actual y nueva contraseña para el cambio de credenciales.

#### CU-08 · Datos de salida

- Datos actuales del perfil.
- Confirmación de los cambios realizados.
- Mensajes de validación cuando una operación no pueda completarse.

#### CU-08 · Entidades y tablas implicadas

Entidad conceptual: cuenta de usuario y sus credenciales.

**Tablas y campos concretos:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-08 · Interfaces implicadas

- Consulta del perfil propio.
- Edición de datos personales.
- Cambio de correo electrónico y contraseña.

**Diseño y componentes:** IF-13 e IF-14, con el alcance local de I02.6.

#### CU-08 · Componentes y clases

**Implementación local:** perfil y cambios de credenciales según el cierre de [I02.6](10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad).

Se requerirán operaciones autenticadas de consulta y actualización, validación de campos y comprobación segura de credenciales.

#### CU-08 · Observaciones y límites

- El usuario solo podrá consultar y modificar su propia cuenta.
- No podrá modificar su rol, estado administrativo, membresía o saldo de créditos desde el perfil.
- El cambio de correo no requerirá verificación externa del nuevo buzón dentro del alcance inicial.
- La recuperación de contraseñas olvidadas permanece fuera de este caso mientras no exista una decisión funcional confirmada.

---

### CU-09 · Solicitar o renovar una membresía

**Estado:** SOLICITUDES DE ALTA O RENOVACIÓN DE MEMBRESÍA CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I04.2.

| Campo                   | Descripción                       |
| ----------------------- | --------------------------------- |
| Identificador           | CU-09                             |
| Nombre                  | Solicitar o renovar una membresía |
| Actor principal         | Usuario registrado                |
| Otros actores           | Socio con membresía activa        |
| Requisitos relacionados | R03F01, R03F03, R03F04            |

#### CU-09 · Descripción

Permite consultar el estado de la membresía propia y solicitar su activación o renovación mediante una modalidad mensual, trimestral, semestral o anual.

Las solicitudes requieren confirmación administrativa y no conceden inmediatamente las ventajas de la membresía.

#### CU-09 · Precondiciones

- El usuario debe estar autenticado y disponer de una cuenta activa.
- Para generar una solicitud nueva no debe existir otra solicitud pendiente del mismo usuario.

#### CU-09 · Flujo principal

1. El usuario accede a la sección de membresía.
2. El sistema muestra su estado actual y las modalidades disponibles.
3. El usuario selecciona una modalidad, consulta sus condiciones e importe informativo y los acepta para solicitar la membresía.
4. El sistema comprueba que no exista otra solicitud pendiente.
5. El sistema registra la solicitud con estado pendiente.
6. La aplicación muestra la modalidad, condiciones aceptadas, vencimiento e importe informativo y estado de la solicitud.

#### CU-09 · Flujos alternativos y excepciones

- **FA-01 · Renovación:** el usuario solicita ampliar una membresía activa o renovar una expirada, pudiendo elegir una modalidad diferente.
- **FA-02 · Modificación de solicitud pendiente:** el usuario cambia la modalidad y acepta sus condiciones actualizadas en la solicitud existente, sin generar otra adicional.
- **FA-03 · Solicitud pendiente existente:** el sistema impide crear una segunda solicitud.
- **FA-04 · Consulta de vigencia:** el usuario consulta la modalidad activa, fechas de inicio y finalización y estado de su membresía.
- **FA-05 · Membresía expirada:** el sistema muestra que no está vigente, conservando la cuenta y su información histórica.
- **FA-06 · Cambio de mes pendiente:** se conserva la solicitud original, se recalculan las condiciones y el usuario las acepta nuevamente. La fecha de nueva aceptación determina el tramo del día 15 y el vencimiento; otro cambio de mes exige repetir el proceso.
- **FA-07 · Expiración durante una renovación pendiente:** si la solicitud se presentó con la membresía activa y esta expira antes de confirmar, se conserva la misma solicitud. Si cambian las condiciones económicas o el periodo ofrecidos y aceptados, se muestran las nuevas condiciones y se exige su aceptación expresa, incluso dentro del mismo mes; no podrán confirmarse las anteriores. La reducción ordinaria del importe por confirmar más tarde dentro del mismo mes no exige por sí sola nueva aceptación.

#### CU-09 · Postcondiciones

- La solicitud queda pendiente de confirmación administrativa.
- Una solicitud pendiente no activa ni renueva automáticamente la membresía.
- Los beneficios vigentes no se alteran por el mero hecho de presentar una solicitud.

#### CU-09 · Datos de entrada

- Modalidad seleccionada: mensual, trimestral, semestral o anual.
- Solicitud de activación, renovación o modificación de la modalidad pendiente.
- Aceptación de las condiciones vigentes y nueva aceptación tras un cambio de mes.

#### CU-09 · Datos de salida

- Modalidad solicitada y estado de la solicitud.
- Modalidad vigente, fechas de inicio y finalización y estado de la membresía, cuando correspondan.
- Resultado de las operaciones y posibles errores.

#### CU-09 · Entidades y tablas implicadas

Entidades conceptuales: usuario, membresía y solicitud de membresía.

**Tablas y relaciones concretas:** definidas en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-09 · Interfaces implicadas

- Área privada de membresía.
- Consulta de modalidades y estado de vigencia.
- Solicitud o renovación de membresía.

**Diseño y componentes:** IF-15, con el alcance local de I04.2.

#### CU-09 · Componentes y clases

**Implementación local:** solicitudes de alta o renovación de membresía según el cierre de [I04.2](10_bitacora_de_desarrollo.md#i042--cierre-local-de-solicitudes-de-membresía).

Se requerirán operaciones de consulta, creación y modificación de solicitudes, así como comprobaciones de su estado y de la vigencia de la membresía.

#### CU-09 · Observaciones y límites

Las cuatro tarifas, equivalentes mensuales, cálculo proporcional y vencimientos se rigen por el apartado 1.3 de [contexto y alcance](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer). No hay renovación automática.

- Solo podrá existir una solicitud pendiente por usuario.
- La confirmación de activaciones y renovaciones corresponde al administrador general y se documenta en CU-25.
- Si se confirma una renovación mientras la membresía continúa activa, el nuevo periodo se añadirá desde la fecha de finalización vigente.
- Si la membresía ha expirado en el momento de la confirmación, se aplican las reglas de activación inicial con inicio efectivo en la confirmación.
- No se procesarán pagos económicos reales.
- La expiración de la membresía no eliminará la cuenta, las reservas anteriores, el historial ni los créditos acumulados.

---

### CU-10 · Consultar saldo e historial de créditos

**Estado:** SALDO E HISTORIAL DE CRÉDITOS CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I04.1.

| Campo                   | Descripción                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| Identificador           | CU-10                                                                                                         |
| Nombre                  | Consultar saldo e historial de créditos                                                                       |
| Actor principal         | Usuario registrado                                                                                            |
| Otros actores           | Socio con membresía activa, gestor de establecimiento y administrador general, respecto a sus propias cuentas |
| Requisitos relacionados | R04F01                                                                                                        |

#### CU-10 · Descripción

Permite consultar el saldo de créditos de la cuenta autenticada y su historial de movimientos, mostrando la información necesaria para identificar el origen y efecto de cada operación.

#### CU-10 · Precondiciones

- El usuario debe estar autenticado.
- La cuenta debe encontrarse activa.

#### CU-10 · Flujo principal

1. El usuario accede al apartado de créditos de su cuenta.
2. El sistema identifica la cuenta autenticada.
3. El sistema recupera el saldo actual y los movimientos asociados.
4. La aplicación muestra el saldo disponible y el historial de operaciones.
5. El usuario consulta el detalle de los movimientos registrados.

#### CU-10 · Flujos alternativos y excepciones

- **FA-01 · Sin movimientos:** el sistema muestra el saldo disponible y un historial vacío.
- **FA-02 · Acceso no autorizado:** se rechaza cualquier intento de consultar el saldo o los movimientos privados de otra cuenta.

#### CU-10 · Postcondiciones

- El usuario conoce su saldo disponible y los movimientos registrados.
- No se modifican saldos ni movimientos.
- No se expone información privada de otros usuarios.

#### CU-10 · Datos de entrada

Solicitud de consulta realizada desde la cuenta autenticada.

#### CU-10 · Datos de salida

- Saldo actual de créditos.
- Historial de movimientos.
- Fecha, tipo, cantidad entera y saldo resultante de cada movimiento; origen, destino, concepto y comentario cuando correspondan.

#### CU-10 · Entidades y tablas implicadas

Entidades conceptuales: cuenta de usuario, saldo y movimientos de créditos.

**Tablas y relaciones concretas:** definidas en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-10 · Interfaces implicadas

- Apartado privado de créditos del usuario.
- Presentación del saldo y del historial de movimientos.

**Diseño y componentes:** IF-16, con el alcance local de I04.1.

#### CU-10 · Componentes y clases

**Implementación local:** saldo e historial de créditos según el cierre de [I04.1](10_bitacora_de_desarrollo.md#i041--cierre-local-de-consultas-de-créditos).

Se requerirán operaciones protegidas de consulta del saldo y del historial de movimientos de la cuenta autenticada.

#### CU-10 · Observaciones y límites

- La consulta no permitirá modificar manualmente movimientos históricos.
- Los créditos acumulados no caducarán por la expiración de una membresía.
- Los créditos no tendrán equivalencia económica ni podrán convertirse en dinero.
- El consumo, la devolución, las asignaciones y los ajustes de créditos se efectuarán mediante sus operaciones autorizadas, no desde esta consulta.
- La consulta de saldos promocionales de establecimientos se documenta en CU-22.

---

### CU-11 · Reservar una plaza en un evento

**Estado:** IMPLEMENTADO Y VERIFICADO LOCALMENTE EN EL ALCANCE DE I05.2

| Campo                   | Descripción                                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Identificador           | CU-11                                                                                                                      |
| Nombre                  | Reservar una plaza en un evento                                                                                            |
| Actor principal         | Usuario registrado                                                                                                         |
| Otros actores           | Socio con membresía activa; gestor y administrador general cuando actúen como usuarios y cumplan las condiciones de acceso |
| Requisitos relacionados | R07F01, R07F02, R10F01, R10F02, R04F06                                                                                     |

#### CU-11 · Descripción

Permite reservar una plaza para participar en un evento reservable de CafeRacer, comprobando las condiciones de acceso, disponibilidad y créditos correspondientes.

Los eventos generales podrán reservarse con una cuenta registrada activa. Los eventos exclusivos requerirán además una membresía activa.

#### CU-11 · Precondiciones

- El usuario debe estar autenticado y su cuenta debe encontrarse activa.
- El evento debe estar publicado, admitir reservas y pertenecer a un establecimiento activo.
- El periodo de inscripción debe estar abierto: apertura incluida y cierre excluido, con cierre anterior o igual al inicio de la actividad. En el cierre exacto no se admite la reserva.
- El usuario debe cumplir las condiciones de acceso establecidas para la modalidad del evento.

#### CU-11 · Flujo principal

1. El usuario accede a la ficha pública de un evento reservable.
2. El sistema muestra sus condiciones de participación, disponibilidad y coste en créditos.
3. El usuario solicita reservar una plaza.
4. El sistema verifica la autenticación, el estado de la cuenta y, cuando corresponda, la vigencia de la membresía.
5. El sistema comprueba que el evento admite reservas, que el periodo está abierto, que existen plazas disponibles y que el usuario no dispone de otra reserva confirmada para el mismo evento.
6. Si el evento tiene coste, el sistema comprueba que el usuario dispone de créditos suficientes.
7. El usuario confirma la operación.
8. Al recibir la confirmación, el backend vuelve a comprobar las condiciones de acceso, disponibilidad, duplicidad y saldo. Si son válidas, registra la reserva y realiza el consumo de créditos como una operación consistente.
9. La aplicación muestra la confirmación de la reserva.

#### CU-11 · Flujos alternativos y excepciones

- **FA-01 · Evento informativo:** no se permite reservar porque esta modalidad no dispone de plazas reservables.
- **FA-02 · Evento exclusivo sin membresía activa:** se rechaza la reserva aunque el usuario tenga créditos suficientes.
- **FA-03 · Evento no disponible:** se rechaza la operación si el evento no está publicado, está cancelado, pertenece a un establecimiento inactivo o se encuentra fuera del periodo de inscripción.
- **FA-04 · Sin plazas o reserva duplicada:** se impide confirmar una reserva que supere la capacidad o duplique otra reserva confirmada del usuario.
- **FA-05 · Saldo insuficiente:** se rechaza la reserva sin consumir créditos.
- **FA-06 · Evento gratuito:** la reserva se confirma sin generar un débito de créditos.
- **FA-07 · Error o solicitudes simultáneas:** la operación no debe generar reservas, ocupaciones de plazas ni consumos de créditos inconsistentes o duplicados.

#### CU-11 · Postcondiciones

- La reserva válida queda registrada como confirmada y ocupa una plaza.
- Si existe coste, se conserva el movimiento de consumo y su relación con la reserva.
- La disponibilidad del evento se actualiza.
- Si la operación falla, no queda una reserva confirmada con un consumo incorrecto.

#### CU-11 · Datos de entrada

- Identificador del evento seleccionado.
- Solicitud y confirmación de reserva desde la cuenta autenticada.

#### CU-11 · Datos de salida

- Resultado de la operación.
- Identificación y estado de la reserva.
- Información del evento reservado.
- Créditos consumidos, cuando corresponda.

#### CU-11 · Entidades y tablas implicadas

Entidades conceptuales: usuario, membresía, establecimiento, evento, reserva, saldo y movimiento de créditos.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); reserva y consumo se confirman o revierten conjuntamente en el alcance local de I05.2.

#### CU-11 · Interfaces implicadas

- Ficha pública del evento.
- Acción y confirmación de reserva.
- Presentación del resultado de la operación.

**Diseño y componentes:** IF-07 permite revisión, confirmación expresa y resultado; la consulta de IF-17 se incorpora en I05.5 y su cancelación se incorpora después en I05.6. Véanse 2.5 y el [cierre local](10_bitacora_de_desarrollo.md#i052--cierre-local-de-confirmación-de-reservas-de-eventos).

#### CU-11 · Componentes y clases

**Implementación local:** servicio común, endpoint y consultas propias de eventos y aparcamiento; las verificaciones globales y productivas permanecen pendientes.

La implementación requerirá validaciones de autorización, disponibilidad, duplicidad y saldo, así como operaciones consistentes de confirmación y consumo de créditos.

#### CU-11 · Observaciones y límites

- Cada reserva corresponderá a una única plaza para el propio usuario.
- Los eventos generales no exigirán membresía activa.
- Los eventos exclusivos sí exigirán membresía activa en el momento de la confirmación.
- La expiración posterior de una membresía no invalidará una reserva exclusiva ya confirmada.
- Las validaciones deberán ejecutarse en el backend, incluso si la interfaz impide iniciar operaciones no autorizadas.
- La consulta y cancelación de reservas propias se documentan en CU-14.
- La gestión y cancelación completa de eventos se documentan en CU-17.

---

### CU-12 · Reservar una plaza en una salida organizada

**Estado:** IMPLEMENTADO Y VERIFICADO LOCALMENTE EN EL ALCANCE DE I05.3

La confirmación propia y su consulta desde IF-08 se describen en el [cierre local de I05.3](10_bitacora_de_desarrollo.md#i053--cierre-local-de-reservas-de-salidas-organizadas); la consulta de IF-17 se incorpora en I05.5 y la cancelación individual se incorpora después en I05.6.

| Campo                   | Descripción                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| Identificador           | CU-12                                                                                      |
| Nombre                  | Reservar una plaza en una salida organizada                                                |
| Actor principal         | Socio con membresía activa                                                                 |
| Otros actores           | Gestor y administrador general cuando actúen como usuarios y dispongan de membresía activa |
| Requisitos relacionados | R08F01, R08F02, R10F01, R10F02, R04F06                                                     |

#### CU-12 · Descripción

Permite reservar una plaza en una salida en moto organizada por CafeRacer, vinculada obligatoriamente a una ruta.

La participación está reservada a usuarios con una membresía activa, independientemente de que la salida tenga un coste en créditos o sea gratuita.

#### CU-12 · Precondiciones

- El usuario debe estar autenticado, tener una cuenta activa y disponer de una membresía vigente.
- La salida debe encontrarse publicada, no cancelada y asociada a un establecimiento activo.
- Debe disponer de una ruta asociada válida.
- El periodo de inscripción debe estar abierto: apertura incluida y cierre excluido, con cierre anterior o igual al inicio de la actividad. En el cierre exacto no se admite la reserva.

#### CU-12 · Flujo principal

1. El usuario accede a la ficha de una salida organizada.
2. El sistema muestra sus fechas, punto de encuentro, información del recorrido, condiciones de participación, disponibilidad y coste.
3. El usuario solicita reservar una plaza.
4. El sistema comprueba que la cuenta está activa y que la membresía se encuentra vigente.
5. El sistema verifica la disponibilidad de la salida, la apertura del periodo de inscripción y la ausencia de otra reserva confirmada del mismo usuario.
6. Si existe coste, comprueba que el usuario dispone de créditos suficientes.
7. El usuario confirma la operación.
8. Al recibir la confirmación, el backend vuelve a comprobar la vigencia de la membresía, la disponibilidad, la ausencia de duplicados y el saldo. Si se cumplen las condiciones, registra la reserva y el consumo de créditos correspondiente mediante una operación consistente.
9. La aplicación informa de que la reserva ha quedado confirmada.

#### CU-12 · Flujos alternativos y excepciones

- **FA-01 · Membresía inactiva:** se rechaza la reserva si la membresía no existe, está pendiente o ha expirado.
- **FA-02 · Salida no disponible:** se rechaza la operación si no está publicada, está cancelada, pertenece a un establecimiento inactivo o su periodo de inscripción no está abierto.
- **FA-03 · Sin plazas o reserva duplicada:** no se permite superar la capacidad ni mantener dos reservas confirmadas para la misma salida.
- **FA-04 · Saldo insuficiente:** se rechaza una reserva con coste cuando el usuario no dispone de créditos suficientes.
- **FA-05 · Salida gratuita:** se confirma la reserva sin descontar créditos.
- **FA-06 · Error o concurrencia:** las operaciones simultáneas o fallidas no deben producir sobreocupación, reservas duplicadas ni movimientos inconsistentes.

#### CU-12 · Postcondiciones

- La reserva válida queda confirmada y ocupa una plaza.
- Se registra el consumo de créditos cuando exista.
- Se conserva la relación con la salida y, a través de esta, con la ruta asociada.
- Las operaciones rechazadas no modifican indebidamente reservas ni saldos.

#### CU-12 · Datos de entrada

- Identificador de la salida organizada.
- Solicitud y confirmación de reserva desde la cuenta autenticada.

#### CU-12 · Datos de salida

- Resultado de la reserva.
- Identificación y estado de la reserva.
- Información de la salida y del punto de encuentro.
- Créditos consumidos, cuando corresponda.

#### CU-12 · Entidades y tablas implicadas

Entidades conceptuales: usuario, membresía, establecimiento, salida organizada, ruta, reserva, saldo y movimiento de créditos.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-12 · Interfaces implicadas

- Ficha pública de salida organizada.
- Acción y confirmación de reserva.
- Presentación del resultado.

**Diseño y componentes:** IF-08, con el alcance local de I05.3.

#### CU-12 · Componentes y clases

**Implementación local:** confirmación de una plaza en una salida según el cierre de [I05.3](10_bitacora_de_desarrollo.md#i053--cierre-local-de-reservas-de-salidas-organizadas).

La implementación requerirá validación de la membresía, disponibilidad, capacidad, duplicidad y créditos, además de una confirmación consistente de la reserva.

#### CU-12 · Observaciones y límites

- La membresía activa será obligatoria aunque la salida tenga un coste de cero créditos.
- Cada reserva corresponderá a una única plaza del usuario.
- La ruta vinculada podrá estar publicada en el catálogo general o permanecer bajo gestión del establecimiento organizador.
- La reserva de una salida no publicará automáticamente su ruta.
- La expiración de la membresía después de confirmar una reserva no cancelará dicha reserva.
- La descarga de archivos GPX se documenta en CU-15 y mantiene sus propias condiciones de acceso.
- La consulta y cancelación de reservas propias se documentan en CU-14.
- La gestión de salidas organizadas se documenta en CU-18.

---

### CU-13 · Reservar una plaza de aparcamiento

**Estado:** IMPLEMENTADO Y VERIFICADO LOCALMENTE EN I05.1/I05.4 — CONSULTA, CONFIRMACIÓN DE APARCAMIENTO Y CONSUMO; SIN VERIFICACIÓN GLOBAL NI DESPLIEGUE ACREDITADO DE ESTE RECORRIDO

| Campo                   | Descripción                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------- |
| Identificador           | CU-13                                                                                  |
| Nombre                  | Reservar una plaza de aparcamiento                                                     |
| Actor principal         | Usuario registrado                                                                     |
| Otros actores           | Socio con membresía activa; gestor y administrador general cuando actúen como usuarios |
| Requisitos relacionados | R09F01, R09F02, R10F01, R10F02, R04F06                                                 |

#### CU-13 · Descripción

Permite reservar una plaza genérica de aparcamiento para motos dentro de un bloque de disponibilidad asociado a un establecimiento CafeRacer.

Cada bloque dispone de una fecha, franja horaria, capacidad y posible coste en créditos.

#### CU-13 · Precondiciones

- El usuario debe estar autenticado y disponer de una cuenta activa.
- El establecimiento correspondiente debe encontrarse activo.
- El bloque debe existir, no estar cancelado y tener una franja horaria cuyo inicio sea posterior al momento de la reserva.
- Deben existir plazas disponibles.

#### CU-13 · Flujo principal

1. El usuario accede a la consulta de disponibilidad de aparcamiento.
2. Selecciona un establecimiento y consulta sus bloques disponibles.
3. El sistema muestra las fechas, franjas horarias, plazas disponibles y costes correspondientes.
4. El usuario selecciona un bloque y solicita una reserva.
5. El sistema comprueba la cuenta, la disponibilidad, la capacidad y la ausencia de otra reserva confirmada del usuario para el mismo bloque.
6. Si existe coste, verifica que el usuario dispone de créditos suficientes.
7. El usuario confirma la operación.
8. Al recibir la confirmación, el backend vuelve a comprobar el horario, la disponibilidad, la capacidad, la ausencia de duplicados y el saldo. Si se cumplen las condiciones, registra la reserva y el consumo de créditos correspondiente mediante una operación consistente.
9. La aplicación presenta el resultado de la reserva.

#### CU-13 · Flujos alternativos y excepciones

- **FA-01 · Bloque completo:** se rechaza la reserva cuando no existen plazas disponibles.
- **FA-02 · Franja iniciada:** no se admiten nuevas reservas una vez alcanzado el comienzo del bloque.
- **FA-03 · Bloque cancelado o establecimiento inactivo:** se impide confirmar la operación.
- **FA-04 · Reserva duplicada:** no se permite mantener dos reservas confirmadas para el mismo bloque.
- **FA-05 · Saldo insuficiente:** se rechaza la reserva con coste sin consumir créditos.
- **FA-06 · Bloque gratuito:** la reserva se confirma sin débito de créditos.
- **FA-07 · Error o concurrencia:** no se permite superar la capacidad ni generar reservas o consumos duplicados.

#### CU-13 · Postcondiciones

- La reserva válida queda confirmada y ocupa una plaza de la capacidad del bloque.
- La disponibilidad se actualiza.
- Se registra el movimiento de créditos correspondiente cuando exista coste.
- Las operaciones rechazadas no modifican indebidamente la reserva ni el saldo.

#### CU-13 · Datos de entrada

- Identificador del establecimiento y del bloque seleccionado.
- Solicitud y confirmación de reserva desde la cuenta autenticada.

#### CU-13 · Datos de salida

- Resultado e identificación de la reserva.
- Establecimiento, fecha y franja horaria reservados.
- Estado de la reserva.
- Créditos consumidos, cuando corresponda.

#### CU-13 · Entidades y tablas implicadas

Entidades conceptuales: usuario, establecimiento, bloque de aparcamiento, reserva, saldo y movimiento de créditos.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); disponibilidad, confirmación y consumo de aparcamiento implementados localmente.

#### CU-13 · Interfaces implicadas

- Consulta privada de disponibilidad de aparcamiento.
- Selección de bloque y confirmación de reserva.
- Presentación del resultado.

**Diseño y componentes:** véase 2.5; consulta IF-18 implementada en I05.1 y selección, revisión expresa, confirmación y resultado en I05.4, con actualización de disponibilidad/créditos y comprobación de resultados inciertos.

#### CU-13 · Componentes y clases

La consulta previa se implementa en I05.1 según el [estado de API-B08](api/b08_aparcamiento.md#estado-de-implementación-al-cierre-de-i051). El servicio `reservations`, el POST de aparcamiento e IF-18 implementan la confirmación y su consumo en una transacción, con el [alcance local y límites de I05.4](api/b09_reservas.md#estado-de-implementación-al-cierre-de-i054). Las consultas propias permiten comprobar el estado persistido ante una respuesta incierta sin reenviar automáticamente la operación; las [evidencias por unidad](10_bitacora_de_desarrollo.md#i054--cierre-local-de-confirmación-de-reservas-de-aparcamiento) no acreditan otros tipos de reserva ni cancelaciones.

Se consulta la disponibilidad efectiva de los bloques y se aplican comprobaciones de horario, capacidad, duplicidad y saldo antes de confirmar la reserva.

#### CU-13 · Observaciones y límites

- No se requiere membresía activa para reservar aparcamiento.
- Los bloques admiten reservas desde su creación, sin publicación adicional.
- Cada reserva corresponde a una única plaza genérica, sin asignación de un hueco físico concreto.
- La disponibilidad tendrá en cuenta únicamente las reservas confirmadas.
- La gestión y cancelación completa de bloques se documentan en CU-20.
- La consulta y cancelación de reservas propias se documentan en CU-14.

---

### CU-14 · Consultar y cancelar reservas propias

**Estado:** CONSULTA Y CANCELACIÓN VOLUNTARIA IMPLEMENTADAS Y VERIFICADAS LOCALMENTE; VERIFICACIÓN GLOBAL PENDIENTE

| Campo                   | Descripción                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| Identificador           | CU-14                                                                                         |
| Nombre                  | Consultar y cancelar reservas propias                                                         |
| Actor principal         | Usuario registrado                                                                            |
| Otros actores           | Socio con membresía activa; gestor y administrador general respecto a sus reservas personales |
| Requisitos relacionados | R10F01, R10F03, R10F04, R10F05, R04F07                                                        |

#### CU-14 · Descripción

Permite consultar las reservas propias, identificar su estado y cancelar voluntariamente una reserva confirmada cuando se cumplan los plazos establecidos.

Las cancelaciones válidas devolverán los créditos efectivamente consumidos por la reserva, cuando corresponda.

#### CU-14 · Precondiciones

- El usuario debe estar autenticado y disponer de una cuenta activa.
- Para cancelar una reserva, esta debe pertenecer al usuario y encontrarse confirmada.
- La cancelación debe solicitarse dentro del plazo permitido para el tipo de recurso.

#### CU-14 · Flujo principal

1. El usuario accede a su apartado de reservas.
2. El sistema recupera las reservas asociadas a su cuenta.
3. La aplicación muestra las reservas confirmadas y canceladas, identificando el recurso y su estado.
4. Si desea cancelar una reserva, el usuario selecciona una reserva confirmada. Si únicamente quiere consultar sus reservas, el caso finaliza sin realizar modificaciones.
5. El sistema comprueba su titularidad y el plazo aplicable.
6. El usuario solicita la cancelación.
7. El sistema cambia el estado de la reserva a cancelada.
8. Si existió consumo de créditos, el sistema registra la devolución de la cantidad efectivamente consumida.
9. La aplicación muestra el resultado y mantiene la reserva en el historial.

#### CU-14 · Flujos alternativos y excepciones

- **FA-01 · Cancelación de evento:** se permite hasta 24 horas antes de la fecha y hora de inicio, incluido el límite exacto.
- **FA-02 · Cancelación de salida organizada:** se aplica el mismo plazo de 24 horas antes del inicio.
- **FA-03 · Cancelación de aparcamiento:** se permite hasta antes del comienzo de la franja reservada.
- **FA-04 · Fuera de plazo:** se rechaza la cancelación voluntaria y se conserva la reserva confirmada.
- **FA-05 · Reserva ajena o ya cancelada:** se rechaza la operación sin alterar los datos.
- **FA-06 · Reserva gratuita:** la cancelación válida no genera ningún reintegro de créditos.
- **FA-07 · Error de devolución:** la cancelación y los movimientos de créditos no deben quedar en estados incompatibles.

#### CU-14 · Postcondiciones

- La consulta permite conocer las reservas propias y sus estados.
- Una reserva cancelada deja de ocupar plaza y permanece en el historial.
- Los créditos consumidos se devuelven cuando corresponda, vinculando la devolución al movimiento original.
- No se producen devoluciones duplicadas.

#### CU-14 · Datos de entrada

- Solicitud de consulta desde la cuenta autenticada.
- Identificador de la reserva seleccionada.
- Solicitud de cancelación, cuando corresponda.

#### CU-14 · Datos de salida

- Relación de reservas propias, confirmadas y canceladas.
- Información del recurso, establecimiento, fechas y estado.
- Resultado de la cancelación.
- Créditos devueltos, cuando corresponda.

#### CU-14 · Entidades y tablas implicadas

Entidades conceptuales: usuario, reserva, evento, salida organizada, bloque de aparcamiento, saldo y movimiento de créditos.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); consultas propias y cancelación individual de los tres tipos implementadas localmente.

#### CU-14 · Interfaces implicadas

- Área privada de reservas propias.
- Consulta del estado e información de cada reserva.
- Acción de cancelación voluntaria y presentación del resultado.

**Diseño y componentes:** véase 2.5; IF-17 implementa consulta propia, detalle y cancelación voluntaria; las evidencias figuran en el [cierre de I05.6](10_bitacora_de_desarrollo.md#i056--cierre-local-de-cancelaciones-y-reintegros).

#### CU-14 · Componentes y clases

El backend `reservations` implementa listado y detalle propios de los tres tipos con titularidad, paginación, historial y `canCancel`; IF-17 incorpora su consulta. Véase el [estado de API-B09](api/b09_reservas.md#estado-de-implementación-al-cierre-local-de-i055). I05.6 añade cancelación voluntaria y devolución histórica; la verificación global permanece pendiente.

#### CU-14 · Observaciones y límites

- El usuario únicamente podrá consultar y cancelar sus propias reservas.
- Las reservas canceladas no se eliminarán físicamente.
- La devolución utilizará los créditos efectivamente consumidos, con independencia del coste actual del recurso.
- La expiración de una membresía no invalidará una reserva exclusiva previamente confirmada ni impedirá su cancelación voluntaria dentro del plazo, siempre que la cuenta continúe activa.
- La desactivación administrativa de una cuenta provocará la cancelación automática de sus reservas futuras confirmadas y la devolución de los créditos consumidos, conforme a R10F05.
- La cancelación administrativa de reservas individuales se documentará en CU-21.
- Las cancelaciones completas de eventos, salidas y bloques se documentarán en sus respectivos casos de gestión.

---

### CU-15 · Descargar un archivo GPX

**Estado:** DESCARGA AUTORIZADA DE GPX CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I06.1.

| Campo                   | Descripción                |
| ----------------------- | -------------------------- |
| Identificador           | CU-15                      |
| Nombre                  | Descargar un archivo GPX   |
| Actor principal         | Socio con membresía activa |
| Requisitos relacionados | R06F05                     |

#### CU-15 · Descripción

Permite la descarga ordinaria de un GPX asociado a una ruta, con membresía activa y las condiciones de acceso al recurso. La revisión administrativa directa, sin membresía, corresponde a CU-27 y API-183; no modifica el acceso desde salidas de este caso de uso.

La descarga puede realizarse desde una ruta publicada o desde una salida organizada accesible que utilice una ruta no publicada.

#### CU-15 · Precondiciones

- El usuario debe estar autenticado y disponer de una cuenta activa.
- Su membresía debe encontrarse vigente.
- La ruta debe tener asociado un archivo GPX.
- El recurso desde el que se solicita la descarga debe encontrarse dentro del ámbito de acceso autorizado.

#### CU-15 · Flujo principal

1. El usuario accede a la ficha de una ruta publicada que dispone de un archivo GPX.
2. Selecciona la acción de descarga.
3. El sistema identifica al usuario autenticado y comprueba que su cuenta y membresía están activas.
4. El sistema comprueba que la ruta puede consultarse en ese contexto y que dispone de un archivo GPX asociado.
5. El sistema autoriza y proporciona el archivo.
6. El usuario obtiene el GPX para utilizarlo fuera de CafeRacer.

#### CU-15 · Flujos alternativos y excepciones

- **FA-01 · Descarga desde una salida organizada:** el usuario accede a una salida accesible cuya ruta no está publicada en el catálogo general. Si existe GPX y dispone de membresía activa, puede descargarlo desde ese contexto autorizado.
- **FA-02 · Usuario sin membresía activa:** se rechaza la descarga.
- **FA-03 · Ruta sin GPX:** no se ofrece una descarga, aunque la información de la ruta permanece disponible.
- **FA-04 · Ruta no publicada sin contexto autorizado:** se rechaza el acceso al archivo.
- **FA-05 · Acceso directo no autorizado:** se impide descargar el recurso mediante una petición directa que intente eludir las comprobaciones de permisos.

#### CU-15 · Postcondiciones

- El usuario autorizado obtiene el archivo GPX correspondiente.
- La ruta y el archivo original no se modifican.
- La descarga no altera el estado de la membresía ni consume créditos.
- No se publica una ruta como consecuencia de descargar su archivo.

#### CU-15 · Datos de entrada

- Identificador de la ruta o del recurso que permite acceder a ella.
- Solicitud de descarga desde la cuenta autenticada.

#### CU-15 · Datos de salida

- Archivo GPX asociado a la ruta, cuando la descarga esté autorizada.
- Información de error o denegación cuando no se cumplan las condiciones.

#### CU-15 · Entidades y tablas implicadas

Entidades conceptuales: usuario, membresía, ruta, archivo GPX y salida organizada cuando corresponda.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-15 · Interfaces implicadas

- Ficha pública de ruta.
- Ficha de salida organizada.
- Acción de descarga del archivo GPX.

**Diseño y componentes:** IF-05 e IF-08, con el alcance local de I06.1.

#### CU-15 · Componentes y clases

**Implementación local:** descarga autorizada de GPX según el cierre de [I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx).

Se requerirá una operación protegida que compruebe la identidad, vigencia de membresía y condiciones de acceso antes de proporcionar el archivo.

#### CU-15 · Observaciones y límites

- La descarga ordinaria de este caso de uso requiere membresía activa; la revisión administrativa directa de CU-27 tiene la excepción aprobada de API-183.
- La consulta pública de las rutas no concede por sí sola permiso de descarga.
- Una ruta no publicada podrá proporcionar su GPX desde una salida organizada autorizada, sin pasar a formar parte del catálogo general.
- La existencia de una dirección directa al archivo no permitirá eludir las restricciones aplicadas en el backend.
- CafeRacer no generará archivos GPX automáticamente.
- La incorporación y sustitución de archivos GPX corresponden a los perfiles de gestión autorizados y se documentarán en CU-19 y CU-27.

---

### CU-16 · Gestionar información operativa del establecimiento

**Estado:** IMPLEMENTACIÓN LOCAL DE INFORMACIÓN OPERATIVA Y SERVICIOS VERIFICADA — GALERÍAS INCORPORADAS EN I06.1. VERIFICACIÓN INTEGRAL EN PRODUCTION NO ACREDITADA.

API-151–API-153 e IF-19 están implementadas localmente; el [cierre de I03.5](10_bitacora_de_desarrollo.md#i035--cierre-local-de-gestión-de-establecimientos-y-servicios) delimita permisos, pruebas y dependencias de imágenes.

| Campo                   | Descripción                                         |
| ----------------------- | --------------------------------------------------- |
| Identificador           | CU-16                                               |
| Nombre                  | Gestionar información operativa del establecimiento |
| Actor principal         | Gestor de establecimiento                           |
| Otros actores           | Administrador general                               |
| Requisitos relacionados | R05F04                                              |

#### CU-16 · Descripción

Permite consultar y modificar la información relacionada con el funcionamiento habitual de un establecimiento CafeRacer.

El gestor podrá actualizar únicamente los datos operativos del establecimiento que tenga asignado. La información estructural o corporativa quedará reservada al administrador general.

#### CU-16 · Precondiciones

- El actor debe estar autenticado y disponer de permisos de gestión.
- El gestor debe tener un establecimiento asignado.
- El establecimiento debe existir y encontrarse dentro del ámbito autorizado del actor.

#### CU-16 · Flujo principal

1. El gestor accede al área privada de gestión de su establecimiento.
2. El sistema identifica el establecimiento que tiene asignado y muestra su información operativa.
3. El gestor selecciona los datos que desea modificar.
4. Actualiza horarios, información de contacto, imágenes, disponibilidad operativa de los servicios existentes o avisos operativos.
5. El sistema valida los datos introducidos y los permisos del actor.
6. El sistema guarda los cambios autorizados.
7. La aplicación muestra la información actualizada.

#### CU-16 · Flujos alternativos y excepciones

- **FA-01 · Datos no válidos:** se rechaza la modificación y se informa del error.
- **FA-02 · Información estructural:** se impide modificar el nombre comercial, la descripción general, dirección, coordenadas o configuración estructural del establecimiento y de sus servicios mediante las operaciones del gestor.
- **FA-03 · Establecimiento ajeno:** se rechaza cualquier intento de modificar información de otro establecimiento.
- **FA-04 · Administración general:** el administrador general podrá modificar los datos operativos de cualquier establecimiento autorizado.

#### CU-16 · Postcondiciones

- Los cambios válidos quedan almacenados.
- La información estructural permanece inalterada.
- Las operaciones realizadas quedan sujetas a la trazabilidad prevista para las modificaciones administrativas.

#### CU-16 · Datos de entrada

- Identificación del establecimiento gestionado.
- Nuevos valores de los datos operativos permitidos.

#### CU-16 · Datos de salida

- Información operativa actualizada.
- Confirmación de la modificación o mensajes de error.

#### CU-16 · Entidades y tablas implicadas

Entidades conceptuales: establecimiento, información operativa, servicios concretos del establecimiento y recursos de imágenes.

**Tablas y relaciones concretas:** véase el apartado 4 del [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); gestión operativa local implementada.

#### CU-16 · Interfaces implicadas

- Área privada de gestión del establecimiento.
- Consulta y edición de información operativa.

**Diseño y componentes:** véanse IF-19 en [navegación](07_navegacion_e_interfaces.md#35-inventario-de-gestión-de-establecimientos--cu-16cu-22) y el cierre de I03.5.

#### CU-16 · Componentes y clases

**Definición técnica:** operaciones protegidas, validación y comprobación del establecimiento asignado implementadas según [API-B05](api/b05_gestion_y_localizacion_de_establecimientos.md#api-b053--gestión-operativa-y-servicios).

#### CU-16 · Observaciones y límites

- El gestor no podrá modificar información corporativa o estructural; respecto a los servicios existentes, solo podrá actualizar su disponibilidad operativa. Esta información no sustituye los bloques de aparcamiento de R09.
- La comprobación del establecimiento autorizado deberá realizarse en el backend.
- La creación, activación y desactivación de establecimientos corresponden al administrador general y se documentan en CU-23.
- La gestión de eventos, salidas, rutas y aparcamiento se documenta en sus respectivos casos.

---

### CU-17 · Gestionar eventos del establecimiento

**Estado:** GESTIÓN, PUBLICACIÓN Y CANCELACIÓN COMPLETA DE EVENTOS CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I03.7. IMÁGENES EN I06.1.

| Campo                   | Descripción                                    |
| ----------------------- | ---------------------------------------------- |
| Identificador           | CU-17                                          |
| Nombre                  | Gestionar eventos del establecimiento          |
| Actor principal         | Gestor de establecimiento                      |
| Otros actores           | Administrador general                          |
| Requisitos relacionados | R07F01, R07F03, R07F04, R07F05, R10F05, R04F07 |

#### CU-17 · Descripción

Permite crear, consultar, modificar, publicar, retirar y cancelar eventos de CafeRacer.

El gestor administrará los eventos de su establecimiento y podrá determinar su modalidad: informativa, reservable general o reservable exclusiva para socios activos.

#### CU-17 · Precondiciones

- El actor debe estar autenticado y disponer de permisos de gestión.
- El establecimiento organizador debe pertenecer al ámbito autorizado.
- Las operaciones sobre eventos existentes deben respetar sus estados y las reservas confirmadas.

#### CU-17 · Flujo principal

1. El gestor accede a la gestión de eventos de su establecimiento.
2. El sistema muestra los eventos existentes y sus estados.
3. El gestor selecciona la creación de un evento.
4. Introduce título, descripción, fechas y horas de inicio y finalización prevista, imágenes y modalidad.
5. Si el evento admite reservas, establece capacidad, periodo de inscripción y coste en créditos.
6. El sistema valida la información y registra el evento.
7. El gestor solicita su publicación.
8. El sistema comprueba que los datos necesarios están completos y publica el evento.
9. El evento queda disponible en la agenda pública conforme a su modalidad.

#### CU-17 · Flujos alternativos y excepciones

- **FA-01 · Evento informativo:** se crea sin capacidad reservable, periodo de inscripción ni coste en créditos.
- **FA-02 · Modificación:** el gestor actualiza los datos de un evento existente, aplicando las restricciones correspondientes a su estado y reservas. Podrá convertirlo de reservable a informativo si no tiene reservas confirmadas, aunque conserve canceladas; se mantienen estas y sus referencias históricas y se dejan ausentes capacidad, periodo de inscripción y coste. La comprobación y el cambio se coordinan transaccionalmente con confirmaciones concurrentes.
- **FA-03 · Evento con reservas confirmadas:** se permite modificar descripciones e imágenes y ajustar la capacidad sin reducirla por debajo de las reservas confirmadas. Se bloquean los cambios de fechas, horas de inicio y finalización prevista, establecimiento, modalidad de acceso y coste en créditos.
- **FA-04 · Retirada de publicación:** se retira un evento del catálogo cuando no existen reservas futuras confirmadas. La retirada conserva el recurso y su historial.
- **FA-05 · Cancelación completa:** antes de la finalización prevista, el gestor cancela el evento. El sistema cancela las reservas confirmadas asociadas, devuelve los créditos efectivamente consumidos y conserva el historial.
- **FA-06 · Evento finalizado:** se rechaza su cancelación administrativa cuando se ha alcanzado la fecha y hora de finalización prevista, aunque no tenga reservas confirmadas.
- **FA-07 · Operación no autorizada o inválida:** se rechaza una gestión sobre otro establecimiento o una operación que incumpla las reglas del evento.
- **FA-08 · Fallo durante la cancelación:** el sistema debe impedir estados inconsistentes entre el evento, sus reservas y los movimientos de créditos.

#### CU-17 · Postcondiciones

- Los eventos creados o modificados conservan sus datos válidos. La conversión a informativo mantiene las reservas canceladas y sus referencias históricas, no admite nuevas reservas y no deja reservas confirmadas incompatibles con la nueva modalidad.
- Los eventos publicados quedan disponibles para consulta pública.
- Los eventos retirados o cancelados conservan su información histórica.
- Las cancelaciones válidas mantienen la consistencia de las reservas y los movimientos de créditos.

#### CU-17 · Datos de entrada

- Identificador del evento, cuando corresponda.
- Título, descripción, establecimiento, modalidad, fechas y horas, imágenes y datos de reserva.
- Solicitudes de creación, modificación, publicación, retirada o cancelación.

#### CU-17 · Datos de salida

- Información y estado del evento.
- Confirmación de las operaciones realizadas.
- Resultado de la cancelación y sus efectos sobre reservas y créditos, cuando corresponda.
- Mensajes de error o restricciones aplicables.

#### CU-17 · Entidades y tablas implicadas

Entidades conceptuales: establecimiento, evento, reserva, usuario, saldo y movimientos de créditos, y recursos de imágenes.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-17 · Interfaces implicadas

- Listado administrativo de eventos.
- Formulario de creación y edición.
- Acciones de publicación, retirada y cancelación.
- Consulta del estado del evento y de sus reservas asociadas.

**Diseño y componentes:** IF-20, con el alcance local de I03.7.

#### CU-17 · Componentes y clases

**Implementación local:** gestión, publicación y cancelación completa de eventos según el cierre de [I03.7](10_bitacora_de_desarrollo.md#i037--cierre-local-de-gestión-de-eventos-y-salidas-organizadas).

Se requerirán operaciones protegidas de gestión de eventos, validaciones específicas por modalidad y controles transaccionales sobre reservas confirmadas, incluida la conversión a informativo y su coordinación con nuevas reservas.

La cancelación completa deberá integrarse de manera consistente con los sistemas de reservas y créditos.

#### CU-17 · Observaciones y límites

- En eventos reservables, la inscripción usa `[apertura, cierre)`, con apertura anterior al cierre y cierre anterior o igual al inicio de la actividad. Crear o modificar exige respetar este calendario; el cierre exacto no admite reservas.

- El gestor podrá definir y publicar directamente cualquiera de las tres modalidades sin aprobación previa del administrador general.
- Los eventos reservables admitirán un coste de cero créditos.
- La capacidad nunca podrá quedar por debajo del número de reservas confirmadas.
- La retirada de publicación y la cancelación son operaciones distintas.
- La cancelación completa estará permitida únicamente antes de la finalización prevista, incluso si el evento ya ha comenzado.
- No se eliminarán físicamente los eventos ni sus registros históricos como consecuencia de una retirada o cancelación.
- La reserva de plazas por usuarios se documenta en CU-11.
- La consulta y cancelación administrativa de reservas individuales se documenta en CU-21.

---

### CU-18 · Gestionar salidas organizadas

**Estado:** GESTIÓN, PUBLICACIÓN Y CANCELACIÓN COMPLETA DE SALIDAS CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I03.7. IMÁGENES EN I06.1.

| Campo                   | Descripción                                            |
| ----------------------- | ------------------------------------------------------ |
| Identificador           | CU-18                                                  |
| Nombre                  | Gestionar salidas organizadas                          |
| Actor principal         | Gestor de establecimiento                              |
| Otros actores           | Administrador general                                  |
| Requisitos relacionados | R08F01, R08F03, R08F04, R08F05, R06F06, R10F05, R04F07 |

#### CU-18 · Descripción

Permite crear, consultar, modificar, publicar, retirar y cancelar salidas en moto organizadas por los establecimientos CafeRacer.

Cada salida debe estar vinculada obligatoriamente a una ruta existente y su reserva requiere una membresía activa.

#### CU-18 · Precondiciones

- El actor debe estar autenticado y disponer de permisos de gestión.
- El establecimiento organizador debe pertenecer a su ámbito autorizado.
- Debe existir una ruta autorizada con recorrido completo, salida y llegada únicas y correctamente ordenadas.

#### CU-18 · Flujo principal

1. El gestor accede a la gestión de salidas organizadas de su establecimiento.
2. El sistema muestra las salidas existentes.
3. El gestor solicita crear una nueva salida.
4. Introduce título, descripción, fechas y horas de inicio y finalización prevista, punto de encuentro, capacidad, periodo de inscripción, coste y condiciones de participación.
5. Selecciona una ruta publicada del catálogo general o una ruta no publicada que continúe bajo gestión de su establecimiento.
6. El sistema valida la información, la ruta y los permisos correspondientes.
7. El sistema registra la salida asociada a su establecimiento y ruta.
8. El gestor solicita su publicación.
9. El sistema publica la salida para su consulta pública.

#### CU-18 · Flujos alternativos y excepciones

- **FA-01 · Ruta no válida o no autorizada:** se rechaza la creación si falta la ruta, está incompleta o desordenada, o el gestor intenta utilizar una ruta no publicada de otro establecimiento.
- **FA-02 · Modificación de salida:** el gestor actualiza su información respetando las restricciones aplicables.
- **FA-03 · Salida con reservas confirmadas:** se permite modificar descripciones e imágenes y ajustar la capacidad sin reducirla por debajo de las plazas confirmadas. Se bloquean los cambios de fechas, horas de inicio y finalización prevista, punto de encuentro, establecimiento, ruta asociada y coste en créditos.
- **FA-04 · Retirada de publicación:** se retira la salida cuando no existen reservas futuras confirmadas, conservando sus datos e historial.
- **FA-05 · Cancelación completa:** antes de su finalización prevista, el gestor cancela la salida. El sistema cancela las reservas confirmadas y devuelve los créditos efectivamente consumidos.
- **FA-06 · Salida finalizada:** se rechaza su cancelación administrativa una vez alcanzada la finalización prevista, aunque no tenga reservas confirmadas.
- **FA-07 · Información inválida:** se rechazan fechas incoherentes, capacidades no válidas, costes negativos u otros datos obligatorios incompletos.
- **FA-08 · Fallo durante la cancelación:** la operación no debe dejar estados incompatibles entre salida, reservas y créditos.

#### CU-18 · Postcondiciones

- La salida válida queda registrada con su establecimiento y ruta asociados.
- Una salida publicada queda disponible para consulta pública.
- La cancelación válida impide nuevas reservas y gestiona consistentemente las reservas y créditos asociados.
- La información histórica y la relación con la ruta se conservan.

#### CU-18 · Datos de entrada

- Identificador de la salida, cuando corresponda.
- Datos descriptivos, fechas y horas, punto de encuentro, capacidad, periodo de inscripción, coste y condiciones de participación.
- Identificador de la ruta seleccionada.
- Solicitudes de creación, edición, publicación, retirada o cancelación.

#### CU-18 · Datos de salida

- Información de la salida y su estado.
- Identificación del establecimiento y ruta asociados.
- Resultado de las operaciones de gestión.
- Información de cancelaciones y devoluciones, cuando corresponda.

#### CU-18 · Entidades y tablas implicadas

Entidades conceptuales: establecimiento, salida organizada, ruta, reserva, usuario, saldo, movimientos de créditos e imágenes.

**Tablas y relaciones concretas:** definidas en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-18 · Interfaces implicadas

- Listado administrativo de salidas organizadas.
- Formulario de creación y edición.
- Selección de ruta.
- Acciones de publicación, retirada y cancelación.

**Diseño y componentes:** IF-21, con el alcance local de I03.7.

#### CU-18 · Componentes y clases

**Implementación local:** gestión, publicación y cancelación completa de salidas según el cierre de [I03.7](10_bitacora_de_desarrollo.md#i037--cierre-local-de-gestión-de-eventos-y-salidas-organizadas).

Se requerirán operaciones de gestión de salidas, validación de rutas asociadas, control de permisos y protección de condiciones esenciales cuando existan reservas confirmadas.

#### CU-18 · Observaciones y límites

- En las salidas organizadas, la inscripción usa `[apertura, cierre)`, con apertura anterior al cierre y cierre anterior o igual al inicio de la actividad. Crear o modificar exige respetar este calendario; el cierre exacto no admite reservas.

- Todas las salidas organizadas requieren una ruta asociada y membresía activa para reservar.
- Los gestores podrán publicar directamente las salidas de su establecimiento.
- La ruta podrá ser pública o permanecer bajo gestión local, sin publicarse automáticamente por asociarla a una salida.
- La reutilización de una ruta en varias salidas estará permitida.
- La protección del recorrido de una ruta asociada a salidas no finalizadas con reservas confirmadas se desarrolla en R06 y CU-19.
- La retirada y cancelación conservarán la relación histórica con la ruta.
- La creación de salidas por usuarios, socios o grupos externos queda fuera del alcance inicial.
- La reserva de plazas se documenta en CU-12.

---

### CU-19 · Crear y gestionar rutas del establecimiento

**Estado:** GESTIÓN LOCAL DE RUTAS Y PUNTOS CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I03.6. IMÁGENES Y GPX EN I06.1.

| Campo                   | Descripción                                                    |
| ----------------------- | -------------------------------------------------------------- |
| Identificador           | CU-19                                                          |
| Nombre                  | Crear y gestionar rutas del establecimiento                    |
| Actor principal         | Gestor de establecimiento                                      |
| Otros actores           | Administrador general, mediante sus permisos de gestión global |
| Requisitos relacionados | R06F01, R06F03, R06F05, R06F06                                 |

#### CU-19 · Descripción

Permite crear y modificar rutas para utilizarlas en las actividades organizadas por un establecimiento CafeRacer.

Las rutas creadas por un gestor permanecen inicialmente fuera del catálogo público y bajo gestión de su establecimiento, hasta que una eventual primera publicación oficial transfiera su responsabilidad a la administración central.

#### CU-19 · Precondiciones

- El gestor debe estar autenticado y disponer de un establecimiento asignado.
- Para modificar una ruta existente, esta debe continuar bajo gestión de su establecimiento.
- Las modificaciones deben respetar las restricciones derivadas de las salidas organizadas vinculadas.

#### CU-19 · Flujo principal

1. El gestor accede a la gestión de rutas de su establecimiento.
2. El sistema muestra las rutas relacionadas con su establecimiento y diferencia las que todavía puede administrar.
3. El gestor selecciona la creación de una ruta.
4. Introduce nombre, descripciones, zona geográfica y características del recorrido.
5. Establece los puntos de salida y llegada y, cuando corresponda, los puntos intermedios en su orden.
6. Puede incorporar imágenes y un archivo GPX válido.
7. El sistema comprueba los datos obligatorios y los permisos.
8. El sistema registra la ruta como no publicada y bajo gestión del establecimiento.
9. La ruta queda disponible para salidas autorizadas cuando su recorrido esté completo y correctamente ordenado; en otro caso se conserva como borrador incompleto.

#### CU-19 · Flujos alternativos y excepciones

- **FA-01 · Modificación de ruta propia:** el gestor modifica datos descriptivos, imágenes, puntos o archivo GPX de una ruta sobre la que mantiene permisos.
- **FA-02 · Ruta protegida por reservas:** si una ruta está asociada a una salida no finalizada con reservas confirmadas, no podrán modificarse los datos esenciales del recorrido ni incorporar o sustituir su GPX. Sí podrán actualizarse descripciones e imágenes sin alterar el recorrido.
- **FA-03 · Ruta transferida a gestión central:** se rechaza su modificación por el gestor original, aunque este haya creado la ruta.
- **FA-04 · Ruta de otro establecimiento:** se rechaza la modificación de rutas privadas gestionadas por otros establecimientos.
- **FA-05 · Datos no válidos:** se rechazan valores restringidos incorrectos, coordenadas ausentes o fuera de rango en los puntos incorporados, posiciones repetidas o GPX de formato no admitido.
- **FA-07 · Borrador incompleto:** se permite guardar sin completar los extremos; no se permite publicar ni asociar a una salida hasta tener salida y llegada únicas y correctamente ordenadas.
- **FA-06 · Ruta sin GPX:** se permite registrar y consultar una ruta sin archivo GPX.

#### CU-19 · Postcondiciones

- Las rutas creadas quedan vinculadas a su establecimiento y permanecen sin publicar.
- Los cambios válidos quedan almacenados y se conserva el orden de los puntos.
- Las modificaciones no autorizadas o bloqueadas no alteran el recorrido.
- La creación de una ruta no modifica por sí sola el catálogo público.

#### CU-19 · Datos de entrada

- Nombre y descripciones de la ruta.
- Zona geográfica, salida, llegada y puntos intermedios ordenados.
- Distancia aproximada, duración estimada, dificultad, tipo de recorrido y porcentaje offroad.
- Imágenes y archivo GPX opcional.
- Identificador de ruta y cambios solicitados, cuando corresponda.

#### CU-19 · Datos de salida

- Información de la ruta registrada o modificada.
- Puntos del recorrido y características descriptivas.
- Estado de publicación y responsabilidad actual de gestión.
- Confirmación o rechazo de la operación.

#### CU-19 · Entidades y tablas implicadas

Entidades conceptuales: ruta, establecimiento, puntos del recorrido, imágenes, archivo GPX, salida organizada y reservas relacionadas.

**Tablas y relaciones concretas:** definidas en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-19 · Interfaces implicadas

- Gestión privada de rutas del establecimiento.
- Formulario de creación y edición.
- Edición de puntos ordenados del recorrido.
- Gestión de imágenes y archivos GPX.

**Diseño y componentes:** IF-22, con el alcance local de I03.6.

#### CU-19 · Componentes y clases

**Implementación local:** gestión local de rutas y puntos según el cierre de [I03.6](10_bitacora_de_desarrollo.md#i036--cierre-local-de-gestión-de-rutas). I06.1 incorpora imágenes y GPX.

Se requerirán operaciones de gestión de rutas, validación de datos y archivos, comprobación de la responsabilidad actual sobre la ruta y protección de recorridos vinculados a salidas con reservas confirmadas.

#### CU-19 · Observaciones y límites

Cada punto conserva coordenadas propias obligatorias y orden único dentro de la ruta, incluso si referencia un establecimiento. Se permiten coordenadas y establecimientos repetidos; los cambios posteriores del local no alteran automáticamente las coordenadas del punto.

- Las rutas creadas por gestores no se incorporarán automáticamente al catálogo general.
- La primera publicación oficial de una ruta transferirá permanentemente su gestión a la administración central.
- La retirada posterior del catálogo no devolverá los permisos al gestor original.
- Los puntos del recorrido deberán conservar su orden.
- La distancia, duración estimada y proporción offroad serán datos informativos, no calculados automáticamente.
- CafeRacer no generará archivos GPX ni ofrecerá navegación GPS.
- Las rutas podrán reutilizarse en distintas salidas organizadas.
- La publicación oficial y la gestión central de rutas se documentarán en CU-27.

---

### CU-20 · Gestionar bloques de aparcamiento

**Estado:** GESTIÓN Y CANCELACIÓN COMPLETA IMPLEMENTADAS Y VERIFICADAS LOCALMENTE; VERIFICACIÓN GLOBAL PENDIENTE

| Campo                   | Descripción                                    |
| ----------------------- | ---------------------------------------------- |
| Identificador           | CU-20                                          |
| Nombre                  | Gestionar bloques de aparcamiento              |
| Actor principal         | Gestor de establecimiento                      |
| Otros actores           | Administrador general                          |
| Requisitos relacionados | R09F01, R09F03, R09F04, R09F05, R10F05, R04F07 |

#### CU-20 · Descripción

Permite crear, consultar, modificar y cancelar bloques de disponibilidad de aparcamiento para motos correspondientes a los establecimientos CafeRacer.

Cada bloque representa una fecha, una franja horaria, una capacidad de plazas genéricas y un posible coste en créditos.

#### CU-20 · Precondiciones

- El actor debe estar autenticado y disponer de permisos de gestión.
- El establecimiento debe pertenecer al ámbito autorizado.
- Los datos del bloque deben cumplir las condiciones temporales y de capacidad previstas.

#### CU-20 · Flujo principal

1. El gestor accede a la gestión de aparcamiento de su establecimiento.
2. El sistema muestra los bloques registrados y su estado.
3. El gestor selecciona la creación de un bloque.
4. Introduce la fecha, la hora de inicio, la hora de fin, la capacidad y el coste en créditos.
5. El sistema comprueba la validez de los datos y la ausencia de solapamientos con otros bloques activos del establecimiento.
6. El sistema registra el bloque.
7. El bloque queda disponible para nuevas reservas desde su creación hasta el comienzo de la franja, siempre que existan plazas y se cumplan las demás condiciones.

#### CU-20 · Flujos alternativos y excepciones

- **FA-01 · Modificación sin reservas confirmadas:** se permite actualizar los datos del bloque si se mantienen las validaciones generales y la ausencia de solapamientos.
- **FA-02 · Modificación con reservas confirmadas:** se permite ajustar la capacidad sin reducirla por debajo de las plazas confirmadas. Se bloquean los cambios de fecha, horario, establecimiento y coste en créditos.
- **FA-03 · Bloque solapado:** se rechaza la creación o modificación cuando provoque un solapamiento con otro bloque activo del mismo establecimiento.
- **FA-04 · Cancelación completa:** el gestor cancela un bloque antes de finalizar su franja horaria. El sistema cancela sus reservas confirmadas y devuelve los créditos efectivamente consumidos.
- **FA-05 · Franja comenzada:** se permite cancelar el bloque si su franja ya ha comenzado, pero todavía no ha finalizado.
- **FA-06 · Bloque finalizado:** desde el instante de finalización inclusive, gestor y administrador solo pueden consultar el bloque; se rechazan su modificación y cancelación, aunque no existan reservas confirmadas.
- **FA-07 · Operación no autorizada:** se rechaza gestionar un bloque perteneciente a otro establecimiento.
- **FA-08 · Fallo durante la cancelación:** el sistema debe evitar inconsistencias entre el bloque, sus reservas y los movimientos de créditos.

#### CU-20 · Postcondiciones

- Los bloques válidos quedan registrados con su establecimiento, horario y capacidad.
- Las modificaciones se realizan antes del fin del bloque y respetan las reservas confirmadas y los solapamientos; los bloques finalizados o cancelados permanecen como histórico de consulta.
- Los bloques cancelados dejan de admitir reservas.
- Las cancelaciones conservan el bloque, sus reservas históricas y los movimientos de créditos asociados.

#### CU-20 · Datos de entrada

- Identificador del establecimiento y, cuando corresponda, del bloque.
- Fecha, hora de inicio, hora de fin, capacidad y coste en créditos.
- Solicitudes de creación, modificación o cancelación.

#### CU-20 · Datos de salida

- Información y estado de los bloques.
- Capacidad y disponibilidad.
- Confirmación o rechazo de las operaciones.
- Resultado de las cancelaciones y devoluciones, cuando existan.

#### CU-20 · Entidades y tablas implicadas

Entidades conceptuales: establecimiento, bloque de aparcamiento, reserva, usuario, saldo y movimientos de créditos.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); I05.1 implementa consultas y escritura de bloques, con cancelación completa y reintegros incorporados después en I05.6.

#### CU-20 · Interfaces implicadas

- Listado administrativo de bloques de aparcamiento.
- Formulario de creación y edición.
- Acción de cancelación y consulta de su resultado.

**Diseño y componentes:** véase 2.5; listado, detalle, creación y edición de IF-23 implementados en I05.1, con cancelación completa incorporada después en I05.6.

#### CU-20 · Componentes y clases

El módulo backend `parking` e IF-23 implementan consulta, creación y edición en I05.1, con el [alcance y límites de API-B08](api/b08_aparcamiento.md#estado-de-implementación-al-cierre-de-i051). Se reutilizan sesión, autorización, validación y auditoría compartidas; las protecciones con confirmadas se prueban mediante fixtures. La cancelación completa y su integración con reservas/créditos se incorporan en I05.6; la verificación global permanece pendiente.

La implementación deberá validar franjas horarias, solapamientos, capacidad, permisos y cambios sobre bloques con reservas.

Las cancelaciones deberán integrar de forma consistente los estados de los bloques, las reservas y las devoluciones de créditos.

#### CU-20 · Observaciones y límites

- Los bloques no dispondrán de un sistema independiente de publicación o retirada.
- No se asignará una plaza física concreta a cada usuario.
- Los bloques cancelados no impedirán por sí solos crear un nuevo bloque para la misma franja.
- La disponibilidad se calculará a partir de la capacidad y las reservas confirmadas.
- El coste no podrá modificarse mientras existan reservas confirmadas.
- La cancelación ordinaria solo estará permitida antes de que finalice la franja.
- La consulta y reserva de aparcamiento por usuarios se documenta en CU-13.

---

### CU-21 · Gestionar reservas y participantes del establecimiento

**Estado:** CONSULTAS Y CANCELACIÓN ADMINISTRATIVA IMPLEMENTADAS LOCALMENTE; VERIFICACIÓN GLOBAL PENDIENTE

El [cierre local de I05.5](10_bitacora_de_desarrollo.md#i055--cierre-local-de-consultas-de-reservas-y-participantes) acredita consulta y participantes; la cancelación administrativa se incorpora después en I05.6.

| Campo                   | Descripción                                            |
| ----------------------- | ------------------------------------------------------ |
| Identificador           | CU-21                                                  |
| Nombre                  | Gestionar reservas y participantes del establecimiento |
| Actor principal         | Gestor de establecimiento                              |
| Otros actores           | Administrador general                                  |
| Requisitos relacionados | R10F01, R10F03, R10F04, R04F07                         |

#### CU-21 · Descripción

Permite consultar las reservas y los participantes de eventos, salidas organizadas y bloques de aparcamiento correspondientes al establecimiento gestionado.

También permite cancelar administrativamente una reserva individual cuando exista una necesidad operativa y se cumplan las restricciones aplicables.

#### CU-21 · Precondiciones

- El actor debe estar autenticado y disponer de permisos administrativos.
- La reserva o actividad consultada debe pertenecer a su ámbito autorizado.
- Para cancelar una reserva, esta debe encontrarse confirmada y el servicio correspondiente no debe haber finalizado.

#### CU-21 · Flujo principal

1. El gestor accede a la gestión de reservas de su establecimiento.
2. El sistema muestra los recursos y reservas correspondientes a dicho establecimiento.
3. El gestor selecciona un evento, salida organizada o bloque de aparcamiento.
4. El sistema presenta sus reservas y participantes autorizados, diferenciando los estados confirmados y cancelados.
5. El gestor consulta la información necesaria para organizar o administrar el servicio.

#### CU-21 · Flujos alternativos y excepciones

- **FA-01 · Cancelación administrativa individual:** el gestor selecciona una reserva confirmada de su establecimiento y solicita cancelarla por una necesidad operativa. El sistema comprueba sus permisos y que el servicio todavía no haya finalizado, cancela la reserva y devuelve los créditos efectivamente consumidos, cuando corresponda.
- **FA-02 · Cancelación fuera del plazo voluntario:** la cancelación administrativa puede realizarse después del límite de cancelación del usuario, siempre que el servicio aún no haya finalizado.
- **FA-03 · Servicio finalizado:** se rechaza la cancelación cuando el evento, salida o bloque de aparcamiento ha alcanzado su fecha y hora de finalización.
- **FA-04 · Reserva de otro establecimiento:** se rechaza el acceso o la cancelación por parte de un gestor sin autorización.
- **FA-05 · Datos personales restringidos:** el sistema limita la información visible a los datos necesarios para gestionar la actividad o reserva.
- **FA-06 · Reserva gratuita:** una cancelación válida no genera devolución de créditos.
- **FA-07 · Operación repetida o fallida:** se impide cancelar dos veces una misma reserva o generar devoluciones duplicadas e inconsistentes.

#### CU-21 · Postcondiciones

- El gestor ha podido consultar las reservas correspondientes a su establecimiento.
- Una reserva cancelada administrativamente cambia de estado y deja de ocupar plaza.
- Los créditos consumidos se devuelven cuando corresponda.
- Se conserva el historial y el origen administrativo de la cancelación.
- No se modifican los datos personales ni el estado general de la cuenta del participante.

#### CU-21 · Datos de entrada

- Identificador del establecimiento y del recurso consultado.
- Identificador de la reserva, cuando se solicita su cancelación.
- Solicitud administrativa de cancelación.

#### CU-21 · Datos de salida

- Relación de reservas y sus estados.
- Datos de participantes necesarios para la gestión: nombre, apellidos, estado y fecha de la reserva.
- Correo electrónico y teléfono únicamente cuando sean necesarios para la gestión del recurso.
- Resultado de la cancelación y créditos devueltos, cuando corresponda.

#### CU-21 · Entidades y tablas implicadas

Entidades conceptuales: establecimiento, usuario, evento, salida organizada, bloque de aparcamiento, reserva, saldo y movimientos de créditos.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-21 · Interfaces implicadas

- Consulta administrativa de reservas.
- Información de participantes.
- Acción de cancelación administrativa individual.

**Diseño y componentes:** IF-24, con el alcance local de I05.5.

#### CU-21 · Componentes y clases

**Implementación local:** consulta de reservas y participantes según el cierre de [I05.5](10_bitacora_de_desarrollo.md#i055--cierre-local-de-consultas-de-reservas-y-participantes). La cancelación administrativa se incorporó en I05.6.

Se requerirán consultas protegidas por establecimiento, controles sobre el acceso a datos personales y operaciones consistentes de cancelación individual y devolución de créditos.

#### CU-21 · Observaciones y límites

- El gestor no tendrá acceso general al perfil privado completo de los participantes.
- El administrador general podrá consultar y gestionar las reservas de cualquier establecimiento dentro de los permisos establecidos.
- Las cancelaciones administrativas podrán realizarse antes de la finalización del servicio, aunque haya vencido el plazo de cancelación voluntaria.
- El límite temporal se determinará por la finalización prevista del evento o salida, o por el fin de la franja de aparcamiento.
- Las reservas canceladas conservarán su información histórica.
- La cancelación completa de recursos se documenta en CU-17, CU-18 y CU-20.
- La consulta y cancelación voluntaria de reservas propias se documenta en CU-14.

---

### CU-22 · Gestionar créditos promocionales del establecimiento

**Estado:** CONSULTA DE SALDO Y TRANSFERENCIAS PROMOCIONALES CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I04.5.

| Campo                   | Descripción                                                                  |
| ----------------------- | ---------------------------------------------------------------------------- |
| Identificador           | CU-22                                                                        |
| Nombre                  | Gestionar créditos promocionales del establecimiento                         |
| Actor principal         | Gestor de establecimiento                                                    |
| Otros actores           | Administrador general, para las consultas y operaciones globales autorizadas |
| Requisitos relacionados | R04F01, R04F04, R04F05                                                       |

#### CU-22 · Descripción

Permite consultar el saldo y los movimientos de créditos promocionales de un establecimiento CafeRacer y transferir créditos de dicho saldo a un usuario registrado como recompensa.

Los créditos promocionales pertenecen al establecimiento y son independientes de los saldos personales de sus usuarios.

#### CU-22 · Precondiciones

- El gestor debe estar autenticado y tener un establecimiento asignado.
- Para transferir créditos, el establecimiento debe disponer de saldo suficiente.
- El beneficiario debe ser un usuario registrado válido.
- La cantidad debe ser positiva y debe indicarse un motivo o concepto de la transferencia.

#### CU-22 · Flujo principal

1. El gestor accede al apartado de créditos promocionales de su establecimiento.
2. El sistema muestra el saldo disponible y el historial de movimientos.
3. El gestor selecciona la opción de transferir créditos a un usuario.
4. Identifica al usuario beneficiario e indica la cantidad y el motivo de la recompensa.
5. El sistema comprueba los permisos, la validez del beneficiario y la disponibilidad de saldo.
6. El sistema descuenta la cantidad del saldo promocional del establecimiento y añade exactamente la misma cantidad al saldo del usuario mediante una operación consistente.
7. El sistema registra cargo y abono contrapuestos, sus saldos resultantes y el identificador común de operación dentro de la misma transacción.
8. La aplicación muestra el resultado y los saldos actualizados.

#### CU-22 · Flujos alternativos y excepciones

- **FA-01 · Consulta sin transferencia:** el gestor consulta el saldo y los movimientos sin modificar créditos.
- **FA-02 · Usuario sin membresía activa:** se permite transferir créditos a un usuario registrado que no disponga de membresía.
- **FA-03 · Saldo insuficiente:** se rechaza la operación sin modificar ninguno de los saldos.
- **FA-04 · Cantidad o motivo no válidos:** se rechaza la transferencia si la cantidad no es positiva o falta el motivo.
- **FA-05 · Saldo de otro establecimiento:** se rechaza cualquier intento de utilizar créditos promocionales ajenos al establecimiento asignado.
- **FA-06 · Fallo durante la transferencia:** no podrá completarse solo el descuento o solo el abono. Ambos cambios deberán mantenerse consistentes.

#### CU-22 · Postcondiciones

- El gestor puede consultar el saldo y los movimientos promocionales de su establecimiento.
- Una transferencia válida reduce el saldo promocional y aumenta en la misma cantidad el saldo del beneficiario.
- Los movimientos conservan la información necesaria para identificar el origen, destino, cantidad y motivo.
- Una transferencia rechazada no modifica los saldos.

#### CU-22 · Datos de entrada

- Identificación del usuario beneficiario.
- Cantidad de créditos.
- Motivo o concepto de la recompensa.
- Identificación del establecimiento autorizado, determinada mediante los permisos del gestor.

#### CU-22 · Datos de salida

- Saldo promocional disponible.
- Historial de movimientos del establecimiento.
- Resultado de la transferencia.
- Cantidad transferida y datos necesarios para identificar al beneficiario y el movimiento.
- Saldo promocional actualizado.

#### CU-22 · Entidades y tablas implicadas

Entidades conceptuales: establecimiento, cuenta de usuario, saldo promocional, saldo personal y movimientos de créditos.

**Tablas y relaciones concretas:** definidas en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-22 · Interfaces implicadas

- Consulta privada de créditos promocionales.
- Historial de movimientos.
- Formulario de transferencia de créditos.
- Presentación del resultado y saldo actualizado.

**Diseño y componentes:** IF-25, con el alcance local de I04.5.

#### CU-22 · Componentes y clases

**Implementación local:** consulta de saldo y transferencias promocionales según el cierre de [I04.5](10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales).

La implementación requerirá operaciones protegidas de consulta y transferencia, validación de saldos, comprobación del establecimiento autorizado y una actualización consistente de los saldos de origen y destino.

#### CU-22 · Observaciones y límites

- Cada establecimiento dispondrá de un saldo promocional independiente.
- Los gestores podrán transferir únicamente créditos pertenecientes a su establecimiento.
- Las recompensas podrán concederse a usuarios registrados sin membresía activa.
- El gestor no podrá crear créditos, incrementar el saldo de su establecimiento ni modificar directamente el saldo personal de un usuario.
- El administrador general podrá consultar los saldos y movimientos de cualquier establecimiento.
- Los ajustes administrativos para aumentar o reducir saldos promocionales corresponden exclusivamente al administrador general y se documentan en CU-26.
- Las transferencias deberán conservar su historial y no podrán ejecutarse parcialmente.

---

### CU-23 · Administrar establecimientos

**Estado:** ALCANCE LOCAL DE ADMINISTRACIÓN IMPLEMENTADO Y VERIFICADO — DEPENDENCIAS Y DESPLIEGUE PENDIENTES

API-145–API-156 e IF-26 están implementadas localmente; la edición operativa reutiliza IF-19. El [cierre de I03.5](10_bitacora_de_desarrollo.md#i035--cierre-local-de-gestión-de-establecimientos-y-servicios) distingue la coordinación acreditada de las integraciones pendientes.

| Campo                   | Descripción                  |
| ----------------------- | ---------------------------- |
| Identificador           | CU-23                        |
| Nombre                  | Administrar establecimientos |
| Actor principal         | Administrador general        |
| Requisitos relacionados | R05F03, R05F05               |

#### CU-23 · Descripción

Permite administrar los establecimientos de la franquicia CafeRacer mediante su creación, consulta, modificación, desactivación y reactivación.

El administrador general podrá gestionar tanto la información estructural como la operativa de cualquier establecimiento.

#### CU-23 · Precondiciones

- El administrador debe estar autenticado y disponer de permisos de administración general.
- Para modificar, desactivar o reactivar un establecimiento, este debe existir.
- La desactivación solo podrá completarse cuando no existan reservas futuras confirmadas asociadas al establecimiento.

#### CU-23 · Flujo principal

1. El administrador accede al apartado de gestión de establecimientos.
2. El sistema presenta los establecimientos registrados, incluidos los inactivos.
3. El administrador selecciona la creación de un establecimiento.
4. Introduce su nombre comercial, descripción general, dirección, coordenadas geográficas y demás información necesaria.
5. Configura los servicios concretos asociados al establecimiento, seleccionando sus tipos del catálogo común e indicando sus nombres propios y descripciones cuando corresponda, y completa los datos operativos.
6. El sistema valida la información y los permisos.
7. El sistema registra el establecimiento.
8. La aplicación muestra el resultado y permite continuar con su administración.

#### CU-23 · Flujos alternativos y excepciones

- **FA-01 · Modificación:** el administrador selecciona un establecimiento existente y actualiza su información estructural u operativa.
- **FA-02 · Desactivación:** el administrador solicita desactivar un establecimiento. El sistema comprueba que no existan reservas futuras confirmadas y, si se cumple la condición, cambia su estado a inactivo.
- **FA-03 · Reservas futuras confirmadas:** se rechaza la desactivación hasta que se resuelvan las reservas mediante los procedimientos autorizados.
- **FA-04 · Reactivación:** el administrador reactiva un establecimiento inactivo, recuperando su disponibilidad pública conforme a las reglas aplicables.
- **FA-05 · Datos no válidos:** se rechaza la creación o modificación cuando no se cumplen las validaciones.
- **FA-06 · Acceso no autorizado:** se impide ejecutar las operaciones desde perfiles distintos del administrador general.

#### CU-23 · Postcondiciones

- Los establecimientos creados o modificados conservan la información válida.
- Los establecimientos inactivos quedan excluidos del listado público, de las búsquedas por proximidad y de las nuevas reservas.
- La desactivación y reactivación conservan los datos, recursos e historial del establecimiento.
- Las operaciones administrativas relevantes quedan sujetas a trazabilidad.

#### CU-23 · Datos de entrada

- Información estructural y operativa del establecimiento, incluida la configuración de sus servicios concretos.
- Identificador del establecimiento, cuando corresponda.
- Solicitud de creación, modificación, desactivación o reactivación.

#### CU-23 · Datos de salida

- Listado administrativo de establecimientos.
- Información y estado de cada establecimiento.
- Confirmación de las operaciones o explicación de su rechazo.

#### CU-23 · Entidades y tablas implicadas

Entidades conceptuales: establecimiento, tipos de servicio del catálogo común, servicios concretos del establecimiento, recursos asociados y reservas, estas últimas para validar la desactivación.

**Tablas y relaciones concretas:** véase el apartado 4 del [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); verificación conjunta de la coordinación con confirmaciones de eventos y salidas pendiente.

#### CU-23 · Interfaces implicadas

- Panel administrativo de establecimientos.
- Formulario de creación y edición.
- Acciones de desactivación y reactivación.

**Diseño y componentes:** véanse IF-26 e IF-19 en [navegación](07_navegacion_e_interfaces.md#36-inventario-de-administración-general--cu-23cu-29) y el cierre de I03.5.

#### CU-23 · Componentes y clases

**Definición técnica:** operaciones administrativas protegidas, validación y comprobación de reservas implementadas según [API-B05](api/b05_gestion_y_localizacion_de_establecimientos.md#api-b054--desactivación-y-reactivación), con las dependencias de concurrencia indicadas en I03.5.

#### CU-23 · Observaciones y límites

- Solo el administrador general podrá crear establecimientos y modificar sus datos estructurales, la configuración estructural de sus servicios o su estado de actividad.
- La configuración utilizará el catálogo común de tipos de servicio, sin una administración independiente de dicho catálogo.
- La desactivación no cancelará automáticamente recursos o reservas asociados.
- Un establecimiento inactivo no admitirá nuevas reservas.
- La reactivación conservará los recursos históricos, sin sustituir sus estados específicos ni las condiciones de disponibilidad.
- No se contempla la eliminación física de establecimientos.
- La modificación de información operativa por gestores se documenta en CU-16.

---

### CU-24 · Administrar cuentas y roles de usuario

**Implementación local de I06.4:** desactivación completa e IF-27 verificadas en el alcance descrito en la [bitácora](10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas); las verificaciones transversales y productivas permanecen pendientes.

**Estado:** IMPLEMENTACIÓN Y VERIFICACIÓN LOCAL EN I02/I06.4; VERIFICACIÓN GLOBAL Y DESPLIEGUE PENDIENTES

| Campo                   | Descripción                            |
| ----------------------- | -------------------------------------- |
| Identificador           | CU-24                                  |
| Nombre                  | Administrar cuentas y roles de usuario |
| Actor principal         | Administrador general                  |
| Requisitos relacionados | R01F05, R02F04, R02F03, R10F05         |

#### CU-24 · Descripción

Permite consultar las cuentas de usuario, modificar su estado administrativo y gestionar la asignación de roles internos de CafeRacer.

Incluye la asignación, modificación y retirada del rol administrativo de cada cuenta y de las asignaciones de establecimientos a gestores. Cada cuenta podrá tener cero o un rol administrativo: gestor de establecimiento o administrador general.

#### CU-24 · Precondiciones

- El actor debe estar autenticado, tener la cuenta activa y disponer del rol de administrador general.
- La cuenta que se desea administrar debe existir.
- Para asignar un gestor a un establecimiento, este debe existir.

#### CU-24 · Flujo principal

1. El administrador accede a la gestión de usuarios.
2. El sistema presenta el listado paginado de cuentas y permite combinar la búsqueda por nombre, apellidos o correo electrónico con los filtros de rol administrativo y estado, según [API-69](api/b02_usuarios_autenticacion_y_seguridad.md#api-69--listado-administrativo-de-usuarios).
3. El administrador selecciona una cuenta.
4. El sistema muestra su estado, su rol administrativo si lo tiene y el establecimiento asignado si corresponde a un gestor.
5. El administrador selecciona una operación de gestión.
6. El sistema comprueba los permisos y valida el cambio solicitado.
7. El sistema aplica la modificación autorizada.
8. La aplicación muestra el resultado y el estado actualizado de la cuenta.

#### CU-24 · Flujos alternativos y excepciones

- **FA-01 · Desactivación de cuenta:** el administrador desactiva una cuenta. El sistema impide sus operaciones privadas posteriores, cancela sus reservas futuras confirmadas y devuelve los créditos consumidos por ellas mediante operaciones consistentes.
- **FA-02 · Reactivación de cuenta:** el administrador vuelve a activar una cuenta desactivada, conservando sus datos e historial.
- **FA-03 · Asignación o cambio de rol:** el administrador asigna a una cuenta uno de los roles administrativos definidos o sustituye el anterior, sin acumular más de un rol.
- **FA-04 · Retirada de rol:** el administrador retira un rol administrativo y el usuario pierde los permisos correspondientes.
- **FA-05 · Asignación, cambio o retirada de establecimiento:** el administrador asigna un establecimiento a un gestor, sustituye la asignación anterior o la retira. La reasignación cambia su ámbito de autorización sin modificar la pertenencia histórica de los recursos.
- **FA-06 · Datos o asignación no válidos:** el sistema rechaza la modificación y conserva la configuración anterior.
- **FA-07 · Operación no autorizada:** se impide que un usuario sin permisos de administración general modifique estados de cuentas, roles o asignaciones.
- **FA-08 · Protección de administradores generales:** se rechaza la desactivación propia o la retirada o sustitución propia del rol `general_administrator`. Esas operaciones sobre una cuenta con dicho rol requieren otro administrador general activo distinto del afectado. El sistema conservará siempre al menos uno activo, también ante operaciones concurrentes, conforme a [actores y permisos](02_actores_y_permisos.md#62-usuarios) y [API-87](api/b02_usuarios_autenticacion_y_seguridad.md#api-87--protección-de-administradores-generales); el rechazo no producirá cambios parciales, invalidaciones indebidas de sesión ni registro funcional de operación completada.

#### CU-24 · Postcondiciones

- La cuenta conserva su nuevo estado o asignación cuando la operación finaliza correctamente.
- La desactivación impide utilizar las funcionalidades privadas y cancela las reservas futuras confirmadas con las devoluciones correspondientes.
- La reactivación no elimina ni reconstruye el historial previo.
- Los roles administrativos y las asignaciones de gestores determinan los permisos aplicables a las operaciones posteriores.
- Se conserva la trazabilidad de las modificaciones relevantes.

#### CU-24 · Datos de entrada

- Identificador de la cuenta seleccionada.
- Solicitud de activación o desactivación.
- Rol administrativo que se desea asignar, modificar o retirar.
- Establecimiento asociado al gestor, cuando corresponda.

#### CU-24 · Datos de salida

- Información y estado administrativo de la cuenta.
- Rol administrativo y establecimiento asignado, cuando correspondan.
- Confirmación o rechazo de las operaciones.
- Resultado de las cancelaciones y devoluciones vinculadas a una desactivación, cuando existan.

#### CU-24 · Entidades y tablas implicadas

Entidades conceptuales: cuenta de usuario, rol administrativo, establecimiento, asignación de gestor, reserva y movimientos de créditos.

**Tablas y relaciones concretas:** véase el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-24 · Interfaces implicadas

- Panel administrativo de usuarios.
- Consulta de cuentas y estados.
- Gestión de roles y asignaciones.
- Acciones de activación y desactivación.

**Diseño y componentes:** IF-27, con el alcance local de I06.4.

#### CU-24 · Componentes y clases

**Implementación local:** desactivación completa de cuentas según el cierre de [I06.4](10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas). I02 cubre roles, asignaciones y reactivación.

Se requerirán operaciones protegidas de administración de cuentas y roles, validación de asignaciones y aplicación inmediata de las restricciones de acceso derivadas de los cambios.

La desactivación de cuentas deberá coordinarse con las operaciones de reservas y devolución de créditos.

#### CU-24 · Observaciones y límites

- La desactivación de una cuenta no supone su eliminación física.
- Las reservas históricas y los movimientos de créditos deberán conservarse.
- La cancelación automática por desactivación se aplica a las reservas confirmadas cuyo inicio sea estrictamente posterior al instante de decisión; las iniciadas, las coincidentes y los históricos se conservan, según [5.4.10 del modelo](05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones).
- Cada gestor podrá tener como máximo un establecimiento asignado; sin esa asignación no podrá realizar operaciones de gestión local. Un establecimiento podrá tener varios gestores.
- La condición de gestor o administrador general es independiente de la membresía.
- La asignación de un rol administrativo no concede automáticamente beneficios exclusivos de socio.
- Los gestores no podrán administrar las cuentas de otros usuarios.
- Solo el administrador general podrá gestionar roles y asignaciones. Los cambios relevantes se conservarán mediante la trazabilidad de R12, sin un historial independiente de asignaciones ni un sistema de múltiples roles.
- La recuperación de credenciales y la eliminación definitiva de cuentas no se incorporan mediante este caso.
- La protección de administradores no impide actualizar el perfil ordinario ni cambiar la contraseña mediante CU-08. La asignación inicial del rol se realizó manualmente en Development y excepcionalmente en Production, fuera del registro público.

---

### CU-25 · Confirmar activaciones y renovaciones de membresía

**Estado:** CONFIRMACIÓN DE ACTIVACIONES Y RENOVACIONES CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I04.3.

| Campo                   | Descripción                                        |
| ----------------------- | -------------------------------------------------- |
| Identificador           | CU-25                                              |
| Nombre                  | Confirmar activaciones y renovaciones de membresía |
| Actor principal         | Administrador general                              |
| Requisitos relacionados | R03F02, R03F03, R03F04, R04F02                     |

#### CU-25 · Descripción

Permite consultar las solicitudes de membresía pendientes y confirmar administrativamente su primera activación o renovación.

La confirmación establece o amplía el periodo de vigencia de la membresía y desencadena las asignaciones de créditos que correspondan conforme a las reglas de R04.

#### CU-25 · Precondiciones

- El administrador debe estar autenticado y disponer de permisos de administración general.
- Debe existir una solicitud de membresía pendiente.
- La solicitud debe identificar una cuenta, una modalidad válida y condiciones aceptadas vigentes para el mes de confirmación.

#### CU-25 · Flujo principal

1. El administrador accede a la gestión de membresías.
2. El sistema muestra las solicitudes pendientes y sus modalidades.
3. El administrador selecciona una solicitud.
4. El sistema presenta la información necesaria para determinar si corresponde a una primera activación o a una renovación.
5. El sistema comprueba la aceptación vigente y el administrador confirma la solicitud.
6. El sistema establece el periodo según modalidad, referencia de contratación y cobertura anterior; calcula el importe informativo según corresponda a activación, reactivación o renovación anticipada, y conserva sus condiciones e instante exacto.
7. El sistema actualiza el estado de la solicitud y registra la operación.
8. El sistema aplica las asignaciones de créditos por membresía que correspondan, manteniendo la consistencia de los movimientos.
9. La aplicación muestra la membresía y sus fechas de vigencia actualizadas.

#### CU-25 · Flujos alternativos y excepciones

- **FA-01 · Primera activación:** la vigencia comienza al confirmar; el fin exclusivo será el día 1 determinado por la solicitud o nueva aceptación, según el tramo 1–15 o desde el 16 y la modalidad de uno, tres, seis o doce meses.
- **FA-02 · Renovación de membresía activa:** se añaden los meses completos contratados a partir de la fecha de finalización vigente, sin perder los días restantes.
- **FA-03 · Renovación de membresía expirada:** se aplican las reglas de activación inicial, con inicio efectivo en la confirmación y conservación de la misma membresía.
- **FA-04 · Cambio de modalidad:** se utiliza la modalidad incluida en la solicitud pendiente, aunque sea diferente de la anterior.
- **FA-05 · Solicitud inexistente o ya confirmada:** se rechaza la operación sin generar un nuevo periodo ni asignaciones duplicadas.
- **FA-06 · Error de confirmación:** la operación no debe dejar una membresía activada con asignaciones de créditos inconsistentes.
- **FA-07 · Acceso no autorizado:** se impide confirmar solicitudes desde perfiles distintos del administrador general.
- **FA-08 · Condiciones desactualizadas:** se impide confirmar si cambió el mes desde la solicitud o última aceptación; se requiere recálculo y nueva aceptación del usuario. También se exige si la membresía activa al solicitar una renovación expira y cambia las condiciones económicas o el periodo ofrecidos y aceptados, aunque sea dentro del mismo mes. Se conserva la solicitud y se rechaza confirmar las condiciones anteriores. Esto no incluye la reducción ordinaria de días facturables por confirmar más tarde dentro del mismo mes, que no exige por sí sola nueva aceptación.

#### CU-25 · Postcondiciones

- La solicitud confirmada deja de considerarse pendiente.
- La membresía conserva la modalidad y las fechas que corresponden a la confirmación.
- Se habilitan las ventajas exclusivas mientras la membresía esté vigente.
- Las asignaciones de créditos aplicables quedan registradas sin duplicidades.
- La operación administrativa queda sujeta a trazabilidad.

#### CU-25 · Datos de entrada

- Identificador de la solicitud pendiente.
- Modalidad seleccionada por el usuario.
- Confirmación administrativa de la operación.

#### CU-25 · Datos de salida

- Resultado de la confirmación.
- Modalidad y periodo de vigencia actualizado.
- Estado de la solicitud.
- Créditos asignados, cuando corresponda.

#### CU-25 · Entidades y tablas implicadas

Entidades conceptuales: usuario, solicitud de membresía, membresía, saldo y movimientos de créditos.

**Tablas y relaciones concretas:** definidas en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-25 · Interfaces implicadas

- Panel administrativo de membresías.
- Listado de solicitudes pendientes.
- Consulta y confirmación de solicitudes.

**Diseño y componentes:** IF-28, con el alcance local de I04.3.

#### CU-25 · Componentes y clases

**Implementación local:** confirmación de activaciones y renovaciones según el cierre de [I04.3](10_bitacora_de_desarrollo.md#i043--cierre-local-de-confirmación-de-membresías).

Se requerirán operaciones protegidas para consultar y confirmar solicitudes, calcular fechas de vigencia e integrar las asignaciones de créditos correspondientes.

#### CU-25 · Observaciones y límites

En activación inicial o tras caducar, los días de confirmación cuentan completos para importes y créditos en Europe/Madrid, sin días anteriores ni fracciones horarias. La renovación anticipada añade meses completos desde el vencimiento vigente por el precio total de la modalidad, sin tramo proporcional adicional. Se conservan fechas de cobertura con inicio inclusivo y fin exclusivo e instante exacto de confirmación. Las tarifas y ejemplos se definen en el apartado 1.3 de [contexto y alcance](01_contexto_y_alcance.md#13-registro-y-membresía-caferacer).

- Las modalidades admitidas serán mensual, trimestral, semestral y anual.
- No se procesarán pagos económicos reales dentro de CafeRacer.
- La asignación de créditos se calculará proporcionalmente a los días de cada mes natural cubiertos por una membresía activa.
- La primera activación podrá generar la asignación proporcional correspondiente al mes en curso.
- Una renovación podrá generar créditos adicionales por nuevos días de cobertura del mes, sin duplicar cantidades ya asignadas.
- La base es de 1.200 créditos enteros por mes completo; el proporcional se redondea al entero más cercano con los medios hacia arriba y se concede solo la diferencia del acumulado por usuario y mes.
- La expiración de una membresía no eliminará los créditos acumulados ni las reservas anteriores.
- La solicitud o renovación por parte del usuario se documenta en CU-09.

---

### CU-26 · Realizar ajustes administrativos de créditos

**Estado:** AJUSTES ADMINISTRATIVOS DE CRÉDITOS CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I04.5.

| Campo                   | Descripción                                  |
| ----------------------- | -------------------------------------------- |
| Identificador           | CU-26                                        |
| Nombre                  | Realizar ajustes administrativos de créditos |
| Actor principal         | Administrador general                        |
| Requisitos relacionados | R04F03, R04F04                               |

#### CU-26 · Descripción

Permite incrementar o reducir administrativamente los saldos de créditos de usuarios registrados y los saldos promocionales de establecimientos.

Cada ajuste constituye una operación independiente que debe justificarse, confirmarse y conservarse en el historial de movimientos.

#### CU-26 · Precondiciones

- El administrador debe estar autenticado y disponer de permisos de administración general.
- La cuenta de usuario o establecimiento seleccionado debe existir.
- El titular seleccionado puede estar desactivado: API-130 permite el ajuste por el administrador general autenticado y activo, sin reactivar al titular ni habilitar su acceso privado.
- La operación debe disponer de una cantidad positiva, un tipo de motivo válido y un comentario obligatorio.

#### CU-26 · Flujo principal

1. El administrador accede al apartado de administración de créditos.
2. Selecciona una cuenta de usuario o un establecimiento.
3. El sistema muestra el saldo y la información necesaria para administrar sus créditos.
4. El administrador selecciona una operación de incremento.
5. Introduce una cantidad positiva, selecciona un tipo de motivo y escribe un comentario justificativo.
6. El sistema valida los datos y presenta una confirmación con el destinatario, operación, cantidad y justificación.
7. El administrador confirma expresamente el ajuste.
8. El sistema incrementa el saldo y registra el movimiento correspondiente.
9. La aplicación muestra el resultado y el nuevo saldo.

#### CU-26 · Flujos alternativos y excepciones

- **FA-01 · Reducción de créditos:** el administrador selecciona una reducción. El sistema valida que la cantidad no supere el saldo disponible y registra el descuento como un movimiento independiente.
- **FA-02 · Ajuste del saldo promocional:** la operación afecta a un establecimiento en lugar de a una cuenta personal, manteniendo las mismas comprobaciones de cantidad, motivo, comentario y confirmación.
- **FA-03 · Saldo insuficiente:** se rechaza la reducción cuando produciría un saldo negativo.
- **FA-04 · Datos incompletos o no válidos:** se rechaza la operación si la cantidad no es positiva, el motivo no es válido o falta el comentario.
- **FA-05 · Confirmación cancelada:** no se realiza ningún movimiento ni se modifica el saldo.
- **FA-06 · Corrección de un ajuste anterior:** se realiza un nuevo movimiento compensatorio, sin editar ni eliminar el original.
- **FA-07 · Acceso no autorizado:** se impide ejecutar ajustes desde perfiles distintos del administrador general.

#### CU-26 · Postcondiciones

- El ajuste válido modifica el saldo en la cantidad indicada.
- El movimiento conserva el responsable, el tipo de operación, la cantidad, el motivo y el comentario.
- Ningún saldo queda por debajo de cero.
- Los ajustes rechazados o no confirmados no modifican los saldos.
- Los movimientos confirmados permanecen disponibles para su trazabilidad.

#### CU-26 · Datos de entrada

- Identificación del usuario o establecimiento afectado.
- Tipo de ajuste: incremento o reducción.
- Cantidad positiva de créditos.
- Tipo de motivo y comentario obligatorio.
- Confirmación expresa de la operación.

#### CU-26 · Datos de salida

- Saldo anterior y saldo actualizado, según corresponda a la operación.
- Resultado del ajuste.
- Información del movimiento registrado.
- Mensajes de validación o rechazo.

#### CU-26 · Entidades y tablas implicadas

Entidades conceptuales: cuenta de usuario, establecimiento, saldo personal, saldo promocional y movimientos de créditos.

**Tablas y relaciones concretas:** definidas en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-26 · Interfaces implicadas

- Administración de créditos.
- Consulta de saldos y movimientos.
- Formularios diferenciados de incremento y reducción.
- Confirmación previa de ajustes.

**Diseño y componentes:** IF-29, con el alcance local de I04.5.

#### CU-26 · Componentes y clases

**Implementación local:** ajustes administrativos de créditos según el cierre de [I04.5](10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales).

Se requerirán operaciones administrativas protegidas, validación de saldos y justificaciones, confirmación expresa y registro consistente de movimientos.

#### CU-26 · Observaciones y límites

Cada movimiento conserva su saldo resultante; el movimiento, la actualización del saldo y la auditoría obligatoria se confirman transaccionalmente, sin modificar históricos anteriores.

- Los incrementos y reducciones serán operaciones diferenciadas.
- El administrador podrá ajustar tanto créditos personales como créditos promocionales de establecimientos.
- La reducción de un saldo nunca podrá provocar valores negativos.
- Los movimientos históricos no podrán editarse ni eliminarse mediante operaciones ordinarias.
- Las correcciones se efectuarán mediante nuevos movimientos compensatorios.
- Los ajustes administrativos no sustituyen los mecanismos habituales de consumo, devolución o transferencia de créditos.
- Las transferencias promocionales realizadas por gestores se documentan en CU-22.

---

### CU-27 · Administrar rutas y su publicación oficial

**Estado:** GESTIÓN CENTRAL Y PUBLICACIÓN DE RUTAS CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I03.6. IMÁGENES Y GPX EN I06.1.

| Campo                   | Descripción                                |
| ----------------------- | ------------------------------------------ |
| Identificador           | CU-27                                      |
| Nombre                  | Administrar rutas y su publicación oficial |
| Actor principal         | Administrador general                      |
| Requisitos relacionados | R06F01, R06F04, R06F05                     |

#### CU-27 · Descripción

Permite administrar globalmente las rutas registradas en CafeRacer, independientemente de su origen o estado de publicación.

El administrador general será el único perfil autorizado para publicar rutas en el catálogo oficial y retirarlas posteriormente.

La primera publicación de una ruta creada por un establecimiento transferirá permanentemente su gestión a la administración central.

#### CU-27 · Precondiciones

- El administrador debe estar autenticado y disponer de permisos de administración general.
- Para modificar, publicar o retirar una ruta existente, esta debe encontrarse registrada.
- La publicación requerirá los datos obligatorios y exactamente una salida y una llegada correctamente ordenadas; pueden guardarse borradores incompletos.
- Las modificaciones deberán respetar la protección de recorridos vinculados a salidas no finalizadas con reservas confirmadas.

#### CU-27 · Flujo principal

1. El administrador accede a la gestión global de rutas.
2. El sistema presenta las rutas registradas, distinguiendo las publicadas y no publicadas.
3. El administrador selecciona una ruta pendiente de publicación.
4. Consulta sus datos, características, puntos del recorrido e imágenes; cuando exista GPX, puede descargarlo para examinarlo antes de publicar, con cuenta activa y rol de administrador general, sin exigir membresía. Utiliza el GET directo de ruta de API-183, también disponible para rutas publicadas o retiradas, sin modificar la ruta.
5. El administrador revisa la información y realiza las modificaciones permitidas que considere necesarias.
6. Solicita la publicación oficial.
7. El sistema valida los datos obligatorios y comprueba la autorización.
8. El sistema publica la ruta en el catálogo público.
9. Si es su primera publicación, la ruta pasa a estar bajo gestión exclusiva de la administración central.
10. La aplicación muestra el estado actualizado.

#### CU-27 · Flujos alternativos y excepciones

- **FA-01 · Creación administrativa:** el administrador crea directamente una ruta con las características y datos exigidos, sin depender de un establecimiento creador.
- **FA-02 · Modificación global:** el administrador edita una ruta independientemente de su origen o estado de publicación.
- **FA-03 · Ruta protegida por reservas:** si una ruta está asociada a una salida no finalizada con reservas confirmadas, se bloquean los cambios esenciales del recorrido y la incorporación o sustitución de su GPX.
- **FA-04 · Retirada del catálogo:** el administrador retira una ruta publicada. La ruta deja de mostrarse públicamente, pero conserva su información, relaciones y responsabilidad de gestión central.
- **FA-05 · Nueva publicación:** una ruta retirada puede volver a publicarse cuando cumpla los requisitos, sin modificar su responsabilidad central.
- **FA-06 · Ruta incompleta o inválida:** se rechaza la publicación si faltan datos obligatorios o existen valores no admitidos.
- **FA-07 · Gestor sin autorización:** se rechaza cualquier intento de publicar, retirar o modificar una ruta gestionada centralmente desde un perfil de gestor.

#### CU-27 · Postcondiciones

- Las operaciones autorizadas conservan los datos y el estado correspondiente.
- Las rutas publicadas aparecen en el catálogo público.
- La primera publicación transfiere permanentemente la gestión de la ruta a la administración central.
- Las rutas retiradas permanecen disponibles administrativamente.
- Las relaciones históricas con salidas organizadas se conservan.

#### CU-27 · Datos de entrada

- Identificador de ruta, cuando corresponda.
- Datos descriptivos, características y puntos del recorrido.
- Imágenes y archivo GPX opcional.
- Solicitudes de creación, modificación, publicación o retirada.

#### CU-27 · Datos de salida

- Relación administrativa de rutas.
- Información detallada, origen y estado de publicación.
- Identificación de la responsabilidad de gestión.
- Confirmación o rechazo de las operaciones.

#### CU-27 · Entidades y tablas implicadas

Entidades conceptuales: ruta, establecimiento de origen, puntos del recorrido, imágenes, archivo GPX, salida organizada y reservas relacionadas.

**Tablas y relaciones concretas:** definidas en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-27 · Interfaces implicadas

- Panel de administración central de rutas.
- Consulta, creación y edición de rutas.
- Gestión de puntos e imágenes.
- Gestión de archivos GPX y descarga directa para revisión administrativa según API-183.
- Acciones de publicación y retirada.

**Diseño y componentes:** IF-30, con el alcance local de I03.6.

#### CU-27 · Componentes y clases

**Implementación local:** gestión central y publicación de rutas según el cierre de [I03.6](10_bitacora_de_desarrollo.md#i036--cierre-local-de-gestión-de-rutas). I06.1 incorpora imágenes y GPX.

Se requerirán operaciones globales de gestión, validación de rutas y archivos, control de publicación y protección de los recorridos afectados por reservas confirmadas.

#### CU-27 · Observaciones y límites

Asociar una ruta no publicada a una salida también exige recorrido completo y correctamente ordenado, manteniendo las reglas existentes de responsabilidad y protección por reservas.

- El administrador general será el único autorizado para publicar y retirar rutas del catálogo oficial.
- La primera publicación implicará la transferencia permanente de responsabilidad a la administración central.
- Retirar una ruta no devolverá permisos de edición al gestor original.
- Las rutas retiradas podrán seguir vinculadas a salidas organizadas.
- Ni siquiera el administrador general podrá modificar los datos esenciales de una ruta protegida por reservas confirmadas.
- Las descripciones e imágenes podrán actualizarse mientras no alteren el recorrido protegido.
- No se desarrollará un sistema independiente de solicitudes de publicación, modificación o retirada.
- La gestión local de rutas se documenta en CU-19 y la descarga para socios en CU-15.

---

### CU-28 · Gestionar el catálogo global de merchandising

**Estado:** GESTIÓN ADMINISTRATIVA DE MERCHANDISING CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I03.8. IMÁGENES EN I06.1.

| Campo                   | Descripción                                   |
| ----------------------- | --------------------------------------------- |
| Identificador           | CU-28                                         |
| Nombre                  | Gestionar el catálogo global de merchandising |
| Actor principal         | Administrador general                         |
| Requisitos relacionados | R11F01, R11F02, R11F03                        |

#### CU-28 · Descripción

Permite crear, consultar, modificar, publicar y retirar los productos de merchandising de CafeRacer mediante un catálogo único para toda la franquicia.

Los productos podrán encontrarse en estado de borrador, publicado o retirado.

#### CU-28 · Precondiciones

- El actor debe estar autenticado y disponer de permisos de administración general.
- Para modificar, publicar o retirar un producto, este debe existir.
- La publicación requiere que se cumplan los datos y validaciones obligatorios.

#### CU-28 · Flujo principal

1. El administrador accede a la gestión global de merchandising.
2. El sistema muestra los productos existentes y sus estados.
3. El administrador selecciona la creación de un producto.
4. Introduce los datos disponibles, como nombre, descripción, categoría, precio, imágenes y características descriptivas.
5. El sistema valida los valores proporcionados y registra el producto como borrador.
6. El administrador completa posteriormente la información obligatoria.
7. Solicita su publicación.
8. El sistema comprueba los requisitos de publicación.
9. El producto pasa a estado publicado y aparece en el catálogo público.

#### CU-28 · Flujos alternativos y excepciones

- **FA-01 · Borrador incompleto:** se permite conservar un producto sin todos los campos necesarios para publicarlo.
- **FA-02 · Modificación:** el administrador actualiza información, categoría, precio, imágenes o características descriptivas de un producto existente.
- **FA-03 · Producto inválido:** se rechaza la publicación si falta nombre, descripción, categoría válida, precio positivo con dos decimales o imagen principal válida.
- **FA-04 · Imagen no admitida:** se rechazan imágenes que incumplan las restricciones de formato o tamaño definidas para la aplicación.
- **FA-05 · Retirada:** el administrador retira un producto del catálogo público sin eliminar su información.
- **FA-06 · Nueva publicación:** un producto retirado puede volver a publicarse si cumple las validaciones obligatorias.
- **FA-07 · Modificación inválida de un producto publicado:** se rechaza una edición que dejaría al producto sin los requisitos necesarios para mantener su publicación.
- **FA-08 · Acceso no autorizado:** se impide administrar el catálogo desde perfiles de gestor o usuario general.

#### CU-28 · Postcondiciones

- Los productos se conservan con sus datos y estados correspondientes.
- Los borradores y productos retirados no aparecen públicamente.
- Los productos publicados válidos quedan disponibles en el catálogo general.
- La retirada no elimina físicamente productos ni imágenes asociadas.
- Las operaciones administrativas relevantes quedan sujetas a trazabilidad.

#### CU-28 · Datos de entrada

- Nombre y descripción del producto.
- Categoría predefinida.
- Precio en euros.
- Imagen principal e imágenes adicionales opcionales.
- Tallas, colores y otras características descriptivas, cuando correspondan.
- Solicitudes de creación, modificación, publicación o retirada.

#### CU-28 · Datos de salida

- Listado administrativo de productos.
- Datos, imágenes y estado de publicación.
- Confirmación o rechazo de las operaciones.
- Información sobre los errores de validación.

#### CU-28 · Entidades y tablas implicadas

Entidades conceptuales: producto de merchandising y recursos de imágenes asociados.

Las categorías serán valores predefinidos, sin requerir una entidad administrativa independiente.

**Tablas y relaciones concretas:** definidas en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional).

#### CU-28 · Interfaces implicadas

- Panel de administración de merchandising.
- Listado de productos por estado.
- Formulario de creación y edición.
- Gestión de imágenes.
- Acciones de publicación y retirada.

**Diseño y componentes:** IF-31, con el alcance local de I03.8.

#### CU-28 · Componentes y clases

**Implementación local:** gestión administrativa de merchandising según el cierre de [I03.8](10_bitacora_de_desarrollo.md#i038--cierre-local-de-administración-de-merchandising). I06.1 incorpora las galerías.

Se requerirán operaciones administrativas protegidas, validación de productos e imágenes, tratamiento adecuado de importes decimales y control del estado de publicación.

#### CU-28 · Observaciones y límites

Las imágenes pueden reutilizarse entre contenidos. Cada asociación conserva principal y orden: no se repiten archivo ni posición por producto, ni se admite más de una principal. Un producto publicado conserva una principal válida y no se eliminan físicamente archivos aún referenciados.

- El catálogo será único para toda la franquicia.
- Los gestores de establecimientos no podrán administrar productos, precios o imágenes.
- Los borradores podrán contener información incompleta.
- Los productos publicados deberán conservar los datos obligatorios válidos.
- Los precios se expresarán en euros y se mostrarán públicamente con IVA incluido.
- Las tallas y colores serán características descriptivas, no variantes comerciales independientes.
- No se desarrollarán gestión de existencias, carrito, pedidos ni pagos.
- La eliminación física de productos queda fuera del alcance inicial.
- La consulta pública del catálogo se documenta en CU-05.

---

### CU-29 · Consultar el registro de trazabilidad

**Estado:** CONSULTA DEL REGISTRO DE TRAZABILIDAD CON VERIFICACIÓN EN EL ALCANCE LOCAL DE I06.3.

| Campo                   | Descripción                           |
| ----------------------- | ------------------------------------- |
| Identificador           | CU-29                                 |
| Nombre                  | Consultar el registro de trazabilidad |
| Actor principal         | Administrador general                 |
| Requisitos relacionados | R12F01, R12F03, R12F04                |

#### CU-29 · Descripción

Permite consultar el registro común de trazabilidad de las operaciones administrativas relevantes realizadas en CafeRacer.

La consulta facilita conocer qué operación se realizó, cuándo ocurrió, quién fue su responsable o si tuvo origen automático, y qué recurso resultó afectado.

El registro será exclusivamente de lectura.

#### CU-29 · Precondiciones

- El actor debe estar autenticado y disponer del rol de administrador general.
- La aplicación debe disponer del mecanismo de registro de operaciones previsto en R12.

#### CU-29 · Flujo principal

1. El administrador accede al apartado de trazabilidad.
2. El sistema comprueba sus permisos de acceso.
3. El sistema recupera los registros administrativos disponibles, aplicando los filtros opcionales antes de paginar.
4. La aplicación presenta un listado paginado desde las operaciones más recientes. El administrador puede combinar responsable, operación, entidad y periodo. Al cambiar la consulta, el listado vuelve a la primera página.
5. El administrador consulta la fecha y hora, el responsable, el tipo de operación y el recurso afectado.
6. Cuando exista información adicional registrada, el administrador puede consultarla para comprender el cambio realizado.

#### CU-29 · Flujos alternativos y excepciones

- **FA-01 · Sin registros o coincidencias:** el sistema presenta un listado vacío.
- **FA-02 · Operación automática:** el registro identifica el sistema como origen cuando corresponda.
- **FA-03 · Información adicional disponible:** se muestran los datos necesarios para comprender el cambio, incluidos valores anteriores y nuevos cuando hayan sido registrados.
- **FA-04 · Acceso no autorizado:** se rechaza la consulta desde perfiles de gestor, usuario registrado o visitante, incluso mediante peticiones directas al backend.

#### CU-29 · Postcondiciones

- El administrador puede consultar las operaciones registradas y la información necesaria para identificarlas.
- No se modifican ni eliminan registros.
- Se mantiene la integridad del historial de trazabilidad.

#### CU-29 · Datos de entrada

Solicitud de consulta administrativa desde una sesión autenticada y autorizada, con paginación y filtros opcionales según [API-277](api/b12_trazabilidad_y_resumenes.md#api-277--consulta-del-historial).

#### CU-29 · Datos de salida

- Listado de operaciones registradas.
- Fecha y hora de cada operación.
- Responsable u origen automático.
- Tipo de operación y recurso afectado.
- Información relevante del cambio, cuando exista.
- Referencias a registros funcionales relacionados, cuando corresponda.

#### CU-29 · Entidades y tablas implicadas

Entidades conceptuales: registro de trazabilidad, usuario responsable y referencias a recursos u operaciones administrativas.

**Tablas y relaciones concretas:** `operation_records` y sus relaciones están implementadas conforme al [modelo de auditoría](05_modelo_de_datos.md#5316-registro-común-origen-recurso-y-cambios-mínimos); escritura y protección cerradas localmente en I06.2, consultas incorporadas en I06.3.

#### CU-29 · Interfaces implicadas

- Panel administrativo de trazabilidad.
- Listado de operaciones.
- Consulta de información adicional de un registro, cuando exista.

**Diseño y componentes:** IF-32 está implementada en `/admin/trazabilidad`, mediante [AdminAuditPage](../frontend/src/features/admin/AdminAuditPage/AdminAuditPage.jsx); véanse el [diseño de interfaces](07_navegacion_e_interfaces.md) y el [cierre local de I06.3](10_bitacora_de_desarrollo.md#i063--cierre-local-de-consultas-y-dashboards), con pruebas y límites visuales pendientes diferenciados.

#### CU-29 · Componentes y clases

**Implementación:** el [módulo de auditoría](../backend/src/modules/audit/audit.routes.js) expone las dos consultas GET protegidas de [API-277/API-278](api/b12_trazabilidad_y_resumenes.md#api-b121--consulta-del-registro-común), con comprobación del administrador general activo, listado paginado y detalle histórico conservado. IF-32 consulta esas representaciones y no ofrece edición ni eliminación. La [trazabilidad RFTP](03_requisitos_rftp.md#5-seguimiento-de-implementación) relaciona R12F03T01/R12F03T02, pruebas y commits.

#### CU-29 · Observaciones y límites

Cada operación administrativa completa sujeta a auditoría genera un único registro común, con exactamente un recurso principal enlazado mediante FK específica. Los demás cambios se conservan en sus históricos funcionales; operación y auditoría obligatoria se confirman transaccionalmente.

- El registro común únicamente podrá consultarse desde la administración general.
- Los gestores no tendrán acceso a este registro, aunque podrán consultar los historiales funcionales autorizados de sus propios recursos.
- No se permitirán operaciones ordinarias de edición o eliminación de registros de trazabilidad.
- La aplicación no incorporará herramientas avanzadas de exportación, estadísticas o cuadros de mando de auditoría.
- Los registros deberán evitar contraseñas, credenciales, tokens y copias innecesarias de datos personales.
- La navegación pública y las consultas ordinarias no generarán registros funcionales específicos.
- Los intentos fallidos y errores técnicos se tratarán mediante registros técnicos separados de las operaciones de negocio completadas.
- La generación de registros de trazabilidad será un comportamiento transversal del sistema, no una operación iniciada manualmente desde este caso.

---

## 6. Diagramas de casos de uso

**Estado:** DIAGRAMAS DEFINIDOS Y EXPORTADOS

Los 29 casos de uso de CafeRacer se representan mediante cuatro diagramas UML organizados por ámbito funcional.

Esta división facilita la lectura y evita concentrar todos los actores y funcionalidades en un único diagrama excesivamente complejo.

Las representaciones utilizan los identificadores definidos en el inventario, actores externos al límite del sistema y asociaciones UML simples.

Los diagramas se mantienen en un archivo editable de Draw.io y se proporcionan también en formato SVG para su incorporación a la documentación técnica y a la memoria académica.

**Archivo editable:** [`use-cases.drawio`](diagrams/use-cases/use-cases.drawio)

### 6.1 Área pública

**Casos representados:** CU-01 a CU-06.

**Actor principal:** visitante.

Representa las funcionalidades de consulta pública y registro. Estas capacidades también estarán disponibles para los usuarios autenticados y los perfiles administrativos.

![Diagrama UML de casos de uso del área pública de CafeRacer](diagrams/use-cases/01_public.svg)

### 6.2 Cuenta y servicios

**Casos representados:** CU-07 a CU-15.

**Actores:** usuario registrado y socio con membresía activa.

El diagrama diferencia los servicios generales de las funcionalidades exclusivas para socios. La membresía constituye una condición de la cuenta, independiente de los roles administrativos.

Las condiciones específicas de reserva de eventos se detallan en CU-11.

![Diagrama UML de casos de uso de cuenta y servicios de CafeRacer](diagrams/use-cases/02_accounts-services.svg)

### 6.3 Gestión de establecimientos

**Casos representados:** CU-16 a CU-22.

**Actores:** gestor de establecimiento y administrador general.

Ambos actores pueden realizar las operaciones representadas, con ámbitos de autorización diferentes.

El gestor actúa exclusivamente sobre los recursos de su establecimiento asignado. El administrador general puede operar sobre cualquier establecimiento, respetando las restricciones funcionales correspondientes.

![Diagrama UML de casos de uso de gestión de establecimientos de CafeRacer](diagrams/use-cases/03_store-management.svg)

### 6.4 Administración general

**Casos representados:** CU-23 a CU-29.

**Actor principal:** administrador general.

Representa las operaciones reservadas a la administración central, incluidas la gestión de cuentas y roles, las membresías, los ajustes de créditos, la publicación oficial de rutas y la consulta del registro de trazabilidad.

![Diagrama UML de casos de uso de administración general de CafeRacer](diagrams/use-cases/04_administration.svg)

### 6.5 Archivos y mantenimiento

El archivo `docs/diagrams/use-cases/use-cases.drawio` constituye la fuente editable de los cuatro diagramas.

Los archivos SVG son sus representaciones exportadas para consulta e incorporación a otros documentos.

Si durante el desarrollo se modifica el inventario, los actores o sus relaciones funcionales, se actualizarán los diagramas afectados y se regenerarán sus exportaciones.

---

## 7. Seguimiento y evolución

Las especificaciones se revisarán durante el diseño, la implementación y las pruebas para garantizar su correspondencia con el comportamiento real de la aplicación.

Cualquier modificación del alcance o de las reglas de negocio deberá contrastarse previamente con los documentos de contexto, permisos y requisitos RFTP.

No se presentarán como implementadas o verificadas funcionalidades que todavía no hayan sido desarrolladas y comprobadas.
