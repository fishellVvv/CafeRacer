# 11 · Reproducción del entorno PostgreSQL local

**Estado:** guía operativa actualizada tras `4c4c370`, `29d1bd2` y `57973bb`. Los resultados anteriores se conservan en la [bitácora](10_bitacora_de_desarrollo.md); esta actualización documental no ejecuta comandos ni acredita un nuevo aprovisionamiento.

La guía reúne los procedimientos locales de Dbmate, permisos, semillas y pruebas, conforme a [AT-05, AT-17, AT-18 y AT-21](06_arquitectura.md) y a la [política de evidencias](12_auditoria_de_evidencias.md). La preparación administrativa de roles y bases sigue siendo previa y manual; la materialización de Neon y el primer despliegue funcional en Vercel se registran separadamente en los apartados 11 y 12.

## 1. Requisitos y límites

- Node.js 24, dependencias del lockfile y binario de Dbmate proporcionado por el workspace de backend. En una copia nueva, `npm ci` desde la raíz reproduce las dependencias; no es necesario instalar herramientas globales.
- PostgreSQL 18 local; las evidencias actuales corresponden a 18.6 en Windows, UTF8, proveedor `libc`, `LC_COLLATE` y `LC_CTYPE` `Spanish_Spain.1252`, y `btree_gist` 1.8 disponible en `public`.
- Conexión administrativa local para preparar únicamente roles y bases que todavía no existan. Los ejecutores de migración y permisos no crean bases ni roles.
- Todos los comandos Node siguientes se ejecutan desde la raíz del repositorio. El aprovisionamiento y la carga inicial requieren ausencia de procesos que escriban simultáneamente; la carga no coordina servicios de negocio.
- Ante objetos, propietarios, permisos, identidades o datos inesperados, detenerse y revisar. No borrar, recrear ni modificar automáticamente recursos existentes para forzar la reproducción.

