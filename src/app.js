require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const multer = require('multer');

const { autenticarJWT, requerirRol, generarToken } = require('./middlewares/auth');
const dataService = require('./services/dataService');

const app = express();
const INSTANCE_ID = process.env.INSTANCE_ID || 'api-nodo-local';
const ALLOWED_ROLES = ['Administrador', 'Auxiliar de Bodega'];
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB según RNF-12
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      const err = new Error('Formato inválido. Solo se permiten imágenes JPG, PNG o WebP.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  }
});

app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// Healthcheck (GA5 monitoreo / HA)
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'sistema-inventarios-cloud-api',
    version: '1.1.0',
    instance: INSTANCE_ID,
    storage_mode: dataService.isSupabaseConfigured ? 'supabase' : 'memory',
    timestamp: new Date().toISOString()
  });
});

// RF-01: Autenticación de usuarios y semilla inicial segura
app.post('/api/v1/auth/seed-demo', async (req, res, next) => {
  try {
    const result = await dataService.seedDemoUsersIfEmpty();
    res.status(200).json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

app.post('/api/v1/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ ok: false, mensaje: 'Debe enviar email y password.' });
    }
    const user = await dataService.findUserByEmail(email);
    if (!user || !user.activo || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ ok: false, mensaje: 'Credenciales inválidas o usuario inactivo.' });
    }
    const token = generarToken(user);
    return res.status(200).json({
      ok: true,
      token,
      usuario: { id: user.id, nombre: user.nombre, email: user.email, rol: user.rol }
    });
  } catch (err) {
    next(err);
  }
});

// RF-02: Gestión de usuarios y roles (solo Administrador)
app.get('/api/v1/usuarios', autenticarJWT, requerirRol('Administrador'), async (req, res, next) => {
  try {
    const data = await dataService.listUsers();
    res.status(200).json({ ok: true, total: data.length, data });
  } catch (err) {
    next(err);
  }
});

app.post('/api/v1/usuarios', autenticarJWT, requerirRol('Administrador'), async (req, res, next) => {
  try {
    const { nombre, email, password, rol } = req.body || {};
    if (!nombre || !email || !password || !ALLOWED_ROLES.includes(rol)) {
      return res.status(400).json({
        ok: false,
        mensaje: `Datos inválidos. Roles permitidos: ${ALLOWED_ROLES.join(', ')}.`
      });
    }
    const created = await dataService.createUser({ nombre, email, password, rol });
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    next(err);
  }
});

