<!-- Cabecera gráfica con el nombre en el texto alternativo, centrado y tamaños definidos. -->
<!-- markdownlint-disable MD033 -->
<!-- markdownlint-disable-next-line MD041 -->
<div align="center">

  <img src="./frontend/public/images/brand/caferacer-logo-hz-2x.png" alt="CafeRacer" width="360">

  <h3>Trabajo Fin de Grado · Desarrollo de Aplicaciones Web</h3>

  <p>
    Una plataforma web que conecta establecimientos, rutas, experiencias<br>
    y servicios en torno a la cultura motera.
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-24292f?style=flat-square&logo=react&logoColor=61DAFB" alt="React">
    <img src="https://img.shields.io/badge/Vite-8-24292f?style=flat-square&logo=vite&logoColor=646CFF" alt="Vite">
    <img src="https://img.shields.io/badge/Node.js-24-24292f?style=flat-square&logo=nodedotjs&logoColor=5FA04E" alt="Node.js">
    <img src="https://img.shields.io/badge/Express-5-24292f?style=flat-square&logo=express&logoColor=white" alt="Express">
    <img src="https://img.shields.io/badge/PostgreSQL-18-24292f?style=flat-square&logo=postgresql&logoColor=8CB4E2" alt="PostgreSQL">
    <img src="https://img.shields.io/badge/Vercel-24292f?style=flat-square&logo=vercel&logoColor=white" alt="Vercel">
    <a href="https://github.com/fishellVvv/CafeRacer/actions/workflows/ci.yml">
  <img src="https://github.com/fishellVvv/CafeRacer/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI">
</a>
  </p>

  <p>
    <a href="https://caferacer-tfg.vercel.app/">
      <img src="https://img.shields.io/badge/EXPLORAR_APLICACIÓN-E87524?style=for-the-badge&logo=vercel&logoColor=white" alt="Explorar aplicación">
    </a>
  </p>

  <p>
    <a href="#el-proyecto">El proyecto</a> ·
    <a href="#funcionalidades">Funcionalidades</a> ·
    <a href="#arquitectura">Arquitectura</a> ·
    <a href="#puesta-en-marcha">Instalación</a> ·
    <a href="#documentación">Documentación</a>
  </p>

<sub>Diseñado y desarrollado por Víctor García Vigil · 2026</sub>

</div>
<!-- markdownlint-enable MD033 -->

---

## El proyecto

**CafeRacer** nace de la unión de dos mundos: el desarrollo de software y la pasión por las motos.

La aplicación recrea el ecosistema digital de una franquicia ficticia de establecimientos inspirados en la filosofía café racer y scrambler. Espacios donde compartir la cultura motera, descubrir nuevos destinos, disfrutar de actividades y formar parte de una comunidad.

Desarrollado como Trabajo Fin de Grado del ciclo superior de Desarrollo de Aplicaciones Web, el proyecto aborda el ciclo completo de creación de una aplicación: desde la definición funcional y el diseño de interfaces hasta la implementación, las pruebas y el despliegue.

<!-- Los indicadores usan celdas centradas con cifras destacadas. -->
<!-- markdownlint-disable MD033 -->
<div align="center">

  <table>
    <tr>
      <td align="center"><h2>34</h2>Interfaces</td>
      <td align="center"><h2>29</h2>Casos de uso</td>
      <td align="center"><h2>23</h2>Tablas</td>
      <td align="center"><h2>21</h2>Decisiones de arquitectura</td>
    </tr>
  </table>

</div>
<!-- markdownlint-enable MD033 -->

## Funcionalidades

### Explorar

La experiencia pública permite descubrir los establecimientos de la franquicia, consultar sus servicios, localizar el más cercano, explorar rutas en moto y conocer los próximos eventos y salidas organizadas. Incluye también un catálogo de merchandising.

### Formar parte

Los usuarios registrados disponen de un espacio personal desde el que gestionar su perfil, solicitar una membresía, consultar sus créditos y administrar sus reservas.

Los socios con membresía activa acceden a ventajas exclusivas, asignaciones periódicas de créditos y descarga de itinerarios en formato GPX.

