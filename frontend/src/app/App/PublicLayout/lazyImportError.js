export class LazyImportError extends Error {
  constructor(cause) {
    super("No se ha podido cargar la página", { cause });
  }
}

