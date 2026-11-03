# 08 · Planificación y seguimiento del proyecto

**Proyecto:** CafeRacer — TFG de Desarrollo de Aplicaciones Web  
**Fecha de referencia de la línea base:** 29/10/2026

**Último punto de control:** 03/11/2026

**Estado:** PLANIFICACIÓN PROVISIONAL — SEGUIMIENTO ACADÉMICO ACTIVO

## 1. Objetivo y criterios de seguimiento

Este documento relaciona la planificación inicial, las estimaciones agregadas,
los hitos académicos y los resultados verificables del proyecto. Su finalidad
es justificar la evolución del trabajo y su evaluación en la memoria.

La planificación se apoya en el [RFTP](03_requisitos_rftp.md), los
[casos de uso](04_casos_de_uso.md) y las decisiones confirmadas de
[arquitectura](06_arquitectura.md). El [índice documental](00_indice.md)
recoge el estado de las fases.

Se distinguen tres magnitudes: las estimaciones de esfuerzo, la dedicación
real acreditada y las previsiones de calendario. Las estimaciones no prueban
duraciones reales ni resultados de implementación. La disponibilidad personal
y los registros privados de seguimiento quedan fuera de la exposición
académica y del repositorio.

El progreso se evaluará mediante entregables, requisitos y tareas cubiertos,
pruebas ejecutadas, integración, despliegue y referencias Git verificables.
Una funcionalidad requerirá sus criterios de aceptación y las pruebas
pertinentes para considerarse terminada.

La revisión editorial de privacidad conserva los hechos académicos, las
estimaciones agregadas y la comparabilidad de las revisiones. No constituye
una desviación de ejecución ni un nuevo registro de trabajo realizado.

## 2. Calendario académico

Las fechas académicas corresponden a las referencias del centro. El objetivo
interno de finalización se identifica por separado como propuesta de
planificación.

| Hito                             | Fecha         | Estado u objetivo                                 |
| -------------------------------- | ------------- | ------------------------------------------------- |
| Primera entrega parcial          | 09/10/2026    | Realizada                                         |
| Segunda entrega parcial          | 20/11/2026    | Referencia orientativa del 85 %                   |
| Objetivo interno de finalización | 20/11/2026    | Aspirar a disponer del TFG completo para revisión |
| Depósito final                   | 07/12/2026    | Entrega definitiva del proyecto y la memoria      |
| Defensa                          | 14–18/12/2026 | Día concreto pendiente de confirmación            |

El objetivo interno del 20 de noviembre es más exigente que la referencia
académica del 85 %. No constituye una nueva exigencia del centro ni una garantía
de finalización. El 85 % es una referencia académica, no una medida del avance
real del proyecto.

La fecha límite de depósito es el 7 de diciembre. El periodo posterior se reservará para preparar y ensayar la defensa.

## 3. Marco temporal del proyecto

El calendario de desarrollo está limitado por la segunda entrega y el
depósito final del apartado 2. Los objetivos internos permiten ordenar
dependencias, revisar prioridades y contrastar el progreso con los
entregables disponibles.

La planificación se revisará periódicamente a partir del alcance pendiente,
las estimaciones por bloques y las evidencias técnicas. El calendario es
provisional y no garantiza el cumplimiento de todos los objetivos.
Las revisiones conservarán la referencia inicial y justificarán las
diferencias mediante hitos y resultados.

## 4. Hitos documentales y evidencias

**Estado:** HITOS DOCUMENTALES REVISADOS Y DOCUMENTADOS.

Los hitos relacionan resultados académicos con documentación y versionado.
Las fechas identifican entregas, cierres y decisiones pertinentes; no
describen jornadas de dedicación.

