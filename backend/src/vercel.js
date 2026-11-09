import { createApp } from "./app.js";
import { sessionConfiguration } from "./security/session-config.js";

export default createApp({ sessionConfig: sessionConfiguration() });
