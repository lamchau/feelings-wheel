import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';

const repository = 'repos/lamchau/feelings-wheel';
const site = 'https://lamchau.github.io/feelings-wheel/';
const identity = { name: 'lamchau', email: 'lamchau@users.noreply.github.com' };
const assetsPattern = /^assets\/[\w-]+\.(?:css|js)$/;
const allowed = (path) => path === 'index.html' || path === '.nojekyll' || assetsPattern.test(path);

function api(method, endpoint, body, missingStatus) {
  const args = ['api', '--hostname', 'github.com', '--method', method, `${repository}${endpoint}`];
  if (body !== undefined) args.push('--input', '-');
  const { status, stdout, stderr, error } = spawnSync('gh', args, {
    encoding: 'utf8',
    input: body === undefined ? undefined : JSON.stringify(body),
    env: { ...process.env, GH_PROMPT_DISABLED: '1' },
  });
  if (error) throw error;
  if (status === 0) return stdout ? JSON.parse(stdout) : null;
  if (missingStatus && stderr.includes(`(HTTP ${missingStatus})`)) return null;
  throw new Error(`${method} ${endpoint || repository}: ${stderr.trim()}`);
}

async function collectFiles() {
  const dist = new URL('../dist/', import.meta.url);
  const assets = new URL('assets/', dist);
  const root = await readdir(dist, { withFileTypes: true });
  if (root.length !== 2 || !root.some((entry) => entry.name === 'index.html' && entry.isFile()) ||
      !root.some((entry) => entry.name === 'assets' && entry.isDirectory())) {
    throw new Error('Expected only index.html and bundled assets in dist/.');
  }
  const files = await readdir(assets, { withFileTypes: true });
  const paths = files.map((entry) => {
    const path = `assets/${entry.name}`;
    if (!entry.isFile() || !assetsPattern.test(path)) throw new Error(`Unexpected build output: ${path}`);
    return path;
  });
  if (!paths.some((path) => path.endsWith('.js')) || !paths.some((path) => path.endsWith('.css'))) {
    throw new Error('Expected bundled JavaScript and CSS.');
  }
  return [
    { path: '.nojekyll', content: '\n' },
    ...await Promise.all(['index.html', ...paths.sort()].map(async (path) => {
      const content = await readFile(new URL(path, dist), 'utf8');
      if (/sourceMappingURL\s*=/.test(content)) throw new Error(`Unexpected source map in ${path}`);
      return { path, content };
    })),
  ];
}

function blobHash(content) {
  return createHash('sha1').update(`blob ${Buffer.byteLength(content)}\0`).update(content).digest('hex');
}

async function verifySite(files) {
  const visible = files.filter(({ path }) => path !== '.nojekyll');
  for (let attempt = 0; attempt < 24; attempt++) {
    const matches = await Promise.all(visible.map(async ({ path, content }) => {
      const url = new URL(path === 'index.html' ? './' : path, site);
      url.searchParams.set('v', blobHash(content));
      try {
        const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
        return response.ok && (await response.text()) === content;
      } catch {
        return false;
      }
    }));
    if (matches.every(Boolean)) return;
    if (attempt < 23) await setTimeout(5000);
  }
  throw new Error(`GitHub Pages is not serving the matching build yet: ${site}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log('Usage: node scripts/deploy.mjs [--dry-run]');
    return;
  }
  if (args.length > 1 || (args.length === 1 && args[0] !== '--dry-run')) {
    throw new Error('Usage: node scripts/deploy.mjs [--dry-run]');
  }
  const files = await collectFiles();
  const repo = api('GET', '');
  if (repo.full_name !== 'lamchau/feelings-wheel' || repo.private || repo.default_branch !== 'main' ||
      !repo.permissions?.admin) throw new Error('Expected admin access to the public lamchau/feelings-wheel repo on main.');
  const pages = api('GET', '/pages', undefined, 404);
  if (pages && (pages.cname || pages.build_type !== 'legacy' || pages.source?.branch !== 'main' || pages.source?.path !== '/')) {
    throw new Error('Existing Pages configuration differs from main /.');
  }
  const branches = api('GET', '/branches?per_page=1');
  let head = branches.length ? api('GET', '/git/ref/heads/main').object.sha : null;
  const current = new Map();
  if (head) {
    const tree = api('GET', `/git/trees/${head}?recursive=1`);
    if (tree.truncated) throw new Error('Cannot verify the complete public repository tree.');
    for (const entry of tree.tree) {
      if (entry.path === 'assets' && entry.type === 'tree') continue;
      if (!allowed(entry.path) || entry.type !== 'blob' || entry.mode !== '100644') {
        throw new Error(`Unexpected content in public repository: ${entry.path}`);
      }
      current.set(entry.path, entry.sha);
    }
  }
  console.log(`Pages files: ${files.map(({ path }) => path).join(', ')}`);
  if (args.length) return;

  if (files.length !== current.size || files.some(({ path, content }) => current.get(path) !== blobHash(content))) {
    if (!head) {
      head = api('PUT', '/contents/.nojekyll', {
        branch: 'main', message: 'chore: initialize static site', content: 'Cg==',
        author: identity, committer: identity,
      }).commit.sha;
    }
    const { sha: tree } = api('POST', '/git/trees', {
      tree: files.map((file) => ({ ...file, mode: '100644', type: 'blob' })),
    });
    const { sha } = api('POST', '/git/commits', {
      message: 'deploy: publish feelings wheel', tree, parents: [head],
      author: identity, committer: identity,
    });
    api('PATCH', '/git/refs/heads/main', { sha, force: false });
    head = sha;
  }
  if (!pages) api('POST', '/pages', { build_type: 'legacy', source: { branch: 'main', path: '/' } });
  console.log(`Checking GitHub Pages for ${head}...`);
  await verifySite(files);
  console.log(`Verified ${site}`);
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
