# 06 · Arquitectura técnica

## Estado del documento

**Estado:** DISEÑO DOCUMENTAL CERRADO — AT-01–AT-21 CONFIRMADAS — SERVICIOS VERIFICADOS POR INCREMENTOS HASTA I06.4 EN LOCAL — I06.5 CERRADO EN SU ALCANCE TÉCNICO MÍNIMO

Este documento recoge el diseño documental de arquitectura de CafeRacer, revisado de forma integral y contrastado con contexto, permisos, RFTP, casos de uso y modelo de datos. Conserva AT-01–AT-21 confirmadas y los diagramas UML de componentes y despliegue elaborados y revisados. El [seguimiento de implementación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) distingue la implementación local de las comprobaciones en Vercel Production y Neon. El apartado 12 recoge las verificaciones aún abiertas.

Se utilizarán los siguientes estados:

- **CONFIRMADO:** decisión respaldada por la documentación estable o aprobada expresamente durante esta fase.
- **PROPUESTO:** alternativa técnica identificada, todavía no aprobada.
- **PENDIENTE:** cuestión que debe resolverse antes de adoptar la decisión correspondiente.
- **DIFERIDO:** detalle que puede concretarse durante la implementación sin comprometer la arquitectura acordada.

---

## 1. Documentación de referencia

- [Índice de documentación](00_indice.md): estado general y relación entre fases.
- [Contexto y alcance](01_contexto_y_alcance.md): objetivos, funcionalidades y límites del TFG.
- [Actores y permisos](02_actores_y_permisos.md): identidad, membresía, roles y ámbito de autorización.
- [Requisitos RFTP](03_requisitos_rftp.md): R01–R12, funciones, tareas y pruebas previstas.
- [Casos de uso](04_casos_de_uso.md): interacciones y comportamientos transversales.
- [Modelo de datos](05_modelo_de_datos.md): diseño documental cerrado, restricciones y dependencias técnicas.

El [README](../README.md) resume el stack confirmado y el estado actual del proyecto. Este documento desarrolla sus decisiones técnicas; el anteproyecto mantiene su valor de línea base histórica en lo que no haya sido concretado posteriormente.

---

## 2. Objetivos y criterios de arquitectura

La arquitectura deberá permitir completar el alcance de DAW con una separación clara de responsabilidades entre frontend, backend, API y persistencia. Se priorizarán simplicidad, mantenibilidad, seguridad y trazabilidad, sin ampliar funcionalidades ni introducir complejidad sin justificación.

