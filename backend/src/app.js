import { adminDashboardRouter } from "./modules/dashboards/dashboards.routes.js";
import express from "express";
import { HttpError } from "./http/http-error.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requestContext } from "./middleware/request-context.js";
import { establishmentsRouter, adminEstablishmentsRouter, adminServiceTypesRouter } from "./modules/establishments/establishments.routes.js";
import { routesRouter, adminRoutesRouter } from "./modules/routes/routes.routes.js";
import { activitiesRouter, eventsRouter, organizedRidesRouter } from "./modules/activities/activities.routes.js";
import { merchandiseRouter, adminMerchandiseRouter } from "./modules/merchandise/merchandise.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { usersRouter, adminUsersRouter } from "./modules/users/users.routes.js";
import { creditsRouter, membershipCreditsCronRouter } from "./modules/credits/credits.routes.js";
import { membershipPlansRouter, membershipsRouter, membershipRequestsRouter, adminMembershipRequestsRouter } from "./modules/memberships/memberships.routes.js";
import { parkingReservationsRouter, eventReservationsRouter, rideReservationsRouter, ownReservationsRouter } from "./modules/reservations/reservations.routes.js";
import { pool } from "./db/pool.js";
import { sessionBoundary } from "./security/sessions.js";
import { createRequestLimiter } from "./security/request-limits.js";
import { requestLimitRepository } from "./security/request-limits.repository.js";
import { accountRequestLimits, accountRequestLimitErrors } from "./middleware/account-request-limits.js";
import { vercelBoundary } from "./security/vercel-boundary.js";
import { filesRouter } from "./modules/files/files.routes.js";
import { imageContentRouter } from "./modules/files/image-content.routes.js";
import { routeGpxRouter } from "./modules/routes/route-gpx.routes.js";
import { routeGpxDownloadRouter } from "./modules/routes/route-gpx-download.routes.js";
import { eventGalleryRouter, rideGalleryRouter, establishmentGalleryRouter, routeGalleryRouter, merchandiseGalleryRouter } from "./modules/files/event-gallery.routes.js";
import { auditRouter } from "./modules/audit/audit.routes.js";

export function createApp({ sessionConfig, sessionPool = pool, sessionStore, requestLimiter = createRequestLimiter(requestLimitRepository(sessionPool)), vercelEnvironment, fileStorage, fileProofSecret } = {}) {
  const app = express();
  if (sessionConfig?.trustProxy) app.set('trust proxy', sessionConfig.trustProxy);

  app.use(requestContext);
  if (vercelEnvironment !== undefined) app.use(vercelBoundary(vercelEnvironment));
  app.use("/api/internal/cron", membershipCreditsCronRouter);
  app.use(accountRequestLimits(requestLimiter));
  app.use(sessionBoundary({ config: sessionConfig, pool: sessionPool, store: sessionStore }));
  app.use("/api/v1/users", usersRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/admin/users", adminUsersRouter);
  app.use("/api/v1/admin/operation-records", auditRouter);
  app.use("/api/v1/admin/dashboard", adminDashboardRouter);
  app.use("/api/v1/admin/establishments", adminEstablishmentsRouter);
  app.use("/api/v1/admin/service-types", adminServiceTypesRouter);
  app.use("/api/v1/credits", creditsRouter);
  app.use("/api/v1/membership-plans", membershipPlansRouter);
  app.use("/api/v1/memberships", membershipsRouter);
  app.use("/api/v1/membership-requests", membershipRequestsRouter);
  app.use("/api/v1/admin/membership-requests", adminMembershipRequestsRouter);
  app.use("/api/v1", routeGpxDownloadRouter({ storage: fileStorage }));
  // Writing routers apply their own JSON contract before the generic fallback parser.
  app.use("/api/v1/establishments", establishmentGalleryRouter({ proofSecret: fileProofSecret }));
  app.use("/api/v1/establishments", establishmentsRouter);
  app.use("/api/v1/routes", routeGalleryRouter({ proofSecret: fileProofSecret }));
  app.use("/api/v1/routes", routeGpxRouter({ proofSecret: fileProofSecret }));
  app.use("/api/v1/routes", routesRouter);
  app.use("/api/v1/admin/routes", adminRoutesRouter);
  app.use("/api/v1/activities", activitiesRouter);
  app.use("/api/v1/events", eventReservationsRouter);
  app.use("/api/v1/events", eventGalleryRouter({ proofSecret: fileProofSecret }));
  app.use("/api/v1/events", eventsRouter);
  app.use("/api/v1/organized-rides", rideReservationsRouter);
  app.use("/api/v1/organized-rides", rideGalleryRouter({ proofSecret: fileProofSecret }));
  app.use("/api/v1/organized-rides", organizedRidesRouter);
  app.use("/api/v1/merchandise", merchandiseRouter);
  app.use("/api/v1/admin/merchandise", merchandiseGalleryRouter({ proofSecret: fileProofSecret }));
  app.use("/api/v1/admin/merchandise", adminMerchandiseRouter);
  app.use("/api/v1/parking-blocks", parkingReservationsRouter);
  app.use("/api/v1/me/reservations", ownReservationsRouter);
  app.use("/api/v1/files", filesRouter({ storage: fileStorage, proofSecret: fileProofSecret, sessionSecret: sessionConfig?.secret }));
  app.use("/api/v1/images", imageContentRouter({ storage: fileStorage }));
  app.use(express.json());

  app.get("/api/v1/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.use((_req, _res, next) => {
    next(new HttpError(404, "No se ha encontrado el recurso solicitado."));
  });

  app.use(accountRequestLimitErrors);
  app.use(errorHandler);
  return app;
}

export default createApp();
