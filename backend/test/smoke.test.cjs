const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');

const origin = process.env.SMOKE_ORIGIN || 'http://localhost:3000';

async function request(path, status, { method = 'GET', cookie, body } = {}) {
  const response = await fetch(origin + '/api' + path, {
    method,
    headers: { ...(cookie && { Cookie: cookie }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const payload = status === 204 ? null : await response.json();
  assert.equal(response.status, status, JSON.stringify(payload));
  return { payload, cookie: response.headers.get('set-cookie') };
}

test('accounts, repair ownership, step safety, and retry-safe progress', async () => {
  await request('/repairs/stats', 401);

  async function register() {
    const identity = { email: `smoke-${randomUUID()}@example.test`, fullName: 'Smoke Test', password: 'Test passphrase 123!' };
    const { payload, cookie } = await request('/auth/signup', 201, { method: 'POST', body: identity });
    assert.equal(payload.user.email, identity.email);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    await request('/auth/signin', 401, { method: 'POST', body: { ...identity, password: 'Incorrect' } });
    await request('/auth/signin', 200, { method: 'POST', body: identity });
    return cookie.split(';')[0];
  }

  const cookie = await register();
  const stranger = await register();
  await request('/auth/profile', 200, { cookie });

  const body = { scenarioId: 'laptop_ram_upgrade', requestId: randomUUID() };
  const first = await request('/repairs/start', 201, { method: 'POST', body, cookie });
  const retry = await request('/repairs/start', 201, { method: 'POST', body, cookie });
  assert.equal(first.payload._id, retry.payload._id);
  const session = '/repairs/' + first.payload._id;
  await request(session, 404, { cookie: stranger });
  const complete = (stepIndex, status, safetyAcknowledged = false, owner = cookie) => request(session + '/step', status, {
    method: 'PATCH', cookie: owner, body: { stepIndex, safetyAcknowledged },
  });
  const [stepOne, stepTwo] = first.payload.steps;
  await complete(stepOne.stepIndex, 404, false, stranger);
  await complete(stepTwo.stepIndex, 409, true);
  await complete(stepOne.stepIndex, 200, true);
  await complete(stepTwo.stepIndex, 400);
  await Promise.all([complete(stepTwo.stepIndex, 200, true), complete(stepTwo.stepIndex, 200, true)]);
  for (const step of first.payload.steps.slice(2)) await complete(step.stepIndex, 200, true);
  const saved = await request(session, 200, { cookie });
  assert.equal(saved.payload.status, 'completed');
  assert.equal(saved.payload.currentStep, first.payload.totalSteps);
  const stats = await request('/repairs/stats', 200, { cookie });
  assert.equal(stats.payload.repairsCompleted, 1);
  assert.equal(stats.payload.activeRepairs, 0);
  await request('/ai/detect-device', 400, { method: 'POST', cookie, body: { frameImage: 'invalid' } });
  const signOut = await request('/auth/signout', 204, { method: 'POST', cookie });
  assert.match(signOut.cookie, /repair_session=;/);
});
