import { lstat, readFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { parseEnv } from 'node:util';

const root = resolve(import.meta.dirname, '..');
// Review each new path before distributing it. Never recursively include user files.
const files = [
  ".dockerignore",
  ".env.example",
  ".env.production.example",
  ".github/workflows/ci.yml",
  ".gitignore",
  "AGENTS.md",
  "CONTRIBUTING.md",
  "LICENSE",
  "README.md",
  "SECURITY.md",
  "deploy/vps/Caddyfile",
  "deploy/vps/Dockerfile",
  "deploy/vps/compose.yaml",
  "docs/deployment/cloudflare.md",
  "docs/deployment/vps.md",
  "docs/images/ai.png",
  "docs/images/answer.png",
  "docs/images/calendar.png",
  "docs/images/dark.png",
  "docs/images/favorites.png",
  "docs/images/island.png",
  "docs/images/menu.png",
  "docs/images/mobile.png",
  "docs/images/offline.png",
  "docs/images/overview-en.png",
  "docs/images/overview.png",
  "docs/images/picker.png",
  "docs/images/plan.png",
  "docs/images/pr-notice.png",
  "docs/images/progress.png",
  "docs/images/tooltip.png",
  "docs/images/weekly.png",
  "docs/requirements.md",
  "lib/api.mjs",
  "lib/backup.mjs",
  "lib/completion.mjs",
  "lib/favorites.mjs",
  "lib/mail.mjs",
  "lib/plans.mjs",
  "lib/production-config.mjs",
  "lib/storage.mjs",
  "package.json",
  "pages-entry/public/_routes.json",
  "pages-entry/public/_worker.js",
  "pages-entry/public/robots.txt",
  "pages-entry/wrangler.jsonc",
  "public/_headers",
  "public/ai-context.js",
  "public/answer.js",
  "public/app.js",
  "public/appearance.css",
  "public/appearance.js",
  "public/calendar-view.js",
  "public/calendar.css",
  "public/calendar.js",
  "public/chart-interactions.js",
  "public/coach.js",
  "public/daily-message.js",
  "public/en.js",
  "public/exercise.js",
  "public/favicon.svg",
  "public/favorites.css",
  "public/favorites.js",
  "public/fonts/Cormorant-OFL.txt",
  "public/fonts/italic.woff",
  "public/glass.css",
  "public/i18n.js",
  "public/icon-180.png",
  "public/icon-192.png",
  "public/icon-512.png",
  "public/index.html",
  "public/island.css",
  "public/island.js",
  "public/lens.js",
  "public/manifest.webmanifest",
  "public/mobile.css",
  "public/mobile.js",
  "public/motion.js",
  "public/offline.js",
  "public/picker.css",
  "public/picker.js",
  "public/plan-view.js",
  "public/plan.css",
  "public/plan.js",
  "public/progress-view.js",
  "public/progress.css",
  "public/progress.js",
  "public/style.css",
  "public/surfaces.css",
  "public/sw.js",
  "public/theme-init.js",
  "public/tooltips.css",
  "public/tooltips.js",
  "public/typography.css",
  "public/week.css",
  "public/week.js",
  "public/weekly-view.js",
  "scripts/admin.mjs",
  "scripts/backup.mjs",
  "scripts/check-ai.mjs",
  "scripts/check-production.mjs",
  "scripts/check.mjs",
  "scripts/configure-mail.mjs",
  "scripts/package-release.mjs",
  "scripts/plan-checks.mjs",
  "scripts/prepare-production.mjs",
  "server.mjs",
  "tests/ai-context.test.mjs",
  "tests/calendar.test.mjs",
  "tests/cloudflare-smoke.mjs",
  "tests/daily-message.test.mjs",
  "tests/deployment.test.mjs",
  "tests/experience.test.mjs",
  "tests/integration.test.mjs",
  "tests/island.test.mjs",
  "tests/language.test.mjs",
  "tests/mobile.test.mjs",
  "tests/plans.test.mjs",
  "tests/progress.test.mjs",
  "tests/tooltips.test.mjs",
  "tests/week.test.mjs",
  "worker.mjs",
  "wrangler.jsonc"
];
const secrets = [];
for (const filename of ['.env', '.env.production']) {
  try {
    const env = parseEnv(await readFile(join(root, filename), 'utf8'));
    for (const key of ['AI_API_KEY', 'SMTP_PASSWORD', 'BACKUP_KEY', 'INVITE_CODE']) if (env[key]?.length >= 16) secrets.push(Buffer.from(env[key]));
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
}
for (const filename of files) {
  let path = root;
  for (const part of filename.split('/')) {
    path = join(path, part);
    if ((await lstat(path)).isSymbolicLink()) throw Error('发布包拒绝符号链接：' + filename);
  }
  const content = await readFile(path);
  if (secrets.some(secret => content.includes(secret))) throw Error('检测到私密值，拒绝打包：' + filename);
}
const directory = resolve(root, 'release'); await mkdir(directory, { recursive: true });
const output = join(directory, 'xunlian-trial.tar.gz');
execFileSync('tar', ['-czf', output, '--', ...files], { cwd: root, env: { ...process.env, COPYFILE_DISABLE: '1' }, stdio: ['ignore', 'ignore', 'pipe'] });
console.log(`已生成发布包（${files.length} 个清单文件，发布前请审查内容）：${output}`);
