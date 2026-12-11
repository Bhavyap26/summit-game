// Zips dist-portal/ into summit-portal.zip with zero dependencies
// (uses the system `zip` on macOS/Linux or PowerShell on Windows).
import { execSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve('summit-portal.zip');
if (!existsSync('dist-portal')) throw new Error('dist-portal/ missing — run build:portal first');
if (existsSync(out)) rmSync(out);
if (process.platform === 'win32') {
  execSync(`powershell Compress-Archive -Path dist-portal\\* -DestinationPath "${out}"`, { stdio: 'inherit' });
} else {
  execSync(`cd dist-portal && zip -qr "${out}" .`, { stdio: 'inherit' });
}
console.log(`✔ Created ${out} — upload this to CrazyGames / Poki.`);
