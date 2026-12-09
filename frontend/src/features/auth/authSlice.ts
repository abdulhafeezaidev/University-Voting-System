
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "voter";
  rollNumber?: string | null;
  className?: string | null;
  section?: string | null;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

const savedToken = localStorage.getItem("token");
const savedUser = localStorage.getItem("user");

let initialUser: User | null = null;

try {
  initialUser = savedUser
    ? (JSON.parse(savedUser) as User)
    : null;
} catch {
  localStorage.removeItem("user");
}

const initialState: AuthState = {
  user: initialUser,
  token: savedToken,
  isAuthenticated: Boolean(savedToken && initialUser),
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{ user: User; token: string }>
    ) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.isAuthenticated = true;

      localStorage.setItem("token", action.payload.token);
      localStorage.setItem(
        "user",
        JSON.stringify(action.payload.user)
      );
    },

    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;

      localStorage.removeItem("token");
      localStorage.removeItem("user");
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;

export default authSlice.reducer;
