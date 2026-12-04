// Allow-list of supported sites. This also protects the server from SSRF,
// because yt-dlp will otherwise try to fetch ANY url it is given.
const PLATFORMS = {
  YouTube: ["youtube.com", "youtu.be"],
  Instagram: ["instagram.com"],
  TikTok: ["tiktok.com"],
  Snapchat: ["snapchat.com"],
  Facebook: ["facebook.com", "fb.watch"],
  "Twitter/X": ["twitter.com", "x.com"],
  Pinterest: ["pinterest.com", "pin.it"],
  Reddit: ["reddit.com", "redd.it"],
};

export function detectPlatform(input) {
  try {
    const u = new URL(input);
    if (!["http:", "https:"].includes(u.protocol)) return null;
    const host = u.hostname.toLowerCase();
    for (const [name, domains] of Object.entries(PLATFORMS)) {
      if (domains.some((d) => host === d || host.endsWith("." + d))) return name;
    }
  } catch {
    /* invalid url */
  }
  return null;
}
