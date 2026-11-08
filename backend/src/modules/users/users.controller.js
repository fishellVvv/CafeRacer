import { HttpError } from "../../http/http-error.js";
import { registerUser, DuplicateEmailError } from "./users.service.js";
import { validateRegistration, validateRegistrationQuery } from "./users.validation.js";

export async function createUser(req, res) {
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  validateRegistrationQuery(req);
  const data = validateRegistration(req.body);
  let id;
  try {
    id = await registerUser(data);
  } catch (error) {
    if (error instanceof DuplicateEmailError) {
      throw new HttpError(409, "Ya existe una cuenta con ese correo electrónico.");
    }
    throw error;
  }
  // Registration never authenticates the anonymous CSRF session.
  res.status(201).json({ id });
}
