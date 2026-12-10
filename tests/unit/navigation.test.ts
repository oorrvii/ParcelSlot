import { describe, expect, it } from "vitest";
import { isActive, NAV_ITEMS, profileHrefForRole, sectionTitle } from "@/lib/navigation";

describe("isActive", () => {
  it("matches the root item exactly", () => {
    expect(isActive("/resident", "/resident", "/resident")).toBe(true);
    expect(isActive("/resident/parcels", "/resident", "/resident")).toBe(false);
  });

  it("matches other items and their sub-paths", () => {
    expect(isActive("/resident/parcels", "/resident/parcels", "/resident")).toBe(true);
    expect(isActive("/resident/parcels/abc", "/resident/parcels", "/resident")).toBe(true);
    expect(isActive("/resident/parcels-old", "/resident/parcels", "/resident")).toBe(false);
  });
});

describe("sectionTitle", () => {
  const items = NAV_ITEMS.SOCIETY_ADMIN;
  it("finds the matching nav label", () => {
    expect(sectionTitle("/admin", items, "/admin", "/admin/profile")).toBe("Overview");
    expect(sectionTitle("/admin/schedule", items, "/admin", "/admin/profile")).toBe("Schedule");
  });
  it("labels the profile page", () => {
    expect(sectionTitle("/admin/profile", items, "/admin", "/admin/profile")).toBe("Profile");
  });
});

describe("navigation config", () => {
  it("every role has a profile route and unique hrefs", () => {
    for (const role of Object.keys(NAV_ITEMS) as Array<keyof typeof NAV_ITEMS>) {
      const hrefs = NAV_ITEMS[role].map((i) => i.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
      expect(profileHrefForRole(role).endsWith("/profile")).toBe(true);
    }
  });
});
