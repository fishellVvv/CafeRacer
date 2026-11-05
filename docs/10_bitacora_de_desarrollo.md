# 10 · Bitácora de desarrollo

**Estado:** PREPARADA — SIN SESIONES DE IMPLEMENTACIÓN REGISTRADAS.

## 1. Finalidad y alcance

La bitácora recoge cronológicamente el trabajo de implementación efectivamente realizado, las concreciones técnicas, las incidencias, las verificaciones y los resultados relevantes de los incrementos de CafeRacer. Permite reconstruir el desarrollo mediante referencias a entregables y evidencias, sin convertirse en un diario personal ni recoger rutinas, circunstancias privadas o información ajena al proyecto.

Su función se diferencia de las siguientes fuentes:

- [Planificación y evaluación del esfuerzo](08_planificacion_y_seguimiento.md): define fases, incrementos, estimaciones y seguimiento agregado; la bitácora aporta evidencias de ejecución sin reproducir la planificación.
- [RFTP](03_requisitos_rftp.md) y [casos de uso](04_casos_de_uso.md): definen requisitos, funciones, tareas, pruebas previstas y comportamiento funcional; la bitácora referencia sus identificadores y registra lo realizado, sin duplicar ni redefinir esas especificaciones.
- Memoria académica: sintetiza y justifica metodología, resultados y desviaciones; la bitácora proporciona evidencias técnicas para esa síntesis, sin sustituirla.

## 2. Criterios y formato del registro

Las entradas se incorporarán en orden cronológico e identificarán la fecha y el incremento correspondiente de la planificación, por ejemplo `I00.1`. Una sesión puede avanzar parcialmente un incremento; su registro no acredita por sí solo su finalización ni la cobertura completa de un requisito o caso de uso.

- Registrar únicamente trabajo realizado e información comprobable. Los campos sin información relevante podrán omitirse; la ausencia de dedicación registrada no equivale a cero horas.
- Mantener la cadena **Requisito → Función → Tarea → Prueba → Código → Commit**, utilizando identificadores existentes cuando sean aplicables. La preparación técnica podrá atribuirse a una actividad transversal sin inventar requisitos o pruebas.
- Incorporar dedicación real solo cuando se conozca y pueda acreditarse, indicando su atribución por requisito o actividad transversal. Las horas estimadas del documento 08 nunca se trasladarán como horas reales; una misma hora no se contabilizará varias veces al relacionar varios requisitos o sesiones.
- Distinguir pruebas previstas, no ejecutadas y realmente ejecutadas. Para estas últimas, indicar el comando o método, resultado y evidencia localizable; una comprobación documental no acredita pruebas de aplicación.
- Distinguir cambios locales de cambios versionados. Añadir hashes de commits únicamente cuando existan y precisar qué trabajo respaldan; Git no mide la dedicación real.
- Referenciar archivos, decisiones e incidencias relevantes de forma concisa. Las concreciones respetarán la documentación estable; cualquier cambio de una decisión confirmada se consultará antes de adoptarlo y se reflejará en los documentos afectados.

**Plantilla sin cumplimentar:** copiar para cada sesión y conservar únicamente los campos aplicables. Los marcadores siguientes no representan una sesión real.

```markdown
### [AAAA-MM-DD] · [Incremento]

- **Objetivo de la sesión:** [objetivo acotado].
- **Trabajo efectivamente realizado:** [actuaciones y alcance completado].
- **Trazabilidad:** [identificadores R/F/T/P y CU existentes, cuando proceda].
- **Dedicación real registrada:** [horas acreditadas y atribución por requisito o actividad transversal, sin duplicidades].
- **Decisiones técnicas e incidencias:** [concreciones, problemas y referencias documentales].
- **Pruebas realizadas, resultados y evidencias:** [comando o método, resultado y ubicación de la evidencia; separar las pruebas pendientes].
- **Archivos o componentes afectados:** [rutas o componentes y estado local o versionado].
- **Commits asociados:** [hashes existentes y trabajo que respaldan].
- **Estado alcanzado:** [resultado parcial o completo, límites y pendientes].
- **Siguiente paso:** [continuación del incremento según sus dependencias].
```

## 3. Registro cronológico de sesiones

No hay sesiones de implementación registradas. Este apartado queda preparado para incorporar las entradas cuando exista trabajo efectivamente realizado, utilizando la plantilla del apartado 2.
