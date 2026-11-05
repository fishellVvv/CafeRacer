# 10 · Bitácora de desarrollo

**Estado:** ACTIVA — I00.1 REGISTRADO; FECHAS Y DEDICACIÓN REAL PENDIENTES DE CONFIRMAR.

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

### Fecha pendiente de confirmar · I00.1

- **Objetivo de la sesión:** preparar la base técnica React/Vite y Express 5 y comprobar su comunicación HTTP local conforme a I00.1 de la [planificación](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación). Se registra de forma agregada el trabajo acreditado del incremento; las fechas de ejecución y de las sesiones individuales están pendientes de confirmar.
- **Trabajo efectivamente realizado:** configuración local con Node.js 24.22.2 y npm 11.9.0; preparación de los workspaces privados `frontend` y `backend`, con lockfile común, JavaScript/JSX y ES Modules; frontend React 19.3.1/Vite 8.3.6 y backend Express 5.3.0; separación de configuración y arranque, recarga mediante `node --watch`, validación de puerto y tratamiento de errores de arranque; ruta técnica temporal `GET /api/v1/health` y petición React mediante proxy; revisión ESLint de ambos workspaces con la instalación existente; auditoría técnica y correcciones aceptadas.
- **Trazabilidad:** actividad transversal de preparación I00.1; AT-01–AT-03, AT-13–AT-16 y convención API-31 para `Accept: application/json`. Las comprobaciones técnicas no acreditan cobertura de funciones, tareas, pruebas RFTP ni casos de uso completos; no se crean identificadores funcionales para la ruta de diagnóstico.
- **Dedicación real registrada:** pendiente de aportar y acreditar; no se trasladan las 5 horas estimadas de I00.1 como dedicación efectiva.
- **Decisiones técnicas e incidencias:** las concreciones de estructura, workspaces, scripts, separación `app.js`/`server.js` y proxy se recogen en [arquitectura, 3.8](06_arquitectura.md#38-concreciones-técnicas-realizadas-en-i001), sin nuevas decisiones AT. La petición incorpora validación mínima de JSON y conserva `fetch`, hooks y `AbortController`. Se eliminaron `App.css`, `hero.png`, los logos React/Vite y los recursos públicos `icons.svg` y `favicon.svg`, sin usos vigentes; se corrigieron idioma y título HTML y se sustituyó el README de plantilla, conservando `index.css` y la pantalla técnica.
- **Incidencia pendiente de seguimiento:** aviso moderado `GHSA-g3hv-75wg-m249` para `minimatch@10.2.6`, localizado en dependencias de desarrollo de ESLint. No se ha corregido ni se ha demostrado su explotación en CafeRacer. No se aplicaron actualizaciones, reinstalaciones ni soluciones forzadas durante las correcciones.
- **Pruebas realizadas, resultados y evidencias:** se detallan en la tabla siguiente. La evidencia disponible procede de los resultados manuales comunicados por el usuario y de las salidas de herramientas en las intervenciones de Codex que sustentan este registro; no se han incorporado capturas ni ficheros de salida al repositorio. Las fechas de las pruebas quedan pendientes de confirmar.

| Origen de la evidencia | Comando o método | Resultado acreditado |
| --- | --- | --- |
| Usuario, comprobación manual | `npm run dev` y `npm run dev:backend` | Arranque local de Vite en 5173 y Express en 3000 |
| Usuario, comprobación manual | Consulta directa y mediante Vite de `GET /api/v1/health` | Respuesta `{"status":"ok"}` en ambos recorridos |
| Usuario, comprobación visual | Observación de la pantalla React, también después de la limpieza aceptada | Muestra `Estado de la API: ok` |
| Usuario, comprobación manual | Arranque normal, `PORT='invalido'` y segunda instancia en el puerto 3000 | Arranque correcto, rechazo del puerto inválido y detección de `EADDRINUSE` sin mensaje falso de éxito |
| Usuario, comprobaciones iniciales | `npm run lint`, `npm run build`, `npm audit` y `npm audit --omit=dev` | Lint inicial del frontend sin incidencias y build correcto; auditoría inicial con cuatro avisos moderados relacionados con minimatch/ESLint y consulta sin dependencias de desarrollo con cero avisos |
| Codex, revisión técnica | `node --version`, `npm --version`, `npm ls --all --json` y comparación en memoria de manifiestos, lockfile y paquetes instalados | Versiones locales contrastadas; árbol aceptado sin problemas y sin discrepancias de versiones examinadas |
| Codex, validación posterior a las correcciones | `npm run lint` desde la raíz | ESLint ejecutado en frontend y backend, sin errores ni advertencias |
| Codex, validación sintáctica | `node --check` sobre `backend/src/app.js`, `backend/src/server.js` y `backend/eslint.config.js` | Comprobaciones correctas; no equivalen a pruebas HTTP ni a ejecución de los escenarios de puerto |
| Codex, construcción | `npm run build` | Build correcto con Vite 8.3.6 y 16 módulos transformados |
| Codex, comprobación HTTP | `fetch` de Node.js a `http://localhost:3000/api/v1/health` y `http://localhost:5173/api/v1/health` contra los servidores existentes | HTTP 200 y `{"status":"ok"}` en ambos; no se iniciaron ni detuvieron servidores |
| Codex, revisión de limpieza y alcance | Búsqueda de referencias, comprobación de recursos del build, comparación de archivos con el estado inicial y `git diff --check` | Sin referencias rotas ni recursos eliminados residuales; cambios técnicos limitados al alcance autorizado; `server.js` e `index.css` preservados. La comparación incluyó archivos sin seguimiento, que `git diff --check` no cubre |
| Codex, validación documental del README de frontend | Markdownlint 0.41.1 de la extensión instalada, ejecutado en memoria con `.markdownlint.json` | Sin incidencias en `frontend/README.md` |
| Codex, consulta de seguridad | Consulta en memoria del endpoint de avisos de npm con versiones del lockfile y `npm explain minimatch` | Aviso moderado de desarrollo confirmado; sin avisos devueltos al excluir dependencias de desarrollo. No se ejecutó `npm audit` convencional por sus escrituras de caché, ni se reprodujo su recuento de metavulnerabilidades |

- **Archivos o componentes afectados:** `package.json` y `package-lock.json` de la raíz; manifiestos y configuraciones ESLint de ambos workspaces; `frontend/src/App.jsx`, `frontend/src/main.jsx`, `frontend/src/index.css`, `frontend/index.html`, `frontend/vite.config.js` y `frontend/README.md`; `backend/src/app.js` y `backend/src/server.js`; eliminación de los recursos de demostración indicados. Los artefactos de `frontend/dist/` se generaron para validar el build y están excluidos de Git. El código de I00.1 permanece local y sin seguimiento en Git al preparar este registro.
- **Commits asociados:** pendiente del commit que realizará el usuario; no se atribuye ningún hash a la implementación.
- **Estado alcanzado:** preparación técnica de I00.1 implementada y verificada localmente; correcciones aceptadas y respuesta visual posterior confirmada por el usuario. La revisión final del registro y el commit permanecen pendientes. No se acredita implementación funcional, persistencia, autenticación, base visual definitiva, pruebas automatizadas de AT-17 ni despliegue.
- **Siguiente paso:** revisión final y commit por el usuario; posterior continuación con I00.2 según sus dependencias y mantenimiento del seguimiento del aviso de desarrollo.
