import { Router } from "express";
import fs from "fs";
import path from "path";
import Download from "../models/Download.js";
import { optionalAuth } from "../middleware/auth.js";
import { detectPlatform } from "../utils/platforms.js";
import { getInfo, downloadToFile } from "../utils/ytdlp.js";

const router = Router();
router.use(optionalAuth);

let active = 0;
const MAX = Number(process.env.MAX_CONCURRENT_DOWNLOADS || 3);

function logYtDlpFailure(operation, error) {
  const detail = error?.stderr?.trim() || error?.message || String(error);
  console.error(`[yt-dlp] ${operation} failed: ${detail}`);
}

// 1) Video details
router.post("/info", async (req, res) => {
  const { url } = req.body || {};
  const platform = detectPlatform(url);
  if (!platform) return res.status(400).json({ error: "This link is not from a supported site." });
  try {
    const info = await getInfo(url);
    res.json({ ...info, platform });
  } catch (error) {
    logYtDlpFailure("video info", error);
    res.status(422).json({
      error: "Couldn't read this video. It may be private, removed, or blocked from the deployed server. Check the API logs for details.",
    });
  }
});

// 2) Download file
router.get("/download", async (req, res) => {
  const { url, type = "video", quality, title = "video" } = req.query;
  if (!detectPlatform(url)) return res.status(400).json({ error: "Unsupported or invalid link." });
  if (!["video", "audio"].includes(type)) return res.status(400).json({ error: "Invalid type." });
  if (active >= MAX) return res.status(429).json({ error: "Server is busy. Try again in a moment." });

  active++;
  let file;
  try {
    file = await downloadToFile(url, { type, quality });
  } catch (error) {
    logYtDlpFailure("video download", error);
    return res.status(422).json({
      error: "Download failed. The video may be unavailable or blocked from the deployed server. Check the API logs for details.",
    });
  } finally {
    active--;
  }

  const ext = path.extname(file).slice(1) || (type === "audio" ? "mp3" : "mp4");
  const safe = String(title).replace(/[^\w\s-]/g, "").trim().slice(0, 80) || "video";
  res.download(file, `${safe}.${ext}`, () => fs.unlink(file, () => {}));
});

// 3) History (per logged-in user, or per browser for guests)
const owner = (req) => (req.userId ? { user: req.userId } : req.clientId ? { clientId: req.clientId } : null);

router.post("/history", async (req, res) => {
  const who = owner(req);
  if (!who) return res.status(400).json({ error: "No identity." });
  const { url, title, platform, thumbnail, format, quality } = req.body || {};
  if (!detectPlatform(url)) return res.status(400).json({ error: "Invalid url." });
  const doc = await Download.create({ ...who, url, title, platform, thumbnail, format, quality });
  res.status(201).json(doc);
});

router.get("/history", async (req, res) => {
  const who = owner(req);
  if (!who) return res.json([]);
  res.json(await Download.find(who).sort({ createdAt: -1 }).limit(50));
});

router.delete("/history/:id", async (req, res) => {
  const who = owner(req);
  if (!who) return res.status(400).end();
  await Download.deleteOne({ _id: req.params.id, ...who });
  res.json({ ok: true });
});

router.delete("/history", async (req, res) => {
  const who = owner(req);
  if (!who) return res.status(400).end();
  await Download.deleteMany(who);
  res.json({ ok: true });
});

// 4) Public stats
router.get("/stats", async (_req, res) => {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [total, byPlatform, daily] = await Promise.all([
    Download.countDocuments(),
    Download.aggregate([
      { $group: { _id: "$platform", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Download.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  res.json({
    total,
    byPlatform: byPlatform.map((p) => ({ platform: p._id || "Other", count: p.count })),
    daily: daily.map((d) => ({ date: d._id, count: d.count })),
  });
});

export default router;
