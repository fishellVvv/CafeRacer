# 01 · Contexto y alcance

## Estado del documento

**Estado:** VERSIÓN INICIAL CERRADA

Documento base para definir el contexto general, los objetivos funcionales y los límites del proyecto CafeRacer.

La línea base inicial procede del anteproyecto presentado el 25/09/2026. Las decisiones posteriores que modifiquen o concreten este alcance deberán quedar registradas en la documentación estable del proyecto.

---

## 1. Contexto del proyecto

CafeRacer es una aplicación web desarrollada como Trabajo Fin de Grado del ciclo de Desarrollo de Aplicaciones Web.

El proyecto plantea una plataforma asociada a una franquicia ficticia de establecimientos inspirados en la cultura de la moto clásica, especialmente en los movimientos café racer y scrambler.

La plataforma combina dos vertientes principales:

- la presencia digital pública de la franquicia y sus establecimientos
- un sistema de cuentas de usuario con servicios privados, créditos y una membresía opcional que proporciona ventajas adicionales dentro del ecosistema CafeRacer

CafeRacer pretende reunir en un único entorno información sobre establecimientos, rutas, eventos, actividades y productos de merchandising, junto con funcionalidades privadas destinadas a usuarios registrados, ventajas adicionales para miembros activos y herramientas internas de gestión para los responsables de los establecimientos y la administración general de la franquicia.

### 1.1 Concepto de establecimiento CafeRacer

[CONFIRMADO]

Un establecimiento CafeRacer se concibe como un clubhouse motero de carácter comercial y abierto al público, inspirado principalmente en la cultura café racer, scrambler y en la reinterpretación contemporánea del estética de las motos clásicas.

El concepto pretende trasladar parte de la dimensión social, cultural y comunitaria asociada tradicionalmente a los clubes moteros a un entorno más accesible y generalista, organizado mediante una franquicia y alejado de las estructuras, jerarquías y códigos internos propios de un motoclub tradicional.

Los establecimientos se plantean como espacios urbanos vinculados al mundo de las motos y a la cultura retro contemporánea. Su ubicación ideal se sitúa dentro o en el entorno urbano de las ciudades, evitando tanto las zonas centrales poco adecuadas para el acceso y estacionamiento de motos como una localización exclusivamente de carretera.

Cada establecimiento combina distintas funciones y puede actuar como punto de encuentro, espacio cultural, lugar de descanso y centro de actividad para aficionados a las motos.

#### Espacios y servicios base

El concepto inicial contempla como elementos comunes:

- cafetería
- terraza o espacio asociado a la cafetería
- aparcamiento para motos
- espacio cultural polivalente destinado a exposiciones, conciertos y otros eventos
- oficina o zona interna de gestión
- zona de exposición y venta de merchandising CafeRacer

Estos elementos conforman la identidad básica de los establecimientos de la franquicia.

#### Servicios adicionales

[CONFIRMADO]

La estructura modular del concepto permite que determinados establecimientos incorporen servicios adicionales dependiendo de sus características, dimensiones o ubicación.

Entre las posibles ampliaciones físicas de un establecimiento se contemplan:

- restaurante
- estudio de tatuajes
- barbería o peluquería
- librería o espacio dedicado a publicaciones
- zona dedicada a música y formatos físicos como discos de vinilo
- exposición o concesionario de marcas de motos relacionadas con la identidad del establecimiento
- otros servicios compatibles con la cultura y orientación de la franquicia

Los servicios se clasificarán mediante un catálogo común de tipos. Cada establecimiento podrá tener servicios concretos asociados a esos tipos. Cada servicio concreto podrá disponer de nombre propio, descripción y disponibilidad operativa.

La información de estos servicios se integrará en la ficha pública del establecimiento, sin fichas o páginas independientes por servicio. No se desarrollarán reservas, pagos ni módulos específicos para restaurantes, barberías, estudios de tatuajes u otros servicios adicionales. No será necesaria una administración independiente del catálogo de tipos.

### 1.2 El establecimiento como punto de encuentro motero

[CONFIRMADO]

Los establecimientos CafeRacer aspiran a convertirse en puntos habituales de encuentro para moteros, tanto en actividades organizadas por la propia franquicia como en salidas y reuniones organizadas de manera independiente por grupos de amigos, clubes u otros aficionados.

Esta función responde a una práctica habitual entre los moteros: utilizar determinados establecimientos de confianza como lugar de reunión antes de iniciar una ruta, como punto de llegada al finalizarla o como parada intermedia para descansar, desayunar, comer, tomar café o simplemente reunirse con otros moteros.

Dentro de este concepto, un establecimiento CafeRacer puede desempeñar distintos papeles:

- punto de salida o reunión antes de una ruta
- punto de llegada y despedida después de una actividad
- parada de descanso para moteros que se encuentran de viaje
- lugar habitual de reunión para grupos locales
- sede o punto de referencia para eventos y actividades organizadas por la propia franquicia

La combinación de cafetería, aparcamiento para motos, espacios sociales y ambiente relacionado con la cultura motera pretende favorecer de forma natural este uso.

El sistema de créditos y recompensas podrá apoyar esta estrategia mediante acciones promocionales de los establecimientos. Otros incentivos o campañas más avanzadas podrán plantearse posteriormente sin formar parte necesariamente del alcance inicial.

### 1.3 Registro y membresía CafeRacer

[CONFIRMADO]

CafeRacer diferenciará entre disponer de una cuenta de usuario y disponer de una membresía activa.

El registro en la plataforma será gratuito. Una persona registrada podrá disponer de un perfil propio, participar en el sistema interno de créditos y acceder a determinados servicios que requieran identificación, sin necesidad de contratar una membresía.

La membresía CafeRacer será una suscripción opcional asociada a la cuenta del usuario. Su finalidad será ofrecer ventajas adicionales a los usuarios habituales de la franquicia y reforzar la sensación de pertenencia a la comunidad CafeRacer, sin implicar la pertenencia a un motoclub tradicional ni establecer obligaciones, jerarquías o compromisos propios de este tipo de organizaciones.

La membresía podrá contratarse con periodicidad:

- mensual
- trimestral
- semestral
- anual

Las modalidades y tarifas definitivas son:

| Modalidad | Meses | Precio total | Equivalente mensual |
| --- | ---: | ---: | ---: |
| Mensual | 1 | 10,00 € | 10,00 € |
| Trimestral | 3 | 27,00 € | 9,00 € |
| Semestral | 6 | 48,00 € | 8,00 € |
| Anual | 12 | 84,00 € | 7,00 € |

La contratación y renovación se representarán dentro del TFG mediante un flujo controlado sin pago económico real. Los importes calculados son informativos; no hay renovación automática ni domiciliación de pagos.

El usuario podrá solicitar una membresía seleccionando una modalidad. La solicitud permanecerá pendiente hasta que el administrador general la confirme.

En una primera activación, la vigencia comenzará en la fecha de confirmación administrativa. Se conserva el instante exacto para trazabilidad, pero el día de confirmación cuenta completo para importes y créditos, sin incluir días anteriores.

Los periodos utilizan inicio inclusivo y fin exclusivo, siempre el día 1 de un mes. Para una activación inicial o tras caducar, se aplican estas reglas de calendario en `Europe/Madrid`:

- la fecha de solicitud determina inicialmente el calendario contratado; si está entre los días 1 y 15, el mes en curso cuenta como el primero de la modalidad
- desde el día 16 se incluye el tramo proporcional del mes en curso más todos los meses completos de la modalidad
- si una solicitud sigue pendiente al cambiar de mes, se conserva, se recalculan las condiciones y el usuario debe aceptarlas de nuevo antes de confirmar; la fecha de esa nueva aceptación determina el tramo y vencimiento, repitiendo el proceso si vuelve a cambiar el mes

El importe informativo se obtiene multiplicando los días facturables del primer mes divididos entre sus días naturales por el equivalente mensual de la modalidad, y sumando el precio de los meses completos incluidos. Solo el resultado final se redondea a dos decimales.

Ejemplos semestrales de octubre de 2026:

| Solicitud | Confirmación | Cálculo del importe | Fin exclusivo |
| --- | --- | --- | --- |
| 15/10/2026 | 15/10/2026 | 17/31 × 8 + 5 × 8 = 44,39 € | 01/04/2027 |
| 16/10/2026 | 16/10/2026 | 16/31 × 8 + 6 × 8 = 52,13 € | 01/05/2027 |
| 15/10/2026 | 16/10/2026 | 16/31 × 8 + 5 × 8 = 44,13 € | 01/04/2027 |

Una solicitud mensual original del 10/05/2027, aceptada de nuevo el 17/06/2027 y confirmada el 18/06/2027, termina el 01/08/2027. El importe proporcional y los créditos de junio se cuentan desde el día 18.

