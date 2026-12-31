import fs from 'fs';
import path from 'path';

const forbiddenFiles = new Set([
  'public/data/users.json',
  'public/data/suppliers.json',
  'public/data/sessions.json',
  'public/data/reset-tokens.json',
  'public/data/settings.json',
  'public/data/supplier-applications.json',
]);
const forbiddenPatterns = [
  /"password"\s*:/i,
  /"password_hash"\s*:/i,
  /"session_id"\s*:/i,
  /"dateOfBirth"\s*:/i,
  /"phoneNumber"\s*:/i,
  /"address"\s*:/i,
  /"currentPassword"\s*:/i,
  /"newPassword"\s*:/i,
  /"ip"\s*:\s*"[^"]+"/i,
];

const failures = [];
function scan(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      scan(fullPath);
      continue;
    }
    const relative = fullPath.split(path.sep).join('/');
    if (forbiddenFiles.has(relative)) {
      failures.push(`${relative}: sensitive state must not be served from public/`);
      continue;
    }
    if (!entry.name.endsWith('.json')) continue;
    const content = fs.readFileSync(fullPath, 'utf8');
    for (const pattern of forbiddenPatterns) {
      if (pattern.test(content)) {
        failures.push(`${relative}: contains forbidden private field ${pattern}`);
        break;
      }
    }
  }
}

scan(path.join(process.cwd(), 'public'));
if (failures.length > 0) {
  console.error('Public-data security check failed:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('Public-data security check passed.');