El cotejamiento indicado es el verificado en Windows. No debe trasladarse literalmente a otro sistema operativo ni a Neon. La materialización remota y la comprobación de su perfil explícito se registran en el [apartado 11](#11-materialización-en-neon--i065); no acreditan por sí solas equivalencia funcional de comparaciones ni aislamiento de Preview o integración de la aplicación desplegada.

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

El repositorio contiene cinco migraciones. `20261105195930` crea las 23 tablas funcionales, 206 columnas y 51 FK. `20261108101921` añade `http_sessions` y `20261108185602` añade `request_rate_limits`. [20261110133000](../backend/db/migrations/20261110133000_recipient_lookup_limits.sql) amplía sus contadores para API-131. [20261122000000](../backend/db/migrations/20261122000000_image_variants.sql) añade las cuatro columnas de miniatura a `files`. El esquema completo comprende 26 tablas, incluida `schema_migrations`, y 210 columnas funcionales.

**Estado de la migración de I04.5:** `20261110133000` está aplicada y verificada en `caferacer_test`; la actualización aditiva de `caferacer_dev` se recoge en la [integración manual de desarrollo](10_bitacora_de_desarrollo.md#i061-e-i065--integración-manual-de-merchandising-con-blob-de-development). Su aplicación posterior en Neon Production mediante Dbmate y la verificación de cuatro migraciones aplicadas y cero pendientes constan en la [preparación del cierre técnico de I06.5](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico), sin repetir la materialización inicial ni acreditar otros entornos.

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

La [política vigente](12_auditoria_de_evidencias.md) y la [bitácora](10_bitacora_de_desarrollo.md) distinguen resultados históricos, pruebas actuales, dobles controlados y comprobaciones no ejecutadas. Neon está materializado y el primer recorrido funcional en Vercel Production está comprobado manualmente, según los apartados 11 y 12. La CI ordinaria dispone de una ejecución satisfactoria registrada en I06.5; no ejecuta las pruebas PostgreSQL condicionadas por `CAFERACER_POSTGRES_INTEGRATION` ni sustituye la evidencia local previa. El protocolo global de concurrencia y las verificaciones remotas no examinadas no quedan acreditados por esa CI.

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

### 9.4. Extensión local de I03.1: portada y proximidad

La [suite conjunta](../frontend/tests/integration/home-proximity-browser-postgres.test.jsx) reutiliza el sandbox y sus fixtures, con servidores Vite/Express efímeros, sesiones configuradas para el origen temporal y Chrome real headless. Comprueba PostgreSQL 18.6 en `caferacer_test`; emula posición y permisos en el contexto de Chrome, sin sustituir respuestas HTTP. Ejecutar por separado de otras suites PostgreSQL, tras preparar 9.1:

```powershell
$env:CAFERACER_POSTGRES_INTEGRATION = '1'
try {
  npm run test --workspace=frontend -- tests/integration/home-proximity-browser-postgres.test.jsx
} finally {
  Remove-Item Env:CAFERACER_POSTGRES_INTEGRATION
}
```

Los resultados y capturas corrientes permanecen ignorados en `frontend/test-results/`. El [cierre de I03.1](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad) acredita ambas anchuras, privacidad, excepciones y limpieza del entorno; no acredita GPS físico, pruebas productivas de proximidad ni accesibilidad completa. Este cierre documental no ejecuta de nuevo el comando.

## 10. Sesiones PostgreSQL y CSRF: primera etapa de I02

La [primera etapa de arquitectura](06_arquitectura.md#63-infraestructura-local-de-sesiones-y-csrf-primera-etapa-de-i02) introdujo `http_sessions`. I02 incorpora registro, login/logout, perfil/credenciales, API-80, consultas administrativas, roles/asignaciones, reactivación e interfaces y retorno REC-02. El [seguimiento](08_planificacion_y_seguimiento.md#721-seguimiento-de-implementación) diferencia el cierre local del alcance implementado de la desactivación completa I06.4, la asignación inicial manual y la infraestructura remota pendientes.

### 10.1. Actualización aditiva y permisos

Sobre una base que ya tenga aplicado el esquema funcional, el [ejecutor técnico](../backend/db/security/session-infrastructure.js) valida destino, rol, catálogo y permisos funcionales, aplica solo migraciones pendientes mediante Dbmate y conserva los recuentos funcionales. No exige vaciar los datos para añadir infraestructura, no crea bases ni ejecuta down. Probar primero en una base aislada autorizada y continuar solo tras código cero:

```powershell
node backend/db/security/session-infrastructure.js migrate
node backend/db/security/session-infrastructure.js permissions
node backend/db/security/session-infrastructure.js verify
```

La opción explícita `--development` selecciona desarrollo para esas mismas etapas, después de revisar el destino y autorizar su aplicación. La actualización de desarrollo se realiza desde la raíz, continuando solo tras código cero y `passed: true` en cada etapa:

```powershell
node backend/db/security/session-infrastructure.js migrate --development
node backend/db/security/session-infrastructure.js permissions --development
node backend/db/security/session-infrastructure.js verify --development
```

La [integración manual de desarrollo](10_bitacora_de_desarrollo.md#i061-e-i065--integración-manual-de-merchandising-con-blob-de-development) registra su ejecución comunicada y la recuperación del registro y login tras incorporar `request_rate_limits`. La presencia de SQL en Git o en el volcado no acredita su aplicación en otro entorno.

La actualización WebP usa estas mismas etapas. Tras migrar, `permissions` concede al rol de aplicación la inserción de los campos nuevos de `files` mediante la política funcional y mantiene denegada su actualización. `verify` comprueba el esquema y los permisos efectivos. La migración y los permisos están aplicados y verificados en `caferacer_test` y `caferacer_dev`. El descenso de la migración se rechaza si existen imágenes optimizadas registradas.

El backend actualizado consulta las columnas nuevas también al entregar imágenes anteriores. Completar las tres etapas antes de utilizar ese backend. En Development, la ausencia de `fil_thumbnail_storage_locator` produjo un `500` en la entrega de contenido aunque el listado de galería devolvía `200`. El [registro de la incidencia](10_bitacora_de_desarrollo.md#revisión-posterior-a-la-segunda-entrega-parcial) recoge el diagnóstico, la actualización aditiva y la prueba posterior.

La política de sesiones concede lectura, inserción de sus tres columnas, actualización de contenido/caducidad y borrado, sin modificar el SID. La política de contadores permite lectura e inserción y actualización de `events`, sin borrar contadores ni modificar sus claves desde la aplicación. Ambas mantienen la separación del migrador, DDL denegado y ausencia de acceso a metadatos o secuencias.

### 10.2. Configuración privada y arranque

[backend/.env.example](../backend/.env.example) enumera las variables sin credenciales. Además de la conexión de aplicación, `backend/.env` requiere `SESSION_SECRET` privado, estable entre reinicios y de al menos 32 bytes aleatorios, y `APP_ORIGIN` coincidente con el origen real de React. No generar otro secreto en cada arranque ni registrarlo. En producción el origen debe ser HTTPS; la obtención automática exclusiva de Vercel Production se describe en el [apartado 12](#12-preparación-del-backend-en-vercel-services).

La cookie local se llama `caferacer.sid` y, en producción, `__Host-caferacer.sid`. Se configura HttpOnly, SameSite=Lax, Path=/ y sin Domain; Secure es obligatorio con un origen HTTPS y siempre en producción. Localmente y con proxies genéricos, `TRUST_PROXY` solo admite las IP/CIDR acotadas de proxies conocidos; no utilizar confianza universal ni número de saltos. Vercel utiliza el adaptador específico del apartado 12, con `TRUST_PROXY` vacío. La comprobación efectiva sobre la aplicación desplegada permanece pendiente.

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

I02.6 ejecuta las ocho suites backend anteriores y los tres recorridos de la suite Chrome existente; los resultados efectivos y los pendientes de aquel cierre se registran en la [bitácora](10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad). Las suites usan fixtures propias, nunca administradores persistentes de desarrollo; no se reconstruye la base ni se ejecutan migraciones. La desactivación completa se incorporó después en [I06.4](10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas); la preparación manual del primer administrador local se concreta a continuación. Estas actuaciones no acreditan por sí solas las autorizaciones restantes ni el despliegue y mantenimiento remotos.

### 10.4. Preparación manual excepcional del primer administrador de desarrollo

Esta intervención inicial se limita a `caferacer_dev` local cuando todavía no existe ningún administrador general. Se utiliza pgAdmin con una conexión administrativa autorizada; no se modifican los roles PostgreSQL ni se amplían los permisos de `caferacer_app`. La cuenta objetivo debe haberse registrado por HTTP, estar activa, carecer de rol administrativo y establecimiento asignado y corresponder al operador autorizado. El registro público conserva sus restricciones. Con un administrador ya existente se utilizan las operaciones ordinarias de IF-27, no este procedimiento.

La secuencia siguiente es una guía de reproducción manual, no una transcripción del SQL de la sesión comunicada ni un programa de bootstrap. No requiere guardar un script, crear funciones o introducir datos personales. En Query Tool, comprobar la conexión antes de iniciar la transacción:

```sql
SELECT current_database() AS database, current_user AS database_role,
       host(inet_server_addr()) AS server_address, inet_server_port() AS port;
SELECT count(*) AS administrators
FROM public.users WHERE usr_administrative_role = 'general_administrator';
```

Continuar únicamente si el servidor es local, la base es `caferacer_dev`, el rol de conexión es el autorizado para la intervención y el recuento es cero. No utilizar `caferacer_test`, Neon ni conexiones Production. Mantener detenidos los demás escritores durante la preparación. Identificar privadamente la cuenta registrada y sustituir `ID_OBJETIVO` por su identificador decimal en las sentencias siguientes; nunca seleccionar por posición, nombre supuesto o primer registro disponible. No copiar contraseñas, tokens ni datos de contacto al SQL o a las evidencias.

Ejecutar cada sentencia por separado y revisar el resultado antes de continuar; no confirmar automáticamente el conjunto. Bloquear y comprobar que se obtiene exactamente la cuenta activa sin rol ni asignación:

```sql
BEGIN;
SELECT usr_id, usr_active, usr_administrative_role, usr_est_managed_id
FROM public.users WHERE usr_id = ID_OBJETIVO FOR UPDATE;
```

Actualizar solo el rol de aplicación y exigir exactamente una fila devuelta. Se conservan credenciales, perfil, membresía y saldos:

```sql
UPDATE public.users
SET usr_administrative_role = 'general_administrator'
WHERE usr_id = ID_OBJETIVO AND usr_active
  AND usr_administrative_role IS NULL AND usr_est_managed_id IS NULL
RETURNING usr_id, usr_active, usr_administrative_role, usr_est_managed_id;
DELETE FROM public.http_sessions
WHERE sess->'user'->>'id' = ID_OBJETIVO::text;
```

Antes de confirmar, insertar un único registro de auditoría `set_role` en la misma transacción, conforme al [origen, responsable y recurso principal](05_modelo_de_datos.md#5316-registro-común-origen-recurso-y-cambios-mínimos). En este procedimiento el operador es el titular de la cuenta objetivo: se atribuye origen humano a esa cuenta y se registra el cambio mínimo. No inventar otro responsable ni clasificar la intervención manual como proceso automático:

```sql
INSERT INTO public.operation_records
  (orc_occurred_at, orc_operation_type, orc_origin,
   orc_usr_responsible_id, orc_usr_id, orc_change_summary,
   orc_previous_values, orc_new_values)
VALUES
  (clock_timestamp(), 'set_role', 'human', ID_OBJETIVO, ID_OBJETIVO,
   'Asignación manual excepcional del primer administrador de desarrollo',
   jsonb_build_object('administrativeRole', NULL::text),
   jsonb_build_object('administrativeRole', 'general_administrator'))
RETURNING orc_id, orc_operation_type, orc_origin, orc_usr_responsible_id, orc_usr_id;
```

Revisar la única fila modificada, la única auditoría insertada y la ausencia de sesiones de la cuenta. Ante cualquier discrepancia o error, ejecutar `ROLLBACK` y detenerse. Solo tras esas comprobaciones ejecutar `COMMIT` explícito. En una consulta posterior a la confirmación, repetir la lectura del rol y comprobar sesiones y auditoría sin recuperar datos personales:

```sql
SELECT usr_id, usr_active, usr_administrative_role, usr_est_managed_id
FROM public.users WHERE usr_id = ID_OBJETIVO;
SELECT count(*) AS remaining_sessions FROM public.http_sessions
WHERE sess->'user'->>'id' = ID_OBJETIVO::text;
SELECT orc_id, orc_operation_type, orc_origin, orc_usr_responsible_id, orc_usr_id
FROM public.operation_records
WHERE orc_usr_id = ID_OBJETIVO AND orc_operation_type = 'set_role';
```

Iniciar una sesión HTTP nueva y comprobar el acceso administrativo. La revocación de sesiones evita reutilizar el contexto anterior al cambio. La [bitácora de integración](10_bitacora_de_desarrollo.md#i061-e-i065--integración-manual-de-merchandising-con-blob-de-development) distingue la ejecución manual comunicada de las pruebas automatizadas con fixtures. Este procedimiento local no autoriza preparar administradores ni reutilizar credenciales en Production o Preview.

### 10.5. Comprobación manual con Blob privado de Development

Antes del recorrido React, comprobar que Express utiliza exclusivamente `caferacer_dev` local y que el almacén Blob es privado y está reservado para Development, separado de Production. `backend/.env` debe contener `CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN` del almacén aislado y `FILE_ASSOCIATION_PROOF_SECRET` privado de al menos 32 caracteres, distinto de `SESSION_SECRET`; no mostrar sus valores ni compartirlos entre entornos. El [adaptador](../backend/src/modules/files/blob-storage.js) selecciona expresamente la credencial local. Si falta aislamiento o configuración, detenerse sin sustituirla por un token productivo. Reiniciar el backend tras una modificación manual de su entorno.

Con una imagen pequeña de prueba sin datos personales, iniciar sesión con el administrador local, guardar primero el producto como borrador sin imágenes e incorporar su primera principal desde IF-31. El frontend sube el archivo y reconsulta el producto antes de asociarlo; el recorrido y sus límites se concretan en [API-B11](api/b11_archivos_e_imagenes.md#api-b112--carga-privada-y-legitimidad) y en [FirstProductImage](../frontend/src/features/admin/AdminMerchandisePage/FirstProductImage/FirstProductImage.jsx). Completar los campos obligatorios, publicar y comprobar catálogo y ficha en una ventana de incógnito. No borrar automáticamente el producto ni el objeto de prueba. Los resultados comunicados y las verificaciones no acreditadas se mantienen únicamente en la [bitácora](10_bitacora_de_desarrollo.md#i061-e-i065--integración-manual-de-merchandising-con-blob-de-development).

### 10.6. Inspección manual del almacenamiento de Development

Antes de una inspección autorizada, confirmar el almacén privado exclusivo de Development y su separación de Production. El [CLI de mantenimiento](../backend/src/modules/files/cleanup-registered-cli.js) utiliza para `--scope=orphans` las cinco variables `PG*` del apartado 3, con destino loopback, `caferacer_dev` y `caferacer_app`, además de `CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN` y `CAFERACER_BLOB_LOCAL_STORE_ID`. El identificador admite el prefijo oficial `store_`; se compara completo con el token, preservando su caso. No se añade otra URL de conexión ni una variable duplicada del almacén. No mostrar estos valores ni cambiar secretos automáticamente.

Desde la raíz, el comando siguiente solo inspecciona; no constituye autorización para acceder a otro entorno ni para eliminar objetos:

```powershell
node --env-file=backend/.env backend/src/modules/files/cleanup-registered-cli.js --environment=local --scope=orphans --limit=25
```

El CLI verifica la identidad PostgreSQL efectiva y el modo de solo lectura antes de consultar Blob. El límite máximo es 100 objetos de la primera página; `hasMore` indica inventario parcial, sin publicar el cursor o localizadores. Se comprueban ámbito privado, antigüedad mínima de 24 horas, metadatos, cambios del objeto y ausencia observada de registro. `blockedByUnknownOperations` no autoriza borrado: `--scope=orphans --execute` se rechaza porque no puede excluirse una carga pendiente. El mantenimiento de archivos registrados conserva su mecanismo y configuración anteriores, con eliminación solo por opción explícita; su borrado físico real permanece sin acreditar. Los resultados y límites comunicados se registran únicamente en el [cierre de I06.1](10_bitacora_de_desarrollo.md#i061--cierre-local-de-archivos-y-gpx).

## 11. Materialización en Neon · I06.5

**Actualización posterior:** la cuarta migración `20261110133000_recipient_lookup_limits.sql` se aplicó mediante Dbmate a Neon Production, con cuatro aplicadas y cero pendientes, según la [evidencia comunicada de I06.5](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico). No se repitieron las fases de base vacía siguientes; estas describen exclusivamente la materialización inicial de tres migraciones.

**Estado:** materialización real completada el 10/11/2026 en el proyecto CafeRacer, rama `production`, región Frankfurt, PostgreSQL 18.6, base `neondb`. Las cuatro fases finalizan con `passed: true`; `migrate` confirma `migrationsApplied: true`, y `permissions` confirma `permissionsApplied: true` con advertencia `01007`. Tanto `permissions` como `verify` acreditan `applicationTablesRead: 25`. El [registro de ejecución y catálogo](10_bitacora_de_desarrollo.md#i065--materialización-de-postgresql-en-neon) recoge la evidencia confirmada. El primer despliegue funcional de la aplicación está acreditado separadamente en el apartado 12; El cierre técnico mínimo posterior de I06.5 se recoge en el apartado 12.1.

Las fases de instalación desde una base vacía quedan como procedimiento reproducible, no como instrucciones para repetirlas sobre la base ya materializada. Antes de cualquier operación futura autorizada, contrastar en la consola el endpoint directo exacto de esa rama y los dos roles SQL existentes. El nombre `neondb` por sí solo no identifica proyecto o rama. Los roles creados mediante consola/API de Neon pueden heredar `neon_superuser`; esta pertenencia no es apropiada para los roles técnicos separados y el preflight la rechaza, conforme a la [gestión de roles de Neon](https://neon.com/docs/manage/roles).

El [ejecutor remoto explícito](../backend/db/security/neon-materialization.js) reutiliza las tres migraciones, las tres políticas SQL del apartado 4 y los verificadores estructurales y de privilegios existentes. No modifica los ejecutores locales: estos mantienen loopback, bases locales y el perfil regional verificado en Windows. La adaptación remota admite el propietario `neondb_owner` y `public` del propietario de la base, exige TLS con certificado y hostname verificados, fija endpoint/base/roles y contrasta un perfil regional previamente revisado. Dbmate utiliza conexión directa, conforme a [AT-12](06_arquitectura.md#53-at-12--postgresql-gestionado-mediante-neon), y `sslmode=verify-full`, recomendado por [Neon](https://neon.com/docs/connect/connect-securely#connection-modes). No se utiliza `neondb_owner` como identidad de ejecución, conexión agrupada, `rejectUnauthorized: false` ni confianza TLS reducida.

### 11.1. Configuración privada y comprobaciones anteriores

Preparar manualmente `backend/.env.neon`, ya excluido por `.gitignore`; no reutilizar `.env.dbmate`, `.env.dbmate.test` ni la configuración de la aplicación. Comprobar la exclusión con `git check-ignore backend/.env.neon`. Los siguientes valores son marcadores que deben sustituirse en un editor privado, nunca mediante comandos con contraseñas visibles:

```dotenv
NEON_EXPECTED_HOST=REEMPLAZAR_ENDPOINT_DIRECTO
NEON_MIGRATOR_DATABASE_URL=postgresql://caferacer_migrator:REEMPLAZAR_CLAVE_CODIFICADA@REEMPLAZAR_ENDPOINT_DIRECTO/neondb?sslmode=verify-full
NEON_APP_DATABASE_URL=postgresql://caferacer_app:REEMPLAZAR_CLAVE_CODIFICADA@REEMPLAZAR_ENDPOINT_DIRECTO/neondb?sslmode=verify-full
NEON_LOCALE_PROVIDER=REEMPLAZAR
NEON_COLLATE=REEMPLAZAR
NEON_CTYPE=REEMPLAZAR
NEON_LOCALE=
```

Codificar los caracteres reservados de cada contraseña en el URI. Ambos URI deben seleccionar el mismo endpoint directo y puerto 5432, base `neondb` y su rol correspondiente; solo se admite `sslmode=verify-full`. El ejecutor no toma destinos ni credenciales de variables ambientales `PG*` o `DATABASE_URL`. Dbmate recibe el URI mediante una variable privada de su proceso, sin incorporarlo a argumentos ni publicar su salida. Si el almacén de certificados del cliente impide validar TLS, detener la ejecución y revisar las CA de confianza, sin desactivar la validación.

El perfil regional debe proceder de una inspección de solo lectura autorizada de ese destino, antes de preparar la fase de escritura. No copiar `Spanish_Spain.1252` ni asumir equivalencia de ordenación o conversión de mayúsculas entre Windows y Neon. Obtener y revisar:

```sql
BEGIN READ ONLY;
SELECT current_database(), current_user, session_user, version();
SELECT pg_get_userbyid(datdba) AS owner, pg_encoding_to_char(encoding) AS encoding,
       datlocprovider, datcollate, datctype, datlocale
FROM pg_database WHERE datname = current_database();
SELECT name, version, installed, trusted
FROM pg_available_extension_versions WHERE name = 'btree_gist';
COMMIT;
```

Tras revisar los resultados, trasladar `datlocprovider`, `datcollate`, `datctype` y `datlocale` a las cuatro variables regionales; representar un valor SQL nulo mediante valor vacío. Para `libc` se exigen cotejamiento y clasificación no vacíos; para ICU/builtin se exige su locale. La comprobación de metadatos no acredita equivalencia funcional de comparaciones: si los resultados regionales son incompatibles con las reglas confirmadas, detenerse y resolverlo antes de migrar, sin modificar el modelo o las migraciones para eludirlo.

El preflight exige autenticación real como cada rol, TLS, PostgreSQL 18.6 primario, UTF8 y el propietario previsto. Comprueba LOGIN y CONNECT/USAGE de ambos roles, CREATE de base/esquema solo para el migrador, ausencia de atributos globales o pertenencias elevadas y separación respecto al propietario/migrador. Antes de migrar exige `public` vacío, sin funciones, tipos u objetos inesperados; únicamente `plpgsql` instalado y `btree_gist` 1.8 de confianza disponible. Si Neon contiene extensiones o esquemas gestionados no contemplados, detenerse y revisarlos, sin borrarlos ni ampliar silenciosamente las excepciones.

### 11.2. Fases de primera materialización

Los siguientes comandos describen las fases ya ejecutadas, desde la raíz y con autorización expresa del destino remoto. Para una instalación nueva se continúa exclusivamente tras código cero y revisión de cada resultado; no repetir `preflight` de base vacía ni `migrate` sobre la instalación actual para forzar una reconstrucción:

```powershell
node backend/db/security/neon-materialization.js preflight
node backend/db/security/neon-materialization.js migrate --confirm-production
node backend/db/security/neon-materialization.js permissions --confirm-production
node backend/db/security/neon-materialization.js verify
```

`migrate` repite el preflight de base vacía, comprueba el inventario de las tres migraciones y utiliza Dbmate `migrate`, con transacciones por archivo, bloqueo de migración y sin crear bases ni generar `schema.sql`. Después verifica las tres versiones, las 23 tablas funcionales, 206 columnas, 51 FK, las tablas técnicas y la extensión. `permissions` requiere el esquema completo y aplica las tres políticas sin modificaciones, en una transacción y con los identificadores esperados mediante `set_config`; contrasta los privilegios efectivos antes de confirmar. CONNECT y USAGE deben estar ya aprovisionados, como en la situación comunicada. Si el migrador no tiene opción de concederlos, los GRANT repetidos de la política pueden emitir advertencias sin cambiar esos permisos existentes; no se omite la política ni se aceptan privilegios efectivos distintos de los exigidos. El ejecutor comunica únicamente los códigos de advertencia, sin detalles privados.

`verify` comprueba de nuevo identidad, entorno, catálogo, propietarios, versiones y permisos, y realiza lecturas como aplicación en una transacción de solo lectura. Para la primera materialización se esperan 26 tablas contando `schema_migrations`, con las otras 25 vacías, sin acceso de aplicación a metadatos de migración ni concesiones generales de secuencias. Esa condición inicial no describe la base actual tras el registro de la cuenta de prueba del apartado 12 ni autoriza su limpieza o la repetición del procedimiento. No se ejecutan fixtures, seeds, pruebas destructivas, altas de administradores, `down`, `drop`, reconstrucciones ni cambios de roles. La conexión directa de verificación no sustituye la comprobación posterior del pool y las sesiones del backend desplegado.

Ante un fallo, detenerse: Dbmate confirma por migración, por lo que puede existir una materialización parcial. No repetir el preflight de base vacía, limpiar objetos ni ejecutar rollback automático para forzar el avance; revisar el estado y acordar la continuación. Las políticas sí confirman o revierten juntas. La ejecución remota de migraciones, permisos y verificación de catálogo queda acreditada por los resultados confirmados del 10/11/2026, separadamente de las pruebas locales anteriores y del primer despliegue funcional del apartado 12. En aquella primera materialización quedaron pendientes el aislamiento efectivo entre entornos, la ejecución programada y las verificaciones remotas restantes; la evidencia posterior se delimita en el apartado 12.1. Esta actualización documental no realiza operaciones remotas ni incorpora credenciales o contenido de archivos privados.

## 12. Preparación del backend en Vercel Services

**Estado vigente:** Vercel Production sirve [CafeRacer](https://caferacer-tfg.vercel.app/) con el despliegue del commit `15708bf`. El origen está configurado explícitamente en `APP_ORIGIN`. El dominio anterior, `caferacer-omega.vercel.app`, redirige al vigente mediante HTTP 307. El inicio de sesión comprobado por el autor y el alcance de esta verificación se recogen en la [bitácora](10_bitacora_de_desarrollo.md#preparación-de-la-publicación-pública).

**Primer despliegue:** Vercel Production quedó en estado READY sobre `aa6184f` y el autor lo comprobó manualmente el 10/11/2026 en el dominio anterior. El [registro de resultados](10_bitacora_de_desarrollo.md#i065--primer-despliegue-funcional-en-vercel) acredita consulta de establecimientos a Neon, token CSRF conservado al recargar, registro, login, resumen sin membresía y con cero créditos, persistencia de sesión tras recarga y logout. La preparación previa se probó con HTTP y persistencia simulada. Se mantiene [vercel.json](../vercel.json), con `/api/*` dirigido al backend y el resto al frontend. [src/vercel.js](../backend/src/vercel.js) configura sesiones y el adaptador descrito en [AT-09](06_arquitectura.md#61-at-09--autenticación-y-sesiones-gestionadas-por-el-servidor). El arranque local por `src/server.js` permanece independiente.

**Observación posterior de IF-01:** el autor comunica mediante captura que la portada se ha mostrado publicada, con el alcance limitado registrado en [I03.1](10_bitacora_de_desarrollo.md#i031--cierre-local-de-portada-pública-y-búsqueda-por-proximidad). No se reatribuye esa observación al recorrido de `aa6184f` ni se consideran ejecutadas pruebas remotas de proximidad, privacidad, responsive o accesibilidad; esta observación no constituye una revisión visual detallada del cierre técnico mínimo de I06.5.

Para el servicio backend del entorno **Production**, preparar las siguientes variables sin copiarlas a valores `VITE_*` ni a archivos versionados:

| Variable | Configuración requerida |
| --- | --- |
| `NODE_ENV` | `production` |
| `VERCEL`, `VERCEL_ENV` | Variables del sistema: `1` y `production`; habilitar su exposición en Vercel |
| `VERCEL_PROJECT_PRODUCTION_URL` | Hostname proporcionado por Vercel, sin protocolo; se utiliza solo si falta APP_ORIGIN en Production |
| `APP_ORIGIN` | Configurado explícitamente en Vercel Production como `https://caferacer-tfg.vercel.app`. Debe ser un único origen HTTPS válido y tiene prioridad sobre el hostname detectado |
| `SESSION_SECRET` | Secreto privado, estable y de al menos 32 bytes criptográficamente aleatorios, exclusivo de Production |
| `TRUST_PROXY` | Sin configurar o vacío; no utilizar booleanos, saltos ni rangos IP supuestos en Vercel |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Conexión de ejecución como `caferacer_app` a la base productiva; endpoint agrupado preferente de AT-12, puerto 5432 y contraseña privada; nunca credenciales del migrador o propietario |
| `PGSSLMODE` | `verify-full`, con validación de certificado y hostname; el recorrido desplegado confirma acceso real a Neon, sin sustituir una inspección específica de TLS y del rol efectivo del pool |
| `CRON_SECRET` | Secreto exclusivo de Production ya configurado según la evidencia comunicada; no publicar su valor ni asignarlo a Preview. Primera ejecución automática comprobada manualmente; resultado y límites en el apartado 12.1 |

La aplicación utiliza `pg.Pool` con variables `PG*`; el archivo privado de materialización de Neon no es configuración de ejecución y no se lee desde el backend. Los valores de conexión y secretos deben limitarse al servicio backend y al entorno Production. El fallback del dominio no utiliza `VERCEL_URL`, dominios inventados ni cabeceras de petición. El código impide heredar el origen productivo en Preview y devuelve 503 antes de procesar operaciones, incluso si se compartieran credenciales por error. La comprobación manual posterior de Preview, sin variables productivas asignadas, observó `503` en `/api/v1/health` y `/api/v1/establishments`, según el apartado 12.1; no acredita una auditoría exhaustiva de aislamiento. No se configura persistencia de Preview; sus recursos y secretos aislados requieren preparación propia antes de habilitarlo.

El recorrido manual acredita el funcionamiento observado, sin probar exhaustivamente atributos de cookies, TLS y rol del pool, redirección HTTP, resistencia a suplantación de cabeceras ni rechazos de origen/CSRF. Estas garantías no se consideran examinadas por las comprobaciones mínimas del apartado 12.1. La cuenta de prueba productiva no debe eliminarse ni modificarse sin autorización; esta guía no ordena su limpieza. No publicar valores privados en comandos, logs, capturas o Git.

La puesta en Production del incremento WebP requiere una actualización aditiva autorizada. Verificar el destino efectivo de Neon, el inventario de migraciones ya aplicadas y la configuración del almacén privado `BLOB_READ_WRITE_TOKEN` y del secreto `FILE_ASSOCIATION_PROOF_SECRET`, independiente de `SESSION_SECRET`. El ejecutor histórico del apartado 11 prepara una base vacía. En la base existente aplicar con Dbmate únicamente la migración pendiente `20261122000000`, con bloqueo de migración y sin volcado, y reaplicar la [política funcional](../backend/db/security/app-privileges.sql) con el migrador. Antes de desplegar el backend y el frontend, verificar las cuatro columnas, sus restricciones y los permisos efectivos de lectura e inserción de `caferacer_app`, con actualización denegada. Tras el despliegue, comprobar Home y Agenda, la compatibilidad con una imagen anterior y la carga autorizada y entrega de las dos variantes de una imagen nueva en ese entorno.

### 12.1. Estado técnico mínimo de I06.5 y anotación de cron

La [preparación del cierre técnico](10_bitacora_de_desarrollo.md#i065--preparación-del-cierre-técnico) concentra la evidencia confirmada: CI satisfactoria en `0709d80`, rechazos observados en el Preview READY de `e7f0950` y acceso administrativo productivo permitido con sesión e impedido antes de login y después de logout. Las restricciones de usuarios normales y gestores reutilizan pruebas automatizadas previas; no se probaron manualmente en Production. La rama temporal de Preview se eliminó en remoto y local. No se realizan operaciones remotas desde esta actualización documental.

El cron de [vercel.json](../vercel.json) programa `GET /api/internal/cron/membership-credits` con `0 1 * * *` UTC. Vercel Cron Jobs Legacy aparece Active y el acceso sin autorización devuelve `401`; se conserva Legacy, sin migrar ahora a Schedules. La primera ejecución automática se verificó satisfactoriamente el 14/11/2026 mediante inspección manual del panel de Vercel, con HTTP 200, según la [anotación final](10_bitacora_de_desarrollo.md#primera-ejecución-automática-del-cron--anotación-final). I06.5 queda **CERRADO en su alcance técnico mínimo acordado**, sin evidencia de asignaciones efectivas de créditos ni hora exacta comunicada.

La observación de la portada a 390 px en Chrome no constituye una auditoría visual, responsive ni de accesibilidad. La revisión detallada y las correcciones corresponden a un bloque posterior todavía no definido, sin identificador asignado ni declaración WCAG. Se conservan las evidencias locales de PostgreSQL y los límites de seguridad no examinados; no se presentan como pruebas remotas repetidas ni como pendientes adicionales de ejecución para este cierre técnico mínimo.
