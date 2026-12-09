import { z } from "zod";

import { CANDIDATE_POSITIONS } from "../entities/Candidate";

export const createCandidateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, "Candidate name must contain at least 3 characters")
    .max(100),

  position: z.enum(CANDIDATE_POSITIONS),

  manifesto: z.string().max(5000).optional()
});

export const updateCandidateSchema = z
  .object({
    fullName: z.string().trim().min(3).max(100).optional(),

    position: z.enum(CANDIDATE_POSITIONS).optional(),

    manifesto: z.string().max(5000).nullable().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required"
  });