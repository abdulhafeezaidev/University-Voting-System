
import { z } from "zod";

export const createElectionSchema = z
  .object({
    title: z.string().trim().min(3).max(150),
    description: z.string().max(2000).nullable().optional(),
    startDate: z.iso.datetime(),
    endDate: z.iso.datetime(),
    targetClass: z.string().trim().min(1).max(100).nullable().optional(),
    targetSection: z.string().trim().min(1).max(50).nullable().optional(),
  })
  .refine(
    (data) => new Date(data.endDate) > new Date(data.startDate),
    {
      message: "End date must be after start date",
      path: ["endDate"],
    }
  );

export const updateElectionSchema = z
  .object({
    title: z.string().trim().min(3).max(150).optional(),
    description: z.string().max(2000).nullable().optional(),
    startDate: z.iso.datetime().optional(),
    endDate: z.iso.datetime().optional(),
    targetClass: z.string().trim().min(1).max(100).nullable().optional(),
    targetSection: z.string().trim().min(1).max(50).nullable().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one field is required",
    }
  );
