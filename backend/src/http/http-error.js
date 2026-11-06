export class HttpError extends Error {
  constructor(status, detail, { errors } = {}) {
    super(detail);
    this.name = "HttpError";
    this.status = status;
    this.errors = errors;
  }
}
