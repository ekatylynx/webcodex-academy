import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: 'http://localhost:5000',
  basePath: "/api/auth",
  fetchOptions: {
    credentials: "include",
  },
});
