import sharp from "sharp";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { HttpError } from "../../http/http-error.js";
import { MAX_FILE_BYTES } from "./upload-multipart.js";

const imageTypes = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const MAX_IMAGE_OUTPUT_BYTES = 4 * 1024 * 1024;
const invalid = () => new HttpError(422, "El contenido del archivo no es válido.");
const unsupported = () => new HttpError(415, "El formato del archivo no está admitido.");

function safeName(name) {
  if (typeof name !== "string") throw invalid();
  const base = name.replace(/\\/gu, "/").split("/").at(-1);
  const result = [...base].filter(char => {
    const code = char.codePointAt(0);
    return code >= 32 && !(code >= 127 && code <= 159);
  }).join("").trim();
  if (!result || result === "." || result === ".." || result.length > 255) throw invalid();
  return result;
}

function imageSignature(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

async function encodeWebp(pixels, dimensions, maxSide, quality) {
  const { data, info } = await sharp(pixels, { raw: dimensions })
    .resize(maxSide, maxSide, { fit: "inside", withoutEnlargement: true })
    .webp({ quality })
    .toBuffer({ resolveWithObject: true });
  if (data.length > MAX_IMAGE_OUTPUT_BYTES)
    throw new HttpError(422, "La imagen procesada supera el tamaño admitido.");
  return { bytes: data, mimeType: imageTypes.webp, width: info.width, height: info.height, sizeBytes: data.length };
}

async function processImage(bytes, declaredMimeType) {
  const format = imageSignature(bytes);
  if (!format || !Object.values(imageTypes).includes(declaredMimeType)) throw unsupported();
  if (imageTypes[format] !== declaredMimeType) throw unsupported();
  try {
    const image = sharp(bytes, { failOn: "warning", limitInputPixels: 16_000_000, animated: true });
    const metadata = await image.metadata();
    if (metadata.format !== format || !metadata.width || !metadata.height || (metadata.pages ?? 1) !== 1) throw invalid();
    // Decoding the entire image catches corruption that metadata inspection alone misses.
    const { data, info: { width, height, channels } } = await image.autoOrient().toColourspace("srgb")
      .raw().toBuffer({ resolveWithObject: true });
    const dimensions = { width, height, channels };
    const large = await encodeWebp(data, dimensions, 1920, 80);
    const thumbnail = await encodeWebp(data, dimensions, 640, 75);
    return { ...large, thumbnail };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw invalid();
  }
}

function validateGpx(bytes, declaredMimeType) {
  if (!["application/gpx+xml", "application/xml", "text/xml"].includes(declaredMimeType)) throw unsupported();
  let xml;
  try { xml = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { throw invalid(); }
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/iu.test(xml) || /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/iu.test(xml)) throw invalid();
  if (XMLValidator.validate(xml) !== true) throw invalid();
  try {
    const parsed = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "", processEntities: false, preserveOrder: true }).parse(xml);
    const roots = parsed.filter(node => Object.keys(node).some(key => !key.startsWith("?") && key !== ":@" && key !== "#text"));
    if (roots.length !== 1) throw invalid();
    const root = roots[0];
    const key = Object.keys(root).find(name => name !== ":@");
    const match = /^(?:(\w[\w.-]*):)?gpx$/u.exec(key ?? "");
    const attributes = root[":@"] ?? {};
    const version = attributes.version;
    const namespace = attributes[match?.[1] ? `xmlns:${match[1]}` : "xmlns"];
    if (!match || !["1.0", "1.1"].includes(version) || typeof attributes.creator !== "string" || !attributes.creator.trim() ||
        namespace !== `http://www.topografix.com/GPX/${version.replace(".", "/")}`) throw invalid();
    return { mimeType: "application/gpx+xml", width: null, height: null };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw invalid();
  }
}

export async function validateUploadedFile(upload) {
  if (!Buffer.isBuffer(upload.bytes)) throw invalid();
  if (upload.bytes.length > MAX_FILE_BYTES) throw new HttpError(413, "El archivo supera el tamaño admitido.");
  const originalName = safeName(upload.originalName);
  const content = upload.kind === "image" ? await processImage(upload.bytes, upload.declaredMimeType)
    : upload.kind === "gpx" ? { ...validateGpx(upload.bytes, upload.declaredMimeType),
      bytes: upload.bytes, sizeBytes: upload.bytes.length } : (() => { throw invalid(); })();
  return { kind: upload.kind, originalName, ...content,
    targetType: upload.targetType, targetId: upload.targetId };
}