app.put('/api/v1/usuarios/:id', autenticarJWT, requerirRol('Administrador'), async (req, res, next) => {
  try {
    const { rol } = req.body || {};
    if (rol !== undefined && !ALLOWED_ROLES.includes(rol)) {
      return res.status(400).json({ ok: false, mensaje: 'Rol no permitido.' });
    }
    const updated = await dataService.updateUser(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
    res.status(200).json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

// RF-03 & RF-08: Gestión de productos e imagen (<= 2 MB)
app.get('/api/v1/productos', async (req, res, next) => {
  try {
    const data = await dataService.listProducts(true);
    res.status(200).json({ ok: true, instance: INSTANCE_ID, total: data.length, data });
  } catch (err) {
    next(err);
  }
});

app.get('/api/v1/productos/:id', autenticarJWT, async (req, res, next) => {
  try {
    const prod = await dataService.getProductById(req.params.id);
    if (!prod) return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    res.status(200).json({ ok: true, data: prod });
  } catch (err) {
    next(err);
  }
});

app.post('/api/v1/productos', autenticarJWT, async (req, res, next) => {
  try {
    const { codigo, nombre, stock_actual, stock_minimo } = req.body || {};
    if (!codigo || !nombre) {
      return res.status(400).json({ ok: false, mensaje: 'Los campos codigo y nombre son obligatorios.' });
    }
    if ((stock_actual !== undefined && Number(stock_actual) < 0) || (stock_minimo !== undefined && Number(stock_minimo) < 0)) {
      return res.status(400).json({ ok: false, mensaje: 'El stock no puede ser negativo.' });
    }
    const created = await dataService.createProduct(req.body);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    next(err);
  }
});

app.put('/api/v1/productos/:id', autenticarJWT, async (req, res, next) => {
  try {
    const updated = await dataService.updateProduct(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    res.status(200).json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/v1/productos/:id', autenticarJWT, requerirRol('Administrador'), async (req, res, next) => {
  try {
    const updated = await dataService.updateProduct(req.params.id, { activo: false });
    if (!updated) return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    res.status(200).json({ ok: true, mensaje: 'Producto desactivado correctamente.', data: updated });
  } catch (err) {
    next(err);
  }
});

app.post('/api/v1/productos/:id/imagen', autenticarJWT, upload.single('imagen'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, mensaje: 'Debe adjuntar un archivo en el campo imagen.' });
    }
    const updated = await dataService.uploadProductImage(req.params.id, req.file);
    if (!updated) return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    res.status(200).json({ ok: true, mensaje: 'Imagen almacenada correctamente.', data: updated });
  } catch (err) {
    next(err);
  }
});

// RF-04: Registro de movimientos de inventario
app.get('/api/v1/movimientos', autenticarJWT, async (req, res, next) => {
  try {
    const data = await dataService.listMovements();
    res.status(200).json({ ok: true, total: data.length, data });
  } catch (err) {
    next(err);
  }
});

app.post('/api/v1/movimientos', autenticarJWT, async (req, res, next) => {
  try {
    const { producto_id, tipo, cantidad, observacion } = req.body || {};
    if (!producto_id || !['ENTRADA', 'SALIDA'].includes(tipo) || !cantidad || Number(cantidad) <= 0) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Envíe producto_id, tipo (ENTRADA o SALIDA) y cantidad mayor a 0.'
      });
    }
    const result = await dataService.registerMovement({
      producto_id,
      usuario_id: req.usuario.id,
      tipo,
      cantidad,
      observacion
    });
    res.status(201).json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

// RF-05: Alertas de stock bajo
app.get('/api/v1/alertas', autenticarJWT, async (req, res, next) => {
  try {
    const data = await dataService.getAlerts();
    res.status(200).json({ ok: true, total_alertas: data.length, data });
  } catch (err) {
    next(err);
  }
});

// RF-06: Reportes de inventario
app.get('/api/v1/reportes', autenticarJWT, async (req, res, next) => {
  try {
    const report = await dataService.getReports();
    res.status(200).json({ ok: true, ...report });
  } catch (err) {
    next(err);
  }
});

// RF-09: Respaldos de información (solo Administrador)
app.get('/api/v1/respaldos/exportar', autenticarJWT, requerirRol('Administrador'), async (req, res, next) => {
  try {
    const backup = await dataService.exportBackup();
    res.status(200).json({ ok: true, ...backup });
  } catch (err) {
    next(err);
  }
});

app.post('/api/v1/respaldos/importar', autenticarJWT, requerirRol('Administrador'), async (req, res) => {
  const { version_esquema, datos } = req.body || {};
  if (!version_esquema || !datos || !Array.isArray(datos.productos)) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Estructura de respaldo JSON inválida. Se requiere version_esquema y datos.productos.'
    });
  }
  return res.status(200).json({
    ok: true,
    mensaje: 'Respaldo validado correctamente para restauración controlada.',
    productos_verificados: datos.productos.length
  });
});

// Manejo global de errores (incluye errores de Multer > 2 MB)
app.use((err, req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      ok: false,
      mensaje: 'El archivo supera el límite máximo permitido de 2 MB (RNF-12).'
    });
  }
  const status = err.status || 500;
  return res.status(status).json({
    ok: false,
    mensaje: err.message || 'Error interno del servidor.'
  });
});

module.exports = app;