Cuando se solicite una renovación:

- si la membresía continúa activa en el momento de la confirmación, se añaden los meses completos de la modalidad a partir de la fecha de finalización vigente, por su precio total y sin un tramo proporcional adicional
- si la membresía ya ha expirado, se aplican las reglas de activación inicial, con inicio efectivo en la confirmación

Si una renovación se solicitó con la membresía activa y esta expira antes de confirmar, se conserva la solicitud pendiente. Cuando el cambio altere las condiciones económicas o el periodo ofrecidos y aceptados, el usuario deberá aceptar de nuevo las condiciones recalculadas antes de la confirmación administrativa, aunque ocurra dentro del mismo mes. Esto se distingue de la reducción ordinaria de días facturables por confirmar más tarde dentro del mismo mes, ya contemplada en los ejemplos: esa variación no exige por sí sola nueva aceptación.

El usuario podrá seleccionar una modalidad diferente al renovar.

Cada usuario podrá disponer como máximo de una solicitud de membresía pendiente y podrá modificar su modalidad mientras no haya sido confirmada.

Mientras la membresía permanezca activa, el usuario tendrá acceso a ventajas adicionales, entre ellas:

- asignación mensual de créditos incluida con la membresía
- participación en las salidas organizadas por CafeRacer
- acceso a eventos o actividades identificados expresamente como exclusivos para miembros
- descarga de archivos GPX asociados a las rutas cuando estén disponibles
- otros beneficios que puedan definirse dentro del alcance del proyecto

La información general de los establecimientos, rutas publicadas, eventos públicos y merchandising continuará siendo accesible sin membresía conforme a las reglas de acceso definidas para cada recurso.

Cuando una membresía expire o no sea renovada, la cuenta del usuario permanecerá activa. El usuario conservará sus datos, historial, reservas anteriores y saldo de créditos.

La expiración de la membresía únicamente supondrá la pérdida temporal de los beneficios que requieran una membresía activa. Estos beneficios volverán a estar disponibles cuando la membresía sea renovada.

### 1.4 Sistema interno de créditos

[CONFIRMADO]

CafeRacer dispondrá de un sistema interno de créditos asociado a las cuentas de usuario registradas y a determinados servicios de la plataforma.

Los créditos no representan dinero real ni podrán convertirse en dinero. Funcionarán como una unidad interna utilizada para realizar determinadas reservas, recibir recompensas y acceder a servicios dentro del ecosistema CafeRacer.

#### Créditos y cuentas de usuario

Todo usuario registrado podrá disponer de un saldo de créditos, independientemente de que tenga o no una membresía activa.

Los créditos no utilizados se acumularán y no caducarán.

La expiración de una membresía no eliminará ni congelará los créditos acumulados. El usuario podrá continuar utilizando su saldo en aquellas operaciones que no requieran una membresía activa.

#### Créditos asociados a la membresía

Los usuarios con una membresía activa recibirán créditos como parte de sus beneficios.

La asignación se calculará por mes natural, independientemente de que la modalidad de membresía sea mensual, trimestral, semestral o anual.

La cantidad correspondiente a cada mes será proporcional al número de días de ese mes cubiertos por una membresía activa.

En la primera activación, el usuario recibirá inmediatamente los créditos correspondientes a los días restantes del mes natural.

Al comenzar cada nuevo mes, el sistema asignará los créditos correspondientes a los días de dicho mes cubiertos por la membresía vigente. Si cubre el mes completo, se concederá la cantidad mensual completa.

Cuando una renovación amplíe los días de vigencia dentro de un mes para el que ya se hayan asignado créditos, se concederá únicamente la diferencia correspondiente a los nuevos días cubiertos.

El sistema deberá impedir que una misma asignación se genere más de una vez.

Cuando la membresía deje de estar activa, se interrumpirán las nuevas asignaciones, pero el saldo acumulado permanecerá disponible.

La base es de 1.200 créditos enteros por mes natural completamente cubierto. El importe proporcional en créditos se redondea al entero más cercano, con los medios hacia arriba. El control acumulado por usuario y mes concede únicamente la diferencia positiva entre el total correspondiente a los días cubiertos y lo ya asignado, incluso con renovaciones y reintentos.

#### Utilización de los créditos

Los créditos podrán utilizarse en determinadas operaciones de la plataforma, entre ellas:

- reservas de plazas de aparcamiento
- reservas de plazas en eventos
- reservas de plazas en salidas organizadas por CafeRacer cuando el usuario cumpla además los requisitos de acceso correspondientes

Cada recurso podrá tener un coste configurable en créditos, incluyendo la posibilidad de establecer un coste igual a cero.

Disponer de créditos suficientes no implicará por sí solo tener permiso para realizar una operación. El sistema deberá comprobar también si el recurso requiere una membresía activa u otra condición específica de acceso.

Antes de realizar una operación que consuma créditos, el sistema deberá comprobar:

- que el usuario está autenticado
- que dispone de permiso para acceder al recurso
- que dispone de saldo suficiente
- que se cumplen las demás reglas aplicables a la operación

El saldo de una cuenta nunca podrá ser inferior a cero.

Cuando una reserva que haya consumido créditos se cancele correctamente dentro de las condiciones permitidas, los créditos utilizados se devolverán al saldo del usuario.

#### Recompensas y asignaciones adicionales

Además de los créditos recibidos mediante una membresía activa, cualquier usuario registrado podrá recibir créditos adicionales.

El administrador general podrá incrementar o reducir el saldo de créditos de un usuario mediante dos operaciones administrativas diferenciadas.

Cada ajuste requerirá una cantidad positiva, la selección de un tipo de motivo de una lista predefinida, un comentario obligatorio y una confirmación previa.

Las reducciones no podrán provocar saldos negativos.

Los establecimientos CafeRacer dispondrán también de su propio saldo de créditos. El gestor de un establecimiento podrá transferir créditos desde el saldo de su establecimiento al saldo de un usuario registrado como recompensa por determinadas acciones, promociones, cupones u otras iniciativas relacionadas con la actividad del establecimiento.

Estas recompensas no requerirán que el usuario beneficiario disponga de una membresía activa.

No es necesario definir dentro del alcance inicial todas las acciones que puedan generar estas recompensas. El objetivo es permitir que los establecimientos dispongan de un mecanismo controlado para premiar a los usuarios.

Un gestor únicamente podrá utilizar créditos pertenecientes al establecimiento que tenga asignado y no podrá transferir una cantidad superior al saldo disponible.

El administrador general podrá incrementar o reducir el saldo promocional de los establecimientos CafeRacer mediante operaciones diferenciadas y sometidas a las mismas reglas de motivo, comentario, confirmación y control de saldo.

En un escenario de negocio real, este saldo podría entenderse como un presupuesto promocional asociado a cada franquiciado o incrementarse mediante hitos, campañas, eventos u otros mecanismos definidos por la franquicia.

#### Trazabilidad

Todos los movimientos de créditos deberán quedar registrados.

El sistema deberá permitir conocer, como mínimo:

- la fecha del movimiento
- la cuenta de origen cuando exista
- la cuenta de destino
- la cantidad de créditos
- el tipo de operación
- el motivo o concepto asociado
- el saldo resultante de cada movimiento

Entre los tipos de movimiento podrán existir operaciones como:

- asignación mensual por membresía
- consumo por reserva
- devolución por cancelación
- asignación realizada por el administrador
- recompensa transferida por un establecimiento

Los movimientos confirmados no podrán editarse ni eliminarse mediante las funcionalidades ordinarias de la aplicación.

Cualquier corrección se realizará mediante un nuevo movimiento compensatorio que conserve el historial original.

Las operaciones que modifiquen créditos deberán mantener la consistencia entre el movimiento registrado y el saldo resultante.

#### Fuera del alcance inicial del sistema de créditos

[FUTURO]

No forman parte del alcance inicial del TFG:

- compra directa de paquetes de créditos
- conversión de créditos en dinero
- transferencias de créditos entre usuarios
- generación automática de créditos a partir de consumiciones o compras registradas en sistemas de caja o TPV
- caducidad de créditos
- promociones avanzadas con multiplicadores o reglas automáticas

---

## 2. Necesidad que pretende resolver

[CONFIRMADO]

CafeRacer plantea la centralización en una única aplicación web de la información pública y de determinados servicios de una franquicia de temática motera ficticia.

La aplicación debe permitir que una persona interesada pueda descubrir la franquicia, conocer sus establecimientos y consultar la actividad relacionada con ellos sin necesidad de estar registrada.

