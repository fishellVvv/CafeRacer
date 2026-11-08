import { HttpError } from "../http/http-error.js";

const titles = {
  400: "Solicitud incorrecta",
  401: "Autenticación requerida",
  403: "Acceso denegado",
  404: "No encontrado",
  409: "Conflicto",
  413: "Contenido demasiado grande",
  415: "Tipo de contenido no admitido",
  422: "Contenido no procesable",
  429: "Demasiadas solicitudes",
  500: "Error interno del servidor",
  503: "Servicio no disponible",
};

// Only explicit PostgreSQL conditions, not arbitrary connection failures.
const temporaryDatabaseErrors = new Set(["53300", "57P03"]);
const parserErrors = {
  "entity.parse.failed": 400,
  "entity.too.large": 413,
  "charset.unsupported": 415,
  "encoding.unsupported": 415,
};

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const expected = error instanceof HttpError && Object.hasOwn(titles, error.status);
  const status = errorStatus(error);

  if (status >= 500) {
    req.log.error({ event: "http.request.failed", err: error, status });
  }

  const problem = {
    type: "about:blank",
    title: titles[status],
    status,
    detail: expected ? error.message
      : status === 503 ? "El servicio no está disponible temporalmente."
        : status < 500 ? "No se ha podido procesar el contenido de la solicitud."
          : "No se ha podido completar la solicitud.",
  };

  if (expected && error.errors) problem.errors = error.errors;
  res.status(status).type("application/problem+json").json(problem);
}

export function errorStatus(error) {
  if (error instanceof HttpError && Object.hasOwn(titles, error.status)) return error.status;
  return Object.hasOwn(parserErrors, error?.type) ? parserErrors[error.type]
    : temporaryDatabaseErrors.has(error?.code) ? 503 : 500;
}
