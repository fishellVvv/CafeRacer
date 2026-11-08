# 11 · Reproducción del entorno PostgreSQL local

> **Nota sobre la política de verificación:** los procedimientos descritos en este documento reflejan la infraestructura actualmente implementada. La política vigente de pruebas y evidencias se establece en `AGENTS.md` y [docs/12](12_auditoria_de_evidencias.md), y no exige perpetuar los verificadores exhaustivos existentes. Durante la simplificación de las herramientas auxiliares se actualizarán los procedimientos afectados, manteniendo la seguridad de las operaciones sobre las bases de datos. Hasta entonces, las instrucciones de ejecución deben interpretarse conforme al código realmente disponible.

**Estado:** REPRODUCCIÓN DE ESQUEMA, PERMISOS Y DATOS EJECUTADA DESDE UNA BASE LOCAL VACÍA; PREPARACIÓN ADMINISTRATIVA PREVIA MANUAL; REVISIÓN Y CIERRE DE I00.2 PENDIENTES.

Este procedimiento reúne las concreciones locales de I00.2 sin sustituir el [modelo de datos](05_modelo_de_datos.md), AT-05, AT-18 y AT-21 de la [arquitectura](06_arquitectura.md) ni las [evidencias de ejecución](10_bitacora_de_desarrollo.md#i002--materialización-y-validación-local). La configuración se verificó en desarrollo y pruebas y se ha reproducido integralmente desde `caferacer_repro` vacía según el apartado 7. Los roles y esa base fueron preparados previamente por el usuario; no se acredita automatización administrativa completa ni aprovisionamiento desde un clúster vacío.

## 1. Requisitos y límites

- Node.js 24, dependencias del lockfile y binario de Dbmate proporcionado por el workspace de backend. En una copia nueva, `npm ci` desde la raíz reproduce las dependencias; no es necesario instalar herramientas globales.
- PostgreSQL 18 local; las evidencias actuales corresponden a 18.6 en Windows, UTF8, proveedor `libc`, `LC_COLLATE` y `LC_CTYPE` `Spanish_Spain.1252`, y `btree_gist` 1.8 disponible en `public`.
- Conexión administrativa local para preparar únicamente roles y bases que todavía no existan. Los ejecutores de migración y permisos no crean bases ni roles.
- Todos los comandos Node siguientes se ejecutan desde la raíz del repositorio. El aprovisionamiento y la carga inicial requieren ausencia de procesos que escriban simultáneamente; la carga no coordina servicios de negocio.
- Ante objetos, propietarios, permisos, identidades o datos inesperados, detenerse y revisar. No borrar, recrear ni modificar automáticamente recursos existentes para forzar la reproducción.

El cotejamiento indicado es el verificado en Windows. No debe trasladarse literalmente a otro sistema operativo ni a Neon: allí se concretarán proveedor, cotejamiento y equivalencia de comparaciones, roles disponibles, conexiones, TLS, extensiones y aislamiento entre entornos durante el despliegue. No se acredita aprovisionamiento remoto.

## 2. Preparación administrativa de una instalación nueva

En una sesión administrativa local de `psql`, inspeccionar primero los recursos existentes; `\du` y `\l` permiten contrastar roles y bases sin mostrar contraseñas. Crear únicamente los elementos ausentes. Si ya existen, comprobar sus atributos y propietarios, sin ejecutar `ALTER ROLE`, cambiar contraseñas ni modificar bases como parte de este procedimiento.

```sql
CREATE ROLE caferacer_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
    INHERIT NOREPLICATION NOBYPASSRLS;
CREATE ROLE caferacer_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
    INHERIT NOREPLICATION NOBYPASSRLS;
```

Para roles recién creados, el administrador establece sus secretos de forma interactiva con `\password caferacer_migrator` y `\password caferacer_app`. No incorporar contraseñas a SQL versionado, comandos, historial, capturas ni evidencias. No conceder al rol de aplicación pertenencia al migrador ni capacidad de asumirlo. Los roles son globales al clúster; esta configuración local comparte los dos roles entre bases y no acredita credenciales distintas por entorno. La creación de roles requiere permisos administrativos, conforme a [CREATE ROLE de PostgreSQL 18](https://www.postgresql.org/docs/18/sql-createrole.html).

Crear las bases ausentes fuera de una transacción, con el migrador como propietario. La cuenta administrativa debe estar autorizada para asignar ese propietario. `template0` permite seleccionar explícitamente codificación y configuración regional, según [CREATE DATABASE de PostgreSQL 18](https://www.postgresql.org/docs/18/sql-createdatabase.html).

```sql
CREATE DATABASE caferacer_dev OWNER caferacer_migrator TEMPLATE template0
    ENCODING 'UTF8' LOCALE_PROVIDER libc
    LC_COLLATE 'Spanish_Spain.1252' LC_CTYPE 'Spanish_Spain.1252';
CREATE DATABASE caferacer_test OWNER caferacer_migrator TEMPLATE template0
    ENCODING 'UTF8' LOCALE_PROVIDER libc
    LC_COLLATE 'Spanish_Spain.1252' LC_CTYPE 'Spanish_Spain.1252';
```

Conectarse como migrador a cada base usando el host y puerto de su configuración privada; el servidor 18.6 verificado escucha en el puerto 5433. Por ejemplo, `psql -h localhost -p 5433 -U caferacer_migrator -d caferacer_dev -W`, repitiendo con destino `caferacer_test`. No asumir el puerto predeterminado 5432, que puede corresponder a otra instalación. Comprobar sin escrituras:

```sql
SELECT current_database(), current_user;
SHOW search_path;
SELECT datname, pg_get_userbyid(datdba) AS owner,
       pg_encoding_to_char(encoding) AS encoding,
       datlocprovider, datcollate, datctype
FROM pg_database WHERE datname = current_database();
SELECT pg_get_userbyid(nspowner) AS owner,
       has_schema_privilege('caferacer_app', oid, 'USAGE') AS app_usage,
       has_schema_privilege('caferacer_app', oid, 'CREATE') AS app_create
FROM pg_namespace WHERE nspname = 'public';
SELECT has_database_privilege('caferacer_app', current_database(), 'CONNECT') AS app_connect,
       has_database_privilege('caferacer_app', current_database(), 'CREATE') AS app_create;
SELECT name, version, installed, trusted
FROM pg_available_extension_versions WHERE name = 'btree_gist';
```

Se espera `public` propiedad de `pg_database_owner`, migrador propietario de la base con capacidad de crear objetos y aplicación con conexión y uso del esquema, sin `CREATE` en base ni esquema. No conceder privilegios amplios para eludir un fallo de preflight. La configuración de autenticación de la instalación debe admitir las conexiones locales de ambos roles. El cliente `psql` debe estar en PATH o invocarse mediante su ruta de instalación.

Consultar `pg_available_extension_versions` para confirmar `btree_gist` antes de migrar. La migración instala la extensión en `public`; al ser una extensión de confianza, el propietario con `CREATE` sobre la base puede instalarla sin ser superusuario, según [btree_gist de PostgreSQL 18](https://www.postgresql.org/docs/18/btree-gist.html). Una extensión preexistente en otro esquema o una configuración incompatible exige revisión previa.

## 3. Configuración privada de conexiones

Preparar localmente estos archivos, excluidos de Git mediante `.env` y `.env.*`:

| Archivo                    | Contenido y destino                                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/.env.dbmate`      | `DATABASE_URL` local de `caferacer_dev` como `caferacer_migrator`                                                                              |
| `backend/.env.dbmate.test` | `DATABASE_URL` local de `caferacer_test` como `caferacer_migrator`                                                                             |
| `backend/.env`             | `PGHOST`, `PGPORT`, `PGDATABASE=caferacer_dev`, `PGUSER=caferacer_app` y `PGPASSWORD` privada; conservar las variables de arranque del backend |

Los URI deben codificar correctamente los caracteres reservados de las credenciales y utilizar el destino local previsto. Los ejecutores restringen el host a loopback y las opciones del URI a `sslmode`; comprobar la configuración real de TLS local en lugar de copiar valores remotos. El host y puerto de la aplicación deben coincidir con los del migrador. Los ejecutores de pruebas y de carga mínima reconstruyen la conexión de aplicación sobre el destino de pruebas verificado y utilizan únicamente su usuario y contraseña de `.env`, sin heredar `PGDATABASE=caferacer_dev`. Las opciones explícitas de reproducción del apartado 7 validan primero ese URI de pruebas y sustituyen únicamente la base por `caferacer_repro`, sin conectarse a `caferacer_test` ni editar archivos privados. No mostrar archivos privados ni URI en salidas o registros.

## 4. Migración y permisos de bases nuevas

La [migración inicial](../backend/db/migrations/20261105195930_initial_schema.sql) y las nuevas migraciones versionadas son la fuente de verdad del esquema. [`schema.sql`](../backend/db/schema.sql) es su representación generada automáticamente y destinada a versionarse en Git; no debe editarse manualmente. Los ejecutores conservan `--no-dump-schema`, transacciones y bloqueo de migración; la regeneración explícita se recoge en 4.1. No utilizar `up` para crear automáticamente una base inexistente ni modificar migraciones aplicadas. Los permisos se gestionan separadamente mediante la [política SQL validada](../backend/db/security/app-privileges.sql).

Solo sobre `caferacer_dev` nueva y vacía:

```powershell
node backend/db/security/development-materialization.js preflight
node backend/db/security/development-materialization.js migrate
node backend/db/security/development-materialization.js permissions
node backend/db/security/development-materialization.js verify
```

Solo sobre `caferacer_test` nueva y vacía:

```powershell
node backend/tests/db/initial-schema-validation.js preflight
node backend/tests/db/initial-schema-validation.js migrate
node backend/db/security/app-privileges.js apply
node backend/tests/db/initial-schema-validation.js verify
node backend/db/security/app-privileges.js verify
```

Ejecutar cada etapa únicamente si la anterior termina con código cero. Los controles rechazan destinos o roles distintos y contenido inesperado. La etapa de desarrollo `verify` contrasta el catálogo y permisos con el contrato técnico independiente aprobado y efectúa lecturas como aplicación. Estos verificadores comprueban la base funcional vacía: ejecutarlos antes de cualquier carga mínima. Las bases actuales ya están materializadas; no repetir sobre ellas las etapas de preparación que exigen ausencia de tablas.

El catálogo funcional conserva 23 tablas, 206 columnas y 51 FK, con la migración inicial `20261105195930`. La primera etapa de I02 añade la versión técnica `20261108101921` y `public.http_sessions`, conforme al apartado 10; no se contabiliza como entidad funcional. Los verificadores reconocen explícitamente ambos estados, sin aceptar versiones u objetos desconocidos. El acceso de aplicación a esta última permanece denegado, igual que DDL y acceso explícito a secuencias. La matriz detallada y sus pruebas se mantienen en AT-18 y en la bitácora, sin duplicarlas aquí.

### 4.1. Generación y versionado de `schema.sql`

Dbmate 2.37.0 dispone del comando `dump`, de `--env-file`, `--env`, `--migrations-table` y `--schema-file`; no se requiere ejecutar `migrate`, `up` ni `load` para actualizar esta representación. Se ha utilizado `pg_dump` 18.6, compatible con el servidor 18.6. El PATH local priorizaba 17.4, incompatible con un servidor de versión principal superior según [PostgreSQL 18](https://www.postgresql.org/docs/18/app-pgdump.html); se seleccionó el directorio de la versión 18 exclusivamente en el entorno del proceso, sin alterar el PATH persistente.

Desde la raíz, tras verificar base y rol con la configuración privada de pruebas y las consultas del apartado 2, el comando oficial es:

```powershell
node node_modules/dbmate/dist/cli.js --env-file backend/.env.dbmate.test --migrations-table public.schema_migrations --schema-file backend/db/schema.sql dump
```

Antes de ejecutarlo, asegurar que `pg_dump --version` corresponde a 18.6 y que no existen variables heredadas `DATABASE_URL`, `PG*` o `DBMATE*` que alteren el destino o las opciones. En la ejecución acreditada se validó el URI privado como conexión local de `caferacer_migrator` a `caferacer_test`, se aisló el entorno y se pasó mediante una variable privada del proceso seleccionada con `--env`, sin imprimir credenciales. Si es necesario priorizar el binario 18, hacerlo solo en el proceso de ejecución y restaurar el PATH anterior al terminar.

El [mecanismo oficial de Dbmate 2.37.0](https://github.com/amacneil/dbmate/blob/v2.37.0/pkg/driver/postgres/postgres.go) utiliza `pg_dump` con `--schema-only`, `--no-owner`, `--no-privileges` y clave de restricción fija. Añade el registro de versión de `schema_migrations`: ese único `INSERT` es metadato de migración, no una carga de datos funcionales. La extensión `btree_gist` y las identidades forman parte de la representación; sus valores de secuencia actuales, las credenciales, los roles y la política de permisos no se exportan. Las dependencias de versión de PostgreSQL y de la extensión se conservan, sin rutas, nombres de bases ni cotejamiento local explícito en el archivo.

Tras regenerar, revisar el diff del archivo completo y contrastarlo con el catálogo y las migraciones aplicadas. Dos ejecuciones consecutivas han producido exactamente los mismos bytes; se comprobaron columnas, tipos, nulabilidad, valores predeterminados, identidades, restricciones e índices contra el catálogo. El estado de tablas, permisos, secuencias y versión registrada permaneció idéntico antes y después, sin ejecutar migraciones ni cargar el volcado. Esta comprobación no acredita una restauración desde `schema.sql`, que no forma parte del procedimiento de aprovisionamiento adoptado.

## 5. Datos ficticios mínimos de integración

La [carga SQL](../backend/db/seeds/minimal-demo.sql) y su [ejecutor](../backend/db/seeds/minimal-demo.js) preparan exclusivamente dos establecimientos ficticios y sus dos cuentas de créditos con saldo cero. Uno está activo con coordenadas; el otro está inactivo y conserva las coordenadas y descripción opcionales a `NULL`. No representan locales reales; nombres, direcciones y coordenadas son ejemplos de integración. Las identidades se generan en PostgreSQL y la cuenta se crea junto con su titular en una misma transacción, conforme a 5.4.2 del modelo, sin movimientos de cero créditos ni auditoría funcional inventada.

La selección prepara R05F02, CU-02 y las futuras consultas de API-B01: lectura de datos públicos, filtro de activos y opciones ausentes. No crea usuarios, secretos, tipos de servicio, asociaciones, productos ni archivos. Los establecimientos, horarios y servicios aprobados se concretan posteriormente en 5.1; costes, imágenes y recursos de los demás ámbitos se prepararán cuando sus incrementos lo requieran. La carga técnica no sustituye los servicios autorizados del backend ni acredita ejecución HTTP o interfaz funcional.

Validación reversible, exclusivamente en pruebas:

```powershell
node backend/db/seeds/minimal-demo.js validate
```

Utiliza la conexión real de aplicación y `READ COMMITTED`. Comprueba la base vacía antes de insertar; realiza dos cargas completas con comprobación y `ROLLBACK`, y una tercera con fallo de restricción provocado (`23514`) y reversión completa. También rechaza una segunda carga dentro de la misma transacción al detectar filas existentes. Cada ronda termina con las 23 tablas sin datos. Los [resultados](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/backend/db/seeds/minimal-demo.results.json) no contienen credenciales ni URI. El rollback revierte las filas, pero puede consumir valores de identidad; no se reinician secuencias ni se amplían privilegios por este motivo.

La carga persistente en desarrollo requiere una decisión explícita del operador sobre una base vacía y sin escritores concurrentes:

```powershell
node backend/db/seeds/minimal-demo.js load --confirm-empty-development
```

El modo de desarrollo de esta semilla mínima no se ha ejecutado. La carga independiente posterior de Sevilla del apartado 5.1 sí incorpora datos aprobados a `caferacer_dev`; no utiliza ni modifica `minimal-demo.sql`, su ejecutor o evidencias. La carga persistente sí se ha ejecutado en la base independiente de reproducción mediante la opción del apartado 7. El mecanismo rechaza bases no vacías, sin borrar, sustituir ni duplicar registros. Las posteriores ejecuciones no son un upsert; tras una carga confirmada, deben conservarse los datos y revisarse cualquier evolución. Para repetir la comprobación sin persistencia se utiliza `validate` en pruebas. No hay mecanismo de borrado de demostración en desarrollo.

### 5.1. Establecimientos aprobados de demostración

La semilla independiente consta de un [manifiesto JSON](../backend/db/seeds/establishments-demo.json), su [ejecutor](../backend/db/seeds/establishments-demo.js), [pruebas de guardas](../backend/db/seeds/establishments-demo.test.js) y [evidencias SQL](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/backend/db/seeds/establishments-demo.results.json). El manifiesto contiene Sevilla, Málaga y Granada, activos, con seis servicios cada uno y nueve tipos comunes, según el [catálogo aprobado](01_contexto_y_alcance.md#584-catálogo-común-de-los-tres-establecimientos). La ampliación reutiliza los seis tipos originales de Sevilla y añade solo Estudio de tatuajes, Barbería y Librería. Los datos e identificadores previos se conservan; cualquier ampliación futura requiere aprobación y revisión de sus expectativas.

El ejecutor solo acepta la URI privada de `backend/.env.dbmate` con destino local `caferacer_dev` y usuario `caferacer_migrator`; comprueba identidad real, PostgreSQL 18 y versión de migración antes de operar. No permite seleccionar otra base por argumentos. El rol técnico prepara el catálogo inicial porque la aplicación no tiene `INSERT` en `service_types`; no se alteran privilegios, roles, esquema ni migración. La preparación no es una operación administrativa de negocio ni genera actores, movimientos de cero créditos o auditoría funcional ficticia.

Ejecutar desde la raíz, con la base disponible y sin otros escritores. Continuar únicamente tras código cero:

```powershell
node --test backend/db/seeds/establishments-demo.test.js
node backend/db/seeds/establishments-demo.js validate
node backend/db/seeds/establishments-demo.js load --confirm-development
node backend/db/seeds/establishments-demo.js verify
```

`validate` aplica y comprueba el conjunto dentro de una transacción que termina en `ROLLBACK`, exclusivamente en desarrollo; puede consumir identidades y no las reinicia. `load` confirma establecimiento, cuenta a cero, tipos y servicios como una unidad `READ COMMITTED`. Ambos toman `SHARE ROW EXCLUSIVE` sobre las cuatro tablas implicadas, con espera máxima de dos segundos y sentencias de diez segundos; se liberan al terminar y permiten consultas normales, conforme a los [bloqueos de PostgreSQL 18](https://www.postgresql.org/docs/18/explicit-locking.html). Es protección técnica de la semilla, no el protocolo global de concurrencia de los servicios.

Los tipos se buscan con la normalización existente `lower(btrim(stp_name))` y se reutilizan sin renombrarlos. Se generan todas las identidades. Si el establecimiento ya existe con sus datos, cuenta y servicios exactos, no se inserta nada; si hay ambigüedad, discrepancias o carga parcial, se rechaza sin reparar ni sobrescribir. No se supone unicidad funcional del nombre del establecimiento ni del servicio. Se comparan recuentos y huellas SHA-256 de las 23 tablas, excluyendo únicamente las filas recién insertadas, para comprobar que los registros anteriores permanecen intactos. No se guardan sus contenidos en la evidencia.

`verify` utiliza una transacción SQL de solo lectura y comprueba los tres locales secuencialmente sobre la misma conexión, sin consultas concurrentes dentro de un cliente `pg`. Todos los modos sobrescriben su resultado corriente y hashes en `backend/test-results/establishments-demo/latest.json`, sin leer ni ampliar un historial. Ante un error se intenta revertir y no se reintenta automáticamente; si falla la confirmación y su resultado es incierto, revisar con `verify` antes de cualquier nueva carga. Una futura modificación funcional de Sevilla puede hacer que la semilla rechace la recarga; no se utilizará para restablecer saldos ni sobrescribir datos editados.

La prueba optativa [SQL/API/React](../frontend/tests/integration/establishments-demo.test.jsx) lee exclusivamente el desarrollo local como `caferacer_app`, abre servidores efímeros y renderiza React en jsdom con respuestas HTTP genuinas por proxy. Comprueba las tres fichas API y tarjetas, los recuentos 3/9/18/3, los datos aprobados y el orden del listado y sus servicios; no es revisión visual ni la batería aislada de I01.5. Desde una terminal PowerShell en la raíz:

```powershell
$env:CAFERACER_LIVE_DEMO = '1'
npm test
Remove-Item Env:CAFERACER_LIVE_DEMO
```

Sin esa variable, `npm test` omite deliberadamente la prueba real y no necesita PostgreSQL; las 63 pruebas controladas se conservan. La prueba exige el catálogo completo aprobado y tres locales activos; las expectativas de orden son Granada, Málaga y Sevilla, con identificadores obtenidos de PostgreSQL, sin fijarlos manualmente. Las [evidencias HTTP](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/backend/db/seeds/establishments-demo.http.results.json) conservan el fallo inicial y las ejecuciones de Sevilla, seguidas de las del catálogo completo, con sus hashes de manifiesto y prueba. No se atribuyen resultados anteriores al manifiesto ampliado ni al nuevo arnés. Los resultados distinguen la [primera carga de Sevilla](10_bitacora_de_desarrollo.md#datos-de-demostración--caferacer-sevilla) y la [ampliación posterior](10_bitacora_de_desarrollo.md#datos-de-demostración--catálogo-completo-de-establecimientos). El estado comprobado es Sevilla con ID `2`, Málaga con `5` y Granada con `6`, tres cuentas a cero, nueve tipos y dieciocho servicios disponibles; esos identificadores son resultados de identidades generadas, no precondiciones del cargador. La repetición completa no inserta ni modifica filas. Los bloques históricos se recuperan desde Git; cada ejecución actual sustituye `frontend/test-results/establishments-demo-http/latest.json`. No se conectó a pruebas, reproducción o entornos remotos. El dominio y los contactos son ficticios y no se prueban servicios de correo.

## 6. Evidencias y aspectos pendientes

La validación mínima se ha ejecutado sobre `caferacer_test` con los permisos existentes, sin modificar migración, política, roles ni bases de desarrollo. Se han verificado tres transacciones revertidas, los cuatro registros relacionados en cada ronda, el filtro de activos, valores opcionales, saldo cero, generación de identidades sin privilegios de secuencia, rechazo de recarga y ausencia final de filas.

Las baterías estructural, de privilegios y de concurrencia y la materialización previa de desarrollo conservan sus evidencias enlazadas en la bitácora. La preparación original de este procedimiento no repitió reversión ni concurrencia; las ejecuciones posteriores se identifican separadamente en la bitácora. El recorrido integral y la carga persistente del apartado 7 están ejecutados; la creación administrativa de roles y bases no se ha automatizado completamente y el aprovisionamiento remoto permanece pendiente. La revisión del usuario, la confirmación de cierre, el commit y la dedicación real permanecen pendientes; las 6 horas de I00.2 siguen siendo una estimación.

## 7. Reproducción integral en una base independiente

El usuario creó manualmente `caferacer_repro` con propietario `caferacer_migrator`. La comprobación inicial como migrador confirmó PostgreSQL 18.6, UTF8, proveedor `libc`, `LC_COLLATE` y `LC_CTYPE` `Spanish_Spain.1252`, `public` propiedad de `pg_database_owner`, ausencia de relaciones y objetos personalizados y disponibilidad de `btree_gist` 1.8. No se utilizaron credenciales administrativas ni se modificaron roles, contraseñas, desarrollo o pruebas. La creación previa de roles y bases sigue siendo un requisito administrativo explícito del apartado 2.

Los ejecutores admiten únicamente destinos locales enumerados: el modo normal conserva desarrollo o pruebas, y `--repro` o `--confirm-empty-reproduction` seleccionan expresamente `caferacer_repro`. No aceptan un nombre de base arbitrario. Reutilizan host, puerto y credenciales existentes; el cambio de destino ocurre en memoria y se comprueban base y usuario antes de operar. La política SQL y la carga SQL se reutilizan sin modificaciones. Los resultados corrientes de reproducción se sobrescriben en suites separadas de desarrollo y pruebas dentro de `backend/test-results/`.

Sobre una `caferacer_repro` previamente preparada y vacía, sin escritores concurrentes, ejecutar desde la raíz y continuar solo si cada comando termina con código cero:

```powershell
node backend/db/security/development-materialization.js preflight --repro
node backend/db/security/development-materialization.js migrate --repro
node backend/db/security/development-materialization.js permissions --repro
node backend/db/seeds/minimal-demo.js load --confirm-empty-reproduction
node backend/db/security/development-materialization.js verify --repro
```

Estas cinco operaciones se han ejecutado satisfactoriamente. Dbmate aplicó una vez la migración `20261105195930`, con transacciones, bloqueo de migración y sin regenerar `schema.sql`. El catálogo coincide íntegramente con el validado en pruebas: 23 tablas, 206 columnas, 51 FK, 23 PK, 152 CHECK, 16 UNIQUE, dos exclusiones GiST, 79 índices, 23 identidades y cuatro valores predeterminados. Se aplicó y confirmó la política existente; sus privilegios efectivos coinciden con los previamente validados, sin ampliación ni permisos de secuencia o acceso a `schema_migrations` para la aplicación.

La carga confirmó una transacción como `caferacer_app` con dos establecimientos y dos cuentas a cero; no insertó filas en las otras 21 tablas. La verificación posterior abrió conexiones nuevas y comprobó las 23 tablas, la relación titular–cuenta, los estados activo/inactivo, coordenadas y valores opcionales, confirmando la persistencia y la lectura real por la aplicación. No se repitieron las baterías extensivas ni se realizaron reversiones.

Las [evidencias de materialización](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/backend/db/security/reproduction-materialization.results.json) conservan preflight, migración, permisos y comprobación final; la [evidencia de carga](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/backend/db/seeds/minimal-demo.repro.results.json) identifica la transacción confirmada y los hashes de los archivos utilizados, sin credenciales. La base se conserva con la migración, los permisos y las cuatro filas ficticias. No repetir preparación ni carga sobre ella: `preflight` y el cargador rechazan contenido existente. Puede repetirse únicamente `verify --repro` para comprobar el estado conservado. Una nueva prueba desde vacío exige preparación independiente y autorización explícita; no hay borrado ni restablecimiento automático de bases.

## 8. Formato y procedencia de las evidencias

La [política aprobada](12_auditoria_de_evidencias.md) mantiene versionadas las pruebas, herramientas y entradas. Los quince JSON y capturas históricos se retiran del árbol actual tras verificar su recuperación exacta desde Git. Los enlaces históricos de esta guía apuntan al commit conservado; no son entradas de los ejecutores ni salidas corrientes. No se crean archivos externos ni carpetas de archivo.

Los resultados actuales utilizan JSON ordinario, sin codec de instantáneas ni anexado de ejecuciones. Se sobrescribe `<workspace>/test-results/<suite>/latest.json`; las rondas y etapas que pertenezcan a una misma ejecución sí se conservan juntas. Las suites estructural, permisos, bloqueos, materialización de desarrollo/reproducción y semillas utilizan nombres propios. La semilla mínima separa `minimal-demo`, `minimal-demo-dev` y `minimal-demo-repro`. Las integraciones HTTP y React utilizan `establishments-postgres` en su workspace; las lecturas optativas de desarrollo, `establishments-demo-http` y `establishment-detail-live` en frontend. Playwright utiliza exclusivamente `frontend/test-results/playwright/`, incluido su `latest.json` y capturas; no limpia resultados de las demás suites. La regla existente `test-results/` los excluye de Git.

El [contrato técnico](../backend/db/verification-contract.js) contiene únicamente referencias independientes: hashes de las fuentes SQL y huellas deterministas de columnas, restricciones, índices, migraciones, extensión y privilegios efectivos. Se proyectó desde las últimas verificaciones satisfactorias conservadas en Git, antes de consultar la base actual. La serialización ordena claves de objetos y conserva orden de arrays y textos SQL completos; no elimina diferencias de expresiones, predicados o literales. Los [verificadores compartidos](../backend/db/verification.js) mantienen el alcance de las comparaciones anteriores y calculan los recuentos actuales. No regenerar el contrato automáticamente desde la base inspeccionada ni ajustar sus huellas para aceptar una discrepancia: revisar primero su causa y las decisiones vigentes. PostgreSQL 18 y `btree_gist` 1.8 siguen siendo las referencias locales; cambios de representación o entorno requieren revisión.

`verify --repro` lee directamente las 23 tablas y los dos titulares/cuentas esperados como aplicación. No necesita `minimal-demo.repro.results.json` ni el hash histórico del cargador; comprueba la fuente SQL de la semilla y los datos actuales. Esto acredita el estado conservado, no una fecha ni una ejecución de carga concreta. Los ejecutores solo abren conexiones y escriben resultados al invocarlos como CLI, no al importarlos.

La salida corriente conserva casos y fallos útiles, hashes de las fuentes aplicables, alcance y resultado de limpieza. Un fallo de escritura produce código de salida distinto de cero sin revelar rutas privadas. Antes de repetir una ejecución que necesite investigación, puede exportarse explícitamente su resultado por decisión justificada del operador; no existe archivado automático ni se versiona por defecto. La bitácora resume comandos, resultados, incidencias y límites, evitando duplicar los informes.

### 8.1. Limitación de procedencia del arnés estructural

La última batería histórica de 1.030 casos registra el arnés SHA-256 `b1c2aca2d29806ae70532f43bea38fa6078cd33ef2721b641ac4ecea92eaabc2`. La última verificación histórica del catálogo registra `358d68e8680ad534911f975a769c3c4ad54b58a0e76ba2d100c3d6c4a3394d7c`, que coincidía con el archivo disponible antes de esta limpieza. El archivo todavía no dispone de historial en Git y la búsqueda en el repositorio no localizó una copia del arnés anterior; las comprobaciones de finales de línea y BOM tampoco explican la diferencia. No se puede reconstruir exactamente qué cambió ni demostrar si afectó a las garantías de la batería. La coincidencia del hash de la migración y las verificaciones actuales de catálogo no sustituyen esa correspondencia de código.

Los resultados históricos se recuperan desde Git como pruebas de la versión identificada en cada entrada, sin atribuir los 1.030 casos a versiones posteriores. La adaptación de entrada y salida de aquella limpieza produjo otra huella; entonces se realizaron comprobaciones estáticas y de lectura, sin repetir batería ni reconstrucción. La implementación posterior de la política de evidencias sí ejecuta el arnés actual y registra separadamente sus resultados en la bitácora. Esa nueva ejecución no demuestra la correspondencia exacta con el arnés antiguo ni reconstruye qué cambió.

### 8.2. Comprobaciones actuales de compatibilidad

La implementación de la política compara las referencias históricas recuperadas de Git con los nuevos verificadores y añade pruebas negativas de catálogo, ACL y semilla. La [bitácora](10_bitacora_de_desarrollo.md#política-de-evidencias-y-verificaciones-independientes) distingue las alteraciones en memoria de los cambios SQL realmente ejecutados y revertidos, y registra las baterías actuales sin atribuirlas al arnés histórico.

Para comprobar estructura, permisos y datos mínimos de forma reversible sobre una `caferacer_test` aislada, vacía y autorizada, ejecutar secuencialmente y continuar solo tras código cero:

```powershell
node backend/tests/establishments-preflight.js
node backend/tests/db/initial-schema-validation.js verify
node backend/tests/db/initial-schema-validation.js test
node backend/db/security/app-privileges.js verify
node backend/db/security/app-privileges.js test
node backend/db/seeds/minimal-demo.js validate
node backend/tests/db/transaction-locks-validation.js run
```

La etapa de permisos `test` comprueba dos aplicaciones de la política en una misma transacción revertida; `verify` no concede permisos ni declara probada la idempotencia. La reconstrucción es una operación explícita y destructiva sobre el esquema de pruebas, nunca sobre desarrollo o una base con datos que deban conservarse:

```powershell
node backend/tests/db/initial-schema-validation.js cycle
```

`cycle` exige `caferacer_test` con las dos migraciones actuales, tablas funcionales y sesiones vacías, esquema y permisos conformes; adquiere el bloqueo de sesión compartido con las integraciones. Compara el catálogo anterior y posterior, comprueba la reversión, reconstruye mediante Dbmate sin volcado y restaura las políticas SQL funcional y técnica aprobadas, verificando la igualdad de privilegios. No crea ni elimina bases. Un fallo después de la reversión puede dejar el recorrido incompleto: conservar el informe y revisar antes de cualquier recuperación; no hay reintento automático. Las etapas individuales `down` y `rebuild` siguen disponibles, pero no acreditan por separado una comparación entre ejecuciones.

## 9. Integración pública aislada de I01.5

Las pruebas de API-B01 utilizan exclusivamente la base local existente `caferacer_test`, PostgreSQL 18 y la migración funcional de I00.2; tras I02 verifican además la tabla técnica y su migración/permisos, sin incorporarla a las fixtures funcionales. No aprovisionan bases, ejecutan migraciones, modifican ACL ni necesitan privilegios administrativos. Requieren las 23 tablas funcionales vacías y ausencia de otros escritores durante el recorrido. Ante datos u objetos inesperados, el preflight se detiene sin autorizarlos como fixtures ni borrarlos.

### 9.1. Conexiones y aislamiento

El [validador de destino](../backend/tests/support/postgres-target.js) obtiene host, puerto y conexión de migrador exclusivamente de `backend/.env.dbmate.test`. Reutiliza solo el usuario/contraseña de aplicación de `backend/.env`, comprobando que su host y puerto coinciden; sustituye explícitamente su destino de desarrollo por `caferacer_test` en memoria. No cambia esos archivos. Rechaza roles distintos, destinos no locales, opciones URI adicionales y configuraciones TLS diferentes de la conexión local documentada. El pool temporal se importa después de retirar variables `PG*` y `DATABASE_URL` heredadas e instalar la configuración de pruebas; después comprueba su identidad real como `caferacer_app`. La configuración previa del proceso se restaura al cerrar.

El [sandbox](../backend/tests/support/postgres-sandbox.js) verifica con conexiones independientes ambos roles, versión 18, IP loopback, puerto, catálogo, versión de migración, 23 tablas, 206 columnas y 51 FK. Obtiene recuentos y huellas del contenido de las 23 tablas y del esquema/ACL, y verifica SELECT funcional sin CREATE de esquema ni lectura de `schema_migrations` para la aplicación. Un bloqueo consultivo de sesión evita solapar estos arneses; no sustituye la ausencia de escritores ajenos.

Las [fixtures](../backend/tests/support/establishments-fixtures.js) son distintas del catálogo de demostración: seis establecimientos, seis cuentas a cero, dos tipos y seis servicios, identificados por marcador propio y PK capturadas. Incluyen cinco activos, un inactivo, empates de nombre, horarios distintos, nulos, coordenadas límite y servicios repetidos/no disponibles. Las identidades superiores a la precisión segura de Number se introducen únicamente como migrador mediante `OVERRIDING SYSTEM VALUE`, sin modificar secuencias ni ampliar permisos de aplicación. Los demás identificadores se generan normalmente.

Una transacción de preparación sin confirmar no sería visible para las conexiones independientes del pool en READ COMMITTED, según [PostgreSQL 18](https://www.postgresql.org/docs/18/transaction-iso.html#XACT-READ-COMMITTED). La carga se confirma atómicamente y las consultas reales se ejecutan con el rol de aplicación. La limpieza compensatoria en `finally`, mediante otra transacción, comprueba el marcador y elimina únicamente las PK registradas, en orden referencial inverso. Preparación y limpieza toman bloqueos de tabla acotados; no se usan DROP, TRUNCATE, borrados generales ni reinicio de identidades. Se ha probado un fallo deliberado del cuerpo de prueba para verificar la limpieza. Un cierre forzado del sistema/proceso puede impedir `finally`: ante restos, el siguiente preflight se detendrá y requerirá revisión manual, sin recuperaciones destructivas automáticas.

### 9.2. Comandos y resultados

Ejecutar secuencialmente desde la raíz. El primer comando comprueba destino y estado sin insertar fixtures; continuar únicamente tras código cero:

```powershell
node backend/tests/establishments-preflight.js
npm test
$env:CAFERACER_POSTGRES_INTEGRATION = '1'
try {
  npm test
  npm run test:e2e --workspace=frontend
} finally {
  Remove-Item Env:CAFERACER_POSTGRES_INTEGRATION
}
```

La suite ordinaria ejecuta frontend y backend mediante Vitest y no requiere PostgreSQL: 117 pruebas de frontend y 34 de backend satisfactorias; se omiten cuatro pruebas React, diez HTTP/SQL, catorce del contrato y dieciséis de sesiones sobre PostgreSQL, además de las dos lecturas optativas de desarrollo. Con la variable de integración se ejecutan esos recorridos: 121 de frontend y 74 de backend satisfactorias. Las catorce pruebas del contrato incluyen cambios transaccionales de prueba revertidos; no activar este modo sobre bases que deban conservar datos. No activar `CAFERACER_LIVE_DEMO` ni `CAFERACER_LIVE_DETAIL` en este recorrido: seleccionan comprobaciones independientes sobre desarrollo, no las fixtures aisladas. Los arneses históricos de Node se conservan y se verifican separadamente sin conexión SQL:

```powershell
node --test backend/tests/establishments-http.test.js backend/db/seeds/establishments-demo.test.js
```

La batería anterior da 58 resultados satisfactorios, incluido el contenedor HTTP. Las nuevas pruebas backend utilizan Vitest 5.1.0 y Supertest 7.3.2; componentes conserva React Testing Library y jsdom. E2E utiliza Playwright 1.65.0 con el canal `chrome`, navegador instalado previamente, perfil temporal y contextos independientes, sin descargar navegadores ni usar la sesión personal. Se ha ejecutado en Chrome 156.0.8078.80 con viewports 1440 × 900 y 390 × 844. Si ese canal no está disponible, E2E fallará y deberá registrarse como no acreditado; jsdom no lo sustituye. Playwright documenta el [uso de Chrome instalado](https://playwright.dev/docs/browsers#google-chrome--microsoft-edge).

### 9.3. Evidencias y límites

Los resultados históricos se recuperan desde Git: [HTTP/PostgreSQL](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/backend/tests/evidence/establishments-postgres.results.json), [React/HTTP/PostgreSQL en jsdom](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/frontend/tests/evidence/establishments-postgres.results.json) y [Chrome real](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/frontend/tests/evidence/establishments-browser.results.json), con casos, procedencia SHA-256 y comprobación final de conservación. Las capturas de [escritorio](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/frontend/tests/evidence/establishments-desktop.png) y [móvil](https://github.com/fishellVvv/CafeRacer/blob/86e8724459955c3361d89abcea62e343b877691a/frontend/tests/evidence/establishments-mobile.png) corresponden a fixtures ficticias y se recuperan desde Git; las nuevas capturas se sobrescriben dentro de `frontend/test-results/playwright/`; no son imágenes del producto ni patrones de comparación píxel a píxel. Los resultados corrientes de HTTP/PostgreSQL y React/PostgreSQL se sobrescriben en su suite `test-results/establishments-postgres/latest.json`; Chrome utiliza `test-results/playwright/latest.json`. Todos se excluyen de Git.

Cada recorrido termina con las 23 tablas en su estado anterior, sin cambiar esquema, versión de migración ni permisos. Solo pueden avanzar las cuatro secuencias de las entidades de fixtures, cuyos valores anterior/posterior se registran; no se reinician. La conservación se comprueba sobre `caferacer_test`: estos arneses no se conectan a desarrollo, reproducción o servicios remotos. Los errores `500`/`503` se provocan mediante un doble controlado del pool y se comprueba la serialización real de Pino, sin interrumpir PostgreSQL. Los estados técnicos, reintentos y cancelación de React reutilizan las pruebas controladas existentes; no se presentan como fallos inducidos en la base real.

La [bitácora de I01.5](10_bitacora_de_desarrollo.md#i015--integración-y-pruebas-del-recorrido-público) registra cobertura RFTP/API-47, incidencias y resultados. El navegador verifica navegación sin recarga al volver al listado, caché, presentación, fuentes, semántica básica, enlace de salto y ausencia de desbordamiento horizontal en dos anchuras. No equivale a aprobación estética definitiva de IF-02/IF-03, auditoría WCAG completa, lector de pantalla, zoom al 200 %, medición de CLS, dispositivos físicos o matriz multinavegador. Imágenes, proximidad, funciones privadas, despliegue y CI quedan fuera del incremento.

## 10. Sesiones PostgreSQL y CSRF: primera etapa de I02

La [concreción de arquitectura](06_arquitectura.md#63-infraestructura-local-de-sesiones-y-csrf-primera-etapa-de-i02) separa esta preparación de login, registro, estado autenticado y autorización pendientes. `public.http_sessions` contiene tres columnas técnicas y dos índices, sin secuencias ni relaciones funcionales; `schema_migrations` registra las dos versiones. La migración inicial y los permisos funcionales no se modifican.

### 10.1. Actualización aditiva y permisos

Para una base local que ya tenga I00.2 materializado, utilizar el [ejecutor técnico](../backend/db/security/session-infrastructure.js), exclusivamente como migrador. Verifica destino, rol, versión, catálogo, privilegios funcionales y ausencia de objetos inesperados. No exige vaciar los datos funcionales para añadir infraestructura: obtiene sus recuentos/huellas antes y después y rechaza cualquier diferencia. No crea ni elimina bases ni ejecuta down. Ejecutar secuencialmente, continuando solo tras código cero:

```powershell
# Primero pruebas; --development selecciona explícitamente desarrollo local.
node backend/db/security/session-infrastructure.js migrate
node backend/db/security/session-infrastructure.js permissions
node backend/db/security/session-infrastructure.js verify
node backend/db/security/session-infrastructure.js migrate --development
node backend/db/security/session-infrastructure.js permissions --development
node backend/db/security/session-infrastructure.js verify --development
```

Estas etapas se han ejecutado en `caferacer_test` y `caferacer_dev`, preservando las 23 tablas y sus datos. Dbmate aplica solo la migración pendiente, con transacciones y bloqueo y sin volcado automático. La [política técnica](../backend/db/security/session-privileges.sql) utiliza los mismos parámetros de destino y roles que la funcional y se aplica en una transacción; concede lectura, inserción y borrado, con actualización exclusiva de contenido/caducidad. No concede DDL, delegación, secuencias ni acceso a migraciones. Para una base nueva vacía, el apartado 4 aplica las dos migraciones y el ejecutor de permisos aplica ambas políticas; la infraestructura de roles/bases sigue requiriendo preparación administrativa previa.

El modo normal de los ejecutores existentes sigue dirigido a su base conocida; los verificadores admiten el prefijo histórico o la cadena actual y validan la correspondencia de la tabla técnica. `caferacer_repro` mantiene las cuatro filas ficticias y el estado histórico inicial: no se ha actualizado en esta etapa ni se ha repetido allí una reproducción desde vacío. Las consultas de verificación no afirman que una base con el prefijo anterior disponga de sesiones. La reversión y reconstrucción completas se han probado solamente en `caferacer_test` vacía; nunca ejecutar `cycle` sobre desarrollo o datos que deban conservarse.

`schema.sql` se ha regenerado expresamente desde pruebas mediante `dump` del ejecutor, que exige `pg_dump` 18 en PATH, sin migraciones adicionales ni cambios de datos. La selección del binario 18.6 se realizó solo para el proceso, como en 4.1. El volcado conserva únicamente DDL y versiones; no incluye sesiones, secretos, propietarios o ACL. No editarlo manualmente:

```powershell
node backend/db/security/session-infrastructure.js dump
```

### 10.2. Configuración privada y arranque

[backend/.env.example](../backend/.env.example) documenta los nombres de variables y no contiene credenciales. Además de los parámetros PostgreSQL de 3, `backend/.env` requiere `SESSION_SECRET` privado de al menos 32 bytes aleatorios criptográficos, estable entre reinicios. No imprimirlo ni registrarlo. La preparación local de esta etapa añadió un valor generado con node:crypto cuando no existía y `APP_ORIGIN=http://localhost:5173`, sin alterar credenciales PostgreSQL ni secretos existentes. El archivo permanece excluido de Git. En otros entornos el operador debe aprovisionar su propio secreto privado; no se copia el local ni se genera uno nuevo en cada arranque.

`APP_ORIGIN` debe coincidir exactamente con el origen utilizado por React y su proxy; si Vite utiliza otra URL o puerto, alinear la configuración, sin habilitar comodines. En producción se exige un origen HTTPS explícito. La cookie local HTTP se llama `caferacer.sid`; en producción `__Host-caferacer.sid`, con Secure obligatorio, HttpOnly, SameSite=Lax, Path=/ y sin Domain. Los orígenes HTTPS exigen transporte seguro. `TRUST_PROXY` queda vacío para conexión directa; solo admite IP/CIDR explícitos y acotados de proxies conocidos. No usar true, número de saltos ni redes universales. La topología efectiva y los secretos de producción siguen pendientes de despliegue.

`npm run dev` conserva el arranque conjunto; valida la configuración de sesión antes de escuchar. No crea tablas ni ejecuta migraciones. Las consultas públicas existentes no establecen sesiones. `GET /api/v1/auth/csrf` devuelve solo el token y puede establecer una sesión técnica persistida, sin autenticar. React todavía no integra este endpoint. Las mutaciones exigen el token y Origin válido; si Origin falta, se utiliza Referer del mismo origen. Sin procedencia suficiente se rechazan antes de efectos mediante RFC 9457. Los clientes técnicos de pruebas deben enviar esas cabeceras; no se desactiva la protección para facilitar comprobaciones.

### 10.3. Pruebas y límites de esta etapa

La suite ordinaria usa un almacén doble explícito y no requiere secretos privados ni PostgreSQL. La suite real se activa mediante la variable ya existente y exige la infraestructura actual, las 23 tablas funcionales vacías y ninguna sesión técnica ajena; usa pools independientes y elimina solo los identificadores de sesión creados por la propia prueba. No incorpora el token o la cookie al informe temporal:

```powershell
node backend/tests/establishments-preflight.js
$env:CAFERACER_POSTGRES_INTEGRATION = '1'
try {
  npm test
} finally {
  Remove-Item Env:CAFERACER_POSTGRES_INTEGRATION
}
```

El informe se sobrescribe en `backend/test-results/sessions-postgres/latest.json`, excluido de Git. Las herramientas técnicas utilizan `sessions-infrastructure` y `sessions-development` para sus resultados corrientes. Los casos reales prueban persistencia entre instancias, tokens, orígenes, cookies, permisos, caducidad y limpieza; los errores de almacén simulados se identifican como dobles controlados. Las rutas auxiliares de mutación y regeneración solo pertenecen a pruebas, no al producto. Las comprobaciones de producción utilizan un proxy loopback explícito para verificar cabeceras; no acreditan un despliegue TLS o Neon.

Los campos técnicos de actividad preparan ambos límites de API-75, sin renovar por lecturas automáticas. La selección de acciones autenticadas que llamarán explícitamente a `recordSessionActivity` y la diferenciación de navegación frente a refrescos se integrarán con login/React. Las fechas pasadas de fixtures permiten probar la comprobación del servidor sin esperar días; no existe aún un recorrido autenticado real. La limpieza diferida del adaptador funciona mientras vive el proceso; su ejecución periódica en serverless no está acreditada. Login/logout, API-57, invalidación por cambios, Argon2id, limitación de solicitudes y autorización siguen pendientes. La [bitácora](10_bitacora_de_desarrollo.md#i02--primera-etapa-infraestructura-de-sesiones-y-csrf) conserva los resultados y limitaciones exactos.
