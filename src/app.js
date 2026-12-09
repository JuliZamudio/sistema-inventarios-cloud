const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const os = require('os');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

const productosBase = [
  {
    id: 1,
    codigoSku: 'INV-001',
    nombre: 'Teclado Mecánico USB',
    categoria: 'Periféricos',
    stockActual: 18,
    stockMinimo: 5,
    valorUnitario: 145000,
    estadoStock: 'NORMAL'
  },
  {
    id: 2,
    codigoSku: 'INV-002',
    nombre: 'Mouse Óptico Inalámbrico',
    categoria: 'Periféricos',
    stockActual: 3,
    stockMinimo: 5,
    valorUnitario: 62000,
    estadoStock: 'BAJO'
  },
  {
    id: 3,
    codigoSku: 'INV-003',
    nombre: 'Cable HDMI 2m',
    categoria: 'Accesorios',
    stockActual: 0,
    stockMinimo: 4,
    valorUnitario: 28000,
    estadoStock: 'AGOTADO'
  }
];

app.get('/', (req, res) => {
  res.json({
    servicio: 'API Sistema de Gestión y Control de Inventarios Cloud',
    version: '1.0.0',
    estado: 'operativo',
    instancia: process.env.INSTANCE_NAME || os.hostname()
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    instance: process.env.INSTANCE_NAME || os.hostname(),
    environment: process.env.NODE_ENV || 'development'
  });
});

app.get('/api/v1/productos', (req, res) => {
  res.status(200).json({
    total: productosBase.length,
    datos: productosBase
  });
});

app.get('/api/v1/alertas', (req, res) => {
  const alertas = productosBase.filter((p) => p.stockActual <= p.stockMinimo);
  res.status(200).json({
    total: alertas.length,
    datos: alertas
  });
});

app.use((req, res) => {
  res.status(404).json({
    error: 'Recurso no encontrado',
    ruta: req.originalUrl
  });
});

module.exports = app;
