# 07 · Navegación e interfaces

## Estado del documento

**Estado:** ESTRUCTURA INICIAL — DISEÑO DE NAVEGACIÓN E INTERFACES PENDIENTE.

Este documento define progresivamente la navegación, organización funcional, interfaces y sistema visual de CafeRacer.

Su objetivo es proporcionar una referencia estable para implementar el frontend y elaborar los apartados correspondientes de la memoria académica del TFG.

El contenido se completará por bloques, distinguiendo las decisiones confirmadas, las propuestas pendientes de aprobación y los aspectos todavía no diseñados.

La existencia de este documento no acredita interfaces implementadas, pruebas ejecutadas ni funcionalidades verificadas.

---

## 1. Objetivos, alcance y documentación de referencia

### 1.1. Objetivos del diseño

- Identificar las pantallas y vistas necesarias para cubrir los requisitos y casos de uso.
- Definir la organización de las áreas públicas y privadas.
- Establecer la jerarquía de navegación y las rutas del frontend.
- Documentar los principales recorridos de los actores.
- Determinar la estructura funcional y visual de las interfaces.
- Diseñar los componentes y layouts compartidos.
- Establecer una identidad visual coherente con CafeRacer.
- Definir el comportamiento responsive, accesible y los principales estados de interfaz.
- Preparar diagramas y representaciones reutilizables para la implementación y la memoria.

### 1.2. Documentación de referencia

[CONFIRMADO]

- [Contexto y alcance](01_contexto_y_alcance.md): alcance y reglas funcionales.
- [Actores y permisos](02_actores_y_permisos.md): actores, permisos y restricciones.
- [Requisitos RFTP](03_requisitos_rftp.md): doce requisitos R01–R12, funciones, tareas y pruebas previstas.
- [Casos de uso](04_casos_de_uso.md): inventario de 29 casos de uso y sus especificaciones.
- [Modelo de datos](05_modelo_de_datos.md): estructuras y relaciones que condicionan la información presentada; D01–D08 confirmadas.
- [Arquitectura técnica](06_arquitectura.md): decisiones técnicas AT-01–AT-21.
- [Planificación y seguimiento](08_planificacion_y_seguimiento.md): planificación e hitos.
- [AGENTS.md](../AGENTS.md): instrucciones operativas del repositorio.

También se tendrán presentes la plantilla oficial de la memoria y los criterios de evaluación del TFG.

### 1.3. Límites del documento

Este documento concretará las interfaces de las funcionalidades ya confirmadas. No redefinirá requisitos, permisos, reglas de negocio, entidades ni decisiones arquitectónicas.

Los contratos detallados de API, la implementación de componentes, la configuración técnica y las pruebas ejecutables se resolverán en sus fases correspondientes.

---

## 2. Condicionantes funcionales y técnicos

[CONFIRMADO]

### 2.1. Modelo de acceso

CafeRacer contempla cinco actores funcionales: visitante, usuario registrado, socio con membresía activa, gestor de establecimiento y administrador general.

La autorización dependerá del estado de la cuenta, de la membresía y del rol administrativo cuando corresponda. El rol de gestión será independiente de la membresía.

Las operaciones privadas y administrativas deberán respetar los permisos y ámbitos establecidos en `02_actores_y_permisos.md`.

El gestor solo podrá operar sobre su establecimiento asignado; el administrador general tendrá ámbito global, sujeto a las mismas restricciones funcionales de los recursos. Las operaciones sobre perfil, reservas y créditos propios respetarán la titularidad y la minimización de datos personales.

### 2.2. Alcance funcional

La aplicación incluirá los doce requisitos principales R01–R12.

La consulta pública abarcará información de la franquicia, establecimientos, rutas, eventos, salidas organizadas y merchandising.

Las funcionalidades privadas comprenderán perfil, membresías, créditos, reservas, descargas protegidas y gestión de recursos según los permisos del usuario.

No se contempla comercio electrónico completo, pagos online ni las ampliaciones excluidas expresamente del alcance inicial.

El diseño deberá conservar, entre otros, estos condicionantes ya documentados:

