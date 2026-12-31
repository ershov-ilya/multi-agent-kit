#!/usr/bin/env node
// Prepares a clip for a page: H.264, yuv420p, faststart, a JPEG poster. Needs ffmpeg and ffprobe.
// node prepare-video.mjs input.mp4 folder name-v1 [--width 720] [--crf 26] [--poster 3] [--audio] [--copy]
//   --poster  second of the poster frame     --audio  keep the sound
//   --copy    do not re-encode, only move moov to the start (the file is H.264 yuv420p already)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(`--${n}`); return i < 0 ? false : (args.splice(i, 1), true); };
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  if (i < 0) return d;
  const v = Number(args.splice(i, 2)[1]);
  if (!Number.isFinite(v) || v < 0) fail(`--${n}: a number is needed`);
  return v;
};
function fail(text) { console.error(text); process.exit(1); }

const audio = flag('audio');
const copy = flag('copy');
const width = opt('width', 720);
const crf = opt('crf', 26);
const at = opt('poster', 3);
const [input, dir, name] = args;
if (args.length !== 3) fail('node prepare-video.mjs input.mp4 folder name-v1 [--width 720] [--crf 26] [--poster 3] [--audio] [--copy]');
if (!/^[a-z0-9][a-z0-9-]*-v\d+$/.test(name)) fail('The name is lowercase Latin with a version at the end, for example demo-search-v1: a file on a CDN is never overwritten.');

const mp4 = path.join(dir, `${name}.mp4`);
const jpg = path.join(dir, `${name}.jpg`);
for (const f of [mp4, jpg]) if (existsSync(f)) fail(`${f} already exists: take the next version.`);
mkdirSync(dir, { recursive: true });

const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-n', ...a], { stdio: 'inherit' });
const probe = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f], { encoding: 'utf8' }));

const sound = audio ? (copy ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '128k']) : ['-an'];
const picture = copy
  ? ['-c:v', 'copy']
  : ['-vf', `scale='trunc(min(${width},iw)/2)*2':-2`, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p'];
ff('-i', input, '-map', '0:v:0', '-map', '0:a:0?', ...picture, ...sound, '-map_metadata', '-1', '-movflags', '+faststart', mp4);

const info = probe(mp4);
const v = info.streams.find((s) => s.codec_type === 'video');
const seconds = Number(info.format.duration);
if (at >= seconds) fail(`The clip is ${seconds.toFixed(1)} s long, there is no frame at ${at} s.`);
if (v.codec_name !== 'h264' || v.pix_fmt !== 'yuv420p') console.error(`Warning: ${v.codec_name} ${v.pix_fmt} does not play everywhere, run without --copy.`);
ff('-ss', String(at), '-i', mp4, '-frames:v', '1', '-q:v', '4', jpg);

const kb = (f) => `${Math.round(statSync(f).size / 1024)} KB`;
console.log(`${mp4}: ${v.width}×${v.height}, ${seconds.toFixed(1)} s, ${kb(mp4)}\n${jpg}: ${kb(jpg)}\nFor the markup: width="${v.width}" height="${v.height}"`);
