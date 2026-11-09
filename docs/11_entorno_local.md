# 11 · Reproducción del entorno PostgreSQL local

**Estado:** guía operativa actualizada tras `4c4c370`, `29d1bd2` y `57973bb`. Los resultados anteriores se conservan en la [bitácora](10_bitacora_de_desarrollo.md); esta actualización documental no ejecuta comandos ni acredita un nuevo aprovisionamiento.

La guía reúne los procedimientos locales de Dbmate, permisos, semillas y pruebas, conforme a [AT-05, AT-17, AT-18 y AT-21](06_arquitectura.md) y a la [política de evidencias](12_auditoria_de_evidencias.md). La preparación administrativa de roles y bases sigue siendo previa y manual; el despliegue en Neon no está verificado.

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

Las [migraciones Dbmate](../backend/db/migrations/) son la fuente de verdad. No editar archivos ya aplicados. [`schema.sql`](../backend/db/schema.sql) se genera automáticamente, se versiona y no se edita a mano. Los permisos se aplican por separado mediante las políticas [funcional](../backend/db/security/app-privileges.sql), [de sesiones](../backend/db/security/session-privileges.sql) y [de limitación de solicitudes](../backend/db/security/request-limit-privileges.sql).

El repositorio contiene tres migraciones: `20261105195930` crea las 23 tablas funcionales, 206 columnas y 51 FK; `20261108101921` añade `http_sessions`; `20261108185602` añade `request_rate_limits`. Junto con `schema_migrations` son 26 tablas en el esquema completo. Las dos tablas técnicas no amplían el modelo funcional.

Sobre `caferacer_dev` previamente creada y vacía, ejecutar desde la raíz, continuando solo tras código cero:

```powershell
node backend/db/security/development-materialization.js preflight
node backend/db/security/development-materialization.js migrate
node backend/db/security/development-materialization.js permissions
node backend/db/security/development-materialization.js verify
```

Para `caferacer_test` nueva y vacía, comprobar primero identidad, propietario y permisos con las consultas del apartado 2, y ausencia de objetos inesperados:

```sql
SELECT n.nspname, c.relname, c.relkind
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public';
```

Después, sin variables heredadas que alteren el destino de Dbmate, aplicar las migraciones pendientes y las políticas:

```powershell
node node_modules/dbmate/dist/cli.js --env-file backend/.env.dbmate.test --migrations-dir backend/db/migrations --migrations-table public.schema_migrations --no-dump-schema --migration-lock --migration-lock-timeout 10s migrate
node backend/db/security/app-privileges.js apply
node backend/db/security/app-privileges.js verify
```

Dbmate no sustituye la comprobación previa del destino: revisar la configuración privada sin imprimir su URI y no ejecutar contra otra base. Se utiliza `migrate`, sin creación automática de bases, sin volcado y con transacciones y bloqueo de migración. El ejecutor `app-privileges.js` valida `caferacer_test` y los roles reales, rechaza datos funcionales inesperados y aplica las tres políticas cuando están presentes sus tablas. El verificador conserva comprobaciones estructurales y de permisos relevantes; no exige huellas del catálogo ni matrices exhaustivas. La aplicación no puede modificar el esquema ni acceder a `schema_migrations`, y las identidades no requieren concesiones generales sobre secuencias.

Las bases ya materializadas no deben pasar de nuevo por el preflight de una instalación vacía. Para añadir infraestructura a una base funcional existente, utilizar el apartado 10.1. No reconstruir, vaciar ni revertir una base con datos que deban conservarse.

### 4.1. Generación y versionado de `schema.sql`

La regeneración explícita utiliza el comando oficial `dump` de Dbmate mediante el ejecutor técnico, exclusivamente desde pruebas:

```powershell
node backend/db/security/session-infrastructure.js dump
```

El ejecutor comprueba destino, rol y estructuras y exige `pg_dump` 18 en PATH. No ejecuta migraciones ni carga el volcado. En el entorno local verificado se seleccionó `pg_dump` 18.6 solo para el proceso porque el PATH priorizaba 17.4; no modificar el PATH persistente ni trasladar rutas de un equipo a otro.

