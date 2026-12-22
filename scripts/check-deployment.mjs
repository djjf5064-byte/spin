import { reviewSettings } from "../app/api/claims/settings.mjs";

// Only log fixed key names and validation outcomes, never environment values.
if (process.env.VERCEL_ENV === "production" || process.env.VERCEL) {
  const { issues } = reviewSettings(process.env);
  console.log(
    "[Spinly config]",
    issues.length
      ? issues.join(", ")
      : "Review settings present. Bot connection not tested.",
  );
}
