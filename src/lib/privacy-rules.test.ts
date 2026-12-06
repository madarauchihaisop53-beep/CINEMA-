import { describe, expect, it } from "vitest";
import {
  classifyExternalUrl,
  isSameSite,
  isThirdPartyHost,
  isTrackerHost,
} from "./privacy-rules";

describe("privacy-rules", () => {
  it("matches tracker hosts exactly and by sub-domain", () => {
    expect(isTrackerHost("google-analytics.com")).toBe(true);
    expect(isTrackerHost("www.google-analytics.com")).toBe(true);
    expect(isTrackerHost("stats.googletagmanager.com")).toBe(true);
    expect(isTrackerHost("google-analytics.com.evil.example")).toBe(false);
    expect(isTrackerHost("nxsha.space")).toBe(false);
    expect(isTrackerHost("api.themoviedb.org")).toBe(false);
    expect(isTrackerHost("image.tmdb.org")).toBe(false);
    expect(isTrackerHost("localhost")).toBe(false);
  });

  it("classifies third-party hosts", () => {
    expect(isThirdPartyHost("doubleclick.net", "cinema-plus-watch.vercel.app")).toBe(true);
    expect(isThirdPartyHost("cinema-plus-watch.vercel.app", "cinema-plus-watch.vercel.app")).toBe(false);
    expect(isSameSite("www.example.com", "example.com")).toBe(true);
    expect(isSameSite("a.b.example.com", "c.example.com")).toBe(true);
    expect(isSameSite("example.com", "example.org")).toBe(false);
  });

  it("flags suspicious destinations", () => {
    const self = "https://cinema-plus-watch.vercel.app";
    expect(classifyExternalUrl("https://nxsha.space/embed/movie/550", self).safe).toBe(true);
    expect(classifyExternalUrl("https://www.themoviedb.org/movie/550", self).safe).toBe(true);
    // non-https
    expect(classifyExternalUrl("http://example.com", self).safe).toBe(false);
    // javascript: scheme
    expect(classifyExternalUrl("javascript:alert(1)", self).safe).toBe(false);
    // userinfo trick
    expect(classifyExternalUrl("https://vercel.com@evil.example/", self).safe).toBe(false);
    // punycode bait
    expect(classifyExternalUrl("https://xn--ggle-0qaa.com/", self).safe).toBe(false);
    // IP literal
    expect(classifyExternalUrl("https://192.168.0.10/login", self).safe).toBe(false);
    // phishing keyword pattern
    expect(classifyExternalUrl("https://claim-prize-now.example", self).safe).toBe(false);
  });

  it("allows localhost over http", () => {
    const self = "http://localhost:3000";
    expect(classifyExternalUrl("http://localhost:3000/movie/550", self).safe).toBe(true);
  });
});
