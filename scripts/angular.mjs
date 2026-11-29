import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = new URL('../.env', import.meta.url);
if (existsSync(envFile)) {
  process.loadEnvFile(fileURLToPath(envFile));
}

const cli = fileURLToPath(new URL('../node_modules/@angular/cli/bin/ng.js', import.meta.url));
const [command, ...options] = process.argv.slice(2);
const apiKey = JSON.stringify(process.env.API_KEY ?? '');
const apiUrl = JSON.stringify(process.env.API_URL ?? '');
const result = spawnSync(
  process.execPath,
  [cli, command, ...options, '--define', `APP_API_KEY=${apiKey}`, '--define', `APP_API_URL=${apiUrl}`],
  { stdio: 'inherit' }
);

if (result.error) {
  throw result.error;
}
process.exitCode = result.status ?? 1;
