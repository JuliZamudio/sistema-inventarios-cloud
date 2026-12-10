const bcrypt = require('bcryptjs');
const { supabase, supabaseBucket, isSupabaseConfigured } = require('../config/supabase');

// Almacenamiento en memoria para pruebas unitarias CI/CD o modo sin conexión
const memoryStore = {
  nextUserId: 3,
  nextProductId: 4,
  nextMovementId: 1,
  usuarios: [
    {
      id: 1,
      nombre: 'Julián Zamudio (Admin)',
      email: 'admin@inventario.com',
      password_hash: bcrypt.hashSync('Admin123*', 10),
      rol: 'Administrador',
      activo: true,
      creado_en: new Date().toISOString()
    },
    {
      id: 2,
      nombre: 'Auxiliar Bodega',
      email: 'auxiliar@inventario.com',
      password_hash: bcrypt.hashSync('Auxiliar123*', 10),
      rol: 'Auxiliar de Bodega',
      activo: true,
      creado_en: new Date().toISOString()
    }
  ],
  productos: [
    {
      id: 1,
      codigo: 'PROD-001',
      nombre: 'Teclado Mecánico USB',
      descripcion: 'Teclado compacto para oficina',
      categoria: 'Periféricos',
      stock_actual: 15,
      stock_minimo: 5,
      imagen_url: null,
      activo: true,
      creado_en: new Date().toISOString(),
      actualizado_en: new Date().toISOString()
    },
    {
      id: 2,
      codigo: 'PROD-002',
      nombre: 'Mouse Inalámbrico',
      descripcion: 'Mouse óptico 2.4 GHz',
      categoria: 'Periféricos',
      stock_actual: 3,
      stock_minimo: 5,
      imagen_url: null,
      activo: true,
      creado_en: new Date().toISOString(),
      actualizado_en: new Date().toISOString()
    },
    {
      id: 3,
      codigo: 'PROD-003',
      nombre: 'Resma Papel Carta',
      descripcion: 'Paquete de 500 hojas 75g',
      categoria: 'Papelería',
      stock_actual: 20,
      stock_minimo: 8,
      imagen_url: null,
      activo: true,
      creado_en: new Date().toISOString(),
      actualizado_en: new Date().toISOString()
    }
  ],
  movimientos: []
};

async function seedDemoUsersIfEmpty() {
  if (!isSupabaseConfigured) {
    return { mode: 'memory', inserted: 0, message: 'Usuarios demo activos en memoria.' };
  }
  const { count, error } = await supabase
    .from('usuarios')
    .select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);

  if (count === 0) {
    const demoUsers = [
      {
        nombre: 'Julián Zamudio (Admin)',
        email: 'admin@inventario.com',
        password_hash: bcrypt.hashSync('Admin123*', 10),
        rol: 'Administrador',
        activo: true
      },
      {
        nombre: 'Auxiliar Bodega',
        email: 'auxiliar@inventario.com',
        password_hash: bcrypt.hashSync('Auxiliar123*', 10),
        rol: 'Auxiliar de Bodega',
        activo: true
      }
    ];
    const { error: insertErr } = await supabase.from('usuarios').insert(demoUsers);
    if (insertErr) throw new Error(insertErr.message);
    return { mode: 'supabase', inserted: 2, message: 'Usuarios demo creados en Supabase.' };
  }
  return { mode: 'supabase', inserted: 0, message: 'La tabla usuarios ya contiene registros.' };
}

