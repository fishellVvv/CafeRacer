# 12 · Política de evidencias y verificación

**Estado:** política vigente; simplificación ejecutada en `4c4c370`, `29d1bd2` y `57973bb`, conforme a la revisión inicial de `5b2e73e`.

El [cierre de entrega](10_bitacora_de_desarrollo.md#cierre-documental-de-la-entrega-final) reúne la regresión local, la CI ordinaria y las comprobaciones acotadas de Production. Los recuentos se expresan como ejecuciones y pueden incorporar casos comunes a varias baterías. El registro de resultados y la política de conservación mantienen alcances distintos.

## 1. Criterios generales

Las pruebas y evidencias de CafeRacer deben ser suficientes para acreditar el funcionamiento de la aplicación, sus reglas de negocio y las competencias de DAW, con una complejidad proporcionada a su finalidad académica.

Se aplicarán los siguientes criterios:

- Conservar en Git el código, las pruebas ejecutables, las migraciones, las semillas y los datos de entrada necesarios para reproducir comprobaciones.
- Mantener los resultados rutinarios de pruebas como archivos temporales excluidos del repositorio.
- Utilizar las herramientas establecidas en AT-17 según la naturaleza y el riesgo de cada funcionalidad.
- Evitar pruebas redundantes, verificaciones exhaustivas sin justificación y sistemas auxiliares dedicados a comprobar otros verificadores.
- Registrar los resultados e incidencias relevantes de forma resumida en la bitácora, sin reproducir informes completos.
- No atribuir pruebas ejecutadas, funcionamiento real o despliegues sin evidencia verificable.

## 2. Inventario retirado y recuperación

Durante el desarrollo se retiraron del árbol de trabajo quince archivos de resultados históricos: trece JSON y dos PNG, con un tamaño conjunto de 2.601.564 bytes.

Su recuperación se comprobó frente al commit `86e8724459955c3361d89abcea62e343b877691a`. El [inventario histórico completo](https://github.com/fishellVvv/CafeRacer/blob/b14470f02c6b5c1aa213ad755f95bf528ecc02c3/docs/12_auditoria_de_evidencias.md#2-inventario-retirado-y-recuperación) conserva las rutas originales y las referencias de recuperación.

Este registro documenta una actuación pasada. No establece la obligación de mantener mecanismos adicionales de archivo, compresión, comprobación criptográfica o recuperación de resultados en futuras intervenciones.

Git constituye el mecanismo de conservación del historial del proyecto. Los resultados temporales no necesitan versionarse ni archivarse sistemáticamente.

## 3. Verificación técnica

Las comprobaciones deben centrarse en los comportamientos y restricciones relevantes para cada incremento.

En PostgreSQL se conservarán las verificaciones necesarias para demostrar que las migraciones funcionan, que las restricciones importantes se aplican, que los permisos son adecuados y que las operaciones transaccionales mantienen la integridad de los datos.

No se exigirá mantener huellas SHA-256 del catálogo completo, contratos criptográficos de verificación ni comprobaciones exhaustivas de cada columna, índice o privilegio como condición general para desarrollar nuevas funcionalidades.

Los verificadores actuales mantienen comprobaciones estructurales y de permisos relevantes, pruebas focalizadas de restricciones y mecanismos SQL concurrentes y las protecciones de destino y limpieza. Se retiraron los contratos criptográficos, los grandes arneses independientes y las pruebas heredadas redundantes; Dbmate sigue gestionando las migraciones.

Las operaciones destructivas de prueba solo podrán realizarse sobre una base aislada y expresamente autorizada. Los procedimientos deben proteger los datos, las credenciales y los entornos que no formen parte de la intervención.

## 4. Resultados y trazabilidad

Las pruebas se ejecutarán conforme a AT-17 y a las instrucciones operativas de `AGENTS.md`, seleccionando las comprobaciones pertinentes para cada cambio.

Vitest y Playwright comunican directamente resultados y errores; los ejecutores CLI utilizan salida breve y códigos de salida. No se generan informes JSON personalizados, hashes de fuentes ni capturas propias por rutina. Los artefactos temporales de las herramientas permanecen en `test-results/`, excluidos de Git.

La [bitácora de desarrollo](10_bitacora_de_desarrollo.md) registrará de forma concisa:

- Funcionalidad o modificación realizada.
- Comprobaciones relevantes ejecutadas y resultado.
- Incidencias o decisiones significativas.
- Trabajo pendiente y referencia de commit disponible.

Los informes históricos conservan su valor como evidencia de las ejecuciones originales. No demuestran por sí mismos el estado de versiones posteriores.

## 5. Aplicación

La [guía del entorno local](11_entorno_local.md) describe los procedimientos operativos conservados. La [bitácora de simplificación](10_bitacora_de_desarrollo.md#simplificación-de-verificadores-pruebas-y-evidencias) registra commits, resultados comunicados y límites, sin alterar las ejecuciones históricas.

Se mantienen funcionalidades, arquitectura, modelo de datos, reglas de negocio y estrategia de [AT-17](06_arquitectura.md#92-at-17--estrategia-de-pruebas). La retirada de infraestructura auxiliar no supone el cierre de los incrementos funcionales pendientes.
