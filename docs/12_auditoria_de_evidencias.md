# 12 · Política de evidencias y verificación

**Estado:** POLÍTICA REVISADA. Simplificación de las herramientas auxiliares pendiente de ejecución.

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

Los verificadores existentes podrán simplificarse o retirarse mediante una refactorización específica, conservando las comprobaciones relevantes y la seguridad de los procedimientos de migración.

Las operaciones destructivas de prueba solo podrán realizarse sobre una base aislada y expresamente autorizada. Los procedimientos deben proteger los datos, las credenciales y los entornos que no formen parte de la intervención.

## 4. Resultados y trazabilidad

Las pruebas se ejecutarán conforme a AT-17 y a las instrucciones operativas de `AGENTS.md`, seleccionando las comprobaciones pertinentes para cada cambio.

Los resultados rutinarios se conservarán, cuando sea necesario, en las ubicaciones temporales `test-results/`, excluidas de Git. No se requiere generar un informe persistente por cada ejecución.

La [bitácora de desarrollo](10_bitacora_de_desarrollo.md) registrará de forma concisa:

- Funcionalidad o modificación realizada.
- Comprobaciones relevantes ejecutadas y resultado.
- Incidencias o decisiones significativas.
- Trabajo pendiente y referencia de commit disponible.

Los informes históricos conservan su valor como evidencia de las ejecuciones originales. No demuestran por sí mismos el estado de versiones posteriores.

## 5. Aplicación y transición

Esta política sustituye las obligaciones anteriores de verificación exhaustiva, pero no elimina automáticamente las herramientas ya implementadas.

La simplificación del código auxiliar se realizará de forma controlada, sin modificar las funcionalidades, la arquitectura, el modelo de datos ni las reglas de negocio confirmadas.

La [guía del entorno local](11_entorno_local.md) deberá adaptarse a los procedimientos de verificación que finalmente se conserven. Hasta entonces, sus descripciones históricas no constituyen una exigencia de perpetuar la infraestructura existente.

Las decisiones técnicas y la estrategia general de pruebas permanecen definidas en [AT-17](06_arquitectura.md#92-at-17--estrategia-de-pruebas). La presente política concreta su aplicación proporcionada y la conservación de evidencias.
