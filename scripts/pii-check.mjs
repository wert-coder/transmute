import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));

function git(args, encoding = 'utf8') {
  const result = spawnSync('git', args, { cwd: root, encoding });
  if (result.status !== 0) {
    console.error(`[pii] git ${args.join(' ')} failed`);
    process.exit(1);
  }
  return result.stdout;
}

// This scanner necessarily contains the patterns it searches for.
const ignored = new Set(['scripts/pii-check.mjs']);
const files = git(['ls-files', '-z'], 'buffer')
  .toString('utf8')
  .split('\0')
  .filter((file) => file && !ignored.has(file));

const patterns = [
  { label: 'email address', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { label: 'home directory path', re: /(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)[^/\s\\]+/g },
  { label: 'mail link', re: /mailto:[^\s"'<>]+/gi },
  { label: 'credentialed URL', re: /https?:\/\/[^/\s:@]+:[^/\s@]+@/gi },
  { label: 'private key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  {
    label: 'access token',
    re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/g,
  },
  {
    label: 'phone number',
    re: /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/g,
  },
  {
    label: 'public IP address',
    re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
    allow: (value) => {
      const [a, b] = value.split('.').map(Number);
      return (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        a === 169 ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
      );
    },
  },
];

const binaryOnlyPatterns = new Set(['email address', 'home directory path', 'credentialed URL', 'private key', 'access token']);
const findings = new Map();

for (const file of files) {
  const bytes = readFileSync(join(root, file));
  const isBinary = bytes.includes(0);
  const content = isBinary ? bytes.toString('latin1') : bytes.toString('utf8');
  for (const pattern of patterns) {
    if (isBinary && !binaryOnlyPatterns.has(pattern.label)) continue;
    pattern.re.lastIndex = 0;
    let match;
    while ((match = pattern.re.exec(content))) {
      if (pattern.allow?.(match[0])) continue;
      const line = isBinary ? 0 : content.slice(0, match.index).split('\n').length;
      findings.set(`${file}:${line}:${pattern.label}`, true);
    }
  }
}

// Commits and tags are public forever. Only GitHub noreply identities are
// accepted, so a local personal email cannot leak through a future push.
// GitHub uses noreply@github.com for pull-request merge commits.
const GITHUB_NOREPLY = /^(?:noreply@github\.com|[^@\s]+@users\.noreply\.github\.com)$/i;
const identities = new Set();
for (const line of git(['log', '--all', '--format=%ae%n%ce']).split('\n')) {
  if (line.trim()) identities.add(line.trim());
}
for (const line of git(['for-each-ref', 'refs/tags', '--format=%(taggeremail)']).split('\n')) {
  const email = line.trim().replace(/^<|>$/g, '');
  if (email) identities.add(email);
}
for (const email of identities) {
  if (!GITHUB_NOREPLY.test(email)) {
    findings.set(`git history:0:non-noreply commit identity`, true);
  }
}

if (findings.size) {
  console.error('[pii] personal identifiers found in tracked content:');
  for (const finding of [...findings.keys()].sort()) console.error(`  ${finding}`);
  process.exit(1);
}

console.log(
  `[pii] no personal identifiers in ${files.length} tracked files or ${identities.size} commit identities`,
);
