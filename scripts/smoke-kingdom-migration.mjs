const kingdomUrl = (process.env.KINGDOM_SMOKE_URL || 'http://localhost:3001').replace(/\/$/, '');

async function check(name, assertion, expected) {
  const actual = await assertion();
  if (actual !== expected) {
    throw new Error(`${name}: expected ${expected}, received ${actual}`);
  }
  console.log(`ok - ${name}`);
}

await check(
  'Admin login page is available',
  async () => (await fetch(`${kingdomUrl}/admin-login`)).status,
  200
);

await check(
  'Unauthenticated Kingdom page redirects to Admin login',
  async () => {
    const response = await fetch(`${kingdomUrl}/kingdom`, { redirect: 'manual' });
    return `${response.status} ${response.headers.get('location') || ''}`.trim();
  },
  '307 /admin-login'
);

await check(
  'Same-origin API proxy reaches backend status endpoint',
  async () => (await fetch(`${kingdomUrl}/api/auth/status`)).status,
  200
);

await check(
  'Cross-origin state-changing API request is rejected',
  async () => {
    const response = await fetch(`${kingdomUrl}/api/auth/admin-login`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        origin: 'https://untrusted.example',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ username: 'invalid', password: 'invalid' }),
    });
    return response.status;
  },
  403
);

console.log('Kingdom migration smoke checks passed.');
