const { execFileSync } = require("node:child_process");

if (process.env.VERCEL_ENV === "production") {
  const prismaCli = require.resolve("prisma/build/index.js");
  execFileSync(
    process.execPath,
    [prismaCli, "migrate", "deploy", "--schema", "prisma/schema.prisma"],
    { stdio: "inherit" },
  );
} else {
  console.log("Skipping production database migrations outside Vercel production.");
}
