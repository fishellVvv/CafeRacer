# 08 · Planificación y seguimiento del proyecto

**Proyecto:** CafeRacer — TFG de Desarrollo de Aplicaciones Web  
**Fecha de referencia:** 29/10/2026  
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
- Horas estimadas frente a horas reales.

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

## 3. Capacidad de dedicación y criterios de estimación

La dedicación efectiva inicialmente prevista es:

- Días laborables: 2–3 horas diarias.
- Fines de semana: 4–6 horas por día.

Podrá existir dedicación adicional no garantizada, excluida de la capacidad de referencia. Solo se incorporará a las horas reales cuando exista un registro o declaración explícita suficiente para acreditarla.

### 3.1. Método y capacidad estimada

| Periodo                 | Horas efectivas previstas |
| ----------------------- | ------------------------: |
| 29/10–20/11             |                   58–87 h |
| 21/11–07/12             |                   46–69 h |
| Total hasta el depósito |                 104–156 h |

El cálculo incluye ambos extremos de cada periodo: del 29/10 al 20/11 hay 17 días de lunes a viernes y 6 de fin de semana; del 21/11 al 07/12, 11 y 6, respectivamente. Se aplican las franjas efectivas de 2–3 y 4–6 horas, sin ajustes específicos por festivos u otras indisponibilidades todavía no concretadas.

Escenario central orientativo: aproximadamente 70–75 horas hasta la segunda entrega y unas 130 horas hasta el depósito.

Estas estimaciones corresponden exclusivamente a la capacidad futura desde el 29/10/2026. No representan el tiempo acumulado desde el comienzo del proyecto.

Estas cifras estiman capacidad disponible, no el esfuerzo necesario para completar el trabajo pendiente. La viabilidad de los hitos sigue pendiente de revisión conjunta; la disponibilidad real se revisará periódicamente.

## 4. Histórico de trabajo realizado y evidencias

**Estado:** RECONSTRUCCIÓN HISTÓRICA PENDIENTE.

El histórico completo desde el inicio del proyecto se investigará posteriormente, contrastando las conversaciones del proyecto con el historial completo de Git y las demás fuentes disponibles. Esta revisión solo conserva los hitos recogidos en la situación de partida y señala sus evidencias actuales; no reconstruye fechas de ejecución ni incorpora tareas nuevas como realizadas.

