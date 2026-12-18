// scripts/convert-to-aac.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

const SOUNDS_DIR = path.resolve('assets/sounds');
const ENGINE_FILE = path.resolve('src/audio/mixerEngine.ts');

if (!ffmpegPath) {
  console.error('ffmpeg-static binary not found.');
  process.exit(1);
}

const wavFiles = fs.readdirSync(SOUNDS_DIR).filter((f) => f.endsWith('.wav'));

if (wavFiles.length === 0) {
  console.log('No .wav files found in assets/sounds/');
  process.exit(0);
}

let totalBefore = 0;
let totalAfter = 0;

for (const file of wavFiles) {
  const inPath = path.join(SOUNDS_DIR, file);
  const outName = file.replace(/\.wav$/i, '.m4a');
  const outPath = path.join(SOUNDS_DIR, outName);

  const beforeBytes = fs.statSync(inPath).size;
  totalBefore += beforeBytes;

  execFileSync(
    ffmpegPath,
    [
      '-y',
      '-i', inPath,
      '-c:a', 'aac',
      '-b:a', '64k',
      '-ac', '1',
      '-ar', '22050',
      '-movflags', '+faststart',
      outPath,
    ],
    { stdio: 'ignore' }
  );

  const afterBytes = fs.statSync(outPath).size;
  if (afterBytes > 0) {
    totalAfter += afterBytes;
    fs.unlinkSync(inPath); // Remove original .wav after verified conversion
    console.log(
      `${file} (${(beforeBytes / 1024).toFixed(0)} KB) -> ${outName} (${(afterBytes / 1024).toFixed(0)} KB)`
    );
  }
}

// Update require() paths in src/audio/mixerEngine.ts
if (fs.existsSync(ENGINE_FILE)) {
  const code = fs.readFileSync(ENGINE_FILE, 'utf8');
  const updated = code.replace(/\.wav(['"])/g, '.m4a$1');
  fs.writeFileSync(ENGINE_FILE, updated, 'utf8');
  console.log('\nUpdated src/audio/mixerEngine.ts to load .m4a files.');
}

const mbBefore = (totalBefore / (1024 * 1024)).toFixed(2);
const mbAfter = (totalAfter / (1024 * 1024)).toFixed(2);
const savedPct = (((totalBefore - totalAfter) / totalBefore) * 100).toFixed(0);

console.log(`\nDone! ${wavFiles.length} files converted: ${mbBefore} MB -> ${mbAfter} MB (${savedPct}% smaller).`);