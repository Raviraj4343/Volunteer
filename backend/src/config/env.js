/**
 * config/env.js — loads .env and validates it ONCE at startup.
 *
 * Connects to: almost every file imports { env } from here instead of
 * reading process.env directly. If a variable is missing, the app crashes
 * immediately with a clear message instead of failing mysteriously later.
 */
import "dotenv/config";
import { z } from "zod";

const requiredString = z.string().trim().min(1);
// Env vars are always strings: coerce turns "5000" into 5000.
const positiveInt = z.coerce.number().int().positive();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  // No default on purpose: the server must refuse to start without a PORT.
  PORT: positiveInt.max(65535),
  // "http://a.com, http://b.com" → ["http://a.com", "http://b.com"]
  CLIENT_URLS: requiredString.transform((s) => s.split(",").map((url) => url.trim())),

  // Not z.url(): it rejects valid MongoDB strings that list several hosts.
  MONGODB_URI: requiredString.regex(/^mongodb(\+srv)?:\/\//, "Must start with mongodb:// or mongodb+srv://"),

  CLERK_PUBLISHABLE_KEY: requiredString,
  CLERK_SECRET_KEY: requiredString,
  CLERK_WEBHOOK_SIGNING_SECRET: requiredString,

  CLOUDINARY_CLOUD_NAME: requiredString,
  CLOUDINARY_API_KEY: requiredString,
  CLOUDINARY_API_SECRET: requiredString,

  RATE_LIMIT_WINDOW_MS: positiveInt,
  RATE_LIMIT_MAX: positiveInt,
})
  // Production-only safety checks: settings that are fine locally but dangerous when deployed.
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    for (const url of env.CLIENT_URLS) {
      if (!/^https:\/\//.test(url) || /localhost|127\.0\.0\.1/.test(url)) {
        ctx.addIssue({
          code: "custom",
          path: ["CLIENT_URLS"],
          message: `"${url}" — in production every frontend URL must be https:// and not localhost`,
        });
      }
    }
    // Real secrets look like "whsec_" + ~32 random characters.
    const secret = env.CLERK_WEBHOOK_SIGNING_SECRET;
    if (!secret.startsWith("whsec_") || secret.length < 30 || /xxx/i.test(secret)) {
      ctx.addIssue({
        code: "custom",
        path: ["CLERK_WEBHOOK_SIGNING_SECRET"],
        message: "Still a placeholder. Copy the Signing Secret of your production webhook endpoint in Clerk.",
      });
    }
    if (env.CLERK_PUBLISHABLE_KEY.startsWith("pk_test_") || env.CLERK_SECRET_KEY.startsWith("sk_test_")) {
      console.warn("⚠ Using Clerk development keys (pk_test_/sk_test_) in production. Fine for a demo; switch to a production instance for real users.");
    }
  });

function loadEnv() {
  // safeParse never throws: it returns { success, data } or { success, error }.
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error("Invalid environment variables (check backend/.env):");
    for (const issue of result.error.issues) {
      const name = issue.path.join(".");
      // An unset variable would otherwise read "expected number, received NaN".
      const problem = process.env[name] ? issue.message : "Missing or empty";
      console.error(`  ${name}: ${problem}`);
    }
    process.exit(1);
  }

  return result.data;
}

export const env = loadEnv();
export const isProduction = env.NODE_ENV === "production";