| Fecha o periodo | Fase o ámbito | Hito o resultado | Evidencia identificada | Estado de verificación |
| ---------------- | -------------- | ---------------- | ---------------------- | ---------------------- |
| Fecha indicada en el [calendario académico](#2-calendario-académico) | Entrega académica | Primera entrega parcial realizada | Declaración del alumno recogida en el apartado 2 | COMUNICADO POR EL ALUMNO; cotejo de la entrega pendiente |
| Al corte documental de referencia | Definición funcional | Contexto y alcance, actores y permisos, RFTP con doce requisitos y veintinueve casos de uso con diagramas UML consolidados | [Contexto](01_contexto_y_alcance.md), [actores](02_actores_y_permisos.md), [RFTP](03_requisitos_rftp.md) y [casos de uso](04_casos_de_uso.md) | ACREDITADO DOCUMENTALMENTE; cronología de elaboración pendiente |
| Al corte documental de referencia | Modelo de datos | Diseño conceptual, lógico-relacional y físico cerrado y revisado; 23 tablas, 206 columnas y 51 relaciones documentadas | [Modelo de datos y diagramas](05_modelo_de_datos.md) | ACREDITADO DOCUMENTALMENTE; cronología de elaboración pendiente |
| Al corte documental de referencia | Arquitectura técnica | Diseño documental cerrado y revisado, AT-01–AT-21 confirmadas y diagramas UML de componentes y despliegue | [Arquitectura y diagramas](06_arquitectura.md) | ACREDITADO DOCUMENTALMENTE; cronología de elaboración pendiente |

El corte documental es la fecha de referencia de este documento; no se atribuye a esa fecha la ejecución de todos los trabajos anteriores. Los archivos citados acreditan la existencia y el estado de los diseños, no horas de dedicación, implementación ni pruebas ejecutadas. Los periodos todavía no investigados permanecen pendientes de reconstrucción.

Cada entrada que se incorpore deberá identificar fecha o periodo, ámbito, resultado, fuente localizable y estado de verificación. Los datos comunicados pendientes de cotejo se distinguirán de los hechos acreditados.

## 5. Dedicación histórica acreditada y datos no determinados

Se distinguirán los siguientes conceptos:

- **Hecho acreditado:** existe evidencia suficiente de que un hito ocurrió, sin que ello determine su duración.
- **Dedicación acreditada:** existe un registro o declaración explícita de horas que permite justificar su duración, con su fuente identificada.
- **Dedicación no determinada:** se conoce el resultado, pero no se dispone de una duración fiable.

**Estado actual:** DEDICACIÓN HISTÓRICA NO DETERMINADA. Este documento no contiene todavía registros o declaraciones explícitas de horas reales. Los resultados del apartado 4 no permiten asignarles duraciones ni un total acumulado; la ausencia de datos no equivale a cero horas.

Cuando exista evidencia, se registrarán la fecha o periodo, el ámbito o hito relacionado, las horas acreditadas, el registro o declaración que las respalda y su estado de verificación. Los datos sin respaldo suficiente conservarán la indicación de no determinados.

No se deducirán horas a partir de diferencias horarias entre commits, cantidad de mensajes o tamaño de documentos. Las estimaciones retrospectivas, si llegaran a recogerse, se identificarán como tales y no como horas acreditadas ni planificación previa. La capacidad prevista del apartado 3 permanece separada de este registro.

## 6. Planificación de referencia desde el 29/10/2026

### 6.1. Línea base y situación de partida

Las previsiones de calendario, capacidad y objetivos internos de los apartados 2, 3 y 7 constituyen la línea base provisional del 29/10/2026. Las futuras revisiones se registrarán como nuevos puntos de control en el apartado 8, identificando las diferencias y su justificación, sin sobrescribir retrospectivamente esta referencia.

El diseño documental funcional, de datos y de arquitectura está consolidado según las evidencias del apartado 4. La implementación no está iniciada a la fecha de referencia; tampoco se presentan pruebas de aplicación ni recursos desplegados como verificados.

Según la situación de partida comunicada, existe una copia de trabajo de la memoria pendiente de actualizar con los diseños de datos y arquitectura completados. La entrega académica anterior se recoge en el apartado 2 y su estado de cotejo, en el 4.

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

El siguiente trabajo previsto es diseñar y documentar la navegación y las interfaces. El número 07 queda reservado para ese documento, todavía no creado. Después se concretarán los contratos esenciales de API, se revisará esta planificación provisional y se preparará el primer incremento de implementación.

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

Las fechas intermedias son objetivos internos propuestos, sujetos a revisión. No son compromisos académicos adicionales. El estado **PENDIENTE** indica que el hito no está completado; no confirma la viabilidad ni convierte su fecha objetivo en definitiva.

### 7.2. Riesgos identificados

**Alcance funcional:** doce requisitos principales y veintinueve casos de uso, con reglas de negocio interdependientes.

**Capacidad temporal:** variaciones respecto a la dedicación prevista pueden reducir el margen disponible para completar, comprobar y documentar el trabajo pendiente.

**Complejidad técnica:** integridad relacional, autenticación, autorización, créditos, reservas y operaciones concurrentes.

**Infraestructura:** configuración y verificación real de los servicios previstos de alojamiento, PostgreSQL y almacenamiento de archivos.

**Documentación:** riesgo de dedicar demasiado tiempo a especificaciones previas y reducir el margen de implementación.

Las prioridades se revisarán cuando los resultados reales demuestren que alguna previsión no es alcanzable.

### 7.3. Tratamiento de desviaciones

Cada desviación identificará la previsión de referencia, el resultado acreditado, la diferencia observable y su causa cuando se conozca. Si faltan fechas o duraciones fiables, se indicará que la diferencia no está determinada, sin inventar datos.

Las decisiones de reorganización se registrarán en el punto de control correspondiente. Los ajustes de planificación no modificarán por sí solos requisitos, permisos, modelo de datos ni decisiones técnicas confirmadas.

## 8. Registro cronológico de puntos de control

**Estado:** ESTRUCTURA PREPARADA — SIN PUNTOS DE CONTROL REGISTRADOS.

**SEGUIMIENTO ACTIVO** indica que este documento se mantendrá actualizado; no acredita una reconstrucción histórica ni registros de horas o resultados todavía inexistentes.

Cada control se añadirá como una nueva subsección, identificada por su fecha real y ordenada cronológicamente. Incluirá:

- Fecha del control y referencia del último commit efectivamente revisado.
- Trabajo completado desde el control anterior, con referencias a las evidencias del apartado 4 y al RFTP cuando corresponda; en el primer control, periodo examinado.
- Estado de documentación, implementación y pruebas, diferenciando lo previsto, elaborado, implementado y ejecutado con evidencia.
- Horas reales acreditadas y su fuente según el apartado 5; si no existen datos fiables, dedicación no determinada.
- Diferencias respecto a la línea base o a la revisión anterior.
- Riesgos, problemas o bloqueos detectados.
- Decisiones de reorganización y justificación.
- Próximo objetivo y fecha propuesta.

Los controles anteriores se conservarán. Las correcciones posteriores identificarán el control afectado, la fecha y el motivo, sin borrar la información de partida. No se rellenarán controles ficticios ni se atribuirán resultados a fechas sin evidencia.

## 9. Cierre y valoración final

Al finalizar el TFG se incorporarán:

- Horas reales y desviaciones respecto a las estimaciones.
- Fechas reales de los hitos.
- Resultados de las pruebas y del despliegue.
- Incidencias y cambios relevantes de planificación.
- Valoración final del cumplimiento de los objetivos.

El documento permanecerá en el repositorio como registro de planificación y seguimiento del proyecto.
