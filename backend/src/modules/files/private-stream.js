import { Readable } from "node:stream";
import { HttpError } from "../../http/http-error.js";

function waitForDrain(res) {
  return new Promise((resolve, reject) => {
    const cleanup = () => { res.off("drain", onDrain); res.off("close", onClose); res.off("error", onClose); };
    const onDrain = () => { cleanup(); resolve(); };
    const onClose = () => { cleanup(); reject(new Error("Response closed")); };
    res.once("drain", onDrain); res.once("close", onClose); res.once("error", onClose);
    if (res.destroyed) onClose();
  });
}

export async function sendPrivateStream(res, storage, locator, { mimeType, disposition, missingDetail, unavailableDetail }) {
  if (res.destroyed) return;
  const controller = new AbortController();
  let stream;
  const onClose = () => { if (!res.writableFinished) { controller.abort(); stream?.destroy(); } };
  res.once("close", onClose);
  try {
    const source = await storage.read(locator, { signal: controller.signal });
    if (!source) throw new HttpError(404, missingDetail);
    if (res.destroyed) { await source.cancel(); return; }
    stream = Readable.fromWeb(source);
    res.status(200).set({ "Content-Type": mimeType, "Content-Disposition": disposition, "X-Content-Type-Options": "nosniff" });
    for await (const chunk of stream) {
      if (res.destroyed) break;
      if (!res.write(chunk)) await waitForDrain(res);
    }
    if (!res.destroyed) res.end();
  } catch (error) {
    if (res.destroyed) return;
    if (res.headersSent) { res.destroy(); return; }
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, unavailableDetail);
  } finally {
    res.off("close", onClose);
    if (stream && !stream.destroyed) stream.destroy();
  }
}
