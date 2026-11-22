import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import sharp from "sharp";
import { PassThrough } from "node:stream";
import { parseUploadMultipart, MAX_FILE_BYTES, MAX_MULTIPART_BYTES } from "../src/modules/files/upload-multipart.js";
import { validateUploadedFile } from "../src/modules/files/upload-validation.js";
import { errorHandler } from "../src/middleware/error-handler.js";

const app = express();
app.post("/parse", async (req, res) => {
  const result = await parseUploadMultipart(req);
  res.json({ ...result, bytes: result.bytes.length });
});
app.use((req, _res, next) => { req.log = { error() {} }; next(); });
app.use(errorHandler);

function form() {
  return request(app).post("/parse").field("kind", "image").field("targetType", "route").field("targetId", "9007199254740993");
}

const base = { kind: "image", targetType: "route", targetId: "123", originalName: "photo.png", declaredMimeType: "image/png" };
const gpx = (version = "1.1") => Buffer.from(`<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/${version.replace(".", "/")}" version="${version}" creator="test"/>`);
const gpxInput = bytes => ({ ...base, kind: "gpx", originalName: "track.gpx", declaredMimeType: "application/gpx+xml", bytes });

describe("multipart uploads", () => {
  it("parses the expected fields and binary data without converting BIGINT", async () => {
    const result = await form().attach("file", Buffer.from("test"), { filename: "test.png", contentType: "image/png" }).expect(200);
    expect(result.body).toMatchObject({ kind: "image", targetType: "route", targetId: "9007199254740993", bytes: 4, originalName: "test.png", declaredMimeType: "image/png" });
  });
  it("rejects missing, repeated and unexpected fields or files", async () => {
    await request(app).post("/parse").field("kind", "image").attach("file", Buffer.from("a"), "a.png").expect(422);
    await form().field("kind", "image").attach("file", Buffer.from("a"), "a.png").expect(422);
    await form().field("unexpected", "x").attach("file", Buffer.from("a"), "a.png").expect(422);
    await form().attach("file", Buffer.from("a"), "a.png").attach("file", Buffer.from("b"), "b.png").expect(422);
    await form().attach("wrong", Buffer.from("a"), "a.png").expect(422);
  });
  it("enforces the inclusive file limit separately from the request limit", async () => {
    await form().attach("file", Buffer.alloc(MAX_FILE_BYTES), "a.png").expect(200);
    await form().attach("file", Buffer.alloc(MAX_FILE_BYTES + 1), "a.png").expect(413);
    expect(MAX_MULTIPART_BYTES).toBeGreaterThan(MAX_FILE_BYTES);
  });
  it("stops reading an oversized multipart request", async () => {
    const stream = new PassThrough();
    stream.headers = { "content-type": "multipart/form-data; boundary=x" };
    const result = parseUploadMultipart(stream);
    stream.end(Buffer.alloc(MAX_MULTIPART_BYTES + 1, 32));
    await expect(result).rejects.toMatchObject({ status: 413 });
    expect(stream.listenerCount("aborted")).toBe(0);
  });
  it("rejects invalid identifiers and GPX destinations", async () => {
    await request(app).post("/parse").field("kind", "image").field("targetType", "route").field("targetId", "01").attach("file", Buffer.from("x"), "x.png").expect(422);
    await request(app).post("/parse").field("kind", "gpx").field("targetType", "event").field("targetId", "1").attach("file", Buffer.from("x"), "x.gpx").expect(422);
  });
  it("rejects malformed multipart and aborts or stream errors without retaining listeners", async () => {
    await request(app).post("/parse").set("Content-Type", "multipart/form-data; boundary=x").send("broken").expect(422);
    for (const event of ["aborted", "error"]) {
      const stream = new PassThrough();
      stream.headers = { "content-type": "multipart/form-data; boundary=x" };
      const result = parseUploadMultipart(stream);
      stream.write("--x\r\n");
      stream.emit(event, new Error("interrupted"));
      await expect(result).rejects.toMatchObject({ status: 422 });
      expect(stream.listenerCount("aborted")).toBe(0);
      stream.destroy();
    }
  });
});

