import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import api, { getErrorMessage } from "../../services/api";
import type { Candidate } from "../../types/api";

export type { Candidate };

interface CandidateState {
  candidates: Candidate[];
  loading: boolean;
  error: string | null;
}

const initialState: CandidateState = {
  candidates: [],
  loading: false,
  error: null,
};

export const fetchCandidates = createAsyncThunk<
  Candidate[],
  string,
  { rejectValue: string }
>("candidates/fetchCandidates", async (electionId, { rejectWithValue }) => {
  try {
    const response = await api.get<{ data?: Candidate[] }>(
      `/candidates/election/${encodeURIComponent(electionId)}`
    );
    const data = response.data?.data;

    if (!Array.isArray(data)) {
      return rejectWithValue("Invalid candidate data received.");
    }

    return data;
  } catch (error: unknown) {
    return rejectWithValue(getErrorMessage(error, "Unable to load candidates."));
  }
});

const candidateSlice = createSlice({
  name: "candidates",
  initialState,
  reducers: {
    clearCandidates: (state) => {
      state.candidates = [];
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCandidates.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCandidates.fulfilled, (state, action) => {
        state.loading = false;
        state.candidates = action.payload;
      })
      .addCase(fetchCandidates.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong.";
      });
  },
});

export const { clearCandidates } = candidateSlice.actions;

export default candidateSlice.reducer;
