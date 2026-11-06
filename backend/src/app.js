import express from "express";
import { HttpError } from "./http/http-error.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requestContext } from "./middleware/request-context.js";
import { establishmentsRouter } from "./modules/establishments/establishments.routes.js";

const app = express();

app.use(requestContext);
app.use(express.json());

app.get("/api/v1/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/v1/establishments", establishmentsRouter);

app.use((_req, _res, next) => {
  next(new HttpError(404, "No se ha encontrado el recurso solicitado."));
});

app.use(errorHandler);

export default app;
