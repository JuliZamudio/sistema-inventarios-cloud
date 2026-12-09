const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET /health responde 200 con status ok', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.ok(body.instance);
});

test('GET /api/v1/productos retorna el catálogo base con valorUnitario', async () => {
  const res = await fetch(`${baseUrl}/api/v1/productos`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.total, 3);
  assert.ok(Array.isArray(body.datos));
  assert.equal(typeof body.datos[0].valorUnitario, 'number');
});

test('GET /api/v1/alertas filtra productos con stockActual <= stockMinimo', async () => {
  const res = await fetch(`${baseUrl}/api/v1/alertas`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.total, 2);
  for (const item of body.datos) {
    assert.ok(item.stockActual <= item.stockMinimo);
  }
});

test('GET /ruta-inexistente responde 404', async () => {
  const res = await fetch(`${baseUrl}/ruta-inexistente`);
  assert.equal(res.status, 404);
});