| Fecha o periodo | Hito | Referencia |
| --- | --- | --- |
| Septiembre de 2026 | Definición inicial y repositorio | [Contexto][contexto] |
| 09/10/2026 | Definición funcional y primera entrega | [RFTP][rftp] |
| Octubre de 2026 | Cierre del modelo de datos | [Modelo][modelo] |
| 29/10/2026 | Cierre de arquitectura | [Arquitectura][arquitectura] |
| 29/10/2026 | Línea base de planificación | Este documento |
| 01/11/2026 | Cierre de navegación e interfaces | [Interfaces][interfaces] |
| 01/11/2026 | Maquetas y sistema visual | [Diseño visual][maquetas] |
| 03/11/2026 | Cierre de diseño API | [09] y [B13] |

[contexto]: 01_contexto_y_alcance.md
[rftp]: 03_requisitos_rftp.md
[modelo]: 05_modelo_de_datos.md
[arquitectura]: 06_arquitectura.md
[interfaces]: 07_navegacion_e_interfaces.md
[maquetas]: 07_navegacion_e_interfaces.md#112-diseño-visual-de-interfaces-representativas
[09]: 09_contratos_api.md
[B13]: api/b13_revision_y_cierre.md

**Evidencias técnicas y de versionado:**

- Definición inicial, anteproyecto, autorización académica y repositorio:
  [contexto](01_contexto_y_alcance.md), [README](../README.md#desarrollo)
  y `2f7a0d6`.
- Definición funcional y primera entrega: doce requisitos principales,
  29 casos de uso, cuatro diagramas UML y modelo conceptual inicial;
  `f05a423`, `aa43a32`, `0b28723`, `6bed820` y `232be67`.
- Modelo de datos: diseño conceptual, lógico-relacional y físico cerrado,
  con 23 tablas, 206 columnas y 51 relaciones;
  `dee3d6a`, `1e004e6` y `73668c4`.
- Arquitectura: AT-01–AT-21 y diagramas de componentes y despliegue revisados;
  `e3dd429`, `bee280e`, `396150a`, `7ade852` y `d9c8719`.
- Planificación inicial y estructura de seguimiento: `c6b5ad1` y `f0b908d`.
- Navegación e interfaces: inventario IF-01–IF-34, recorridos, layouts,
  criterios visuales, responsive, accesibilidad y mapas aprobados;
  `41c316a`, `c1f5a6f`, `d06b2a3`, `a0b6dff`, `c08ed5b` y `506d757`.
- Diseño visual representativo: 12 maquetas de escritorio, cuatro móviles
  y biblioteca Figma de 41 componentes reutilizables y variantes;
  fuente editable, exportaciones e integración documental en `f1726cc`.
- Contratos API: API-B01–API-B12 definidos, API-01–API-290 confirmadas y
  revisión transversal API-B13 cerrada; `76817fe`.

Los commits acreditan el versionado de los entregables correspondientes,
sin medir por sí mismos el tiempo dedicado. Los resultados documentales no
acreditan código, migraciones, pruebas de aplicación ejecutadas ni despliegue.
La implementación todavía no ha comenzado.

## 5. Estimación de dedicación por bloques de trabajo

**Estado:** 141 HORAS ESTIMADAS POR BLOQUE DE TRABAJO.

Las cifras corresponden al trabajo documental realizado y se presentan
agregadas por fases académicas. Se conserva la correspondencia con B01–B09,
sin duplicar bloques ni contabilizar de nuevo sus estimaciones.

| Fase | Bloques originales | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| Definición inicial y requisitos | B01–B03 | 44 |
| Modelo de datos | B04 | 30 |
| Arquitectura técnica | B05 | 24 |
| Planificación, navegación e interfaces | B06–B08 | 27 |
| Contratos API | B09 | 16 |
| **Total** | | **141** |

Son estimaciones agregadas de dedicación, no una medición definitiva ni horas
reales verificadas. Su desglose académico final se contrastará con resultados
y evidencias, conforme al apartado 9.

Las 190 horas estimadas por bloque de trabajo de I0–I6 corresponden a
implementación futura y se mantienen separadas de este acumulado histórico.
Ninguna de las dos cifras expresa disponibilidad temporal personal.

## 6. Planificación de implementación

### 6.1. Línea base y situación de partida

El calendario académico del apartado 2 y los objetivos internos de 7.1
conservan la línea base provisional del 29/10/2026. Las revisiones posteriores
se contrastan con esa referencia, identificando sus diferencias y motivos.

En la situación inicial estaban consolidados el diseño funcional, el modelo
de datos y la arquitectura. La navegación, los contratos API y la revisión
de la planificación constituían trabajo posterior. Los cierres documentales
se recogen en 4; la implementación, las pruebas de aplicación y el despliegue
no se presentan como realizados.

### 6.2. Estrategia de referencia y revisión

La propuesta inicial ordenaba el trabajo como **diseño previo → actualización
de memoria → implementación incremental → pruebas y revisión → cierre
académico**. Preveía completar navegación, diseños representativos, contratos
esenciales y planificación antes de implementar los módulos afectados.

Los detalles dependientes de la implementación se concretarán antes o durante
cada incremento. Las pruebas y la revisión acompañarán el desarrollo conforme
a AT-17, con actualización documental cuando existan nuevas decisiones o
resultados acreditados. La revisión del 03/11 concreta la estrategia en 6.3,
el esfuerzo futuro en 6.4 y el calendario provisional en 6.5.

### 6.3. Estrategia de implementación acordada · 03/11/2026

Esta revisión posterior concreta la implementación sin sustituir la línea
base del 29/10 ni el control del 01/11. Se acuerda un desarrollo incremental
vertical, orientado a resultados verificables, con dependencias técnicas,
pruebas progresivas y trazabilidad:

**Requisito → Función → Tarea → Prueba → Código → Commit.**

Los bloques previstos son I0–I6, descritos en 6.4. La prioridad del camino
crítico es **I0 → I1 → I2 → I4 → I5**, incorporando las funcionalidades
necesarias de I3 y los servicios transversales de I6 según sus dependencias.
No constituye una secuencia estrictamente lineal.

Las pruebas, la seguridad y la auditoría se incorporarán a los incrementos
afectados, conforme al RFTP y a AT-17; no se aplazan en conjunto a I6.
El despliegue comenzará cuando exista un primer recorrido funcional adecuado
para ello, conforme a AT-11 y AT-18, sin reservarlo íntegramente para el final.
Las decisiones técnicas y sus pendientes se mantienen en
[arquitectura](06_arquitectura.md).

Las dependencias concretan esa prioridad sin convertirla en una secuencia
lineal rígida:

- I1 necesita la base técnica de I0.
- Las operaciones privadas de I3, I4 e I5 necesitan la autenticación y
  autorización de I2.
- I4 necesita cuentas y movimientos antes de asignaciones y operaciones
  económicas.
- I5 necesita los recursos reservables de I3 y los servicios de créditos de I4.
- I6.2 proporciona auditoría desde la implementación de las operaciones que
  la exijan.
- I6.1 proporciona archivos e imágenes a I3 y a las demás funciones afectadas.
- I6.4 completa la desactivación cuando I4 e I5 estén integrados.
- I6.3 depende de las consultas y los datos correspondientes.
- El despliegue y las pruebas de I6.5 se distribuyen progresivamente.

### 6.4. Estimaciones iniciales de implementación · 03/11/2026

Todas las cifras siguientes son **horas estimadas por bloque de trabajo**
futuro. I0–I6 disponen del desglose acordado el 03/11/2026; las estimaciones
continúan siendo **provisionales**, sujetas a revisión y contraste conforme
avance la implementación. Los identificadores I organizan el trabajo
previsto sin añadir funciones, tareas ni pruebas nuevas al RFTP.

| Bloque | Ámbito | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I0 | Preparación técnica | 16 |
| I1 | Primera consulta pública de establecimientos | 10 |
| I2 | Identidad, sesiones y autorización | 24 |
| I3 | Contenidos públicos y gestión | 42 |
| I4 | Membresías y créditos | 31 |
| I5 | Aparcamiento y reservas | 31 |
| I6 | Servicios transversales, integración y cierre | 36 |
| **Total provisional I0–I6** | | **190** |

El conjunto suma provisionalmente 190 horas estimadas por bloque de trabajo,
independientes de las 141 históricas de B01–B09. No expresa esfuerzo realizado,
una planificación definitivamente validada ni capacidad temporal disponible.
Las ventanas orientativas de 6.5 no son compromisos de finalización.

#### I0 · Preparación técnica

Desglose de las 16 horas estimadas por bloque de trabajo. La estructura y
la comunicación frontend-backend incluyen configuración y herramientas.
Las primeras migraciones y los datos de prueba serán reproducibles; las
pruebas tendrán su configuración inicial.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I0.1 | React/Vite, Express 5, Node.js 24 LTS y comunicación | 5 |
| I0.2 | PostgreSQL 18, `pg`, Dbmate, migraciones y datos de prueba | 6 |
| I0.3 | React Router, TanStack Query, CSS Modules, base visual y pruebas | 5 |

Se mantienen las tecnologías confirmadas en AT-01, AT-03–AT-05 y
AT-12–AT-17; esta planificación no acredita su configuración ni ejecución.

#### I1 · Primera consulta pública de establecimientos

Desglose acordado de las 10 horas estimadas por bloque de trabajo.
El alcance coincide con
[API-B01.6](api/b01_convenciones_generales_y_consulta_publica.md#api-b016--contratos-de-establecimientos):
listado público de establecimientos activos y ficha individual con servicios
integrados, persistencia real en PostgreSQL e integración React–Express.
Se conservan sus exclusiones y cobertura parcial.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I1.1 | API de listado activo, ordenación, JSON y errores | 2 |
| I1.2 | API de ficha con servicios, validación y errores | 2 |
| I1.3 | React IF-02: listado, navegación, carga, errores y vacío | 2 |
| I1.4 | React IF-03: datos, horarios, contacto y disponibilidad | 2 |
| I1.5 | Pruebas HTTP, componentes e integración con PostgreSQL aislado | 2 |

La ficha incluye los datos públicos y la disponibilidad de los servicios.
La integración y sus pruebas utilizarán PostgreSQL real y aislado.
La preparación básica de migraciones y datos pertenece a I0.2 y no se
contabiliza de nuevo.

Referencias principales:

- [R05F02](03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos):
  R05F02T01–T03.
- [CU-01](04_casos_de_uso.md#cu-01--consultar-información-de-la-franquicia-y-establecimientos).
- IF-02 e IF-03 del
  [inventario público](07_navegacion_e_interfaces.md#32-inventario-del-área-pública--cu-01cu-06).

La verificación y el cierre del incremento se regirán por API-47/API-48 de
[API-B01.7](api/b01_convenciones_generales_y_consulta_publica.md#api-b017--trazabilidad-y-verificación),
sin atribuir cobertura completa a R05F02, CU-01 ni a sus interfaces.

#### I2 · Identidad, sesiones y autorización

Desglose de las 24 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I2.1 | Registro, persistencia, validación y contraseñas Argon2id | 4 |
| I2.2 | Login/logout, sesiones PostgreSQL, cookies, CSRF y estado | 5 |
| I2.3 | Perfil propio, edición y cambio de credenciales | 4 |
| I2.4 | Roles, autorización y restricciones por establecimiento | 4 |
| I2.5 | Administración de cuentas, roles, asignaciones y estados | 4 |
| I2.6 | Verificación conjunta de seguridad, sesiones y permisos | 3 |

Referencias: R01 y R02 del [RFTP](03_requisitos_rftp.md) y
[API-B02](api/b02_usuarios_autenticacion_y_seguridad.md).
El estado de autenticación forma parte de la gestión de sesiones.

La desactivación completa depende de sus efectos sobre reservas, créditos
y auditoría. Su integración definitiva corresponde a I6.4, cuando I4 e I5
estén disponibles; no se presentará como completa antes de coordinarlos.

#### I3 · Contenidos públicos y gestión

Desglose de las 42 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I3.1 | Inicio de CafeRacer y búsqueda por proximidad en navegador | 4 |
| I3.2 | Catálogo y fichas públicas de rutas | 4 |
| I3.3 | Agenda unificada y fichas de eventos y salidas | 4 |
| I3.4 | Catálogo, filtros y fichas públicas de merchandising | 3 |
| I3.5 | Establecimientos y servicios: administración y gestión operativa | 7 |
| I3.6 | Gestión de rutas, puntos, publicación, retirada y transferencia | 7 |
| I3.7 | Gestión de eventos y salidas, publicación, retirada y cancelación | 9 |
| I3.8 | Administración del catálogo de merchandising | 4 |

Referencias: R05–R08 y R11 del [RFTP](03_requisitos_rftp.md);
[API-B05](api/b05_gestion_y_localizacion_de_establecimientos.md),
[API-B06](api/b06_rutas_y_archivos_gpx.md),
[API-B07](api/b07_eventos_y_salidas_organizadas.md) y
[API-B10](api/b10_merchandising.md).
La transferencia de rutas conserva su carácter administrativo.

Las operaciones administrativas necesitan I2 y la auditoría correspondiente.
Las condicionadas por reservas, cancelaciones y archivos se completarán al
integrar I5 e I6, sin contabilizar dos veces los servicios compartidos.

#### I4 · Membresías y créditos

Desglose de las 31 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I4.1 | Cuentas, saldos e historiales personales y promocionales | 4 |
| I4.2 | Modalidades, condiciones y solicitudes de membresía | 5 |
| I4.3 | Activaciones, renovaciones y periodos de vigencia | 6 |
| I4.4 | Asignación mensual, proceso diario y recuperación de pendientes | 5 |
| I4.5 | Ajustes administrativos y transferencias promocionales | 5 |
| I4.6 | Servicios transaccionales de consumo y devolución | 3 |
| I4.7 | Verificación de integridad, concurrencia y reglas económicas | 3 |

Referencias: R03 y R04 del [RFTP](03_requisitos_rftp.md),
[API-B03](api/b03_membresias.md) y
[API-B04](api/b04_sistema_de_creditos.md).

La confirmación de membresías coordinará periodos, movimientos, saldos y
auditoría. Las asignaciones y transferencias deben evitar efectos duplicados,
conservando las garantías del modelo y de AT-21.
I4.6 prepara los servicios que utilizará I5; no se contabilizan otra vez.

#### I5 · Aparcamiento y reservas

Desglose de las 31 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I5.1 | Gestión y disponibilidad de bloques de aparcamiento | 7 |
| I5.2 | Confirmación de reservas de eventos y servicio común | 6 |
| I5.3 | Integración de reservas de salidas organizadas | 3 |
| I5.4 | Confirmación de reservas de aparcamiento | 3 |
| I5.5 | Consultas propias, administrativas y participantes | 4 |
| I5.6 | Cancelación voluntaria, administrativa y automática; reintegros | 5 |
| I5.7 | Verificación conjunta: concurrencia, aforo, plazos y créditos | 3 |

Referencias: R09 y R10 del [RFTP](03_requisitos_rftp.md),
[API-B08](api/b08_aparcamiento.md) y [API-B09](api/b09_reservas.md).

Se respetan las dependencias de autenticación, membresía, recursos reservables
y créditos. Las consultas abarcan reservas propias, administrativas y sus
participantes. Las cancelaciones coordinan los reintegros correspondientes.
La verificación de concurrencia e integridad requiere PostgreSQL real y
conexiones independientes según AT-21.

#### I6 · Servicios transversales, integración y cierre

Desglose de las 36 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I6.1 | Archivos, imágenes y GPX: carga, entrega y mantenimiento | 12 |
| I6.2 | Auditoría R12: registro transaccional, inmutabilidad y privacidad | 5 |
| I6.3 | Consultas de auditoría IF-32 y dashboards IF-33/IF-34 | 4 |
| I6.4 | Desactivación: sesiones, reservas, créditos y trazabilidad | 3 |
| I6.5 | Despliegue, entornos, CI, regresión y cierre documental técnico | 12 |

Referencias: R06F05 y R12 del [RFTP](03_requisitos_rftp.md),
[API-B11](api/b11_archivos_e_imagenes.md),
[API-B12](api/b12_trazabilidad_y_resumenes.md) y AT-11/AT-17/AT-18/AT-20 de
[arquitectura](06_arquitectura.md).

Los archivos e imágenes utilizan Vercel Blob privado e incluyen carga, GPX,
galerías, entrega segura, sustitución y limpieza. La auditoría funcional
se incorporará cuando las operaciones la exijan. La desactivación integra
sesiones, reservas, créditos y trazabilidad una vez disponibles sus servicios.

I6 es transversal y no comienza únicamente después de I5.
El despliegue se iniciará con el primer recorrido funcional apropiado.
Las pruebas unitarias, HTTP y de componentes forman parte de los incrementos
respectivos. I6.5 contempla principalmente integración y comprobación final:
regresión, seguridad, responsive, accesibilidad y cierre documental técnico,
sin duplicar horas. La configuración y el proveedor de CI siguen pendientes
conforme a AT-17.

La actualización de la memoria académica se planifica y registra por separado;
no forma parte de I6.5.

### 6.5. Calendario provisional de ejecución · 03/11/2026

Los periodos agrupan por semanas las ventanas de ejecución previstas en la
revisión del 03/11/2026. Son objetivos internos orientativos y no fechas de
finalización comprometidas ni resultados ya alcanzados.

| Periodo | Trabajo previsto |
| --- | --- |
| Semana del 02/11 | Planificación, Gantt, memoria e inicio de I0 |
| Semana del 09/11 | Final de I0, I1 e inicio de I2 |
| Semana del 16/11 | I2 e inicio de I3; auditoría y archivos necesarios |
| Semana del 23/11 | Continuación de I3 e I4 |
| Semana del 30/11 | Final de I4 e I5; integración |
| Hasta el 07/12 (depósito) | I6: integración, despliegue, regresión y cierre |

Las superposiciones representan alternancia entre actividades dependientes,
sin añadir esfuerzo a las estimaciones. I6 aporta servicios transversales
desde que los demás incrementos los necesitan; su última fila no pospone
auditoría, archivos, pruebas ni despliegue al final.

**Viabilidad y revisión:** el esfuerzo futuro estimado, las dependencias
técnicas y los plazos académicos requieren seguimiento periódico.
Las 190 horas estimadas por bloque de trabajo no acreditan por sí mismas
que el calendario sea viable. Se revisarán estimaciones y prioridades según
los resultados verificables, sin atribuir duraciones reales a las previsiones.

#### Diferencias respecto a la línea base del 29/10/2026

La tabla de 7.1 mantiene los objetivos iniciales para permitir su comparación:

- El diseño de contratos quedó cerrado el 03/11. La planificación, el Gantt
  y la memoria se sitúan en la primera semana de noviembre; el objetivo
  conjunto inicial del 04/11 no se declara completado.
- El objetivo técnico inicial del 08/11 y los primeros flujos previstos
  para el 10/11 se revisan mediante I0 e I1 en las semanas del 02/11 y 09/11.
  Los flujos privados dependen de la identidad y autorización de I2.
- La revisión de cobertura del 16/11 conserva su carácter de referencia.
  El progreso y las prioridades deberán contrastarse con las evidencias
  disponibles en esa etapa.

El 20/11 conserva la segunda entrega y el objetivo interno de disponer del
TFG completo para revisión, con sus significados originales. El calendario
incluye trabajo posterior a esa fecha; no acredita el 85 % ni el cumplimiento
del objetivo interno, cuya viabilidad requiere revisión explícita.
El depósito se mantiene el 07/12.

El **Gantt es el siguiente trabajo documental** y se elaborará a partir de
esta planificación consolidada. Sigue pendiente, sin crear archivos ni
anticipar sus rutas. Después de incorporar y revisar el Gantt se actualizará
la memoria académica utilizando la plantilla oficial.

## 7. Hitos futuros, riesgos y desviaciones

### 7.1. Hitos internos de la línea base

La tabla conserva los objetivos intermedios y su estado a la fecha de referencia. Los plazos de entregas, depósito y defensa y el objetivo interno de finalización se consultan en el apartado 2, sin repetir el calendario.

| Fecha objetivo | Hito                                                              | Estado    |
| -------------- | ----------------------------------------------------------------- | --------- |
| 01/11/2026     | Cierre de navegación e interfaces                                 | PENDIENTE |
| 04/11/2026     | Contratos esenciales, planificación inicial y memoria actualizada | PENDIENTE |
| 08/11/2026     | Infraestructura básica y primer incremento técnico                | PENDIENTE |
| 10/11/2026     | Primeros flujos funcionales comprobados                           | PENDIENTE |
| 16/11/2026     | Revisión de cobertura y ajuste de prioridades                     | PENDIENTE |

Las fechas intermedias son objetivos internos propuestos, sujetos a revisión. No son compromisos académicos adicionales. El estado **PENDIENTE** refleja la situación inicial del 29/10/2026; no confirma la viabilidad ni convierte la fecha objetivo en definitiva. Los resultados posteriores, incluido el cierre del diseño del 01/11, se registran en 8.1 sin sobrescribir esta línea base.

### 7.2. Riesgos identificados

- **Alcance:** doce requisitos y veintinueve casos de uso con reglas
  interdependientes.
- **Plazos:** el trabajo pendiente y las dependencias técnicas pueden
  comprometer los objetivos internos y requieren revisar prioridades.
- **Complejidad técnica:** integridad relacional, autorización, créditos,
  reservas y operaciones concurrentes.
- **Infraestructura:** configuración y verificación de los servicios de
  alojamiento, PostgreSQL y almacenamiento previstos.
- **Documentación:** equilibrio entre especificación, implementación,
  comprobación y preparación de la memoria.

Las prioridades se revisarán a partir del progreso acreditado.

### 7.3. Tratamiento de desviaciones

Cada desviación comparará la previsión de referencia con el resultado
observado y explicará su diferencia y causa cuando se conozcan. Las
estimaciones se actualizarán por fases, requisitos o bloques, conservando
la comparabilidad con la referencia anterior.

Las diferencias entre esfuerzo estimado y dedicación real solo se
cuantificarán cuando existan datos agregados y evidencias suficientes.
Las correcciones editoriales de privacidad no son desviaciones de ejecución.

Las revisiones de planificación no modifican por sí solas requisitos,
permisos, modelo de datos ni decisiones técnicas confirmadas.

## 8. Seguimiento académico por hitos

**Estado:** SEGUIMIENTO ACTIVO — ÚLTIMO CONTROL: 03/11/2026.

El seguimiento relaciona objetivos, entregables, estado de implementación,
pruebas y desviaciones relevantes. Las revisiones se identificarán por su
fecha, referencias Git y resultados acreditados, conservando la comparación
con la línea base. No se incorporarán registros ficticios de trabajo.

### 8.1. Punto de control · 01/11/2026

**Evidencias:** `506d757` y `f1726cc`, junto con el
[diseño de navegación e interfaces](07_navegacion_e_interfaces.md).

**Resultado:** diseño previo cerrado y aprobado, con ambos mapas y la
colección representativa de 12 maquetas de escritorio y cuatro móviles.
Las maquetas cubren 12 de las 34 interfaces y patrones de las ocho familias;
se dispone de fuente Figma, exportaciones y biblioteca de 41 componentes.

**Estado y estimación de referencia:** implementación, pruebas de aplicación
y despliegue pendientes. El acumulado documental B01–B08 se situaba en
125 horas estimadas por bloque de trabajo, como referencia agregada de este
control; el acumulado actualizado se recoge en 5.

**Seguimiento:** se alcanzó el hito de diseño del 01/11. Los contratos API,
la planificación y la memoria constituían el siguiente trabajo previsto,
con el objetivo interno conjunto del 04/11. Las concreciones técnicas y
las comprobaciones reales permanecían pendientes; no se acreditaba el 85 %
ni se garantizaba finalizar el proyecto el 20/11.

### 8.2. Punto de control · 03/11/2026

**Evidencias:** cierre API en `76817fe`, primera revisión de planificación en
`434b6e0` y desglose y dependencias en `bbe95b8`.

**Resultado:** API-B01–API-B12 definidos y revisión transversal
[API-B13](api/b13_revision_y_cierre.md) cerrada documentalmente.
Se concretan la estrategia vertical, los 41 subincrementos I0–I6 y sus
dependencias, conservados en 6.3 y 6.4.

**Estimaciones agregadas:** B09 incorpora 16 horas estimadas por bloque de
trabajo documental; B01–B09 acumulan 141, agrupadas por fases en 5.
La previsión de implementación I0–I6 es de 190 horas estimadas por bloque de
trabajo futuro y continúa siendo provisional. No son horas reales verificadas.

**Estado y desviaciones:** no se acredita implementación, pruebas de
aplicación ejecutadas ni despliegue. El componente de contratos del objetivo
del 04/11 está alcanzado documentalmente; no se declara completado el objetivo
conjunto de planificación y memoria. Las diferencias con los hitos técnicos
iniciales se explican en 6.5. La viabilidad del calendario sigue pendiente de
contraste y no se presenta como un resultado comprobado.

**Siguiente trabajo:** elaborar, incorporar y revisar el Gantt y, después,
actualizar la memoria con la plantilla oficial. La preparación de I0 y los
incrementos siguientes se regirá por las dependencias y periodos previstos,
con revisión de estimaciones según las evidencias de desarrollo.

## 9. Cierre y evaluación final

La evaluación final seguirá la plantilla y los criterios oficiales del
centro, relacionando planificación, dedicación agregada, resultados y costes.
Su contenido permanece pendiente de evidencias de desarrollo.

### 9.1. Planificación inicial y final

Se conservará la planificación previa a la implementación y se contrastará
con la planificación final, los hitos efectivamente alcanzados y las causas
de las desviaciones. El Gantt deberá poder contrastarse con Git, el RFTP y
los casos de uso.

### 9.2. Dedicación real agregada y resultados

Al finalizar se incorporarán:

- Dedicación real agregada por requisito del RFTP y sus partes pertinentes.
- Comparación con el esfuerzo estimado y explicación de las diferencias.
- Totalización final en horas, evitando duplicar trabajos compartidos.
- Resultados de implementación, pruebas y despliegue con evidencias.
- Relación con requisitos, tareas, casos de uso, entregables y commits.

Las 141 horas históricas estimadas y las 190 de implementación prevista no
sustituyen la dedicación real. Git acredita versionado y evolución técnica,
pero no mide por sí mismo la duración del trabajo. No se incorporan todavía
horas reales ni resultados de desarrollo.

### 9.3. Presupuesto por requisito

El presupuesto final recogerá el coste de desarrollo por requisito y su
totalización, relacionado con la dedicación agregada y las evidencias
anteriores. Los criterios de valoración y los importes se justificarán
conforme a las exigencias académicas; no se inventan costes ni tarifas.

El documento se mantendrá como registro académico de planificación,
seguimiento y evaluación del proyecto.
