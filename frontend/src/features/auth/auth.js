export const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
export const credentialMessages = { email: "Introduce un correo electrónico válido.",
  password: "Utiliza entre 15 y 128 caracteres, sin recortar la contraseña." };
export const contactMessages = { name: "Introduce tu nombre.", lastName: "Introduce tus apellidos.", phone: "Introduce tu teléfono con entre 7 y 15 dígitos, espacios y un + inicial opcional." };

const privateReturnPaths = ["/cuenta", "/cuenta/perfil", "/cuenta/creditos", "/cuenta/reservas", "/cuenta/membresia", "/admin/rutas", "/admin/merchandising", "/admin/usuarios", "/admin/establecimientos", "/admin/membresias", "/admin/creditos"];
function promotionalEstablishment(pathname) {
  const id = typeof pathname === "string" ? /^\/gestion\/establecimientos\/([1-9]\d*)\/(?:creditos|aparcamiento|informacion|rutas|eventos|salidas|reservas)$/u.exec(pathname)?.[1] : null;
  return isIdentifier(id) ? id : null;
}

function isActivityDestination(path) {
  const id = typeof path === "string" ? /^\/agenda\/(?:eventos|salidas)\/([1-9]\d*)$/u.exec(path)?.[1] : null;
  return isIdentifier(id);
}

function isRouteDestination(path) {
  const id = typeof path === "string" ? /^\/rutas\/([1-9]\d*)(?![\s\S])/u.exec(path)?.[1] : null;
  return isIdentifier(id);
}

function isParkingDestination(path) {
  if (path === "/aparcamiento") return true;
  const id = typeof path === "string" ? /^\/aparcamiento\?establecimiento=([1-9]\d*)$/u.exec(path)?.[1] : null;
  return isIdentifier(id);
}

export function loginPath(pathname) {
  const returnTo = privateReturnPaths.includes(pathname) || promotionalEstablishment(pathname) || isParkingDestination(pathname) || isActivityDestination(pathname) || isRouteDestination(pathname) ? pathname : "/cuenta";
  return "/iniciar-sesion?" + new URLSearchParams({ returnTo });
}

export function loginReturnPath(search, user) {
  const values = new URLSearchParams(search).getAll("returnTo");
  const destination = values.length === 1 ? values[0] : null;
  if (isParkingDestination(destination) || isActivityDestination(destination) || isRouteDestination(destination)) return destination;
  const establishmentId = promotionalEstablishment(destination);
  if (establishmentId) return user?.administrativeRole === "general_administrator" ||
    (user?.administrativeRole === "establishment_manager" && user.managedEstablishmentId === establishmentId) ? destination : "/cuenta";
  // Accept only exact implemented paths after one query decoding pass. Never
  // normalize URLs, traversal segments, encoded paths, queries or fragments.
  return privateReturnPaths.includes(destination) &&
    (!destination.startsWith("/admin/") || user?.administrativeRole === "general_administrator") ? destination : "/cuenta";
}

export function validateContact(values) {
  const errors = {};
  for (const field of Object.keys(contactMessages)) {
    if (typeof values[field] !== "string" || !values[field].trim() || values[field].includes("\0")) errors[field] = contactMessages[field];
  }
  return errors;
}

export function validatePhone(value) {
  return typeof value === "string" && /^\+?[0-9](?:[0-9 ]*[0-9])?$/u.test(value) &&
    value.replace(/[^0-9]/gu, "").length >= 7 && value.replace(/[^0-9]/gu, "").length <= 15;
}

export function validateCredentials(values) {
  const errors = {};
  if (typeof values.email !== "string" || values.email.includes("\0") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(values.email.trim())) errors.email = credentialMessages.email;
  const passwordError = validatePassword(values.password);
  if (passwordError) errors.password = passwordError;
  return errors;
}

export function validatePassword(value) {
  if (typeof value !== "string" || [...value].length < 15 || [...value].length > 128) return credentialMessages.password;
}

export function isIdentifier(value) {
  const maximum = "9223372036854775807";
  return typeof value === "string" && /^[1-9]\d*$/u.test(value) &&
    (value.length < maximum.length || (value.length === maximum.length && value <= maximum));
}

export class AuthRequestError extends Error {
  constructor(status, { fieldErrors = {}, uncertain = false } = {}) {
    super("No se ha podido completar la solicitud.");
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.uncertain = uncertain;
  }
}

// Only safe, allowlisted field messages leave this transport. Never retain raw problems.
export async function authJson(url, options, { mutation = false, fieldMessages = {}, empty = false } = {}) {
  let response;
  try { response = await fetch(url, { credentials: "same-origin", cache: "no-store", ...options }); }
  catch (error) {
    if (error.name === "AbortError") throw error;
    throw new AuthRequestError(undefined, { uncertain: mutation });
  }
  const media = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!response.ok) {
    const fieldErrors = {};
    if (response.status === 422 && media === "application/problem+json") {
      try {
        const problem = await response.json();
        if (isObject(problem) && problem.status === 422 && Array.isArray(problem.errors)) {
          for (const issue of problem.errors) {
            if (isObject(issue) && issue.source === "body") {
              const field = Object.keys(fieldMessages).find(name => issue.field === "/" + name);
              if (field) fieldErrors[field] = fieldMessages[field];
            }
          }
        }
      } catch (error) { if (error.name === "AbortError") throw error; }
    }
    throw new AuthRequestError(response.status, { fieldErrors, uncertain: mutation && response.status >= 500 });
  }
  if (empty && response.status === 204) return { status: 204, data: null };
  if (media !== "application/json") throw new AuthRequestError(undefined, { uncertain: mutation });
  try { return { status: response.status, data: await response.json() }; }
  catch (error) {
    if (error.name === "AbortError") throw error;
    throw new AuthRequestError(undefined, { uncertain: mutation });
  }
}

export async function getCsrf({ signal }) {
  const { status, data } = await authJson("/api/v1/auth/csrf", { headers: { Accept: "application/json" }, signal });
  if (status !== 200 || !isObject(data) || typeof data.csrfToken !== "string" || !/^[A-Za-z0-9_-]{43}$/u.test(data.csrfToken)) {
    throw new AuthRequestError();
  }
  return data.csrfToken;
}
