# 08 · Planificación y evaluación del esfuerzo del proyecto

**Proyecto:** CafeRacer — TFG de Desarrollo de Aplicaciones Web

**Estado:** ENTREGA ACADÉMICA — PLANIFICACIÓN INICIAL CONSERVADA, IMPLEMENTACIÓN Y REGRESIÓN LOCAL CERRADAS, REVISIÓN VISUAL APROBADA Y DESPLIEGUE ACREDITADO EN SU ALCANCE DOCUMENTADO

## 1. Metodología de planificación y estimación

La planificación organiza el proyecto por fases, bloques de esfuerzo, dependencias y entregables verificables. Se adopta un desarrollo incremental vertical, con pruebas progresivas y trazabilidad:

**Requisito → Función → Tarea → Prueba → Código → Commit.**

Las cifras se expresan como **horas estimadas por bloque de trabajo**. Se distinguen el esfuerzo estimado, la dedicación real agregada que pueda acreditarse y los resultados alcanzados. Una estimación no demuestra duración real, porcentaje de avance ni viabilidad de un plazo.

El [RFTP](03_requisitos_rftp.md), los [casos de uso](04_casos_de_uso.md) y la [arquitectura](06_arquitectura.md) delimitan alcance, permisos, reglas y verificación. Este documento organiza su ejecución y evaluación sin modificar esas decisiones. El [índice documental](00_indice.md) recoge su estado.

### 1.1. Referencias académicas oficiales

| Hito | Fecha | Referencia |
| --- | --- | --- |
| Primera entrega parcial | 09/10/2026 | Realizada |
| Segunda entrega parcial | 20/11/2026 | Realizada. Referencia académica orientativa del 85 % |
| Depósito final | 07/12/2026 | Entrega definitiva de proyecto y memoria |
| Defensa | 14–18/12/2026 | Día concreto pendiente de confirmación |

La segunda entrega parcial incluyó la memoria académica en PDF, el código fuente en ZIP y la dirección de la aplicación desplegada. El 85 % es una referencia orientativa del centro. El objetivo interno de disponer del TFG completo para revisión corresponde a la planificación. El avance real se evalúa mediante los resultados de 7.2.1.

## 2. Alcance y fases del proyecto

### 2.1. Diseño documental previo realizado

Los entregables de diseño están documentados y revisados:

- Contexto, alcance, actores y permisos en [01](01_contexto_y_alcance.md) y [02](02_actores_y_permisos.md).
- Doce requisitos principales y 29 casos de uso, con cuatro diagramas UML, en el [RFTP](03_requisitos_rftp.md) y los [casos de uso](04_casos_de_uso.md).
- Modelo conceptual, lógico-relacional y físico inicial de 23 tablas, 206 columnas y 51 relaciones. Véanse el [modelo de datos](05_modelo_de_datos.md) y `73668c4`.
- Arquitectura AT-01–AT-21 y diagramas de componentes y despliegue: [arquitectura](06_arquitectura.md) y `d9c8719`.
- Inventario IF-01–IF-34 y mapas de navegación; diseño visual aprobado con 12 maquetas de escritorio, cuatro móviles y biblioteca Figma de 41 componentes. Las maquetas representan 12 interfaces y ocho familias: [navegación e interfaces](07_navegacion_e_interfaces.md), `506d757` y `f1726cc`.
- API-B01–API-B12 definidos y API-01–API-290 confirmadas, con revisión transversal cerrada en [API-B13](api/b13_revision_y_cierre.md): [contratos API](09_contratos_api.md) y `76817fe`.

Git acredita el versionado de esos entregables y permite consultar su evolución, sin medir por sí mismo el tiempo dedicado.

### 2.2. Implementación y cierre previstos

I00–I06 organizan la preparación técnica, las funcionalidades y los servicios transversales. Su desglose se conserva en 4; la prioridad y las dependencias se recogen en 5.

