# 08 · Planificación y seguimiento del proyecto

**Proyecto:** CafeRacer — TFG de Desarrollo de Aplicaciones Web  
**Fecha de referencia de la línea base:** 29/10/2026

**Último punto de control:** 01/11/2026

**Estado:** PLANIFICACIÓN INICIAL PROVISIONAL — SEGUIMIENTO ACTIVO

## 1. Objetivo y criterios de seguimiento

Este documento recoge la planificación temporal, la disponibilidad estimada, los hitos académicos y el seguimiento del desarrollo de CafeRacer.

Su finalidad es mantener una referencia persistente para organizar el trabajo, identificar desviaciones y aportar información contrastable a la memoria académica.

Se distinguirán las previsiones iniciales de los resultados reales. Las estimaciones podrán revisarse durante el desarrollo, conservando la referencia de partida y justificando los cambios.

La planificación se apoya en los requisitos, tareas y pruebas del [RFTP](03_requisitos_rftp.md) y en las decisiones confirmadas de [arquitectura](06_arquitectura.md). El [índice documental](00_indice.md) recoge el estado de las fases; este documento organiza sus previsiones y seguimiento, sin modificar el alcance ni las decisiones consolidadas.

El progreso se evaluará mediante evidencias, no únicamente mediante porcentajes estimados.

Se comprobará:

- Documentación prevista, elaborada y revisada.
- Funciones del RFTP implementadas.
- Pruebas previstas, ejecutadas y superadas.
- Integración entre frontend, backend y PostgreSQL.
- Funcionalidades verificables mediante la aplicación.
- Estado real del despliegue.
- Actualización de la memoria.
- Horas estimadas por bloque de trabajo y su evolución respecto a la referencia.

Una funcionalidad no se considerará terminada únicamente por disponer de código generado. Deberá cumplir sus criterios de aceptación y superar las pruebas pertinentes.

## 2. Calendario académico

Las fechas académicas y la primera entrega realizada se recogen según lo comunicado por el alumno a partir de las indicaciones del centro. El objetivo interno de finalización se identifica por separado como propuesta de planificación.

| Hito                             | Fecha         | Estado u objetivo                                 |
| -------------------------------- | ------------- | ------------------------------------------------- |
| Primera entrega parcial          | 09/10/2026    | Realizada                                         |
| Segunda entrega parcial          | 20/11/2026    | Referencia orientativa del 85 %                   |
| Objetivo interno de finalización | 20/11/2026    | Aspirar a disponer del TFG completo para revisión |
| Depósito final                   | 07/12/2026    | Entrega definitiva del proyecto y la memoria      |
| Defensa                          | 14–18/12/2026 | Día concreto pendiente de confirmación            |

El objetivo interno del 20 de noviembre es más exigente que la referencia académica del 85 %. No constituye una nueva exigencia del centro ni una garantía de finalización. El 85 % es una referencia comunicada, no una medida del avance real del proyecto.

La fecha límite de depósito es el 7 de diciembre. El periodo posterior se reservará para preparar y ensayar la defensa.

## 3. Capacidad temporal disponible

La dedicación efectiva inicialmente prevista es:

- Días laborables: 2–3 horas diarias.
- Fines de semana: 4–6 horas por día.

Podrá existir dedicación adicional no garantizada, excluida de la capacidad de referencia. Su efecto se reflejará en las estimaciones del bloque de trabajo correspondiente, sin duplicar tareas ni horas.

### 3.1. Capacidad estimada hasta el depósito

| Periodo                 | Horas efectivas previstas |
| ----------------------- | ------------------------: |
| 29/10–20/11             |                   58–87 h |
| 21/11–07/12             |                   46–69 h |
| Total hasta el depósito |                 104–156 h |

Escenario central orientativo: aproximadamente 70–75 horas hasta la segunda entrega y unas 130 horas hasta el depósito.

Estas estimaciones corresponden exclusivamente a la capacidad futura desde el 29/10/2026. No representan el tiempo acumulado desde el comienzo del proyecto.

