# 00 · Índice de documentación

Este documento actúa como punto de entrada a la documentación estable de CafeRacer.

Su objetivo es facilitar la localización de la información, indicar el estado de cada documento y mostrar la relación general entre las distintas fases de definición, diseño, implementación y validación del proyecto.

La documentación contenida en `docs/` constituye la referencia interna estable del proyecto y sirve como base para el desarrollo y para la elaboración progresiva de la memoria académica del TFG.

---

## 1. Documentación actual

| Documento                                                                | Contenido principal                                                                          | Estado                                                                                                 |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [`01_contexto_y_alcance.md`](01_contexto_y_alcance.md)                   | Contexto del proyecto, objetivos, alcance funcional, límites y ampliaciones futuras          | Estable                                                                                                |
| [`02_actores_y_permisos.md`](02_actores_y_permisos.md)                   | Actores funcionales, roles, permisos y restricciones de acceso                               | Estable                                                                                                |
| [`03_requisitos_rftp.md`](03_requisitos_rftp.md)                         | Requisitos, funciones, tareas y pruebas previstas, con trazabilidad RFTP                     | Estable                                                                                                |
| [`04_casos_de_uso.md`](04_casos_de_uso.md)                               | Inventario y especificación de casos de uso y diagramas UML asociados                        | Estable                                                                                                |
| [`05_modelo_de_datos.md`](05_modelo_de_datos.md)                         | Modelos conceptual, lógico-relacional y físico; revisión de normalización e integridad       | Diseño cerrado; esquema y permisos locales aplicados; servicios pendientes                             |
| [`06_arquitectura.md`](06_arquitectura.md)                               | Arquitectura técnica, AT-01–AT-21 y diagramas UML de componentes y despliegue                | Diseño cerrado; I00.1 e I00.2 publicados; infraestructura parcial de I00.3 verificada                  |
| [`07_navegacion_e_interfaces.md`](07_navegacion_e_interfaces.md)         | Inventario y diseño general de navegación, interfaces y accesibilidad                        | Diseño previo aprobado; rutas técnicas iniciales probadas; interfaces funcionales pendientes           |
| [`08_planificacion_y_seguimiento.md`](08_planificacion_y_seguimiento.md) | Fases, esfuerzo estimado, dependencias, prioridades y evaluación del proyecto                | Planificación inicial provisional; seguimiento activo                                                  |
| [`09_contratos_api.md`](09_contratos_api.md)                             | Índice de contratos API, seguimiento y decisiones; desarrollo por bloques en `api/`          | API-B01–API-B12 definidos; API-B13 cerrado documentalmente                                             |
| [`10_bitacora_de_desarrollo.md`](10_bitacora_de_desarrollo.md)           | Ejecución de incrementos, concreciones técnicas y evidencias del desarrollo                  | Activa; I00.1 e I00.2 publicados; I00.3 parcial; dedicación real pendiente                             |
| [`11_entorno_local.md`](11_entorno_local.md)                             | Reproducción PostgreSQL local, conexiones privadas, migraciones, permisos y datos mínimos    | Recorrido integral ejecutado desde base vacía; creación administrativa previa manual; cierre pendiente |

### Archivos de bloques API

Los bloques con contenido definido se distribuyen en los siguientes archivos. API-B01–API-B12 conservan el estado DEFINIDO DOCUMENTALMENTE; API-B12 tiene sus cuatro apartados definidos. API-B13 dispone de un informe transversal de revisión y cierre, separado de los contratos funcionales. Implementación y pruebas pendientes.