### Gestionar

Cada gestor dispone de un entorno privado para administrar la actividad de su establecimiento: información operativa, servicios, horarios, eventos, rutas, salidas organizadas, aparcamiento y reservas.

### Administrar

La administración general permite gestionar los establecimientos, usuarios, roles, membresías, créditos, rutas y productos de merchandising, además de consultar la trazabilidad de las operaciones relevantes.

> CafeRacer es un proyecto académico. La franquicia y sus servicios son ficticios. El alcance no contempla pagos reales ni comercio electrónico.

## Arquitectura

CafeRacer utiliza una arquitectura cliente-servidor, con una aplicación SPA en React, una API REST desarrollada en Express y una base de datos relacional PostgreSQL.

<!-- El diagrama y sus enlaces se centran y la imagen tiene un ancho definido. -->
<!-- markdownlint-disable MD033 -->
<p align="center">
  <img src="./docs/diagrams/architecture/components.svg" alt="Diagrama UML de componentes de CafeRacer" width="850">
</p>

<p align="center">
  <sub>
    <a href="./docs/06_arquitectura.md">Documentación de arquitectura</a> ·
    <a href="./docs/diagrams/architecture/components.drawio">Diagrama editable</a>
  </sub>
</p>
<!-- markdownlint-enable MD033 -->

### Stack tecnológico

| Capa                 | Tecnologías                                                  |
| :------------------- | :----------------------------------------------------------- |
| Frontend             | React, JavaScript, JSX, Vite, React Router, TanStack Query   |
| Interfaz             | HTML semántico, CSS Modules, diseño responsive               |
| Backend              | Node.js, Express, Zod, API REST                              |
| Base de datos        | PostgreSQL, pg, SQL parametrizado, Dbmate                    |
| Seguridad            | Argon2id, sesiones de servidor, CSRF, autorización por roles |
| Pruebas              | Vitest, React Testing Library, Supertest, Playwright         |
| Infraestructura      | Vercel, Neon, Vercel Blob                                    |
| Diseño               | Figma, Draw.io                                               |
| Control de versiones | Git, GitHub, GitHub Actions                                  |

### Organización del repositorio

```text
CafeRacer/
├── frontend/        Aplicación cliente
├── backend/         API, datos y lógica de negocio
├── design/          Identidad visual y diseño de interfaces
├── docs/            Documentación técnica y funcional
└── .github/         Integración continua
```

## Calidad del software

El desarrollo incorpora pruebas automatizadas, validaciones de seguridad, comprobaciones de integridad de datos y revisión visual de las interfaces.

<!-- Los badges de calidad se presentan como un grupo centrado. -->
<!-- markdownlint-disable MD033 -->
<div align="center">

  <img src="https://img.shields.io/badge/Pruebas_superadas-2206-238636?style=for-the-badge" alt="2206 ejecuciones de pruebas superadas">
  <img src="https://img.shields.io/badge/Fallos-0-238636?style=for-the-badge" alt="Cero pruebas fallidas">
  <img src="https://img.shields.io/badge/ESLint-Correcto-238636?style=for-the-badge&logo=eslint" alt="ESLint correcto">

</div>
<!-- markdownlint-enable MD033 -->

| Batería de regresión local                 |  Suites | Pruebas superadas |
| :----------------------------------------- | ------: | ----------------: |
| Frontend · Ordinarias                      |      66 |             1.192 |
| Backend · Ordinarias                       |      21 |               336 |
| Backend · Integración PostgreSQL           |      52 |               639 |
| Frontend · Integración PostgreSQL y Chrome |      19 |                39 |
| **Total de ejecuciones**                   | **158** |         **2.206** |

La regresión local se completó sin fallos, junto con la compilación de producción y las comprobaciones de limpieza y privilegios de la base de datos aislada.

Los totales contabilizan ejecuciones de pruebas y pueden incluir casos comunes a distintas baterías. GitHub Actions completó correctamente la CI ordinaria de `15708bf`. El autor verificó el inicio de sesión en el dominio definitivo y comprobó por lectura las cinco migraciones y los permisos de las columnas de miniatura en Neon Production. La validación integral del entorno de producción permanece pendiente. El [cierre de entrega](./docs/10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) delimita esas evidencias.