Los usuarios que decidan registrarse dispondrán de una cuenta gratuita desde la que podrán acceder a servicios que requieran identificación, participar en el sistema interno de créditos, gestionar sus reservas y recibir recompensas.

Sobre esta cuenta podrá contratarse opcionalmente una membresía CafeRacer que proporcionará ventajas adicionales mientras permanezca activa, como créditos mensuales y acceso a determinados contenidos, actividades o servicios exclusivos.

Desde el punto de vista interno, la plataforma permitirá que los responsables autorizados gestionen la información y los servicios correspondientes a sus establecimientos, mientras que la administración general podrá gestionar el conjunto de la plataforma.

---

## 3. Objetivo general

[CONFIRMADO]

Diseñar, desarrollar y desplegar una aplicación web completa que permita gestionar la presencia digital y determinados servicios de una franquicia ficticia relacionada con la cultura motera, diferenciando entre visitantes, usuarios registrados, usuarios con membresía activa y perfiles internos de gestión.

El proyecto debe permitir aplicar de manera integrada competencias de Desarrollo de Aplicaciones Web relacionadas con interfaz web, programación cliente-servidor, API, bases de datos relacionales, autenticación, autorización, validación, seguridad, gestión de recursos y despliegue.

---

## 4. Usuarios contemplados

[CONFIRMADO]

CafeRacer contempla cinco actores funcionales principales:

- **Visitante:** persona que accede a los contenidos públicos sin necesidad de iniciar sesión
- **Usuario registrado:** persona que dispone de una cuenta gratuita en CafeRacer y puede acceder a servicios que requieren autenticación, utilizar créditos y recibir recompensas
- **Socio con membresía activa:** usuario registrado que mantiene activa una membresía CafeRacer y dispone además de las ventajas exclusivas asociadas a ella
- **Gestor de establecimiento:** usuario autorizado para administrar determinados contenidos y servicios del establecimiento que tiene asignado
- **Administrador general:** usuario con capacidad de gestión global sobre la plataforma y los diferentes establecimientos

La condición de usuario registrado y la existencia de una membresía son conceptos independientes del rol administrativo.

Una persona podrá mantener su cuenta registrada aunque no tenga una membresía activa o esta haya expirado.

Las acciones concretas permitidas para cada actor se desarrollan en [Actores y permisos](02_actores_y_permisos.md).

---

## 5. Alcance funcional incluido

### 5.1 Área pública

[CONFIRMADO]

La aplicación permitirá consultar información general sobre la franquicia y sus establecimientos.

La información corporativa general de CafeRacer será contenido estático definido en la aplicación. No será necesario desarrollar un sistema de gestión de contenidos para modificarla desde un panel administrativo.

La información específica de los establecimientos sí podrá gestionarse mediante las herramientas administrativas correspondientes.

Cada establecimiento podrá disponer de información como su localización, horarios, servicios y actividades asociadas.

La parte pública incluirá además:

- agenda de eventos y actividades
- catálogo informativo de productos de merchandising
- catálogo de rutas para motos
- información básica y detallada de los recorridos publicados
- consulta de las actividades asociadas a los establecimientos
- utilización de la ubicación del usuario, previa autorización, para identificar el establecimiento CafeRacer más cercano

La consulta de estos contenidos no requerirá disponer de una cuenta.

### 5.2 Área de usuarios registrados y miembros

[CONFIRMADO]

Los usuarios registrados dispondrán de un área privada accesible mediante autenticación.

Desde esta zona podrán consultar la información asociada a su cuenta y acceder a las funcionalidades disponibles según su situación.

Todo usuario registrado podrá:

- consultar sus datos personales
- consultar su saldo de créditos
- consultar el historial de movimientos de créditos
- consultar y gestionar sus propias reservas
- recibir créditos mediante recompensas o asignaciones autorizadas
- utilizar sus créditos en aquellos servicios para los que cumpla las condiciones de acceso

La existencia de una cuenta registrada no requerirá una membresía activa.

Los usuarios que dispongan de una membresía activa tendrán además acceso a las ventajas exclusivas asociadas a ella, entre ellas:

- recepción mensual de créditos mientras la membresía permanezca activa
- participación en las salidas organizadas por CafeRacer
- acceso a eventos o actividades identificados como exclusivos para miembros
- descarga de archivos GPX asociados a determinadas rutas

Cuando una membresía expire, la cuenta continuará activa y conservará sus datos, historial, reservas y créditos acumulados. Únicamente dejarán de estar disponibles las funcionalidades que requieran expresamente una membresía activa.

### 5.3 Rutas para motos

[CONFIRMADO]

CafeRacer dispondrá de un catálogo de rutas para motos que podrán consultarse independientemente de las salidas organizadas por la franquicia.

Una ruta representa un recorrido reutilizable y no está asociada necesariamente a una fecha o actividad concreta.

Cada ruta podrá incluir:

- nombre
- descripción breve
- descripción completa
- imagen principal
- galería de imágenes opcional
- zona o ámbito geográfico
- punto de salida
- punto de llegada
- puntos de interés intermedios, cuando existan
- distancia aproximada
- duración estimada
- nivel de dificultad
- tipo de recorrido
- porcentaje aproximado de recorrido offroad
- archivo GPX, cuando esté disponible
- estado de publicación

La distancia, duración, dificultad y porcentaje de recorrido offroad tendrán carácter informativo y serán establecidos durante la creación o edición de la ruta. CafeRacer no calculará automáticamente estos valores mediante servicios externos.

El nivel de dificultad se expresará inicialmente mediante tres valores:

- fácil
- media
- difícil

El tipo de recorrido distinguirá inicialmente entre:

- circular
- lineal

El porcentaje de recorrido offroad indicará de forma aproximada qué parte del itinerario transcurre fuera de vías asfaltadas. Este dato permitirá al usuario valorar la adecuación de la ruta al tipo de moto y al uso que pretende realizar.

La interfaz podrá acompañar este porcentaje mediante indicadores descriptivos como nivel offroad bajo, medio o alto, sin sustituir el dato numérico principal.

#### Puntos del recorrido

Las rutas en borrador pueden estar incompletas. Para publicar una ruta o asociarla a una salida organizada se exige exactamente un punto de salida y uno de llegada, correctamente ordenados.

Además, podrá incluir uno o varios puntos de interés intermedios relacionados con el recorrido, como lugares de descanso, miradores, poblaciones, establecimientos u otros puntos relevantes.

Siempre que resulte coherente con el recorrido, se procurará que alguno de estos puntos corresponda a un establecimiento CafeRacer.

Un establecimiento CafeRacer podrá actuar, según la ruta, como:

- punto de salida
- punto de llegada
- punto de interés o parada intermedia

La presencia de un establecimiento CafeRacer no será obligatoria cuando su inclusión obligase a modificar artificialmente el recorrido o resultase poco lógica desde el punto de vista geográfico. Cada punto conserva coordenadas propias y una posición única en su ruta; se permiten coordenadas y establecimientos repetidos en distintos puntos.

#### Acceso a las rutas

La información general de las rutas publicadas será pública y podrá consultarse sin necesidad de iniciar sesión.

Los usuarios registrados podrán consultar estas mismas rutas desde su cuenta.

Los usuarios con una membresía activa tendrán además acceso a los recursos identificados como exclusivos para miembros, especialmente la descarga de archivos GPX cuando estén disponibles.

En el alcance inicial, la consulta del catálogo público de rutas no requerirá una membresía activa.

Las fichas públicas mostrarán las características del recorrido, sus imágenes y los puntos de paso ordenados. No será necesario representar el trazado completo sobre un mapa interactivo.

Los archivos GPX, cuando estén disponibles, podrán descargarse únicamente por usuarios con una membresía activa. La autorización deberá comprobarse en el backend.

#### Relación con las salidas organizadas

[CONFIRMADO]

Toda salida organizada por CafeRacer deberá disponer de una ruta asociada que describa el recorrido previsto para la actividad.

La existencia de una ruta en el sistema no implica necesariamente que deba estar publicada dentro del catálogo público de rutas. Cada ruta podrá disponer de un criterio de publicación que determine si aparece como contenido independiente dentro del catálogo público de CafeRacer.

De esta forma podrán existir:

- rutas publicadas en el catálogo y utilizadas posteriormente para una o varias salidas organizadas
- rutas creadas específicamente para una salida o actividad y que no se encuentren publicadas como contenido independiente

Aunque la ruta asociada a una salida no forme parte del catálogo público, la página o información de dicha salida deberá mostrar los datos del recorrido necesarios para que el usuario pueda conocer sus características.

Cuando una salida organizada utilice una ruta no publicada que disponga de archivo GPX, los miembros activos podrán descargarlo desde la información de dicha salida.

