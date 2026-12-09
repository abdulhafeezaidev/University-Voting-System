import { z } from "zod";

import { CANDIDATE_POSITIONS } from "../../candidates/entities/Candidate";

export const castVoteSchema = z.object({
  electionId: z.uuid(),
  selections: z
    .array(
      z.object({
        position: z.enum(CANDIDATE_POSITIONS),
        candidateId: z.uuid()
      })
    )
    .length(
      CANDIDATE_POSITIONS.length,
      "A vote is required for every position"
    )
});