La implementación comprende las bases locales de I00, el recorrido público parcial de establecimientos de I01, identidad, sesiones, perfil y administración de I02 y los alcances de I04.1–I04.7: consultas de créditos, solicitudes y confirmación de membresías, periodos, asignación inmediata, mensual y recuperación histórica, ajustes administrativos, transferencias promocionales y servicios internos de consumo/devolución, con consumo integrado en aparcamiento de I05.4, eventos de I05.2 y salidas de I05.3 e integración restante de I05 cerrada localmente, con sus resultados y límites en [7.2.1](#721-seguimiento-de-implementación). I02.6 e I04.1–I04.7 disponen de cierre local; la desactivación completa de cuentas queda cerrada localmente en I06.4. El [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx) incorpora imágenes de los cinco recursos, GPX y mantenimiento, con sus límites explícitos. I06.5 queda cerrado en su alcance técnico mínimo acordado: Neon está materializado y el primer despliegue funcional en Vercel Production dispone de comprobaciones manuales confirmadas por el usuario. El [cierre local de I06.2](10_bitacora_de_desarrollo.md#i062--cierre-local-del-mecanismo-común-de-auditoría) consolida la escritura y protección de registros de las operaciones implementadas; las consultas e interfaces tienen [cierre local en I06.3](10_bitacora_de_desarrollo.md#i063--cierre-local-de-consultas-y-dashboards). La asignación manual del primer administrador y el recorrido de merchandising con Blob privado se han comunicado en desarrollo, según la [integración manual posterior](10_bitacora_de_desarrollo.md#i061-e-i065--integración-manual-de-merchandising-con-blob-de-development). La [preparación posterior del cierre técnico de I06.5](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico) acredita CI, actualización de Neon, configuración de cron y comprobaciones mínimas de Preview y autenticación; la primera ejecución automática se comprobó manualmente el 14/11/2026 con HTTP 200, sin evidencia de asignaciones efectivas ni validación global. El cierre de entrega incorpora la aprobación visual de las 34 interfaces y la regresión local. La evaluación completa de accesibilidad conserva su límite.

El esfuerzo de la memoria, el Gantt y la defensa se evalúa por separado de las estimaciones de diseño e implementación. La segunda entrega parcial se registra en 1.1.

## 3. Estimación del esfuerzo de diseño previo

| Fase | Bloques originales | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| Definición inicial y requisitos | B01–B03 | 44 |
| Modelo de datos | B04 | 30 |
| Arquitectura técnica | B05 | 24 |
| Planificación, navegación e interfaces | B06–B08 | 27 |
| Contratos API | B09 | 16 |
| **Total** | | **141** |

Las cifras corresponden al esfuerzo asociado al diseño documental realizado. Son estimaciones agregadas, no una medición definitiva de horas reales. La correspondencia con B01–B09 permite cotejar los valores originales sin duplicar trabajo ni reproducir su cronología de elaboración.

## 4. Estimación del esfuerzo de implementación

Las estimaciones de I00–I06 son **provisionales**, sujetas a contraste con el desarrollo. Sus identificadores organizan el trabajo previsto sin añadir funciones, tareas ni pruebas nuevas al RFTP.

| Bloque | Ámbito | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I00 | Preparación técnica | 16 |
| I01 | Primera consulta pública de establecimientos | 10 |
| I02 | Identidad, sesiones y autorización | 24 |
| I03 | Contenidos públicos y gestión | 42 |
| I04 | Membresías y créditos | 31 |
| I05 | Aparcamiento y reservas | 31 |
| I06 | Servicios transversales, integración y cierre | 36 |
| **Total provisional I00–I06** | | **190** |

El esfuerzo de implementación previsto es independiente de las 141 horas estimadas del diseño previo. Ambas magnitudes suman **331 horas estimadas por bloque de trabajo**: 141 + 190.

La suma no representa horas reales verificadas ni necesariamente el esfuerzo global definitivo del TFG. La memoria, el Gantt y la defensa se planifican y evalúan por separado, sin introducir ahora nuevas estimaciones para ellos.

### 4.1. Desglose de incrementos

#### I00 · Preparación técnica

Desglose de las 16 horas estimadas por bloque de trabajo. La estructura y la comunicación frontend-backend incluyen configuración y herramientas. Las primeras migraciones y los datos de prueba serán reproducibles; las pruebas tendrán su configuración inicial.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I00.1 | React/Vite, Express 5, Node.js 24 LTS y comunicación | 5 |
| I00.2 | PostgreSQL 18, `pg`, Dbmate, migraciones y datos de prueba | 6 |
| I00.3 | React Router, TanStack Query, CSS Modules, base visual y pruebas | 5 |

Se mantienen las tecnologías confirmadas en AT-01, AT-03–AT-05 y AT-12–AT-17; esta planificación no acredita su configuración ni ejecución.

#### I01 · Primera consulta pública de establecimientos

Desglose acordado de las 10 horas estimadas por bloque de trabajo. El alcance coincide con [API-B01.6](api/b01_convenciones_generales_y_consulta_publica.md#api-b016--contratos-de-establecimientos): listado público de establecimientos activos y ficha individual con servicios integrados, persistencia real en PostgreSQL e integración React–Express. Se conservan sus exclusiones y cobertura parcial.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I01.1 | API de listado activo, ordenación, JSON y errores | 2 |
| I01.2 | API de ficha con servicios, validación y errores | 2 |
| I01.3 | React IF-02: listado, navegación, carga, errores y vacío | 2 |
| I01.4 | React IF-03: datos, horarios, contacto y disponibilidad | 2 |
| I01.5 | Pruebas HTTP, componentes e integración con PostgreSQL aislado | 2 |

La ficha incluye los datos públicos y la disponibilidad de los servicios. La integración y sus pruebas utilizarán PostgreSQL real y aislado. La preparación básica de migraciones y datos pertenece a I00.2 y no se contabiliza de nuevo.

Referencias principales:

- [R05F02](03_requisitos_rftp.md#r05f02--consulta-pública-de-establecimientos): R05F02T01–T03.
- [CU-01](04_casos_de_uso.md#cu-01--consultar-información-de-la-franquicia-y-establecimientos).
- IF-02 e IF-03 del [inventario público](07_navegacion_e_interfaces.md#32-inventario-del-área-pública--cu-01cu-06).

La verificación y el cierre del incremento se regirán por API-47/API-48 de [API-B01.7](api/b01_convenciones_generales_y_consulta_publica.md#api-b017--trazabilidad-y-verificación), sin atribuir cobertura completa a R05F02, CU-01 ni a sus interfaces.

#### I02 · Identidad, sesiones y autorización

Desglose de las 24 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I02.1 | Registro, persistencia, validación y contraseñas Argon2id | 4 |
| I02.2 | Login/logout, sesiones PostgreSQL, cookies, CSRF y estado | 5 |
| I02.3 | Perfil propio, edición y cambio de credenciales | 4 |
| I02.4 | Roles, autorización y restricciones por establecimiento | 4 |
| I02.5 | Administración de cuentas, roles, asignaciones y estados | 4 |
| I02.6 | Verificación conjunta de seguridad, sesiones y permisos | 3 |

Referencias: R01 y R02 del [RFTP](03_requisitos_rftp.md) y [API-B02](api/b02_usuarios_autenticacion_y_seguridad.md). El estado de autenticación forma parte de la gestión de sesiones.

La desactivación completa depende de sus efectos sobre reservas, créditos y auditoría. Su integración definitiva corresponde a I06.4, cuando I04 e I05 estén disponibles; no se presentará como completa antes de coordinarlos.

#### I03 · Contenidos públicos y gestión

Desglose de las 42 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I03.1 | Inicio de CafeRacer y búsqueda por proximidad en navegador | 4 |
| I03.2 | Catálogo y fichas públicas de rutas | 4 |
| I03.3 | Agenda unificada y fichas de eventos y salidas | 4 |
| I03.4 | Catálogo, filtros y fichas públicas de merchandising | 3 |
| I03.5 | Establecimientos y servicios: administración y gestión operativa | 7 |
| I03.6 | Gestión de rutas, puntos, publicación, retirada y transferencia | 7 |
| I03.7 | Gestión de eventos/salidas, publicación, retirada y cancelación | 9 |
| I03.8 | Administración del catálogo de merchandising | 4 |

Referencias: R05–R08 y R11 del [RFTP](03_requisitos_rftp.md); [API-B05](api/b05_gestion_y_localizacion_de_establecimientos.md), [API-B06](api/b06_rutas_y_archivos_gpx.md), [API-B07](api/b07_eventos_y_salidas_organizadas.md) y [API-B10](api/b10_merchandising.md). La transferencia de rutas conserva su carácter administrativo.

El [cierre local de I03.1](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad) acredita portada pública y búsqueda por proximidad en `67fb446`, manteniendo las **4 horas estimadas de I03.1** y las **42 de I03**, sin registrar dedicación real ni alterar el desglose. Siguen pendientes los recursos gráficos definitivos, la revisión visual global y la accesibilidad completa. El [cierre local de I03.2](10_bitacora_de_desarrollo.md#i032--cierre-local-del-catálogo-y-fichas-públicas-de-rutas) acredita catálogo y fichas de rutas en `cc728c1` y `0888677`, con **4 horas estimadas**, sin dedicación real registrada. El [cierre local de I03.3](10_bitacora_de_desarrollo.md#i033--cierre-local-de-agenda-y-fichas-públicas-de-actividades) acredita Agenda y fichas de actividades en `0b07882`, con **4 horas estimadas**, sin registrar dedicación real. El [cierre local de I03.4](10_bitacora_de_desarrollo.md#i034--cierre-local-del-catálogo-y-fichas-públicas-de-merchandising) acredita catálogo y fichas de merchandising en `1486cd8`, con **3 horas estimadas**, sin registrar dedicación real; la experiencia visual completa depende de API-B11. El [cierre local de I03.5](10_bitacora_de_desarrollo.md#i035--cierre-local-de-gestión-de-establecimientos-y-servicios) acredita API-145–API-156 e IF-19/IF-26 con **7 horas estimadas**, sin atribuir dedicación real; imágenes y coordinación futura de eventos y salidas permanecen pendientes. El [cierre local del núcleo de gestión de I03.6](10_bitacora_de_desarrollo.md#i036--cierre-local-de-gestión-de-rutas) acredita API e IF-22/IF-30 con **7 horas estimadas**, sin dedicación real registrada; GPX, imágenes y coordinación global siguen pendientes. El [cierre local de I03.7](10_bitacora_de_desarrollo.md#i037--cierre-local-de-gestión-de-eventos-y-salidas-organizadas) acredita la gestión de eventos y salidas con **9 horas estimadas**, sin dedicación real registrada; las cancelaciones individuales se incorporan después en I05.6; imágenes, GPX y coordinación global permanecen pendientes. El [cierre local de I03.8](10_bitacora_de_desarrollo.md#i038--cierre-local-de-administración-de-merchandising) acredita la administración de merchandising con **4 horas estimadas**, sin dedicación real registrada; imágenes y verificaciones transversales permanecen pendientes. La observación de la portada publicada comunicada por el autor se distingue de las integraciones locales y no completa la validación productiva de I06.5. I06.1 resolvió en su alcance local los pendientes de imágenes y GPX de estos cierres.

Las operaciones administrativas necesitan I02 y la auditoría correspondiente. Las condicionadas por reservas, cancelaciones y archivos se completarán al integrar I05 e I06, sin contabilizar dos veces los servicios compartidos.

#### I04 · Membresías y créditos

Desglose de las 31 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I04.1 | Cuentas, saldos e historiales personales y promocionales | 4 |
| I04.2 | Modalidades, condiciones y solicitudes de membresía | 5 |
| I04.3 | Activaciones, renovaciones y periodos de vigencia | 6 |
| I04.4 | Asignación mensual, proceso diario y recuperación de pendientes | 5 |
| I04.5 | Ajustes administrativos y transferencias promocionales | 5 |
| I04.6 | Servicios transaccionales de consumo y devolución | 3 |
| I04.7 | Verificación de integridad, concurrencia y reglas económicas | 3 |

Referencias: R03 y R04 del [RFTP](03_requisitos_rftp.md), [API-B03](api/b03_membresias.md) y [API-B04](api/b04_sistema_de_creditos.md).

La confirmación de membresías coordinará periodos, movimientos, saldos y auditoría. Las asignaciones y transferencias deben evitar efectos duplicados, conservando las garantías del modelo y de AT-21. I04.6 prepara los servicios que utilizará I05; no se contabilizan otra vez. El alcance local de I04.1–I04.7 queda cerrado con la verificación de I04.7, conservando las **31 horas estimadas** del bloque, incluidas sus **3 horas de I04.7**, sin atribuir dedicación real. Este cierre no completa las reservas/cancelaciones de I05, el protocolo global de bloqueos ni las verificaciones de despliegue e infraestructura de I06.

#### I05 · Aparcamiento y reservas

Desglose de las 31 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I05.1 | Gestión y disponibilidad de bloques de aparcamiento | 7 |
| I05.2 | Confirmación de reservas de eventos y servicio común | 6 |
| I05.3 | Integración de reservas de salidas organizadas | 3 |
| I05.4 | Confirmación de reservas de aparcamiento | 3 |
| I05.5 | Consultas propias, administrativas y participantes | 4 |
| I05.6 | Cancelación voluntaria, administrativa y automática; reintegros | 5 |
| I05.7 | Verificación conjunta: concurrencia, aforo, plazos y créditos | 3 |

Referencias: R09 y R10 del [RFTP](03_requisitos_rftp.md), [API-B08](api/b08_aparcamiento.md) y [API-B09](api/b09_reservas.md).

Se respetan las dependencias de autenticación, membresía, recursos reservables y créditos. Las consultas abarcan reservas propias, administrativas y sus participantes. Las cancelaciones coordinan los reintegros correspondientes. La verificación de concurrencia e integridad requiere PostgreSQL real y conexiones independientes según AT-21.

El refinamiento de IF-23 y su integración con IF-33, incluida la protección de edición de bloques finalizados, se incorporan posteriormente a I05. El autor aprueba el diseño de escritorio y móvil y comunica resultados satisfactorios de las comprobaciones ordinarias; la evidencia inicial se registra en la [bitácora](10_bitacora_de_desarrollo.md#protección-de-bloques-de-aparcamiento-finalizados).

El [cierre local de I05.1](10_bitacora_de_desarrollo.md#i051--cierre-local-de-gestión-y-disponibilidad-de-aparcamiento) acredita backend y consulta/gestión de IF-18/IF-23. El [cierre local de I05.4](10_bitacora_de_desarrollo.md#i054--cierre-local-de-confirmación-de-reservas-de-aparcamiento) añade confirmación de aparcamiento y consumo en IF-18, con el servicio común iniciado en I05.2 y las consultas propias anticipadas de I05.5. Se conservan las **7 horas estimadas de I05.1**, las **3 de I05.4** y las **31 de I05**, sin atribuir dedicación real ni redistribuir el desglose original. El [cierre local de I05.2](10_bitacora_de_desarrollo.md#i052--cierre-local-de-confirmación-de-reservas-de-eventos) añade confirmación de eventos, consultas propias combinadas e IF-07, con **6 horas estimadas**. El [cierre local de I05.3](10_bitacora_de_desarrollo.md#i053--cierre-local-de-reservas-de-salidas-organizadas) añade confirmación de salidas, consultas propias de los tres tipos e IF-08, con **3 horas estimadas**. El [cierre local de I05.5](10_bitacora_de_desarrollo.md#i055--cierre-local-de-consultas-de-reservas-y-participantes) incorpora la consulta de IF-17 e IF-24 con **4 horas estimadas**; el [cierre local de I05.6](10_bitacora_de_desarrollo.md#i056--cierre-local-de-cancelaciones-y-reintegros) incorpora cancelaciones y reintegros con **5 horas estimadas**; el [cierre local de I05.7](10_bitacora_de_desarrollo.md#i057--verificación-conjunta-y-cierre-local-de-i05) acredita la verificación conjunta ejecutada y cierra localmente I05 con **3 horas estimadas** para I05.7, sin completar las dependencias de API-B08/API-B09 ni la validación global.

#### I06 · Servicios transversales, integración y cierre

Desglose de las 36 horas estimadas por bloque de trabajo.

| Incremento | Trabajo | Horas estimadas por bloque de trabajo |
| --- | --- | ---: |
| I06.1 | Archivos, imágenes y GPX: carga, entrega y mantenimiento | 12 |
| I06.2 | Auditoría R12: registro transaccional, inmutabilidad, privacidad | 5 |
| I06.3 | Consultas de auditoría IF-32 y dashboards IF-33/IF-34 | 4 |
| I06.4 | Desactivación: sesiones, reservas, créditos y trazabilidad | 3 |
| I06.5 | Despliegue, entornos, CI, regresión y cierre documental técnico | 12 |

Referencias: R06F05 y R12 del [RFTP](03_requisitos_rftp.md), [API-B11](api/b11_archivos_e_imagenes.md), [API-B12](api/b12_trazabilidad_y_resumenes.md) y AT-11/AT-17/AT-18/AT-20 de [arquitectura](06_arquitectura.md).

Los archivos e imágenes utilizan Vercel Blob privado e incluyen carga, GPX, galerías, entrega segura, sustitución y limpieza. La auditoría funcional de las operaciones implementadas se consolida en el [cierre local de I06.2](10_bitacora_de_desarrollo.md#i062--cierre-local-del-mecanismo-común-de-auditoría); sus consultas y dashboards se incorporan en I06.3. La desactivación integra sesiones, reservas, créditos y trazabilidad una vez disponibles sus servicios.

El [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx) acredita el alcance implementado con **12 horas estimadas**, sin modificar las **36 horas estimadas de I06** ni atribuir dedicación real. Se distinguen pruebas automatizadas, evidencias reutilizadas y comprobaciones manuales comunicadas de Development. El borrado físico real sigue sin acreditar y la eliminación de huérfanos permanece bloqueada; Production y las verificaciones transversales conservan sus pendientes.

El [cierre local de I06.2](10_bitacora_de_desarrollo.md#i062--cierre-local-del-mecanismo-común-de-auditoría) conserva las **5 horas estimadas de I06.2** y las **36 de I06**, con dedicación real pendiente de aportar. Las garantías locales no completan R12, API-B12 ni las verificaciones transversales.

El [cierre local de I06.3](10_bitacora_de_desarrollo.md#i063--cierre-local-de-consultas-y-dashboards) incorpora consultas de auditoría e IF-32/IF-33/IF-34, con **4 horas estimadas por bloque de trabajo**, conservando las **36 horas estimadas de I06** y la dedicación real pendiente de aportar. Se distinguen pruebas ejecutadas, evidencias reutilizadas y comprobaciones manuales comunicadas. Los accesos de creación remiten a las secciones existentes cuando no hay apertura contextual confirmada. El cierre de entrega incorpora la aprobación visual de IF-32–IF-34. La evaluación completa de accesibilidad sigue sin acreditarse; I06 conserva sus límites; I06.5 se cierra posteriormente en su alcance técnico mínimo.

Una revisión posterior refina los resúmenes IF-33 e IF-34 y los layouts privados compartidos. Las decisiones visuales aprobadas se complementan con la aprobación visual final de las siete pantallas locales. La evaluación completa de accesibilidad sigue sin acreditarse; el estado y las incidencias se recogen en la [bitácora](10_bitacora_de_desarrollo.md#revisión-de-administración-y-gestión-de-establecimientos).

El autor aprueba el diseño de IF-22, incluidos su formulario y diálogos secundarios. La aprobación no sustituye las verificaciones técnicas, de accesibilidad y de integración pendientes; el comportamiento se describe en [interfaces](07_navegacion_e_interfaces.md#87-familia-7--gestión-local).

I06 es transversal y no comienza únicamente después de I05. El despliegue se inicia con el primer recorrido funcional apropiado. Las pruebas unitarias, HTTP y de componentes forman parte de los incrementos respectivos. La [preparación del cierre técnico de I06.5](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico) registra las comprobaciones mínimas de despliegue, autenticación, Preview y CI, junto con la regresión local reutilizada. I06.5 queda **CERRADO en su alcance técnico mínimo acordado**, conforme a la [anotación final](10_bitacora_de_desarrollo.md#primera-ejecución-automática-del-cron--anotación-final) de la comprobación manual del 14/11/2026, con HTTP 200 y sin evidencia de asignaciones efectivas de créditos. El [seguimiento de implementación](#721-seguimiento-de-implementación) recoge el cierre posterior de la revisión visual y la regresión local. Quedan pendientes la evaluación completa de accesibilidad y el cierre de la validación en producción. Se mantienen **12 horas estimadas de I06.5** y **36 de I06**, sin dedicación real acreditada ni duplicar horas.

El [cierre local de I06.4](10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas) acredita desactivación, reservas, reintegros, sesiones, auditoría e IF-27 con **3 horas estimadas**, conservando las **36 horas estimadas de I06**, sin atribuir dedicación real. I06 y sus restantes dependencias permanecen abiertos.

La actualización de la memoria académica se planifica y registra por separado; no forma parte de I06.5.

## 5. Secuencia de ejecución, dependencias y prioridades

La prioridad general es **I00 → I01 → I02 → I04 → I05**, incorporando las funcionalidades necesarias de I03 y los servicios transversales de I06 según sus dependencias. No constituye una ejecución estrictamente lineal.

### 5.1. Dependencias de inicio y finalización

- I01 necesita la base técnica de I00.
- Las operaciones privadas de I03, I04 e I05 necesitan la autenticación y autorización de I02.
- I04 necesita cuentas y movimientos antes de asignaciones y operaciones económicas.
- I05 necesita los recursos reservables de I03 y los servicios de créditos de I04.
- I06.2 consolida la auditoría de las operaciones implementadas; I06.3 incorpora y cierra localmente las consultas del registro y los dashboards.
- I06.1 proporciona archivos e imágenes a I03 y a las demás funciones afectadas.
- I06.4 completa la desactivación cuando I04 e I05 estén integrados.
- I06.3 depende de las consultas y los datos correspondientes.
- El despliegue y las pruebas de I06.5 se distribuyen progresivamente.

### 5.2. Condiciones de finalización

Cada incremento deberá cumplir el alcance y los criterios de aceptación de sus contratos, con resultados de las pruebas pertinentes y trazabilidad a código y commits. Las verificaciones respetarán AT-17 y AT-21 cuando proceda.

Las partes condicionadas por servicios todavía pendientes no se presentarán como completas. Se distinguirá el resultado de un incremento parcial de la cobertura íntegra del requisito o caso de uso relacionado.

La seguridad, la auditoría y las pruebas se integran con las funcionalidades que las necesitan. El despliegue comenzará con un primer recorrido funcional apropiado, conforme a la arquitectura, sin reservarse íntegramente al cierre.

## 6. Representación gráfica de la planificación

El [Gantt del proyecto](diagrams/planning/gantt.svg) muestra la secuencia general desde septiembre de 2026 hasta el depósito del 07/12, con escala mensual y fracciones orientativas dentro del mes.

![CafeRacer · Diagrama de Gantt del proyecto](diagrams/planning/gantt.svg)

[Fuente Draw.io editable](diagrams/planning/gantt.drawio).

Las filas se agrupan en diseño y documentación, implementación y cierre académico, sin codificar visualmente estados de ejecución. Las barras permiten distinguir el orden de I00–I06 y sus solapamientos, con I06 transversal. Su longitud no deriva automáticamente de las horas estimadas ni fija fechas diarias o semanales. Memoria no tiene estimación horaria documentada.

Las entregas del 09/10 y 20/11 y el depósito del 07/12 aparecen como líneas verticales con etiquetas inferiores. La defensa se mantiene en 1.1, fuera del cronograma principal. El estado del proyecto se recoge en 2 y la referencia del 85 % corresponde únicamente a la segunda entrega.

El diagrama se mantendrá coordinado con la planificación y el Gantt de la memoria académica, elaborada conforme a la plantilla oficial.

## 7. Seguimiento de resultados y desviaciones

### 7.1. Referencias de comparación

Las estimaciones de 3 y 4 son las referencias de esfuerzo correspondientes a sus respectivos alcances. Git conserva la planificación original en `c6b5ad1` y el desglose de implementación en `bbe95b8`, permitiendo comparar versiones sin reproducir la historia de cada revisión.

Los desgloses o decisiones incorporados posteriormente no se atribuirán retrospectivamente a la planificación inicial. Los valores originales se mantendrán identificables al justificar cualquier revisión.

### 7.2. Evaluación por resultados

Cada fase, requisito o bloque se evaluará mediante:

- Estimación de referencia y alcance considerado.
- Dedicación real agregada, únicamente cuando pueda acreditarse.
- Entregables y resultados previstos frente a los alcanzados.
- Cobertura de requisitos, casos de uso y pruebas, con sus evidencias.
- Diferencias relevantes, causas conocidas y ajustes justificados de alcance o prioridades.

El diseño documental dispone de los entregables de 2.1. La implementación cuenta con las bases técnicas, el recorrido público de I01 y los alcances de I02, I04.1–I04.7 e I05.1–I05.7 verificados en 7.2.1; no se asignan porcentajes ni duraciones reales sin evidencia.

#### 7.2.1. Seguimiento de implementación

El seguimiento conserva el desglose y las estimaciones iniciales de 4.1. Las concreciones técnicas se consultan en [3.8 de arquitectura](06_arquitectura.md#38-concreciones-técnicas-realizadas-en-i001) y las operaciones, verificaciones e incidencias, en la [bitácora](10_bitacora_de_desarrollo.md#3-registro-cronológico-de-sesiones).

| Incremento | Estado acreditado | Horas estimadas por bloque de trabajo | Dedicación real acreditada | Pendientes de cierre |
| --- | --- | ---: | --- | --- |
| I00.1 | Implementado y verificado; publicado en `main` mediante `3279a0b8` | 5 | Pendiente de aportar | Dedicación real y fechas de ejecución pendientes de confirmar |
| I00.2 | Esquema, permisos, datos y pruebas técnicas registrados; publicado en `main` mediante `8e2d2f20` | 6 | Pendiente de aportar | Permanecen los límites de procedencia histórica, automatización administrativa y despliegue documentados; dedicación real pendiente |
| I00.3 | Infraestructura en `9f11410`, decisiones visuales en `8dc0357`, base CSS en `9322cc3` y consolidación de tokens en `85c2fe3`; verificaciones técnicas registradas | 5 | Pendiente de aportar | Excepción icon-outline; revisión visual, carga de fuentes, responsive, foco, ampliación y CLS en navegador; revisión y confirmación de cierre |
| I01.1 | Listado público en `89600e3`; exclusión de inactivos, ordenación y empates verificados posteriormente con PostgreSQL aislado en I01.5 | 2 | Pendiente de aportar | Revisión final del recorrido I01 y restantes límites documentados; no completa R05F02 |
| I01.2 | Ficha pública en `280a0ae`; servicios, nulos, inactivos, BIGINT y ordenación verificados con filas reales en I01.5 | 2 | Pendiente de aportar | Imágenes y operaciones fuera del contrato actual; no se atribuye cobertura a esos ámbitos |
| I01.3 | Listado React parcial de IF-02 en `d0c436a`; estados controlados y recorrido real en jsdom y Chrome acreditados en I01.5 | 2 | Pendiente de aportar | Proximidad implementada posteriormente en I03.1; revisión visual aprobada en la entrega; evaluación completa de accesibilidad no acreditada |
| I01.4 | Ficha React IF-03 en `b5cd845`; rediseño posterior y comprobaciones locales descritos en la [bitácora](10_bitacora_de_desarrollo.md#revisión-del-rediseño-de-if-03) | 2 | Pendiente de aportar | Revisión manual del incremento; accesibilidad completa y CLS sin acreditar |
| I01.5 | Integración HTTP con Supertest, React/SQL real en pruebas y dos E2E Chrome satisfactorios; limpieza verificada; versionado en `86e8724` | 2 | Pendiente de aportar | Revisión final del usuario; cobertura parcial de imágenes en R05F02, accesibilidad completa, CLS, CI y despliegue fuera del incremento |
| I02.1 | Registro API/React con validación y Argon2id; implementado y verificado conjuntamente en I02.6; `b6702cb`, `cdb4a52`; [revisión de IF-11 e IF-12](10_bitacora_de_desarrollo.md#revisión-de-registro-e-inicio-de-sesión-if-11-e-if-12) | 4 | Pendiente de aportar | Registro satisfactorio en producción acreditado en I06.5; validaciones remotas restantes pendientes |
| I02.2 | Login/logout, sesiones PostgreSQL, CSRF, límites, API-80 y REC-02 de I02; verificación local completada; `4c1f596`; retorno ampliado en I04.1 | 5 | Pendiente de aportar | Login/logout y persistencia tras recarga comprobados manualmente en producción en I06.5; validaciones remotas restantes y extensión de retorno/permisos pendientes |
| I02.3 | Perfil y cambios de correo/contraseña API/React con invalidación compartida; verificación conjunta completada | 4 | Pendiente de aportar | Resumen completo de Mi cuenta sujeto a fuentes de otros bloques |
| I02.4 | Consulta administrativa y autorización efectiva por rol y contexto vigente verificadas; `74cd2b7` | 4 | Pendiente de aportar | Autorización por membresía y sobre recursos locales de módulos todavía no implementados |
| I02.5 | Roles, asignaciones, auditoría transaccional, reactivación e IF-27 parcial implementados y verificados; `d882f91`, `5876f82`, `6b0839c`; primera asignación administrativa local comunicada en la [integración manual de desarrollo](10_bitacora_de_desarrollo.md#i061-e-i065--integración-manual-de-merchandising-con-blob-de-development) | 4 | Pendiente de aportar | Desactivación completa API-73 incorporada después en I06.4; preparación excepcional en Production comunicada bajo I06.5, sin verificación productiva completa |
| I02.6 | Verificación conjunta del alcance implementado y cierre local completados; resultados y límites en la bitácora; base `4c1f596` | 3 | Pendiente de aportar | No acredita operaciones aplazadas, interfaces de otros bloques ni despliegue |
| I03.1 | Portada IF-01 y proximidad de IF-02 implementadas, integradas y cerradas localmente en `67fb446`; [cierre local de I03.1](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad) | 4 | Pendiente de aportar | Revisión visual aprobada; observación de portada publicada sin acreditar accesibilidad completa ni el recorrido productivo de proximidad |
| I03.2 | Consultas públicas e IF-04/IF-05 implementadas; revisión visual posterior documentada en la [bitácora](10_bitacora_de_desarrollo.md#revisión-de-las-pantallas-públicas-de-rutas) | 4 | Pendiente de aportar | Revisión aprobada; evaluación completa de accesibilidad y comprobación integral de API-B06 en Production sin acreditar |
| I03.3 | Agenda y fichas IF-06/IF-07/IF-08 implementadas y verificadas localmente; `0b07882`; [cierre local](10_bitacora_de_desarrollo.md#i033--cierre-local-de-agenda-y-fichas-públicas-de-actividades); [revisión de Agenda y fichas](10_bitacora_de_desarrollo.md#revisión-de-agenda-y-fichas-de-actividades); [acceso de visitantes](10_bitacora_de_desarrollo.md#revisión-de-aparcamiento-y-acceso-a-reservas) | 4 | Pendiente de aportar | Reservas incorporadas en I05.2/I05.3, gestión en I03.7 e imágenes y GPX en I06.1; accesibilidad global y despliegue pendientes; no cierra I03 ni API-B07 |
| I03.4 | Catálogo, filtros y fichas IF-09/IF-10 implementados; `1486cd8`; [cierre local](10_bitacora_de_desarrollo.md#i034--cierre-local-del-catálogo-y-fichas-públicas-de-merchandising) y [revisión de interfaces](10_bitacora_de_desarrollo.md#revisión-de-merchandising-if-09-e-if-10) | 3 | Pendiente de aportar | Galerías reales incorporadas en I06.1; integración PostgreSQL incluida en la regresión final; accesibilidad completa y validación integral en Production no acreditadas; gestión incorporada en I03.8; no cierra I03, API-B10 ni API-B11 |
| I03.5 | API-145–API-156 e IF-19/IF-26 implementadas y verificadas localmente; `5dffedd`, `07eceea`; [cierre local](10_bitacora_de_desarrollo.md#i035--cierre-local-de-gestión-de-establecimientos-y-servicios) | 7 | Pendiente de aportar | Imágenes incorporadas en I06.1; verificación conjunta restante con confirmaciones de eventos/salidas, AT-21 global, accesibilidad completa y validación integral en Production sin acreditar; no cierra I03 ni API-B11 |
| I03.6 | Núcleo de gestión de rutas e IF-22/IF-30 implementado y verificado localmente; `c77a0aa`, `6d379c3`, `76974ef`; [cierre local](10_bitacora_de_desarrollo.md#i036--cierre-local-de-gestión-de-rutas) | 7 | Pendiente de aportar | GPX e imágenes incorporados en I06.1; coordinación global restante con salidas, AT-21 global, accesibilidad completa y validación integral en Production sin acreditar; no cierra I03 ni API-B06 |
| I03.7 | Gestión de eventos y salidas e IF-20/IF-21 implementadas y verificadas localmente; [cierre local](10_bitacora_de_desarrollo.md#i037--cierre-local-de-gestión-de-eventos-y-salidas-organizadas) | 9 | Pendiente de aportar | Cancelación individual incorporada en I05.6, cruces de reservas verificados parcialmente en I05.7 e imágenes incorporadas en I06.1; API-B12, AT-21 global, accesibilidad completa y validación integral en Production sin acreditar; no cierra I03 ni R07/R08 |
| I03.8 | API administrativa de merchandising e IF-31 implementadas y verificadas localmente; `c8e7eef`, `e7d29bd`; [cierre local](10_bitacora_de_desarrollo.md#i038--cierre-local-de-administración-de-merchandising) | 4 | Pendiente de aportar | Galería completa incorporada en I06.1; verificaciones transversales pendientes; no cierra I03 ni API-B10/API-B11 |
| I04.1 | Seis consultas API-B04.1, IF-16 y saldo en IF-13 implementados y verificados localmente hasta `00a9cc4`; [cierre en bitácora](10_bitacora_de_desarrollo.md#i041--cierre-local-de-consultas-de-créditos) | 4 | Pendiente de aportar | IF-25 e IF-29 verificadas posteriormente en I04.5; integración del consumo y devolución de créditos con reservas en I05, su resumen y revisión visual acreditados posteriormente; saldo inicial cero observado en producción en I06.5, sin verificar remotamente las seis consultas |
| I04.2 | Modalidades, condiciones, membresía propia, POST/PATCH de solicitudes, IF-15 y resumen de membresía IF-13 implementados y verificados localmente; `5d15922`, `7911cb2`, `ea182db`, `31202e8`; [cierre en bitácora](10_bitacora_de_desarrollo.md#i042--cierre-local-de-solicitudes-de-membresía) | 5 | Pendiente de aportar | Confirmación e integración principal verificadas posteriormente en I04.3; ausencia de membresía observada en el resumen productivo en I06.5; aprobación visual definitiva y verificación remota de solicitudes pendientes |
| I04.3 | Listado y confirmación administrativos, periodos, créditos inmediatos y auditoría, IF-28 y recorrido integrado REC-03 implementados y verificados localmente; `780c213`, `b3ab3eb`; [cierre en bitácora](10_bitacora_de_desarrollo.md#i043--cierre-local-de-confirmación-de-membresías) | 6 | Pendiente de aportar | Proceso periódico verificado posteriormente en I04.4; autorización de módulos posteriores, aprobación visual definitiva y verificación remota de confirmaciones pendientes |
| I04.4 | Asignación mensual e histórica, proceso diario y ruta técnica protegida implementados y verificados localmente; `fa2a208`; [cierre en bitácora](10_bitacora_de_desarrollo.md#i044--cierre-local-de-asignación-mensual-y-recuperación) | 5 | Pendiente de aportar | Programación, secreto Production, estado Legacy Active y rechazo sin autorización acreditados posteriormente en I06.5; primera ejecución automática comprobada manualmente el 14/11/2026 con HTTP 200, sin evidencia de asignaciones efectivas de créditos |
| I04.5 | Ajustes API-127–API-130, transferencias API-131–API-135 e IF-25/IF-29 implementados y verificados localmente; `929c03c`, `d0e6396`, `7293b38`; [cierre en bitácora](10_bitacora_de_desarrollo.md#i045--cierre-local-de-ajustes-y-transferencias-promocionales) | 5 | Pendiente de aportar | Refinamiento visual de IF-25 aprobado y pruebas incorporadas a la [regresión local final](10_bitacora_de_desarrollo.md#cierre-de-la-regresión-local-y-revisión-visual); IF-26 incorporada posteriormente en I03.5; migración `20261110133000` aplicada y verificada también en Development y Neon Production; no se atribuye una regresión remota completa a esa actualización |
| I04.6 | Servicios internos de consumo y devolución implementados y verificados localmente; `e73a722`; 22 pruebas PostgreSQL satisfactorias; [cierre en bitácora](10_bitacora_de_desarrollo.md#i046--cierre-local-de-servicios-de-consumo-y-devolución) | 3 | Pendiente de aportar | Consumo integrado con aparcamiento en I05.4, eventos en I05.2 y salidas en I05.3; cancelaciones individuales incorporadas en I05.6; coordinación global pendiente; I04.6 no añade endpoint económico independiente ni acredita despliegue |
| I04.7 | Verificación conjunta y cierre local de I04.1–I04.7; `8ad5623`; cuatro pruebas adicionales PostgreSQL satisfactorias y evidencias anteriores reutilizadas; [cierre en bitácora](10_bitacora_de_desarrollo.md#i047--verificación-conjunta-y-cierre-local-de-i04) | 3 | Pendiente de aportar | Integración con I05 completada posteriormente. La validación global del orden de bloqueos y la comprobación integral en Production quedan fuera de la evidencia |
| I05.1 | Gestión y disponibilidad de bloques e IF-18/IF-23 implementadas y verificadas en su alcance local; `059d5e6`, `42ef9b7`; [cierre y evidencias reutilizadas](10_bitacora_de_desarrollo.md#i051--cierre-local-de-gestión-y-disponibilidad-de-aparcamiento); [revisión de IF-18](10_bitacora_de_desarrollo.md#revisión-de-aparcamiento-y-acceso-a-reservas) | 7 | Pendiente de aportar | Confirmación y consumo integrados posteriormente en I05.4; cancelación completa y reintegros incorporados después en I05.6; consultas incorporadas en I05.5; integración PostgreSQL incluida en la regresión final y revisión visual aprobada; validación integral en Production no acreditada |
| I05.2 | Confirmación de eventos, consultas propias combinadas e IF-07 implementadas y cerradas localmente; `fee5dd0`, `209e5cc`, `d404770`; [cierre y evidencias](10_bitacora_de_desarrollo.md#i052--cierre-local-de-confirmación-de-reservas-de-eventos) | 6 | Pendiente de aportar | Cancelaciones de IF-17/IF-24 incorporadas en I05.6; I06.4 incorporado posteriormente; AT-21 global, accesibilidad completa y validación integral en Production sin acreditar; no cierra I05 ni API-B09 |
| I05.3 | Confirmación de salidas, consultas propias combinadas e IF-08 implementadas y cerradas localmente; `80136d7`, `5bd4bbc`; [cierre y evidencias](10_bitacora_de_desarrollo.md#i053--cierre-local-de-reservas-de-salidas-organizadas) | 3 | Pendiente de aportar | Cancelaciones incorporadas en I05.6, I06.4 incorporado posteriormente y GPX en I06.1; AT-21 global, accesibilidad completa y validación integral en Production sin acreditar; no cierra I05 ni API-B09 |
| I05.4 | Confirmación de aparcamiento, consumo e IF-18 implementados y cerrados localmente; `4893ab6`, `02f7d98`, con dependencias `fee5dd0` y `d440088`; [cierre anterior](10_bitacora_de_desarrollo.md#i054--cierre-local-de-confirmación-de-reservas-de-aparcamiento) y [revisión posterior](10_bitacora_de_desarrollo.md#revisión-de-aparcamiento-y-acceso-a-reservas) | 3 | Pendiente de aportar | Integración local incluida en la regresión final; validación integral en Production y accesibilidad completa no acreditadas; el cierre anterior no acredita eventos/salidas ni cancelaciones |
| I05.5 | Consultas propias y administrativas de los tres tipos, participantes e IF-17/IF-24 implementadas y cerradas localmente; `750b395`, `98c25ec`, `60e80c0`; [cierre y evidencias](10_bitacora_de_desarrollo.md#i055--cierre-local-de-consultas-de-reservas-y-participantes) | 4 | Pendiente de aportar | Cancelaciones y reintegros incorporados después en I05.6 y verificación conjunta local en I05.7; I06.4 incorporado posteriormente; IF-24 refinada y diseño aprobado; pruebas ordinarias y de integración PostgreSQL incluidas en la regresión final; refinamiento descrito en la [bitácora](10_bitacora_de_desarrollo.md#revisión-de-if-24--reservas-y-participantes); AT-21 global, accesibilidad completa y validación integral en Production sin acreditar |
| I05.6 | Cancelaciones individuales e IF-17/IF-24 y cancelación completa de aparcamiento e IF-23 implementadas y cerradas localmente; [evidencias](10_bitacora_de_desarrollo.md#i056--cierre-local-de-cancelaciones-y-reintegros) | 5 | Pendiente de aportar | Verificación conjunta local posterior en I05.7; I06.4 incorporado posteriormente; AT-21 global, accesibilidad completa y validación integral en Production sin acreditar |
| I05.7 | Verificación conjunta y cierre local de I05; `8bc9f76`; [evidencias y límites](10_bitacora_de_desarrollo.md#i057--verificación-conjunta-y-cierre-local-de-i05) | 3 | Pendiente de aportar | I06.4 e I06.1 incorporados posteriormente; auditoría consolidada en I06.2 y consultas en I06.3; AT-21 global, accesibilidad completa y validación integral en Production sin acreditar; no completa API-B08/API-B09 ni R09/R10 |
| I06.1 | Alcance implementado cerrado localmente: galerías, GPX y mantenimiento; `a481e40`, `0af19a5`, `d25afa8`; [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx) | 12 | Pendiente de aportar | Borrado físico real sin acreditar; eliminación de huérfanos bloqueada por cargas pendientes no descartables; Production y AT-21 global pendientes; no cierra API-B11 ni I06 |
| I06.2 | Mecanismo común de auditoría implementado y cerrado localmente; `58cbbef`, `071a2a8`; [cierre local de I06.2](10_bitacora_de_desarrollo.md#i062--cierre-local-del-mecanismo-común-de-auditoría) | 5 | Pendiente de aportar | Consultas GET del registro, IF-32 y dashboards incorporados posteriormente en I06.3; Production, AT-21 global y verificaciones transversales pendientes; no cierra R12, API-B12 ni I06 |
| I06.3 | Consultas administrativas e IF-32/IF-33/IF-34 implementadas y cerradas localmente; `da57673`, `70f9a4e`, `4c2372f`, `3dc067e`, `104f05d`; [cierre local y evidencias](10_bitacora_de_desarrollo.md#i063--cierre-local-de-consultas-y-dashboards) | 4 | Pendiente de aportar | Revisión visual de IF-32–IF-34 aprobada; evaluación completa de accesibilidad, AT-21 global y validación integral en Production fuera de la evidencia |
| I06.4 | Desactivación completa, reservas, reintegros, sesiones, auditoría e IF-27 implementadas y cerradas localmente; `472964a`, `9ef0deb`; [evidencias](10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas) | 3 | Pendiente de aportar | I06.1–I06.3 cerrados localmente; I06.5 cerrado en su alcance técnico mínimo; AT-21 global y verificaciones productivas no exhaustivas; no cierra I06 |
| I06.5 | CERRADO en su alcance técnico mínimo acordado; verificaciones técnicas mínimas acreditadas: Neon actualizado, cron configurado, CI satisfactoria en `0709d80`, rechazos de Preview y autenticación administrativa comprobados manualmente; [evidencias y límites](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico). Posteriormente se completa la [regresión local y la revisión visual](10_bitacora_de_desarrollo.md#cierre-de-la-regresión-local-y-revisión-visual) | 12 | Pendiente de aportar | Primera ejecución automática comprobada manualmente el 14/11/2026, HTTP 200; [anotación final](10_bitacora_de_desarrollo.md#primera-ejecución-automática-del-cron--anotación-final). Sin evidencia de asignaciones efectivas de créditos. Pendiente el cierre de la validación en producción |

El [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) consolida la aprobación visual de las 34 interfaces, la regresión local ordinaria y con PostgreSQL aislado, la CI de `15708bf` y las comprobaciones acotadas de Production. Esta evidencia actualiza las referencias anteriores a comprobaciones visuales e integraciones locales pendientes en los recorridos incluidos. Se mantienen las estimaciones, la dedicación real pendiente de aportar y el alcance de las comprobaciones remotas ya registradas.

El 04/12/2026 se completa la [publicación del repositorio en GitHub](10_bitacora_de_desarrollo.md#publicación-del-repositorio-en-github), con los metadatos de presentación y el badge de CI. El cierre de la validación en producción sigue pendiente.

El resultado de I00.1 cubre React/Vite–Express y comunicación técnica local. I00.2 aporta la base PostgreSQL, fixtures SQL reproducibles, evidencia de restricciones, permisos y dos mecanismos de coordinación, y un [procedimiento local con datos mínimos](11_entorno_local.md). Ambos están publicados en `main`, conforme a los commits verificados y a la confirmación del usuario. I00.3 se prepara en dos unidades lógicas de Git: [infraestructura técnica del frontend](06_arquitectura.md#39-preparación-parcial-de-i003-navegación-y-proveedores), con navegación, proveedores y pruebas iniciales, y base visual y componentes de interfaz. La primera está publicada y dispone de comprobaciones automatizadas; la segunda materializa inicialmente los fundamentos descritos en 3.10 de arquitectura y sus verificaciones técnicas se registran en la bitácora. No se atribuye verificación manual al usuario. El cierre de entrega incorpora su aplicación a las interfaces aprobadas y conserva las 5 horas estimadas. No acredita interfaces funcionales completas. I01.1 implementa el listado público con los límites registrados en la [bitácora](10_bitacora_de_desarrollo.md#i011--api-de-listado-público-de-establecimientos); I01.2 incorpora la ficha y sus comprobaciones parciales conforme a su [registro](10_bitacora_de_desarrollo.md#i012--api-de-ficha-individual-con-servicios-validación-y-errores). I01.3 implementa el listado React con los límites de su [registro](10_bitacora_de_desarrollo.md#i013--listado-público-react-de-establecimientos), sin completar IF-02. I01.4 añade la [ficha pública React](10_bitacora_de_desarrollo.md#i014--ficha-pública-react-de-establecimiento), estados y navegación con HTTP real sobre el catálogo activo en jsdom; las variantes controladas no se presentan como datos persistidos. I01.5 verifica el recorrido mediante PostgreSQL independiente y Chrome real conforme a su [registro](10_bitacora_de_desarrollo.md#i015--integración-y-pruebas-del-recorrido-público); la aprobación visual posterior se recoge en el cierre de entrega y se mantienen los límites de accesibilidad y alcance. El alcance implementado de I02 queda verificado y cerrado localmente en I02.6, según la [bitácora](10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad); API-73/I06.4 se incorpora posteriormente; la asignación inicial manual se comunicó posteriormente en desarrollo conforme al registro de integración; se mantienen aplazadas las funciones y datos de otros ámbitos. Se conservan el alcance y las estimaciones iniciales; el aviso histórico de `minimatch` se conserva como antecedente, diferenciado del resultado actual de npm registrado en la bitácora.

Las 5 horas de I00.1 y las 6 de I00.2 expresan esfuerzo estimado por bloque, no dedicación real, plazo de ejecución ni capacidad temporal disponible. Sin dedicación acreditada no se calcula desviación de esfuerzo ni coste real, y no se reconstruyen fechas de sesiones individuales.

La preparación posterior de [Sevilla](10_bitacora_de_desarrollo.md#datos-de-demostración--caferacer-sevilla) confirma y carga el primer local aprobado, con su cuenta y seis servicios. Se verifican reversión de la validación, persistencia, segunda ejecución sin duplicados y lectura SQL/HTTP/React con datos reales. La [ampliación de Málaga y Granada](10_bitacora_de_desarrollo.md#datos-de-demostración--catálogo-completo-de-establecimientos) completa el catálogo aprobado sin alterar Sevilla y añade verificaciones del conjunto, publicado en `0e5ef3f`. La integración aislada se verifica posteriormente en I01.5 y la revisión visual se recoge en el cierre de entrega. No se crea un incremento nuevo ni se altera el desglose o se atribuye dedicación real a estas tareas.

Después de la segunda entrega parcial se integra la optimización de Próximas actividades en `b16253e` y se incorpora el procesamiento WebP de I06.1. La [revisión posterior](10_bitacora_de_desarrollo.md#revisión-posterior-a-la-segunda-entrega-parcial) recoge la regresión local y la verificación de la migración en pruebas y Development. La comprobación posterior de la migración y los permisos en Production se registra en el cierre de entrega. Queda fuera la verificación funcional integral de las variantes. Se conservan las estimaciones y la planificación inicial.

El [refinamiento de IF-13–IF-17](10_bitacora_de_desarrollo.md#revisión-del-área-personal-if-13if-17) actualiza la presentación y la navegación del área personal sobre los alcances de I02, I04 e I05 ya registrados. Se conservan las estimaciones iniciales y los límites de integración, accesibilidad y despliegue indicados en su evidencia; no se atribuye dedicación real adicional sin registro acreditado.

### 7.3. Riesgos y tratamiento de desviaciones

La interdependencia de membresías, créditos y reservas, la concurrencia, la autorización y la infraestructura pueden alterar el esfuerzo previsto. La documentación y el cierre académico también requieren coordinación con la implementación.

Las desviaciones compararán valores y resultados correspondientes al mismo alcance. Se explicarán sus causas cuando se conozcan y se revisarán las estimaciones o prioridades sin modificar por sí solas requisitos, permisos, modelo de datos ni decisiones técnicas confirmadas.

Los ajustes editoriales no son desviaciones de ejecución. No se inventarán resultados para completar comparaciones ni se confundirá una previsión con una garantía de cumplimiento.

Las simplificaciones `4c4c370`, `29d1bd2` y `57973bb` reducen los verificadores y retiran reportes propios y pruebas heredadas redundantes, conservando los controles relevantes. Los resultados se registran en la [bitácora](10_bitacora_de_desarrollo.md#simplificación-de-verificadores-pruebas-y-evidencias) y la política, en [docs/12](12_auditoria_de_evidencias.md). No añaden incrementos, horas reales ni cierres, y no modifican las estimaciones iniciales.

## 8. Evaluación final y presupuesto

### 8.1. Planificación inicial y final

Se conserva el Gantt original y el desglose de B01–B09 e I00–I06 de los apartados 3 y 4. El Gantt representa la secuencia y el solapamiento de los bloques, con I06 transversal. Las horas estimadas no se deducen de la longitud de las barras. El seguimiento del apartado 7 recoge los resultados acreditados. El [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) documenta la regresión local, la revisión visual y las comprobaciones delimitadas de Production.

### 8.2. Dedicación real agregada y totalización

No se dispone de dedicación real agregada acreditada. Por tanto, la evaluación final conserva la estimación y no calcula desviaciones horarias ni porcentajes de ejecución a partir de Git. Para incluir un cálculo real en la memoria, el autor debe aportar las horas agregadas por requisito o actividad transversal y el criterio de asignación aplicado, evitando dobles imputaciones. Esta carencia se registra como límite de la evaluación económica del repositorio.

### 8.3. Presupuesto por requisito

El presupuesto inicial de desarrollo se calcula a **25,00 €/h**. La preparación específica de la memoria y la defensa se evalúa por separado. La infraestructura tampoco se incluye en el coste de desarrollo.

| Bloque de esfuerzo | Horas estimadas | Coste estimado |
| --- | ---: | ---: |
| Definición y diseño | 141 | 3.525,00 € |
| Implementación | 190 | 4.750,00 € |
| Total | 331 | 8.275,00 € |

El [RFTP](03_requisitos_rftp.md#5-seguimiento-de-implementación) permite vincular requisitos con entregables y evidencias. Los bloques de planificación agrupan varios requisitos y actividades transversales. Sin un reparto horario acreditado, no se asigna un coste a cada requisito ni se presenta el presupuesto estimado como gasto real.

La primera etapa de I02 prepara parcialmente I02.2 antes de implementar el registro: aporta infraestructura de sesiones y CSRF, sin declarar autenticación funcional ni modificar el desglose inicial de I02.1–I02.6. Sus resultados y límites se mantienen en la [bitácora](10_bitacora_de_desarrollo.md#i02--primera-etapa-infraestructura-de-sesiones-y-csrf); las 24 horas de I02 y las cinco de I02.2 siguen siendo estimaciones, no dedicación real.