Este acceso no implicará la publicación de la ruta en el catálogo general.

Una misma ruta podrá utilizarse en diferentes salidas organizadas a lo largo del tiempo.

Cuando una ruta esté asociada a una salida no finalizada con reservas confirmadas, no podrán modificarse los datos que definen su recorrido ni incorporar o sustituir su archivo GPX.

Esta protección comprenderá los puntos del recorrido y su orden, la zona geográfica, la distancia, la duración estimada, la dificultad, el tipo de recorrido y el porcentaje offroad.

La restricción se aplicará mientras exista al menos una salida asociada que cumpla estas condiciones, independientemente de que la ruta sea gestionada por un establecimiento o por el administrador general.

Podrán continuar realizándose modificaciones descriptivas o visuales que no alteren el recorrido ni sus características esenciales.

La publicación o retirada de una ruta del catálogo no deberá eliminar la información histórica de las salidas que hayan estado asociadas a ella.

#### Fuera del alcance inicial de las rutas

[FUTURO]

No forman parte del alcance inicial:

- navegación GPS integrada
- indicaciones giro a giro
- cálculo automático de recorridos
- generación automática de archivos GPX
- seguimiento de usuarios en tiempo real
- integración de tráfico o meteorología
- creación de rutas por parte de usuarios registrados
- comentarios, valoraciones o edición colaborativa de rutas
- representación interactiva del trazado completo sobre mapas
- sistema interno de solicitudes de modificación o retirada de rutas oficiales

### 5.4 Salidas organizadas y puntos de encuentro

[CONFIRMADO]

CafeRacer organizará salidas en moto asociadas a una fecha, un recorrido y unas condiciones concretas de participación.

A diferencia de las rutas publicadas como contenido permanente, una salida organizada representa una actividad concreta de la franquicia y estará vinculada a una ruta existente dentro del sistema.

La ruta asociada a una salida no tendrá que estar necesariamente publicada en el catálogo público de rutas. Esto permitirá utilizar tanto rutas visibles para cualquier visitante como recorridos creados específicamente para una actividad concreta.

Cada salida organizada incluirá, como mínimo:

- nombre o título de la actividad
- establecimiento organizador
- ruta asociada
- fecha y hora de inicio
- fecha y hora de finalización prevista
- punto de encuentro
- número máximo de participantes
- periodo de inscripción
- coste en créditos, cuando corresponda
- condiciones o información específica de participación
- estado de la actividad

La página de cada salida deberá mostrar información suficiente sobre el recorrido asociado para que el usuario pueda conocer sus principales características, aunque la ruta no se encuentre publicada de manera independiente en el catálogo general.

Las salidas publicadas podrán consultarse sin necesidad de autenticación.

Los gestores podrán utilizar rutas publicadas del catálogo general o rutas no publicadas que continúen bajo la gestión de su establecimiento.

La asociación de una ruta no publicada a una salida no implicará su incorporación al catálogo público de rutas.

#### Establecimientos como puntos de encuentro

Los establecimientos CafeRacer aspiran a funcionar como puntos habituales de encuentro para moteros.

Dentro de las salidas organizadas por la franquicia, un establecimiento podrá actuar como:

- punto de reunión previo a la salida
- punto de inicio
- punto de llegada
- punto de parada o descanso
- lugar de despedida al finalizar la actividad

Siempre que resulte coherente con el recorrido, se procurará utilizar los establecimientos CafeRacer como referencia física de las actividades moteras organizadas por la franquicia.

#### Uso por grupos y particulares

Los establecimientos CafeRacer podrán utilizarse también como lugar de encuentro por particulares, grupos de amigos, clubes u otros aficionados que organicen sus propias rutas de manera independiente.

Este uso forma parte del concepto físico y social de los establecimientos, pero no implica que dichas salidas deban gestionarse dentro de la aplicación.

En el alcance inicial del TFG, únicamente las salidas organizadas por CafeRacer serán creadas, publicadas y gestionadas desde la plataforma. La creación de salidas por parte de socios u otros usuarios queda fuera del alcance inicial.

#### Participación

La reserva de plazas en las salidas organizadas por CafeRacer requerirá una membresía activa en el momento de su confirmación. La expiración posterior de la membresía no invalidará las reservas ya confirmadas.

Cada salida podrá disponer de un número máximo de participantes y de un coste configurable en créditos, incluyendo la posibilidad de establecer un coste igual a cero.

Disponer de créditos suficientes no permitirá reservar una salida si la membresía del usuario no se encuentra activa.

La gestión de las plazas y de las reservas se realizará mediante el sistema general de reservas definido en el apartado correspondiente.

Una misma ruta podrá utilizarse en diferentes salidas organizadas a lo largo del tiempo.

#### Modificación y cancelación de salidas

Cuando una salida tenga reservas confirmadas, podrán modificarse sus descripciones e imágenes.

La capacidad podrá aumentarse o reducirse siempre que no quede por debajo del número de reservas confirmadas.

Mientras existan reservas confirmadas, no podrán modificarse las fechas y horas de inicio y finalización prevista, el punto de encuentro, el establecimiento organizador ni la ruta asociada.

La retirada de una salida del catálogo público únicamente estará permitida cuando no existan reservas futuras confirmadas.

Cuando una salida con reservas confirmadas deba dejar de celebrarse, deberá cancelarse. La cancelación provocará la anulación de las reservas afectadas y la devolución de los créditos efectivamente consumidos.

La cancelación de una salida únicamente estará permitida antes de su fecha y hora de finalización prevista, incluso cuando no existan reservas confirmadas. Una vez alcanzada esa finalización, la salida y sus reservas conservarán su estado histórico.

Las operaciones de retirada y cancelación conservarán la información histórica de la salida, sus reservas y la ruta asociada.

No se desarrollarán sistemas adicionales de notificación automática ni reprogramación de salidas dentro del alcance inicial.

### 5.5 Sistema de reservas

[CONFIRMADO]

La primera versión de CafeRacer contemplará tres tipos principales de reserva:

- plazas de aparcamiento para motos
- plazas en eventos
- plazas en salidas organizadas por CafeRacer

Para realizar una reserva será necesario disponer de una cuenta registrada y estar autenticado.

Determinados recursos podrán requerir además una membresía activa.

Las reservas compartirán una lógica general basada en la autenticación del usuario, sus permisos de acceso, la disponibilidad del recurso, su capacidad y, cuando corresponda, el consumo de créditos.

Cada evento, salida organizada o reserva de aparcamiento podrá establecer un coste propio en créditos. Este coste será configurable y podrá ser igual a cero cuando el servicio no requiera consumir créditos.

Antes de confirmar una reserva, el sistema deberá comprobar que:

- el usuario está registrado y autenticado
- el usuario cumple las condiciones de acceso al recurso
- la membresía está activa cuando el recurso la requiera
- el recurso existe y se encuentra disponible
- el plazo de reserva continúa abierto
- existen plazas disponibles
- el usuario no dispone ya de una reserva activa equivalente
- el usuario dispone de suficientes créditos cuando la reserva tenga asociado un coste

Cada reserva corresponderá a una única plaza para el propio usuario.

En eventos reservables y salidas organizadas, el periodo de inscripción tendrá apertura inclusiva y cierre exclusivo, `[apertura, cierre)`, con apertura anterior al cierre. El cierre deberá ser anterior o igual al instante de inicio de la actividad; en el cierre exacto ya no se admitirán inscripciones, también cuando coincida con el inicio. Los bloques de aparcamiento mantienen sus condiciones propias de reserva.

Las reservas deberán conservar su estado para permitir conocer si se encuentran confirmadas o han sido canceladas.

Cada usuario podrá mantener una única reserva confirmada para un mismo evento, salida organizada o bloque de aparcamiento. Las reservas canceladas no ocuparán plazas y no impedirán realizar una nueva reserva válida del mismo recurso.

La confirmación de una reserva deberá realizarse mediante comprobaciones en el backend que impidan superar la capacidad disponible, confirmar reservas duplicadas o eludir las condiciones de acceso.

Cuando una reserva tenga un coste en créditos, su confirmación y el consumo correspondiente deberán mantenerse consistentes. Una reserva no podrá quedar confirmada si falla el consumo, ni podrán descontarse créditos si la reserva no llega a confirmarse.

Las operaciones deberán impedir reservas y consumos duplicados como consecuencia de peticiones repetidas o simultáneas.

El coste en créditos de un evento, salida organizada o bloque de aparcamiento no podrá modificarse mientras existan reservas confirmadas.

Cada reserva conservará la información necesaria para identificar los créditos efectivamente consumidos, de manera que las devoluciones se calculen a partir del movimiento original.

#### Reservas de eventos

