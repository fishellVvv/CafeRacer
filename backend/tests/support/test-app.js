import { createApp } from "../../src/app.js";
import { memoryRequestLimits } from "./request-limits.js";

export function createTestApp(options = {}) {
  return createApp({ requestLimiter: memoryRequestLimits(), ...options });
}
