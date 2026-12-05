import { describe, expect, it } from "vitest";
import { hashStaffPassword, verifyStaffPassword } from "./auth.service";

describe("staff password hashing", () => {
  it("verifies the correct password without storing it as plain text", async () => {
    const password = "correct horse battery staple";
    const encoded = await hashStaffPassword(password);

    expect(encoded).not.toContain(password);
    expect(await verifyStaffPassword(password, encoded)).toBe(true);
    expect(await verifyStaffPassword("incorrect password", encoded)).toBe(false);
  });

  it("rejects malformed stored hashes", async () => {
    expect(await verifyStaffPassword("any password", "invalid")).toBe(false);
  });
});