Todos los eventos estarán asociados a un establecimiento y dispondrán de información descriptiva, fecha y hora de inicio y fecha y hora de finalización prevista.

La finalización prevista deberá ser posterior al inicio. Se permitirán eventos que comiencen un día y finalicen en una fecha posterior.

Los eventos informativos tendrán carácter exclusivamente público, no admitirán nuevas reservas y no tendrán capacidad reservable, periodo de inscripción ni coste en créditos.

Un evento reservable podrá convertirse en informativo cuando no tenga reservas confirmadas, aunque conserve reservas históricas canceladas. Estas permanecerán almacenadas con sus referencias históricas intactas. La conversión dejará ausentes la capacidad, el periodo de inscripción y el coste del evento y se validará transaccionalmente frente a confirmaciones concurrentes.

Los eventos que permitan reservas dispondrán de una capacidad máxima, un periodo de reserva y un coste configurable en créditos, que podrá ser igual a cero.

Cada evento reservable definirá su condición de acceso, diferenciando entre reservas disponibles para cualquier usuario registrado y reservas exclusivas para miembros activos.

Dentro del alcance inicial podrán existir:

- eventos públicos que únicamente requieran consulta
- eventos reservables por cualquier usuario registrado
- eventos exclusivos cuya reserva requiera una membresía activa

Cada usuario podrá disponer de una única reserva activa para un mismo evento.

Cuando se alcance la capacidad máxima, el sistema impedirá realizar nuevas reservas.

#### Reservas de salidas organizadas

Las salidas gestionadas a través de CafeRacer serán actividades organizadas por la propia franquicia, deberán disponer de una ruta asociada y requerirán una membresía activa para confirmar una reserva.

Podrán incluir:

- establecimiento organizador
- ruta asociada
- fecha y hora de inicio
- fecha y hora de finalización prevista
- punto de encuentro
- número máximo de participantes
- periodo de inscripción
- coste en créditos
- condiciones o información específica de participación

Cada usuario con membresía activa podrá reservar una única plaza en cada salida organizada.

Cuando se alcance el número máximo de participantes, no se admitirán nuevas reservas.

La creación y publicación de salidas por parte de los propios usuarios no forma parte del alcance inicial de la aplicación. Esto no impide que particulares, grupos de amigos o clubes utilicen físicamente los establecimientos CafeRacer como puntos de encuentro para sus propias rutas organizadas fuera de la plataforma.

#### Reservas de aparcamiento

La reserva de aparcamiento estará disponible para usuarios registrados y no requerirá una membresía activa.

La reserva se realizará sobre bloques de disponibilidad definidos por cada establecimiento.

Cada bloque estará asociado, como mínimo, a:

- establecimiento
- fecha
- hora de inicio
- hora de fin
- capacidad
- coste en créditos

El coste será configurable y podrá ser igual a cero.

Los bloques admitirán reservas desde su creación hasta el comienzo de su franja horaria, siempre que no estén cancelados, existan plazas disponibles y se cumplan las condiciones generales de reserva.

No podrán existir bloques activos con franjas horarias solapadas dentro de un mismo establecimiento. Se permitirán bloques consecutivos cuyos horarios no se superpongan.

No será necesario publicar los bloques mediante una operación independiente para permitir su reserva.

El usuario reservará una plaza dentro de un bloque determinado.

CafeRacer gestionará la disponibilidad y capacidad de dichos bloques, pero no asignará al usuario un hueco físico concreto dentro del aparcamiento.

Un usuario no podrá disponer de más de una reserva activa para el mismo establecimiento, fecha y bloque horario.

#### Cancelaciones

Los usuarios registrados podrán cancelar sus propias reservas confirmadas dentro de los plazos establecidos para cada servicio.

Los plazos de cancelación voluntaria serán:

- eventos: hasta 24 horas antes del inicio
- salidas organizadas: hasta 24 horas antes del inicio
- aparcamiento: hasta el comienzo de la franja reservada

Una cancelación voluntaria realizada correctamente dentro del plazo permitido devolverá al usuario los créditos efectivamente consumidos por la reserva.

Los gestores podrán cancelar administrativamente las reservas correspondientes a los recursos de su establecimiento. El administrador general podrá hacerlo sobre cualquier establecimiento.

Las cancelaciones administrativas no estarán sujetas a los plazos de cancelación voluntaria, pero solamente podrán realizarse antes de que finalice el servicio correspondiente.

Para determinar este límite se utilizará la fecha y hora de finalización prevista de los eventos y las salidas organizadas, o la fecha y hora de fin del bloque de aparcamiento.

Esta restricción se aplicará tanto a la cancelación administrativa de reservas individuales como a la cancelación de recursos completos, incluso cuando estos últimos no tengan reservas confirmadas.

Cuando se cancele un evento, una salida organizada o un bloque de aparcamiento antes de su finalización y existan reservas confirmadas, dichas reservas se cancelarán y se devolverán los créditos efectivamente consumidos.

Una vez alcanzada la finalización del servicio, no podrán cancelarse administrativamente el recurso ni sus reservas mediante las operaciones ordinarias.

Si posteriormente resulta necesario compensar a un usuario, el administrador general podrá realizar un ajuste de créditos conforme a R04, sin alterar el estado histórico de la reserva.

Las operaciones de cancelación autorizadas deberán conservar la consistencia entre el recurso, sus reservas y los movimientos de créditos.

Cuando el administrador general desactive una cuenta, las reservas futuras confirmadas de ese usuario se cancelarán automáticamente y se reintegrarán los créditos consumidos. La desactivación no eliminará la cuenta, sus reservas históricas ni sus movimientos de créditos.

La expiración de una membresía no cancelará las reservas exclusivas confirmadas mientras estaba activa. Estas continuarán siendo válidas, aunque el usuario necesitará renovar su membresía para realizar nuevas reservas exclusivas.

El usuario cuya membresía haya expirado podrá cancelar una reserva exclusiva previamente confirmada, siempre que su cuenta permanezca activa y se encuentre dentro del plazo de cancelación permitido.

Las cancelaciones deberán conservar su trazabilidad y no eliminarán los registros históricos de las reservas.

Los movimientos de devolución se vincularán a los consumos originales y deberán impedir que una misma reserva genere devoluciones duplicadas.

La cancelación de reservas y las devoluciones de créditos deberán realizarse de forma consistente para evitar estados incompatibles.

Los costes concretos en créditos que se utilizarán en los datos de demostración se definirán posteriormente.

### 5.6 Gestión de establecimientos

[CONFIRMADO]

El administrador general podrá crear, modificar, desactivar y reactivar establecimientos.

La eliminación física de establecimientos no formará parte del alcance inicial.

Un establecimiento inactivo dejará de aparecer en el catálogo público y no admitirá nuevas reservas de eventos, salidas organizadas o aparcamiento.

La desactivación únicamente podrá realizarse cuando el establecimiento no tenga reservas futuras confirmadas. Si existen, deberán resolverse previamente mediante los procedimientos de cancelación correspondientes.

La desactivación conservará la información del establecimiento y su historial de actividades, reservas y movimientos de créditos.

La reactivación permitirá que el establecimiento vuelva a estar disponible públicamente.

Los gestores de establecimiento dispondrán de una zona privada desde la que podrán administrar únicamente la información y los servicios operativos correspondientes al establecimiento que tengan asignado.

El gestor no tendrá capacidad para modificar información estructural o corporativa del establecimiento, como:

- nombre comercial
- descripción general
- dirección
- identidad o configuración global del establecimiento

Estos datos serán gestionados por el administrador general y podrán modificarse, cuando sea necesario, a petición del responsable del establecimiento. También le corresponderá la configuración estructural de los servicios concretos asociados al local, incluidos su tipo, nombre propio y descripción.

El gestor podrá modificar aquellos datos relacionados con la operación habitual de su establecimiento, entre ellos:

- horarios
- información de contacto
- imágenes
- disponibilidad operativa de los servicios existentes
- información operativa o avisos relacionados con el funcionamiento del establecimiento

La disponibilidad informativa de los servicios no sustituirá la gestión de bloques de aparcamiento definida en R09.

#### Gestión de eventos

El gestor podrá:

- crear eventos asociados a su establecimiento
- modificar su información
- establecer fechas, aforo, periodo de reserva y coste en créditos
- publicarlos o retirarlos
- cancelarlos
- consultar las reservas y participantes asociados

El gestor podrá publicar directamente los eventos de su establecimiento y establecer sus condiciones de acceso sin requerir aprobación previa del administrador general.

Cuando un evento tenga reservas confirmadas, podrán modificarse sus descripciones e imágenes.

También podrá modificarse su capacidad, siempre que no se reduzca por debajo del número de reservas confirmadas.

