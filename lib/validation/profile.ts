import { z } from "zod";

/** Surname for the selfie check only: sent to Smile ID, never stored. */
export const surnameSchema = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(/^\p{L}+(?:[ '’-]\p{L}+)*$/u);
