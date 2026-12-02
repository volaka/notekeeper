import { describe, expect, it } from "vitest";
import { isPublicHost } from "./pageTitle";

describe("isPublicHost", () => {
  it("accepts public web addresses", () => {
    expect(isPublicHost("https://auth0.com/docs")).toBe(true);
    expect(isPublicHost("http://8.8.8.8/")).toBe(true);
    expect(isPublicHost("https://172.32.0.1/")).toBe(true);
  });

  it("rejects local and private addresses", () => {
    for (const url of [
      "http://localhost:3000",
      "http://app.localhost/",
      "http://127.0.0.1/",
      "http://10.0.0.5/",
      "http://192.168.1.1/admin",
      "http://172.16.0.1/",
      "http://169.254.169.254/latest/meta-data",
      "http://100.64.0.1/",
      "http://[::1]/",
      "http://nas/",
      "http://printer.local/",
      "not a url",
    ]) {
      expect(isPublicHost(url), url).toBe(false);
    }
  });
});