Todos los eventos deberán disponer de fechas y horas de inicio y finalización prevista coherentes, siendo la finalización posterior al inicio.

Mientras existan reservas confirmadas, no podrán modificarse las fechas y horas de inicio y finalización prevista, el establecimiento organizador, la condición de acceso ni el coste en créditos.

La retirada de un evento del catálogo público únicamente estará permitida cuando no existan reservas futuras confirmadas.

Cuando un evento con reservas confirmadas deba dejar de celebrarse, deberá cancelarse. Esta operación provocará la cancelación de las reservas asociadas y la devolución de los créditos efectivamente consumidos, mediante los mecanismos generales de reservas y créditos.

La cancelación de un evento solo estará permitida antes de su fecha y hora de finalización prevista, incluso cuando no existan reservas confirmadas. Una vez alcanzada esa finalización, no podrá utilizarse la cancelación ordinaria para alterar el evento ni sus reservas históricas.

La retirada y cancelación conservarán los datos históricos necesarios para garantizar la trazabilidad.

No se desarrollarán sistemas adicionales de notificación automática ni reprogramación de eventos dentro del alcance inicial.

#### Gestión de salidas organizadas

El gestor podrá:

- crear salidas organizadas por su establecimiento
- definir las fechas y horas de inicio y finalización prevista, condiciones, plazas y coste en créditos
- seleccionar una ruta existente o crear la ruta necesaria para la actividad
- modificar o cancelar las salidas
- consultar sus reservas y participantes

El gestor podrá publicar directamente las salidas organizadas por su establecimiento, sin requerir aprobación previa del administrador general.

La edición, retirada y cancelación de salidas estarán sometidas a las restricciones definidas en el apartado correspondiente.

Las fechas y horas de inicio y finalización prevista deberán ser coherentes y no podrán modificarse mientras existan reservas confirmadas. Tampoco podrá modificarse el coste en créditos mientras existan dichas reservas.

La cancelación de una salida, con o sin reservas confirmadas, solamente estará permitida antes de su finalización prevista.

Estas restricciones también serán aplicables al administrador general cuando gestione salidas de cualquier establecimiento.

Los gestores podrán crear rutas para sus actividades y modificar aquellas que continúen bajo la gestión de su establecimiento, incluyendo sus datos, puntos de recorrido, imágenes y archivos GPX.

Estas rutas podrán utilizarse en salidas organizadas aunque no estén publicadas en el catálogo general.

La publicación de rutas en el catálogo oficial corresponderá exclusivamente al administrador general, que podrá revisar y modificar su información antes de publicarlas.

Cuando una ruta creada por un gestor sea publicada por primera vez, pasará a estar bajo gestión exclusiva de la administración central.

Desde ese momento, el gestor original perderá los permisos de modificación, aunque podrá continuar utilizando la ruta en sus actividades.

La retirada posterior de la ruta del catálogo público no devolverá automáticamente su gestión al establecimiento que la creó.

Las solicitudes de modificación o retirada de rutas oficiales se comunicarán fuera de la aplicación. No se desarrollará un sistema interno de solicitudes dentro del alcance inicial.

#### Gestión del aparcamiento

El gestor podrá administrar la disponibilidad del aparcamiento de su establecimiento mediante bloques de reserva.

Podrá:

- crear bloques de disponibilidad
- establecer fecha y franja horaria
- definir el número de plazas disponibles
- establecer su coste en créditos
- modificar o cancelar bloques
- consultar las reservas realizadas

Cuando un bloque tenga reservas confirmadas, el gestor podrá aumentar su capacidad o reducirla sin quedar por debajo del número de reservas confirmadas.

Mientras existan reservas confirmadas, no podrán modificarse la fecha, el horario, el establecimiento asociado ni el coste en créditos.

Los cambios de horario de un bloque sin reservas deberán respetar las reglas de validación y ausencia de solapamientos.

El gestor podrá cancelar bloques de su establecimiento aunque existan reservas confirmadas, siempre que todavía no haya finalizado la franja horaria correspondiente.

Una vez alcanzada la finalización del bloque, no podrá cancelarse mediante las operaciones ordinarias, independientemente de que tenga reservas confirmadas.

La cancelación impedirá nuevas reservas y provocará la cancelación de las reservas asociadas y la devolución de los créditos efectivamente consumidos.

Los bloques cancelados conservarán su información y las relaciones históricas con las reservas y los movimientos de créditos correspondientes.

Los bloques no dispondrán de operaciones independientes de publicación o retirada.

Estas mismas restricciones serán aplicables al administrador general cuando gestione bloques de cualquier establecimiento.

#### Créditos promocionales

El gestor podrá consultar el saldo de créditos asignado a su establecimiento.

Podrá transferir créditos desde ese saldo al de cualquier usuario registrado como recompensa por promociones, cupones, acciones u otras iniciativas relacionadas con la actividad del establecimiento.

El usuario beneficiario no necesitará disponer de una membresía activa para recibir estos créditos.

Toda transferencia deberá:

- utilizar únicamente créditos disponibles en el saldo del establecimiento
- identificar al usuario beneficiario
- registrar la cantidad transferida
- incluir un motivo o concepto
- conservarse en el historial de movimientos

El gestor no podrá crear nuevos créditos ni modificar directamente el saldo general de un usuario. La asignación de créditos a los establecimientos será responsabilidad del administrador general.

#### Merchandising

CafeRacer dispondrá de un catálogo general de productos gestionado exclusivamente por el administrador general.

Los gestores de establecimientos no podrán crear, modificar, publicar ni retirar productos del catálogo.

La versión inicial no contemplará operaciones de gestión de existencias o disponibilidad de merchandising por establecimiento.

#### Acceso a reservas y usuarios

El gestor podrá consultar la información de los usuarios necesaria para gestionar las reservas correspondientes a su establecimiento.

Este acceso se limitará a la información necesaria para prestar el servicio y no implicará capacidad para modificar:

- cuentas de usuario
- roles
- membresías
- datos generales del perfil
- saldo general de créditos

#### Restricción por establecimiento

Un gestor solo podrá administrar recursos pertenecientes al establecimiento que tenga asignado.

No podrá modificar ni gestionar:

- otros establecimientos
- eventos de otros establecimientos
- salidas de otros establecimientos
- disponibilidad de aparcamiento de otros establecimientos
- créditos promocionales de otros establecimientos
- rutas creadas y gestionadas por otros establecimientos, aunque pueda utilizar una ruta publicada cuando resulte adecuada para una salida propia

### 5.7 Administración general

[CONFIRMADO]

El administrador general dispondrá de acceso a la gestión global de la plataforma.

El alcance inicial contempla la administración de:

- establecimientos y su información estructural
- cuentas de usuario y roles
- membresías y su estado
- créditos de usuarios y establecimientos
- rutas y su publicación en el catálogo general
- eventos y actividades
- productos del catálogo general de merchandising
- reservas y recursos asociados
- consulta del registro común de trazabilidad de operaciones administrativas

El administrador general será además responsable de las operaciones globales que no correspondan a un gestor de establecimiento, como la asignación de créditos promocionales a los establecimientos o la publicación de rutas en el catálogo público.

La existencia de una cuenta de usuario, su rol administrativo y el estado de su membresía deberán tratarse como conceptos diferenciados.

Las operaciones concretas disponibles sobre cada recurso se detallan en [Requisitos RFTP](03_requisitos_rftp.md) y [Casos de uso](04_casos_de_uso.md).

### 5.8 Datos de demostración

[CONFIRMADO]

La versión inicial de CafeRacer utilizará tres establecimientos ficticios como datos de demostración, situados en:

- Sevilla
- Málaga
- Granada

La elección de estas tres ciudades permitirá representar diferentes contextos dentro de Andalucía y ofrecer suficiente variedad para demostrar el funcionamiento de la franquicia.

El uso de varios establecimientos permitirá probar y mostrar funcionalidades como:

- diferenciación de servicios entre establecimientos
- autorización de gestores limitada a su propio establecimiento
- organización independiente de eventos y salidas
- disponibilidad de aparcamiento
- asignación y utilización de créditos promocionales
- localización del establecimiento CafeRacer más cercano

Los tres establecimientos compartirán los elementos básicos definidos para la franquicia, pero podrán disponer de diferentes servicios adicionales, actividades y características.

[PENDIENTE]

Los datos y servicios de los tres establecimientos se concretan en 5.8.1–5.8.4 y están cargados en desarrollo. Permanecen pendientes las imágenes y los recursos funcionales adicionales todavía no aprobados; no se completan mediante datos inventados.

#### 5.8.1 CafeRacer Sevilla · Primer establecimiento aprobado

