import { betterAuth } from "better-auth";
import Database from "better-sqlite3";

const ALLOWED_DOMAIN = "@unomedia.vn";

const db = new Database("./data/auth.db");

export const auth = betterAuth({
  database: db,
  emailAndPassword: {
    enabled: false,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
  },
  account: {
    accountLinking: {
      enabled: true,
    },
  },
  callbacks: {
    async session({ session, user }: { session: { id: string }; user: { email?: string } }) {
      if (!user.email?.endsWith(ALLOWED_DOMAIN)) {
        throw new Error("Only @unomedia.vn emails allowed");
      }
      return session;
    },
  },
});
