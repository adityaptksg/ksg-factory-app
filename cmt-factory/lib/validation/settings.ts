import { z } from "zod";
import { ROLES } from "@/lib/db/schema";

export const roleSchema = z.enum(ROLES, { error: "Choose a valid role." });

const password = z.string().min(8, "Password must be at least 8 characters.").max(128, "Password must be 128 characters or fewer.");

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  password,
  role: roleSchema,
});

export const resetPasswordSchema = z.object({ newPassword: password });
