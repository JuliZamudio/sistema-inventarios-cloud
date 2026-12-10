const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');

function requestJson(baseUrl, path, { method = 'GET', body = null, token = null } = {}) {
  return new Promise((resolve, reject) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const req = http.request(`${baseUrl}${path}`, { method, headers }, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        resolve({ status: res.statusCode, body: raw ? JSON.parse(raw) : null });
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

test('Flujo completo API RESTful GA6 (Health, Auth, Productos, Movimientos, Alertas, Reportes, Respaldos)', async () => {
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const health = await requestJson(baseUrl, '/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');

    const loginAdmin = await requestJson(baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@inventario.com', password: 'Admin123*' }
    });
    assert.equal(loginAdmin.status, 200);
    assert.ok(loginAdmin.body.token);
    const adminToken = loginAdmin.body.token;

    const loginAux = await requestJson(baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'auxiliar@inventario.com', password: 'Auxiliar123*' }
    });
    assert.equal(loginAux.status, 200);
    const auxToken = loginAux.body.token;

    // Auxiliar no puede listar usuarios (403)
    const usersDenied = await requestJson(baseUrl, '/api/v1/usuarios', { token: auxToken });
    assert.equal(usersDenied.status, 403);

    // Admin sí puede listar usuarios (200)
    const usersOk = await requestJson(baseUrl, '/api/v1/usuarios', { token: adminToken });
    assert.equal(usersOk.status, 200);
    assert.ok(usersOk.body.total >= 2);

    // Crear producto
    const createdProd = await requestJson(baseUrl, '/api/v1/productos', {
      method: 'POST',
      token: adminToken,
      body: {
        codigo: `PROD-TEST-${Date.now()}`,
        nombre: 'Monitor 24 pulgadas',
        categoria: 'Pantallas',
        stock_actual: 4,
        stock_minimo: 5
      }
    });
    assert.equal(createdProd.status, 201);
    const prodId = createdProd.body.data.id;

    // Registrar entrada
    const movIn = await requestJson(baseUrl, '/api/v1/movimientos', {
      method: 'POST',
      token: auxToken,
      body: { producto_id: prodId, tipo: 'ENTRADA', cantidad: 3, observacion: 'Ingreso de prueba' }
    });
    assert.equal(movIn.status, 201);
    assert.equal(movIn.body.stock_actualizado, 7);

    // Alertas y reportes
    const alertas = await requestJson(baseUrl, '/api/v1/alertas', { token: auxToken });
    assert.equal(alertas.status, 200);

    const reportes = await requestJson(baseUrl, '/api/v1/reportes', { token: adminToken });
    assert.equal(reportes.status, 200);
    assert.ok(reportes.body.resumen.total_productos >= 4);

    // Respaldo JSON
    const backup = await requestJson(baseUrl, '/api/v1/respaldos/exportar', { token: adminToken });
    assert.equal(backup.status, 200);
    assert.equal(backup.body.version_esquema, '1.0');
  } finally {
    server.close();
  }
});