**CONFIRMADO — condicionantes heredados:** se mantienen las 23 tablas, 51 relaciones y [D01–D08 del modelo de datos](05_modelo_de_datos.md#8-registro-de-decisiones-de-modelado). Las decisiones sobre reservas, créditos, membresías, roles, archivos, servicios, rutas y auditoría conservan sus identificadores y su documento de origen.

Cada decisión futura deberá indicar sus requisitos o casos de uso afectados y respetar la cadena `Requisito → Función → Tarea → Prueba → Código → Commit`.

**Principio transversal de estandarización:** en las distintas áreas de desarrollo se priorizarán estándares establecidos, convenciones ampliamente utilizadas y patrones coherentes. Las excepciones responderán a necesidades concretas y deberán justificarse, evitando tanto soluciones particulares innecesarias como la aplicación rígida de patrones que compliquen el proyecto. Este criterio no sustituye las decisiones técnicas confirmadas ni convierte automáticamente una práctica habitual en un requisito funcional.

**Condicionante económico — CONFIRMADO:** CafeRacer deberá poder desplegarse y mantenerse durante su uso académico con un coste recurrente de alojamiento de **0 €**, utilizando las cuotas gratuitas de los proveedores seleccionados. La combinación confirmada es Vercel Hobby para frontend y backend, Neon Free para PostgreSQL y Vercel Blob dentro de sus cuotas gratuitas. Este límite se ha tenido en cuenta al revisar las alternativas de alojamiento.

El despliegue previsto tiene carácter académico, personal y no comercial; si cambia esa finalidad, deberán revisarse las condiciones de los proveedores. Quedan pendientes de verificación las condiciones vigentes al crear los servicios, el consumo real y la suficiencia de las cuotas. Los planes gratuitos están sujetos a límites, restricciones de uso y posibles cambios de condiciones: el objetivo de coste cero no implica disponibilidad ilimitada, recursos garantizados ni capacidad para tráfico arbitrario. Se consultarán las condiciones oficiales de [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Neon Free](https://neon.com/pricing) y las [cuotas y costes de Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing), sin fijar aquí cifras de cuotas que puedan quedar desactualizadas.

---

## 3. Arquitectura general y stack tecnológico

El stack del frontend queda confirmado mediante AT-01, la arquitectura general mediante AT-02 y la plataforma y el framework del backend mediante AT-03. Las restantes elecciones generales se recogen en AT-04–AT-21; los detalles de diseño, configuración e implementación pendientes se distribuyen en el apartado 12.

| Ámbito                             | Estado     | Situación actual                                                                    |
| ---------------------------------- | ---------- | ----------------------------------------------------------------------------------- |
| Sistema gestor relacional          | CONFIRMADO | PostgreSQL 18 en Neon Free; AT-12, definida en 5.3                                  |
| Stack frontend                     | CONFIRMADO | AT-01, definida en 3.1                                                              |
| Renderizado y navegación           | CONFIRMADO | SPA con CSR y React Router Data Mode; AT-13, definida en 3.4                        |
| Organización y datos del frontend  | CONFIRMADO | Funcionalidades, hooks, Context, TanStack Query y fetch; AT-14, en 3.5              |
| Estilos y tokens de diseño         | CONFIRMADO | CSS Modules y CSS Custom Properties; AT-15, definida en 3.6                         |
| Arquitectura general               | CONFIRMADO | Cliente-servidor con backend monolítico modular; AT-02, definida en 3.2             |
| Plataforma y framework del backend | CONFIRMADO | Node.js + Express 5 + JavaScript; AT-03, definida en 3.3                            |
| Entorno y módulos JavaScript       | CONFIRMADO | Node.js 24 LTS (24.x) y ES Modules; AT-16, definida en 3.7                          |
| Validación y errores HTTP          | CONFIRMADO | Zod, middleware de Express 5 y RFC 9457; AT-08, definida en 4.3                     |
| Almacenamiento de archivos         | CONFIRMADO | Vercel Blob privado; AT-10, definida en 7.1                                         |
| Plataforma de despliegue           | CONFIRMADO | Vercel Hobby desde GitHub; AT-11, definida en 9.1                                   |
| Concreciones de herramientas       | PENDIENTE  | Versiones, configuración y auxiliares justificados según las decisiones confirmadas |

La tabla resume el stack; el registro del apartado 11 reúne las 21 decisiones confirmadas. Los detalles expresamente pendientes no reabren estas elecciones.

### 3.1. AT-01 · Stack tecnológico del frontend

**Estado:** CONFIRMADO

Tras analizar JavaScript nativo frente a React, se confirma el siguiente stack:

| Tecnología           | Responsabilidad                                            |
| -------------------- | ---------------------------------------------------------- |
| React                | Biblioteca para construir la interfaz mediante componentes |
| Vite                 | Herramienta de desarrollo y construcción del frontend      |
| JavaScript           | Lenguaje del frontend, sin TypeScript                      |
| JSX                  | Sintaxis habitual para describir los componentes React     |
| HTML semántico y CSS | Estructura semántica y presentación visual de la interfaz  |

**Justificación:** CafeRacer contará con interfaces públicas, áreas privadas de usuario y herramientas administrativas, conforme al [inventario de casos de uso](04_casos_de_uso.md#4-inventario-general-de-casos-de-uso). React facilita organizarlas mediante componentes reutilizables y gestionar sus estados e interacciones. Vite proporciona un entorno de desarrollo y construcción adecuado para este stack sin exigir un framework full-stack. La elección permite demostrar competencias de desarrollo frontend propias del ciclo DAW.

**Consecuencias arquitectónicas:**

- Las interfaces se compondrán mediante componentes reutilizables y React gestionará el estado y las interacciones de la interfaz.
- El frontend consumirá la API del backend y no tendrá acceso directo a PostgreSQL. La elección del frontend no confirma tecnologías del backend.
- Las validaciones de interfaz ayudarán al usuario, pero el backend deberá validar los datos y garantizar autorización, reglas de negocio, integridad y consistencia transaccional. El estado de la interfaz no sustituirá esas garantías, conforme a R02 y a los apartados 5 y 6 de este documento.

El renderizado y el enrutamiento se concretan mediante AT-13, en 3.4; la organización del frontend y la gestión de estado y datos, mediante AT-14, en 3.5; y la estrategia CSS y los tokens de diseño, mediante AT-15, en 3.6. Se mantienen el stack de AT-01 y el alojamiento de AT-11. El entorno Node.js de las herramientas del frontend y el sistema de módulos se concretan en AT-16, en 3.7, conservando JavaScript y JSX.

**PENDIENTE:** concreciones técnicas de navegación y estilos a partir del [diseño de interfaces](07_navegacion_e_interfaces.md), cuyo inventario, rutas principales, layouts y maquetas representativas están elaborados; organización y gestión de datos según AT-14; traducción del sistema visual según AT-15; configuración y verificación del despliegue según AT-11 y AT-13. Las decisiones confirmadas no cierran estos detalles.

---

### 3.2. AT-02 · Arquitectura cliente-servidor con backend monolítico modular

**Estado:** CONFIRMADO

CafeRacer seguirá una arquitectura cliente-servidor. El frontend estará diferenciado lógicamente del backend y mantendrá el stack de AT-01. El backend será una única aplicación de servidor, organizada internamente en módulos con responsabilidades diferenciadas.

| Componente                         | Responsabilidad                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend                           | Presentar la interfaz y gestionar sus estados e interacciones mediante el stack confirmado en AT-01                                  |
| Backend monolítico modular         | Centralizar autenticación, autorización, validación obligatoria, reglas de negocio y coordinación de las operaciones transaccionales |
| PostgreSQL                         | Proporcionar persistencia relacional y las restricciones de integridad correspondientes al modelo de datos                           |
| Almacenamiento privado de archivos | Conservar los archivos fuera de PostgreSQL; Vercel Blob confirmado en AT-10, con configuración pendiente                             |

Frontend y backend se comunicarán mediante una API HTTP, utilizando principalmente JSON para intercambiar datos. El frontend no accederá directamente a PostgreSQL. El acceso a recursos privados estará sujeto a autorización del backend.

Las responsabilidades transversales, como autorización y auditoría, se aplicarán coherentemente en los módulos correspondientes, conforme a R02, R12 y las [operaciones transversales de los casos de uso](04_casos_de_uso.md#24-operaciones-transversales). Se mantienen las garantías del modelo de datos y el mecanismo común de auditoría, desarrollados en los apartados 5–8 de este documento.

**Justificación:** se elige un backend monolítico modular frente a una arquitectura de microservicios para reducir la complejidad de comunicación, coordinación y despliegue. Permite mantener las operaciones de negocio y la coordinación de sus transacciones dentro de una misma aplicación backend y organizar y evolucionar el código mediante módulos, sin introducir servicios independientes innecesarios. Favorece el desarrollo incremental y la trazabilidad entre requisitos, código y pruebas. Esta organización resulta proporcionada al alcance académico y funcional del TFG y permite demostrar competencias de DAW sin añadir complejidad tecnológica sin valor para el proyecto.

**Alcance de la decisión:** la separación lógica no obliga a desplegar frontend y backend en servidores distintos. AT-13 confirma la SPA y el mismo origen web para React y la API Express. AT-02 no fija REST estricto. La plataforma de despliegue queda confirmada mediante AT-11; el despliegue en Vercel se recoge en 9.1. El apartado 4 describe la organización del backend; los contratos HTTP están definidos documentalmente en [contratos de API](09_contratos_api.md); las concreciones de persistencia, migraciones, sesiones, almacenamiento privado, protocolos de transacciones, concurrencia, reintentos y despliegue conservan los pendientes de los apartados 5–9 y 12. Se mantienen también los pendientes del frontend indicados en AT-01.

---

### 3.3. AT-03 · Plataforma y framework del backend

**Estado:** CONFIRMADO

Tras comparar Express y Fastify, se confirma el siguiente stack para implementar el backend monolítico modular de AT-02:

| Tecnología | Responsabilidad                                                    |
| ---------- | ------------------------------------------------------------------ |
| Node.js    | Plataforma de ejecución de la aplicación backend                   |
| Express 5  | Framework HTTP para exponer la API que consumirá el frontend React |
| JavaScript | Lenguaje del backend, sin incorporar TypeScript                    |

**Justificación:** la familiaridad previa con Express reduce la curva de aprendizaje y permite priorizar requisitos, reglas de negocio, seguridad y pruebas. El uso de JavaScript mantiene coherencia con el lenguaje elegido para el frontend. La flexibilidad de Express permite organizar el backend monolítico modular y se considera suficiente para las necesidades HTTP previstas de CafeRacer. Las herramientas específicas de validación, logging y seguridad podrán incorporarse cuando su necesidad y selección estén justificadas.

Fastify se consideró por su validación integrada, logging y encapsulación mediante plugins. Para las necesidades actuales del TFG, estas ventajas no justifican adoptar un framework nuevo frente a la familiaridad previa con Express.

**Consecuencias arquitectónicas:**

- La aplicación Node.js utilizará Express 5 para exponer la API HTTP definida en AT-02, manteniendo la separación lógica respecto al frontend de AT-01.
- La autenticación, autorización, validación obligatoria, lógica de negocio y coordinación transaccional se ejecutarán en el servidor. Se mantienen las responsabilidades y garantías de AT-02 y de los apartados 5–8, sin atribuir su cumplimiento automático a la elección del framework.

La versión principal de Node.js, su política de mantenimiento y el sistema de módulos quedan concretados mediante AT-16, en 3.7. Se mantienen Express 5 y JavaScript. La biblioteca y la estrategia de logging técnico quedan confirmadas mediante AT-20, en 4.4.

**Dependencias identificadas al elegir Express:** concreciones del entorno y compatibilidad de dependencias según AT-16; concreciones de validación y errores según AT-08, en 4.3; concreciones del logging técnico según AT-20. La organización definitiva de routers, controladores, servicios y demás componentes y la estructura de directorios conservan los pendientes del apartado 4; los contratos HTTP están definidos en el documento 09. Autenticación, sesiones, seguridad auxiliar, acceso a PostgreSQL, migraciones, gestión de transacciones, concreciones de pruebas según AT-17 y despliegue conservan los pendientes de los apartados 5–9 y 12. La elección de Express no confirma ninguna de estas soluciones.

---

### 3.4. AT-13 · Renderizado y enrutamiento del frontend

**Estado:** CONFIRMADO

CafeRacer utilizará una aplicación de página única (SPA), con renderizado en el navegador mediante React (CSR), Vite y JavaScript/JSX. React Router utilizará **Data Mode**, con `createBrowserRouter` para configurar las rutas y `RouterProvider` para montarlas. Se conservan las rutas anidadas, los layouts y enlaces compartidos, las URLs convencionales y la navegación cliente sin recarga completa. No se incorporan SSR, SSG ni Framework Mode. Las rutas mantienen la [composición anidada y los layouts](https://reactrouter.com/start/declarative/routing).

La implementación local existente incorpora división de código por rutas con `React.lazy` y `Suspense`, que se conservará tras la migración. Un límite acotado a errores de importación permite recuperar la navegación mediante una recarga explícita; las respuestas de API y permisos conservan su tratamiento. La [bitácora](10_bitacora_de_desarrollo.md#optimización-transversal--carga-diferida-de-rutas) recoge las mediciones y verificaciones de `5a2341a`, sin acreditar rendimiento temporal ni despliegue productivo.

La decisión revisa la elección anterior de modo declarativo con `BrowserRouter` para permitir que `useBlocker` proteja modificaciones pendientes frente a navegación interna, comenzando por IF-22. La recarga o salida del documento utilizará la advertencia nativa de `beforeunload`; no sustituye el bloqueo de navegación interna. TanStack Query y `fetch` conservan la responsabilidad de consultas y mutaciones HTTP con Express; esta decisión no adopta `loaders`, `actions` ni una capa de datos alternativa. La limpieza de datos privados por cambio o pérdida de sesión prevalecerá sobre la conservación del borrador.

**Estado de la revisión:** Data Mode está implementado mediante `createBrowserRouter` y `RouterProvider`; `useBlocker` y la advertencia nativa de recarga protegen los borradores de IF-22 e IF-30. La navegación y la protección se verificaron localmente en I03.6; la evaluación global de accesibilidad y la verificación integral en Production quedan fuera de esa evidencia.

**Justificación:** encaja con React, Vite, JavaScript y JSX de AT-01 y permite componer las áreas públicas, privadas y administrativas existentes con componentes reutilizables. Los datos dinámicos y actualizados se obtendrán de Express, manteniendo la separación cliente-servidor de AT-02 y reduciendo la configuración y mantenimiento frente a introducir renderizado adicional en el servidor. La estrategia admite distribución estática del frontend en Vercel Hobby y resulta proporcionada al alcance académico, sin añadir funcionalidades, actores, permisos ni casos de uso.

**Mismo origen y enrutamiento en Vercel:** React y la API Express utilizarán un mismo origen web, como criterio arquitectónico confirmado. El despliegue procederá del repositorio GitHub de AT-11, con la siguiente distribución de responsabilidades:

- `/api/*`: peticiones dirigidas al backend Express.
- Rutas de navegación restantes: gestionadas por React Router.
- Recursos estáticos: servidos mediante los mecanismos de distribución estática de Vercel.

Se utilizará una estrategia de rewrite o fallback compatible con Vercel para entregar el documento inicial de React cuando corresponda a navegación del frontend. Deberá permitir el acceso directo y la recarga de rutas React sin un 404 incorrecto, excluyendo `/api/*` y respetando la entrega de recursos estáticos. La API conservará sus códigos HTTP y respuestas JSON, sin que el fallback los sustituya por el documento de la SPA. La [guía de Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite) sirve de referencia para el acceso directo a rutas; su integración concreta con Express y Functions deberá materializarse y verificarse.

El mismo origen simplifica la integración de las cookies de sesión de AT-09 y evita CORS innecesario entre frontend y backend. Se mantienen las garantías de autenticación, autorización, HTTPS y protección CSRF ya confirmadas; la elección de enrutamiento no las garantiza por sí sola.

**Navegación y seguridad:**

- **Frontend:** gestionará navegación y presentación de vistas; podrá comprobar el estado de autenticación para mostrar u ocultar opciones y proteger la experiencia de navegación. Presentará estados de carga, error, acceso denegado y recurso inexistente. Consumirá la API sin acceder directamente a PostgreSQL.
- **Backend:** comprobará identidad, estado de cuenta y permisos; aplicará las restricciones de rol, establecimiento y membresía; validará los datos, ejecutará las reglas de negocio y devolverá los códigos y respuestas HTTP correspondientes, conforme a AT-03, AT-07 y AT-08.

Las protecciones de navegación de React no sustituirán la autorización del servidor. La API conservará su independencia del sistema de navegación del frontend, manteniendo las sesiones de AT-09 y la persistencia de AT-12. El inventario IF-01–IF-34, las rutas principales y los layouts se documentan en [navegación e interfaces](07_navegacion_e_interfaces.md); sus rutas secundarias y concreciones de implementación mantienen los pendientes allí identificados.

**SEO y accesibilidad:** se confirma una prioridad normal de SEO, adecuada al TFG. Se utilizarán HTML semántico y buenas prácticas de accesibilidad, URLs propias para secciones y recursos según el diseño posterior, títulos, metadatos y otros elementos SEO básicos compatibles con CSR. No se establece como objetivo el posicionamiento avanzado en buscadores.

La indexación del contenido dinámico puede presentar limitaciones propias de CSR y no se garantiza que todos los buscadores procesen e indexen correctamente las páginas. Se prestará atención al recurso inexistente y a los posibles problemas de soft 404, tomando como referencia los [fundamentos de SEO con JavaScript de Google](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics). No se incorporan prerenderizado ni servicios externos de SEO como soluciones adicionales.

El HTML inicial incorpora descripción, color de tema, iconos y metadatos generales Open Graph y Twitter para cualquier ruta servida mediante el fallback de la SPA. Las fichas públicas actualizan el título en el cliente con el nombre disponible y utilizan un título genérico durante la carga o ante errores terminales; las áreas privadas y la página inexistente también disponen de título. Para generar una URL absoluta de imagen social se configura `VITE_PUBLIC_ORIGIN` con el origen público HTTP(S), sin ruta, antes de compilar el frontend. Sin esa configuración se conserva una ruta relativa y la imagen de las previsualizaciones depende del consumidor. El origen público definitivo y la comprobación en plataformas externas permanecen pendientes; el HTML estático no ofrece metadatos específicos de cada ficha ni acredita indexación.

La organización por funcionalidades y las herramientas de gestión de estado y datos se concretan mediante AT-14, en 3.5; la estrategia CSS y los tokens de diseño, mediante AT-15, en 3.6. React Router Data Mode está implementado para la navegación conforme a AT-13.

**PENDIENTE:** rutas secundarias y materialización técnica del inventario, navegación y layouts documentados en `07`; ajustes responsive y concreciones de estilos en componentes reales según AT-15; concreciones de organización, consultas, carga y caché según AT-14; comportamiento preciso de los controles de navegación autenticada; tratamiento visual de errores y estados especiales, incluidos recursos inexistentes y soft 404; configuración exacta del despliegue combinado React–Express y convivencia entre Vite, Express y Functions; verificación del fallback y de `/api/*`; y pruebas de navegación, accesibilidad, autenticación y comportamiento en Vercel. La integración no se presenta como implementada o probada.

---

### 3.5. AT-14 · Organización del frontend y gestión de datos

**Estado:** CONFIRMADO

Se confirma la siguiente estrategia para el frontend React de AT-01 y la SPA de AT-13:

| Ámbito                        | Solución                                   |
| ----------------------------- | ------------------------------------------ |
| Organización del frontend     | Por funcionalidades                        |
| Componentes reutilizables     | Elementos compartidos cuando corresponda   |
| Estado local                  | Hooks nativos de React                     |
| Estado compartido de interfaz | React Context cuando sea necesario         |
| Datos procedentes del backend | TanStack Query para React                  |
| Peticiones HTTP               | API nativa `fetch`                         |
| Navegación                    | React Router Data Mode, conforme a AT-13   |

No se incorporarán Redux, Zustand, Axios ni otros gestores de estado o clientes HTTP en esta fase. TanStack Query responde a la necesidad concreta de gestionar datos del servidor, sin añadir otros servicios o tecnologías.

**Organización por funcionalidades:** se agrupará preferentemente el código relacionado con cada funcionalidad, que podrá contener sus componentes, hooks y operaciones de acceso a la API según sus necesidades. Autenticación, establecimientos, rutas y reservas son ejemplos de ámbitos, sin cerrar un inventario de módulos o carpetas. Habrá responsabilidades compartidas para inicialización y configuración de React, proveedores y navegación, componentes reutilizables, cliente HTTP y utilidades transversales. No se exige un directorio por responsabilidad; la estructura física se concretará al preparar la implementación.

#### Convenciones físicas confirmadas

Cada componente React dispone de carpeta propia, aunque inicialmente solo contenga su JSX. En ella se sitúan su CSS Module, pruebas específicas y auxiliares exclusivos. Los componentes visuales exclusivos de otro se anidan en la carpeta de su propietario, recursivamente cuando exista pertenencia real. Los compartidos se sitúan en el ancestro común más cercano, manteniendo los límites funcionales: las páginas de ruta conservan `features/` y los elementos compartidos entre áreas se alojan en `components/`. Los puntos de entrada y proveedores se agrupan en `app/`; `main.jsx` conserva su función de arranque, sin ser un componente adicional. `App/` contiene el fallback y `PublicLayout`, su contenedor de rutas públicas, por ser el único consumidor directo de ambos.

Los auxiliares JavaScript y estilos siguen la misma proximidad: exclusivos junto al consumidor; compartidos en su nivel común. Un CSS reutilizado por componentes hermanos puede permanecer en la carpeta de su ancestro, sin duplicarlo ni crear un componente artificial. La estructura, comportamiento y estilos comunes pertenecen al componente reutilizable; las variantes aportan solo sus diferencias. `components/TechnicalPage/` reúne la estructura y CSS de inicio y página no encontrada, y `features/establishments/QueryFailure/` comparte mensaje, icono y reintento entre listado y ficha. Estas convenciones no añaden funcionalidades ni fijan directorios para componentes futuros sin uso.

**Justificación:** agrupar el código por funcionalidades facilita localizarlo y mantenerlo, favorece la reutilización de componentes y reduce el acoplamiento entre ámbitos. Mantiene coherencia con la modularidad del backend de AT-06, con responsabilidades diferentes en cliente y servidor, y permite crecer progresivamente sin imponer una arquitectura excesivamente compleja. Separar estado de interfaz y datos remotos evita replicar su gestión de forma particular en cada componente y resulta proporcionado a las áreas públicas, privadas y administrativas de los casos de uso existentes.

**Estado de interfaz y estado del servidor:**

- **Local:** hooks nativos, principalmente `useState` y `useReducer` cuando la complejidad lo justifique, para formularios, pestañas seleccionadas y controles de interfaz.
- **Compartido de interfaz:** React Context cuando información propia de la interfaz deba compartirse entre componentes distantes. No se utilizará indiscriminadamente ni para replicar el almacenamiento de datos del servidor.
- **Del servidor:** TanStack Query gestionará consultas y caché de establecimientos, rutas, eventos, perfil, reservas, saldos e historiales de créditos, estado de membresía y consultas administrativas obtenidos mediante la API Express. La fuente de verdad seguirá siendo el backend y PostgreSQL, no la caché del navegador.

**Consultas y comunicación HTTP:** TanStack Query coordinará consultas, caché temporal en memoria, estados de carga y error, revalidación cuando corresponda, mutaciones e invalidación de consultas relacionadas tras operaciones satisfactorias. Las peticiones se realizarán mediante `fetch` nativo, encapsulado en funciones reutilizables coherentes con los contratos de AT-07 y los errores de AT-08. Estas funciones deberán reconocer las respuestas HTTP de error y comunicarlas a TanStack Query; su tratamiento detallado sigue pendiente. Se toman como referencia la [gestión de estado del servidor de TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview) y sus [funciones de consulta con fetch y tratamiento de errores](https://tanstack.com/query/latest/docs/framework/react/guides/query-functions).

TanStack Query no reemplaza a `fetch`, React Router ni Express. Por ejemplo, tras confirmar una reserva podrán invalidarse las consultas de reservas del usuario, saldo de créditos y disponibilidad del recurso. La operación de negocio y sus garantías transaccionales se ejecutarán íntegramente en el backend; invalidar caché no garantiza consistencia transaccional ni actualización instantánea entre usuarios. La API Express conservará su independencia respecto a la organización y las bibliotecas del frontend.

**Eficiencia y coste cero:** TanStack Query es una biblioteca gratuita y de código abierto que se ejecutará en el frontend, sin infraestructura adicional. Se mantiene el condicionante económico del apartado 2: evitar consultas duplicadas innecesarias, reutilizar datos temporales cuando proceda, configurar conscientemente la actualización automática, evitar sondeo periódico indiscriminado e invalidar consultas relacionadas tras modificaciones confirmadas. Se distinguirán las necesidades de información pública y datos sensibles o cambiantes. Los [valores predeterminados de TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults) deberán revisarse; no se fijan todavía `staleTime`, `gcTime`, reintentos ni intervalos. Sus valores dependerán de cada funcionalidad y sus pruebas. La biblioteca no garantiza por sí sola un consumo determinado de Vercel o Neon.

**Sesiones, seguridad y datos privados:** se mantienen las sesiones mediante cookies y PostgreSQL de AT-09 y el mismo origen de AT-13. El frontend podrá consultar al backend el estado actual de autenticación. La caché no será autoridad de permisos: el servidor seguirá comprobando identidad, cuenta activa, rol, establecimiento, membresía y autorización cuando corresponda.

- No se almacenarán contraseñas, tokens de sesión ni credenciales en la caché del frontend.
- La caché privada permanecerá en memoria, sin persistencia en `localStorage`, `sessionStorage` o IndexedDB.
- Al cerrar sesión o cambiar de identidad se gestionarán las peticiones pendientes y se limpiarán los datos privados temporales, evitando que respuestas tardías repongan información de la identidad anterior. El mecanismo concreto deberá diseñarse y probarse.
- Las mutaciones sensibles no se reintentarán automáticamente sin una política segura de idempotencia.
- Las operaciones HTTP respetarán la protección CSRF de AT-19, en 6.2, y los demás mecanismos de seguridad de la API.

**Consecuencias arquitectónicas:** los componentes y hooks consumirán funciones de acceso HTTP reutilizables; el estado local y compartido de interfaz permanecerá diferenciado de la caché de datos remotos. Autorización, validación obligatoria, reglas de negocio y coordinación transaccional conservarán sus responsabilidades en el backend. Esta decisión no define endpoints ni presenta integración, funcionalidades o garantías como implementadas o probadas.

**PENDIENTE:** estructura definitiva de directorios; inventario de módulos, componentes y hooks; diseño de funciones de acceso a la API; convenciones de claves de consultas; políticas de caducidad y revalidación; tratamiento detallado de errores y respuestas HTTP; configuración de mutaciones e invalidaciones; estrategias de carga, paginación y filtros cuando corresponda; gestión concreta de peticiones y caché en cambios de identidad; y pruebas funcionales, de seguridad y rendimiento. Son concreciones técnicas, no requisitos nuevos. La estrategia CSS queda confirmada mediante AT-15, en 3.6, manteniendo la organización por funcionalidades; el diseño detallado de navegación conserva los pendientes de AT-13.

---

### 3.6. AT-15 · Estrategia CSS y sistema de Design Tokens

**Estado:** CONFIRMADO

Se utilizará CSS estándar, con CSS Modules para los estilos específicos de componentes y funcionalidades y CSS global limitado a estilos generales y definiciones compartidas. Los Design Tokens se implementarán directamente mediante CSS Custom Properties. Flexbox, Grid y media queries permitirán construir las interfaces responsive.

El alcance inicial no incorporará frameworks CSS, preprocesadores, soluciones CSS-in-JS ni sistemas adicionales de generación de estilos. No se añadirán Tailwind CSS, Bootstrap, Sass ni otras dependencias para esta responsabilidad.

**Justificación:** CSS estándar y el soporte de CSS Modules de Vite encajan con React, JavaScript y JSX de AT-01 y con la SPA de AT-13. Los estilos específicos favorecen la modularidad y reducen colisiones de nombres de clases; los tokens compartidos permiten mantener decisiones visuales coherentes entre las áreas públicas, privadas y administrativas. La estrategia complementa la organización por funcionalidades de AT-14 sin imponer una estructura rígida ni añadir herramientas innecesarias al TFG.

**Organización conceptual de los tokens:**

- **Primitivos:** valores concretos sin responsabilidad funcional asignada directamente. Ejemplos ilustrativos: `--palette-blue-400`, `--palette-neutral-900`, `--space-4` y `--radius-medium`. Sus nombres y escalas se definirán progresivamente, evitando valores innecesarios.
- **Semánticos:** expresan la finalidad visual, como `--color-background`, `--color-surface`, `--color-text-primary`, `--color-border`, `--color-action-primary` y `--color-status-success`. Referenciarán preferentemente primitivos mediante `var()`. Los componentes utilizarán normalmente estos tokens para no depender de colores o valores físicos concretos.
- **Específicos de componentes:** opcionales cuando una decisión particular no esté adecuadamente representada por un token semántico compartido. Ejemplos ilustrativos: `--button-bg`, `--card-radius` y `--navigation-height`. Se priorizará reutilizar tokens semánticos comunes; no se exigirá un token propio por componente ni una jerarquía artificial de tres niveles para cada valor.

Los ejemplos no fijan una nomenclatura definitiva, paleta o catálogo de variables. La metodología se inspira en las referencias siguientes, sin copiar sus paletas o estilos ni adoptar sus herramientas:

- [Adobe Spectrum · Design Tokens](https://spectrum.adobe.com/foundations/design-data/design-tokens): decisiones reutilizables y distinción entre primitivos, semánticos y específicos de componentes.
- [USWDS · Design Tokens](https://designsystem.digital.gov/design-tokens/): escalas compartidas y selección coherente de valores.
- [DTCG · Format Module 2025.10](https://www.designtokens.org/TR/2025.10/format/): referencia conceptual de intercambio de tokens. Seguir una metodología de tokens no equivale a cumplir formalmente este formato; CafeRacer no adoptará su formato JSON interoperable y utilizará propiedades personalizadas CSS sin herramientas adicionales.

**Convenciones y mantenimiento:**

- Nombres descriptivos, consistentes y en inglés, separando valores concretos y finalidad visual.
- Evitar colores dispersos en los estilos de componentes cuando exista un token apropiado, duplicaciones y alias sin una responsabilidad diferenciada.
- Mantener diferenciados los tokens de acciones y los de estados.
- Compartir escalas de espaciado, tamaños y radios cuando aporten consistencia, admitiendo excepciones justificadas para propiedades que requieran valores específicos.
- Incorporar tokens progresivamente según necesidades reales y comprobar las combinaciones de texto, fondo, controles y estados conforme a los criterios de contraste y accesibilidad aplicables.

**Concreciones aprobadas para la implementación del sistema visual:** se utilizarán archivos pequeños organizados por responsabilidad, separando tokens de paleta, colores semánticos, espaciado, tamaños y tipografía. Los estilos globales serán mínimos: reset, elementos generales y accesibilidad; se evitará asignar estilos visuales globales a etiquetas como `h1`, `h2`, `h3` o `button`. Los estilos visuales específicos corresponderán a CSS Modules. Los componentes visuales reutilizables y los especializados por funcionalidad se combinarán mediante composición, con variantes explícitas y sobrescrituras controladas, sin imponer ahora nombres de archivos ni abstracciones adicionales.

Estas concreciones están aprobadas documentalmente; I00.3 materializa parcialmente los fundamentos de estilos y las vistas técnicas según [3.10](#310-base-visual-inicial-de-i003). La referencia de paletas, tipografía, dimensiones y componentes se concentra en [7 del documento de navegación e interfaces](07_navegacion_e_interfaces.md#7-identidad-visual-y-componentes); los criterios responsive y de estabilidad del contenido se recogen en [RD-01](07_navegacion_e_interfaces.md#91-rd-01--diseño-responsive). Esta base no acredita el catálogo de componentes ni las pantallas funcionales implementados.

**Temas visuales:** la organización permitirá sobrescribir tokens semánticos mediante selectores CSS, por ejemplo con `data-theme`, conservando la independencia entre estilos de componentes y valores de cada tema. El [diseño visual posterior](07_navegacion_e_interfaces.md#73-v-03--tema-visual) confirma un tema oscuro sin selector ni persistencia de preferencias de tema. Sus paletas, variables y estilos de Figma son referencias para la traducción a CSS, sujetas a comprobación y ajustes justificados durante el desarrollo.

**Integración y consecuencias arquitectónicas:** los estilos específicos podrán situarse junto a sus componentes en archivos `.module.css`, conforme a AT-14. Las propiedades compartidas estarán disponibles en el ámbito CSS de los componentes que las necesiten. Se aprovecha el soporte nativo de Vite; la estructura inicial de I00.3 se describe en 3.10 y evolucionará según el código necesario. Se toman como referencias técnicas las [propiedades personalizadas CSS de MDN](https://developer.mozilla.org/es/docs/Web/CSS/Guides/Cascading_variables/Using_custom_properties) y el [soporte de CSS Modules de Vite](https://vite.dev/guide/features#css-modules).

**El sistema básico de tokens deberá establecerse desde el primer incremento de implementación del frontend**, antes de desarrollar extensamente los componentes visuales. No se exige anticipar todas las variables del sistema de diseño. La decisión no acredita estilos implementados ni accesibilidad probada.

**PENDIENTE:** extensión de la base de 3.10 a los componentes y pantallas que se implementen; comprobación visual de carga y sustitución de fuentes y rendimiento en navegador; adaptación responsive de las interfaces y verificaciones reales de contraste, legibilidad, ampliación, accesibilidad y estabilidad visual. La disponibilidad, licencia, archivos locales y estructura inicial CSS quedan contrastados en I00.3, sin acreditar conformidad WCAG ni CLS medido. Las referencias históricas de Figma se distinguen de las concreciones posteriores aprobadas para implementación. El diseño detallado de navegación conserva los pendientes de AT-13 y la estructura física del frontend los de AT-14.

---

### 3.7. AT-16 · Entorno de ejecución y sistema de módulos JavaScript

**Estado:** CONFIRMADO

Se confirman Node.js 24 LTS como entorno de ejecución del backend y de las herramientas del frontend, y ES Modules para el código JavaScript propio de la aplicación:

| Ámbito                            | Decisión                                                          |
| --------------------------------- | ----------------------------------------------------------------- |
| Entorno de ejecución              | Node.js                                                           |
| Versión principal                 | Node.js 24 LTS                                                    |
| Política de actualizaciones       | Rama 24.x, con actualizaciones menores y de seguridad compatibles |
| Sistema de módulos JavaScript     | ES Modules (ESM)                                                  |
| Sintaxis de módulos               | `import` y `export`                                               |
| Declaración del tipo de módulos   | `"type": "module"` en el paquete correspondiente                  |
| Declaración de versión de Node.js | `"engines": { "node": "24.x" }`                                   |
| Backend                           | JavaScript y Express 5, conforme a AT-03                          |
| Frontend                          | React y Vite con JavaScript y JSX, conforme a AT-01               |

CommonJS no será el sistema principal del código propio. Las dependencias externas podrán conservar sus formatos de distribución compatibles; no se exige convertir sus módulos ni cambiar herramientas independientes.

La extensión estándar del JavaScript propio es `.js`, incluidos scripts de PostgreSQL, auxiliares y pruebas; los componentes React utilizan `.jsx`. Los tres paquetes ya declaran `type: module`, por lo que no se necesitan archivos `.mjs` para activar ESM. Las rutas, imports, comandos y configuraciones deben adaptarse conjuntamente al renombrar. Los hashes históricos identifican el contenido realmente ejecutado y no se actualizan por un cambio de nombre; los antecedentes se recuperan desde Git conforme a la [política de evidencias](12_auditoria_de_evidencias.md#2-inventario-retirado-y-recuperación).

**Justificación y respaldo documental:** Node.js 24 figura como LTS en el [calendario de versiones de Node.js](https://nodejs.org/en/about/previous-releases) y es una rama adecuada para el desarrollo y mantenimiento académico del TFG. Está disponible en la plataforma seleccionada, según las [versiones Node.js admitidas por Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions). La elección es compatible con Express 5 y con el entorno de desarrollo y construcción React + Vite, conforme a los requisitos de Node.js documentados por [Express](https://expressjs.com/en/starter/installing/) y [Vite](https://vite.dev/guide/).

ES Modules utiliza el sistema estándar de módulos de JavaScript y mantiene coherencia con las importaciones habituales del frontend. Node.js 24 ofrece soporte nativo, sin incorporar Babel ni otras herramientas de transformación al backend para utilizar ESM. Es una elección sencilla de mantener y proporcionada al alcance de CafeRacer. El respaldo documental no acredita pruebas del proyecto: una rama LTS no garantiza automáticamente la compatibilidad de todas las versiones de las dependencias, que deberá comprobarse al implementar.

**Política de versiones:**

- Mantener la rama `24.x` durante el desarrollo, incorporando actualizaciones menores y de mantenimiento compatibles y revisando periódicamente las actualizaciones de seguridad. No se fija una versión de parche concreta.
- Declarar la versión requerida mediante `engines` en el `package.json` correspondiente. Este campo expresa la versión prevista, pero no sustituye las comprobaciones ni la configuración específica de cada entorno.
- Mantener versiones compatibles entre entorno local, herramientas de desarrollo, pruebas y Vercel. El despliegue previsto utilizará Node.js 24; deberán verificarse su configuración efectiva y la integración con Express y Vercel Functions.
- Comprobar compatibilidad y justificar cualquier actualización futura a otra versión principal. El gestor de versiones local y la política concreta de actualización de dependencias siguen pendientes.

**Convenciones ESM:** se utilizarán `import` y `export`, declarando `"type": "module"` en el `package.json` correspondiente. Las rutas de importación respetarán la resolución nativa de Node.js; las importaciones relativas del backend incluirán las extensiones de archivo, como `.js`, requeridas por ESM. Cuando aparezcan necesidades que CommonJS resuelve con `__dirname`, `__filename` o `require`, se utilizarán los mecanismos adecuados de ESM y su interoperabilidad, conservando la compatibilidad con las dependencias y herramientas. Se toma como referencia la [documentación de ES Modules de Node.js 24](https://nodejs.org/download/release/latest-v24.x/docs/api/esm.html), sin imponer todavía una estructura de paquetes, archivos o directorios.

**Consecuencias arquitectónicas:** AT-16 concreta la versión principal, el mantenimiento de Node.js y el sistema de módulos de AT-03. La organización funcional de AT-06 utilizará las convenciones ESM manteniendo las responsabilidades de rutas, controladores, servicios y repositorios. React y Vite conservarán JavaScript y JSX de AT-01 y la estrategia de navegación de AT-13. Dbmate seguirá siendo una herramienta independiente que ejecuta migraciones SQL conforme a AT-05, sin requerir conversión a ESM. La configuración futura de Vercel respetará AT-11 y esta versión de Node.js; no se declara el entorno configurado ni ningún despliegue realizado.

**PENDIENTE:** evolución de la estructura inicial descrita en 3.8 según los módulos funcionales; gestor de versiones local de Node.js si resulta necesario; versiones y compatibilidad de las dependencias que se incorporen; configuración real de Node.js en Vercel; verificaciones de compatibilidad en los entornos posteriores al desarrollo local; configuración de las herramientas de AT-17; y política concreta de actualización de dependencias. La preparación y las verificaciones locales de I00.1 no resuelven estos pendientes ni modifican AT-16.

---

### 3.8. Concreciones técnicas realizadas en I00.1

La preparación técnica local de [I00.1](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) materializa parcialmente AT-01–AT-03, AT-13, AT-14 y AT-16. Se utiliza npm con workspaces, un `package.json` privado en la raíz y los paquetes privados `frontend` y `backend`. Los tres manifiestos declaran ES Modules y `engines.node: "24.x"`. La instalación se gestiona desde la raíz con un único `package-lock.json`; las dependencias se alojan principalmente en `node_modules/`, y Vite genera sus cachés locales bajo `frontend/node_modules/`. Dependencias, cachés y artefactos de construcción quedan excluidos de Git.

La estructura física inicial comprende:

- [`package.json`](../package.json) y [`package-lock.json`](../package-lock.json): workspaces, comandos comunes y versiones resueltas.
- [`frontend/`](../frontend/): React con JavaScript/JSX, Vite y ESLint; `src/main.jsx` inicializa React y `src/index.css` aporta sus estilos globales actuales. La pantalla técnica inicial de `src/app/App/App.jsx` evoluciona hacia la navegación de I00.3 descrita en 3.9.
- [`backend/`](../backend/): Express 5 con configuración ESLint para Node.js; `src/app.js` configura y exporta la aplicación sin abrir el puerto, y `src/server.js` realiza el arranque local.

Los comandos disponibles desde la raíz son:

| Comando | Comportamiento actual |
| --- | --- |
| `npm run dev` o `npm run dev:frontend` | Inicia únicamente Vite en el workspace frontend |
| `npm run dev:backend` | Ejecuta `node --env-file=.env --watch src/server.js` en el workspace backend |
| `npm run lint` | Ejecuta ESLint en ambos workspaces con la instalación existente |
| `npm run build` | Construye el frontend en `frontend/dist/` |

El servidor local utiliza el puerto 3000 por defecto o el valor de `PORT`, validado como entero entre 1 y 65535. El callback de `app.listen()` trata el error de arranque, incluido `EADDRINUSE`, establece `process.exitCode = 1` y evita anunciar éxito cuando falla.

El [proxy de desarrollo de Vite](../frontend/vite.config.js) redirige `/api` a `http://localhost:3000`, sin modificar la ruta. En I00.1 la pantalla consultaba `GET /api/v1/health` mediante una URL relativa y `fetch` con `Accept: application/json`; comprobaba el resultado HTTP y una estructura JSON mínima con `status` de tipo cadena no vacía y cancelaba la petición al limpiar el efecto mediante `AbortController`. I00.3 conserva ese diagnóstico con la coordinación de TanStack Query descrita en 3.9. El backend devuelve `{"status":"ok"}` sin consultar persistencia ni representar un caso de uso funcional.

Estas concreciones corresponden al desarrollo local. El proxy no configura el enrutamiento de Vercel ni acredita despliegue. La organización funcional, React Router, TanStack Query, los CSS Modules, los tokens y la base visual conservan el alcance de I00.3; PostgreSQL y migraciones, el de I00.2. La ruta técnica no sustituye los contratos funcionales ni acredita validación, autorización o gestión común de errores de la API.

---

### 3.9. Preparación parcial de I00.3: navegación y proveedores

En la preparación histórica de I00.3 se incorporaron React Router 8.5.1 y TanStack Query 5.106.1 al workspace frontend con el lockfile común; la revisión posterior de AT-13 confirma Data Mode, implementado y verificado localmente en I03.6. Son compatibles con Node.js 24 y React/React DOM 19.3.1 existentes. [`src/app/Providers/Providers.jsx`](../frontend/src/app/Providers/Providers.jsx) mantenía un único `QueryClient` creado fuera del componente y montaba `QueryClientProvider` y `BrowserRouter` en aquella preparación. [`src/app/App/App.jsx`](../frontend/src/app/App/App.jsx) utilizaba `Routes` y `Route` en modo declarativo: `/` conserva una pantalla técnica y `*` presenta el estado de página no encontrada con regreso mediante `Link`. Esta preparación respeta la ruta de IF-01 y el tratamiento de URL inexistente del documento 07; no implementa la presentación funcional de la franquicia ni las demás rutas previstas.

La organización inicial contiene [`features/home/HomePage/HomePage.jsx`](../frontend/src/features/home/HomePage/HomePage.jsx) y [`features/home/HomePage/ApiHealthStatus/`](../frontend/src/features/home/HomePage/ApiHealthStatus/), además de los proveedores y el estado de página no encontrada compartidos en `app/`. Solo se crean directorios con código utilizado. La operación HTTP del diagnóstico se separa en `health.js` y su componente usa `useQuery` con la clave `['diagnostics', 'health']`, conservando el resultado HTTP, la validación JSON y la cabecera de I00.1. La señal de cancelación proporcionada por TanStack Query llega a `fetch`, conforme a su [documentación oficial](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation).

La consulta técnica configura `retry: false` y `refetchOnWindowFocus: false`, sin sondeo ni políticas globales nuevas. Las claves, caducidad, revalidación, mutaciones y limpieza de datos privados de las funcionalidades futuras siguen pendientes en AT-14. I00.3 se separa en dos unidades lógicas de Git: infraestructura técnica del frontend, publicada mediante `9f11410`, y base visual y componentes de interfaz. La segunda materializa inicialmente los fundamentos de AT-15 en 3.10; el incremento permanece abierto hasta su revisión y verificación pendientes.

La primera preparación verificó lint, build, arranque temporal local, respuesta real de Express directa y por proxy, cancelación y renderizado en memoria de inicio y rutas desconocidas. La herramienta de automatización de navegador se detuvo al no poder determinar de forma segura la URL activa. El renderizado en memoria fue una comprobación puntual; la aplicación conserva CSR y no incorpora SSR.

La infraestructura incorpora Vitest 5.1.0, React Testing Library 16.3.3 y jsdom 29.1.1, con `@testing-library/dom`, `user-event` y `jest-dom` como auxiliares de pruebas. La configuración se integra en [`vite.config.js`](../frontend/vite.config.js), reutiliza el plugin React y limita el descubrimiento a `src/**/*.test.{js,jsx}`. [`tests/setup.js`](../frontend/tests/setup.js) limpia el DOM y restaura los dobles; cada batería aísla su estado de consultas. `npm test` desde la raíz delega en el frontend y ejecuta una pasada; el workspace ofrece además `test:watch`. No se configura todavía Vitest en backend, Supertest, Playwright ni CI.

Las 17 pruebas automatizadas verifican inicio, fallback, regreso mediante `Link`, interceptación de la navegación, historial atrás/adelante y diagnóstico de carga, éxito, errores y cancelación. El `BrowserRouter` y los proveedores de aplicación se usan realmente en las pruebas de rutas, con `fetch` controlado dentro del test. jsdom no reproduce un navegador completo: interacción, historial y ausencia de recargas completas en navegador real siguen pendientes. No se ha aportado una verificación manual del usuario para esta unidad. Los resultados y límites se registran en la bitácora y concretan progresivamente AT-17 sin acreditar interfaces de negocio.

---

### 3.10. Base visual inicial de I00.3

La base CSS de la segunda unidad está publicada en `9322cc3`; su consolidación posterior completa los fundamentos aprobados sin cerrar I00.3. [`src/styles/`](../frontend/src/styles/) sustituye las reglas provisionales de Vite por un único tema oscuro, sin degradados. [`src/index.css`](../frontend/src/index.css) reúne, en orden, seis grupos de tokens (`palette`, `colors`, `spacing`, `sizes`, `radii` y `typography`), declaraciones de fuentes, reset y estilos base. Se pasa de 99 a 134 propiedades personalizadas: 39 primitivos cromáticos, 22 de los 23 semánticos históricos de Figma, las 23 medidas y las decisiones posteriores de estados, foco, contenedores, tipografía e iconografía. El recuento CSS no equivale a las 85 variables de Figma; la correspondencia y la excepción de `icon-outline` se detallan en [7.5.1 de interfaces](07_navegacion_e_interfaces.md#751-cobertura-de-los-fundamentos-y-excepciones). Los tokens disponibles no equivalen a componentes ya construidos; no se añaden variantes ni colores para el estado neutral todavía pendiente.

El reset se limita al modelo de caja, márgenes, herencia tipográfica de controles e imágenes adaptables. La base configura Manrope, color de texto y fondo, altura mínima y foco visible en teja. No impone presentación visual global a encabezados ni botones. [`components/TechnicalPage/TechnicalPage.module.css`](../frontend/src/components/TechnicalPage/TechnicalPage.module.css) comparte la presentación de inicio y página no encontrada: contenedor ancho, panel estrecho, título Antonio y estilo del enlace ya existente. Se sitúa en una ubicación neutral para evitar que `features/home/` dependa de `app/`, sin crear un componente genérico. El hover usa `--color-action-primary-hover`, referenciado a Coffee 100, conservando el resultado visual anterior. No se crean componentes de interfaz adicionales ni se implementa IF-01; rutas, proveedores, consultas y contenido técnico se conservan.

Antonio y Manrope se sirven localmente como TrueType variables originales, con rangos de peso 100–700 y 200–800, respectivamente, precarga desde `index.html`, `font-display: swap` y alternativas genéricas. Se verifican disponibilidad oficial, licencia SIL OFL 1.1, metadatos, hashes, ejes y glifos españoles; los avisos y licencias acompañan los archivos en `public/fonts/` y se copian al build. La [procedencia de fuentes](../frontend/public/fonts/README.md) fija revisión, enlaces originales y límites. No se instalan dependencias ni se solicitan fuentes a terceros desde la aplicación.

Los titulares usan `clamp()` entre los extremos móviles y de escritorio aprobados, con interpolación de referencia entre 400 y 1200 px CSS cuando el tamaño raíz inicial es 16 px; no se fija ni reduce el tamaño raíz del usuario. Manrope mantiene sus tamaños constantes, incluidos 10 px expresados como `0.625rem`. Se concretan interlineados de 1,15 para el título técnico y 1,5 para el texto, pendientes de inspección visual. Se incorporan contenedores de `82.5rem` y `42rem`, margen `clamp(1rem, 4vw, 4rem)`, escala de iconos 12/20/28 px y excepción de 16 px para mensajes, sin añadir iconos ni biblioteca. El código actual no necesita Container Queries ni componentes especializados.

Las 17 pruebas existentes, lint y build son satisfactorios. Se comprueban referencias CSS, recursos locales por HTTP y contraste calculado de las combinaciones utilizadas. La inspección visual en navegador, carga tipográfica renderizada, responsive, ampliación, foco y CLS siguen pendientes por las limitaciones de automatización registradas en la bitácora; no se declara validación visual ni conformidad de accesibilidad.

---

### 3.11. Listado público de I01.3

La ruta `/establecimientos` monta [`EstablishmentsPage`](../frontend/src/features/establishments/EstablishmentsPage/EstablishmentsPage.jsx) bajo el [layout público](../frontend/src/app/App/PublicLayout/PublicLayout.jsx) anidado mediante `Outlet`, sin alterar los proveedores, la pantalla técnica de inicio ni el fallback. La pantalla técnica incorpora únicamente un enlace al listado. Cabecera, contenido y pie presentan los accesos actualmente disponibles; el nombre CafeRacer es texto identificativo hasta incorporar el recurso gráfico propio, sin recrear el logotipo. No se anticipan rutas, menús o controles de autenticación futuros.

La [función de acceso HTTP](../frontend/src/features/establishments/establishments.js) utiliza `fetch` relativo y señal de cancelación, valida contenido JSON, colección, identificadores decimales como strings, textos y coordenadas finitas dentro de rango, y detecta identificadores duplicados para no generar claves React ambiguas. Selecciona las cinco propiedades de API-09 y conserva el orden recibido. Los errores `application/problem+json` válidos se reconocen sin copiar sus títulos, detalles o extensiones al error mostrado; la interfaz emplea mensajes seguros. No se introduce un cliente genérico, Zod en frontend ni nuevas dependencias.

La consulta local utiliza `['establishments', 'list']`, `staleTime: 60_000`, `retry: false`, `refetchOnWindowFocus: false` y `refetchInterval: false`. Se conserva la caché pública en memoria y los valores predeterminados de recogida, montaje y reconexión; no se modifican opciones globales ni se garantiza vigencia instantánea. Se contrastan los [valores predeterminados](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults) y la [cancelación con fetch](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation) oficiales. La página distingue carga, éxito, vacío y error; el reintento manual impide activaciones duplicadas y una actualización fallida conserva los datos públicos previos con aviso. No se confunde un error con una colección vacía.

Tarjeta, estados y layout tienen CSS Modules propios y reutilizan tokens y fuentes de I00.3. La composición adapta IF-02 sin proximidad, imágenes, ciudades o descripciones ficticias. La referencia móvil es vertical y pasa a tarjeta horizontal desde `48rem`, punto de ruptura inicial determinado por el contenido. Imagen ausente y región de resultados reservan dimensiones mínimas; el skeleton reproduce una tarjeta sin afirmar un recuento todavía desconocido. Las dimensiones son adaptables y no garantizan CLS nulo cuando cambia el número de resultados. Se incorporan regiones semánticas, encabezados, enlace de salto, sección activa y nombres de enlace inequívocos. Las tarjetas utilizan `Link` con el identificador intacto hacia `/establecimientos/:establecimientoId`; durante I01.3 esa URL conservaba el fallback, sustituido posteriormente por la ficha de [3.12](#312-ficha-pública-react-de-i014).

Las pruebas de [acceso HTTP](../frontend/src/features/establishments/establishments.test.js) y [página](../frontend/src/features/establishments/EstablishmentsPage/EstablishmentsPage.test.jsx) utilizan respuestas controladas con Vitest y React Testing Library, sin presentar esos establecimientos como persistidos. La comprobación real ejecuta la función HTTP a través de servidores efímeros Vite–Express y PostgreSQL vacío, sin escrituras ni cambios de configuración persistentes. Sus resultados y límites se recogen en la [bitácora](10_bitacora_de_desarrollo.md#i013--listado-público-react-de-establecimientos); la aprobación visual se obtuvo después y las verificaciones sistemáticas de zoom y CLS no están acreditadas. La prueba de un shell HTML correcto no equivale a renderizar React en navegador.

---

### 3.12. Ficha pública React de I01.4

`/establecimientos/:establecimientoId` monta [`EstablishmentDetailPage`](../frontend/src/features/establishments/EstablishmentDetailPage/EstablishmentDetailPage.jsx) bajo el mismo layout público. La función `getEstablishment` amplía el cliente del módulo con `fetch`, `Accept: application/json` y señal de cancelación, reutilizando la comprobación del resumen. Valida las once propiedades de API-10–API-13, las cinco propiedades anulables presentes, coordenadas numéricas y servicios con identidad, tipo, textos anulables y disponibilidad booleana. Conserva los BIGINT como strings, comprueba que el ID recibido corresponde al solicitado y rechaza identidades de servicio repetidas; selecciona la representación pública sin ordenar ni agrupar de nuevo los servicios. Los cuerpos RFC 9457 no se trasladan a la interfaz; el estado HTTP se conserva aunque su cuerpo sea inválido.

Cada ficha utiliza `['establishments', 'detail', establecimientoId]`, con la misma política local del listado: vigencia de 60 segundos, sin sondeo, reintentos automáticos ni consulta al recuperar el foco. No se reutiliza el contenido de otro identificador durante la carga y la señal se cancela al cambiar de ficha o desmontar. La relectura técnica fallida conserva datos previos con advertencia; una respuesta `400` o `404` los oculta. El `404` presenta el mismo estado para inexistencia e inactividad; el `400` orienta a revisar el enlace. Solo los fallos técnicos ofrecen reintento manual, bloqueado mientras se ejecuta.

[`EstablishmentDetail`](../frontend/src/features/establishments/EstablishmentDetailPage/DetailQuery/EstablishmentDetail/EstablishmentDetail.jsx), servicios y estados separan presentación y CSS Modules. La composición adapta IF-03 con nombre/dirección, descripción, servicios e información práctica; los bloques opcionales nulos no generan etiquetas vacías. Un servicio sin nombre usa el nombre de su tipo; los no disponibles permanecen visibles con texto y color diferenciados. Se conserva el tema oscuro, Antonio/Manrope, tokens, layout, enlace de salto, regiones y retorno mediante `Link`. Las cuadrículas pasan a dos columnas desde `48rem` y los servicios a tres desde `72rem`, sin alturas rígidas. La ausencia de imágenes se representa sin utilizar recursos ilustrativos como fotografías reales; no se crean controles de mapas, agenda o aparcamiento fuera de alcance.

Las pruebas controladas de cliente y página comprueban representación, estados, cancelación y caché por ID. Las suites actuales de React/PostgreSQL aislado y Playwright verifican el recorrido público con fixtures, inactivos, nulos e indisponibilidad; la antigua lectura opcional de desarrollo se retiró. Los procedimientos están en la [guía local](11_entorno_local.md#9-integración-pública-aislada-de-i015) y los resultados históricos de I01.4/I01.5 conservan su contexto en la bitácora. No se acredita aprobación estética definitiva, accesibilidad completa ni CLS.

---

## 4. Organización del backend y diseño general de la API

**CONFIRMADO:** la organización general del backend y la comunicación mediante API HTTP con intercambio principalmente JSON se establecen en AT-02. Node.js, Express 5 y JavaScript quedan seleccionados mediante AT-03. AT-06 concreta las responsabilidades internas del backend en 4.1. AT-07 establece el estilo y los principios comunes de la API en 4.2. AT-08 confirma la validación de entradas y el mecanismo común de errores en 4.3. AT-20 establece los registros técnicos y el diagnóstico en 4.4.

**Estado del diseño HTTP:** convenciones y contratos definidos en el documento 09, con API-B01–API-B12 definidos documentalmente y revisión transversal cerrada en API-B13. La implementación utiliza las convenciones de AT-07 y los errores de AT-08 en los recorridos acreditados. La organización interna se recoge en AT-06.

La definición partirá de R01–R12 y CU-01 a CU-29. Los módulos ilustrativos empleados durante el análisis no constituyen un inventario técnico definitivo.

---

### 4.1. AT-06 · Organización interna del backend por módulos funcionales

**Estado:** CONFIRMADO

El backend se organizará por ámbitos funcionales, agrupando los archivos relacionados con cada uno. Esta decisión concreta la organización del monolito modular de AT-02 sobre Node.js y Express 5 de AT-03, con cuatro responsabilidades diferenciadas:

| Responsabilidad | Función                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------ |
| Rutas           | Definir los endpoints HTTP y conectar los middleware correspondientes                            |
| Controladores   | Interpretar las peticiones HTTP, delegar en los servicios y preparar las respuestas              |
| Servicios       | Implementar y coordinar las reglas de negocio, las comprobaciones necesarias y las transacciones |
| Repositorios    | Encapsular las consultas SQL y las operaciones de persistencia mediante `pg`, conforme a AT-04   |

La lógica de negocio de los servicios será independiente de Express y de los objetos HTTP. Las consultas SQL permanecerán en los repositorios, sin distribuirse entre rutas, controladores y servicios.

Los servicios podrán coordinar operaciones de distintos repositorios. Cuando participen en una misma transacción, todos utilizarán la conexión compartida conforme a AT-04, para confirmar o revertir conjuntamente la operación completa. Se mantienen las garantías de 5.4 del modelo de datos para membresías, créditos, reservas y auditoría, relacionadas con R03, R04, R10 y R12 y reflejadas, entre otros, en CU-11 y CU-25. La separación de responsabilidades no divide una operación funcional en transacciones independientes.

**Modularidad y evolución:** cada módulo podrá incorporar los servicios, controladores o repositorios que su complejidad justifique; no se exige crear exactamente cuatro archivos por módulo. Se favorecerán límites funcionales claros, dependencias comprensibles entre módulos y reutilización de servicios de negocio, evitando acoplamientos innecesarios y dependencias circulares. La estructura deberá permitir incorporar funcionalidades del alcance y ampliar módulos sin reorganizaciones generales innecesarias.

Como convención física, se agrupan las operaciones por responsabilidad dentro de cada módulo, evitando un archivo por operación cuando no aporta cohesión. `establishments` utiliza `establishments.routes.js`, `establishments.controller.js`, `establishments.repository.js`, `establishments.mapper.js` y `establishments.validation.js`, con listado y detalle juntos en cada responsabilidad. Cinco archivos no constituyen una obligación para otros módulos: se dividirán cuando tamaño, complejidad o cohesión lo justifiquen. Los servicios seguirán incorporándose cuando coordinen reglas o transacciones, sin capas que solo deleguen consultas. Se conservan SQL en repositorios y conversiones de representación en mappers.

**Concreción de I05.1:** `backend/src/modules/parking/` agrupa consultas, alta y edición por estas responsabilidades, reutilizando autenticación, contexto administrativo y auditoría. Las mutaciones comparten conexión y transacción READ COMMITTED, coordinan las raíces y el bloque y recuentan confirmadas tras esperar; se reutiliza la exclusión GiST existente. `frontend/src/features/parking/` reúne IF-18/IF-23; los estilos compartidos con administración pasan al ancestro `features/workspace.module.css` y la consulta administrativa de establecimientos a `features/establishments/administration.js`, sin alterar servicios de créditos ni decisiones AT. El [cierre local](10_bitacora_de_desarrollo.md#i051--cierre-local-de-gestión-y-disponibilidad-de-aparcamiento) delimita las pruebas realizadas y la integración pendiente con confirmaciones/cancelaciones; no valida el protocolo global de AT-21.

La infraestructura común incluirá los mecanismos compartidos necesarios, como conexiones PostgreSQL, configuración, middleware HTTP y logging técnico común de AT-20. Se mantendrán coherentes los mecanismos transversales de autorización y auditoría ya documentados, sin añadir abstracciones innecesarias. No se introducirán microservicios, frameworks internos, sistemas de inyección de dependencias ni patrones adicionales sin una necesidad concreta.

**Justificación:** separar HTTP, lógica de negocio y persistencia facilita el mantenimiento y la ampliación funcional y favorece las pruebas independientes de los servicios. Mantiene la coherencia con el frontend React y con Express, `pg` y Dbmate, respetando sus responsabilidades ya confirmadas. Permite evolucionar con una complejidad proporcionada al TFG y sin imponer una estructura rígida. Esta organización facilita la evolución, pero no garantiza que futuros cambios tecnológicos o de escala puedan realizarse sin refactorizaciones.

**Consecuencias arquitectónicas:** rutas y controladores resolverán la interacción HTTP y delegarán el comportamiento funcional en servicios reutilizables; los repositorios concentrarán el acceso SQL. La coordinación entre ámbitos deberá respetar las comprobaciones de negocio, autorización y auditoría comunes y los límites transaccionales existentes. La elección de responsabilidades no confirma contratos internos ni mecanismos concretos de validación, seguridad o concurrencia.

El sistema de módulos JavaScript queda confirmado como ESM mediante AT-16, en 3.7.

**PENDIENTE:** inventario definitivo de módulos funcionales; estructura concreta de carpetas y nombres de archivos; contratos internos, que podrán concretarse progresivamente durante el diseño detallado y la implementación; implementación de los endpoints y contratos definidos en el documento 09; esquemas Zod y aplicación de las validaciones y errores según AT-08, en 4.3; middleware concretos de autenticación y autorización; concreciones y validación de concurrencia, bloqueos y reintentos según AT-21; y organización y configuración de pruebas según AT-17, en 9.2.

---

### 4.2. AT-07 · API HTTP orientada a REST y basada en estándares

**Estado:** CONFIRMADO

CafeRacer utilizará una API HTTP orientada a REST, intercambiando principalmente JSON entre el frontend React y el backend Express. Se establecerán convenciones uniformes para todo el diseño de la API, priorizando estándares abiertos y prácticas ampliamente reconocidas del sector, en coherencia con AT-01–AT-06.

**Principios de diseño:**

- Utilizar los métodos HTTP de acuerdo con sus semánticas estándar.
- Representar preferentemente los recursos mediante rutas coherentes. Se admitirán endpoints de acciones explícitas cuando expresen mejor operaciones de negocio complejas ya previstas, como confirmar membresías, cancelar reservas o transferir créditos.
- Mantener criterios consistentes de nomenclatura, parámetros, estructuras JSON, respuestas y códigos HTTP, evitando convenciones particulares para cada módulo sin justificación.
- Basar los mecanismos de error, validación y documentación en estándares existentes siempre que resulten adecuados, conforme al principio transversal del apartado 2.
- Mantener los contratos HTTP separados de los servicios de negocio, conforme a AT-06, y favorecer una API comprensible, mantenible y reutilizable por posibles clientes futuros.

**Referencias técnicas:**

- [RFC 9110 · HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html): semántica de los métodos y códigos HTTP.
- [RFC 9457 · Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html): formato estándar para detalles de errores HTTP.
- [OpenAPI Specification](https://spec.openapis.org/oas/latest.html): descripción formal de contratos de API HTTP.

Estas referencias orientarán las decisiones posteriores. Su mención no implica adoptar todas sus características ni seleccionar una versión de OpenAPI o sus herramientas. AT-08 concreta el uso de RFC 9457 para errores; el catálogo y los contratos detallados están definidos en el documento 09, con el dominio estable de las URI de problema todavía pendiente según API-37.

**Justificación:** una base común de estándares y convenciones facilita comprender, mantener y reutilizar los contratos entre clientes y servidor. Reduce diferencias innecesarias entre módulos y permite expresar las operaciones del dominio sin forzarlas a convenciones rígidas que compliquen el alcance del TFG. La posible reutilización por otros clientes es un criterio de diseño, sin incorporar nuevas funcionalidades o integraciones.

**Consecuencias arquitectónicas:** rutas y controladores adaptarán los contratos HTTP a los servicios de negocio definidos en AT-06. Las convenciones comunes deberán conservar las autorizaciones, validaciones obligatorias y garantías transaccionales existentes; elegir un estilo de API o un código HTTP no garantiza por sí solo su cumplimiento. El diseño de las operaciones complejas partirá de los requisitos y casos de uso vigentes, sin modificar sus efectos funcionales.

Los estados de implementación de endpoints, validación, errores, paginación, filtros y autorización se detallan por bloque en el documento 09. Permanecen pendientes el dominio estable de API-37, la versión, herramientas y mantenimiento de OpenAPI y la validación global de reintentos y respuestas ambiguas según AT-21.

---

### 4.3. AT-08 · Validación de entradas y gestión centralizada de errores

**Estado:** CONFIRMADO

Se utilizará Zod para validar los datos externos recibidos por el backend mediante esquemas declarativos y reutilizables. La validación comprobará la estructura, los tipos y las restricciones de formato o valores que correspondan, antes de ejecutar las operaciones de negocio. Zod se utilizará directamente desde JavaScript, sin introducir TypeScript, conforme al lenguaje confirmado en AT-03.

Los esquemas se organizarán de forma coherente con los módulos funcionales de AT-06, sin añadir una capa arquitectónica ni exigir un archivo independiente por esquema. Se reutilizarán cuando resulte conveniente, manteniendo una utilización deliberadamente sencilla, sin mecanismos complejos de abstracción o validación genérica salvo necesidad justificada. La [documentación oficial de Zod](https://zod.dev/) confirma su uso desde JavaScript.

**Responsabilidades diferenciadas:**

- **Validación de entrada:** Zod comprobará que los datos externos cumplen el contrato esperado.
- **Autenticación y autorización:** los mecanismos correspondientes comprobarán identidad y permisos según los requisitos y actores documentados.
- **Reglas de negocio:** los servicios aplicarán las condiciones funcionales, como disponibilidad, créditos o restricciones de membresía, manteniendo su lógica independiente de Express y de los objetos HTTP.
- **Integridad y concurrencia:** PostgreSQL y la coordinación transaccional mantendrán las garantías del modelo de datos, con la conexión compartida de AT-04 cuando corresponda.

Estas responsabilidades no constituyen nuevas capas. Zod no sustituye la autorización, las comprobaciones de negocio, las restricciones SQL ni las transacciones de membresías, créditos, reservas y auditoría, vinculadas a R02, R03, R04, R10 y R12 y a 5.4 del modelo de datos.

**Gestión centralizada de errores:** el backend utilizará un mecanismo común basado en el middleware de errores de Express 5. Se aprovechará la propagación automática de los errores lanzados o rechazos de las promesas devueltas por sus manejadores asíncronos, sin bibliotecas adicionales para envolverlos, conforme a la [documentación de errores de Express 5](https://expressjs.com/en/guide/error-handling/).

El mecanismo distinguirá errores de entrada, autorización, negocio y fallos técnicos para asignar respuestas y códigos HTTP coherentes y evitar tratamientos inconsistentes entre módulos. Las respuestas públicas no expondrán consultas SQL, trazas internas, credenciales ni otra información sensible. El diagnóstico técnico se mantendrá separado de la auditoría funcional de R12; un fallo técnico no se registrará como una operación funcional completada. La biblioteca y estrategia de logging se concretan mediante AT-20, en 4.4, sin diseñar un sistema propio de excepciones.

**Respuestas de error HTTP:** se adopta [RFC 9457 · Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html), con el tipo de contenido `application/problem+json`. AT-08 concreta así la referencia de errores de AT-07, conforme al principio transversal de estandarización del apartado 2. El formato permitirá respuestas consistentes y comprensibles para React y posibles clientes futuros; sus tipos de problema, extensiones, campos adicionales, mensajes y correspondencia con códigos HTTP están definidos en los contratos del documento 09, con el dominio estable de API-37 pendiente.

**Justificación:** los esquemas legibles y reutilizables reducen validaciones manuales repetitivas y favorecen su consistencia. Zod incorpora una dependencia, considerada justificada por la reducción de código propio; su uso no añade una capa ni acopla la lógica de negocio a Express. Aprovechar el mecanismo de errores de Express 5 y un estándar de respuestas facilita incorporar módulos y clientes con una complejidad proporcionada al TFG.

**Consecuencias arquitectónicas:** la entrada HTTP se validará antes de delegar la operación funcional y la representación pública de los errores se resolverá mediante el mecanismo común. Los servicios conservarán las responsabilidades de AT-06 y las garantías transaccionales de AT-04. Elegir estas herramientas y el formato no acredita que los mecanismos estén implementados o probados.

**PENDIENTE:** ampliar los esquemas Zod y el mecanismo inicial de errores de I01.1, descrito en 4.5, conforme a los contratos del documento 09, incluidas validaciones y conversiones de los demás endpoints; fijar el dominio estable de API-37; evolución de archivos y logging; middleware concretos de autenticación y autorización; coordinación técnica de idempotencia, reintentos y resultados ambiguos según AT-21; y configuración y procedimientos de pruebas según AT-17. Las definiciones HTTP ya confirmadas se conservan.

---

### 4.4. AT-20 · Registros técnicos y diagnóstico de errores

**Estado:** CONFIRMADO

Pino será la biblioteca común de logging técnico del backend Node.js y Express 5:

| Ámbito                        | Decisión                                       |
| ----------------------------- | ---------------------------------------------- |
| Biblioteca                    | Pino                                           |
| Formato                       | JSON estructurado                              |
| Niveles principales           | `error`, `warn`, `info`, `debug`               |
| Correlación                   | Identificador de petición HTTP                 |
| Destino                       | Salida estándar del proceso Node.js            |
| Consulta en producción        | Registros de ejecución de Vercel               |
| Protección de datos           | Exclusión y ocultación de información sensible |
| Auditoría funcional R12       | Mecanismo independiente                        |
| Servicios externos de logging | Ninguno                                        |
| Coste adicional previsto      | 0 €                                            |

**Justificación:** Pino permite generar registros estructurados y procesables, utilizar niveles configurables e incorporar contexto técnico y mecanismos de ocultación de campos sensibles. Es compatible con Node.js 24 y ESM de AT-16 y permite escribir en salida estándar, adecuada al entorno Vercel previsto. Reduce la necesidad de construir un logger propio y mantiene una complejidad proporcionada al TFG. Se toman como referencias [Pino](https://getpino.io/) y su [API oficial](https://github.com/pinojs/pino/blob/main/docs/api.md); la versión concreta y la compatibilidad del conjunto deberán verificarse al implementar.

Se valoraron el uso directo de `console.log` y bibliotecas como Winston. Se elige Pino para mantener registros uniformes sin añadir funcionalidades de gestión de destinos que CafeRacer no necesita inicialmente. No se modifica el mecanismo HTTP de errores de AT-08 ni se seleccionan herramientas adicionales.

**Logging técnico y auditoría funcional:**

- **Logging técnico:** facilitará el diagnóstico del funcionamiento y de los fallos. Podrá recoger errores inesperados, fallos de conexión o persistencia, conflictos técnicos de transacciones, problemas con servicios externos e incidencias operativas relevantes durante el procesamiento de peticiones, con información segura y necesaria.
- **Auditoría R12:** conservará las operaciones funcionales relevantes en PostgreSQL, con registro obligatorio cuando corresponda, integración transaccional, conservación, integridad y minimización conforme al RFTP y al modelo de datos. Los logs técnicos no la sustituirán ni duplicarán innecesariamente sus registros. Un error técnico no se registrará como una operación funcional completada.

**Organización y responsabilidades:** se utilizará una configuración centralizada de Pino, accesible a los módulos del backend conforme a AT-06. Se mantendrán formatos y niveles coherentes, evitando instancias o configuraciones independientes innecesarias. Se incorporará contexto útil sin repetir el mismo error en distintas capas salvo que se aporte información nueva. Registrar internamente un error y responder por HTTP serán responsabilidades distintas; la lógica de negocio permanecerá independiente del destino de los logs. La estructura física del módulo y una eventual biblioteca adicional de integración HTTP siguen pendientes.

**Niveles principales:**

- `error`: fallos técnicos que impiden completar una operación o requieren investigación.
- `warn`: situaciones anómalas o recuperables que merecen atención.
- `info`: acontecimientos operativos relevantes.
- `debug`: detalle técnico para diagnóstico.

Los niveles serán configurables por entorno, evitando depuración innecesaria en producción. No se fija una política exacta ni un catálogo definitivo de acontecimientos. La clasificación distinguirá fallos técnicos y respuestas funcionales esperadas: una validación rechazada no necesita tratarse como un fallo interno.

**Correlación HTTP:** se utilizarán identificadores de petición para facilitar el seguimiento de errores. El identificador no contendrá datos personales ni secretos; las cabeceras externas no serán confiables automáticamente. I01.1 concreta UUID v4 generado por el servidor para cada petición, contexto de logger asociado y devolución mediante `X-Request-ID`, sin reutilizar el valor enviado por el cliente ni añadir extensiones al cuerpo RFC 9457. El alcance implementado se describe en 4.5; la correlación distribuida permanece fuera de esta concreción.

**Protección de datos:** conforme a AT-09, AT-18, AT-19 y R12, se aplicará minimización desde el origen. No se registrarán:

- Contraseñas ni sus hashes, cookies o identificadores secretos de sesión y tokens CSRF.
- Claves de API, credenciales PostgreSQL, cadenas de conexión con credenciales ni tokens de Vercel Blob.
- Cabeceras completas que puedan contener información sensible, cuerpos completos de peticiones o respuestas ni datos personales innecesarios para diagnosticar.

Se utilizarán exclusión y ocultación de campos cuando corresponda. La ocultación ofrecida por Pino será complementaria a evitar incorporar datos sensibles al registro. Se revisará la serialización de errores para no filtrar secretos en mensajes, objetos o trazas, tomando como referencia la [guía de logging de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

**Express y errores HTTP:** la integración mantendrá las convenciones de AT-07 y la validación y gestión centralizada con RFC 9457 de AT-08. Los registros internos podrán contener información técnica adicional solo si es segura y necesaria; las respuestas públicas no expondrán trazas internas, consultas SQL, credenciales ni detalles sensibles del servidor. La integración concreta de middleware, serializadores, identificadores de petición y tratamiento de excepciones seguirá pendiente, sin duplicar el registro de un mismo fallo al atravesar capas.

**Destino y Vercel:** los registros técnicos se enviarán a la salida estándar del proceso Node.js y en producción se consultarán mediante los [registros de ejecución de Vercel](https://vercel.com/docs/logs), conforme al despliegue de AT-11. No se dependerá de archivos locales persistentes en Vercel Functions ni se incorporarán inicialmente servicios externos de observabilidad, bases de datos de logs, plataformas de monitorización, sistemas propios de agregación o búsqueda ni herramientas de pago.

El volumen deberá ser proporcionado y ajustarse a las cuotas y condiciones del alojamiento, manteniendo el objetivo económico del apartado 2. No se presupone retención ilimitada ni disponibilidad permanente de los registros; conservación, consulta y consumo real deberán verificarse.

**Consecuencias arquitectónicas:** los módulos utilizarán el mecanismo técnico común con contexto seguro y criterios de severidad coherentes; el diagnóstico interno, la respuesta HTTP y la auditoría R12 conservarán responsabilidades separadas. La configuración dependerá del entorno y no exigirá infraestructura adicional. No se altera la persistencia ni la coordinación transaccional de la auditoría y no se presentan registros o herramientas como implementados o probados.

**Pruebas previstas:** conforme a AT-17, comprobar niveles adecuados, identificador de petición cuando corresponda, registro de fallos técnicos relevantes, ausencia de información sensible, serialización segura de excepciones, separación de R12, respuestas HTTP sin detalles internos y nivel configurado por entorno. Al desplegar se comprobará también el funcionamiento en Vercel. No se crean identificadores RFTP ni se declaran pruebas implementadas o ejecutadas.

**PENDIENTE:** extender la configuración inicial de Pino y su integración HTTP de 4.5 a los módulos que se implementen; revisar campos y diagnóstico seguro según necesidades reales, niveles y volumen por entorno; tratamiento general de excepciones y rechazos no controlados; conservación y consulta según Vercel; pruebas de integración completas; y verificación de comportamiento y consumo real en producción. Estas concreciones se resolverán progresivamente durante la implementación.

---

### 4.5. Concreciones iniciales de I01.1

`GET /api/v1/establishments` incorpora el módulo [`establishments`](../backend/src/modules/establishments/), con rutas, controlador, repositorio y mapper, sin servicio de mera delegación. El repositorio utiliza el pool `pg` existente y SQL estático sobre `public.establishments`: solo activos, orden por `lower(est_trade_name)` y desempate por `est_id`. El mapper conserva exactamente las cinco propiedades de API-09/API-157, convierte localmente coordenadas a números y representa el identificador como string sin pasar por `Number`. No se modifican parsers globales de `pg`, esquema, índices, permisos, seeds ni configuración privada.

Zod 4.6.7 valida un objeto estricto vacío antes de consultar el repositorio. Los nombres de consulta se obtienen de `URLSearchParams` sobre la URL original para rechazar también nombres especiales, repetidos o posteriores al límite del parser de Express. Todo parámetro produce `400` con incidencias `source: query`, nombre de campo y código público `unknown_field`. El middleware común aprovecha los rechazos asíncronos nativos de Express 5 y devuelve `application/problem+json` con `about:blank`, `title`, `status` y `detail` en español, sin SQL, trazas ni secretos. Se traduce además el error de JSON mal formado y se incorpora un fallback HTTP genérico `404`, sin implementar el detalle individual.

La clasificación inicial reserva `503` a los SQLSTATE PostgreSQL `53300` (`too_many_connections`) y `57P03` (`cannot_connect_now`), según el [catálogo oficial de PostgreSQL 18](https://www.postgresql.org/docs/18/errcodes-appendix.html). Los demás fallos inesperados, incluidos errores de autenticación, SQL y errores de red genéricos como `ECONNREFUSED` o `ETIMEDOUT`, producen `500`. No se infieren reintentos ni `Retry-After` y un fallo no se transforma en un listado vacío. Otros casos temporales requerirán identificación justificada al implementarse.

Pino 10.4.0 se configura en [`logging/logger.js`](../backend/src/logging/logger.js), con JSON a stdout, nivel `LOG_LEVEL` o `info`, sin hostname ni PID. La petición incorpora UUID v4 propio y logger hijo; se registra finalización con método, patrón local de ruta declarada, estado y duración, sin URL original, parámetros, cabeceras ni cuerpos. Las validaciones se registran a nivel `warn` y el fallo técnico a nivel `error` una sola vez en el manejador, además del evento de finalización. El arranque y los errores de clientes inactivos del pool utilizan el mismo logger. Los errores se serializan únicamente como tipo y código técnico; las rutas de redacción protegen campos sensibles conocidos. Cuando no hay mensaje explícito se impide que Pino copie automáticamente `err.message` a `msg`, utilizando un mensaje técnico fijo. No se añade integración HTTP adicional, observabilidad externa ni auditoría funcional R12.

La comprobación HTTP puntual utiliza un servidor temporal y la configuración privada existente, sin editarla: `caferacer_dev`, como `caferacer_app`, está vacía y devuelve realmente `200` con `items: []`. Los rechazos de consulta, la correlación y la protección de logs se verifican por HTTP; el resumen con datos y los errores técnicos se comprueban con dobles controlados del pool, diferenciados de PostgreSQL real. La primera comprobación detectó la copia automática del mensaje de error en Pino y se corrigió antes de la ejecución satisfactoria. No se alteran datos para preparar escenarios: exclusión de inactivos y ordenación con registros reales, y la batería completa de integración aislada, quedan para I01.5. La intervención I01.1 no implementó I01.2 ni frontend; la ampliación posterior se registra en 4.6.

---

### 4.6. Ficha pública de I01.2

`GET /api/v1/establishments/:id` amplía el módulo existente con [controlador](../backend/src/modules/establishments/establishments.controller.js), [repositorio](../backend/src/modules/establishments/establishments.repository.js) y [mapper de detalle](../backend/src/modules/establishments/establishments.mapper.js), sin capa de servicio de mera delegación. El repositorio ejecuta dos consultas sencillas con `$1` y el identificador suministrado separadamente, conforme a [pg](https://node-postgres.com/features/queries): primero el establecimiento activo y, solo si existe, sus servicios unidos a `service_types`. No se filtra por disponibilidad. El SQL ordena por `lower(stp_name) ASC`, `esv_name ASC NULLS LAST` y `esv_id ASC`, conforme a API-44; no añade una normalización del nombre propio no prevista en el contrato. Son lecturas mediante el pool existente, sin introducir una transacción funcional ni prometer una instantánea común frente a cambios concurrentes.

La [validación del módulo](../backend/src/modules/establishments/establishments.validation.js) utiliza Zod antes de SQL. Conserva el identificador como string: comprueba dígitos ASCII y ausencia de ceros iniciales y compara longitud y orden decimal con `9223372036854775807`, sin convertir a `Number`. El cero y los decimales canónicos superiores al máximo producen `out_of_range`; los demás formatos rechazados producen `invalid_format`, con `source: path` y `field: id`. La comprobación estricta de consultas de I01.1 se comparte con el listado sin cambiar su respuesta. Si Express rechaza la codificación de un parámetro antes de ejecutar Zod, el router traduce únicamente ese error de decodificación a `HttpError` con `400` e incidencia estructurada; los errores internos conservan el tratamiento común.

El detalle devuelve directamente las once propiedades de API-10–API-13. Reutiliza el mapper de resumen para identificador, dirección y coordenadas; las cinco propiedades informativas y los textos opcionales del servicio mantienen `null`, y una colección vacía mantiene `services: []`. Los identificadores anidados conservan strings. La ausencia de fila activa genera el mismo `404` sin consultar servicios, tanto si el identificador no existe como si corresponde a un inactivo. Se reutilizan sin modificación el manejador RFC 9457, los criterios `500`/`503`, la correlación y el logging seguro de I01.1.

Las [pruebas HTTP con Supertest y pool controlado](../backend/tests/establishments-errors.test.js) cubren parametrización, errores, correlación y logging seguro. La [integración con PostgreSQL aislado](../backend/tests/establishments-postgres.test.js) comprueba las representaciones y la ordenación real, los servicios, nulos, inactivos y validación previa a SQL. Se retiraron el ejecutor HTTP de `node:test` y la lectura puntual de desarrollo; las ejecuciones anteriores permanecen en la bitácora. Los comandos actuales se concentran en la [guía local](11_entorno_local.md#9-integración-pública-aislada-de-i015).

---

## 5. PostgreSQL, persistencia, migraciones y transacciones

**CONFIRMADO — heredado:** las restricciones declarativas y las invariantes transaccionales tienen responsabilidades distintas. Créditos, reservas, membresías y auditoría deben confirmar o revertir conjuntamente los efectos que corresponda, según [el apartado 5.4 del modelo de datos](05_modelo_de_datos.md#54-transacciones-concurrencia-y-reglas-del-backend).

**CONFIRMADO:** la biblioteca de acceso a PostgreSQL y el uso de SQL directo se establecen en AT-04, en 5.1; la gestión de migraciones mediante Dbmate, en AT-05, en 5.2; y Neon Free, PostgreSQL 18 y la estrategia de conexiones, en AT-12, en 5.3. AT-21 concreta la estrategia transaccional, de concurrencia e idempotencia en 5.4. Las concreciones de persistencia y configuración y las verificaciones conservan los pendientes de 5.1–5.4.

**PROPUESTO — heredado:** el orden común de bloqueos de [5.4.11](05_modelo_de_datos.md#5411-propuesta-común-de-orden-de-bloqueos-y-dependencias) requiere validación con la estrategia de AT-21. No se presenta como protocolo definitivo; se conservan los bloqueos de cuenta y el orden de cuentas de transferencias ya confirmados en 5.4.3–5.4.4.

El DDL inicial, su ejecución con Dbmate y las verificaciones SQL locales están realizados en I00.2. Las transacciones funcionales completas y las garantías del protocolo global siguen pendientes, sin reabrir el esquema relacional.

La carga técnica independiente de establecimientos completa tres locales activos con sus cuentas a cero, nueve tipos y dieciocho servicios en `caferacer_dev`, con datos aprobados. Málaga y Granada se añaden en una transacción que conserva todos los registros previos de Sevilla y reutiliza sus tipos. Utiliza el rol migrador para preparar el catálogo sin ampliar los permisos de aplicación. El [procedimiento](11_entorno_local.md#51-establecimientos-aprobados-de-demostración) distingue esta preparación de los futuros servicios administrativos y de la semilla mínima de I00.2. Las [comprobaciones del catálogo](10_bitacora_de_desarrollo.md#datos-de-demostración--catálogo-completo-de-establecimientos) leen como `caferacer_app` y verifican SQL, listado ordenado, tres fichas API y tres tarjetas React en jsdom con HTTP real. El modo de verificación del cargador realiza lecturas secuenciales sobre su única conexión `pg`, evitando consultas simultáneas sobre un mismo cliente. La aprobación visual y la regresión local con PostgreSQL aislado se registran en el cierre de entrega. Las pruebas iniciales sobre bases vacías conservan su contexto histórico.

---

### 5.1. AT-04 · Acceso a PostgreSQL mediante `pg` y SQL directo

**Estado:** CONFIRMADO

Se utilizará `pg` (node-postgres) para acceder a PostgreSQL desde la aplicación Node.js de AT-03, dentro del backend monolítico modular de AT-02. Las operaciones de persistencia utilizarán SQL directo y consultas parametrizadas, sin incorporar un ORM ni un query builder.

**Consultas y organización:** el texto SQL y los valores de entrada se suministrarán separadamente mediante los parámetros de `pg`, evitando concatenar esos valores en las consultas. Las consultas y operaciones de persistencia se organizarán de forma mantenible dentro del backend, sin distribuir SQL directamente por los controladores HTTP. La distribución definitiva de archivos y módulos sigue pendiente; esta decisión no implica construir un ORM propio ni una capa genérica de abstracción innecesaria.

**Conexiones y transacciones:**

- El acceso habitual utilizará conexiones reutilizables mediante `pg.Pool`.
- Cada transacción explícita adquirirá una conexión del pool y la mantendrá durante toda la operación. Todas las consultas que participen en ella, incluidas las delegadas a otras operaciones de persistencia, utilizarán esa misma conexión. No se repartirán sus consultas mediante llamadas independientes a `pool.query`.
- El backend gestionará explícitamente `BEGIN`, `COMMIT` y `ROLLBACK` cuando corresponda, y la liberación correcta de la conexión tanto al completar la operación como ante errores. El tratamiento de fallos deberá preservar las garantías de integridad y concurrencia del modelo de datos; elegir el driver y mantener una conexión no demuestra por sí solo que esas garantías estén implementadas o probadas.

Estas reglas se apoyan en la documentación oficial de node-postgres sobre [consultas parametrizadas](https://node-postgres.com/features/queries), [pool de conexiones](https://node-postgres.com/features/pooling) y [transacciones](https://node-postgres.com/features/transactions).

**Justificación:** se prioriza la simplicidad del stack y se evitan dependencias y abstracciones que no estén suficientemente justificadas para el proyecto. El acceso directo a PostgreSQL conserva el control explícito de consultas, restricciones y operaciones transaccionales. Facilita analizar y preparar las pruebas de las operaciones sensibles a concurrencia de membresías, créditos, reservas y auditoría, relacionadas con R03, R04, R10 y R12, y demostrar conocimientos de SQL, bases de datos relacionales y desarrollo backend propios del TFG.

Se valoraron Kysely y Prisma, pero no se consideran necesarios para los requisitos y criterios actuales. La principal contrapartida de la elección es tener que escribir y mantener las consultas SQL y organizar correctamente el código de persistencia; se asume esa responsabilidad para el alcance de CafeRacer.

**Consecuencias arquitectónicas:** las operaciones de persistencia que formen una misma unidad transaccional deberán compartir la conexión adquirida, también cuando colaboren distintos módulos del backend. La parametrización y el uso del pool complementan las validaciones, autorización, restricciones y coordinación de negocio existentes; no sustituyen esas responsabilidades ni resuelven automáticamente la concurrencia. Se mantienen las garantías del apartado 5.4 del modelo de datos y D01–D08.

La estrategia de aislamiento inicial, bloqueos, reintentos e idempotencia queda confirmada mediante AT-21, en 5.4; la conexión compartida de AT-04 se mantiene.

**Dependencias identificadas al elegir el acceso SQL:** concreciones de Neon y PostgreSQL 18 según AT-12, en 5.3; concreciones de migraciones pendientes de AT-05 según 5.2; organización definitiva de archivos y módulos de persistencia; configuración del pool, límites de conexiones y tiempos de espera; validación del aislamiento inicial y concreciones de bloqueos, reintentos, interbloqueos y resultados ambiguos según AT-21, en 5.4; distribución precisa de garantías entre SQL, restricciones y servicios; configuración y procedimientos de pruebas de integración y concurrencia según AT-17; y configuración de PostgreSQL en desarrollo y producción. El protocolo global conserva su estado de propuesta. I04 e I05 verifican cruces concretos con PostgreSQL real.

---

### 5.2. AT-05 · Gestión de migraciones PostgreSQL con Dbmate

**Estado:** CONFIRMADO

Se utilizará Dbmate para gestionar las migraciones del esquema PostgreSQL mediante archivos SQL versionados. La decisión mantiene el uso de SQL directo de AT-04, sin incorporar un ORM ni una abstracción adicional del esquema.

**Gestión y evolución del esquema:**

- Los archivos de migración formarán parte del repositorio y su evolución se controlará mediante Git.
- Dbmate registrará las versiones aplicadas en su tabla técnica `schema_migrations` y determinará las pendientes a partir de los archivos disponibles. Las migraciones pendientes se aplicarán en orden de versión.
- Se aprovechará la ejecución transaccional que Dbmate proporciona por defecto para PostgreSQL, por archivo de migración, salvo que alguna operación concreta requiera justificadamente otro tratamiento.
- Las migraciones ya aplicadas se conservarán sin alterar su contenido. Los cambios posteriores del esquema se introducirán mediante nuevas migraciones.
- El proceso deberá permitir reconstruir el esquema desde una base de datos vacía y reproducir su evolución en los distintos entornos. Esta capacidad deberá verificarse durante la implementación y las pruebas.

El funcionamiento de las versiones, la tabla técnica y las transacciones se apoya en la [documentación oficial de Dbmate](https://github.com/amacneil/dbmate).

**Justificación:** Dbmate permite mantener SQL directo y un historial de migraciones sin desarrollar un sistema propio. Facilita la creación y actualización reproducible de PostgreSQL y el control de sus cambios mediante Git, reduciendo el trabajo manual y los errores asociados a ejecutar scripts individualmente. Se considera una solución sencilla, mantenible y proporcionada al alcance del TFG de DAW.

Se valoraron la ejecución manual mediante `psql` y `node-pg-migrate`. Se elige Dbmate por su equilibrio entre simplicidad y gestión automática de versiones, sin exigir definir las migraciones mediante JavaScript.

**Consecuencias arquitectónicas:** Dbmate gestiona la estructura de PostgreSQL y el backend Express utiliza `pg` y consultas parametrizadas según AT-04. La tabla técnica `schema_migrations` se contabiliza por separado de las 23 tablas funcionales. El inventario de columnas y relaciones se mantiene en el [modelo de datos](05_modelo_de_datos.md).

Las migraciones materializarán las restricciones documentadas en 5.3 del modelo de datos. Sus transacciones de ejecución no sustituyen las transacciones funcionales de créditos, reservas, membresías y auditoría de 5.4, ni resuelven el aislamiento, los bloqueos o los reintentos del backend. Elegir la herramienta no acredita que el esquema esté implementado ni que sus garantías estén probadas.

#### Concreciones aprobadas para I00.2

La [migración inicial](../backend/db/migrations/20261105195930_initial_schema.sql) materializó 23 tablas, 206 columnas y 51 FK. La [migración aditiva de imágenes](../backend/db/migrations/20261122000000_image_variants.sql) eleva el total a 210 columnas. La migración y los permisos están verificados en `caferacer_test` y `caferacer_dev`. [`schema.sql`](../backend/db/schema.sql) se genera desde pruebas. La presencia de las cinco migraciones y los permisos efectivos de las cuatro columnas de miniatura se verificaron por lectura en Neon Production el 04/12/2026, según el [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final).

Se confirma el siguiente orden de creación, respetando las dependencias del modelo:

1. `establishments`.
2. `service_types`.
3. `files`.
4. `merchandise_products`.
5. `users`.
6. `memberships`.
7. `membership_requests`.
8. `membership_periods`.
9. `establishment_services`.
10. `credit_accounts`.
11. `routes`.
12. `route_points`.
13. `events`.
14. `organized_rides`.
15. `parking_blocks`.
16. `reservations`.
17. `credit_movements`.
18. `operation_records`.
19. `establishment_images`.
20. `route_images`.
21. `event_images`.
22. `organized_ride_images`.
23. `merchandise_product_images`.

La autorreferencia de `credit_movements` se conserva; las reservas preceden a sus movimientos y no incorporan referencias inversas nuevas. La reversión elimina las tablas propias en orden inverso, sin `CASCADE` indiscriminado, y conserva la extensión compartida `btree_gist`. La reversión y reconstrucción se probaron exclusivamente en `caferacer_test`; en desarrollo solo se aplicó la migración. Los cambios posteriores utilizarán nuevas migraciones; las aplicadas no se modificarán.

**Aplicación reproducible local:** el [ejecutor de materialización](../backend/db/security/development-materialization.js) dispone de etapas `preflight`, `migrate`, `permissions` y `verify`, con destino predeterminado a `caferacer_dev` y opción explícita `--repro` restringida a `caferacer_repro`; verifica base y rol antes de operar, ejecuta Dbmate con bloqueo de migración y sin volcado, y aplica el mismo SQL de permisos validado. El ejecutor de permisos de pruebas mantiene su restricción a `caferacer_test`. Se conservan por separado la [evidencia de desarrollo](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/backend/db/security/development-materialization.results.json) y la [reproducción integral](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/backend/db/security/reproduction-materialization.results.json). El [procedimiento local](11_entorno_local.md#7-reproducción-integral-en-una-base-independiente) acredita esquema, permisos y carga persistente desde una base independiente vacía, previamente creada por el usuario, sin modificar desarrollo o pruebas. La creación administrativa de roles y bases no se ha automatizado completamente. La materialización posterior de PostgreSQL en Neon está completada conforme al [procedimiento y estado de I06.5](11_entorno_local.md#11-materialización-en-neon--i065); el despliegue de la aplicación en Vercel permanece pendiente.

**Política de `schema.sql`:** se genera automáticamente mediante el comando oficial `dbmate dump` y se versiona en Git como representación del esquema resultante. No debe editarse manualmente. Las migraciones Dbmate siguen siendo la fuente de verdad para evolucionar y reproducir el esquema; el volcado no las sustituye ni constituye un procedimiento alternativo de aprovisionamiento. Incluye la estructura y versión de `schema_migrations`, sin datos funcionales, propietarios ni ACL; la política de permisos permanece separada. Los ejecutores validados conservan `--no-dump-schema` y la regeneración se realiza expresamente desde `caferacer_test` tras comprobar las migraciones aplicadas, conforme al [procedimiento local](11_entorno_local.md#41-generación-y-versionado-de-schemasql). Esta concreción sustituye la decisión previa de omitir el volcado y conserva AT-05.

**Datos mínimos de integración:** el procedimiento local incluye una carga separada de las migraciones para dos establecimientos ficticios y sus cuentas a saldo cero, comprobada con `caferacer_app` en tres transacciones revertidas sobre `caferacer_test` y confirmada persistentemente una vez en `caferacer_repro`. No requiere permisos adicionales; las cuatro filas se conservan únicamente en la base de reproducción y se verifican desde una conexión posterior. La carga mínima en desarrollo no se ha ejecutado; el catálogo aprobado de tres establecimientos y las consultas públicas posteriores se materializan separadamente según el apartado 5 y la bitácora, sin reinterpretar como nuevas ejecuciones las pruebas de I00.2.

---

### 5.3. AT-12 · PostgreSQL gestionado mediante Neon

**Estado:** CONFIRMADO

Neon será el proveedor de PostgreSQL gestionado en producción, utilizando **Neon Free** mientras satisfaga las condiciones del despliegue académico gratuito. Se confirma **PostgreSQL 18** como versión principal, con actualizaciones menores de mantenimiento compatibles, conforme al [soporte de versiones de Neon](https://neon.com/docs/postgresql/postgres-version-support). El backend Express de producción desplegado en Vercel se conectará a esta instancia mediante `pg` de AT-04; se mantienen Dbmate para migraciones (AT-05) y la persistencia de sesiones en PostgreSQL (AT-09).

**Justificación:** Neon permite utilizar PostgreSQL gestionado sin administrar un servidor propio, con clientes PostgreSQL estándar e integración disponible con Vercel. Mantiene la coherencia con Node.js, Express y `pg`, SQL estándar, restricciones, transacciones y migraciones versionadas, sin incorporar un ORM, un SDK específico de Neon ni servicios adicionales de autenticación. Neon Free responde al [condicionante económico del apartado 2](#2-objetivos-y-criterios-de-arquitectura), sujeto a cuotas cuya suficiencia debe verificarse. La elección conserva las 23 tablas funcionales, las 51 relaciones y D01–D08.

**Estrategia de conexiones confirmada:**

- **Backend Express:** utilizará `pg.Pool` y preferentemente el endpoint de conexión agrupada de Neon mediante PgBouncer. Cada transacción adquirirá una única conexión y la compartirá durante toda la operación entre los repositorios participantes, conforme a AT-04 y AT-06.
- **Migraciones Dbmate:** utilizarán conexión directa a PostgreSQL, sin pasar por el endpoint agrupado en modo transaccional. Se ejecutarán mediante un procedimiento controlado, separado de las peticiones HTTP y del despliegue automático ordinario. Se conserva el registro técnico `schema_migrations`.
- **Sesiones:** `express-session` y `connect-pg-simple` mantendrán PostgreSQL como almacenamiento compartido. Su configuración deberá ser compatible con la infraestructura de conexiones elegida; esa compatibilidad debe comprobarse.

La [agrupación de conexiones de Neon](https://neon.com/docs/connect/connection-pooling) utiliza PgBouncer en modo transaccional. Las operaciones que dependan del estado de sesión SQL, los bloqueos consultivos de sesión y otras características incompatibles requieren precauciones y evaluación específica; no se presupone que una sesión SQL persista entre transacciones. La conexión directa de migraciones es coherente con esas limitaciones y con los bloqueos de ejecución documentados por Dbmate. No se fijan todavía tamaños de pool, tiempos de espera ni parámetros concretos.

**Materialización y compatibilidad:** la base PostgreSQL 18.6 en Neon está materializada y su catálogo y permisos están verificados según el [registro de I06.5](10_bitacora_de_desarrollo.md#i065--materialización-de-postgresql-en-neon), incluidas PK, 51 FK, CHECK, unicidades, índices y exclusiones. Esta comprobación estructural no acredita pruebas remotas de comportamiento de fecha, hora, `NUMERIC`, `UUID` o JSONB, ni de transacciones, bloqueos y concurrencia de 5.4 del modelo. La [relación de extensiones de Neon](https://neon.com/docs/extensions/pg-extensions) y la [documentación de `btree_gist` en PostgreSQL 18](https://www.postgresql.org/docs/18/btree-gist.html) siguen siendo referencias de soporte, separadas de los resultados ejecutados. Se mantiene el carácter propuesto del protocolo global de bloqueos de 5.4.11.

**Estado y pendientes:** proyecto CafeRacer, rama `production`, región Frankfurt y base `neondb` PostgreSQL 18.6 materializados, con migraciones y políticas de permisos aplicadas y verificadas el 10/11/2026. El [cierre técnico de I06.5](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico) acredita el recorrido funcional con Vercel y cuatro migraciones aplicadas en Neon en esa comprobación inicial. El [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) acredita las cinco migraciones vigentes y los permisos de las columnas WebP. Quedan abiertas la evaluación del pool y de la recuperación tras inactividad, las copias y restauración, las verificaciones remotas de concurrencia y el consumo de cuotas. La [guía de conexiones de Vercel](https://vercel.com/kb/guide/connection-pooling-with-functions) es la referencia para `attachDatabasePool` cuando proceda.

---

### 5.4. AT-21 · Transacciones, concurrencia e idempotencia

**Alcance local de I03.5:** la desactivación coordina la fila del establecimiento con la confirmación existente de aparcamiento y revalida las reservas y el estado tras adquirir el bloqueo; la actualización y la auditoría confirman o revierten juntas. La [bitácora](10_bitacora_de_desarrollo.md#i035--cierre-local-de-gestión-de-establecimientos-y-servicios) distingue la prueba PostgreSQL previa de la integración posterior. Las confirmaciones de eventos y salidas deberán integrarse en esa coordinación; el protocolo global de 5.4.11 y AT-21 sigue pendiente de validación.

**Verificación local de I05.7:** `8bc9f76` comprueba cruces de confirmaciones, cancelaciones, edición, membresía y reintegros mediante esperas PostgreSQL observadas; la [bitácora](10_bitacora_de_desarrollo.md#i057--verificación-conjunta-y-cierre-local-de-i05) delimita ejecuciones y resultados. En ese cierre no validaba íntegramente el protocolo propuesto en 5.4.11 ni la desactivación, incorporada después en I06.4.

**Estado:** CONFIRMADO

Se confirma la siguiente estrategia arquitectónica, sin introducir Redis, colas, nuevas bibliotecas de coordinación ni tablas adicionales:

| Aspecto                   | Decisión                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| Aislamiento inicial       | `READ COMMITTED`                                                                                     |
| Coordinación concurrente  | Bloqueos explícitos de filas de PostgreSQL                                                           |
| Gestión transaccional     | Una conexión `pg` adquirida y compartida durante toda la operación                                   |
| Orden de bloqueos         | Base: propuesta de 5.4.11 del modelo de datos, pendiente de validación                               |
| Comprobaciones de negocio | Revalidar estados, saldos, permisos y disponibilidad tras adquirir los bloqueos correspondientes     |
| Reintentos                | Controlados y limitados desde el backend                                                             |
| Peticiones repetidas      | Reconocer operaciones mediante identidades y estados funcionales persistidos cuando sean suficientes |
| Resultados ambiguos       | Consultar el estado persistido antes de repetir una operación de confirmación incierta               |
| Validación                | Pruebas reales de integración y concurrencia sobre PostgreSQL 18                                     |

**Justificación:** `READ COMMITTED`, bloqueos explícitos y revalidación permiten partir de una estrategia comprensible que utiliza PostgreSQL y `pg` ya seleccionados, conservando el control transaccional de los servicios. Su adecuación debe demostrarse por operación; el aislamiento por sí solo no acredita las invariantes. Se toma como referencia el [aislamiento de transacciones de PostgreSQL 18](https://www.postgresql.org/docs/18/transaction-iso.html). Si el protocolo previsto no proporciona las garantías necesarias, deberá revisarse y justificarse el mecanismo correspondiente.

**Transacciones y responsabilidades:** una operación funcional con cambios en varias entidades que deban ser atómicos utilizará una única transacción PostgreSQL. Los servicios de AT-06 coordinarán todos los repositorios con la misma conexión adquirida, conforme a AT-04. Los efectos se confirmarán conjuntamente o se revertirán ante un fallo, sin confirmaciones parciales, liberando correctamente la conexión al finalizar. Se conservan las reglas de membresías, créditos, reservas y auditoría de [5.4 del modelo de datos](05_modelo_de_datos.md#54-transacciones-concurrencia-y-reglas-del-backend), sin reproducirlas ni modificar su alcance.

**Bloqueos y revalidación:** el orden de [5.4.11 del modelo](05_modelo_de_datos.md#5411-propuesta-común-de-orden-de-bloqueos-y-dependencias) continúa siendo una propuesta técnica pendiente de validación global. I00.2 concreta y prueba de forma focalizada la coordinación mediante usuario, solicitud y cuenta en [5.4.1](05_modelo_de_datos.md#541-confirmación-de-membresías), y el borrado condicionado con FK en [5.4.14](05_modelo_de_datos.md#5414-sustituciones-archivos-compartidos-y-borrado-físico), sin ampliar privilegios. Se conservan el bloqueo de cuenta antes de cobertura y acumulados, el orden entre cuentas de transferencias y la revalidación posterior a las esperas.

**Reintentos e idempotencia:**

- **Conflictos técnicos transitorios:** podrán justificar reintentos controlados y limitados de la transacción completa, incluidas nuevas lecturas y validaciones. Se contemplarán especialmente `40001` (`serialization_failure`) y `40P01` (`deadlock_detected`), según la [documentación de recuperación de PostgreSQL 18](https://www.postgresql.org/docs/18/mvcc-serialization-failure-handling.html). Límites y esperas concretos siguen pendientes.
- **Errores de negocio:** no producirán reintentos automáticos indiscriminados.
- **Peticiones duplicadas:** se impedirán efectos duplicados de operaciones ya confirmadas cuando las identidades, estados persistidos y restricciones funcionales existentes permitan reconocerlas con garantías suficientes.
- **Resultados ambiguos:** ante una confirmación incierta se consultará el estado persistido antes de decidir si puede repetirse con seguridad. Esa consulta no permite asumir una repetición segura sin una identidad y un estado que la justifiquen.

**Transferencias de créditos:** [API-135](api/b04_sistema_de_creditos.md#api-135--idempotencia-mediante-uuid-v4-reutilizable) confirma el UUID v4 generado por el cliente para cada intención y reutilizado al recuperarla o reintentarla. El backend lo valida y lo comparte entre los dos movimientos de [5.4.4 del modelo](05_modelo_de_datos.md#544-transferencias-promocionales), sustituyendo la generación interna anterior. Debe contrastar establecimiento, beneficiario, cantidad y concepto, preservando permisos actuales: con el mismo UUID y datos iguales reconoce la transferencia confirmada sin repetir efectos; con datos distintos responde `409 Conflict`. Las peticiones concurrentes con igual UUID no pueden confirmar dos transferencias. Generar otro UUID representa otra intención y no reconoce la anterior. No se añaden tablas o columnas ni se garantiza ejecución exactamente una vez. API-132 fija `transferOperationId` en el cuerpo JSON estricto; API-133 concreta `201 Created` para una nueva transferencia confirmada y `200 OK` para la repetición reconocida sin efectos adicionales, conservando el resultado histórico del cargo y sin confundirlo con el saldo actual. La idempotencia está implementada y verificada localmente en I04.5. I04.7 acredita concurrencia entre operaciones distintas en los escenarios registrados.

**Consecuencias y validación:** el backend coordinará transacciones y reintentos; los contratos del documento 09 concretan el tratamiento HTTP de los casos repetidos o ambiguos; I04 e I05 acreditan verificaciones locales de transferencias, reservas y cancelaciones, con validación global de AT-21 pendiente. Conforme a AT-17, se comprobarán con PostgreSQL 18 real y conexiones y transacciones independientes, con operaciones realmente solapadas cuando corresponda: última plaza, créditos y movimientos concurrentes, modificaciones y cancelaciones simultáneas, operaciones sobre varias cuentas o recursos, bloqueos implícitos, visibilidad tras esperas e interbloqueos. Se verificará atomicidad, reintentos, ausencia de duplicados y conservación de saldos, aforos e historiales.

**Estado y pendientes:**

- **CONFIRMADO:** estrategia arquitectónica, incluido el aislamiento inicial `READ COMMITTED`.
- **PENDIENTE:** concreción y validación del protocolo global de bloqueos; límites y esperas de reintentos; materialización de los contratos de duplicados y respuestas ambiguas del documento 09; mecanismos específicos por operación; e implementación y ejecución de pruebas. La identidad reutilizable del cliente y los contratos HTTP de API-132/API-133/API-135 ya están confirmados; su implementación y verificación siguen pendientes.
- **VALIDACIÓN FOCALIZADA REALIZADA:** 16 casos con conexiones independientes en `caferacer_test`, 16 esperas observadas y 12 errores FK previstos; no se acredita el protocolo global, los servicios completos, los reintentos ni la concurrencia de transferencias, aforos y cancelaciones. Las evidencias se centralizan en la bitácora.

---

## 6. Autenticación, sesiones y autorización

**CONFIRMADO — heredado:** la autorización se comprueba en el backend y depende de identidad, cuenta activa, membresía, rol, titularidad y establecimiento cuando proceda, conforme a [actores y permisos](02_actores_y_permisos.md#14-autorización) y R02. La interfaz y las FK no sustituyen esas comprobaciones.

El acceso utiliza correo y contraseña conforme a R02. Argon2id está seleccionado para las contraseñas en [5.5 del modelo de datos](05_modelo_de_datos.md#55-seguridad-y-control-de-acceso-a-los-datos).

**CONFIRMADO:** AT-09 establece las sesiones gestionadas por el servidor en 6.1 y AT-19 concreta la estrategia CSRF en 6.2. Las versiones, configuración e integración efectiva conservan los pendientes de ambos apartados.

---

### 6.1. AT-09 · Autenticación y sesiones gestionadas por el servidor

**Estado:** CONFIRMADO

**Diseño confirmado:** el acceso mediante correo electrónico y contraseña de R02 y CU-07 utilizará sesiones gestionadas por el backend con `express-session`. Las contraseñas se protegerán y verificarán mediante Argon2id, conforme a la decisión heredada del modelo de datos. El navegador conservará una cookie con un identificador de sesión opaco; la información de sesión permanecerá en almacenamiento controlado por el servidor.

Las sesiones se almacenarán en PostgreSQL mediante `connect-pg-simple`, como adaptador de `express-session`; la compatibilidad local verificada y la evolución de la implementación se recogen en 6.3. No se utilizarán JWT autocontenidos ni Redis para el mecanismo inicial. Las responsabilidades de ambas bibliotecas se describen en la [documentación de express-session](https://expressjs.com/en/resources/middleware/session/) y de [connect-pg-simple](https://github.com/voxpelli/node-connect-pg-simple).

**Persistencia e implicaciones arquitectónicas:** el almacenamiento será compartido y no dependerá de la memoria de una instancia concreta de Node.js. Esto permitirá estudiar posteriormente varias instancias del backend, sin confirmar ahora esa topología de despliegue. La tabla de sesiones es infraestructura técnica ajena a las 23 tablas funcionales, como `schema_migrations`. La primera etapa de I02 incorpora `public.http_sessions` mediante Dbmate; sus concreciones y pruebas locales se recogen en 6.3. No modifica los modelos conceptual y lógico-relacional ni el inventario de 206 columnas y 51 relaciones funcionales.

La integración se realizará en el monolito modular de AT-02 sobre Express 5 de AT-03, manteniendo la separación entre HTTP y servicios de AT-06. El almacenamiento técnico de sesiones y su configuración de conexiones deberán ser coherentes con el acceso PostgreSQL de AT-04 y las conexiones de AT-12, sin sustituir las transacciones funcionales existentes. Los contratos HTTP y el tratamiento de errores respetarán AT-07 y AT-08; sus concreciones HTTP para autenticación están definidas en API-B02. La implementación local y sus límites se distinguen en 6.3 del diseño general.

**Seguridad y autorización:**

- La cookie utiliza la configuración de producción de API-53, con `HttpOnly`, `Secure` y `SameSite=Lax`; su materialización local y comprobaciones se recogen en 6.3, sin acreditar despliegue HTTPS.
- Las operaciones que modifiquen datos tendrán protección frente a CSRF mediante la estrategia confirmada en AT-19, en 6.2. `SameSite` no se considerará una defensa universal suficiente; se toma como referencia la [guía de prevención de CSRF de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
- Tras completar correctamente la autenticación se regenerará el identificador de sesión.
- Las sesiones estarán sujetas a expiración e invalidación. El cierre de sesión será efectivo mediante invalidación de la sesión del servidor, de modo que las peticiones privadas posteriores requieran autenticación.
- El backend comprobará el estado actual de la cuenta y los permisos necesarios en cada operación protegida, aplicando rol, establecimiento y membresía conforme a los actores y requisitos existentes. Una sesión válida acredita la identidad autenticada, sin conceder autorización automática para todas las operaciones.
- En I02 la desactivación completa de R10F05T02 permanecía pendiente; I06.4 la incorpora después. I02 verifica la invalidación compartida por credenciales y cambios de rol/asignación, así como la eliminación de sesiones residuales al reactivar cuentas; comprobar la cuenta activa no sustituye la desactivación transaccional.
- Se protegerán los identificadores de sesión y las credenciales frente a exposición accidental, también en respuestas, registros técnicos y auditoría funcional.

Estas garantías definen el diseño confirmado; su implementación y las pruebas locales tienen el alcance indicado en 6.3 y no se atribuyen automáticamente a las bibliotecas elegidas.

**Justificación:** las sesiones de servidor permiten invalidación y control centralizado y facilitan gestionar cierre de sesión, cuentas desactivadas y cambios de autorización. Evitan introducir mecanismos adicionales de revocación y renovación propios de determinados diseños con JWT. PostgreSQL aprovecha una infraestructura ya seleccionada y un almacenamiento compartido favorece la posible ampliación futura del backend. Redis no aporta actualmente una ventaja que justifique otro servicio. La elección mantiene una complejidad proporcionada al TFG y evita desarrollar un gestor de sesiones propio. Las sesiones web no impiden incorporar mecanismos de autenticación adicionales ante necesidades futuras justificadas, sin confirmarlos en esta decisión.

**Alcance posterior de I06.4:** `472964a` coordina desactivación, reservas futuras, reintegros, sesiones y auditoría en una transacción; `9ef0deb` integra IF-27. La [bitácora](10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas) describe la evidencia y el [modelo](05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones) recoge la concreción temporal. La validación global de AT-21 y 5.4.11 sigue pendiente.

**Estado de implementación y pendientes:** I02 verifica localmente Argon2id, registro, login/logout, contexto vigente, límites/actividad de API-75, invalidación por credenciales y cambios administrativos implementados, API-80, consulta administrativa, roles/asignaciones, reactivación y auditoría. El [cierre I02.6](10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad) no incluye API-73/I06.4, la ejecución manual de la asignación del primer administrador ni permisos de módulos futuros. Configuración de secretos, conexiones, proxies, HTTPS y limpieza garantizada en serverless continúan pendientes.

---

### 6.2. AT-19 · Protección frente a CSRF

**Estado:** CONFIRMADO

**Diseño confirmado:** se utilizará el **Synchronizer Token Pattern**, mediante tokens CSRF asociados a las sesiones gestionadas por el backend:

| Ámbito                           | Decisión                                        |
| -------------------------------- | ----------------------------------------------- |
| Protección principal             | Token CSRF sincronizado con la sesión           |
| Almacenamiento del lado servidor | Sesión gestionada por Express y PostgreSQL      |
| Entrega al frontend              | Respuesta controlada de la API del mismo origen |
| Envío en operaciones protegidas  | Cabecera HTTP personalizada                     |
| Almacenamiento en React          | Memoria temporal                                |
| Defensas complementarias         | Cookies SameSite y comprobación del origen      |
| Gestión de errores               | Mecanismo común de AT-08                        |
| Biblioteca de implementación     | node:crypto y middleware acotado; I02           |
| Coste adicional                  | Ninguno                                         |

**Justificación:** el patrón encaja con las sesiones de servidor persistidas en PostgreSQL de AT-09 y con React y Express bajo el mismo origen de AT-13. Permite comprobar que las peticiones protegidas aportan el token correspondiente a su sesión antes de ejecutar efectos de negocio. Concreta la protección CSRF ya exigida, tomando como referencia las recomendaciones de [OWASP sobre prevención de CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), sin modificar la autenticación ni añadir mecanismos de identidad o servicios de pago.

**Funcionamiento general:**

1. El backend establecerá un token aleatorio generado mediante mecanismos criptográficamente seguros y asociado a la sesión correspondiente, que lo conservará del lado servidor.
2. React lo obtendrá mediante una operación controlada de la API del mismo origen.
3. El frontend mantendrá el token temporalmente en memoria.
4. Las peticiones protegidas incluirán el token en la cabecera `X-CSRF-Token`, confirmada en API-55.
5. Express validará el token recibido contra el asociado a la sesión antes de ejecutar la operación protegida, utilizando comparaciones seguras cuando corresponda.
6. Si falta el token o falla la comprobación, rechazará la operación sin modificaciones funcionales y sin exponer el valor esperado ni detalles internos del mecanismo.

**Operaciones protegidas:** la protección se aplicará a las peticiones HTTP que puedan modificar el estado de la aplicación, en particular `POST`, `PUT`, `PATCH` y `DELETE`. Se contemplarán las operaciones de registro, autenticación y cierre de sesión que correspondan. `GET`, `HEAD` y `OPTIONS` no ejecutarán modificaciones funcionales de negocio. Las excepciones deberán justificarse expresamente y contar con garantías equivalentes cuando corresponda; no habrá una exclusión general por módulo.

La obtención inicial del token podrá requerir establecer una sesión técnica antes de iniciar sesión. Este diseño no alterará las reglas funcionales del RFTP ni otorgará una identidad autenticada por obtener el token. API-54 define `GET /api/v1/auth/csrf` como endpoint de entrega; la implementación local inicial se recoge en 6.3.

**Ciclo de vida e integración con sesiones:** se mantienen `express-session`, la persistencia PostgreSQL, las cookies `HttpOnly` y `Secure` en HTTPS, la política `SameSite` adecuada, la regeneración tras autenticación correcta, la invalidación al cerrar sesión y la autorización efectiva de AT-09. La integración deberá permitir obtener el token antes de autenticarse, renovarlo o sustituirlo al regenerar o cambiar la sesión e invalidar el anterior cuando deje de corresponder a la sesión activa. Contemplará recuperación controlada y rechazo de tokens incorrectos, caducados o de otra sesión. No se fija una rotación temporal independiente del ciclo de vida de las sesiones.

**React y funciones compartidas de acceso HTTP:** las funciones reutilizables con `fetch` de AT-14 incorporarán el token en las operaciones protegidas, evitando duplicar este tratamiento en cada componente y manteniendo el mismo origen de AT-13:

- Conservar el token solo temporalmente en memoria, sin `localStorage`, `sessionStorage` ni IndexedDB.
- No incluirlo en URLs o parámetros de consulta, ni registrarlo en logs o herramientas de trazabilidad.
- No enviarlo a dominios o proveedores externos.
- Actualizarlo o descartarlo al cambiar la sesión o la identidad autenticada.
- Mantener la protección en las mutaciones de TanStack Query y la política de reintentos de AT-14, sin repetir indiscriminadamente operaciones sensibles tras un error CSRF.

**Defensas complementarias:** se conservarán `SameSite`, `HttpOnly` para impedir el acceso directo a la cookie de sesión desde JavaScript y `Secure` en HTTPS. Se comprobará el origen mediante `Origin` y, cuando corresponda, `Referer`, con criterios explícitos para los orígenes confiables y el tratamiento seguro de peticiones sin información suficiente. La configuración local se concreta en 6.3; la configuración remota permanece pendiente conforme a AT-18. Se evitará la exposición accidental de tokens y secretos y se mantendrán validación y autorización en el backend. El token sincronizado será la protección principal; `SameSite` no será suficiente como única defensa.

**Errores y recuperación:** conforme a AT-07 y AT-08, los errores CSRF rechazarán la operación antes de sus efectos mediante un código HTTP adecuado y una respuesta RFC 9457 compatible con el mecanismo centralizado. No expondrán el token esperado, secretos de sesión ni detalles internos de seguridad. El frontend deberá poder informar y recuperar el estado de forma controlada. API-55 y API-79 definen el rechazo `403 Forbidden` y la recuperación controlada; las convenciones de problemas se recogen en API-B01. La implementación local y sus límites se describen en 6.3; no acreditan los restantes servicios ni el despliegue.

**Archivos:** las operaciones de la API que autoricen acciones sensibles de Vercel Blob estarán sujetas a estas garantías cuando corresponda. Las cargas mediante el backend definidas en API-262 deberán respetar autenticación, autorización y CSRF; el token interno no se transmitirá al proveedor externo. Se mantienen el almacenamiento privado y la validación de archivos confirmados.

**Consecuencias arquitectónicas:** el backend comprobará la protección antes de delegar los efectos funcionales y el cliente centralizará el envío y la gestión temporal del token. El mecanismo complementa autenticación y autorización; no sustituye permisos, reglas de negocio ni la coordinación transaccional de membresías, créditos, reservas y auditoría. No se añaden requisitos funcionales ni mecanismos innecesarios. El diseño por sí solo no acredita ejecución; la implementación y las comprobaciones locales se describen en 6.3.

**Pruebas previstas:** conforme a AT-17, comprobar peticiones con token válido, ausente, incorrecto, caducado o de otra sesión; cambio y regeneración de sesión; operaciones antes y después de autenticarse; invalidación tras cerrar sesión; orígenes no autorizados; ausencia de modificaciones funcionales ante rechazos; compatibilidad con los errores comunes; y ausencia de exposición de tokens. Las pruebas HTTP de integración utilizan Vitest y Supertest. Esta relación conserva los escenarios previstos en el diseño, sin crear identificadores RFTP ni acreditar por sí sola su ejecución; los resultados locales se referencian en 6.3.

**Estado de implementación y pendientes:** la protección local se integra con login/logout, cambios de identidad y los flujos React existentes conforme a API-55/API-79, según 6.3. La verificación conjunta del alcance local se completó en I02.6. Las comprobaciones puntuales de sesión en Production dejan abierta la evaluación transversal de CSRF, orígenes, proxies y HTTPS.

---

### 6.3. Infraestructura local de sesiones y CSRF: primera etapa de I02

**Estado:** PRIMERA ETAPA HISTÓRICA DE INFRAESTRUCTURA Y PRUEBAS LOCALES, SIN LOGIN NI REGISTRO EN AQUEL MOMENTO; EVOLUCIÓN POSTERIOR IMPLEMENTADA, CON ROLES, ADMINISTRACIÓN Y CIERRE DE I02 PENDIENTES.

La primera etapa incorporó `express-session` 1.19.0 y `connect-pg-simple` 10.0.0, con licencias MIT, comprobados mediante ejecución sobre Node.js 24.22.2, Express 5.3.0, `pg` 8.23.1 y PostgreSQL 18.6. Se utiliza el pool existente y la interoperabilidad ESM de Node con ambas bibliotecas CommonJS. Las opciones y requisitos se contrastan con [express-session](https://expressjs.com/en/resources/middleware/session/) y [connect-pg-simple](https://github.com/voxpelli/node-connect-pg-simple#readme); los ejemplos del adaptador se basan en Express 4 y la compatibilidad con Express 5 se acredita mediante las pruebas locales, no por esa referencia.

**Persistencia y permisos:** la migración `20261108101921_http_sessions.sql` añade `public.http_sessions` con `sid VARCHAR` como PK, `sess JSON` y `expire TIMESTAMP(6) WITHOUT TIME ZONE`, todos no nulos, e índice sobre caducidad. Sigue el formato requerido por el adaptador sin la opción obsoleta OIDS. No añade FK funcionales, identidades ni secuencias; la migración inicial permanece intacta. La reversión elimina únicamente esta tabla, sin CASCADE. La aplicación no crea tablas automáticamente: `createTableIfMissing=false`. Una [política técnica separada](../backend/db/security/session-privileges.sql), con las guardas de destino/propietario de AT-18, concede SELECT, INSERT de sus tres columnas, UPDATE de `sess`/`expire` y DELETE. Deniega UPDATE de `sid`, DDL, TRUNCATE, privilegios adicionales y delegación. No amplía derechos funcionales ni acceso a `schema_migrations` o secuencias. Migración y permisos están aplicados en desarrollo y pruebas; reproducción conserva su estado histórico anterior.

La verificación actual utiliza comprobaciones estructurales y de permisos relevantes, sin contratos criptográficos ni matrices exhaustivas. La cadena conocida añade posteriormente `20261108185602` y `request_rate_limits` para API-80, sin alterar las 23 tablas funcionales. Los inventarios distinguen estas dos tablas técnicas y `schema_migrations`; las herramientas conservan las guardas de destino. `schema.sql` se genera con Dbmate/pg_dump, conforme a AT-05; procedimientos y límites de aplicación en cada entorno se consultan en la [guía local](11_entorno_local.md#10-sesiones-postgresql-y-csrf-primera-etapa-de-i02).

**Configuración:** `SESSION_SECRET` es obligatorio, privado, estable entre reinicios y de al menos 32 bytes generados criptográficamente. No se genera un secreto nuevo al arrancar ni se utiliza MemoryStore como alternativa. `APP_ORIGIN` fija un único origen autorizado: por defecto, `http://localhost:5173` en local; en producción debe ser HTTPS. Solo en Vercel Production, con `VERCEL=1`, `VERCEL_ENV=production` y `NODE_ENV=production`, su ausencia permite obtener `https://` más el hostname validado de `VERCEL_PROJECT_PRODUCTION_URL`. Un valor explícito conserva prioridad y no se sustituye si es inválido. No se utiliza Host ni ninguna cabecera del cliente para elegir el origen. La variable de dominio está disponible también en Preview, por lo que no basta para habilitar ese fallback, según las [variables de sistema de Vercel](https://vercel.com/docs/environment-variables/system-environment-variables). La cookie local se llama `caferacer.sid`; en producción, `__Host-caferacer.sid`. Es persistente, HttpOnly, SameSite=Lax, Path=/ y sin Domain; Secure se exige cuando el origen configurado es HTTPS y siempre en producción.

**Entrada específica de Vercel:** [src/vercel.js](../backend/src/vercel.js) activa un [adaptador de petición](../backend/src/security/vercel-boundary.js) antes de sesiones, cron y límites de solicitudes. Vercel [sirve sus despliegues mediante HTTPS y redirige HTTP antes de invocar la aplicación](https://vercel.com/docs/cdn-security/encryption); el adaptador refleja ese transporte público en `req.protocol`, sin consultar X-Forwarded-Proto ni alterar el socket. Para `req.ip` valida una única IP de X-Forwarded-For, que Vercel sobrescribe para impedir suplantaciones según sus [cabeceras de petición](https://vercel.com/docs/headers/request-headers); mantiene así el origen de los buckets del rate limiting. No se activa por cabeceras, no se asumen rangos IP ni saltos y `trust proxy` permanece desactivado. `TRUST_PROXY` debe estar vacío en Vercel; los recorridos locales y proxies genéricos conservan la configuración explícita por IP/CIDR, sin confianza universal. Este tratamiento depende de la entrada pública del CDN de Vercel prevista en Services, sin bindings ni accesos directos alternativos al backend.

La primera preparación de Vercel habilita el backend únicamente en Production: Preview, Development de Vercel o un entorno desconocido responden 503 sin acceder a sesiones, cron ni persistencia, hasta preparar recursos aislados conforme a AT-18. En Production, la ausencia de una IP de plataforma válida también impide procesar la petición. El servidor local conserva su arranque y sus comprobaciones de transporte. Las pruebas de regresión utilizan HTTP y persistencia simulada; posteriormente se acredita manualmente el recorrido productivo de registro, login, sesión tras recarga y logout según el [primer despliegue funcional](10_bitacora_de_desarrollo.md#i065--primer-despliegue-funcional-en-vercel). Permanecen pendientes la inspección específica de cookies, redirección HTTPS y resistencia a cabeceras suplantadas. En Preview se observaron rechazos HTTP 503 en las dos rutas comprobadas. Las variables requeridas se recogen en la [guía de preparación](11_entorno_local.md#12-preparación-del-backend-en-vercel-services).

**Middleware y CSRF:** la correlación precede a comprobación de origen, carga de sesión, control de caducidad y validación CSRF; estas defensas preceden al parser JSON y a los manejadores funcionales. Los errores terminan en el mecanismo RFC 9457 común. Health y API-B01 no crean ni consultan sesiones; las consultas privadas de sesión y perfil sí pasan por su procesamiento. `GET /api/v1/auth/csrf` crea, cuando hace falta, una sesión técnica anónima y persiste antes de responder. Devuelve únicamente `csrfToken`, con Cache-Control: no-store, sin autenticar ni conceder permisos. El token contiene 32 bytes aleatorios de node:crypto codificados en base64url; no hay dependencia CSRF adicional ni rotación temporal independiente. Las mutaciones requieren X-CSRF-Token, formato acotado y comparación timingSafeEqual con el token almacenado; el rechazo es 403 sin revelar el valor esperado. Origin debe coincidir exactamente; si falta en una mutación, Referer debe permitir acreditar ese mismo origen. La ausencia de ambos, Origin null, un origen distinto o Sec-Fetch-Site cross-site se rechazan. La obtención GET tolera la ausencia habitual de Origin, pero rechaza uno ajeno. No se habilita CORS general.

**API-75 en los recorridos implementados:** `resave=false`, `saveUninitialized=false`, `rolling=false` y `disableTouch=true` evitan renovaciones automáticas. Se mantienen 14 días de inactividad y 30 absolutos desde la autenticación. El login establece ese contexto y las lecturas automáticas no renuevan actividad; las operaciones elegibles la registran explícitamente, como la edición del perfil. La primera etapa ejercitó primitivas y fechas técnicas; las implementaciones posteriores incorporan el recorrido autenticado sin acreditar observación durante semanas ni comportamiento remoto.

**Evolución local de I02:** [auth](../backend/src/modules/auth/auth.routes.js) y [users](../backend/src/modules/users/users.routes.js) incorporan registro, sesiones, perfil, credenciales y administración. El módulo [audit](../backend/src/modules/audit/audit.service.js) registra únicamente cambios efectivos de roles/asignaciones y activaciones, dentro de su transacción. API-72 y activación bloquean actor y afectado por ID ascendente, después la sesión del actor, y revalidan permisos tras las esperas; las pruebas cubren cruces con login y credenciales. React añade IF-27 parcial y REC-02 para las tres rutas privadas actuales, con TanStack Query, limpieza privada y confirmación/recuperación sin repetición automática. API-80 reutiliza contadores PostgreSQL. El [seguimiento](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) conserva los límites de este cierre local; no valida el protocolo global de AT-21 ni el despliegue.

El [registro histórico de la primera etapa](10_bitacora_de_desarrollo.md#i02--primera-etapa-infraestructura-de-sesiones-y-csrf) distinguía los dobles controlados y los sinks técnicos de los servicios todavía no implementados entonces. La evolución y las regresiones posteriores se identifican separadamente en la bitácora. La [guía local](11_entorno_local.md#10-sesiones-postgresql-y-csrf-primera-etapa-de-i02) contiene los comandos, configuración privada y verificaciones. La protección y pruebas locales no acreditan el protocolo global de concurrencia de AT-21 ni despliegue de producción.

---

## 7. Gestión y almacenamiento de archivos

**CONFIRMADO — heredado:** bytes fuera de PostgreSQL en almacenamiento privado; localizador interno, opaco y único; archivos reutilizables y GPX entregado mediante acceso autorizado. La sustitución y limpieza deben respetar referencias e históricos, según [5.3.15](05_modelo_de_datos.md#5315-metadatos-localización-y-validación-de-archivos) y [5.4.14](05_modelo_de_datos.md#5414-sustituciones-archivos-compartidos-y-borrado-físico).

**CONFIRMADO:** Vercel Blob privado es el proveedor de AT-10. El apartado 7.1 delimita la integración verificada en Development y la verificación pendiente en Production.

---

### 7.1. AT-10 · Almacenamiento privado mediante Vercel Blob

**Estado:** CONFIRMADO

Vercel Blob será el proveedor de almacenamiento persistente para los archivos gestionados por CafeRacer. Se utilizará almacenamiento privado, conforme al modelo de datos. La elección es definitiva para el diseño actual; una necesidad técnica posterior que justifique cambiarla requerirá revisar y documentar la evolución de la decisión.

**Responsabilidades y consecuencias arquitectónicas:**

- Los bytes permanecen fuera de PostgreSQL. `files` conserva los metadatos y los localizadores internos según el [modelo físico](05_modelo_de_datos.md#5117-files).
- Las operaciones con el proveedor se encapsularán en funciones de infraestructura sencillas. Los servicios de negocio no dependerán directamente de su SDK. La encapsulación será mínima y permitirá sustituir el almacenamiento ante una necesidad justificada, sin construir un sistema genérico para varios proveedores.
- Las imágenes nuevas se procesan con Sharp y conservan dos WebP privados bajo un único `fil_id`, conforme a [API-B11](api/b11_archivos_e_imagenes.md#api-261--validación-efectiva). Reutilizar el archivo desde otro recurso añade una referencia al mismo registro.
- Las imágenes asociadas a contenido público se entregarán mediante mecanismos controlados por el backend. La entrega de GPX comprobará previamente identidad, cuenta activa y autorización conforme al modelo funcional: membresía en acceso ordinario y desde salidas, con la única excepción de revisión directa por administrador general de [API-183](api/b06_rutas_y_archivos_gpx.md#api-183--descarga-desde-ruta-publicada), integrada en API-270.
- Las sustituciones, eliminaciones y limpieza respetarán las referencias, los históricos y el procedimiento de 5.4.14 del modelo de datos. Los fallos parciales entre PostgreSQL y Blob requerirán coordinación y recuperación, sin asumir transacciones distribuidas automáticas.

La migración amplía `files` con cuatro columnas de miniatura. Se conservan las 23 tablas, las 51 relaciones y la separación entre objetos binarios y metadatos relacionales.

**Justificación:** Vercel Blob ofrece almacenamiento persistente, acceso privado e integración directa con Vercel, con administración mediante su SDK oficial. Encaja con la separación ya confirmada entre metadatos y archivos. Se toman como referencia la [documentación de Vercel Blob](https://vercel.com/docs/vercel-blob) y su [almacenamiento privado](https://vercel.com/docs/vercel-blob/private-storage), sin considerar la elección una implementación o prueba del mecanismo.

El [cierre local de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx) recoge la implementación inicial de carga, galerías, entrega, GPX y mantenimiento. La [revisión posterior](10_bitacora_de_desarrollo.md#revisión-posterior-a-la-segunda-entrega-parcial) distingue las pruebas de Sharp y PostgreSQL con Blob simulado de la entrega de las variantes comprobada en Development. El backend entrega los archivos según API-262 y API-268. Quedan pendientes la verificación productiva de las variantes, el borrado físico real, los límites efectivos de Vercel Functions, las cuotas de AT-11 y el aislamiento remoto de AT-18. El inspector de huérfanos sigue en modo de solo lectura porque no se pueden excluir cargas pendientes.

---

## 8. Seguridad y mecanismos transversales de auditoría

**CONFIRMADO — heredado:** mecanismo común de auditoría, un registro por operación administrativa completa cuando R12 lo exige, minimización de datos y protección de históricos. Se mantienen los 15 códigos y los objetos JSONB opcionales de cambios necesarios definidos en [5.3.16](05_modelo_de_datos.md#5316-registro-común-origen-recurso-y-cambios-mínimos), sin contraseñas, hashes, tokens ni credenciales.

**CONFIRMADO:** AT-18 establece la separación de entornos, la protección de secretos y el principio de mínimo privilegio en 9.3, con roles y privilegios locales materializados y diferenciados de los restantes entornos. AT-19 concreta la protección CSRF transversal en 6.2; no sustituye las validaciones, la autorización ni las garantías transaccionales existentes.

El diagnóstico técnico se establece mediante AT-20, en 4.4, y permanece separado de la auditoría funcional R12 y de sus garantías transaccionales.

**Materialización y pendientes:** el [cierre local de I06.2](10_bitacora_de_desarrollo.md#i062--cierre-local-del-mecanismo-común-de-auditoría) registra el mecanismo común, selección central de campos, auditoría en la misma transacción funcional y comprobaciones PostgreSQL de inmutabilidad. AT-20 conserva el diagnóstico técnico separado, con la implementación descrita en [4.5](#45-concreciones-iniciales-de-i011). I06.3 implementa y verifica localmente las consultas y los dashboards; privilegios y credenciales de otros entornos, validación global de AT-21 y verificaciones transversales mantienen sus pendientes. La bitácora delimita los resultados sin declarar completo R12.

---

## 9. Entornos, pruebas y despliegue

**CONFIRMADO:** Vercel será la plataforma de despliegue, según AT-11, en 9.1. AT-17 confirma la estrategia y las herramientas de pruebas en 9.2 y AT-18, la separación de entornos y la gestión de secretos en 9.3. La configuración efectiva de entornos y herramientas, los procedimientos concretos y las verificaciones conservan los pendientes de estos apartados, tomando como referencia el RFTP y las dependencias de 5.6 del modelo de datos.

La disponibilidad de extensiones, los privilegios, la configuración del almacenamiento y el comportamiento real de transacciones y consultas deberán comprobarse en los entornos elegidos. No se declara infraestructura remota preparada ni verificaciones de persistencia o despliegue ejecutadas. Las comprobaciones de desarrollo local de I00.1 se registran por separado en la [bitácora](10_bitacora_de_desarrollo.md#3-registro-cronológico-de-sesiones).

---

### 9.1. AT-11 · Despliegue de CafeRacer en Vercel

**Estado:** CONFIRMADO

Vercel Hobby será la plataforma y el plan de despliegue de CafeRacer: frontend React + Vite de AT-01 y backend Node.js + Express 5 de AT-03, ejecutado mediante Vercel Functions, con Vercel Blob conforme a AT-10 y PostgreSQL en Neon conforme a AT-12. Se mantienen la comunicación HTTP y la organización de monolito modular de AT-02 y AT-06. El entorno Node.js 24 LTS se concreta mediante AT-16, en 3.7, con configuración efectiva y compatibilidad del conjunto pendientes de verificar. La elección es definitiva para el diseño actual; cualquier cambio posterior deberá justificarse y documentarse.

**Origen y publicación:** se mantendrá un único repositorio de proyecto, `fishellVvv/CafeRacer` en GitHub, como origen del despliegue mediante integración directa GitHub–Vercel. Al incorporar cambios a la rama principal configurada se publicará automáticamente la aplicación, con posibilidad de generar previsualizaciones desde otras ramas y conservando la trazabilidad entre código, commit y despliegue. La [documentación de despliegues desde GitHub](https://vercel.com/docs/git/vercel-for-github) respalda este flujo; la integración y su funcionamiento todavía requieren configuración y verificación.

El mismo origen web para React y la API Express queda confirmado mediante AT-13, en 3.4. Se mantiene como topología preferente un proyecto Vercel; su configuración concreta, los dominios y el enrutamiento combinado deberán materializarse y verificarse conforme a AT-13. AT-18 confirma la separación de entornos y prohíbe el acceso de escritura de Preview a las bases de datos y al almacenamiento de producción; su configuración y aislamiento efectivos conservan los pendientes de 9.3.

**Asignaciones programadas:** [API-136–API-139](api/b04_sistema_de_creditos.md#api-136--ejecución-automática) confirman Vercel Cron Jobs diario con `0 1 * * *` y la ruta técnica Express `GET /api/internal/cron/membership-credits`, protegida con `CRON_SECRET` y cabecera Bearer, sin sesiones de usuario ni CSRF. La [guía de Express](https://vercel.com/docs/frameworks/backend/express#run-scheduled-tasks) respalda la invocación programada de una ruta del backend previsto. Se conservan AT-04/AT-12 para transacciones y AT-13 para excluir `/api/*` del fallback de la SPA. Es una excepción técnica acotada a GET, sin relajar las consultas o mutaciones de usuarios. Las garantías de recuperación y concurrencia se desarrollan en API-138; la configuración y la primera ejecución automática del cron constan en la [anotación final de I06.5](10_bitacora_de_desarrollo.md#primera-ejecución-automática-del-cron--anotación-final), sin evidencia de asignaciones efectivas ni validación exhaustiva de cuotas, duración y demás pruebas; no se añaden servicios ni tablas.

**Persistencia y migraciones:** el despliegue del código será independiente de la persistencia en Neon y Vercel Blob. Las migraciones Dbmate tendrán ejecución separada y controlada con conexión directa, según AT-12; cada despliegue de código no implica una modificación automática del esquema. Se mantiene AT-05 y su historial de migraciones versionadas.

**Justificación:** la plataforma permite reunir el despliegue del frontend y la ejecución del backend Express, integrando los proveedores elegidos y conservando el stack aprobado. Vercel Hobby responde al [condicionante de coste recurrente cero del apartado 2](#2-objetivos-y-criterios-de-arquitectura), sujeto a condiciones y cuotas verificables. Se mantiene una solución proporcionada al proyecto sin introducir otra organización del backend. La [documentación de Express en Vercel](https://vercel.com/docs/frameworks/backend/express) respalda la ejecución mediante Functions; no acredita por sí sola la compatibilidad del conjunto de CafeRacer.

**Comprobaciones técnicas pendientes:**

- Compatibilidad de `pg.Pool` y de la estrategia de conexiones de AT-12 entre Neon y Vercel Functions, manteniendo AT-04.
- Funcionamiento de las sesiones persistidas en PostgreSQL mediante AT-09, cookies seguras, HTTPS, dominios y protección CSRF.
- Procedimiento concreto de ejecución separada de Dbmate, configuración de variables de entorno, secretos y permisos técnicos.
- Adecuación a los [límites de tamaño, duración y recursos de Vercel Functions](https://vercel.com/docs/functions/limitations) y a los requisitos de subida y entrega de archivos de AT-10.

**Consecuencias arquitectónicas:** el diseño detallado adaptará la configuración de ejecución y las conexiones al entorno de Functions, preservando los límites transaccionales, la autorización y la gestión común de errores. El almacenamiento persistente de archivos y sesiones seguirá en Blob y PostgreSQL, respectivamente. La selección de proveedores y del flujo GitHub–Vercel no implica que estén configurados o probados.

El [cierre técnico de I06.5](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico) documenta Vercel Services conectado a Neon, CI en GitHub Actions y comprobaciones mínimas de autenticación y rechazo en Preview. Siguen abiertas la verificación productiva de archivos, la seguridad transversal, la restauración y la suficiencia de las cuotas gratuitas. Las condiciones de coste y uso conservan los límites del apartado 2.

---

### 9.2. AT-17 · Estrategia de pruebas

**Estado:** CONFIRMADO

Se incorporarán pruebas automatizadas progresivamente con cada incremento funcional, utilizando herramientas gratuitas y ejecución inicial en el entorno de desarrollo, sin contratar servicios externos de pruebas.

| Ámbito                   | Herramienta o estrategia                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------- |
| Ejecutor principal       | [Vitest](https://vitest.dev/guide/)                                                               |
| Unitarias de JavaScript  | Vitest                                                                                            |
| Integración del backend  | Vitest                                                                                            |
| HTTP de Express          | [Supertest](https://github.com/forwardemail/supertest)                                            |
| Componentes React        | [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) con Vitest |
| Recorridos completos E2E | [Playwright](https://playwright.dev/docs/intro)                                                   |
| Persistencia             | PostgreSQL 18 aislado                                                                             |
| Preparación del esquema  | Migraciones Dbmate                                                                                |
| Trazabilidad             | Requisitos, funciones, tareas y pruebas del RFTP                                                  |
| Automatización de CI     | GitHub Actions: CI ordinaria en main; evidencia en I06.5                                          |

**Justificación:** la combinación es compatible con Node.js 24 LTS y ESM de AT-16, React y Vite de AT-01 y Express 5 de AT-03, sin modificar el stack ni el despliegue confirmado. Vitest permite compartir ejecutor y convenciones para buena parte de las pruebas de frontend y backend, reduciendo aprendizaje y mantenimiento frente a sistemas principales distintos. Supertest, React Testing Library y Playwright aportan herramientas específicas para HTTP, componentes y navegadores reales. La combinación permite comprobar reglas de negocio independientemente de la interfaz e incorporar pruebas según los requisitos implementados, con complejidad proporcionada al TFG. La compatibilidad de las versiones concretas y del conjunto deberá verificarse durante la implementación; su selección no acredita configuración ni pruebas ejecutadas.

**Tipos de pruebas:**

- **Unitarias:** Vitest comprobará funciones aislables, como cálculos de importes de membresía, validaciones, transformaciones y auxiliares de negocio. Podrán usarse dobles cuando proceda. Una prueba con consultas simuladas no demuestra que PostgreSQL aplique restricciones.
- **Integración del backend:** se distinguirán integración HTTP mediante Express y Supertest, integración con PostgreSQL real, sesiones y autorización, y operaciones transaccionales con varias modificaciones coordinadas. Supertest permitirá comprobar códigos HTTP, respuestas, validaciones, cookies y acceso sin desplegar en Vercel, conforme a AT-08 y AT-09. Las restricciones SQL, bloqueos y consistencia transaccional se comprobarán con PostgreSQL real; las consultas simuladas no son equivalentes.
- **Componentes React:** React Testing Library y Vitest comprobarán comportamiento visible e interacciones: formularios, mensajes de validación, carga, error y acciones disponibles según el contexto y los casos de uso. Se priorizará lo observable por el usuario frente a detalles internos, manteniendo las responsabilidades de navegación y datos de AT-13 y AT-14. I00.3 concreta el entorno DOM simulado y los auxiliares del frontend en [3.9](#39-preparación-parcial-de-i003-navegación-y-proveedores); las pruebas funcionales se incorporarán con sus incrementos.
- **E2E:** Playwright automatizará recorridos seleccionados en navegador real. Registro e inicio de sesión, acceso privado, reserva, consulta y cancelación de reservas y operaciones administrativas representativas son ejemplos ilustrativos, no un inventario definitivo ni sustitutos de los casos de uso. No se duplicarán indiscriminadamente combinaciones cubiertas mediante unitarias o integración.

**PostgreSQL y persistencia:** las pruebas de integración y persistencia utilizarán PostgreSQL 18, coherente con AT-12 y con el acceso `pg` de AT-04, en una base de datos de pruebas independiente y aislada de producción, conforme a la separación de entornos de AT-18:

- Preparar el esquema mediante migraciones Dbmate de AT-05 y emplear datos controlados y reproducibles.
- Limpiar o restablecer el estado entre pruebas para evitar dependencias entre ejecuciones; concretar el mecanismo antes de utilizarlas.
- Diferenciar credenciales y limitar privilegios cuando corresponda. Se prohíben las pruebas destructivas contra producción.
- Verificar PK, FK, nulabilidad, unicidades e índices parciales, XOR, `CHECK` y exclusiones temporales del modelo físico, incluidas las condiciones dependientes de PostgreSQL 18, extensiones y permisos como `btree_gist`.
- Comprobar confirmación y reversión de transacciones completas. Para concurrencia se utilizarán conexiones y transacciones independientes cuando sea necesario, con operaciones realmente solapadas y comprobaciones posteriores del estado persistido.

Las integraciones actuales utilizan PostgreSQL 18 local en una base independiente, según la guía local; la automatización de su aprovisionamiento para CI sigue pendiente. Docker no queda confirmado ni se exige contratar otra base de datos alojada. Se conservan las [restricciones de 5.3](05_modelo_de_datos.md#53-restricciones-índices-y-unicidad) y las [responsabilidades transaccionales de 5.4](05_modelo_de_datos.md#54-transacciones-concurrencia-y-reglas-del-backend) del modelo de datos; el orden global de bloqueos de 5.4.11 mantiene su carácter de propuesta a validar, conforme a la estrategia de AT-21, en 5.4 de este documento.

**Prioridad según riesgos de negocio:**

- **Membresías, reservas y créditos:** comprobar cálculos, condiciones de vigencia, disponibilidad y capacidad, autorización, consumos correctos, devoluciones por cancelación, prevención de duplicados, reversión completa y resultados de operaciones simultáneas. Verificar integridad y límites transaccionales de los servicios de AT-06, sin atribuir estas garantías automáticamente a Express, `pg` o PostgreSQL. El RFTP ya contempla la última plaza concurrente en R10F02T03P08 y la reversión entre reserva y consumo en R10F02T04P04–P05.
- **Autenticación y autorización:** comprobar inicio y cierre de sesión, credenciales incorrectas, cuentas desactivadas, rol, establecimiento asignado al gestor, membresía, recursos privados, protección CSRF y los demás mecanismos confirmados. La comprobación se realizará contra el backend, no solo ocultando elementos de React.
- **Archivos y auditoría:** verificar acceso autorizado a archivos privados, errores de almacenamiento y registro de operaciones conforme a AT-10 y R12, incluida la confirmación o reversión conjunta de operación y auditoría obligatoria. Las pruebas aisladas podrán utilizar dobles controlados del almacenamiento externo; la integración real con Vercel Blob y su comportamiento desplegado requerirán verificaciones específicas.

**Organización, ejecución y trazabilidad:** se mantendrá la cadena `Requisito → Función → Tarea → Prueba → Código → Commit`, utilizando los identificadores y pruebas previstos del [RFTP](03_requisitos_rftp.md) y los [casos de uso](04_casos_de_uso.md) como referencias de alcance. Podrán añadirse pruebas técnicas justificadas al implementar, sin crear ahora casos para completar artificialmente un inventario. Los cambios funcionales deberán acompañarse de las pruebas pertinentes.

Las pruebas serán reproducibles, con datos controlados, independencia entre ellas cuando sea posible y fallos útiles para el diagnóstico. Las unitarias rápidas podrán ejecutarse con mayor frecuencia; integración y E2E se ejecutarán según su coste y las necesidades del incremento. La cobertura se valorará por riesgos y requisitos, sin porcentaje obligatorio ni número fijo de pruebas.

**Automatización y coste:** la CI mínima está implementada en [GitHub Actions](../.github/workflows/ci.yml), con push a `main`, Ubuntu, Node.js 24, `npm ci`, lint, pruebas ordinarias y build, y permisos `contents: read`. La [evidencia de I06.5](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico) registra una ejecución satisfactoria. No activa las pruebas PostgreSQL condicionadas por `CAFERACER_POSTGRES_INTEGRATION`, despliegues, servicios adicionales, umbrales de cobertura ni publicación de informes. El aprovisionamiento de PostgreSQL en CI no forma parte de esta configuración; se conservan sus evidencias locales previas. Las herramientas gratuitas consumen recursos de ejecución y no garantizan capacidad ilimitada; se mantiene el objetivo de alojamiento recurrente de 0 € del apartado 2.

**Evidencias y estado de los resultados:** se distinguirá **previsto** —pruebas identificadas en el RFTP—, **diseñado** —herramientas y estrategia de AT-17—, **implementado** —código de pruebas realmente creado— y **ejecutado y probado** —resultados acreditados mediante ejecución—. La selección de herramientas de AT-17 no acredita por sí sola implementación ni ejecución; las concreciones locales se identifican expresamente, como las pruebas iniciales de frontend de 3.9. Los resultados se registran en la bitácora y se incorporarán a la memoria académica cuando corresponda.

**Concreción de I01.5 y estado actual:** I01.5 incorporó Supertest 7.3.2 en backend y Playwright 1.65.0 en frontend, con Vitest 5.1.0 y versiones verificadas con Node 24.22.2, reutilizando el Vitest existente sin cambiar versiones previas del lockfile. Actualmente `npm test` ejecuta ambos workspaces y las pruebas HTTP de Express utilizan Vitest y Supertest. La integración SQL y React es optativa mediante `CAFERACER_POSTGRES_INTEGRATION=1`; las pruebas ordinarias no leen credenciales ni requieren PostgreSQL. La configuración E2E usa Chrome instalado y contextos temporales, sin automatizar la sesión personal.

Las pruebas específicas permanecen junto a sus componentes; los auxiliares generales del frontend se sitúan en `frontend/tests/`, sus integraciones en `tests/integration/` y Playwright en `tests/e2e/`. Backend mantiene `backend/tests/` y un soporte de PostgreSQL propio. Las suites actuales sustituyen los grandes arneses y el antiguo HTTP de `node:test`; se conservan las guardas puras del cargador de demostración. La [guía local](11_entorno_local.md#82-comprobaciones-actuales-de-compatibilidad) reúne los comandos vigentes.

**Gestión de resultados y referencias técnicas:** se versionan pruebas, migraciones, fixtures, semillas y entradas necesarias. Vitest y Playwright comunican resultados directamente, y los CLI mantienen salida breve y códigos de salida. No hay reporter propio, contratos de huellas del catálogo ni matrices exhaustivas de privilegios. Las comprobaciones se centran en estructuras, restricciones, permisos e integridad relevantes, con PostgreSQL real para riesgos relacionales y concurrentes. Los artefactos temporales de las herramientas permanecen ignorados en `test-results/`; Git conserva antecedentes conforme a [docs/12](12_auditoria_de_evidencias.md). Las migraciones y el volcado generado mantienen la política de AT-05.

El [procedimiento de I01.5](11_entorno_local.md#9-integración-pública-aislada-de-i015) concreta las guardas de destino, preflight y fixtures sobre `caferacer_test`. Para mantener el pool real y la autenticación de aplicación, las fixtures se confirman con migrador y se eliminan selectivamente al terminar; no se sustituye la persistencia por consultas simuladas. Los `500`/`503` y fallos técnicos de interfaz se mantienen como escenarios controlados, diferenciados de SQL real. El [sandbox actual](../backend/tests/support/postgres-sandbox.js) comprueba destino, aislamiento, migraciones, estructuras y permisos relevantes al abrirse, y rechaza datos funcionales o técnicos inesperados. Después compara recuentos de las 23 tablas y selecciona filas concretas cuando la prueba lo requiere; no repite verificaciones completas de catálogo o ACL en cada snapshot. La limpieza se limita a las fixtures propias y comprueba que no queden datos de prueba. Los valores de identidad pueden avanzar y no se reinician. No se modifica la migración ni la política de permisos.

La [bitácora de I01.5](10_bitacora_de_desarrollo.md#i015--integración-y-pruebas-del-recorrido-público) recoge las consultas de API-B01 verificadas con datos reales, React en jsdom y dos recorridos Playwright en Chrome con PostgreSQL independiente. Se comprueban los órdenes y empates, activos/inactivos, nulos, BIGINT, servicios, validaciones y estados aplicables. La revisión en 1440 y 390 px, fuentes cargadas y ausencia de desbordamiento no acredita conformidad WCAG, CLS ni aprobación estética definitiva. Se conservan AT-05, AT-08, AT-14 y AT-18; esta ejecución no valida el protocolo global de concurrencia de AT-21.

Las pruebas ordinarias se ejecutan en GitHub Actions. Las verificaciones de transacciones y concurrencia con PostgreSQL real corresponden a ejecuciones locales expresamente activadas. Permanecen abiertas la accesibilidad global, la validación completa de AT-21 y las comprobaciones productivas que exceden los recorridos documentados.

---

### 9.3. AT-18 · Entornos de ejecución y gestión de secretos

**Estado:** CONFIRMADO

Se confirma la separación de entornos y la configuración mediante variables de entorno, diferenciando los valores públicos de los secretos privados:

| Entorno             | Aplicación                            | Persistencia                               |
| ------------------- | ------------------------------------- | ------------------------------------------ |
| Desarrollo          | React y Express ejecutados localmente | PostgreSQL 18 local                        |
| Pruebas automáticas | Entorno de ejecución aislado          | PostgreSQL 18 independiente                |
| Preview             | Despliegues de revisión en Vercel     | Recursos de prueba separados de producción |
| Producción          | Vercel Hobby                          | Neon Free y Vercel Blob                    |

**Justificación:** separar ejecución, datos, credenciales y recursos reduce el riesgo de que el desarrollo, las pruebas o una revisión afecten a producción o expongan información privada. Las variables de entorno permiten adaptar la configuración sin incluir secretos en el código. La estrategia concreta los condicionantes de seguridad y persistencia ya documentados, con complejidad proporcionada al TFG y sin añadir servicios de pago. La configuración concreta se realizará durante implementación y despliegue; no se considera ninguna infraestructura preparada ni verificada.

**Separación y datos:**

- Desarrollo y pruebas dispondrán de datos independientes. Producción tendrá credenciales, configuración y recursos persistentes propios; las pruebas automáticas nunca realizarán operaciones destructivas contra ella.
- Preview no tendrá acceso de escritura a las bases de datos ni a los archivos de producción. Preferentemente utilizará recursos totalmente independientes, sin acceso a datos privados reales.
- Si Preview todavía no dispone de persistencia o almacenamiento seguro y aislado, permanecerán deshabilitadas las operaciones que los necesiten hasta completar su configuración.
- Los datos de demostración serán ficticios y controlados. No se copiarán datos personales ni secretos de producción a desarrollo, pruebas o Preview.

La separación se aplicará tanto a PostgreSQL como al almacenamiento privado de Vercel Blob y a los mecanismos de sesión cuando corresponda. Se conserva la protección de cookies y sesiones de AT-09, sin compartir secretos ni acceso a sesiones de producción desde otros entornos.

**PostgreSQL por entorno:** desarrollo y pruebas utilizan bases PostgreSQL 18 locales e independientes, preparadas mediante Dbmate de AT-05 y la política de permisos separada. I00.2 acredita validaciones SQL, limpieza de fixtures y reproducción desde una tercera base vacía según el procedimiento local; los incrementos posteriores utilizan PostgreSQL real aislado para la integración de servicios conforme a AT-17. Para Preview podrá evaluarse una base no productiva en Neon y sus posibilidades de aislamiento, incluidas las [ramas de base de datos de Neon](https://neon.com/docs/introduction/branching). No se confirma una rama por despliegue ni la automatización de su ciclo de vida; cualquier opción deberá respetar las cuotas gratuitas y la prohibición de copiar datos personales de producción.

Producción utiliza Neon Free conforme a AT-12. Se mantienen `pg`, las conexiones de aplicación y migraciones, las restricciones de integridad y las transacciones existentes; las migraciones seguirán ejecutándose de forma separada y controlada. La separación de entornos no altera el modelo funcional ni las reglas de conservación de archivos.

**Configuración y secretos:** las variables de entorno recogerán los valores dependientes de cada entorno. Se protegerán las credenciales PostgreSQL, los secretos de sesiones, las credenciales y tokens de Vercel Blob y las demás claves privadas que resulten necesarias. No se almacenarán en JavaScript o JSX versionados, CSS, configuración pública enviada al navegador, archivos incorporados a Git, datos de demostración, registros técnicos ni respuestas HTTP.

Los secretos se configurarán mediante los mecanismos seguros de cada entorno. En Vercel se utilizarán sus [variables de entorno](https://vercel.com/docs/environment-variables), delimitadas al entorno correspondiente, y su [gestión de valores sensibles](https://vercel.com/docs/environment-variables/sensitive-environment-variables). Esta elección no sustituye la configuración ni la comprobación de permisos, destinos y valores efectivos.

**Configuración local:**

- Mantener los archivos de configuración privada excluidos de Git y comprobar su exclusión, evitando secretos en commits y documentación pública.
- Podrá proporcionarse una plantilla como `.env.example`, con nombres de variables y valores ficticios, nunca credenciales reales. Su organización definitiva dependerá de los paquetes del repositorio; esta decisión no crea archivos.
- Configurar cada entorno con sus propios secretos y validar la presencia y el formato de los valores obligatorios.
- Impedir que la ausencia de configuración derive en una conexión accidental a producción; el mecanismo técnico de validación y rechazo sigue pendiente.

**Variables públicas y privadas:** las variables con prefijo `VITE_` podrán incorporarse al código distribuido al navegador, según la [documentación de variables de Vite](https://vite.dev/guide/env-and-mode). Contendrán exclusivamente valores públicos. Las credenciales y secretos permanecerán en el backend o procesos autorizados; React no recibirá credenciales PostgreSQL ni secretos de sesión o almacenamiento. Las operaciones privadas conservarán el acceso autorizado de AT-09 y AT-10 y el mismo origen web de AT-13.

`DATABASE_URL`, `SESSION_SECRET`, `BLOB_READ_WRITE_TOKEN` y `VITE_APP_TITLE` son ejemplos conceptuales de nombres, sin confirmar un inventario definitivo ni valores de configuración.

**Mínimo privilegio:** cada proceso utilizará solo los permisos necesarios y cada entorno tendrá credenciales diferenciadas. En el clúster local se utilizan los roles existentes `caferacer_migrator` y `caferacer_app` en desarrollo, pruebas y la base independiente de reproducción, con conexiones explícitamente separadas por destino; esto no acredita identidades técnicas independientes por entorno. La separación de credenciales y privilegios de entornos remotos, su rotación y revocación y la verificación de aislamiento completo continúan pendientes. No se han modificado roles globales ni contraseñas para I00.2.

**Concreción local I00.2 — esquema y permisos:** `public` pertenece a `pg_database_owner` y el propietario de cada base local y de sus tablas es `caferacer_migrator`. Se han verificado propietario, permisos efectivos y `search_path` antes de aplicar. La [política SQL](../backend/db/security/app-privileges.sql), separada de la migración, configura `caferacer_app` con lectura en las 23 tablas, inserción sin identidades en 22 y actualización de 111 columnas en 17 tablas. Solo permite borrar puntos, las cinco asociaciones de imágenes y archivos sin uso para la limpieza técnica prevista. `service_types` queda en lectura; membresías, periodos, movimientos y auditoría, en lectura e inserción. No concede acceso a `schema_migrations`, privilegios de secuencias, DDL ni opciones de delegación. Los controles por usuario, estado y antigüedad de archivos siguen en el backend. La aplicación repetida y la retirada de permisos obsoletos se comprobaron en pruebas.

**Consecuencias arquitectónicas:** la configuración pública y la privada tendrán responsabilidades explícitas; el backend y los procesos autorizados accederán únicamente a los recursos y secretos de su entorno. Se mantienen las sesiones de servidor, Blob privado, el despliegue GitHub–Vercel, las conexiones de AT-12, el mismo origen React–Express y Node.js 24 LTS con ESM de AT-16. Los criterios de aislamiento deberán materializarse y verificarse con las pruebas de AT-17; su documentación no acredita implementación.

**Coste y recursos:** se conserva el objetivo de alojamiento recurrente de 0 € del apartado 2. Separar entornos no implica contratar nuevos servicios de pago; los recursos adicionales, incluidas posibles ramas de Neon y Preview, deberán ajustarse a los límites y condiciones gratuitas aplicables. No se presuponen recursos ilimitados ni suficiencia de cuotas verificada; configuración y consumo real siguen pendientes.

**Estado y pendientes:** PostgreSQL 18.6, `caferacer_dev` y `caferacer_test`, UTF8, `Spanish_Spain.1252` y `btree_gist` 1.8 están comprobados localmente. Los ensayos de texto distinguen acentos y formas Unicode compuestas/descompuestas, equiparan las mayúsculas ensayadas y rechazan los blancos exteriores probados; no fijan normalización Unicode adicional ni validan otros cotejamientos. I06.5 acredita la materialización de Neon y el primer recorrido funcional de producción en Vercel, según la [bitácora](10_bitacora_de_desarrollo.md#i065--primer-despliegue-funcional-en-vercel). Permanecen pendientes persistencia y Blob de Preview, verificación exhaustiva del aislamiento entre entornos, inspecciones específicas del pool y TLS, rotación, copias y restauración, seguridad completa y consumo dentro de cuotas gratuitas. El recorrido productivo no acredita esos aspectos.

---

## 10. Diagramas de arquitectura

El diagrama de componentes representa la arquitectura lógica diseñada a partir de AT-01–AT-21: frontend React SPA, backend monolítico modular y sistemas externos de persistencia y archivos. Utiliza componentes UML, agrupaciones y dependencias dirigidas discontinuas; las flechas apuntan del componente que utiliza un mecanismo hacia el utilizado. No concreta interfaces formales ni contratos internos todavía pendientes.

![Diagrama UML de componentes de CafeRacer](diagrams/architecture/components.svg)

[Fuente editable en Draw.io](diagrams/architecture/components.drawio).

Los seis ámbitos de servicios son agrupaciones lógicas de diseño, sin fijar clases, carpetas ni servicios desplegables. La vista diferencia autorización y sesiones, auditoría funcional transaccional y logging técnico a salida estándar; no acredita componentes implementados, desplegados o probados. El diagrama está elaborado y revisado documentalmente, con la exportación SVG de fondo transparente verificada.

El diagrama de despliegue y comunicaciones representa la topología prevista de producción: navegador, distribución estática y Functions de Vercel, PostgreSQL gestionado por Neon y Vercel Blob privado, conforme a AT-09–AT-13, AT-16 y AT-18. Los caminos de comunicación son asociaciones continuas entre nodos; los procesos separados de publicación desde GitHub y migraciones con Dbmate se distinguen con trazos discontinuos.

![Diagrama UML de despliegue y comunicaciones de CafeRacer](diagrams/architecture/deployment.svg)

[Fuente editable del diagrama de despliegue en Draw.io](diagrams/architecture/deployment.drawio).

El diagrama está elaborado y revisado documentalmente, con composición vertical para A4 y exportación SVG de fondo transparente verificada. Representa un diseño previsto, sin acreditar recursos configurados, aplicación desplegada ni verificaciones de infraestructura ejecutadas.

Ambos diagramas forman parte del diseño documental de arquitectura cerrado y revisado. La implementación y las verificaciones técnicas conservan los pendientes del apartado 12.

---

## 11. Registro de decisiones técnicas

Este registro recoge las 21 decisiones técnicas confirmadas de esta fase, con formato `AT-XX`, separado de D01–D08. Los compromisos heredados se citan en los apartados anteriores y no se registran otra vez como decisiones nuevas.

Cada entrada recoge su referencia o justificación y su estado explícito. La definición de cada decisión se desarrolla en su apartado correspondiente, evitando duplicarla en el registro.

| Identificador | Ámbito       | Decisión                                        | Justificación o referencia                                                                                   | Estado     |
| ------------- | ------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------- |
| AT-01         | Frontend     | Stack tecnológico del frontend                  | [Definición y justificación en 3.1](#31-at-01--stack-tecnológico-del-frontend)                               | CONFIRMADO |
| AT-02         | Sistema      | Arquitectura general                            | [Definición y justificación en 3.2](#32-at-02--arquitectura-cliente-servidor-con-backend-monolítico-modular) | CONFIRMADO |
| AT-03         | Backend      | Plataforma y framework del backend              | [Definición y justificación en 3.3](#33-at-03--plataforma-y-framework-del-backend)                           | CONFIRMADO |
| AT-04         | Persistencia | Acceso a PostgreSQL mediante `pg` y SQL directo | [Definición y justificación en 5.1](#51-at-04--acceso-a-postgresql-mediante-pg-y-sql-directo)                | CONFIRMADO |
| AT-05         | Persistencia | Migraciones PostgreSQL con Dbmate               | [Definición y justificación en 5.2](#52-at-05--gestión-de-migraciones-postgresql-con-dbmate)                 | CONFIRMADO |
| AT-06         | Backend      | Organización interna por módulos funcionales    | [Definición y justificación en 4.1](#41-at-06--organización-interna-del-backend-por-módulos-funcionales)     | CONFIRMADO |
| AT-07         | API          | Estilo y convenciones generales de la API       | [Definición y justificación en 4.2](#42-at-07--api-http-orientada-a-rest-y-basada-en-estándares)             | CONFIRMADO |
| AT-08         | Backend      | Validación y gestión centralizada de errores    | [Definición y justificación en 4.3](#43-at-08--validación-de-entradas-y-gestión-centralizada-de-errores)     | CONFIRMADO |
| AT-09         | Seguridad    | Autenticación y sesiones de servidor            | [Definición y justificación en 6.1](#61-at-09--autenticación-y-sesiones-gestionadas-por-el-servidor)         | CONFIRMADO |
| AT-10         | Archivos     | Almacenamiento privado mediante Vercel Blob     | [Definición y justificación en 7.1](#71-at-10--almacenamiento-privado-mediante-vercel-blob)                  | CONFIRMADO |
| AT-11         | Despliegue   | Despliegue de CafeRacer en Vercel               | [Definición y justificación en 9.1](#91-at-11--despliegue-de-caferacer-en-vercel)                            | CONFIRMADO |
| AT-12         | Persistencia | PostgreSQL gestionado mediante Neon             | [Definición y justificación en 5.3](#53-at-12--postgresql-gestionado-mediante-neon)                          | CONFIRMADO |
| AT-13         | Frontend     | Renderizado y enrutamiento del frontend         | [Definición y justificación en 3.4](#34-at-13--renderizado-y-enrutamiento-del-frontend)                      | CONFIRMADO |
| AT-14         | Frontend     | Organización del frontend y gestión de datos    | [Definición y justificación en 3.5](#35-at-14--organización-del-frontend-y-gestión-de-datos)                 | CONFIRMADO |
| AT-15         | Frontend     | Estrategia CSS y sistema de Design Tokens       | [Definición y justificación en 3.6](#36-at-15--estrategia-css-y-sistema-de-design-tokens)                    | CONFIRMADO |
| AT-16         | Entorno      | Node.js 24 LTS y ES Modules                     | [Definición y justificación en 3.7](#37-at-16--entorno-de-ejecución-y-sistema-de-módulos-javascript)         | CONFIRMADO |
| AT-17         | Pruebas      | Estrategia de pruebas                           | [Definición y justificación en 9.2](#92-at-17--estrategia-de-pruebas)                                        | CONFIRMADO |
| AT-18         | Entornos     | Entornos de ejecución y gestión de secretos     | [Definición y justificación en 9.3](#93-at-18--entornos-de-ejecución-y-gestión-de-secretos)                  | CONFIRMADO |
| AT-19         | Seguridad    | Protección frente a CSRF                        | [Definición y justificación en 6.2](#62-at-19--protección-frente-a-csrf)                                     | CONFIRMADO |
| AT-20         | Backend      | Registros técnicos y diagnóstico de errores     | [Definición y justificación en 4.4](#44-at-20--registros-técnicos-y-diagnóstico-de-errores)                  | CONFIRMADO |
| AT-21         | Persistencia | Transacciones, concurrencia e idempotencia      | [Definición y justificación en 5.4](#54-at-21--transacciones-concurrencia-e-idempotencia)                    | CONFIRMADO |

---

## 12. Aspectos pendientes y evolución

Las decisiones AT-01–AT-21 y el diseño documental están cerrados. La tabla distingue lo materializado de las verificaciones aún abiertas. Las dependencias de integridad se detallan en [5.6 del modelo de datos](05_modelo_de_datos.md#56-decisiones-consolidadas-y-dependencias-reales).

| Ámbito pendiente                 | Fase responsable                                      | Concreción o verificación pendiente                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navegación e interfaces          | Concreción e implementación incremental               | Rutas y layouts públicos, personales y administrativos implementados por incremento. Las 34 interfaces están aprobadas visualmente por el autor. Como límites quedan la comprobación transversal de interacción y adaptación y la evaluación completa de accesibilidad                                                                                                                                                             |
| API y organización concreta      | Concreción técnica e implementación                   | API organizada por módulos funcionales. El documento 09 delimita la implementación y las verificaciones pendientes por contrato. Versión y herramientas de OpenAPI pendientes                                                                                                                                                                                                                                                      |
| Idempotencia y coordinación      | Diseño detallado e implementación                     | Contratos de duplicados y recuperación probados en los escenarios documentados. Quedan abiertos los límites y esperas de reintentos y la validación del orden común de bloqueos de 5.4.11                                                                                                                                                                                                                                          |
| Configuración técnica y secretos | Preparación e implementación de cada incremento       | Evolución de la base local de 3.8 y compatibilidad de las dependencias posteriores; pools y conexiones, Dbmate, cookies y sesiones, biblioteca y parámetros de Argon2id, CSRF, caché del frontend, Pino, variables, credenciales y privilegios según las AT correspondientes                                                                                                                                                       |
| Materialización del diseño       | Implementación incremental                            | Esquema y permisos materializados localmente y en Neon. Sesiones, transacciones, auditoría y archivos incorporados en los incrementos documentados. Integración productiva de archivos pendiente                                                                                                                                                                                                                                   |
| Pruebas y evidencias             | Con cada incremento implementado                      | Vitest, React Testing Library, Supertest y Playwright con resultados por incremento. CI ordinaria en GitHub Actions y pruebas de integración con PostgreSQL aislado en local. Seguridad transversal, accesibilidad y validación global de AT-21 pendientes                                                                                                                                                                         |
| Infraestructura y despliegue     | Configuración, despliegue y verificación              | Vercel y Neon operativos en el alcance mínimo de I06.5. Rechazos comprobados en Preview. Revisar la integración productiva de Blob, el aislamiento más allá de los casos probados, las copias y restauración, el consumo y las cuotas                                                                                                                                                                                              |
| Datos y ajustes diferidos        | Preparación de datos, implementación y pruebas        | Ampliación de la base mínima ficticia validada en I00.2 según las necesidades funcionales; ajuste justificado de índices a partir de consultas, planes y mediciones reales, según 5.6 del modelo de datos                                                                                                                                                                                                                          |

El [diseño previo de navegación e interfaces](07_navegacion_e_interfaces.md) está cerrado y aprobado, con inventario, navegación, criterios generales y colección representativa en Figma. El alcance final implementado y los límites de validación se conservan en ese documento. Los contratos esenciales de API están definidos documentalmente en el documento 09, con revisión transversal cerrada en API-B13. El [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) identifica las comprobaciones realizadas. La validación global del orden de bloqueos y la comprobación integral de Production siguen fuera de la evidencia.

Cada evolución autorizada actualizará el apartado correspondiente y, si modifica una decisión técnica, su registro y los documentos afectados. La trazabilidad con código, commits y pruebas se completará únicamente con evidencia de implementación y ejecución.
