// Zips dist/ (index.html at the zip root) for Cloudflare Pages "Upload assets".
// Usage: npm run package:pages   ->  summit-pages.zip
import { execSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

if (!existsSync('dist/index.html')) throw new Error('dist/index.html missing: run `npm run build` first');
const out = resolve('summit-pages.zip');
if (existsSync(out)) rmSync(out);
try {
  if (process.platform === 'win32') execSync(`powershell -NoProfile Compress-Archive -Path dist\\* -DestinationPath "${out}"`, { stdio: 'inherit' });
  else execSync(`cd dist && zip -qr "${out}" . -x ".*"`, { stdio: 'inherit' });
  console.log(`Created ${out}\nUpload it in Cloudflare: Workers & Pages -> summit-game -> Create deployment. (Or drag the dist/ folder itself.)`);
} catch {
  console.log('Could not create a zip automatically. Upload the dist/ folder itself instead (drag the folder into the Cloudflare upload box).');
}
