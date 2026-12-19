import { z } from "zod";

const password = z
  .string()
  .refine(
    (value) => Array.from(value).length <= 128,
    "Your password must be 128 characters or fewer.",
  );

export const signupSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, "Enter your full name.")
    .max(120, "Use at most 120 characters."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Use at most 254 characters.")
    .pipe(z.email("Enter a valid email address.")),
  password: password.refine(
    (value) => Array.from(value).length >= 15,
    "Use at least 15 characters for your password.",
  ),
});
export const loginSchema = signupSchema.pick({ email: true }).extend({
  password: password.min(1, "Enter your password."),
});
export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type PublicUser = {
  id: string;
  name: string;
  email: string;
  weddingId: string | null;
  role: "ADMIN" | "MANAGER" | null;
};