async function findUserByEmail(email) {
  if (!isSupabaseConfigured) {
    return memoryStore.usuarios.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
  }
  const { data, error } = await supabase
    .from('usuarios')
    .select('*')
    .ilike('email', email)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function listUsers() {
  if (!isSupabaseConfigured) {
    return memoryStore.usuarios.map(({ password_hash, ...rest }) => rest);
  }
  const { data, error } = await supabase
    .from('usuarios')
    .select('id, nombre, email, rol, activo, creado_en')
    .order('id', { ascending: true });
  if (error) throw new Error(error.message);
  return data;
}

async function createUser({ nombre, email, password, rol }) {
  const password_hash = bcrypt.hashSync(password, 10);
  if (!isSupabaseConfigured) {
    if (memoryStore.usuarios.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      const err = new Error('El correo ya está registrado.');
      err.status = 409;
      throw err;
    }
    const nuevo = {
      id: memoryStore.nextUserId++,
      nombre,
      email,
      password_hash,
      rol,
      activo: true,
      creado_en: new Date().toISOString()
    };
    memoryStore.usuarios.push(nuevo);
    const { password_hash: _, ...sinHash } = nuevo;
    return sinHash;
  }
  const { data, error } = await supabase
    .from('usuarios')
    .insert([{ nombre, email, password_hash, rol, activo: true }])
    .select('id, nombre, email, rol, activo, creado_en')
    .single();
  if (error) {
    const err = new Error(error.message);
    if (error.code === '23505') err.status = 409;
    throw err;
  }
  return data;
}

async function updateUser(id, campos) {
  const payload = {};
  if (campos.nombre !== undefined) payload.nombre = campos.nombre;
  if (campos.rol !== undefined) payload.rol = campos.rol;
  if (campos.activo !== undefined) payload.activo = campos.activo;
  if (campos.password) payload.password_hash = bcrypt.hashSync(campos.password, 10);

  if (!isSupabaseConfigured) {
    const idx = memoryStore.usuarios.findIndex((u) => u.id === Number(id));
    if (idx === -1) return null;
    memoryStore.usuarios[idx] = { ...memoryStore.usuarios[idx], ...payload };
    const { password_hash: _, ...sinHash } = memoryStore.usuarios[idx];
    return sinHash;
  }
  const { data, error } = await supabase
    .from('usuarios')
    .update(payload)
    .eq('id', Number(id))
    .select('id, nombre, email, rol, activo, creado_en')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function listProducts(soloActivos = true) {
  if (!isSupabaseConfigured) {
    return memoryStore.productos.filter((p) => (soloActivos ? p.activo : true));
  }
  let query = supabase.from('productos').select('*').order('id', { ascending: true });
  if (soloActivos) query = query.eq('activo', true);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

async function getProductById(id) {
  if (!isSupabaseConfigured) {
    return memoryStore.productos.find((p) => p.id === Number(id)) || null;
  }
  const { data, error } = await supabase
    .from('productos')
    .select('*')
    .eq('id', Number(id))
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function createProduct(prod) {
  if (!isSupabaseConfigured) {
    if (memoryStore.productos.some((p) => p.codigo.toLowerCase() === prod.codigo.toLowerCase())) {
      const err = new Error('Ya existe un producto con ese código.');
      err.status = 409;
      throw err;
    }
    const nuevo = {
      id: memoryStore.nextProductId++,
      codigo: prod.codigo,
      nombre: prod.nombre,
      descripcion: prod.descripcion || '',
      categoria: prod.categoria || 'General',
      stock_actual: Number(prod.stock_actual ?? 0),
      stock_minimo: Number(prod.stock_minimo ?? 5),
      imagen_url: prod.imagen_url || null,
      activo: true,
      creado_en: new Date().toISOString(),
      actualizado_en: new Date().toISOString()
    };
    memoryStore.productos.push(nuevo);
    return nuevo;
  }
  const { data, error } = await supabase
    .from('productos')
    .insert([{
      codigo: prod.codigo,
      nombre: prod.nombre,
      descripcion: prod.descripcion || '',
      categoria: prod.categoria || 'General',
      stock_actual: Number(prod.stock_actual ?? 0),
      stock_minimo: Number(prod.stock_minimo ?? 5),
      imagen_url: prod.imagen_url || null,
      activo: true
    }])
    .select('*')
    .single();
  if (error) {
    const err = new Error(error.message);
    if (error.code === '23505') err.status = 409;
    throw err;
  }
  return data;
}

async function updateProduct(id, campos) {
  const payload = { actualizado_en: new Date().toISOString() };
  for (const key of ['codigo', 'nombre', 'descripcion', 'categoria', 'stock_actual', 'stock_minimo', 'imagen_url', 'activo']) {
    if (campos[key] !== undefined) payload[key] = campos[key];
  }
  if (!isSupabaseConfigured) {
    const idx = memoryStore.productos.findIndex((p) => p.id === Number(id));
    if (idx === -1) return null;
    memoryStore.productos[idx] = { ...memoryStore.productos[idx], ...payload };
    return memoryStore.productos[idx];
  }
  const { data, error } = await supabase
    .from('productos')
    .update(payload)
    .eq('id', Number(id))
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function uploadProductImage(productId, file) {
  const prod = await getProductById(productId);
  if (!prod) return null;

  const ext = (file.originalname.split('.').pop() || 'png').toLowerCase();
  const filePath = `producto_${productId}_${Date.now()}.${ext}`;

  if (!isSupabaseConfigured) {
    const fakeUrl = `https://storage.local/${supabaseBucket}/${filePath}`;
    return updateProduct(productId, { imagen_url: fakeUrl });
  }

  const { error: uploadErr } = await supabase.storage
    .from(supabaseBucket)
    .upload(filePath, file.buffer, { contentType: file.mimetype, upsert: true });
  if (uploadErr) throw new Error(uploadErr.message);

  const { data: publicData } = supabase.storage.from(supabaseBucket).getPublicUrl(filePath);
  return updateProduct(productId, { imagen_url: publicData.publicUrl });
}

async function listMovements() {
  if (!isSupabaseConfigured) {
    return memoryStore.movimientos.slice().reverse();
  }
  const { data, error } = await supabase
    .from('movimientos')
    .select('*, productos(codigo, nombre), usuarios(nombre, rol)')
    .order('fecha', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data;
}

async function registerMovement({ producto_id, usuario_id, tipo, cantidad, observacion }) {
  const prod = await getProductById(producto_id);
  if (!prod || !prod.activo) {
    const err = new Error('Producto no encontrado o inactivo.');
    err.status = 404;
    throw err;
  }

  const qty = Number(cantidad);
  const nuevoStock = tipo === 'ENTRADA' ? prod.stock_actual + qty : prod.stock_actual - qty;
  if (nuevoStock < 0) {
    const err = new Error(`Stock insuficiente. Disponible: ${prod.stock_actual}, solicitado: ${qty}.`);
    err.status = 400;
    throw err;
  }

  await updateProduct(prod.id, { stock_actual: nuevoStock });

  if (!isSupabaseConfigured) {
    const mov = {
      id: memoryStore.nextMovementId++,
      producto_id: prod.id,
      usuario_id,
      tipo,
      cantidad: qty,
      observacion: observacion || '',
      fecha: new Date().toISOString()
    };
    memoryStore.movimientos.push(mov);
    return { movimiento: mov, stock_actualizado: nuevoStock };
  }

  const { data, error } = await supabase
    .from('movimientos')
    .insert([{
      producto_id: prod.id,
      usuario_id,
      tipo,
      cantidad: qty,
      observacion: observacion || ''
    }])
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return { movimiento: data, stock_actualizado: nuevoStock };
}

async function getAlerts() {
  const productos = await listProducts(true);
  return productos.filter((p) => p.stock_actual <= p.stock_minimo);
}

async function getReports() {
  const productos = await listProducts(true);
  const movimientos = await listMovements();
  const alertas = productos.filter((p) => p.stock_actual <= p.stock_minimo);
  const totalUnidades = productos.reduce((acc, p) => acc + Number(p.stock_actual), 0);

  return {
    generado_en: new Date().toISOString(),
    resumen: {
      total_productos: productos.length,
      total_unidades_bodega: totalUnidades,
      productos_en_alerta: alertas.length,
      total_movimientos_recientes: movimientos.length
    },
    alertas_stock_bajo: alertas,
    ultimos_movimientos: movimientos.slice(0, 15)
  };
}

async function exportBackup() {
  const usuarios = await listUsers();
  const productos = await listProducts(false);
  const movimientos = await listMovements();
  return {
    version_esquema: '1.0',
    exportado_en: new Date().toISOString(),
    origen: isSupabaseConfigured ? 'supabase-postgresql' : 'memory-store',
    datos: { usuarios, productos, movimientos }
  };
}

module.exports = {
  isSupabaseConfigured,
  seedDemoUsersIfEmpty,
  findUserByEmail,
  listUsers,
  createUser,
  updateUser,
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  uploadProductImage,
  listMovements,
  registerMovement,
  getAlerts,
  getReports,
  exportBackup
};
