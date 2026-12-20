// scripts/pan-asmr-stereo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

const SOUNDS_DIR = path.resolve('assets', 'sounds');
const BACKUP_DIR = path.join(SOUNDS_DIR, '_unpanned_backup');
const REVERT = process.argv.includes('--revert');

// Tracks to receive gentle ear-to-ear stereo movement (target sweep period ~8–11s)
const PAN_TARGETS = [
  { id: 'asmr_ear_licking', sweepSec: 8, depth: 0.78 },
  { id: 'asmr_slow_licking', sweepSec: 11, depth: 0.8 },
  { id: 'asmr_kisses', sweepSec: 9, depth: 0.75 },
  { id: 'asmr_wet_kisses', sweepSec: 10, depth: 0.78 },
  { id: 'asmr_cheek_kisses', sweepSec: 8, depth: 0.72 },
  { id: 'asmr_mouth_sounds', sweepSec: 9, depth: 0.72 },
  { id: 'asmr_wet_mouth', sweepSec: 10, depth: 0.74 },
  { id: 'asmr_tongue_click', sweepSec: 7.5, depth: 0.72 },
  { id: 'asmr_lip_smack', sweepSec: 8.5, depth: 0.7 },
  { id: 'asmr_ear_blowing', sweepSec: 10, depth: 0.82 },
  { id: 'asmr_inaudible_whisper', sweepSec: 11, depth: 0.76 },
  { id: 'asmr_soft_breathing', sweepSec: 12, depth: 0.65 },
  { id: 'asmr_brushing', sweepSec: 9, depth: 0.76 },
  { id: 'asmr_ear_massage', sweepSec: 10, depth: 0.76 },
];

function getDurationSec(filePath) {
  const res = spawnSync(ffmpegPath, ['-i', filePath], { encoding: 'utf8' });
  const text = `${res.stderr || ''}\n${res.stdout || ''}`;
  const m = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return 16;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

if (REVERT) {
  if (!fs.existsSync(BACKUP_DIR)) {
    console.log('No backup folder found at assets/sounds/_unpanned_backup.');
    process.exit(0);
  }
  for (const { id } of PAN_TARGETS) {
    const bak = path.join(BACKUP_DIR, `${id}.m4a`);
    const dest = path.join(SOUNDS_DIR, `${id}.m4a`);
    if (fs.existsSync(bak)) {
      fs.copyFileSync(bak, dest);
      console.log(`[REVERTED] ${id}.m4a`);
    }
  }
  console.log('\nRestored all originals. Run: pnpm expo start --dev-client -c');
  process.exit(0);
}

fs.mkdirSync(BACKUP_DIR, { recursive: true });
console.log('Baking loop-locked ear-to-ear stereo panning into ASMR tracks...\n');

for (const { id, sweepSec, depth } of PAN_TARGETS) {
  const dest = path.join(SOUNDS_DIR, `${id}.m4a`);
  const bak = path.join(BACKUP_DIR, `${id}.m4a`);

  if (!fs.existsSync(dest)) {
    console.warn(`[SKIP] ${id}.m4a not found`);
    continue;
  }

  // Always read from the clean unpanned backup so re-runs never double-process
  if (!fs.existsSync(bak)) {
    fs.copyFileSync(dest, bak);
  }

  const dur = getDurationSec(bak);
  const cycles = Math.max(1, Math.round(dur / sweepSec));
  const hz = (cycles / dur).toFixed(5);
  const tmpOut = path.join(SOUNDS_DIR, `${id}.pan.tmp.m4a`);

  // Force stereo, apply 180-deg out-of-phase sine amplitude modulation for smooth L<->R movement
  const filter = [
    'aformat=channel_layouts=stereo',
    `apulsator=mode=sine:hz=${hz}:amount=${depth}:offset_l=0:offset_r=0.5`,
    'loudnorm=I=-18:TP=-2:LRA=11',
  ].join(',');

  execFileSync(
    ffmpegPath,
    [
      '-y',
      '-i', bak,
      '-af', filter,
      '-ac', '2',
      '-ar', '44100',
      '-c:a', 'aac',
      '-b:a', '112k',
      '-movflags', '+faststart',
      tmpOut,
    ],
    { stdio: 'ignore' }
  );

  fs.renameSync(tmpOut, dest);
  const kb = Math.round(fs.statSync(dest).size / 1024);
  console.log(
    `[OK] ${id}.m4a (${kb} KB) — ${dur.toFixed(1)}s, ${cycles} full L↔R sweep(s) @ ${hz} Hz`
  );
}

console.log('\nDone! Move or delete assets/sounds/_unpanned_backup/ before your next release build.');
console.log('To revert any time: node scripts/pan-asmr-stereo.mjs --revert');