import { z } from "zod";

import { CANDIDATE_POSITIONS } from "../entities/Candidate";

export const isValidHttpsImageUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const httpsImageUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((val) => isValidHttpsImageUrl(val), {
    message: "Image URL must be a valid https:// URL"
  });

export const createCandidateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, "Candidate name must contain at least 3 characters")
    .max(100),

  position: z.enum(CANDIDATE_POSITIONS),

  manifesto: z.string().max(5000).nullable().optional(),

  imageUrl: httpsImageUrlSchema.nullable().optional()
});

export const updateCandidateSchema = z
  .object({
    fullName: z.string().trim().min(3).max(100).optional(),

    position: z.enum(CANDIDATE_POSITIONS).optional(),

    manifesto: z.string().max(5000).nullable().optional(),

    imageUrl: httpsImageUrlSchema.nullable().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required"
  });
