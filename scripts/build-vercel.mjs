import { spawnSync } from 'node:child_process';

const isKingdomBuild =
  process.env.KINGDOM_APP_BUILD === 'true'
  || process.env.KINGDOM_APP_BUILD === '1';

const result = isKingdomBuild
  ? spawnSync('npm', ['--prefix', 'kingdom-app', 'run', 'build'], {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    })
  : spawnSync('next', ['build'], {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });

process.exit(result.status ?? 1);