Estas cifras estiman capacidad disponible, no el esfuerzo necesario para completar el trabajo pendiente. La viabilidad de los hitos sigue pendiente de revisión conjunta; la disponibilidad real se revisará periódicamente.

## 4. Histórico de trabajo realizado y evidencias

**Estado:** HITOS HISTÓRICOS REVISADOS Y DOCUMENTADOS.

El histórico recoge los resultados principales revisados y aprobados del proyecto. Las referencias documentales y los commits identifican los hitos y su evolución, conservando la distinción entre diseño documental, implementación y pruebas.

| Fecha o periodo | Fase o ámbito | Hito o resultado | Referencias documentales y commits | Estado |
| ---------------- | -------------- | ---------------- | ---------------------------------- | ------ |
| Septiembre de 2026 | Definición inicial y repositorio | Definición inicial, anteproyecto, autorización del tutor y creación del repositorio | [Contexto y alcance](01_contexto_y_alcance.md), [README](../README.md#desarrollo) y `2f7a0d6` | DOCUMENTADO |
| 07–09/10/2026 | Definición funcional y primera entrega | Doce requisitos principales, 29 casos de uso, cuatro diagramas UML de casos de uso, modelo conceptual inicial y primera entrega parcial | [RFTP](03_requisitos_rftp.md), [casos de uso](04_casos_de_uso.md), [calendario académico](#2-calendario-académico); `f05a423`, `aa43a32`, `0b28723`, `6bed820` y `232be67` | DOCUMENTADO; entrega realizada |
| 18–24/10/2026 | Modelo de datos | Consolidación y cierre documental del modelo conceptual, lógico-relacional y físico; 23 tablas, 206 columnas y 51 relaciones | [Modelo de datos](05_modelo_de_datos.md); `dee3d6a`, `1e004e6` y `73668c4` | DISEÑO DOCUMENTAL CERRADO Y REVISADO |
| 24–29/10/2026 | Arquitectura técnica | Decisiones AT-01–AT-21, diagramas UML de componentes y despliegue y cierre documental de arquitectura | [Arquitectura](06_arquitectura.md); `e3dd429`, `bee280e`, `396150a`, `7ade852` y `d9c8719` | DISEÑO DOCUMENTAL CERRADO Y REVISADO |
| 29/10/2026 | Planificación y seguimiento | Incorporación de la planificación, la línea base y la estructura de seguimiento histórico y cronológico | Este documento; `c6b5ad1` y `f0b908d` | DOCUMENTADO; planificación provisional y seguimiento activo |
| 29/10–01/11/2026 | Navegación y diseño previo de interfaces | Inventario IF-01–IF-34, rutas, recorridos, layouts, criterios visuales, responsive, accesibilidad y estados; mapas y ajuste posterior de lienzos | [Navegación e interfaces](07_navegacion_e_interfaces.md); `41c316a`, `c1f5a6f`, `d06b2a3`, `a0b6dff`, `c08ed5b` y `506d757` | DISEÑO PREVIO CERRADO; mapas aprobados definitivamente el 01/11/2026 |
| 01/11/2026 · cierre comunicado | Maquetas y sistema visual en Figma | 12 maquetas de escritorio, cuatro adaptaciones móviles y biblioteca de 41 componentes reutilizables y variantes; integración documental | [Colección y fuente editable](07_navegacion_e_interfaces.md#112-diseño-visual-de-interfaces-representativas); 17 archivos de `design/` y cinco documentos incorporados en `f1726cc` | DISEÑO REPRESENTATIVO TERMINADO, REVISADO Y APROBADO; implementación y pruebas pendientes |

La primera entrega se mantiene conforme al calendario académico comunicado. Los commits citados respaldan el versionado de los documentos correspondientes. Estos resultados no acreditan funcionalidades implementadas, pruebas de aplicación ejecutadas ni infraestructura desplegada; la implementación de CafeRacer todavía no ha comenzado.

Los hitos posteriores se incorporarán con su fecha o periodo, ámbito, resultado, referencias y estado, sin atribuir fechas de realización adicionales que no estén justificadas.

## 5. Estimación de dedicación por bloques de trabajo

**Estado:** B01–B08 CONFIRMADOS — 125 HORAS ESTIMADAS POR BLOQUE DE TRABAJO; ESTIMACIÓN DEL 01/11 REVISABLE.

Todas las horas del proyecto se documentarán como **horas estimadas por bloque de trabajo**, aplicando el mismo criterio a los bloques actuales y futuros.

| Bloque | Periodo | Trabajo | Horas estimadas |
| ------ | ------- | ------- | --------------: |
| B01 | 18–27/09/2026 | Definición inicial y anteproyecto | 14 |
| B02 | 29/09–06/10/2026 | Preparación del repositorio y documentación inicial | 6 |
| B03 | 07–09/10/2026 | Requisitos, casos de uso, diagramas iniciales y primera entrega | 24 |
| B04 | 10–24/10/2026 | Diseño y cierre del modelo de datos | 30 |
| B05 | 24–29/10/2026 | Diseño y cierre de arquitectura técnica | 24 |
| B06 | 29/10/2026 | Planificación y seguimiento | 4 |
| **Subtotal B01–B06** | | | **102** |
| B07 | 29/10/2026 | Navegación, recorridos y diagramas | 3 |
| B08 | 30/10–01/11/2026 | Diseño Figma, guía visual, componentes, interfaces, revisión, exportaciones y cierre documental | 20 |
| **Total acumulado B01–B08** | | | **125** |

Los periodos pueden compartir fechas porque corresponden a trabajos diferentes. Cada tarea y sus horas se asignarán a un único bloque, sin duplicarlas. Los bloques posteriores podrán incorporarse conforme avance el desarrollo, actualizando el total.

B07 y B08 se incorporan el 01/11/2026 con las estimaciones confirmadas por el autor tras revisar sus registros de actividades de Notion. B08 comprende 6 h del 30/10, 6 h del 31/10 y 8 h estimadas provisionalmente para el 01/11; estas últimas son revisables y no representan un registro definitivo de duración efectiva. Se conserva el criterio uniforme de horas estimadas por bloque de trabajo.

De las cinco horas totales anotadas en Notion para el 29/10, que comprendían varios tipos de trabajo, solo tres se asignan expresamente a B07. Las otras dos no se suman como un bloque adicional ni se redistribuyen entre bloques anteriores. Se mantienen las cifras confirmadas de B01–B06 y su subtotal de 102 h, evitando contabilizar tareas dos veces.

Las estimaciones por bloque expresan la dedicación al trabajo descrito. La capacidad del apartado 3 expresa el tiempo disponible para cumplir los plazos académicos; ambas magnitudes se mantienen separadas.

## 6. Planificación de referencia desde el 29/10/2026

### 6.1. Línea base y situación de partida

Las previsiones de calendario, capacidad y objetivos internos de los apartados 2, 3 y 7 constituyen la línea base provisional del 29/10/2026. Las futuras revisiones se registrarán como nuevos puntos de control en el apartado 8, identificando las diferencias y su justificación, sin sobrescribir retrospectivamente esta referencia.

El diseño documental funcional, de datos y de arquitectura está consolidado según las evidencias del apartado 4. La implementación no está iniciada a la fecha de referencia; tampoco se presentan pruebas de aplicación ni recursos desplegados como verificados.

Según la situación de partida comunicada, existe una copia de trabajo de la memoria pendiente de actualizar con los diseños de datos y arquitectura completados. La entrega académica anterior se recoge en el apartado 2 y en el histórico del apartado 4.

### 6.2. Estrategia y siguiente trabajo

Se adopta como propuesta de planificación el siguiente orden:

**Diseño previo → Actualización de memoria → Implementación incremental → Pruebas y revisión → Cierre académico.**

Antes de implementar se pretende completar la documentación que pueda definirse con fundamento:

- Navegación e interfaces.
- Identidad visual y diseños representativos.
- Contratos esenciales de API.
- Planificación inicial, estimación de horas y presupuesto.
- Actualización de la memoria con los diseños consolidados.

Los detalles que dependan de la implementación se resolverán antes o durante el incremento correspondiente, conservando la coherencia con la documentación estable.

Las pruebas y la revisión acompañarán cada incremento conforme a AT-17, sin reservarse únicamente para el cierre. Durante el desarrollo se actualizarán el RFTP, la documentación técnica y la memoria cuando exista información nueva o resultados verificables.

En la situación de partida de la línea base, el siguiente trabajo previsto era diseñar y documentar la navegación y las interfaces; el número 07 estaba reservado para ese documento, todavía no creado. Después se preveía concretar los contratos esenciales de API, revisar esta planificación provisional y preparar el primer incremento de implementación.

**Inicio documental de la fase — 29/10/2026:** se dispone de la [estructura inicial de navegación e interfaces](07_navegacion_e_interfaces.md), con objetivos, fuentes, condicionantes confirmados y apartados pendientes de diseño. Esta evidencia acredita únicamente el inicio documental: no completa el hito de cierre del 01/11/2026 ni modifica los objetivos, fechas, capacidad u horas estimadas de la línea base. No se incorporan horas de esta fase ni resultados de implementación o pruebas sin evidencia.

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

**Alcance funcional:** doce requisitos principales y veintinueve casos de uso, con reglas de negocio interdependientes.

**Capacidad temporal:** variaciones respecto a la dedicación prevista pueden reducir el margen disponible para completar, comprobar y documentar el trabajo pendiente.

**Complejidad técnica:** integridad relacional, autenticación, autorización, créditos, reservas y operaciones concurrentes.

**Infraestructura:** configuración y verificación real de los servicios previstos de alojamiento, PostgreSQL y almacenamiento de archivos.

**Documentación:** riesgo de dedicar demasiado tiempo a especificaciones previas y reducir el margen de implementación.

Las prioridades se revisarán cuando los resultados reales demuestren que alguna previsión no es alcanzable.

### 7.3. Tratamiento de desviaciones

Cada desviación identificará la previsión de referencia, el resultado observado, la diferencia y su causa cuando se conozca. Los cambios de dedicación se expresarán como actualizaciones de las horas estimadas del bloque correspondiente, conservando la referencia anterior. Si falta información para cuantificar una desviación, se indicará esa limitación sin inventar datos.

Las decisiones de reorganización se registrarán en el punto de control correspondiente. Los ajustes de planificación no modificarán por sí solos requisitos, permisos, modelo de datos ni decisiones técnicas confirmadas.

## 8. Registro cronológico de puntos de control

**Estado:** SEGUIMIENTO ACTIVO — PUNTO DE CONTROL DEL 01/11/2026 REGISTRADO.

**SEGUIMIENTO ACTIVO** indica que este documento se mantendrá actualizado. Los hitos del apartado 4 y las horas estimadas por bloque del apartado 5 constituyen las referencias para los nuevos controles, sin presentar resultados de implementación o pruebas todavía inexistentes.

Cada control se añadirá como una nueva subsección, identificada por su fecha real y ordenada cronológicamente. Incluirá:

- Fecha del control y referencia del último commit efectivamente revisado.
- Trabajo completado desde el control anterior, con referencias a las evidencias del apartado 4 y al RFTP cuando corresponda; en el primer control, periodo examinado.
- Estado de documentación, implementación y pruebas, diferenciando lo previsto, elaborado, implementado y ejecutado con evidencia.
- Bloques de trabajo afectados, sus horas estimadas y las actualizaciones respecto al apartado 5, evitando duplicar tareas y horas entre bloques.
- Diferencias respecto a la línea base o a la revisión anterior.
- Riesgos, problemas o bloqueos detectados.
- Decisiones de reorganización y justificación.
- Próximo objetivo y fecha propuesta.

Los controles anteriores se conservarán. Las correcciones posteriores identificarán el control afectado, la fecha y el motivo, sin borrar la información de partida. No se rellenarán controles ficticios ni se atribuirán resultados a fechas sin evidencia.

### 8.1. Punto de control · 01/11/2026

**Actualización de este control — 01/11/2026:** se incorporan la aprobación definitiva del autor, las estimaciones B07 y B08 y el versionado de los recursos de Figma, completando la revisión inicial de esta misma fecha.

**Referencias Git revisadas:** `506d757` (`docs(navigation): adjust diagram canvas margins`) y `f1726cc` (`docs(interfaces): document and archive visual designs`). Primer control: periodo examinado desde la línea base del 29/10 hasta el 01/11/2026; la fecha de cierre de Figma se registra según lo confirmado por el autor, sin inferir su dedicación a partir de los archivos.

**Resultados y evidencias:** se ha desarrollado el diseño general de `07` y se integra la colección representativa de [11.2](07_navegacion_e_interfaces.md#112-diseño-visual-de-interfaces-representativas): 12 maquetas de escritorio y cuatro adaptaciones móviles, correspondientes a 12 de las 34 interfaces funcionales y a patrones de las ocho familias. La fuente `.fig` y 16 WebP existen; la consulta del conector confirma tres páginas, 16 frames con dimensiones coincidentes con las exportaciones, 21 estilos tipográficos y biblioteca de 41 componentes, contando cada conjunto de variantes una sola vez. Los ajustes de navegación están en `506d757`; la fuente Figma, sus 16 exportaciones y la integración documental están en `f1726cc`. Los archivos gráficos se conservan intactos en este ajuste documental.

**Estado diferenciado:** diseño previo de navegación e interfaces cerrado el 01/11/2026, con ambos mapas y el diseño visual representativo terminados, revisados y aprobados por el autor en sus versiones actuales. Se alcanza el hito de diseño previsto para esa fecha. Los recursos gráficos provisionales y la selección técnica final de fuentes y tokens se concretarán al desarrollar. La implementación no ha comenzado; API, autenticación, infraestructura, despliegue y pruebas de aplicación no se presentan como ejecutados. La memoria no se ha modificado en este control.

**Decisiones de cierre:** IF-05 mantiene «Descargar GPX» con popup orientativo para usuarios sin autorización y comprobación efectiva del backend; Google Maps y aplicaciones GPS son salidas externas, sin navegación GPS ofrecida por CafeRacer. Las reglas, CU, requisitos, entidades y AT confirmadas se conservan. Los valores de Figma son referencias de diseño ajustables justificadamente al traducirlos a CSS.

**Dedicación y desviaciones:** B01–B06 conservan el subtotal de 102 h; B07 añade 3 h y B08, 20 h, para un total acumulado de 125 horas estimadas por bloque de trabajo según 5. Las 8 h del 01/11 incluidas en B08 siguen siendo provisionales. El hito de diseño del 01/11 está alcanzado; las concreciones técnicas y pruebas continúan en sus fases correspondientes. Se conserva la tabla histórica de 7.1 con su estado inicial. La capacidad temporal de la línea base no se sustituye por estas estimaciones de dedicación ni se presenta una desviación cuantificada sin una estimación previa comparable de B07 y B08.

**Riesgos:** prolongar el diseño previo reduciría el margen de programación; también permanecen los riesgos de autorización, reservas, créditos, concurrencia e infraestructura de 7.2. Disponer de maquetas no demuestra avance funcional del 85 % ni garantiza finalizar el proyecto el 20/11.

**Siguiente objetivo:** completar de forma proporcionada los contratos esenciales de API, revisar planificación, estimaciones y presupuesto y actualizar la memoria con los diseños consolidados, conservando el objetivo interno del 04/11. La propuesta de comenzar implementación el 05/11 queda sujeta a confirmación y a los mínimos previos del primer incremento; no sustituye por sí sola la línea base ni acredita viabilidad. Se mantienen como referencias el primer incremento técnico del 08/11, primeros flujos comprobados del 10/11 y revisión de cobertura del 16/11. Los detalles necesarios para cada operación se concretarán antes de implementarla.

## 9. Cierre y valoración final

Al finalizar el TFG se incorporarán:

- Horas estimadas por bloque y evolución respecto a las estimaciones de referencia.
- Fechas reales de los hitos.
- Resultados de las pruebas y del despliegue.
- Incidencias y cambios relevantes de planificación.
- Valoración final del cumplimiento de los objetivos.

El documento permanecerá en el repositorio como registro de planificación y seguimiento del proyecto.
