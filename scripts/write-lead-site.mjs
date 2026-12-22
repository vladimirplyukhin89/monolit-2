import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const siteSource = readFileSync(join(root, 'src/data/site.ts'), 'utf8');

function readConst(pattern, label) {
  const match = siteSource.match(pattern);
  if (!match?.[1]) {
    throw new Error(`Cannot read ${label} from src/data/site.ts`);
  }
  return match[1];
}

const origin = readConst(/export const SITE_URL = '([^']+)'/, 'SITE_URL').replace(
  /\/$/,
  '',
);
const email = readConst(/^\s*email:\s*'([^']+)'/m, 'SITE.email');
const name = readConst(/^\s*name:\s*'([^']+)'/m, 'SITE.name');

const payload = {
  origin,
  email,
  name,
};

const target = join(root, 'dist/api/lead-site.json');
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
