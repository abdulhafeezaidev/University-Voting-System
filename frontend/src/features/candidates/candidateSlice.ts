
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api from "../../services/api";

export interface Candidate {
  id: string;
  fullName: string;
  manifesto: string;
  electionId: string;
}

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
>(
  "candidates/fetchCandidates",
  async (electionId, { rejectWithValue }) => {
    try {
      const response = await api.get(
        `/candidates?electionId=${encodeURIComponent(electionId)}`
      );

      const data = response.data?.data;

      if (!Array.isArray(data)) {
        return rejectWithValue("Invalid candidate data received.");
      }

      return data;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message ||
        "Unable to load candidates."
      );
    }
  }
);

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
        state.error =
          action.payload || "Something went wrong.";
      });
  },
});

export const { clearCandidates } = candidateSlice.actions;

export default candidateSlice.reducer;
