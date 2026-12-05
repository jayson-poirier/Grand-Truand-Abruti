import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';

test('two real clients join, exchange gameplay messages, transfer host, and rejoin', { timeout: 15000 }, async (t) => {
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const clients = [];
  t.after(() => { for (const client of clients) client.leave(); server.kill(); });
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(([code]) => { throw new Error(`Relay exited with ${code}; install server dependencies first.`); }),
  ]);

  // Use the production client unchanged except for its build-time server URL.
  const source = await readFile(new URL('../src/net/Net.js', import.meta.url), 'utf8');
  const clientSource = source.replace('import.meta.env.VITE_SERVER_URL', JSON.stringify(`ws://127.0.0.1:${port}`));
  const { default: Net } = await import(`data:text/javascript;base64,${Buffer.from(clientSource).toString('base64')}`);
  const host = new Net(), guest = new Net();
  clients.push(host, guest);
  const next = (client, type) => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`No ${type} message`)), 2000);
    client.on(type, (message) => { clearTimeout(timeout); resolve(message); });
  });

  const created = await host.start('Host');
  assert.match(created.code, /^[A-Z]{4}$/);
  assert.equal(host.isHost, true);
  const joinedEvent = next(host, 'peer+');
  const welcome = await guest.start('Guest', host.code);
  assert.equal(welcome.peers[0].id, host.id);
  assert.equal((await joinedEvent).id, guest.id);

  // Malformed frames must not kill the relay or break subsequent gameplay.
  for (const frame of ['null', '[]', '42', '{']) guest.ws.send(frame);
  let received = next(host, 'p');
  guest.send({ t: 'p', x: 120, y: 200, hp: 75, car: null });
  assert.deepEqual(await received, { t: 'p', x: 120, y: 200, hp: 75, car: null, from: guest.id });

  received = next(host, 'claim');
  guest.send({ t: 'claim', to: 'host', id: 8 });
  assert.equal((await received).id, 8);
  received = next(guest, 'grant');
  host.send({ t: 'grant', to: guest.id, id: 8, hp: 100 });
  assert.equal((await received).from, host.id);
  received = next(guest, 'shot');
  host.send({ t: 'shot', dmg: 9, spd: 1050, owner: { p: host.id } });
  assert.equal((await received).dmg, 9);

  const hostChanged = next(host, 'host'), guestChanged = next(guest, 'host');
  host.send({ t: 'handoff', id: guest.id });
  await Promise.all([hostChanged, guestChanged]);
  assert.equal(guest.isHost, true);
  assert.equal(host.isHost, false);

  const promoted = next(host, 'host');
  guest.leave();
  await promoted;
  assert.equal(host.isHost, true);
  const rejoined = await guest.start('Guest', host.code, true);
  assert.equal(rejoined.hostId, host.id);
  assert.equal(guest.isHost, false);

  const invalid = new Net();
  clients.push(invalid);
  await assert.rejects(invalid.start('Missing room', '0000'), /Code inconnu/);
  assert.equal(server.exitCode, null);
});
