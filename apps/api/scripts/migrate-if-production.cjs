const { execFileSync } = require("node:child_process");

if (process.env.VERCEL_ENV === "production") {
  const prismaCli = require.resolve("prisma/build/index.js");
  execFileSync(
    process.execPath,
    [prismaCli, "migrate", "deploy", "--schema", "prisma/schema.prisma"],
    { stdio: "inherit" },
  );

  if (process.env.DEMO_CONTENT_SEED_ENABLED === "true") {
    console.log("DEMO_CONTENT_SEED_ENABLED=true; seeding clearly fictional portfolio content.");
    execFileSync(process.execPath, ["--import", "tsx", "src/seed-cafe-content.ts"], { stdio: "inherit" });
  }
} else {
  console.log("Skipping production database migrations outside Vercel production.");
}