- [API-B01 · Convenciones generales y consulta pública de establecimientos](api/b01_convenciones_generales_y_consulta_publica.md)
- [API-B02 · Usuarios, autenticación y seguridad](api/b02_usuarios_autenticacion_y_seguridad.md)
- [API-B03 · Membresías](api/b03_membresias.md)
- [API-B04 · Sistema de créditos](api/b04_sistema_de_creditos.md)
- [API-B05 · Gestión y localización de establecimientos](api/b05_gestion_y_localizacion_de_establecimientos.md)
- [API-B06 · Rutas y archivos GPX](api/b06_rutas_y_archivos_gpx.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos y [revisión integral](api/b06_rutas_y_archivos_gpx.md#resultado-de-la-revisión-integral-de-api-b06)
- [API-B07 · Eventos y salidas organizadas](api/b07_eventos_y_salidas_organizadas.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos y [revisión integral](api/b07_eventos_y_salidas_organizadas.md#resultado-de-la-revisión-integral-de-api-b07)
- [API-B08 · Aparcamiento](api/b08_aparcamiento.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos y [revisión integral](api/b08_aparcamiento.md#resultado-de-la-revisión-integral-de-api-b08)
- [API-B09 · Sistema de reservas](api/b09_reservas.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos y [revisión integral](api/b09_reservas.md#resultado-de-la-revisión-integral-de-api-b09)
- [API-B10 · Merchandising](api/b10_merchandising.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos y [revisión integral](api/b10_merchandising.md#resultado-de-la-revisión-integral-de-api-b10)
- [API-B11 · Archivos e imágenes](api/b11_archivos_e_imagenes.md): DEFINIDO DOCUMENTALMENTE; seis apartados definidos y [revisión integral](api/b11_archivos_e_imagenes.md#resultado-de-la-revisión-integral-de-api-b11)
- [API-B12 · Trazabilidad y consultas de resumen](api/b12_trazabilidad_y_resumenes.md): DEFINIDO DOCUMENTALMENTE; cuatro apartados definidos y [revisión del bloque](api/b12_trazabilidad_y_resumenes.md#resultado-de-la-revisión-integral-de-api-b12)
- [API-B13 · Revisión y cierre documental](api/b13_revision_y_cierre.md): informe transversal; REVISADO Y CERRADO DOCUMENTALMENTE

---

## 2. Diagramas y recursos técnicos

Los diagramas editables y sus exportaciones se almacenan en:

[`docs/diagrams/`](diagrams/)

Actualmente se dispone de:

- diagramas UML de casos de uso
- [diagrama E/R conceptual](diagrams/data-model/conceptual-er.svg) y [fuente editable](diagrams/data-model/conceptual-er.drawio)
- [diagrama lógico-relacional](diagrams/data-model/database-schema.svg) y [fuente editable](diagrams/data-model/database-schema.drawio)
- [diagrama UML de componentes](diagrams/architecture/components.svg) y [fuente editable](diagrams/architecture/components.drawio)
- [diagrama UML de despliegue y comunicaciones](diagrams/architecture/deployment.svg) y [fuente editable](diagrams/architecture/deployment.drawio)
- [mapa general de navegación](diagrams/navigation/general.svg), [mapa de gestión y administración](diagrams/navigation/management.svg) y [fuente editable de dos páginas](diagrams/navigation/navigation.drawio)
- [Diagrama de Gantt del proyecto](diagrams/planning/gantt.svg) y [fuente editable](diagrams/planning/gantt.drawio): escala mensual orientativa y estimaciones de esfuerzo
- fuentes editables en Draw.io y exportaciones SVG destinadas a documentación y memoria
- [fuente editable Figma](../design/figma/CafeRacer.fig), [12 maquetas de escritorio](../design/interfaces/desktop/) y [cuatro adaptaciones móviles](../design/interfaces/mobile/), relacionadas con IF y familias en [11.2 de navegación e interfaces](07_navegacion_e_interfaces.md#112-diseño-visual-de-interfaces-representativas); biblioteca Figma de 41 componentes y variantes

Cada nuevo conjunto de diagramas deberá conservar, siempre que sea posible:

1. una fuente editable
2. una exportación adecuada para Markdown
3. una versión reutilizable en la memoria académica

---

## 3. Relación entre documentos

La documentación se desarrolla de forma progresiva y relacionada.

El flujo principal actual es: **Contexto y alcance → Actores y permisos → RFTP → Casos de uso → Modelo de datos → Arquitectura técnica → Navegación e interfaces → Contratos de API (API-B01–API-B12 definidos documentalmente; API-B13 cerrado documentalmente)**

Cada documento debe apoyarse en las decisiones ya consolidadas en los anteriores sin duplicarlas innecesariamente.

La [planificación y evaluación del esfuerzo](08_planificacion_y_seguimiento.md) organiza fases, bloques, dependencias y prioridades, con estimaciones agregadas y referencias a entregables. Distingue el esfuerzo estimado de la dedicación real acreditada y permite analizar resultados, desviaciones y presupuesto por requisito. Las fechas académicas oficiales se recogen por separado; la planificación evita cronologías internas innecesarias y mantiene comparables las estimaciones de referencia y los resultados.

La [bitácora de desarrollo](10_bitacora_de_desarrollo.md) recoge la ejecución de los incrementos y sus evidencias, como apoyo al seguimiento agregado y a la memoria académica. Conserva la plantilla reutilizable e incorpora los registros agregados de I00.1, I00.2 y la preparación parcial de I00.3, sin reconstruir fechas de sesiones ni dedicación real pendientes de confirmar. El [procedimiento local](11_entorno_local.md) reúne los comandos de reproducción y los límites de su validación sin duplicar las decisiones del modelo y la arquitectura.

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

La fase de diseño documental del modelo de datos está cerrada. Se conservan las 23 tablas, 206 columnas, 51 relaciones confirmadas y decisiones D01–D08.

| Ámbito                                                                                      | Estado                                                                                                                                        |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Modelo conceptual                                                                           | Documentado y revisado                                                                                                                        |
| Modelo lógico-relacional                                                                    | Documentado y revisado                                                                                                                        |
| Diseño físico                                                                               | Especificación documental de las 23 tablas completada y revisada                                                                              |
| Normalización y dependencias funcionales                                                    | Revisión formal documentada en 4.5, con excepción controlada a 3FN en `membership_requests`; no se declara 3FN estricta para todas las tablas |
| Integridad                                                                                  | Mecanismos previstos revisados documentalmente en 6; F01, F02 y R01 incorporados                                                              |
| Implementación PostgreSQL, DDL y migraciones                                                | Pendientes                                                                                                                                    |
| Pruebas ejecutables de restricciones, integridad, transacciones, concurrencia y rendimiento | Pendientes                                                                                                                                    |

Las elecciones generales de backend, acceso a PostgreSQL, seguridad, almacenamiento y despliegue quedan concretadas en arquitectura. Las configuraciones, materialización y verificaciones pendientes se asignan por fase en 5.6 del modelo de datos y en el apartado 12 de arquitectura. El cierre documental no acredita una base de datos implementada, validada en PostgreSQL o probada.

El [diseño documental de arquitectura](06_arquitectura.md) está cerrado y revisado: conserva AT-01–AT-21 confirmadas y los diagramas de componentes y despliegue elaborados y revisados documentalmente. Su apartado 3.8 recoge la preparación técnica local de I00.1; los detalles restantes de diseño, configuración, implementación, pruebas y comprobación de infraestructura permanecen pendientes según su apartado 12.

La fase de [navegación e interfaces](07_navegacion_e_interfaces.md) conserva CU-01–CU-29 y amplía el inventario a IF-01–IF-34 con dos vistas de resumen de información existente. N-01–N-05 mantienen el diseño funcional y técnico de navegación, con identificadores numéricos basados en PK `BIGINT`. P-03 revisa expresamente N-03, N-04, L-04 y L-05: `/gestion` lleva al gestor asignado a `/gestion/establecimientos/:establecimientoId` (IF-33), el administrador selecciona establecimiento para ese mismo dashboard local y `/admin` muestra IF-34. `informacion` conserva la edición operativa y `/admin/establecimientos`, la administración estructural. Se mantienen los permisos, las interfaces locales compartidas, la consulta común de reservas y participantes y la autorización efectiva del backend.

Los dos mapas están elaborados y publicados, con fuente Draw.io de dos páginas y SVG regenerados. Se han revisado los contenidos visibles de ambos, retirado los textos externos al esquema y armonizado los rellenos pastel con los diagramas consolidados, conservando su reparto semántico y los colores de texto, bordes y conectores. Ambos reflejan las entradas IF-33 e IF-34 de P-03 y cuentan con comprobaciones técnicas de XML, editabilidad, correspondencia de exportaciones y renderizado. La exportación de gestión incorpora la última revisión del autor de tamaños y posiciones, comprobada contra la fuente editable actual. Ambos mapas, en su composición y contenido actuales, han sido revisados y aprobados definitivamente por el autor del TFG el 01/11/2026; esta aprobación no acredita navegación implementada ni pruebas ejecutadas.

Los apartados 5 y 6 documentan REC-01–REC-10 y L-01–L-06, con recorridos y layouts actualizados para los dashboards. Los apartados 7 y 8 desarrollan V-01–V-05 y P-01–P-04: identidad de garaje urbano contemporáneo, paleta marino/pizarra y crema con acento teja, tema oscuro sin selector, tipografías y variables del diseño Figma y biblioteca de componentes; ocho familias de pantallas aceptadas como base, fichas públicas compartidas, dos dashboards sencillos y filtro de tipo de Agenda. Se reutilizan requisitos, datos y operaciones existentes, sin nuevas funciones de negocio.

Los apartados 9 y 10 definen RD-01, AC-01 y EI-01: adaptación mobile-first sin pérdida de funciones autorizadas, WCAG 2.2 AA como objetivo, comprobaciones de accesibilidad y responsive previstas y tratamiento común de carga, actualización, vacíos, validación, operaciones y acceso protegido. Incluyen confirmaciones selectivas y recuperación segura ante resultados inciertos, manteniendo la autorización y consistencia en el backend. Estos bloques quedan definidos documentalmente, sin acreditar conformidad ni pruebas ejecutadas.

El cierre documental del 01/11/2026 incorpora 12 maquetas de escritorio y cuatro adaptaciones móviles de 12 interfaces distintas, seleccionadas para representar las ocho familias; el inventario funcional conserva IF-01–IF-34. Se dispone de fuente `.fig`, 16 WebP y biblioteca de 41 componentes reutilizables, comprobada mediante el conector de Figma. La [selección y escalas tipográficas de escritorio y móvil](07_navegacion_e_interfaces.md#742-selección-aprobada-para-implementación), las [concreciones de controles y estados](07_navegacion_e_interfaces.md#78-concreciones-aprobadas-para-controles-y-estados) y el [estilo y escala de iconografía](07_navegacion_e_interfaces.md#79-iconografía) están aprobados documentalmente, diferenciados de las referencias históricas de las maquetas; su incorporación a CSS y componentes sigue pendiente. Permanecen pendientes contraste, legibilidad y estabilidad visual en navegador, implementación y comprobación responsive, adopción concreta de la biblioteca de iconos propuesta y recursos gráficos definitivos, materialización de estados e interacciones, breakpoints y rutas secundarias todavía no cerradas. También quedan pendientes implementación y pruebas funcionales, de seguridad, responsive y de accesibilidad y las demás concreciones técnicas abiertas, incluida la implementación y verificación del tratamiento JavaScript de identificadores `BIGINT` conforme a API-05/API-19. Los contratos de API, errores y recuperación de operaciones están definidos en el documento 09 y preceden a la implementación afectada. El diseño previo queda cerrado; estas concreciones corresponden a implementación y pruebas.

I00.1 e I00.2 están implementados y publicados en `main` mediante `3279a0b8` y `8e2d2f20`, según la [planificación y seguimiento](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación). I00.3 dispone de infraestructura técnica de navegación, proveedores y pruebas iniciales preparada para revisión, sin commit; su segunda unidad lógica, base visual y componentes, permanece pendiente y el incremento no está cerrado. Las funcionalidades de negocio, los servicios remotos y el despliegue siguen pendientes. La planificación inicial se conserva y su seguimiento permanece activo. El diseño previo de navegación e interfaces está cerrado y aprobado; su cierre documental no acredita implementación, infraestructura ni pruebas ejecutadas. IF-05 conserva la descarga GPX con orientación mediante popup para usuarios sin autorización y comprobación efectiva de cuenta y membresía activas en el backend; sus enlaces de mapas y GPS son salidas externas, sin navegación GPS ofrecida por CafeRacer.

La fase de [contratos de API](09_contratos_api.md), iniciada documentalmente el 01/11/2026, se organiza mediante un [mapa de 13 bloques temáticos](09_contratos_api.md#42-mapa-general-de-bloques). API-B01 y sus [siete apartados](09_contratos_api.md#43-seguimiento-interno-de-api-b01) conservan el estado DEFINIDO DOCUMENTALMENTE tras la [revisión integral del 02/11/2026](api/b01_convenciones_generales_y_consulta_publica.md#revisión-integral-y-cierre-documental-de-api-b01). Se mantienen API-01–API-48 y el alcance parcial de R05F02, CU-01 e IF-02/IF-03 del primer incremento, con sus ejemplos HTTP ilustrativos, matriz de cobertura prevista y criterios de aceptación y cierre.

El documento reúne API-01–API-290 confirmadas. API-B02 y sus [ocho apartados](09_contratos_api.md#44-seguimiento-interno-de-api-b02) conservan el estado DEFINIDO DOCUMENTALMENTE tras la [revisión integral del 02/11/2026](api/b02_usuarios_autenticacion_y_seguridad.md#resultado-de-la-revisión-integral-de-api-b02). Se mantienen las decisiones API-01–API-93, incluidos los 25 ejemplos HTTP ilustrativos, la matriz de 34 filas con cobertura prevista y los escenarios de verificación de B02. Las comprobaciones documentales no acreditan respuestas ejecutadas ni pruebas de aplicación superadas.

API-75 fija 14 días de inactividad máxima y 30 días de duración absoluta desde la autenticación, con persistencia al reabrir el navegador mientras la sesión siga válida. La coordinación de plazos, la actividad real, la invalidación compartida, la recuperación, la limitación de solicitudes y las cabeceras y protección de datos requieren configuración, implementación y verificación. La desactivación conserva los efectos transaccionales completos sobre reservas futuras, créditos y trazabilidad, con dependencias documentales en API-B04, API-B09 y API-B12.

API-87 confirma la protección frente a la pérdida de todos los administradores generales activos, integrada en permisos, tareas existentes del RFTP, CU-24 e IF-27. Prohíbe la desactivación propia y la retirada o sustitución propia del rol general; exige otro administrador activo para esas actuaciones y conserva al menos uno activo incluso ante concurrencia. El rechazo es transaccional y no afecta a los procedimientos personales autorizados. La preparación inicial segura del primer administrador y el mecanismo técnico requieren concreción y verificación; el registro público no asigna roles.

API-B03 y sus [siete apartados](09_contratos_api.md#45-seguimiento-interno-de-api-b03) quedan DEFINIDOS DOCUMENTALMENTE tras la [revisión integral del 02/11/2026](api/b03_membresias.md#resultado-de-la-revisión-integral-de-api-b03), conservando API-88–API-121 sin decisiones adicionales. API-94–API-100 concretan el recurso de solicitudes, las condiciones informativas, POST de creación, PATCH de modificación o nueva aceptación, PendingMembershipRequest y el control de errores y concurrencia. La consulta informativa sigue sin crear versiones persistidas, aceptar condiciones ni confirmar membresías o conceder beneficios. API-101–API-107 definen el listado y la confirmación administrativa, con aceptación vigente y efectos coordinados. API-108–API-114 concretan la representación de membresía y periodos, su vigencia, renovaciones y caducidad. API-115–API-121 concretan integridad, concurrencia, asignación acumulada de créditos y atomicidad con auditoría, conservando pendiente la validación del orden global de bloqueos y de los reintentos. API-B03.7 incorpora 18 ejemplos HTTP ilustrativos de las siete operaciones, una matriz de trazabilidad y 22 escenarios previstos, sin acreditar respuestas ejecutadas ni pruebas superadas. Se conservan las tarifas, las cardinalidades y los periodos del modelo; API-B04 está DEFINIDO DOCUMENTALMENTE; API-B06 y API-B07 conservan su cierre y API-B13 recoge el cierre transversal.

La solicitud inicial incluye aceptación expresa y las nuevas aceptaciones conservan su identificador. El cambio de mes exige nueva aceptación; también la expiración durante una renovación pendiente cuando cambian las condiciones económicas o el periodo ofrecidos y aceptados, incluso dentro del mismo mes. Esta concreción se integra de forma puntual en `01`, R03 y CU-09/CU-25. Se mantiene la diferencia con la reducción ordinaria de días facturables por confirmar más tarde dentro del mismo mes, que no exige por sí sola nueva aceptación.

API-B04 incorpora API-122–API-144 y queda DEFINIDO DOCUMENTALMENTE junto con sus [seis apartados](09_contratos_api.md#46-seguimiento-interno-de-api-b04), tras la [revisión integral del 02/11/2026](api/b04_sistema_de_creditos.md#resultado-de-la-revisión-integral-de-api-b04). Incluye 27 ejemplos HTTP ilustrativos, 14 relaciones de trazabilidad y 23 escenarios previstos, sin acreditar ejecución de contratos ni pruebas superadas. Se documentan consultas, ajustes y transferencias, incluida la identidad UUID v4 generada por el cliente, validada y reutilizada por el backend. El POST definitivo constituye la confirmación expresa del ajuste previamente revisado en interfaz. La transferencia recibe transferOperationId obligatorio en el cuerpo estricto; devuelve 201 al crear, 200 al reconocer la misma operación y 409 si el UUID se reutiliza con datos distintos. Su respuesta conserva el saldo promocional histórico del cargo, sin exponer el saldo personal del beneficiario. La actividad exigida al administrador se distingue de la posible desactivación del titular ajustado. API-136–API-144 concretan ejecución diaria con Vercel Cron Jobs, recuperación de asignaciones pendientes y efectos internos de consumos y devoluciones, además de integridad y auditoría. La ruta técnica protegida comparte la lógica transaccional del backend y mantiene pendientes configuración, cuotas, seguridad y pruebas de ejecución. El diseño de reservas y consultas de auditoría está definido en API-B09/API-B12; su revisión transversal se recoge en API-B13. API-B09 y API-B12 conservan las dependencias de reservas y auditoría funcional. La coordinación documentada requiere todavía validación del protocolo global, límites y esperas de reintentos e implementación y pruebas reales. Las condiciones de cálculo y la solicitud pendiente ya se concretan en API-95/API-99; no se amplía el historial de la membresía. Se mantienen las dependencias con API-B04 y AT-21. También siguen pendientes las concreciones técnicas generales, la biblioteca y parámetros de Argon2id, el dominio de las URI de problema de API-37, configuración, implementación y pruebas. La recuperación de contraseñas olvidadas continúa pendiente de decisión funcional. Las dependencias con créditos, reservas y trazabilidad conservan cobertura parcial hasta implementarse y probarse. La implementación y las pruebas funcionales de este bloque permanecen pendientes.

API-B05 y sus [seis apartados](09_contratos_api.md#47-seguimiento-interno-de-api-b05) quedan DEFINIDOS DOCUMENTALMENTE tras la [revisión integral del 03/11/2026](api/b05_gestion_y_localizacion_de_establecimientos.md#resultado-de-la-revisión-integral-de-api-b05), con API-145–API-161. Documentan administración de establecimientos y servicios, edición operativa del gestor asignado, cambios de estado y proximidad en React, con trazabilidad a R05F03–R05F06, CU-02/CU-16/CU-23 e IF-02/IF-03/IF-19/IF-26. API-157 amplía expresamente API-09: el resumen público incorpora latitude y longitude como números obligatorios; se actualizan los ejemplos y la herencia del detalle sin reescribir la revisión original de B01 del 02/11/2026. La proximidad reutiliza el listado público sin endpoint adicional, envío al backend ni persistencia de coordenadas del visitante. API-B01–API-B05 conservan sus cierres; API-B06 y API-B07 conservan su cierre y API-B13 recoge el cierre transversal. El catálogo de demostración, la materialización y validación transaccional conforme a AT-21, las imágenes en B11 y la implementación y pruebas continúan pendientes.

API-B06 y sus [seis apartados](09_contratos_api.md#48-seguimiento-interno-de-api-b06) quedan DEFINIDOS DOCUMENTALMENTE tras la [revisión integral del 03/11/2026](api/b06_rutas_y_archivos_gpx.md#resultado-de-la-revisión-integral-de-api-b06), con API-162–API-186. Se conservan las consultas públicas y la sustitución completa de puntos; API-173–API-186 completan la gestión local, administración central, publicación y transferencia irreversible, GPX protegido, integridad y trazabilidad. Las representaciones de gestión amplían las públicas con publicación, origen y responsabilidad vigente. La consulta local por origen mantiene visibles las rutas transferidas, sin devolver edición al gestor; las descargas ordinarias exigen cuenta y membresía activas y contexto autorizado, sin reserva previa; API-183 incorpora la revisión administrativa directa sin membresía aprobada en B13. Las dependencias de salidas están definidas documentalmente en API-B07; API-B09/API-B11/API-B12 conservan las de reservas, carga y legitimidad de archivos, entrega segura y consultas de auditoría. El cierre acredita coherencia documental, no implementación ni pruebas; configuración, despliegue y validación real de AT-21 siguen pendientes. La revisión de API-154 queda cerrada en B13, conservando su representación mínima.

API-B07 incorpora API-187–API-204 y sus [seis apartados](09_contratos_api.md#49-seguimiento-interno-de-api-b07), con [contratos, ejemplos HTTP compactos, matriz de trazabilidad y escenarios previstos](api/b07_eventos_y_salidas_organizadas.md). Cubre agenda pública, fichas históricas, modalidades y validación, gestión contextual de eventos y salidas, publicación, retirada, protección de confirmadas, reasignación administrativa y cancelación completa con reintegros históricos y auditoría única. El bloque y sus seis apartados quedan DEFINIDOS DOCUMENTALMENTE tras la revisión integral del 03/11/2026, con la elegibilidad de rutas aclarada en API-197. B13 recoge el cierre transversal. API-B09/API-B11/API-B12 y la validación de AT-21 mantienen sus dependencias; implementación, despliegue y pruebas siguen pendientes.

API-B08 incorpora API-205–API-222 y queda DEFINIDO DOCUMENTALMENTE junto con sus [seis apartados](09_contratos_api.md#410-seguimiento-interno-de-api-b08), tras la [revisión integral del 03/11/2026](api/b08_aparcamiento.md#resultado-de-la-revisión-integral-de-api-b08). Documenta disponibilidad privada sin membresía, selección por fecha local Europe/Madrid, representación común de nueve propiedades, creación directa sin publicación, gestión contextual, intervalos sin solapamiento, protección por confirmadas, reasignación administrativa y cancelación irreversible con reintegros históricos y auditoría única. Incluye ejemplos HTTP compactos, trazabilidad y escenarios previstos, sin acreditar ejecución de contratos ni pruebas superadas. Se conservan API-01–API-204 y los cierres anteriores. API-B13 recoge el cierre transversal; los contratos de reservas y consultas de trazabilidad están definidos en B09 y B12. Materialización de GiST/btree_gist y AT-21, implementación, despliegue y pruebas continúan pendientes.

API-B09 incorpora API-223–API-240 y queda DEFINIDO DOCUMENTALMENTE junto con sus [seis apartados](09_contratos_api.md#411-seguimiento-interno-de-api-b09), tras la [revisión integral del 03/11/2026](api/b09_reservas.md#resultado-de-la-revisión-integral-de-api-b09). Cubre confirmación de una plaza propia, acceso y membresía, aforo y créditos, consultas propias y administrativas paginadas, participante mínimo, autorización por establecimiento actual, conservación del histórico y cancelación individual y automática con reintegros únicos. Incluye ejemplos HTTP compactos, trazabilidad y escenarios previstos de límites temporales, privacidad, concurrencia y fallos; no acredita ejecución de contratos ni pruebas superadas. Se conservan API-01–API-222 y los cierres anteriores. API-B13 recoge el cierre transversal; las consultas de auditoría están definidas en B12; materialización de AT-21, implementación, despliegue y pruebas permanecen pendientes.

API-B10 incorpora API-241–API-258 y queda DEFINIDO DOCUMENTALMENTE con sus [seis apartados](09_contratos_api.md#412-seguimiento-interno-de-api-b10), tras la [revisión integral del 03/11/2026](api/b10_merchandising.md#resultado-de-la-revisión-integral-de-api-b10). Cubre catálogo y búsqueda públicos, fichas, precios decimales, borradores y administración global, publicación, retirada y protección de imágenes, con ejemplos, trazabilidad y escenarios previstos. Conserva API-01–API-240 y los cierres anteriores. B11/B12 definen gestión y entrega de archivos y consultas de auditoría; materialización de AT-21, implementación, despliegue y pruebas permanecen pendientes. El catálogo continúa siendo informativo, sin operaciones comerciales.

API-B11 incorpora API-259–API-276 y queda DEFINIDO DOCUMENTALMENTE con sus [seis apartados](09_contratos_api.md#413-seguimiento-interno-de-api-b11), tras la [revisión integral del 03/11/2026](api/b11_archivos_e_imagenes.md#resultado-de-la-revisión-integral-de-api-b11). Concreta carga privada, comprobantes, galerías, entrega contextual, sustitución y limpieza, con máximos de 4 MiB, vigencia de 60 minutos y margen mínimo de 24 horas. API-275 conserva el cuerpo GPX de B06 mediante la cabecera confirmada X-Association-Proof. Incluye ejemplos, trazabilidad y escenarios previstos, sin acreditar cargas ni pruebas ejecutadas. Se mantienen API-01–API-258 y los cierres anteriores. Configuración, materialización, implementación, despliegue y pruebas siguen pendientes.

API-B12 incorpora API-277–API-290 y queda DEFINIDO DOCUMENTALMENTE con sus [cuatro apartados](09_contratos_api.md#414-seguimiento-interno-de-api-b12). Concreta consultas de auditoría y los dashboards de IF-33/IF-34, con ejemplos, trazabilidad y escenarios previstos. La implementación, el despliegue y las pruebas siguen pendientes.

API-B13 registra las correcciones aprobadas de API-102/API-183/API-270, la conservación de API-154 y la revisión de referencias, sin nuevas decisiones numeradas ni endpoints. Queda REVISADO Y CERRADO DOCUMENTALMENTE tras las verificaciones posteriores a los cambios; implementación, infraestructura efectiva, despliegue y pruebas de aplicación permanecen pendientes.

Los documentos posteriores se incorporarán a este índice a medida que se definan y creen, evitando registrar como estable documentación que todavía no exista o no haya sido validada.