describe("file content validation", () => {
  it.each([["jpeg", "image/jpeg"], ["png", "image/png"], ["webp", "image/webp"]])("encodes both WebPs from %s without enlarging it", async (format, mime) => {
    const bytes = await sharp({ create: { width: 3, height: 2, channels: 3, background: "red" } }).toFormat(format).toBuffer();
    const result = await validateUploadedFile({ ...base, originalName: "wrong.extension", declaredMimeType: mime, bytes });
    expect(result.originalName).toBe("wrong.extension");
    for (const output of [result, result.thumbnail]) {
      expect(output).toMatchObject({ mimeType: "image/webp", width: 3, height: 2, sizeBytes: output.bytes.length });
      expect(await sharp(output.bytes).metadata()).toMatchObject({ format: "webp", width: 3, height: 2 });
    }
  });
  it("applies EXIF orientation, then resizes proportionally and strips metadata", async () => {
    const bytes = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: "red" } })
      .jpeg().withMetadata({ orientation: 6 }).toBuffer();
    expect((await sharp(bytes).metadata()).orientation).toBe(6);
    const output = await validateUploadedFile({ ...base, declaredMimeType: "image/jpeg", bytes });
    for (const [variant, width, height] of [[output, 960, 1920], [output.thumbnail, 320, 640]]) {
      const metadata = await sharp(variant.bytes).metadata();
      expect(metadata).toMatchObject({ format: "webp", width, height });
      expect(metadata.exif).toBeUndefined();
      expect(metadata.icc).toBeUndefined();
    }
  });
  it("preserves alpha when encoding both WebPs", async () => {
    const bytes = await sharp({ create: { width: 1000, height: 500, channels: 4, background: "#ff000080" } }).png().toBuffer();
    const output = await validateUploadedFile({ ...base, bytes });
    for (const variant of [output, output.thumbnail]) {
      const image = sharp(variant.bytes);
      expect((await image.metadata()).hasAlpha).toBe(true);
      expect((await image.stats()).channels[3]).toMatchObject({ min: 128, max: 128 });
    }
  });
  it("rejects an allowed input when recoding it at the required quality exceeds the output limit", async () => {
    const side = 1800;
    const pixels = Buffer.alloc(side * side * 4);
    // Deterministic noise makes a low-quality input that exceeds 4 MiB when re-encoded.
    let state = 42;
    for (let index = 0; index < pixels.length; index++) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      pixels[index] = state & 255;
    }
    const bytes = await sharp(pixels, { raw: { width: side, height: side, channels: 4 } }).webp({ quality: 3 }).toBuffer();
    expect(bytes.length).toBeLessThanOrEqual(MAX_FILE_BYTES);
    await expect(validateUploadedFile({ ...base, declaredMimeType: "image/webp", bytes }))
      .rejects.toMatchObject({ status: 422, message: "La imagen procesada supera el tamaño admitido." });
  });
  it("rejects corruption, unsupported data and misleading MIME", async () => {
    const bytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
    await expect(validateUploadedFile({ ...base, bytes: bytes.subarray(0, 15) })).rejects.toMatchObject({ status: 422 });
    await expect(validateUploadedFile({ ...base, bytes, declaredMimeType: "image/jpeg" })).rejects.toMatchObject({ status: 415 });
    await expect(validateUploadedFile({ ...base, bytes: Buffer.from("not an image") })).rejects.toMatchObject({ status: 415 });
  });
  it.each(["1.0", "1.1"])("validates GPX %s", async version => {
    const result = await validateUploadedFile(gpxInput(gpx(version)));
    expect(result).toMatchObject({ mimeType: "application/gpx+xml", width: null, height: null });
  });
  it("rejects malformed XML, DTD, external entities and unknown versions", async () => {
    for (const xml of ["<gpx>", '<!DOCTYPE gpx [<!ENTITY ext SYSTEM "file:///secret">]><gpx>&ext;</gpx>', '<gpx version="1.2" xmlns="http://www.topografix.com/GPX/1/2"/>', '<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">&bogus;</gpx>']) {
      await expect(validateUploadedFile(gpxInput(Buffer.from(xml)))).rejects.toMatchObject({ status: 422 });
    }
  });
  it("sanitizes presentation names and enforces size during validation", async () => {
    const result = await validateUploadedFile({ ...gpxInput(gpx()), originalName: "../../track.gpx" });
    expect(result.originalName).toBe("track.gpx");
    await expect(validateUploadedFile({ ...gpxInput(gpx()), bytes: Buffer.alloc(MAX_FILE_BYTES + 1) })).rejects.toMatchObject({ status: 413 });
  });
});
