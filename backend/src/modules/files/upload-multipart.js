import Busboy from "busboy";
import { Transform } from "node:stream";
import { HttpError } from "../../http/http-error.js";
import { idSchema } from "../../http/validation.js";

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
// Multipart headers and the three small text fields have a separate bounded allowance.
export const MAX_MULTIPART_BYTES = MAX_FILE_BYTES + 64 * 1024;
const fields = new Set(["kind", "targetType", "targetId"]);
const targets = new Set(["establishment", "route", "event", "ride", "merchandise"]);
const invalid = () => new HttpError(422, "El contenido multipart no es válido.");
const tooLarge = () => new HttpError(413, "El archivo o la solicitud superan el tamaño admitido.");

export function parseUploadMultipart(req) {
  if (!/^multipart\/form-data(?:\s*;|\s*$)/iu.test(req.headers["content-type"] ?? "")) {
    return Promise.reject(new HttpError(415, "Se requiere contenido multipart/form-data."));
  }
  let parser;
  try {
    parser = Busboy({ headers: req.headers, limits: { fileSize: MAX_FILE_BYTES + 1, files: 1, fields: 3, parts: 5, fieldSize: 1024 } });
  } catch {
    return Promise.reject(invalid());
  }
  return new Promise((resolve, reject) => {
    const values = Object.create(null);
    let upload, failure, settled = false, total = 0;
    const counter = new Transform({ transform(chunk, _encoding, callback) {
      total += chunk.length;
      callback(total > MAX_MULTIPART_BYTES ? tooLarge() : null, chunk);
    } });
    const fail = error => { failure ??= error; };
    function cleanup() {
      req.unpipe(counter);
      counter.unpipe(parser);
      req.off("aborted", onAborted);
      req.off("error", onRequestError);
    }
    function stop(error) {
      if (settled) return;
      settled = true;
      cleanup();
      counter.destroy();
      parser.destroy();
      if (!req.destroyed) req.resume();
      reject(error);
    }
    const onAborted = () => stop(invalid());
    const onRequestError = () => stop(invalid());
    req.once("aborted", onAborted);
    req.once("error", onRequestError);
    counter.on("error", error => stop(error instanceof HttpError ? error : invalid()));
    parser.on("error", () => stop(invalid()));
    parser.on("partsLimit", () => fail(invalid()));
    parser.on("filesLimit", () => fail(invalid()));
    parser.on("fieldsLimit", () => fail(invalid()));
    parser.on("field", (name, value, info) => {
      if (!fields.has(name) || Object.hasOwn(values, name) || info.valueTruncated || info.nameTruncated) fail(invalid());
      else values[name] = value;
    });
    parser.on("file", (name, stream, info) => {
      if (name !== "file" || upload) { fail(invalid()); stream.resume(); return; }
      const chunks = [];
      let size = 0;
      upload = { originalName: info.filename, declaredMimeType: info.mimeType, chunks };
      stream.on("data", chunk => { size += chunk.length; if (size <= MAX_FILE_BYTES) chunks.push(chunk); else fail(tooLarge()); });
      stream.on("limit", () => fail(tooLarge()));
      stream.on("error", () => fail(invalid()));
    });
    parser.on("close", () => {
      if (settled) return;
      if (!upload || fields.size !== Object.keys(values).length || !["image", "gpx"].includes(values.kind) ||
          !targets.has(values.targetType) || !idSchema.safeParse(values.targetId).success ||
          (values.kind === "gpx" && values.targetType !== "route")) fail(invalid());
      settled = true;
      cleanup();
      if (failure) reject(failure);
      else resolve({ ...values, bytes: Buffer.concat(upload.chunks), originalName: upload.originalName, declaredMimeType: upload.declaredMimeType });
    });
    req.pipe(counter).pipe(parser);
  });
}
