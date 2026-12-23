import { describe, expect, it } from "vitest";
import { customerRecipient } from "../../supabase/functions/_shared/customer-recipient";

const staff = { ids: new Set(["ibo-id"]), emails: new Set(["ibo@example.com"]) };

describe("customer emails never go to barbers, staff, admins or the salon", () => {
  it("sends to an online customer", () => {
    expect(customerRecipient("kunde@example.com", "kunde-id", staff)).toBe("kunde@example.com");
  });
  it("sends nothing for a booking staff placed under their own account", () => {
    expect(customerRecipient("ibo@example.com", "ibo-id", staff)).toBeNull();
  });
  it("sends nothing to a staff or salon address, whatever the booking", () => {
    expect(customerRecipient("Ibo@Example.com", "other-id", staff)).toBeNull();
    expect(customerRecipient("hello@sitdownvienna.app", "other-id", staff)).toBeNull();
  });
  it("sends nothing when there is no customer email", () => {
    expect(customerRecipient(null, "kunde-id", staff)).toBeNull();
    expect(customerRecipient("", "kunde-id", staff)).toBeNull();
  });
});
