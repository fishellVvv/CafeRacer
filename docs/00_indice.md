# 00 · Índice de documentación

Este documento actúa como punto de entrada a la documentación estable de CafeRacer.

Su objetivo es facilitar la localización de la información, indicar el estado de cada documento y mostrar la relación general entre las distintas fases de definición, diseño, implementación y validación del proyecto.

La documentación contenida en `docs/` constituye la referencia interna estable del proyecto y sirve como base para el desarrollo y para la elaboración progresiva de la memoria académica del TFG.

---

## 1. Documentación actual

| Documento                                              | Contenido principal                                                                 | Estado        |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- | ------------- |
| [`01_contexto_y_alcance.md`](01_contexto_y_alcance.md) | Contexto del proyecto, objetivos, alcance funcional, límites y ampliaciones futuras | Estable       |
| [`02_actores_y_permisos.md`](02_actores_y_permisos.md) | Actores funcionales, roles, permisos y restricciones de acceso                      | Estable       |
| [`03_requisitos_rftp.md`](03_requisitos_rftp.md)       | Requisitos, funciones, tareas y pruebas previstas, con trazabilidad RFTP            | Estable       |
| [`04_casos_de_uso.md`](04_casos_de_uso.md)             | Inventario y especificación de casos de uso y diagramas UML asociados               | Estable       |
| [`05_modelo_de_datos.md`](05_modelo_de_datos.md)       | Modelo conceptual, lógico y relacional de los datos de CafeRacer                    | Conceptual y lógico revisados; físico documentado, pendiente de validar |

---

## 2. Diagramas y recursos técnicos

Los diagramas editables y sus exportaciones se almacenan en:

[`docs/diagrams/`](diagrams/)

Actualmente se dispone de:

- diagramas UML de casos de uso
- [diagrama E/R conceptual](diagrams/data-model/conceptual-er.svg) y [fuente editable](diagrams/data-model/conceptual-er.drawio)
- [diagrama lógico-relacional](diagrams/data-model/database-schema.svg) y [fuente editable](diagrams/data-model/database-schema.drawio)
- fuentes editables en Draw.io y exportaciones SVG destinadas a documentación y memoria

Cada nuevo conjunto de diagramas deberá conservar, siempre que sea posible:

1. una fuente editable
2. una exportación adecuada para Markdown
3. una versión reutilizable en la memoria académica

---

## 3. Relación entre documentos

La documentación se desarrolla de forma progresiva y relacionada.

El flujo principal actual es: **Contexto y alcance → Actores y permisos → RFTP → Casos de uso → Modelo de datos**

Cada documento debe apoyarse en las decisiones ya consolidadas en los anteriores sin duplicarlas innecesariamente.

Cuando una decisión posterior obligue a modificar documentación previa, deberán actualizarse los documentos afectados para mantener la coherencia y la trazabilidad del proyecto.

---

## 4. Trazabilidad

La trazabilidad principal de CafeRacer seguirá la cadena: **Requisito → Función → Tarea → Prueba → Código → Commit**

Cuando proceda, también se mantendrán las relaciones entre:

- requisitos y actores
- requisitos y casos de uso
- casos de uso y entidades
- entidades y modelo de datos
- funcionalidades e interfaces
- reglas de negocio y pruebas
- implementación y commits

---

## 5. Estado general

La definición funcional de CafeRacer se encuentra actualmente consolidada mediante los documentos de contexto, actores, RFTP y casos de uso.

Los modelos conceptual y lógico de datos están documentados y revisados. El diseño físico está en desarrollo, con cobertura documental de las 23 tablas y 206 columnas en cuatro bloques del apartado 5 del modelo de datos y 51 relaciones confirmadas. Las últimas decisiones de diseño están consolidadas y la documentación está preparada para iniciar la revisión formal de normalización hasta tercera forma normal, dependencias funcionales e integridad referencial. Esa revisión y las dependencias de arquitectura y despliegue, SQL, implementación y pruebas continúan pendientes.

La implementación de la aplicación todavía no ha comenzado.

Los documentos posteriores se incorporarán a este índice a medida que se definan y creen, evitando registrar como estable documentación que todavía no exista o no haya sido validada.