- Geolocalización pública previa autorización, con consulta manual disponible si no se concede; los servicios de cada establecimiento se integran en su ficha, sin páginas independientes por servicio (R05; CU-01 y CU-02).
- Solicitud y renovación de membresía sin pago real, con confirmación administrativa y nueva aceptación de condiciones cuando corresponda. La expiración conserva la cuenta, los créditos y las reservas exclusivas ya confirmadas (R03; CU-09 y CU-25).
- Reservas sujetas a acceso, membresía cuando proceda, plazo, capacidad y créditos; cancelaciones con sus límites temporales, devolución del consumo original y conservación del historial (R04 y R07–R10; CU-11–CU-14 y CU-21).
- Publicación oficial de rutas exclusiva del administrador, con transferencia permanente a gestión central desde la primera publicación, y descarga GPX protegida por membresía activa (R06; CU-15, CU-19 y CU-27).
- Merchandising informativo de gestión central y registro común de trazabilidad de solo lectura, reservado al administrador general (R11 y R12; CU-28 y CU-29).

Las reglas completas se mantienen en los documentos de referencia. La incorporación de recuperación de contraseña continúa pendiente de decisión conforme a R01F04; no se presupone una interfaz para ella.

### 2.3. Restricciones de arquitectura

Conforme a AT-01, AT-09 y AT-13–AT-15 de arquitectura:

- React SPA con JavaScript/JSX y Vite.
- React Router declarativo con `BrowserRouter` y posibilidad de rutas anidadas y layouts compartidos.
- Organización del frontend por funcionalidades.
- TanStack Query y `fetch` para datos del servidor.
- CSS Modules, CSS estándar y Design Tokens mediante propiedades personalizadas.
- Diseño responsive mediante capacidades nativas de CSS.
- Sesiones gestionadas por el backend.
- Autorización efectiva y validación obligatoria en el servidor.

React y la API utilizarán el mismo origen web. Las rutas del frontend permanecerán diferenciadas de `/api/*`, reservado para la API; el acceso directo y la recarga de rutas deberán respetar el fallback de la SPA, la API y los recursos estáticos, conforme a AT-13.

Se mantienen HTML semántico, buenas prácticas de accesibilidad y SEO básico compatible con CSR según AT-13. El tratamiento de validaciones y errores respetará AT-08; sus mensajes y presentación concretos siguen pendientes.

Las rutas funcionales, componentes y decisiones visuales concretas permanecen pendientes.

---

## 3. Inventario de interfaces y trazabilidad

[PENDIENTE DE DISEÑO]

Identificar las vistas necesarias y relacionarlas con los requisitos RFTP, casos de uso, actores y permisos.

La revisión comprenderá los cuatro grupos existentes:

- CU-01–CU-06: área pública.
- CU-07–CU-15: cuenta y servicios.
- CU-16–CU-22: gestión de establecimientos.
- CU-23–CU-29: administración general.

Distinguir pantallas independientes, secciones de una pantalla, formularios, diálogos y acciones que no requieran una vista propia.

Registrar la cobertura funcional sin crear pantallas innecesarias ni duplicar las especificaciones de `04`.

## 4. Áreas, rutas y mapa de navegación

[PENDIENTE DE DISEÑO]

Definir la organización de las áreas públicas, personales y administrativas.

Establecer la jerarquía de URLs, navegación entre vistas, rutas dinámicas, accesos protegidos y comportamiento ante rutas inexistentes.

Elaborar un diagrama esquemático de navegación coherente con React Router y con el inventario de interfaces aprobado.

## 5. Recorridos principales por actor

[PENDIENTE DE DISEÑO]

Documentar los recorridos necesarios para completar las interacciones principales de visitantes, usuarios registrados, socios, gestores y administradores.

Incluir las transiciones relacionadas con autenticación, membresías, reservas y restricciones de acceso cuando afecten a la experiencia de navegación.

Reutilizar las especificaciones existentes de los casos de uso sin reproducir íntegramente sus flujos.

## 6. Layouts y navegación compartida

[PENDIENTE DE DISEÑO]

Definir las estructuras compartidas de las áreas de la aplicación, incluyendo cabeceras, pies, menús, navegación contextual y distribución del contenido.

Determinar los elementos reutilizables y su adaptación a los distintos actores y dispositivos.