Dbmate genera DDL y versiones de `schema_migrations`, sin datos funcionales, sesiones, contadores, credenciales, propietarios ni ACL. Las políticas de permisos permanecen separadas. Revisar el diff del volcado y su correspondencia con las migraciones; su generación no acredita una restauración desde él. La comprobación histórica de reproducibilidad de bytes se conserva en la bitácora, sin convertirla en requisito de cada intervención.

## 5. Datos ficticios mínimos de integración

La [semilla SQL mínima](../backend/db/seeds/minimal-demo.sql) y su [ejecutor](../backend/db/seeds/minimal-demo.js) preparan dos establecimientos ficticios y sus cuentas a cero: uno activo con coordenadas y otro inactivo con campos opcionales a `NULL`. No crean usuarios, contraseñas, servicios, movimientos ni auditoría funcional. Su finalidad es comprobar la integración inicial, no formar un catálogo comercial.

Validación reversible, únicamente en pruebas:

```powershell
node backend/db/seeds/minimal-demo.js validate
```

El modo actual utiliza una transacción `READ COMMITTED` como aplicación, comprueba la base funcional vacía, inserta y verifica los datos, rechaza una repetición sobre contenido existente, comprueba el rechazo de un saldo negativo y revierte las filas. Las antiguas tres rondas pertenecen a la ejecución histórica de I00.2; ya no se repiten por rutina. El rollback puede consumir valores de identidad, que no se reinician.

La carga persistente requiere una decisión explícita del operador sobre una base vacía y sin escritores concurrentes:

```powershell
node backend/db/seeds/minimal-demo.js load --confirm-empty-development
```

Este modo no debe ejecutarse sobre el catálogo de desarrollo ya cargado. El mecanismo rechaza contenido existente: no borra, sobrescribe ni actúa como upsert. La reproducción independiente usa la opción del apartado 7. No hay un procedimiento de borrado de datos de demostración en desarrollo.

### 5.1. Establecimientos aprobados de demostración