Consulta la [bitácora de desarrollo](./docs/10_bitacora_de_desarrollo.md) y las [ejecuciones de integración continua](https://github.com/fishellVvv/CafeRacer/actions) para conocer el alcance y los resultados de las verificaciones.

## Puesta en marcha

### Requisitos

- Node.js 24 LTS y npm.
- PostgreSQL 18.
- Git.

### Instalación

Clona el repositorio e instala las dependencias desde su raíz:

```bash
git clone https://github.com/fishellVvv/CafeRacer.git
cd CafeRacer
npm ci
```

### Configuración

Prepara la base de datos local, los roles, las variables de entorno y las migraciones siguiendo la [guía de configuración del entorno local](./docs/11_entorno_local.md).

El archivo [`backend/.env.example`](./backend/.env.example) contiene la referencia para configurar las variables de entorno del backend.

### Ejecución

```bash
npm run dev
```

Este comando inicia simultáneamente los dos workspaces.

| Servicio | Dirección local predeterminada |
| :------- | :----------------------------- |
| Frontend | `http://localhost:5173`        |
| Backend  | `http://localhost:3000`        |

### Comandos disponibles

```bash
npm run dev          # Entorno de desarrollo
npm run lint         # Análisis estático del código
npm test             # Pruebas ordinarias
npm run build        # Compilación de producción
```

Las pruebas de integración con PostgreSQL requieren un entorno aislado y su activación explícita. El procedimiento completo está disponible en la documentación del entorno local.

## Documentación

El proyecto cuenta con documentación funcional y técnica versionada junto al código fuente, incluyendo los diagramas y sus fuentes editables.

La [memoria académica del TFG (PDF)](./docs/academic/CafeRacer%20-%20Memoria%20TFG.pdf) sintetiza el desarrollo del proyecto. La versión `v1.0.0` corresponde a la entrega final.

| Área                       | Documentación                                                                                                       |
| :------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| **Visión general**         | [Índice de documentación](./docs/00_indice.md)                                                                      |
| **Análisis funcional**     | [Contexto y alcance](./docs/01_contexto_y_alcance.md) · [Actores y permisos](./docs/02_actores_y_permisos.md)       |
| **Requisitos**             | [RFTP](./docs/03_requisitos_rftp.md) · [Casos de uso](./docs/04_casos_de_uso.md)                                    |
| **Diseño técnico**         | [Modelo de datos](./docs/05_modelo_de_datos.md) · [Arquitectura](./docs/06_arquitectura.md)                         |
| **Experiencia de usuario** | [Navegación e interfaces](./docs/07_navegacion_e_interfaces.md) · [Diseño en Figma](./design/figma/)                |
| **API**                    | [Contratos de API](./docs/09_contratos_api.md)                                                                      |
| **Desarrollo**             | [Planificación](./docs/08_planificacion_y_seguimiento.md) · [Bitácora](./docs/10_bitacora_de_desarrollo.md)         |
| **Entorno y pruebas**      | [Configuración local](./docs/11_entorno_local.md) · [Auditoría de evidencias](./docs/12_auditoria_de_evidencias.md) |
| **Diagramas**              | [Fuentes editables y exportaciones](./docs/diagrams/)                                                               |

## Autoría

<!-- El nombre se presenta en negrita dentro de la sección de autoría. -->

<!-- markdownlint-disable-next-line MD033 -->
<strong>Víctor García Vigil</strong>

Trabajo Fin de Grado — Técnico Superior en Desarrollo de Aplicaciones Web.

Tutor académico: José Manuel Prieto Gordo.

2026

[Perfil de GitHub](https://github.com/fishellVvv)

---

<!-- El emblema del pie se muestra centrado y con ancho reducido. -->
<!-- markdownlint-disable MD033 -->
<div align="center">

  <img src="./frontend/public/images/brand/caferacer-helmet-128.png" alt="Emblema CafeRacer" width="48">

<sub>CAFERACER · 2026</sub>

</div>
<!-- markdownlint-enable MD033 -->