## 7. Identidad visual y componentes

[PENDIENTE DE DISEÑO]

Explorar y seleccionar una dirección visual coherente con la identidad de CafeRacer y su temática motera.

Concretar paleta cromática, tipografía, jerarquía visual, espaciado, iconografía y demás elementos necesarios.

Establecer el sistema inicial de Design Tokens y los criterios de diseño para los componentes compartidos, de acuerdo con AT-15.

La identidad visual definitiva todavía no está decidida.

## 8. Diseño funcional de las pantallas

[PENDIENTE DE DISEÑO]

Describir las estructuras, contenidos y acciones de las principales interfaces identificadas.

Precisar campos, agrupaciones, controles y comportamientos de interacción cuando sea necesario para su implementación.

Respetar las validaciones, estados y restricciones funcionales establecidos en el RFTP y en los casos de uso.

## 9. Diseño responsive y accesibilidad

[PENDIENTE DE DISEÑO]

Definir la adaptación a móvil, tablet y escritorio, incluyendo cambios en distribución, navegación, tablas, formularios y componentes cuando corresponda.

Establecer criterios de accesibilidad y usabilidad aplicables a la interfaz: semántica, navegación por teclado, foco, contraste, etiquetado y comunicación accesible de estados y errores.

Concretar los criterios de validación durante el diseño y ejecutar las comprobaciones correspondientes durante la implementación.

## 10. Estados de interfaz e interacción

[PENDIENTE DE DISEÑO]

Definir el comportamiento visual y funcional ante:

- Carga y actualización de datos.
- Ausencia de resultados.
- Validaciones y errores de formularios.
- Confirmación o rechazo de operaciones.
- Errores de comunicación y respuestas del servidor.
- Sesión expirada o cuenta desactivada.
- Acceso no autorizado o recurso inexistente.
- Restricciones de membresía, disponibilidad, reservas y créditos.

Distinguir las respuestas de interfaz de las reglas de negocio y garantías de seguridad que deberá ejecutar el backend.

## 11. Diagramas, wireframes y seguimiento

Los recursos existentes se consultan en sus documentos de origen: los cuatro [diagramas UML de casos de uso](04_casos_de_uso.md#6-diagramas-de-casos-de-uso), el [modelo conceptual E/R](05_modelo_de_datos.md#313-diagrama-entidad-relación), el [modelo lógico-relacional](05_modelo_de_datos.md#46-diagrama-de-la-base-de-datos) y los [diagramas UML de componentes y despliegue](06_arquitectura.md#10-diagramas-de-arquitectura). No se duplican en esta fase.

El diagrama de navegación y los wireframes representativos corresponden a este documento y todavía no se han elaborado. Se utilizará preferentemente Draw.io para los diagramas técnicos, conservando fuentes `.drawio` y exportaciones SVG en `docs/diagrams/`, según el [índice documental](00_indice.md#2-diagramas-y-recursos-técnicos).

La necesidad de un diagrama de clases para la memoria académica permanece pendiente de valoración; esta revisión no decide su elaboración ni su contenido.

### 11.1. Diagrama de navegación

[PENDIENTE]

Elaborar un diagrama esquemático de navegación que refleje las áreas, vistas y principales conexiones aprobadas.

Conservar una fuente editable en Draw.io y una exportación SVG legible para documentación y memoria.

### 11.2. Wireframes e interfaces representativas

[PENDIENTE]

Preparar representaciones de las interfaces principales y su adaptación a diferentes dispositivos.

Seleccionar las vistas representativas una vez aprobado el inventario, priorizando estructuras reutilizables y recorridos funcionalmente significativos.

No se establece inicialmente una cantidad fija de wireframes.

### 11.3. Registro de decisiones y aspectos pendientes

[SEGUIMIENTO ACTIVO]

Mantener identificadas las decisiones confirmadas de esta fase, sus fundamentos y las cuestiones todavía pendientes.

Registrar las relaciones con los requisitos, casos de uso y decisiones técnicas afectadas cuando corresponda.

Las modificaciones futuras conservarán la coherencia con la documentación estable y distinguirán el diseño previsto de la implementación y las pruebas efectivamente realizadas.