[CONFIRMADO]

Se confirma CafeRacer Sevilla en Avenida de Miraflores, 18-20, 41008 Sevilla, activo y con coordenadas `37.399770`, `-5.979540`. Su descripción se sitúa en la antigua Fábrica de Vidrio La Trinidad. El horario descriptivo aprobado es «Domingo a jueves: 06:00–02:00. Viernes, sábados y vísperas de festivo: 06:00–03:00.», con teléfono `+34 954 22 22 22`, correo `sevilla@caferacer.leadfrg.club` y avisos operativos nulos. Los diez valores informados, incluida la descripción literal, y los textos de sus servicios se conservan íntegros en el [manifiesto versionado](../backend/db/seeds/establishments-demo.json); el identificador lo genera PostgreSQL.

| Tipo común | Servicio concreto disponible |
| --- | --- |
| Cafetería | CafeRacer Coffee Bar |
| Terraza | Patio La Trinidad |
| Espacio cultural | Nave Central |
| Restaurante | El Horno |
| Música y vinilos | 33 RPM |
| Exposición de motocicletas | Motor Hall |

Se conserva una cuenta del establecimiento con saldo inicial cero conforme al modelo. Aparcamiento y merchandising mantienen sus propios modelos; la oficina es un espacio interno. Esta distribución no crea nuevos servicios funcionales, reservas ni recursos adicionales en la carga. La ubicación y los contactos pertenecen a la franquicia ficticia; el dominio se declara no registrado ni configurado en los datos aprobados y no se habilita correo. La [carga técnica](11_entorno_local.md#51-establecimientos-aprobados-de-demostración) se limita a desarrollo y sus [resultados](10_bitacora_de_desarrollo.md#datos-de-demostración--caferacer-sevilla) no cierran I01 ni la integración completa.

#### 5.8.2 CafeRacer Málaga · Datos aprobados

[CONFIRMADO]

La sede ficticia de CafeRacer Málaga se sitúa en la antigua sede de Sevillana de Electricidad / Endesa, en La Malagueta: Calle Maestranza, 6, 29016 Málaga. Se aprueban estado activo, coordenadas `36.719007`, `-4.410460`, teléfono `+34 952 22 22 22`, correo `malaga@caferacer.leadfrg.club` y avisos operativos nulos. El horario descriptivo es «Domingo a jueves: 08:00–01:00. Viernes, sábados y vísperas de festivo: 08:00–02:00.». La descripción literal y los textos de servicios se conservan en el [manifiesto](../backend/db/seeds/establishments-demo.json).

Las coordenadas son una referencia aproximada del conjunto histórico, no de la entrada exacta; no se infiere precisión adicional de sus seis decimales almacenados. Sus servicios disponibles se relacionan en 5.8.4.

#### 5.8.3 CafeRacer Granada · Datos aprobados

[CONFIRMADO]

La sede ficticia de CafeRacer Granada se sitúa en la antigua Fábrica de Harinas El Capitán, en Fígares, identificada en la propuesta como actual sede del CEIP Profesor Tierno Galván: Calle Agustina de Aragón, 2, 18005 Granada. Se aprueban estado activo, coordenadas `37.167950`, `-3.600250`, teléfono `+34 958 22 22 22`, correo `granada@caferacer.leadfrg.club` y avisos operativos nulos. Comparte exactamente el horario de Málaga. La cafetería se denomina definitivamente **Road Café**; sustituye la propuesta anterior «Grano Coffee Bar».

Las coordenadas son una referencia aproximada del recinto histórico y no de una entrada exacta. La descripción literal y los textos de sus seis servicios se conservan en el manifiesto; la relación con el catálogo común se recoge a continuación.

#### 5.8.4 Catálogo común de los tres establecimientos

[CONFIRMADO]

La demostración comprende tres establecimientos activos, nueve tipos distintos, dieciocho servicios concretos disponibles y tres cuentas de establecimiento con saldo inicial cero. Los tipos comunes se reutilizan, sin duplicarlos por local. La tabla indica el nombre del servicio asociado; «—» significa que no existe esa asociación, no que un servicio registrado esté temporalmente indisponible.

| Tipo común | Sevilla | Málaga | Granada |
| --- | --- | --- | --- |
| Cafetería | CafeRacer Coffee Bar | Volt Coffee Bar | Road Café |
| Terraza | Patio La Trinidad | Patio de la Luz | Patio del Molino |
| Espacio cultural | Nave Central | Sala de Máquinas | Sala de las Cerchas |
| Restaurante | El Horno | — | La Mesa del Capitán |
| Música y vinilos | 33 RPM | — | Surco 33 |
| Exposición de motocicletas | Motor Hall | Voltage Garage | — |
| Estudio de tatuajes | — | Black Spark Tattoo | — |
| Barbería | — | Pistón Barber Shop | — |
| Librería | — | — | Página y Pistón |

Los tres locales contemplan aparcamiento para motos, merchandising y oficina de gestión, sin añadir por ello registros a `establishment_services`. Aparcamiento y merchandising mantienen sus modelos propios y la oficina es interna. No se cargan imágenes, actividades, rutas, bloques, productos, usuarios ni reservas.

Las sedes y actividades son ficticias; los edificios reales conservan sus usos actuales y no se presentan como sustituidos en la realidad. Correos y teléfonos son datos de demostración, sin garantizar que existan o estén habilitados; no se prueban comunicaciones externas. La [carga local](11_entorno_local.md#51-establecimientos-aprobados-de-demostración) y su [verificación](10_bitacora_de_desarrollo.md#datos-de-demostración--catálogo-completo-de-establecimientos) no completan IF-03 ni I01.5.

### 5.9 Geolocalización de establecimientos

[CONFIRMADO]

CafeRacer permitirá al usuario utilizar su ubicación actual para identificar el establecimiento de la franquicia más cercano.

Esta funcionalidad estará disponible desde la parte pública de la aplicación y no requerirá disponer de una cuenta de usuario.

Cada establecimiento tendrá asociadas unas coordenadas geográficas que permitirán comparar su posición con la ubicación facilitada por el dispositivo del usuario.

La búsqueda por proximidad considerará únicamente los establecimientos activos.

Cuando el usuario solicite esta funcionalidad, el navegador deberá pedir su autorización antes de acceder a los datos de localización.

Una vez obtenida la posición, CafeRacer podrá:

- identificar el establecimiento más próximo
- mostrar su información básica
- indicar una distancia aproximada
- comparar, cuando resulte útil, la distancia respecto a los demás establecimientos disponibles

El cálculo inicial se basará en la distancia geográfica entre las coordenadas del usuario y las de los establecimientos.

No será necesario calcular rutas por carretera, tiempos reales de viaje ni información de tráfico.

Si el usuario no concede permiso de geolocalización, la aplicación continuará siendo completamente utilizable y permitirá consultar manualmente el listado y las fichas de los establecimientos.

La ubicación obtenida para realizar esta consulta no deberá utilizarse para mantener un historial de posiciones del usuario.

#### Fuera del alcance inicial de la geolocalización

[FUTURO]

No forman parte del alcance inicial:

- navegación desde la ubicación del usuario hasta el establecimiento
- cálculo de rutas por carretera
- estimación de tiempos según tráfico
- seguimiento continuo de la posición
- almacenamiento del historial de ubicaciones del usuario
- integración obligatoria con plataformas externas de mapas o navegación

### 5.10 Catálogo de merchandising

[CONFIRMADO]

CafeRacer dispondrá de un catálogo general de productos de merchandising gestionado exclusivamente por el administrador general de la franquicia.

El catálogo será único para todos los establecimientos y tendrá carácter informativo dentro del alcance inicial del TFG.

Los visitantes podrán consultar los productos publicados sin necesidad de autenticación ni membresía.

#### Información de los productos

Cada producto podrá almacenar:

- nombre
- descripción
- categoría
- precio en euros
- imagen principal
- imágenes adicionales, cuando proceda
- tallas, colores y otras características descriptivas, cuando corresponda
- estado de publicación

Las categorías iniciales serán Ropa, Accesorios, Complementos y Otros.

El administrador seleccionará una categoría para cada producto. No será necesario implementar una gestión independiente de categorías.

Las tallas, los colores y otras características tendrán carácter informativo. No se gestionarán como variantes independientes de producto.

El precio será único para toda la franquicia, positivo, expresado en euros con dos decimales y mostrado con IVA incluido.

No se implementarán cálculos fiscales, descuentos, promociones comerciales ni precios diferenciados por establecimiento.

#### Gestión administrativa

El administrador general podrá:

- crear productos como borradores
- modificar su información
- establecer categorías y precios
- gestionar la imagen principal y las imágenes adicionales
- publicar productos
- retirar productos del catálogo
- recuperar productos retirados mediante una nueva publicación

Para publicar un producto será obligatorio disponer de nombre, descripción, categoría, precio válido e imagen principal.

Los borradores podrán conservar información incompleta mientras no se publiquen.

Los productos retirados dejarán de aparecer públicamente, pero conservarán su información para permitir su consulta administrativa y posterior recuperación.

No se implementará la eliminación física de productos desde la interfaz administrativa.

Los gestores de establecimientos no podrán crear, modificar, publicar ni retirar productos.

#### Consulta pública

El catálogo público mostrará los productos publicados mediante tarjetas con su información principal.

Cada producto dispondrá de una ficha en la que podrán consultarse su descripción, precio, imágenes y características disponibles.

La ficha podrá incluir una galería de imágenes cuando el producto disponga de fotografías adicionales.

El catálogo incorporará:

- búsqueda de productos por nombre
- filtro por categoría
- acceso a la ficha de cada producto

No se desarrollarán filtros avanzados por tallas, colores, disponibilidad o combinaciones de atributos.

#### Disponibilidad y compra presencial

La aplicación no gestionará existencias ni disponibilidad de productos por establecimiento.

Las fichas mostrarán el mensaje «Consulta disponibilidad en tu establecimiento CafeRacer» y podrán ofrecer acceso al listado de establecimientos.

La disponibilidad real y la compra de los artículos se gestionarán presencialmente, fuera de la aplicación.

No se ofrecerán operaciones de compra, reserva de artículos o solicitud de pedidos desde el catálogo.

#### Datos de demostración

Se preparará posteriormente un catálogo ficticio de aproximadamente seis a ocho productos que permita demostrar diferentes categorías y características.

Los productos, imágenes y precios concretos se determinarán durante la preparación de los datos de demostración.

#### Posibles ampliaciones futuras

[FUTURO]

Quedan fuera del alcance inicial:

- disponibilidad de productos por establecimiento
- gestión de existencias y control de stock
- variantes independientes de tallas y colores
- administración dinámica de categorías
- filtros y opciones avanzadas de catálogo
- carrito de compra y proceso de checkout
- pedidos, envíos y pagos online
- precios diferenciados por establecimiento
- promociones comerciales complejas
- comercio electrónico completo

### 5.11 Trazabilidad de operaciones

[CONFIRMADO]

CafeRacer deberá conservar información suficiente para reconstruir las operaciones relevantes que modifiquen datos o estados de la plataforma.

La trazabilidad comprenderá, cuando corresponda:

- activación y desactivación de cuentas
- asignación y retirada de roles administrativos
- activación, renovación y cambios de estado de membresías
- movimientos y ajustes de créditos
- confirmación y cancelación de reservas
- operaciones de gestión sobre establecimientos, rutas, eventos, salidas organizadas, bloques de aparcamiento y productos de merchandising

Las consultas ordinarias, la navegación y la visualización de contenidos no requerirán registros específicos de trazabilidad.

#### Información de las operaciones

Los registros deberán permitir identificar:

- fecha y hora de la operación
- usuario responsable o identificación del sistema cuando sea automática
- tipo de operación realizada
- tipo e identificador del recurso afectado
- información necesaria para conocer el cambio realizado
- valores anteriores y nuevos cuando sean relevantes para reconstruir la modificación

No será necesario almacenar copias completas de los recursos cuando la información pueda conservarse mediante referencias y datos concretos del cambio.

La trazabilidad no deberá registrar contraseñas, tokens ni información personal innecesaria.

#### Integración con los historiales existentes

Los movimientos de créditos conservarán su historial específico conforme a R04.

Las reservas, cancelaciones y devoluciones conservarán sus relaciones y estados históricos conforme a R10.

Estos mecanismos se complementarán con un registro común y sencillo de operaciones administrativas cuando resulte necesario identificar quién realizó una actuación y qué recurso modificó.

El registro común no deberá duplicar innecesariamente los datos almacenados en los historiales funcionales.

Las operaciones automáticas deberán poder identificarse por su origen en el sistema.

El registro de trazabilidad funcional se aplicará a las operaciones completadas correctamente. Los errores e intentos fallidos se tratarán mediante registros técnicos separados, sin requerir un sistema avanzado de auditoría de seguridad.

#### Integridad y consulta

Los registros de trazabilidad no podrán modificarse ni eliminarse mediante las operaciones ordinarias de la aplicación.

La operación principal y su trazabilidad deberán mantenerse consistentes para evitar cambios confirmados sin el registro correspondiente.

El administrador general dispondrá de una interfaz sencilla de consulta del registro común, exclusivamente de lectura.

Los gestores y usuarios mantendrán acceso únicamente a los historiales funcionales que les correspondan según sus permisos.

#### Límites del alcance

No se implementarán:

- cuadros de mando avanzados de auditoría
- análisis estadísticos de operaciones
- exportaciones específicas del registro
- sistemas automáticos de alertas
- auditorías de seguridad complejas
- registro exhaustivo de navegación o consultas públicas

Cada operación administrativa completa que requiera auditoría genera un único registro común, con exactamente un recurso principal y su responsable u origen automático. Los demás cambios se conservan en los históricos funcionales. La operación y su registro obligatorio se confirman transaccionalmente.

La representación lógica del registro se recoge en el apartado 4 de [modelo de datos](05_modelo_de_datos.md#4-modelo-lógico-y-relacional); su implementación permanece pendiente.

---

## 6. Límites del alcance

[CONFIRMADO]

CafeRacer no pretende implementar una plataforma comercial completa ni reproducir todos los procesos que podrían existir en una franquicia real.

El alcance se concentrará en las funcionalidades necesarias para demostrar de forma coherente las competencias técnicas previstas para el TFG y la lógica de negocio principal de la plataforma.

Quedan fuera del alcance comprometido, entre otros:

- comercio electrónico completo, pedidos, envíos y pagos online
- gestión avanzada de stock y variantes de producto
- reservas de mesas de cafetería o restaurante
- funcionalidades avanzadas de red social o comunidad
- creación de rutas o salidas por parte de usuarios registrados
- navegación GPS, seguimiento en tiempo real e integración avanzada con tráfico o meteorología
- integración con sistemas de caja o TPV
- sistemas avanzados de notificaciones
- promociones complejas o automatizadas

Estas funcionalidades podrán estudiarse como posibles ampliaciones futuras, pero no deben condicionar la finalización del alcance principal.

---

## 7. Criterio de alcance

[CONFIRMADO]

El alcance del proyecto debe mantenerse dentro de una complejidad adecuada para un TFG de Desarrollo de Aplicaciones Web.

Se priorizará completar correctamente un conjunto coherente de funcionalidades que permita demostrar:

- frontend responsive
- backend
- API
- persistencia relacional
- autenticación
- autorización mediante roles
- reglas de negocio
- validación
- seguridad
- pruebas
- despliegue
- control de versiones

La incorporación de nuevas funcionalidades deberá valorarse según su impacto sobre el desarrollo y sobre la documentación necesaria.

Una funcionalidad propuesta durante el desarrollo no se considerará parte del alcance confirmado hasta que se adopte expresamente como decisión del proyecto.

---

## 8. Posibles ampliaciones futuras

[FUTURO]

El anteproyecto y las decisiones posteriores contemplan como posibles evoluciones:

- comercio electrónico completo e integración con pasarelas de pago
- renovación automática de membresías con pagos recurrentes
- reservas de mesas
- gestión avanzada de stock y variantes de producto
- promociones vinculadas a consumiciones, compras, hitos o justificantes de viaje
- compra directa de paquetes de créditos
- notificaciones avanzadas
- integración con servicios externos de navegación, tráfico o meteorología
- creación de rutas o salidas por parte de usuarios registrados
- comentarios, valoraciones y otras funcionalidades de comunidad
- integración con TPV u otros sistemas de los establecimientos

Las ampliaciones futuras deberán mantenerse separadas de los requisitos comprometidos para la versión desarrollada como TFG.

---

## 9. Aspectos pendientes de concretar

[PENDIENTE]

La primera versión del contexto y alcance queda definida. Los siguientes puntos permanecen pendientes de parametrización o detalle y no modifican el alcance funcional confirmado:

- costes en créditos de eventos, salidas y bloques de aparcamiento utilizados como datos de demostración
- identificación concreta de los eventos de demostración que serán generales o exclusivos para miembros
- imágenes y recursos adicionales todavía no aprobados de los tres establecimientos; sus datos y servicios de demostración están concretados en 5.8.1–5.8.4

Estos valores deberán concretarse durante la preparación de los datos iniciales de demostración, respetando los requisitos y reglas de negocio ya definidos.
