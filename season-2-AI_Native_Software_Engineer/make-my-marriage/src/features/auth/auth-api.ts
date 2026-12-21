import { configureStore } from "@reduxjs/toolkit";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type { PublicUser, SignupInput, LoginInput } from "@/lib/contracts/auth";

export const authApi = createApi({
  reducerPath: "authApi",
  baseQuery: fetchBaseQuery({
    baseUrl: "/api/v1/auth/",
    credentials: "same-origin",
  }),
  endpoints: (build) => ({
    login: build.mutation<{ success: true; data: PublicUser }, LoginInput>({
      query: (body) => ({ url: "login", method: "POST", body }),
    }),
    signup: build.mutation<
      { success: true; data: PublicUser },
      SignupInput & { invitationToken?: string }
    >({
      query: (body) => ({ url: "signup", method: "POST", body }),
    }),
  }),
});

// Scope the store to the form. Never expose credential-bearing actions to DevTools.
export function createAuthStore() {
  return configureStore({
    reducer: { [authApi.reducerPath]: authApi.reducer },
    middleware: (getDefault) => getDefault().concat(authApi.middleware),
    devTools: false,
  });
}
