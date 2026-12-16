import { betterAuth } from "better-auth";
import Database from "better-sqlite3";

const ALLOWED_DOMAIN = "@unomedia.vn";

const db = new Database("./data/auth.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS user (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    emailVerified INTEGER,
    image TEXT,
    createdAt INTEGER,
    updatedAt INTEGER
  );
  CREATE TABLE IF NOT EXISTS session (
    id TEXT PRIMARY KEY,
    expiresAt INTEGER,
    token TEXT UNIQUE,
    createdAt INTEGER,
    updatedAt INTEGER,
    ipAddress TEXT,
    userAgent TEXT,
    userId TEXT REFERENCES user(id)
  );
  CREATE TABLE IF NOT EXISTS account (
    id TEXT PRIMARY KEY,
    accountId TEXT,
    providerId TEXT,
    userId TEXT REFERENCES user(id),
    accessToken TEXT,
    refreshToken TEXT,
    idToken TEXT,
    accessTokenExpiresAt INTEGER,
    refreshTokenExpiresAt INTEGER,
    scope TEXT,
    password TEXT,
    createdAt INTEGER,
    updatedAt INTEGER
  );
  CREATE TABLE IF NOT EXISTS verification (
    id TEXT PRIMARY KEY,
    identifier TEXT,
    value TEXT,
    expiresAt INTEGER,
    createdAt INTEGER,
    updatedAt INTEGER
  );
`);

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