Se conservan el [manifiesto JSON](../backend/db/seeds/establishments-demo.json), su [ejecutor](../backend/db/seeds/establishments-demo.js) y las [pruebas de guardas](../backend/db/seeds/establishments-demo.test.js). Contienen Sevilla, Málaga y Granada, con seis servicios disponibles cada uno y nueve tipos compartidos, conforme al [catálogo aprobado](01_contexto_y_alcance.md#584-catálogo-común-de-los-tres-establecimientos).

El ejecutor acepta exclusivamente la conexión local de `backend/.env.dbmate` a `caferacer_dev` como `caferacer_migrator`. Verifica destino y esquema; prepara el catálogo sin ampliar los permisos de aplicación sobre `service_types`. Ejecutar sin otros escritores y continuar solo tras código cero:

```powershell
node --test backend/db/seeds/establishments-demo.test.js
node backend/db/seeds/establishments-demo.js validate
node backend/db/seeds/establishments-demo.js load --confirm-development
node backend/db/seeds/establishments-demo.js verify
```

Las guardas son pruebas puras y no conectan a PostgreSQL. `validate` revierte su transacción; `load` confirma los registros ausentes; `verify` utiliza una transacción de solo lectura. Los registros existentes deben coincidir con los datos aprobados: se rechazan diferencias o nombres ambiguos y no se reparan ni sobrescriben automáticamente. Se verifican las relaciones con las cuentas, los servicios y los tipos, y se conservan controles por identificadores y recuentos. Una modificación funcional posterior puede impedir reutilizar la carga; no utilizarla para restablecer datos editados ni saldos.

Las antiguas pruebas opcionales de React sobre desarrollo se retiraron en `57973bb`. La integración de listado y ficha se comprueba con datos controlados en `caferacer_test`, según el apartado 9. Las cargas reales anteriores del catálogo permanecen registradas en la [bitácora](10_bitacora_de_desarrollo.md#datos-de-demostración--catálogo-completo-de-establecimientos), sin fijar sus IDs generados como precondición de futuras instalaciones.

## 6. Evidencias y aspectos pendientes

Vitest, Supertest y Playwright comunican directamente los resultados; los ejecutores CLI conservan salida breve y códigos de salida. No generan informes JSON personalizados ni hashes de procedencia. Los resultados temporales que produzcan las herramientas permanecen ignorados en `test-results/`; no son entradas para verificar otra ejecución.

La [política vigente](12_auditoria_de_evidencias.md) y la [bitácora](10_bitacora_de_desarrollo.md) distinguen resultados históricos, pruebas actuales, dobles controlados y comprobaciones no ejecutadas. Permanecen pendientes el aprovisionamiento remoto, CI, el protocolo global de concurrencia y las verificaciones de servicios todavía no implementados.

## 7. Reproducción integral en una base independiente

La creación administrativa previa de `caferacer_repro`, con propietario `caferacer_migrator`, corresponde al operador autorizado. Los ejecutores solo admiten destinos locales enumerados; `--repro` y `--confirm-empty-reproduction` adaptan en memoria el destino de la configuración privada de pruebas, sin editarla ni operar sobre `caferacer_dev` o `caferacer_test`.

Sobre una base independiente previamente creada y vacía, sin escritores concurrentes:

```powershell
node backend/db/security/development-materialization.js preflight --repro
node backend/db/security/development-materialization.js migrate --repro
node backend/db/security/development-materialization.js permissions --repro
node backend/db/seeds/minimal-demo.js load --confirm-empty-reproduction
node backend/db/security/development-materialization.js verify --repro
```

La reproducción integral acreditada en I00.2 aplicó la migración inicial, permisos y cuatro filas ficticias; no automatizó la creación administrativa de roles y bases. Su resultado se conserva en la [bitácora de I00.2](10_bitacora_de_desarrollo.md#i002--materialización-y-validación-local). No se ha repetido desde vacío tras incorporar sesiones, API-80 y las simplificaciones. Los comandos actuales aplican la cadena disponible, pero su existencia no acredita esa nueva ejecución. No repetir preparación ni carga sobre la base histórica con datos; `verify --repro` permite comprobar el estado esperado sin reconstruirla.

## 8. Formato y procedencia de las evidencias

Los informes originales se recuperan desde Git según [docs/12](12_auditoria_de_evidencias.md#2-inventario-retirado-y-recuperación). Conservan valor para las versiones que identifican; no condicionan las herramientas actuales ni acreditan una ejecución posterior.

### 8.1. Limitación de procedencia del arnés estructural

La limitación de correspondencia entre el antiguo arnés de 1.030 casos y una versión posterior, incluidos sus hashes originales, se conserva en el [registro anterior de procedencia](https://github.com/fishellVvv/CafeRacer/blob/57973bb/docs/11_entorno_local.md#81-limitación-de-procedencia-del-arnés-estructural) y se referencia en la bitácora. La retirada del arnés no resuelve esa limitación ni reatribuye sus resultados. Los commits de simplificación conservan el historial del código retirado.

### 8.2. Comprobaciones actuales de compatibilidad

La cobertura relevante se concentra en las suites actuales. Para comprobar estructuras, migraciones, restricciones críticas, permisos y dos mecanismos SQL concurrentes, preparar primero el entorno aislado del apartado 9.1 y ejecutar:

```powershell
$env:CAFERACER_POSTGRES_INTEGRATION = '1'
try {
  npm run test --workspace=backend -- tests/verification-postgres.test.js tests/postgres-target.test.js
} finally {
  Remove-Item Env:CAFERACER_POSTGRES_INTEGRATION
}
```

Las pruebas representativas de PK, FK, nulabilidad, unicidad, XOR, CHECK y exclusiones temporales usan transacciones reversibles. Los escenarios de bloqueo emplean conexiones independientes, observan esperas reales y limpian únicamente sus fixtures. Acreditan mecanismos SQL parciales, no servicios de membresías o archivos ni el protocolo global de AT-21. Ya no existe un ejecutor propio de reconstrucción; las migraciones siguen gestionándose con Dbmate.

## 9. Integración pública aislada de I01.5

### 9.1. Conexiones y aislamiento

El [sandbox](../backend/tests/support/postgres-sandbox.js) utiliza el [destino de pruebas validado](../backend/tests/support/postgres-target.js): base `caferacer_test`, PostgreSQL 18 local, host y puerto explícitos y conexiones reales de `caferacer_migrator` y `caferacer_app`. Las variables heredadas no seleccionan otra base. Un bloqueo consultivo de sesión impide solapar suites incompatibles; no sustituye la ausencia de escritores ajenos.

El preflight comprueba las estructuras y permisos relevantes una vez y rechaza tablas funcionales con datos, sesiones o contadores técnicos ajenos y objetos inesperados. Los snapshots posteriores usan recuentos; cuando una prueba necesita demostrar que no cambian campos, selecciona las filas de las tablas afectadas. No se calculan hashes completos de las 23 tablas ni se repite el catálogo en cada snapshot.

Las fixtures públicas se confirman para resultar visibles a conexiones independientes. La limpieza comprueba su propiedad y elimina solo sus identificadores; las pruebas reversibles utilizan rollback. Las sesiones se limpian por sus SID y los contadores por las IP y correos ficticios conocidos. El cierre comprueba que no queden datos inesperados y libera transacciones, bloqueo y conexiones. Las identidades pueden avanzar: no se reinician secuencias.

### 9.2. Comandos y resultados

Desde la raíz, antes de activar integración:

```powershell
node backend/tests/establishments-preflight.js
```

Ejecutar secuencialmente las suites públicas, sin escritores concurrentes:

```powershell
$env:CAFERACER_POSTGRES_INTEGRATION = '1'
try {
  npm run test --workspace=backend -- tests/establishments-postgres.test.js tests/establishments-errors.test.js
  npm run test --workspace=frontend -- tests/integration/establishments-postgres.test.jsx
  npm run test:e2e --workspace=frontend -- tests/e2e/establishments.spec.js
} finally {
  Remove-Item Env:CAFERACER_POSTGRES_INTEGRATION
}
```

Comprobar el código de salida de cada comando y detenerse ante fallos. Backend usa Supertest; frontend integra React/jsdom con Vite, Express y PostgreSQL; Playwright utiliza Chrome instalado y contextos temporales. Son alcances distintos. Las suites del frontend que comparten PostgreSQL deben invocarse por separado: la configuración permite paralelismo entre archivos y el guard de exclusión rechaza el solapamiento.

Sin la variable de integración, `npm test` ejecuta las pruebas ordinarias y omite las suites SQL. Las pruebas puras del cargador de demostración conservan su comando Node del apartado 5.1. No quedan pruebas públicas opcionales contra desarrollo ni un ejecutor HTTP de establecimientos basado en `node:test`.

### 9.3. Evidencias y límites

Los resultados de cada ejecución se consultan en la salida de Vitest o Playwright. No se generan los antiguos `latest.json`, hashes de fuentes ni capturas personalizadas. La recuperación de informes y capturas históricos se describe en [docs/12](12_auditoria_de_evidencias.md); no constituyen una comparación visual del código actual.

La cobertura pública conserva listado y ficha, validación previa a SQL, inactivos, ordenación, BIGINT como strings, coordenadas numéricas, nulos, servicios disponibles/no disponibles y respuestas vacías. Los errores técnicos y la serialización segura de Pino se comprueban con un pool controlado; no se simula una caída real de PostgreSQL. React y Chrome cubren navegación y caché, con dos anchuras representativas en E2E. No se acredita revisión estética definitiva, auditoría WCAG, CLS, dispositivos físicos o matriz multinavegador. Se mantienen las exclusiones de API-47.

## 10. Sesiones PostgreSQL y CSRF: primera etapa de I02

La [primera etapa de arquitectura](06_arquitectura.md#63-infraestructura-local-de-sesiones-y-csrf-primera-etapa-de-i02) introdujo `http_sessions`. I02 incorpora registro, login/logout, perfil/credenciales, API-80, consultas administrativas, roles/asignaciones, reactivación e interfaces y retorno REC-02. El [seguimiento](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) diferencia el cierre local del alcance implementado de la desactivación completa I06.4, la asignación inicial manual y la infraestructura remota pendientes.

### 10.1. Actualización aditiva y permisos

Sobre una base que ya tenga aplicado el esquema funcional, el [ejecutor técnico](../backend/db/security/session-infrastructure.js) valida destino, rol, catálogo y permisos funcionales, aplica solo migraciones pendientes mediante Dbmate y conserva los recuentos funcionales. No exige vaciar los datos para añadir infraestructura, no crea bases ni ejecuta down. Probar primero en una base aislada autorizada y continuar solo tras código cero:

```powershell
node backend/db/security/session-infrastructure.js migrate
node backend/db/security/session-infrastructure.js permissions
node backend/db/security/session-infrastructure.js verify
```

La opción explícita `--development` selecciona desarrollo para esas mismas etapas, después de revisar el destino y autorizar su aplicación. La primera etapa de sesiones está acreditada en desarrollo y pruebas; API-80 se aplicó y probó en `caferacer_test`. La aplicación efectiva de esta última migración y sus permisos en desarrollo queda por confirmar: no se deduce del volcado ni de su presencia en Git.

La política de sesiones concede lectura, inserción de sus tres columnas, actualización de contenido/caducidad y borrado, sin modificar el SID. La política de contadores permite lectura e inserción y actualización de `events`, sin borrar contadores ni modificar sus claves desde la aplicación. Ambas mantienen la separación del migrador, DDL denegado y ausencia de acceso a metadatos o secuencias. Los esquemas funcionales y sus permisos no se amplían.

### 10.2. Configuración privada y arranque

[backend/.env.example](../backend/.env.example) enumera las variables sin credenciales. Además de la conexión de aplicación, `backend/.env` requiere `SESSION_SECRET` privado, estable entre reinicios y de al menos 32 bytes aleatorios, y `APP_ORIGIN` coincidente con el origen real de React. No generar otro secreto en cada arranque ni registrarlo. En producción el origen debe ser explícito y HTTPS.

La cookie local se llama `caferacer.sid` y, en producción, `__Host-caferacer.sid`. Se configura HttpOnly, SameSite=Lax, Path=/ y sin Domain; Secure es obligatorio con un origen HTTPS y siempre en producción. `TRUST_PROXY` solo admite las IP/CIDR acotadas de proxies conocidos; no utilizar confianza universal ni número de saltos. La topología y los secretos remotos siguen pendientes de despliegue.

`npm run dev` inicia frontend y backend mediante concurrently; valida la configuración de sesión, pero no crea tablas ni aplica migraciones. React obtiene CSRF por `GET /api/v1/auth/csrf` y lo conserva solo en memoria. Las mutaciones exigen el token y procedencia autorizada mediante Origin o, cuando falta, Referer. Las lecturas públicas de establecimientos no cargan sesiones; las consultas privadas pertinentes sí pasan por ese procesamiento. Se conserva RFC 9457 y Cache-Control: no-store para respuestas privadas.

### 10.3. Pruebas y límites de esta etapa

Las suites ordinarias utilizan dobles explícitos. La integración real se activa con la misma variable y las condiciones del apartado 9.1. Seleccionar únicamente los archivos relacionados con el cambio y ejecutarlos sin solapar otras suites sobre la base; por ejemplo:

```powershell
$env:CAFERACER_POSTGRES_INTEGRATION = '1'
try {
  npm run test --workspace=backend -- tests/users-postgres.test.js tests/auth-postgres.test.js tests/sessions-postgres.test.js tests/request-limits-postgres.test.js tests/email-change-postgres.test.js tests/password-change-postgres.test.js tests/admin-users-postgres.test.js tests/administration-postgres.test.js
  if ($LASTEXITCODE -ne 0) { throw "Backend integration failed" }
  npm run test --workspace=frontend -- tests/integration/login-browser-postgres.test.jsx
} finally {
  Remove-Item Env:CAFERACER_POSTGRES_INTEGRATION
}
```

I02.6 ejecuta las ocho suites backend anteriores y los tres recorridos de la suite Chrome existente; los resultados efectivos se registran en la [bitácora](10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad). Las suites usan fixtures propias, nunca administradores persistentes de desarrollo; no se reconstruye la base ni se ejecutan migraciones. Quedan pendientes API-73/I06.4, la ejecución manual de la asignación del primer administrador, el resumen completo de Mi cuenta y las autorizaciones de módulos futuros, además de despliegue y limpieza remota. IF-27 sigue parcial respecto al cambio de estado y REC-02 solo admite sus tres rutas implementadas.
