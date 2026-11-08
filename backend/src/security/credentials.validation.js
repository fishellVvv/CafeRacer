import { z } from "zod";

export const emailSchema = z.string().trim().pipe(z.email());
export const passwordSchema = z.string().superRefine((value, context) => {
  // Count Unicode code points; preserve the exact password, including whitespace.
  const length = [...value].length;
  if (length < 15 || length > 128) context.addIssue({
    code: "custom",
    params: { publicCode: length < 15 ? "too_short" : "too_long" },
    message: "La contraseña debe contener entre 15 y 128 caracteres.",
  });
});
