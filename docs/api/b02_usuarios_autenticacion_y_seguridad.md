# API-B02 · Usuarios, autenticación y seguridad

[Documento principal](../09_contratos_api.md) · [Mapa de bloques](../09_contratos_api.md#42-mapa-general-de-bloques) · [Registro de decisiones](../09_contratos_api.md#6-registro-general-de-decisiones-y-aspectos-pendientes)

## Índice del bloque

- [API-B02.1 · Identidad y representaciones](#api-b021--identidad-y-representaciones)
- [API-B02.2 · Sesiones y CSRF](#api-b022--sesiones-y-csrf)
- [API-B02.3 · Registro y autenticación](#api-b023--registro-y-autenticación)
- [API-B02.4 · Perfil propio](#api-b024--perfil-propio)
- [API-B02.5 · Cambio de correo y contraseña](#api-b025--cambio-de-correo-y-contraseña)
- [API-B02.6 · Administración de cuentas y roles](#api-b026--administración-de-cuentas-y-roles)
- [API-B02.7 · Ciclo de vida, seguridad y recuperación](#api-b027--ciclo-de-vida-seguridad-y-recuperación)
- [API-B02.8 · Trazabilidad y verificación](#api-b028--trazabilidad-y-verificación)

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

El bloque desarrolla los contratos de cuentas, sesiones y seguridad dentro del alcance confirmado de [R01 y R02](../03_requisitos_rftp.md#2-resumen-de-requisitos), [CU-06](../04_casos_de_uso.md#cu-06--registrarse-en-caferacer), [CU-07](../04_casos_de_uso.md#cu-07--gestionar-la-sesión-de-usuario), [CU-08](../04_casos_de_uso.md#cu-08--consultar-y-modificar-el-perfil-propio) y [CU-24](../04_casos_de_uso.md#cu-24--administrar-cuentas-y-roles-de-usuario). Sus interfaces relacionadas son IF-11, IF-12, IF-14 e IF-27 de `07` y el recorrido REC-02.

Se conservan la separación entre cuenta, membresía y rol de [actores y permisos](../02_actores_y_permisos.md#1-modelo-general-de-acceso), la tabla `users` y las convenciones de API-B01. AT-07, AT-08, AT-09, AT-14, AT-19 y AT-20 condicionan los contratos; el [estado de implementación de I02](#estado-de-implementación-al-cierre-de-i02) diferencia los recorridos locales verificados del despliegue y las operaciones pendientes. Este desarrollo no incorpora recuperación de contraseñas olvidadas ni modifica los efectos de CU-24.

API-62–API-81 concretan perfil propio, cambios de credenciales, administración y ciclo de vida y seguridad. Las remisiones anteriores de API-52 a API-B02.6 y de API-56, API-60 y API-61 a API-B02.7 quedan desarrolladas en API-68 y API-75–API-81, conservando sus decisiones. API-87 incorpora la protección funcional aprobada de administradores generales. API-B02.8 reúne las concreciones JSON, ejemplos, matriz y escenarios de API-82–API-86; su revisión diferencia definición documental y futuras comprobaciones de AT-21 y AT-17.

## API-B02.1 · Identidad y representaciones

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-49 · Datos de registro

El registro público exigirá exactamente estos datos funcionales de entrada:

- `name`
- `lastName`
- `phone`
- `email`
- `password`

No aceptará como entrada pública roles, estado administrativo, establecimiento asignado, membresía ni otros campos internos. Se mantienen la validación mediante Zod de AT-08 y el rechazo de propiedades desconocidas de API-32.

### API-50 · Validación de identidad y contacto

El correo se validará y almacenará sin espacios exteriores. Su comparación seguirá `lower(btrim(usr_email))`, conforme a [5.3.1 del modelo de datos](../05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa), sin normalizaciones específicas de proveedores de correo.

El teléfono se representará como cadena. En el registro y en la modificación del teléfono propio se admitirán entre 7 y 15 dígitos ASCII, con espacios únicamente entre dígitos y un signo `+` opcional al principio; los espacios y el prefijo no cuentan como dígitos. Los valores válidos se conservan sin transformar. Esta validación se aplica a las entradas nuevas y no impide consultar teléfonos almacenados con formatos anteriores ni modificar otros datos del perfil sin cambiar el teléfono.

Los nombres admitirán caracteres Unicode y no podrán quedar en blanco. Los restantes detalles de longitud y formato no acordados siguen pendientes de concreción justificada.

### API-51 · Política de contraseñas

La longitud será de 15 a 128 caracteres. No se exigirá combinar obligatoriamente mayúsculas, minúsculas, números y símbolos, ni se recortará, normalizará o modificará silenciosamente la contraseña.

El almacenamiento se realizará exclusivamente mediante Argon2id. No se expondrán ni registrarán contraseñas originales o hashes, conforme a [5.5 del modelo](../05_modelo_de_datos.md#55-seguridad-y-control-de-acceso-a-los-datos) y AT-20.

La biblioteca y los parámetros concretos de Argon2id se seleccionarán y verificarán durante la implementación, respetando AT-09.

### API-52 · Representaciones de usuario

Se diferencian tres representaciones:

| Representación | Contenido y finalidad |
| --- | --- |
| `AccountProfile` | Perfil propio con `id`, `name`, `lastName`, `phone` y `email` |
| `SessionUser` | Contexto mínimo de sesión con identificador, nombre, rol administrativo y establecimiento gestionado cuando corresponda |
| `AdminUser` | Información necesaria para administrar cuentas; campos detallados definidos en API-B02.6 |

Los identificadores seguirán API-05. El rol utilizará los valores técnicos del modelo: ausencia de rol administrativo, o `establishment_manager` o `general_administrator`, sin introducir roles adicionales. Un gestor puede no tener establecimiento asignado; las condiciones para ejercer gestión siguen en [5.3.1 del modelo](../05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa) y R02.

Estas representaciones no incluirán contraseñas, hashes, identificadores de sesión, tokens CSRF ni secretos. La respuesta de sesión no equivaldrá a conceder autorización sobre todos los recursos; cada operación privada mantendrá sus comprobaciones en el backend.

## API-B02.2 · Sesiones y CSRF

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-53 · Cookie de sesión

| Elemento | Configuración de producción |
| --- | --- |
| Nombre | `__Host-caferacer.sid` |
| Atributos | `HttpOnly`, `Secure`, `SameSite=Lax` y `Path=/` |
| `Domain` | Sin atributo `Domain` |

React y API compartirán origen conforme a AT-13. El desarrollo local tendrá configuración compatible con su entorno, sin debilitar la configuración de producción.

Se mantienen `express-session`, `connect-pg-simple` y PostgreSQL de [AT-09](../06_arquitectura.md#61-at-09--autenticación-y-sesiones-gestionadas-por-el-servidor), sin incorporar JWT ni Redis.

### API-54 · Obtención del token CSRF

`GET /api/v1/auth/csrf` devolverá `200 OK` con `{"csrfToken":"..."}`. Los puntos suspensivos representan el valor del token, no un token real ni un valor fijo.

Podrá establecer una sesión técnica anónima cuando sea necesario. Esa sesión no concederá autenticación ni permisos; el establecimiento del contexto técnico para CSRF no representará una modificación funcional de negocio por una consulta GET.

El token estará asociado a la sesión y persistido del lado servidor. React lo mantendrá temporalmente en memoria, sin conservarlo en almacenamiento persistente del navegador, conforme a [AT-19](../06_arquitectura.md#62-at-19--protección-frente-a-csrf).

### API-55 · Protección de mutaciones

`POST`, `PUT`, `PATCH` y `DELETE` exigirán la cabecera `X-CSRF-Token`, incluidas las operaciones de registro, login y logout.

El token ausente, inválido o no correspondiente a la sesión producirá `403 Forbidden`. El rechazo se realizará antes de ejecutar efectos funcionales, mediante RFC 9457 y sin exponer tokens ni secretos.

Se conservarán la comprobación de origen y las defensas complementarias confirmadas en AT-19. Las excepciones requerirán justificación expresa y garantías equivalentes.

### API-56 · Regeneración de sesión

Tras un login correcto se regenerará el identificador de sesión. El token CSRF anterior dejará de ser válido y se emitirá un token asociado a la nueva sesión.

React obtendrá el token actualizado antes de ejecutar nuevas mutaciones y evitará reutilizar estados privados anteriores, conforme a AT-09, AT-14 y AT-19.

La duración de sesiones, la invalidación por cambios de credenciales o administración y la recuperación ante fallos se tratarán en API-B02.7.

### API-57 · Consulta del estado de autenticación

`GET /api/v1/auth/session` devolverá:

| Situación | Respuesta |
| --- | --- |
| Sesión autenticada y cuenta activa | `200 OK`, `authenticated: true` y `user: SessionUser` |
| Sin sesión autenticada válida | `200 OK`, `authenticated: false` y `user: null` |

`SessionUser` remite a la representación de API-52. No se expondrán motivos internos sensibles ni credenciales. Se impedirán cachés compartidas o persistentes que puedan revelar el contexto de otra identidad, manteniendo las garantías de AT-14.

La autorización seguirá comprobándose en el backend para cada operación privada; consultar el contexto no concede permisos adicionales.

## API-B02.3 · Registro y autenticación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

### API-58 · Registro público

`POST /api/v1/users` recibirá un cuerpo JSON con los cinco campos de API-49 y aplicará la protección CSRF de API-55.

La creación correcta devolverá `201 Created` y una respuesta con el identificador de la nueva cuenta como cadena decimal, conforme a API-05. La cuenta quedará inicialmente activa, sin membresía ni rol administrativo. El registro no iniciará sesión automáticamente.

La cabecera `Location` solo se utilizará si existe una URI de recurso definida para este fin, conforme a API-30. Esta decisión no define un endpoint público de consulta de usuario.

La trazabilidad funcional corresponde a R01F01, CU-06 e IF-11; los errores se concretan en API-61.

### API-59 · Inicio de sesión

`POST /api/v1/auth/login` recibirá un cuerpo JSON con `email` y `password`, con protección CSRF conforme a API-55.

Con credenciales válidas y cuenta activa devolverá `200 OK` con un objeto que contiene `user: SessionUser`, según API-52. Se establecerá la sesión autenticada y se regenerará su identificador conforme a API-56.

Iniciar sesión no otorgará membresías ni roles. La trazabilidad corresponde a R02F01, R02F03, CU-07 e IF-12; los rechazos seguirán API-61.

### API-60 · Cierre de sesión

`POST /api/v1/auth/logout` requerirá sesión autenticada y token CSRF válido. Invalidará la sesión del lado servidor y retirará la cookie de sesión.

Devolverá `204 No Content`, sin cuerpo. React descartará el contexto de identidad, el token CSRF anterior y los datos privados temporales, conforme a AT-09 y AT-14.

El tratamiento de sesiones ya caducadas y la recuperación ante errores se concretan en API-B02.7. La trazabilidad funcional corresponde a R02F02, CU-07 y la acción integrada de cierre de sesión de `07`.

### API-61 · Errores de registro y autenticación

Todas las respuestas de error seguirán RFC 9457 y las convenciones generales de API-B01.4:

| Situación | Respuesta |
| --- | --- |
| Datos del cuerpo JSON que incumplen el contrato | `422 Unprocessable Content` |
| Correo duplicado durante el registro | `409 Conflict` |
| Credenciales incorrectas, correo inexistente o cuenta desactivada durante el login | El mismo `401 Unauthorized` y el mismo mensaje público genérico |
| Token CSRF rechazado | `403 Forbidden` |

La distinción entre un JSON malformado y los datos inválidos de un cuerpo JSON interpretable conserva la semántica de API-22; no se cambia el `400 Bad Request` previsto para el primer caso.

El backend seguirá diferenciando internamente los motivos del rechazo, comprobando el estado de cuenta y aplicando el diagnóstico seguro de AT-20. El login no revelará si un correo existe, si la contraseña es incorrecta o si la cuenta está desactivada.

**Ejemplo de mensaje público compatible:** «No se ha podido iniciar sesión con los datos facilitados».

El conflicto explícito por correo duplicado en el registro permanece confirmado. Sus mitigaciones frente a abusos y enumeración se abordarán en API-B02.7.

Esta decisión concreta la presentación de [IF-12 en 8.4 de navegación e interfaces](../07_navegacion_e_interfaces.md#84-familia-4--registro-y-autenticación). La diferenciación funcional de cuentas desactivadas en operaciones privadas, los estados de sesión expirada y acceso denegado y los efectos de CU-24 se conservan. R02 y CU-07 mantienen sus restricciones funcionales: credenciales válidas y cuenta activa para autenticarse, y bloqueo de operaciones privadas de cuentas desactivadas incluso con sesión previa.

## API-B02.4 · Perfil propio

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

La referencia funcional es R01F02–R01F03, CU-08 e IF-14. Se conserva `AccountProfile` de API-52.

### API-62 · Consulta del perfil propio

`GET /api/v1/users/me` requerirá sesión autenticada y cuenta activa. Devolverá `200 OK` con `AccountProfile`.

El usuario se identificará mediante la sesión del servidor, no mediante un identificador de usuario enviado por el cliente. La ausencia de autenticación válida producirá `401 Unauthorized`; no se expondrá información privada de otros usuarios.

### API-63 · Edición del perfil propio

`PATCH /api/v1/users/me` permitirá modificar exclusivamente `name`, `lastName` y `phone`. Admitirá actualizaciones parciales con al menos una propiedad, aplicando un esquema estricto y las convenciones de API-B01.

Una modificación correcta devolverá `200 OK` con el `AccountProfile` actualizado. Esta operación no permitirá modificar correo, contraseña, rol, estado administrativo, asignación, membresía ni créditos.

### API-64 · Validación y protección del perfil

Los campos editables cumplirán API-50 y no admitirán valores `null`. Las propiedades desconocidas o no autorizadas serán rechazadas. Los datos JSON inválidos según el contrato producirán `422 Unprocessable Content`, conservando la distinción de API-22 para JSON malformado.

Las mutaciones exigirán sesión válida y protección CSRF conforme a API-55. Las respuestas personales no se conservarán en cachés compartidas; API-81 concreta la cabecera aplicable. Se utilizarán las convenciones de errores RFC 9457.

## API-B02.5 · Cambio de correo y contraseña

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Las operaciones específicas de credenciales se separan de la edición ordinaria de perfil. Su trazabilidad corresponde a R01F03–R01F04, CU-08 e IF-14. La recuperación de una contraseña olvidada mantiene su situación pendiente de decisión según R01 y no forma parte de estas operaciones.

### API-65 · Cambio de correo electrónico

`POST /api/v1/users/me/email-change` recibirá un cuerpo JSON con:

| Propiedad | Contenido |
| --- | --- |
| `currentPassword` | Contraseña actual |
| `newEmail` | Nuevo correo electrónico |

Exigirá autenticación y CSRF, comprobará la contraseña actual y validará el nuevo correo conforme a API-50. Su unicidad se garantizará mediante las restricciones reales de PostgreSQL, además de las comprobaciones de aplicación, conforme a [5.3.1 del modelo](../05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa). No requerirá confirmación mediante correo electrónico.

Devolverá `200 OK` con el `AccountProfile` actualizado. Tras completar correctamente el cambio se aplicará la invalidación de sesiones de API-76, incluida la sesión actual; devolver el perfil actualizado no mantendrá autenticada esa sesión.

### API-66 · Cambio de contraseña

`POST /api/v1/users/me/password-change` recibirá un cuerpo JSON con:

| Propiedad | Contenido |
| --- | --- |
| `currentPassword` | Contraseña actual |
| `newPassword` | Nueva contraseña |

Exigirá autenticación y CSRF, verificará la contraseña actual y validará la nueva conforme a API-51. Almacenará el nuevo hash Argon2id sin conservar la contraseña original.

Una modificación correcta devolverá `204 No Content`, sin cuerpo, y aplicará API-76 tras completar correctamente el cambio.

### API-67 · Errores y garantías de cambio de credenciales

| Situación | Respuesta |
| --- | --- |
| Contraseña actual incorrecta | `403 Forbidden` |
| Datos de entrada inválidos según el contrato | `422 Unprocessable Content` |
| Correo duplicado | `409 Conflict` |
| Ausencia de autenticación válida | `401 Unauthorized` |
| Token CSRF inválido | `403 Forbidden`, con tratamiento específico y seguro conforme a API-55 y API-79 |

Se conserva API-22 para distinguir JSON malformado de datos inválidos. Las respuestas seguirán RFC 9457 y no expondrán contraseñas, hashes ni secretos.

Estas operaciones no se reintentarán automáticamente ante resultados inciertos, conforme a AT-14 y AT-21; la recuperación controlada se desarrolla en API-79.

## API-B02.6 · Administración de cuentas y roles

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

La referencia funcional es R01F05, R02F03–R02F04, CU-24 e IF-27, con los efectos de [R10F05T02](../03_requisitos_rftp.md#r10f05t02--gestionar-las-reservas-al-desactivar-una-cuenta). API-74 recoge las condiciones comunes de autorización y errores de estas operaciones.

### API-68 · Representación administrativa de usuario

`AdminUser` contendrá exclusivamente las siguientes propiedades:

| Propiedad | Tipo JSON |
| --- | --- |
| `id` | string decimal, conforme a API-05 |
| `name` | string |
| `lastName` | string |
| `phone` | string |
| `email` | string |
| `active` | boolean |
| `administrativeRole` | `establishment_manager`, `general_administrator` o null |
| `managedEstablishmentId` | string decimal, conforme a API-05, o null |

Las dos últimas propiedades admitirán `null` conforme al modelo de datos y conservarán su presencia según API-11. Se respetan los roles y asignaciones de [D04 y 5.3.1 del modelo](../05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa).

No incluirá contraseñas, hashes, tokens ni información de membresía o créditos ajena a este contrato.

### API-69 · Listado administrativo de usuarios

`GET /api/v1/admin/users` será exclusivo del administrador general y devolverá una colección paginada de `AdminUser`, con `items` y `pagination` conforme a API-42.

Admitirá `page` y `pageSize` según API-41: página inicial `1`, valores predeterminados `page=1` y `pageSize=20`, y tamaño máximo `pageSize=100`. Se mantienen sus validaciones de enteros positivos. El orden será determinista por `id` ascendente.

Admitirá tres filtros opcionales y combinables, evaluados antes de paginar:

- `search`: coincidencia parcial en el nombre, los apellidos, el nombre completo o el correo electrónico, sin distinguir mayúsculas y minúsculas. Se descartan los espacios exteriores. Los caracteres especiales se interpretan literalmente, incluidos `%`, `_` y la barra inversa.
- `role`: `none` para cuentas sin rol administrativo, `establishment_manager` o `general_administrator`.
- `status`: `active` o `inactive`.

Omitir un parámetro deja sin aplicar su filtro. Se rechazarán con `400 Bad Request` los parámetros desconocidos, repetidos o con valores no válidos, incluida la búsqueda vacía, formada solo por espacios o con el carácter nulo. La ordenación permanece fija. Los filtros no se devuelven en `pagination`, que conserva únicamente `page`, `pageSize` y `hasNextPage`.

### API-70 · Detalle administrativo de usuario

`GET /api/v1/admin/users/{id}` será exclusivo del administrador general. Devolverá `200 OK` con `AdminUser`.

Los identificadores seguirán API-19. Un usuario inexistente producirá `404 Not Found`.

### API-71 · Activación y desactivación

Se definen estas operaciones exclusivas del administrador general:

- `POST /api/v1/admin/users/{id}/activate`
- `POST /api/v1/admin/users/{id}/deactivate`

Una operación correcta devolverá `200 OK` con `AdminUser`. Solicitar el estado que ya tiene la cuenta producirá `409 Conflict`, sin repetir efectos.

No se eliminarán físicamente cuentas ni históricos. La desactivación deberá ejecutar los efectos completos de API-73.

### API-72 · Rol y asignación administrativa

`PATCH /api/v1/admin/users/{id}/administration` será exclusivo del administrador general. Recibirá conjuntamente `administrativeRole` y `managedEstablishmentId`, admitiendo los valores `null` autorizados.

El cambio de rol y asignación será atómico y respetará D04: un único rol administrativo y, como máximo, un establecimiento asignado al gestor. El rol utilizará los valores de API-68; un administrador general no tendrá asignación de establecimiento y una cuenta sin rol tampoco podrá tenerla, conforme a [5.3.1 del modelo](../05_modelo_de_datos.md#531-identidad-correo-y-asignación-administrativa). Un gestor podrá quedar temporalmente sin asignación, pero no ejercerá gestión local mientras carezca de ella. Se mantiene que un establecimiento admite varios gestores.

Devolverá `200 OK` con `AdminUser` actualizado. Los permisos posteriores se basarán en los valores actuales del servidor y el cambio de rol o asignación aplicará API-77.

### API-73 · Efectos de la desactivación

La desactivación de una cuenta:

- Impedirá inmediatamente sus operaciones privadas.
- Conservará la cuenta, sus datos y sus históricos.
- Cancelará sus reservas futuras confirmadas.
- Devolverá los créditos efectivamente consumidos por esas reservas.
- Aplicará las operaciones implicadas de manera transaccional: confirmación o reversión conjunta.
- Conservará la trazabilidad funcional obligatoria de R12.
- Invalidará las sesiones conforme a API-77.

En la concreción confirmada de I06.4, las reservas afectadas son las confirmadas con inicio estrictamente posterior al instante de decisión; las ya iniciadas o coincidentes con ese instante se conservan, según [5.4.10 del modelo](../05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones). No se aplica el plazo voluntario a este efecto. La reactivación no restaurará automáticamente reservas canceladas. Se conservan las garantías de [5.4.10 del modelo](../05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones) y AT-21: no se simplifica la desactivación a cambiar un indicador ni se permiten efectos funcionales parciales.

Esta operación depende de API-B04 para créditos y devoluciones, API-B09 para reservas y cancelaciones y API-B12 para la trazabilidad funcional. Esos bloques tienen sus contratos definidos documentalmente; su implementación y pruebas siguen pendientes. La coordinación con nuevas reservas y la auditoría obligatoria mantendrá las garantías del modelo, incluida la confirmación o reversión conjunta y la prevención de devoluciones duplicadas.

### API-74 · Autorización y errores administrativos

Todas las operaciones administrativas de cuentas y roles exigirán cuenta activa y rol `general_administrator`. Las mutaciones mantendrán la protección CSRF de API-55.

| Situación | Respuesta |
| --- | --- |
| Sin autenticación válida | `401 Unauthorized` |
| Rol insuficiente | `403 Forbidden` |
| Usuario inexistente | `404 Not Found` |
| Datos incorrectos según el contrato | `422 Unprocessable Content`, según API-22 |
| Conflicto con la regla concreta | `409 Conflict`, según API-22; incluye el estado ya aplicado de API-71 |

Se aplicará validación estricta con Zod y autorización efectiva en el backend, sin confiar en identificadores, roles o permisos proporcionados por el cliente como autoridad. Se mantienen API-19 para identificadores de ruta y API-38/API-41 para parámetros de consulta; sus errores `400` no se convierten en errores de cuerpo `422`.

Las respuestas de error seguirán RFC 9457. Los errores de acceso y recuperación se aplicarán según API-78 y API-79.

La protección de administradores generales queda confirmada en [API-87](#api-87--protección-de-administradores-generales), que completa estas operaciones sin alterar sus restantes condiciones.

### API-87 · Protección de administradores generales

Esta decisión funcional confirmada completa los contratos de API-B02.6 y la [administración general de cuentas](../02_actores_y_permisos.md#62-usuarios):

1. Un administrador general no podrá desactivar su propia cuenta mediante una operación administrativa.
2. Tampoco podrá retirarse o sustituirse a sí mismo el rol `general_administrator`.
3. Estas operaciones sobre una cuenta con rol de administrador general únicamente podrán realizarlas otro administrador general activo, distinto del usuario afectado.
4. CafeRacer deberá conservar siempre al menos un administrador general activo tras cualquier operación administrativa.
5. Las comprobaciones garantizarán ese resultado incluso ante operaciones concurrentes, con protección transaccional adecuada según AT-21.
6. El rechazo por incumplir esta protección producirá `409 Conflict`, con respuesta RFC 9457.
7. No se eliminarán físicamente cuentas ni históricos.
8. La restricción no impedirá actualizar el perfil ordinario ni cambiar la contraseña mediante los procedimientos personales autorizados.

Con un único administrador A, se rechazan su desactivación propia y la retirada propia del rol. Con dos administradores activos A y B, A puede desactivar o retirar el rol de B conservando su propio estado y rol. Si intentan desactivarse mutuamente de forma concurrente, no podrán finalizar ambas operaciones dejando cero administradores activos; no se fija cuál debe prevalecer.

Una modificación rechazada no producirá efectos parciales, invalidaciones indebidas de sesión ni registros de operación completada. La protección se vincula a R01F05T02 y R02F04T02 y a CU-24, sin nuevos identificadores RFTP ni cambios en el modelo relacional. El mecanismo transaccional concreto sigue pendiente de implementación y verificación.

La preparación del primer administrador general queda pendiente de concretar mediante un procedimiento inicial seguro; el registro público no permitirá asignar roles administrativos.

## API-B02.7 · Ciclo de vida, seguridad y recuperación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado concreta las remisiones de API-56, API-60 y API-61 sin alterar sus decisiones ni incorporar recuperación de contraseñas olvidadas.

### API-75 · Duración y persistencia de sesión

| Límite | Política confirmada |
| --- | --- |
| Inactividad máxima | **14 días** |
| Duración absoluta máxima | **30 días desde la autenticación** |

La actividad real del usuario autenticado podrá renovar el plazo de inactividad. Las peticiones automáticas de React en segundo plano no prolongarán por sí solas ese plazo. Alcanzar cualquiera de los límites exigirá autenticarse nuevamente.

La sesión será persistente al cerrar y reabrir el navegador mientras no haya expirado ni sido invalidada. Los límites se comprobarán del lado servidor, sin depender únicamente de la cookie o de React. La duración absoluta no se reiniciará mediante una simple renovación técnica de la sesión.

La implementación distinguirá la duración de la cookie, el plazo de inactividad y el límite absoluto. Su coordinación efectiva deberá ser verificable, con una solución proporcionada al proyecto; la concreción técnica no acredita mecanismos configurados ni ejecutados.

### API-76 · Invalidación por cambios de credenciales

Tras un cambio correcto de correo o contraseña se invalidarán las sesiones autenticadas de esa cuenta, incluida la sesión actual. Se requerirá un nuevo inicio de sesión.

La invalidación se aplicará sobre almacenamiento compartido del servidor, no únicamente sobre el estado de React. La integración concreta con `connect-pg-simple` deberá verificarse antes de implementar.

### API-77 · Invalidación por cambios administrativos

Desactivar una cuenta o cambiar su rol o establecimiento asignado invalidará sus sesiones. Se requerirá nueva autenticación para obtener un nuevo contexto.

El backend seguirá comprobando estado y permisos actuales en cada petición protegida, incluso antes de que concluya cualquier limpieza técnica de sesiones. No se considerará suficiente ocultar acciones en React.

### API-78 · Errores de acceso y autorización

| Código | Aplicación |
| --- | --- |
| `401 Unauthorized` | Ausencia, expiración o pérdida de autenticación válida |
| `403 Forbidden` | Usuario autenticado sin autorización suficiente o rechazo CSRF |
| `404 Not Found` | Podrá utilizarse cuando corresponda para no revelar la existencia de recursos protegidos |

Los mensajes serán seguros según el contexto y seguirán RFC 9457. El login conservará la respuesta genérica de API-61: el estado funcional de cuenta desactivada no obliga a revelar ese motivo al iniciar sesión.

La consulta informativa de estado de autenticación conserva las respuestas `200 OK` de API-57; no se convierte en una operación privada que exija una sesión previa.

### API-79 · Recuperación controlada

Ante expiración de sesión o rechazo CSRF, React descartará los datos privados que ya no deban conservarse y recuperará de manera controlada el contexto de sesión o el token cuando corresponda.

No repetirá automáticamente mutaciones sensibles cuyo resultado sea incierto. Las operaciones sensibles deberán solicitarse de nuevo expresamente. Una respuesta de error no implicará por sí sola que una operación anterior no haya producido efectos.

Se mantendrán AT-14, AT-19 y AT-21, diferenciando la recuperación del contexto de la repetición de una operación funcional.

### API-80 · Limitación de solicitudes

Registro e inicio de sesión tendrán controles de limitación de solicitudes. Se considerarán criterios independientes por origen y por cuenta o correo de destino cuando corresponda.

Los excesos producirán `429 Too Many Requests`. Los mensajes no permitirán descubrir si una cuenta existe o está desactivada; el rechazo de autenticación mantiene API-61 y el conflicto por correo duplicado del registro sigue confirmado.

Los umbrales concretos, ventanas temporales y mecanismo compartido se definirán y verificarán al implementar. No se incorpora CAPTCHA como requisito inicial ni se presume un proveedor externo adicional.

### API-81 · Caché y protección de datos sensibles

Las respuestas con información de sesión, token CSRF, perfiles y datos administrativos utilizarán `Cache-Control: no-store`.

Se prohíbe registrar en logs técnicos o auditoría funcional:

- Contraseñas originales.
- Hashes de contraseña.
- Identificadores o cookies de sesión.
- Tokens CSRF.
- Secretos de autenticación.

El diagnóstico técnico seguirá AT-20, con minimización de información sensible, manteniendo su separación de la auditoría funcional.

La [primera etapa de I02](../06_arquitectura.md#63-infraestructura-local-de-sesiones-y-csrf-primera-etapa-de-i02) implementa la infraestructura de API-53–API-55 y prueba persistencia, cookies, CSRF y primitivas de caducidad. No implementa API-57, registro, login, logout ni la renovación por actividad autenticada real. Las pruebas de regeneración y límites utilizan sesiones técnicas y fixtures; no acreditan el recorrido funcional completo de API-56/API-75 ni resuelven API-76–API-80. Se mantienen los contratos y sus decisiones.

### Concreciones técnicas pendientes de implementación

- Completar API-73 en I06.4 con reservas, créditos, invalidación y auditoría transaccionales; IF-27 no está terminada respecto a la desactivación.
- Preparar de forma segura y ejecutar manualmente la asignación del primer administrador general. No se ha realizado durante la verificación; el registro público no asigna privilegios.
- Incorporar y verificar las autorizaciones de membresía y recursos locales al implementar sus módulos. El retorno REC-02 solo incluye las tres rutas privadas actuales.
- Configurar y verificar infraestructura remota, secretos, cookies/proxies/HTTPS y limpieza de sesiones en serverless. El protocolo global de bloqueos y los reintentos de otros módulos siguen pendientes.

## API-B02.8 · Trazabilidad y verificación

**Estado documental:** DEFINIDO DOCUMENTALMENTE.

Este apartado completa representaciones, ejemplos, trazabilidad y criterios de revisión de B02. Solo documenta contratos y verificaciones previstas; no acredita código ni pruebas ejecutadas.

### API-82 · Representaciones JSON definitivas

`SessionUser` contendrá exactamente estas propiedades, presentes también cuando su valor sea `null`:

| Propiedad | Tipo JSON |
| --- | --- |
| `id` | string decimal BIGINT, conforme a API-05 |
| `name` | string con el nombre del usuario |
| `administrativeRole` | `establishment_manager`, `general_administrator` o null |
| `managedEstablishmentId` | string decimal BIGINT o null |

La ausencia de rol o asignación se representará expresamente mediante `null`, respetando D04 y las restricciones del modelo. Se conservan sin campos adicionales `AccountProfile` de API-52 y `AdminUser` de API-68.

La creación correcta de `POST /api/v1/users` devolverá `201 Created` con un objeto que contiene únicamente `id`; `{"id":"25"}` es un ejemplo ilustrativo. No presupone login automático ni un endpoint público de consulta de cuentas. El login conserva el objeto con `user: SessionUser`; el estado de sesión conserva `authenticated` y `user` de API-57.

No se expondrán credenciales, hashes, identificadores de sesión, tokens ni datos administrativos adicionales en estas representaciones. La entrega del token CSRF y la cookie conservan sus canales específicos de API-53 y API-54.

### API-83 · Ejemplos HTTP completos

Todos los datos, contraseñas, cookies y tokens siguientes son **ficticios e ilustrativos**; no son secretos reales, registros cargados ni respuestas obtenidas mediante ejecución. `example.com` no fija un dominio real de despliegue ni el dominio de problemas de API-37. Los valores de sesión se muestran solo para explicar el intercambio por cookie, no como campos de las representaciones JSON.

Los ejemplos iniciales enlazan CSRF anónimo, registro y login de Eva. Los demás declaran variantes independientes: no se reutiliza como válida una sesión invalidada por cambio de credenciales o administración. Los contextos autenticados de cada variante deberán prepararse de nuevo. Las cookies de producción son HttpOnly, Secure, SameSite=Lax, Path=/ y sin Domain; Expires ilustra persistencia sin cerrar su configuración técnica ni reiniciar el límite absoluto. No se fijan otras cabeceras de transporte.

#### Ejemplo B02-01 · CSRF inicial

Inicio del escenario público: la sesión técnica anónima no autentica ni concede permisos. La fecha Expires solo ilustra una cookie persistente; no fija su coordinación definitiva con los límites de API-75.

Solicitud ilustrativa:

```http
GET /api/v1/auth/csrf HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store
Set-Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=Mon, 16 Nov 2026 12:00:00 GMT

{
  "csrfToken": "csrf-anonimo-ilustrativo"
}
```

#### Ejemplo B02-02 · Estado de sesión anónima

La cookie técnica del ejemplo anterior no representa una identidad autenticada.

Solicitud ilustrativa:

```http
GET /api/v1/auth/session HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "authenticated": false,
  "user": null
}
```

#### Ejemplo B02-03 · Registro público

Escenario de alta: el correo está disponible y la cuenta ficticia recibe el identificador 25. La sesión sigue sin autenticar; no se inventa una URI pública de cuenta ni una cabecera Location.

Solicitud ilustrativa:

```http
POST /api/v1/users HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000025",
  "email": "eva@example.com",
  "password": "Clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store

{
  "id": "25"
}
```

#### Ejemplo B02-04 · Inicio de sesión y regeneración

Tras el alta, las credenciales válidas de Eva establecen una sesión autenticada con identificador distinto. El token anónimo deja de ser válido. La respuesta de login contiene únicamente user; el token nuevo se obtiene en el ejemplo siguiente.

Solicitud ilustrativa:

```http
POST /api/v1/auth/login HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "email": "eva@example.com",
  "password": "Clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store
Set-Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=Mon, 16 Nov 2026 12:05:00 GMT

{
  "user": {
    "id": "25",
    "name": "Eva",
    "administrativeRole": null,
    "managedEstablishmentId": null
  }
}
```

#### Ejemplo B02-05 · CSRF tras autenticarse

Petición posterior al login, usando la cookie regenerada. React sustituye el token anterior por este valor antes de otra mutación. No se añade un token a SessionUser.

Solicitud ilustrativa:

```http
GET /api/v1/auth/csrf HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "csrfToken": "csrf-eva-nuevo-ilustrativo"
}
```

#### Ejemplo B02-06 · Estado de sesión autenticada

El servidor confirma identidad y cuenta activa; esta respuesta no concede permisos administrativos ni membresía.

Solicitud ilustrativa:

```http
GET /api/v1/auth/session HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "authenticated": true,
  "user": {
    "id": "25",
    "name": "Eva",
    "administrativeRole": null,
    "managedEstablishmentId": null
  }
}
```

#### Ejemplo B02-07 · Consulta del perfil propio

Escenario autenticado de Eva; la identidad procede de su sesión, sin identificador de otro usuario en la solicitud.

Solicitud ilustrativa:

```http
GET /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "25",
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000025",
  "email": "eva@example.com"
}
```

#### Ejemplo B02-08 · Edición parcial del perfil

Variante independiente del perfil base: solo cambia phone y se devuelve AccountProfile completo.

Solicitud ilustrativa:

```http
PATCH /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
Content-Type: application/json

{
  "phone": "+34910000055"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "25",
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000055",
  "email": "eva@example.com"
}
```

#### Ejemplo B02-09 · Cambio de correo

Variante independiente con contraseña actual válida y correo disponible. Tras el éxito se invalidan todas las sesiones de Eva, incluida la actual; devolver el perfil no mantiene la autenticación.

Solicitud ilustrativa:

```http
POST /api/v1/users/me/email-change HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
Content-Type: application/json

{
  "currentPassword": "Clave ficticia de ejemplo 2026",
  "newEmail": "eva.nuevo@example.com"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "25",
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000025",
  "email": "eva.nuevo@example.com"
}
```

#### Ejemplo B02-10 · Cambio de contraseña

Otra variante autenticada del perfil base, no continuación con la sesión invalidada del ejemplo anterior. Tras el éxito se invalidan todas sus sesiones y se requiere nuevo login.

Solicitud ilustrativa:

```http
POST /api/v1/users/me/password-change HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
Content-Type: application/json

{
  "currentPassword": "Clave ficticia de ejemplo 2026",
  "newPassword": "Otra clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 204 No Content
Cache-Control: no-store
```

#### Ejemplo B02-11 · Listado administrativo paginado

Escenario administrativo independiente: Ana (1) y Bruno (2) son administradores generales activos; Eva (25) está activa y Noa (26) inactiva. Noa no tiene reservas futuras en esta variante. El orden numérico por id es ascendente, con pageSize solicitado 20 y sin siguiente página.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users?page=1&pageSize=20 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "items": [
    {
      "id": "1",
      "name": "Ana",
      "lastName": "Vega",
      "phone": "+34910000001",
      "email": "ana@example.com",
      "active": true,
      "administrativeRole": "general_administrator",
      "managedEstablishmentId": null
    },
    {
      "id": "2",
      "name": "Bruno",
      "lastName": "Lago",
      "phone": "+34910000002",
      "email": "bruno@example.com",
      "active": true,
      "administrativeRole": "general_administrator",
      "managedEstablishmentId": null
    },
    {
      "id": "25",
      "name": "Eva",
      "lastName": "Ríos",
      "phone": "+34910000025",
      "email": "eva@example.com",
      "active": true,
      "administrativeRole": null,
      "managedEstablishmentId": null
    },
    {
      "id": "26",
      "name": "Noa",
      "lastName": "Soto",
      "phone": "+34910000026",
      "email": "noa@example.com",
      "active": false,
      "administrativeRole": null,
      "managedEstablishmentId": null
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "hasNextPage": false
  }
}
```

#### Ejemplo B02-12 · Detalle administrativo

Ana consulta la misma cuenta 26 inactiva del escenario administrativo.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users/26 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "26",
  "name": "Noa",
  "lastName": "Soto",
  "phone": "+34910000026",
  "email": "noa@example.com",
  "active": false,
  "administrativeRole": null,
  "managedEstablishmentId": null
}
```

#### Ejemplo B02-13 · Activación de cuenta

Variante administrativa que parte de Noa inactiva. Se devuelve el nuevo estado sin restaurar reservas canceladas.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/26/activate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-ana-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "26",
  "name": "Noa",
  "lastName": "Soto",
  "phone": "+34910000026",
  "email": "noa@example.com",
  "active": true,
  "administrativeRole": null,
  "managedEstablishmentId": null
}
```

#### Ejemplo B02-14 · Desactivación de cuenta

Variante que parte de Noa activa y sin reservas futuras. La respuesta solo representa la cuenta; si existiesen reservas futuras, el éxito exigiría también todos los efectos de API-73, no demostrados por este ejemplo.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/26/deactivate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-ana-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "26",
  "name": "Noa",
  "lastName": "Soto",
  "phone": "+34910000026",
  "email": "noa@example.com",
  "active": false,
  "administrativeRole": null,
  "managedEstablishmentId": null
}
```

#### Ejemplo B02-15 · Cambio de rol y asignación

Variante que parte de Noa activa y sin rol. Ana la asigna como gestora del establecimiento ficticio 10, que existe. Se envían ambas propiedades, el cambio es atómico y se invalidan las sesiones afectadas según API-77.

Solicitud ilustrativa:

```http
PATCH /api/v1/admin/users/26/administration HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-ana-ilustrativo
Content-Type: application/json

{
  "administrativeRole": "establishment_manager",
  "managedEstablishmentId": "10"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{
  "id": "26",
  "name": "Noa",
  "lastName": "Soto",
  "phone": "+34910000026",
  "email": "noa@example.com",
  "active": true,
  "administrativeRole": "establishment_manager",
  "managedEstablishmentId": "10"
}
```

#### Ejemplo B02-16 · Cierre de sesión

Escenario autenticado de Eva independiente de los cambios de credenciales. La sesión se invalida en el servidor; React descarta identidad, token y datos privados. La respuesta termina en las cabeceras, sin JSON ni cuerpo.

Solicitud ilustrativa:

```http
POST /api/v1/auth/logout HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 204 No Content
Cache-Control: no-store
Set-Cookie: __Host-caferacer.sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0
```

#### Ejemplo B02-17 · Validación del cuerpo: 422

Se rechaza null en un campo editable. La sesión y el token son válidos; no se modifica el perfil.

Solicitud ilustrativa:

```http
PATCH /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-eva-nuevo-ilustrativo
Content-Type: application/json

{
  "name": null
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Datos no válidos",
  "status": 422,
  "detail": "Los datos enviados no cumplen el contrato.",
  "errors": [
    {
      "source": "body",
      "field": "/name",
      "code": "invalid_type",
      "detail": "El nombre debe ser una cadena y no admite null."
    }
  ]
}
```

#### Ejemplo B02-18 · Correo duplicado: 409

Escenario alternativo de registro: `eva@example.com` ya pertenece a una cuenta. El conflicto explícito de API-61 permanece confirmado, con mitigaciones de API-80.

Solicitud ilustrativa:

```http
POST /api/v1/users HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "name": "Eva",
  "lastName": "Ríos",
  "phone": "+34910000025",
  "email": "eva@example.com",
  "password": "Clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "No se puede registrar una cuenta con el correo facilitado."
}
```

#### Ejemplo B02-19 · Login rechazado: 401 genérico

Esta petición representa una contraseña incorrecta. Las variantes con correo inexistente o cuenta desactivada devolverán exactamente el mismo código, cabeceras y cuerpo público; los motivos solo se diferencian internamente de forma segura.

Solicitud ilustrativa:

```http
POST /api/v1/auth/login HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "email": "eva@example.com",
  "password": "Contraseña ficticia incorrecta"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No autorizado",
  "status": 401,
  "detail": "No se ha podido iniciar sesión con los datos facilitados."
}
```

#### Ejemplo B02-20 · Acceso privado sin autenticación: 401

No se envía una cookie autenticada. El mensaje no expone información privada.

Solicitud ilustrativa:

```http
GET /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
```

Respuesta ilustrativa:

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No autorizado",
  "status": 401,
  "detail": "Es necesario iniciar sesión para acceder a este recurso."
}
```

#### Ejemplo B02-21 · Permisos insuficientes: 403

Eva está autenticada y activa, pero no tiene rol administrativo.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Acceso denegado",
  "status": 403,
  "detail": "No dispone de autorización para esta operación."
}
```

#### Ejemplo B02-22 · Rechazo CSRF: 403

Se aporta un token ficticio incorrecto; la variante con token ausente o de otra sesión también se rechaza antes de efectos funcionales. El problema identifica con seguridad el contexto CSRF sin revelar el valor esperado. No se fija un código técnico nuevo ni una URI de problema definitiva.

Solicitud ilustrativa:

```http
PATCH /api/v1/users/me HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-eva-regenerada-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-incorrecto-ilustrativo
Content-Type: application/json

{
  "phone": "+34910000055"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Verificación de seguridad rechazada",
  "status": 403,
  "detail": "La comprobación CSRF ha fallado. Recupere el contexto de seguridad antes de solicitar de nuevo la operación."
}
```

#### Ejemplo B02-23 · Cuenta inexistente: 404

Ana está autorizada y el identificador 999 es válido, pero no existe en este escenario.

Solicitud ilustrativa:

```http
GET /api/v1/admin/users/999 HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
```

Respuesta ilustrativa:

```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "No encontrado",
  "status": 404,
  "detail": "No se ha encontrado la cuenta solicitada."
}
```

#### Ejemplo B02-24 · Limitación de solicitudes: 429

Variante de login con límites superados. No se fija un umbral, ventana o espera Retry-After ni se revela si el correo existe.

Solicitud ilustrativa:

```http
POST /api/v1/auth/login HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-anonima-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-anonimo-ilustrativo
Content-Type: application/json

{
  "email": "eva@example.com",
  "password": "Clave ficticia de ejemplo 2026"
}
```

Respuesta ilustrativa:

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Demasiadas solicitudes",
  "status": 429,
  "detail": "Se ha superado el límite de solicitudes. Inténtelo de nuevo más tarde."
}
```

#### Ejemplo B02-25 · Protección de administradores: 409

Ana intenta desactivar su propia cuenta. Se rechaza tanto si es la única administradora como si hay otros. No cambian cuenta, reservas, créditos ni sesiones y no se registra una operación completada. Retirarse o sustituirse el rol genera el mismo tipo de conflicto de API-87, no un éxito parcial.

Solicitud ilustrativa:

```http
POST /api/v1/admin/users/1/deactivate HTTP/1.1
Host: example.com
Accept: application/json
Cookie: __Host-caferacer.sid=sid-ana-ilustrativa
Origin: https://example.com
X-CSRF-Token: csrf-ana-ilustrativo
```

Respuesta ilustrativa:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
Cache-Control: no-store

{
  "type": "about:blank",
  "title": "Conflicto",
  "status": 409,
  "detail": "La operación incumple la protección de administradores generales."
}
```

### API-84 · Matriz de trazabilidad

La matriz relaciona contenido del contrato con **cobertura prevista**, no resultados. `Completa` significa que el contenido de las pruebas citadas está dentro de B02; no declara completa toda la tarea, requisito o aplicación. `Parcial` delimita componentes pendientes o responsabilidades compartidas; `Fuera del alcance` no atribuye cobertura funcional al bloque. Los rangos P01–P04, por ejemplo, remiten exclusivamente a las pruebas existentes de la misma tarea.

| Operación o responsabilidad | Requisito / función / tarea RFTP | Pruebas previstas existentes | Caso de uso / interfaz | Entidades y arquitectura | Cobertura prevista | Límites |
| --- | --- | --- | --- | --- | --- | --- |
| Persistencia de identidad y hash; registro | R01 / R01F01 / [R01F01T01](../03_requisitos_rftp.md#r01f01t01--definir-la-persistencia-de-las-cuentas-de-usuario) | R01F01T01P01–P04 | CU-06 / IF-11 | users; AT-08/AT-09 | Completa | Datos obligatorios, estado activo, unicidad real y contraseña segura; no equivale a consultar el perfil. |
| POST users: validación y alta | R01 / R01F01 / [R01F01T02](../03_requisitos_rftp.md#r01f01t02--implementar-la-lógica-de-registro) | R01F01T02P01–P04 | CU-06 / IF-11 | users; AT-07–AT-09 | Completa | Alta, ausencias, formato y duplicados; no acepta propiedades administrativas. |
| Formulario de registro | R01 / R01F01 / [R01F01T03](../03_requisitos_rftp.md#r01f01t03--implementar-la-interfaz-de-registro) | R01F01T03P01–P03 | CU-06 / IF-11 | users; AT-14 | Completa | Campos, resultado y validación; sin login automático. |
| GET users/me y perfil visible | R01 / R01F02 / [R01F02T01](../03_requisitos_rftp.md#r01f02t01--implementar-la-consulta-de-los-datos-del-perfil) | R01F02T01P01–P02 | CU-08 / IF-14 | users; AT-09/AT-14 | Completa | Identidad del servidor y minimización de datos. |
| Consulta del perfil en React | R01 / R01F02 / [R01F02T02](../03_requisitos_rftp.md#r01f02t02--implementar-la-interfaz-del-perfil) | R01F02T02P01–P02 | CU-08 / IF-14 | users; AT-14 | Completa | Datos propios coincidentes con persistencia. |
| PATCH users/me | R01 / R01F03 / [R01F03T01](../03_requisitos_rftp.md#r01f03t01--implementar-la-modificación-de-los-datos-generales-del-perfil) | R01F03T01P01–P03 | CU-08 / IF-14 | users; AT-08/AT-19 | Completa | Nombre, apellidos y teléfono; rechazo de campos ajenos. |
| Cambio específico de correo | R01 / R01F03 / [R01F03T02](../03_requisitos_rftp.md#r01f03t02--implementar-el-cambio-de-correo-electrónico) | R01F03T02P01–P04 | CU-08 / IF-14 | users; AT-09/AT-19/AT-21 | Completa | Contraseña actual, formato y unicidad; sin verificación externa del buzón. |
| Edición de perfil y correo en React | R01 / R01F03 / [R01F03T03](../03_requisitos_rftp.md#r01f03t03--implementar-la-interfaz-de-edición-del-perfil) | R01F03T03P01–P03 | CU-08 / IF-14 | users; AT-14 | Completa | Cambios autorizados y errores sin actualizaciones incorrectas. |
| Cambio específico de contraseña | R01 / R01F04 / [R01F04T01](../03_requisitos_rftp.md#r01f04t01--implementar-la-modificación-segura-de-la-contraseña) | R01F04T01P01–P04 | CU-08 / IF-14 | users; AT-09 | Completa | Contraseña actual, nueva credencial y almacenamiento seguro. |
| Formulario de cambio de contraseña | R01 / R01F04 / [R01F04T02](../03_requisitos_rftp.md#r01f04t02--implementar-la-interfaz-de-cambio-de-contraseña) | R01F04T02P01–P02 | CU-08 / IF-14 | users; AT-14 | Completa | Resultado y rechazo de contraseña actual incorrecta. |
| Listado y detalle administrativos | R01 / R01F05 / [R01F05T01](../03_requisitos_rftp.md#r01f05t01--implementar-la-consulta-administrativa-de-cuentas) | R01F05T01P01–P02 | CU-24 / IF-27 | users; AT-08/AT-09 | Completa | AdminUser con acceso exclusivo, sin exposición pública de cuentas. |
| Activación/desactivación administrativa | R01 / R01F05 / [R01F05T02](../03_requisitos_rftp.md#r01f05t02--implementar-la-activación-y-desactivación-de-cuentas) | R01F05T02P01–P04 | CU-24 / IF-27 | users, reservas, créditos, operation_records; AT-21 | Parcial | Activación verificada con conservación y auditoría; desactivación completa aplazada a I06.4. |
| Interfaz de estado de cuentas | R01 / R01F05 / [R01F05T03](../03_requisitos_rftp.md#r01f05t03--implementar-la-interfaz-administrativa-de-cuentas) | R01F05T03P01–P03 | CU-24 / IF-27 | users; AT-14/AT-21 | Parcial | Consulta y reactivación verificadas en IF-27; la desactivación y sus efectos no están implementados. |
| Autenticación de credenciales | R02 / R02F01 / [R02F01T01](../03_requisitos_rftp.md#r02f01t01--implementar-la-autenticación-de-credenciales) | R02F01T01P01–P04 | CU-07 / IF-12 | users, sesiones técnicas; AT-09 | Completa | Cuenta activa y credenciales válidas; rechazos públicos indistinguibles. |
| Contexto autenticado de servidor | R02 / R02F01 / [R02F01T02](../03_requisitos_rftp.md#r02f01t02--crear-el-contexto-de-usuario-autenticado) | R02F01T02P01–P03 | CU-07 / IF-12 | users, sesiones técnicas; AT-09/AT-19 | Completa | Identidad fiable, sesión válida y control de acceso; no permisos universales. |
| Inicio de sesión en React | R02 / R02F01 / [R02F01T03](../03_requisitos_rftp.md#r02f01t03--implementar-la-interfaz-de-inicio-de-sesión) | R02F01T03P01–P03 | CU-07 / IF-12 | users; AT-14 | Completa | Acceso autorizado y rechazo seguro sin revelar cuenta desactivada. |
| Invalidación y logout | R02 / R02F02 / [R02F02T01](../03_requisitos_rftp.md#r02f02t01--implementar-el-cierre-de-la-sesión-autenticada) | R02F02T01P01–P02 | CU-07 / acción compartida | sesiones técnicas; AT-09/AT-19 | Completa | Invalidación efectiva y nuevas peticiones privadas sin autenticar. |
| Acción de cierre y limpieza en React | R02 / R02F02 / [R02F02T02](../03_requisitos_rftp.md#r02f02t02--implementar-la-acción-de-cierre-de-sesión-en-la-interfaz) | R02F02T02P01–P02 | CU-07 / cabecera compartida | sesiones técnicas; AT-14 | Completa | Dejar de presentar el contexto privado y sus acciones. |
| Cuenta activa en operaciones protegidas | R02 / R02F03 / [R02F03T01](../03_requisitos_rftp.md#r02f03t01--incorporar-la-comprobación-de-cuenta-activa-a-las-operaciones-protegidas) | R02F03T01P01–P03 | CU-07/CU-24 / IF-12/IF-27 | users; AT-09 | Completa | Control posterior incluso con sesión previa; fixture inactiva no demuestra el flujo completo de desactivación. |
| Representación de rol y asignación | R02 / R02F04 / [R02F04T01](../03_requisitos_rftp.md#r02f04t01--representar-los-roles-y-asignaciones-administrativas) | R02F04T01P01–P04 | CU-24 / IF-27 | users, establishments; AT-08 | Completa | D04: cero o un rol, cero o un local por gestor y varios gestores por local; membresía independiente, sin implementar su ciclo. |
| Cambio y retirada de rol | R02 / R02F04 / [R02F04T02](../03_requisitos_rftp.md#r02f04t02--implementar-la-asignación-y-retirada-de-roles) | R02F04T02P01–P03 | CU-24 / IF-27 | users; AT-09/AT-21 | Completa | Contenido de las pruebas de rol; criterios complementarios de API-87 vinculados a esta tarea sin nuevos IDs. Auditoría tratada aparte. |
| Asignación y autorización de gestores | R02 / R02F04 / [R02F04T03](../03_requisitos_rftp.md#r02f04t03--implementar-la-asignación-de-gestores-a-establecimientos) | R02F04T03P01–P03 | CU-24 / IF-27 | users, establishments; AT-09/AT-21 | Parcial | Asignación incluida; comprobar todo el ámbito sobre recursos del local anterior y nuevo exige sus bloques funcionales. |
| Interfaz administrativa de roles | R02 / R02F04 / [R02F04T04](../03_requisitos_rftp.md#r02f04t04--implementar-la-interfaz-administrativa-de-roles-y-gestores) | R02F04T04P01–P03 | CU-24 / IF-27 | users; AT-14 | Completa | Asignación, retirada y opciones autorizadas del ámbito de cuentas. |
| Autorización por rol | R02 / R02F05 / [R02F05T01](../03_requisitos_rftp.md#r02f05t01--implementar-el-control-de-acceso-por-rol) | R02F05T01P01–P03 | CU-24 / IF-27 | users; AT-09 | Parcial | Operaciones administrativas B02 incluidas; el conjunto de operaciones de otros módulos queda fuera. |
| Acceso por membresía | R02 / R02F05 / [R02F05T02](../03_requisitos_rftp.md#r02f05t02--implementar-el-control-de-acceso-por-membresía) | R02F05T02P01–P04 | Casos privados correspondientes / fuera de IF-27 | memberships y recursos; AT-09 | Fuera del alcance | No se obtiene membresía por autenticarse o tener rol; contratos y ventajas en sus bloques. |
| Propiedad de recursos del establecimiento | R02 / R02F05 / [R02F05T03](../03_requisitos_rftp.md#r02f05t03--implementar-la-restricción-de-los-gestores-por-establecimiento) | R02F05T03P01–P03 | Casos de gestión local / fuera de IF-27 | establishments y recursos; AT-09 | Fuera del alcance | B02 define la asignación, no las operaciones sobre recursos locales ni su pertenencia histórica. |
| Opciones visibles y autorización efectiva | R02 / R02F05 / [R02F05T04](../03_requisitos_rftp.md#r02f05t04--adaptar-la-interfaz-a-los-permisos-del-usuario) | R02F05T04P01–P04 | CU-07/CU-24 / IF-12/IF-27 | users; AT-09/AT-14 | Parcial | Opciones de cuenta y administración; herramientas y datos del resto de módulos pendientes. |
| Recursos privados propios | R02 / R02F06 / [R02F06T01](../03_requisitos_rftp.md#r02f06t01--comprobar-la-propiedad-de-los-recursos-privados-de-usuario) | R02F06T01P01–P03 | CU-08 / IF-14 | users y otros recursos; AT-09 | Parcial | Perfil propio por sesión incluido; reservas y demás recursos privados en sus bloques. |
| Peticiones directas y manipulación | R02 / R02F06 / [R02F06T02](../03_requisitos_rftp.md#r02f06t02--proteger-las-operaciones-frente-a-manipulación-del-cliente) | R02F06T02P01–P04 | CU-08/CU-24 / IF-14/IF-27 | users; AT-08/AT-09/AT-19 | Parcial | Mismas garantías de B02 en web y API; no acredita todos los recursos privados del proyecto. |
| Efectos completos de desactivación | R10 / R10F05 / [R10F05T02](../03_requisitos_rftp.md#r10f05t02--gestionar-las-reservas-al-desactivar-una-cuenta) | R10F05T02P01–P06 | CU-24 / IF-27 | users, reservations, credit_accounts, credit_movements; AT-21 | Parcial | API-73 define el contrato; API-B04/B09/B12 deben implementarse y probarse para acreditar cancelación, reintegros y reversión conjunta. |
| Minimización en auditoría de cuentas | R12 / R12F01 / [R12F01T02](../03_requisitos_rftp.md#r12f01t02--limitar-la-información-registrada-a-los-datos-necesarios) | R12F01T02P02–P03 | CU-24 / IF-27 (origen) | operation_records; AT-20 | Parcial | Campos mínimos de roles/asignaciones y activación implementados y verificados; las demás operaciones de API-B12 quedan pendientes. |
| Auditoría de desactivaciones y roles | R12 / R12F02 / [R12F02T01](../03_requisitos_rftp.md#r12f02t01--registrar-las-operaciones-administrativas-relevantes) | R12F02T01P01–P02 | CU-24 / IF-27 (origen) | operation_records; AT-20/AT-21 | Parcial | Una auditoría por cambio efectivo de rol/asignación o activación; desactivación y demás actuaciones pendientes. |
| Rechazos y diagnóstico seguro | R12 / R12F02 / [R12F02T03](../03_requisitos_rftp.md#r12f02t03--identificar-las-operaciones-automáticas-y-separar-los-errores-técnicos) | R12F02T03P03–P05 | CU-24 / IF-27 (origen) | operation_records y logs técnicos; AT-20 | Parcial | Rechazos y diagnóstico técnico seguro verificados en I02; no generan auditorías de éxito. Otros ámbitos pendientes. |
| Consistencia de operación y auditoría | R12 / R12F04 / [R12F04T01](../03_requisitos_rftp.md#r12f04t01--mantener-la-consistencia-entre-la-operación-y-su-registro) | R12F04T01P01–P07 | CU-24 / IF-27 (origen) | users, reservas, créditos, operation_records; AT-21 | Parcial | Atomicidad y registro único verificados para roles/asignaciones y activación; cancelaciones y reintegros completos pendientes de I06.4. |

La identidad persistida y la consulta del perfil son responsabilidades distintas; una sesión válida no sustituye la cuenta activa ni la autorización. El rol administrativo no es membresía y asignar un gestor no transfiere la propiedad de recursos. La desactivación no se reduce al estado de cuenta: su cobertura permanece parcial mientras API-B04, API-B09 y API-B12 sigan sin implementar y probar. Las filas de R12 no duplican una implementación del registro común.

Los criterios complementarios de protección administrativa se vinculan a R01F05T02 y R02F04T02, sin inventar IDs de prueba. Las comprobaciones técnicas de contratos, CSRF, plazos, caché, limitación y concurrencia complementan esas referencias, sin presentarse como pruebas ejecutadas.

Se conserva **Requisito → Función → Tarea → Prueba → Código → Commit**. Código, commits de implementación y resultados de pruebas ejecutadas: **PENDIENTES** en todas las filas. Un commit documental no acredita implementación.

### API-85 · Escenarios de verificación

Los datos se prepararán y restablecerán de forma reproducible en los entornos de AT-17, sin utilizar datos personales reales. Los escenarios describen lo necesario y no acreditan fixtures cargadas, simulaciones implementadas ni resultados obtenidos.

| Área | Escenarios mínimos y criterio previsto |
| --- | --- |
| Identidad y persistencia | Registro válido; ausencia individual de los cinco datos, formatos incorrectos y propiedades administrativas rechazadas. Correo duplicado con espacios exteriores o distinto uso de mayúsculas y dos altas concurrentes: la unicidad real de PostgreSQL conserva una sola cuenta y el conflicto correcto. Argon2id sin contraseña original ni hash en respuestas, logs o auditoría. |
| Autenticación | Credenciales válidas y cuenta activa; contraseña incorrecta, correo inexistente y cuenta desactivada con exactamente el mismo rechazo público. Contexto anónimo CSRF sin autenticación ni permisos; estado de sesión anónimo y autenticado con los campos de API-82. |
| Regeneración y cierre | Tras login, identificador regenerado y token sustituido; el anterior no autoriza mutaciones. Logout invalida en servidor, retira cookie y limpia contexto y datos privados; respuestas 204 sin cuerpo. |
| Plazos y persistencia | Instantes anteriores, iguales y posteriores a 14 días de inactividad y 30 días desde autenticación, con control del tiempo verificable. Actividad real puede renovar inactividad, consultas automáticas no; renovación técnica no reinicia límite absoluto. Cerrar y reabrir navegador conserva una sesión válida y nunca revive una expirada o invalidada. |
| Invalidación compartida | Varias sesiones de una cuenta: cambio de correo o contraseña invalida todas, incluida la actual; cambio de rol, asignación o desactivación invalida las afectadas. Comprobar permisos actuales incluso antes de limpiar almacenamiento. Verificar la integración real con connect-pg-simple. |
| CSRF y origen | Token válido, ausente, incorrecto y de otra sesión en las mutaciones aprobadas; comprobación de origen y defensas de AT-19. Rechazar antes de efectos funcionales sin revelar el token esperado; no excluir registro, login o logout. |
| Recuperación | Expiración o rechazo CSRF: limpiar datos no autorizados, recuperar contexto o token de forma controlada y exigir nueva solicitud expresa. Una respuesta perdida no permite asumir ausencia de efectos ni repetir automáticamente una mutación sensible. |
| Perfil y credenciales | Consultar y editar solo datos propios; PATCH parcial no vacío, sin null ni campos ajenos. Cambio de correo y contraseña verifica contraseña actual, formato, unicidad o política correspondiente e invalida sesiones; sin recuperación de contraseña olvidada confirmada. |
| Administración | Administrador activo autorizado; visitante, usuario o gestor rechazados. AdminUser exacto, paginación y orden numérico por id. Filtros combinables de API-69 antes de paginar, búsqueda literal sin distinguir mayúsculas, cuentas sin rol y ambos estados; valores inválidos y recurso inexistente. Roles y asignaciones D04; un gestor sin local no ejerce gestión y la asignación no cambia la pertenencia de recursos. |
| Desactivación y dependencias | Cuenta sin reservas y cuenta con reservas futuras confirmadas, incluidas gratuitas y con créditos. Conservar históricos, devolver consumos reales sin duplicarlos y coordinar nuevas reservas. Fallo en cancelación, reintegro o auditoría: reversión conjunta. Se verificará con API-B04/B09/B12 implementados; no se atribuye cobertura completa ahora. |
| Protección administrativa | Único administrador A: desactivación propia y retirada o sustitución propia del rol rechazadas. A y B activos: actuación válida de A sobre B conserva al menos A. Desactivaciones mutuas o retirada de roles concurrentes, también combinadas: nunca cero administradores activos. Un rechazo no produce cambios parciales, invalidación indebida ni auditoría de éxito. Perfil ordinario y contraseña personales siguen autorizados. |
| Limitación y datos sensibles | Límites de registro y login por origen y destino conforme al mecanismo futuro; 429 seguro sin enumeración. Cache-Control: no-store en sesión, CSRF, perfil y administración. Ausencia de credenciales, hashes, cookies o IDs de sesión, tokens y secretos en logs y auditoría; respuestas tardías no reponen datos de otra identidad. |

**Niveles de verificación previstos, diferenciados según AT-17:**

- Unitarias con Vitest: validaciones y decisiones aislables, sin atribuirles garantías de persistencia o concurrencia.
- Integración HTTP con Vitest y Supertest: solicitudes, respuestas, cookies, CSRF y autorización de Express; cuando intervenga persistencia, utilizar PostgreSQL 18 real y aislado, esquema Dbmate y datos restablecibles.
- Persistencia, transacciones y concurrencia PostgreSQL: conexiones y operaciones realmente solapadas para unicidad, protección de administradores, reservas, créditos y auditoría. Las consultas simuladas no acreditan estas garantías; el mecanismo y el orden global de bloqueos siguen pendientes de concreción y validación.
- Componentes React con Vitest y React Testing Library: formularios y estados observables de IF-11/IF-12/IF-14/IF-27, mensajes seguros y limpieza de contexto; no sustituyen la integración de servidor y base de datos.
- E2E con Playwright: recorridos reales de registro, login, perfil, cierre y administración, incluida persistencia al reabrir navegador según configuración futura. No sustituyen pruebas HTTP ni de concurrencia.

La preparación segura y la ejecución manual de la asignación del primer administrador permanecen pendientes. Las pruebas de I02 utilizan administradores ficticios identificados y eliminados en `caferacer_test`, sin habilitar privilegios desde el registro público. Su ejecución se registra en el [estado de implementación](#estado-de-implementación-al-cierre-de-i02), sin acreditar configuración remota.

### API-86 · Revisión integral y cierre documental

El cierre exige revisar API-49–API-85 y API-87 conjuntamente con las convenciones API-01–API-48, conservar las decisiones anteriores y comprobar representaciones, operaciones, validación, errores, cookies, CSRF, plazos, invalidación, administración y protección concurrente. Deben concordar ejemplos, matriz RFTP, escenarios y fuentes funcionales, con cobertura parcial de las dependencias expresamente delimitada.

| Apartado o criterio | Comprobación documental |
| --- | --- |
| API-B02.1 · Identidad y representaciones | Cinco datos públicos, validación y política acordadas; AccountProfile y AdminUser conservados y SessionUser concretado sin campos adicionales |
| API-B02.2 · Sesiones y CSRF | Cookie segura, sesión técnica sin permisos, token sincronizado y mutaciones protegidas; identidad no equivale a autorización |
| API-B02.3 · Registro y autenticación | Registro sin login automático; login regenera y conserva rechazo genérico; logout invalida y responde sin cuerpo |
| API-B02.4 · Perfil propio | Identidad del servidor, datos propios y edición estricta sin campos administrativos |
| API-B02.5 · Credenciales | Operaciones específicas con contraseña actual, unicidad o política de contraseña e invalidación de todas las sesiones |
| API-B02.6 · Administración | Roles y cardinalidades D04, errores, protección de API-87 y desactivación transaccional con dependencias conservadas |
| API-B02.7 · Ciclo de vida y seguridad | Solo 14 días de inactividad y 30 días absolutos; persistencia, invalidación, recuperación sin repetición automática, limitación y minimización |
| API-B02.8 · Trazabilidad y verificación | Ejemplos de todas las operaciones y errores solicitados, referencias RFTP existentes, cobertura prevista y niveles de prueba diferenciados |
| Alcance y evidencias | Sin código, migraciones o pruebas de aplicación realizados por este cierre; documentación no acredita configuración ni ejecución |

**Pendientes delimitados en esta revisión documental histórica:** dominio estable de URI de problemas de API-37; biblioteca y parámetros de Argon2id; configuración de infraestructura, cookies y sesiones; actividad, invalidación, limitación y umbrales; coordinación y orden de bloqueos; preparación del primer administrador; implementación y pruebas. Su evolución posterior se distingue en el [estado de implementación de I02](#estado-de-implementación-al-cierre-de-i02). La recuperación de contraseñas olvidadas continúa pendiente de decisión funcional y la desactivación completa requiere las dependencias de I06.4. El cierre transversal se recoge en API-B13.

#### Resultado de la revisión integral de API-B02

**Fecha de revisión documental:** 02/11/2026.

**Resultado de la revisión documental:** DEFINIDO DOCUMENTALMENTE para API-B02 y sus ocho apartados. No se detectan contradicciones sustanciales ni pendientes imprescindibles de definición dentro del alcance confirmado tras contrastar las decisiones, fuentes funcionales, D04, arquitectura, representaciones, ejemplos, referencias RFTP y escenarios. API-87 está integrada en permisos, R01F05T02/R02F04T02, CU-24 e IF-27, manteniendo los identificadores y pruebas RFTP existentes.

Se han comprobado documentalmente sintaxis JSON, correspondencia de operaciones, campos, cabeceras, errores, referencias, enlaces y estados de seguimiento. Estas comprobaciones no son ejecución de los contratos ni pruebas de seguridad, base de datos, componentes o E2E. Las filas parciales de desactivación y auditoría no pasan a completas por este cierre. Los pendientes anteriores corresponden a concreciones técnicas, preparación inicial, otros bloques o evidencias futuras; se registrarán por separado y no se declaran resueltos.

---

## Estado de implementación al cierre de I02

I02.6 verifica conjuntamente el código disponible hasta `4c1f596`. Este seguimiento de ejecución es posterior al cierre documental anterior y no modifica los contratos confirmados. Los resultados efectivos y las limitaciones se conservan en la [bitácora](../10_bitacora_de_desarrollo.md#i026--verificación-conjunta-y-cierre-local-de-identidad).

| Contratos | Implementación verificada localmente | Límite |
| --- | --- | --- |
| API-49–API-67, API-75–API-76, API-81–API-82 | Registro, Argon2id, representaciones estrictas, sesiones PostgreSQL/CSRF, login/logout, perfil, correo/contraseña, plazos, actividad explícita, invalidación compartida, caché y protección de secretos; API/React | No acredita infraestructura remota ni observación temporal prolongada. |
| API-68–API-70, API-74, API-78 | Listado paginado y detalle `AdminUser`, BIGINT como cadenas y administrador general activo; autorización efectiva en backend y acceso a IF-27 | No concede permisos a otros módulos por disponer de rol. |
| API-71, solo activación | POST de activación con CSRF, revalidación, bloqueo de usuarios por ID, conflicto si ya está activa, eliminación de sesiones residuales y auditoría única `activate` de `active: false` a `true` | Desactivación y efectos de API-73 pendientes de I06.4; IF-27 sigue parcial respecto al cambio de estado. |
| API-72, API-77, API-87 | Roles/asignaciones atómicos, invalidación de sesiones, auditoría mínima única y protección concurrente del administrador general; IF-27 permite consultar, confirmar y comprobar resultados inciertos | API-77 y API-87 relativos a desactivación siguen pendientes. La asignación inicial manual del primer administrador no se ha ejecutado. |
| API-79 y REC-02 | Retorno `returnTo` limitado a `/cuenta`, `/cuenta/perfil` y `/admin/usuarios`, con permiso vigente para esta última; limpieza privada y recuperación mediante consulta sin repetición automática de mutaciones | Otras rutas se incorporarán con sus respectivos bloques; el retorno no autoriza operaciones. |
| API-80 | Contadores PostgreSQL compartidos para registro e intentos fallidos de login, criterios por IP/correo y ventanas/límites definidos en el código versionado | La configuración y operación remotas quedan pendientes. |

Las pruebas de referencia son las suites existentes de [backend](../../backend/tests/administration-postgres.test.js), [IF-27](../../frontend/src/features/admin/AdminUsersPage/AdminUsersPage.test.jsx), [REC-02](../../frontend/src/features/auth/LoginPage/LoginPage.test.jsx) y [Chrome con PostgreSQL](../../frontend/tests/integration/login-browser-postgres.test.jsx), junto a las suites de registro, sesiones, credenciales y limitación enumeradas en la [guía local](../11_entorno_local.md#103-pruebas-y-límites-de-esta-etapa). La trazabilidad por requisitos se consolida en el [RFTP](../03_requisitos_rftp.md#5-seguimiento-de-implementación), sin atribuir ejecución a todos los escenarios previstos en API-85.

## Estado de implementación al cierre local de I06.4

`472964a` implementa API-71/API-73 y los efectos de API-77/API-87 para desactivación: administrador activo y distinto, protección del último administrador, reservas futuras de los tres recursos, reintegros históricos, invalidación persistida de sesiones y auditoría principal única en una transacción con revalidación y rollback. El [criterio temporal confirmado](../05_modelo_de_datos.md#5410-cancelación-completa-y-desactivaciones) conserva servicios ya iniciados y el inicio exacto; la reactivación no reconstruye reservas. `9ef0deb` integra IF-27 con confirmación expresa, actualización, limpieza de consultas privadas y recuperación por GET sin reenviar ante incertidumbre. `0218dfb` corrige regresiones de pruebas de autenticación, sin modificar comportamiento de aplicación. La [bitácora](../10_bitacora_de_desarrollo.md#i064--cierre-local-de-desactivación-completa-de-cuentas) distingue ejecuciones y límites. La validación global de AT-21, los servicios transversales pendientes y el despliegue productivo no se acreditan; API-B02 no se declara universalmente verificada.
