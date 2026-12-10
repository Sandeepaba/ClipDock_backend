import { execFile } from "child_process";
import { promisify } from "util";
import os from "os";
import path from "path";
import crypto from "crypto";

const run = promisify(execFile);
const BIN = () => process.env.YTDLP_PATH || "yt-dlp";

export const QUALITIES = [2160, 1440, 1080, 720, 480, 360, 240];

export async function getInfo(url) {
  const { stdout } = await run(
    BIN(),
    ["-J", "--no-playlist", "--no-warnings", "--js-runtimes", "deno", url],
    {
      maxBuffer: 50 * 1024 * 1024,
      timeout: 60_000,
    }
  );
  const d = JSON.parse(stdout);
  const heights = (d.formats || [])
    .filter((f) => f.vcodec && f.vcodec !== "none" && f.height)
    .map((f) => f.height);
  const maxH = heights.length ? Math.max(...heights) : 0;

  return {
    title: d.title || "Untitled video",
    thumbnail: d.thumbnail || null,
    duration: d.duration || null,
    uploader: d.uploader || d.channel || null,
    qualities: QUALITIES.filter((q) => q <= maxH),
  };
}

// Downloads to a temp file (needed so video+audio can be merged by ffmpeg).
export async function downloadToFile(url, { type, quality }) {
  const id = crypto.randomUUID();
  const template = path.join(os.tmpdir(), `vd-${id}.%(ext)s`);
  const args = [
    "--no-playlist",
    "--no-warnings",
    "--js-runtimes",
    "deno",
    "--restrict-filenames",
    "-o",
    template,
    "--print",
    "after_move:filepath",
  ];

  if (type === "audio") {
    args.push("-x", "--audio-format", "mp3");
  } else {
    const q = Number(quality);
    const fmt = QUALITIES.includes(q)
      ? `bv*[height<=${q}]+ba/b[height<=${q}]/b`
      : "bv*+ba/b";
    args.push("-f", fmt, "--merge-output-format", "mp4");
  }
  args.push(url); // args array => no shell => no command injection

  const { stdout } = await run(BIN(), args, {
    timeout: 5 * 60 * 1000,
    maxBuffer: 10 * 1024 * 1024,
  });
  return stdout.trim().split("\n").pop();
}
