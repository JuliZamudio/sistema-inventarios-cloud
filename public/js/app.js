document.addEventListener('DOMContentLoaded', () => {
  const API_BASE = window.location.origin.startsWith('http')
    ? window.location.origin
    : 'http://localhost:3000';

  const TOKEN_KEY = 'inventarios_cloud_token';
  const USER_KEY = 'inventarios_cloud_user';

  // Inicialización de componentes de Materialize CSS
  M.Sidenav.init(document.querySelectorAll('.sidenav'));
  M.FormSelect.init(document.querySelectorAll('select'));
  M.Modal.init(document.querySelectorAll('.modal'));

  const secciones = document.querySelectorAll('.vista-seccion');
  const navLinks = document.querySelectorAll('[data-vista]');

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(token, usuario) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(usuario));
    actualizarUISesion();
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    actualizarUISesion();
  }

  async function apiFetch(path, options = {}) {
    const token = getToken();
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) {
        clearSession();
      }
      throw new Error(data.mensaje || `Error HTTP ${res.status}`);
    }
    return data;
  }

  function mostrarVista(nombreVista) {
    secciones.forEach((sec) => {
      sec.classList.toggle('vista-oculta', sec.id !== `vista-${nombreVista}`);
    });
    document.querySelectorAll('.nav-item').forEach((li) => li.classList.remove('active'));
    document.querySelectorAll(`[data-vista="${nombreVista}"]`).forEach((el) => {
      if (el.parentElement) el.parentElement.classList.add('active');
    });
  }

  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      mostrarVista(link.getAttribute('data-vista'));
      const sidenav = M.Sidenav.getInstance(document.getElementById('mobile-nav'));
      if (sidenav && sidenav.isOpen) sidenav.close();
    });
  });

  function actualizarUISesion() {
    const user = getUser();
    const badge = document.getElementById('badge-rol-activo');
    const info = document.getElementById('usuario-sesion-info');
    const btnSalir = document.getElementById('btn-cerrar-sesion');
    const banner = document.getElementById('banner-login');
    const sideNombre = document.getElementById('sidenav-user-nombre');
    const sideRol = document.getElementById('sidenav-user-rol');
    const soloAdmin = document.querySelectorAll('.solo-admin');

    if (user && getToken()) {
      badge.textContent = user.rol;
      info.textContent = `${user.nombre} (${user.rol})`;
      sideNombre.textContent = user.nombre;
      sideRol.textContent = `${user.email} — ${user.rol}`;
      btnSalir.style.display = 'inline-block';
      banner.style.display = 'none';
      const esAdmin = user.rol === 'Administrador';
      soloAdmin.forEach((el) => {
        el.style.display = esAdmin ? '' : 'none';
      });
    } else {
      badge.textContent = 'Iniciar Sesión';
      info.textContent = 'Sesión no iniciada';
      sideNombre.textContent = 'Inventarios Cloud';
      sideRol.textContent = 'Inicia sesión para operar';
      btnSalir.style.display = 'none';
      banner.style.display = 'block';
      soloAdmin.forEach((el) => {
        el.style.display = 'none';
      });
    }
  }

  async function verificarSalud() {
    const badge = document.getElementById('estado-conexion');
    try {
      const data = await apiFetch('/health');
      badge.textContent = `API Activa (${data.storage_mode})`;
      badge.className = 'chip-estado chip-ok';
    } catch {
      badge.textContent = 'API Desconectada';
      badge.className = 'chip-estado chip-bajo';
    }
  }

  async function cargarProductos() {
    const tbody = document.getElementById('tbody-productos');
    const selectMov = document.getElementById('mov-producto');
    const user = getUser();
    const esAdmin = user && user.rol === 'Administrador';

    try {
      const res = await apiFetch('/api/v1/productos');
      const productos = res.data || [];

      if (productos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="center-align grey-text">No hay productos registrados.</td></tr>';
      } else {
        tbody.innerHTML = productos.map((p) => {
          const bajo = p.stock_actual <= p.stock_minimo;
          const imgHtml = p.imagen_url
            ? `<img src="${p.imagen_url}" alt="${p.nombre}" class="thumb-producto">`
            : '<i class="material-icons grey-text">image_not_supported</i>';
          const btnDesactivar = esAdmin
            ? `<button class="btn-small red lighten-1 btn-desactivar-prod" data-id="${p.id}" title="Desactivar"><i class="material-icons">delete</i></button>`
            : '';
          return `
            <tr>
              <td>${imgHtml}</td>
              <td>${p.codigo}</td>
              <td>${p.nombre}</td>
              <td>${p.stock_actual}</td>
              <td>${p.stock_minimo}</td>
              <td><span class="chip-estado ${bajo ? 'chip-bajo' : 'chip-ok'}">${bajo ? 'Bajo' : 'Normal'}</span></td>
              <td class="solo-admin" style="${esAdmin ? '' : 'display:none;'}">${btnDesactivar}</td>
            </tr>
          `;
        }).join('');
      }

      selectMov.innerHTML = '<option value="" disabled selected>Selecciona un producto</option>' +
        productos.map((p) => `<option value="${p.id}">${p.codigo} — ${p.nombre} (Stock: ${p.stock_actual})</option>`).join('');
      M.FormSelect.init(selectMov);

      document.querySelectorAll('.btn-desactivar-prod').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          try {
            await apiFetch(`/api/v1/productos/${id}`, { method: 'DELETE' });
            M.toast({ html: 'Producto desactivado correctamente' });
            await cargarTodo();
          } catch (err) {
            M.toast({ html: err.message });
          }
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7" class="center-align red-text">${err.message}</td></tr>`;
    }
  }

  async function cargarDashboardYAlertas() {
    if (!getToken()) return;
    try {
      const [rep, alertas] = await Promise.all([
        apiFetch('/api/v1/reportes'),
        apiFetch('/api/v1/alertas')
      ]);

      document.getElementById('kpi-productos').textContent = rep.resumen?.total_productos ?? 0;
      document.getElementById('kpi-unidades').textContent = rep.resumen?.unidades_totales ?? 0;
      document.getElementById('kpi-alertas').textContent = alertas.total_alertas ?? 0;

      const tbody = document.getElementById('tbody-alertas');
      const lista = alertas.data || [];
      if (lista.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="center-align green-text">Todo el inventario está por encima del stock mínimo.</td></tr>';
      } else {
        tbody.innerHTML = lista.map((a) => `
          <tr>
            <td>${a.codigo}</td>
            <td>${a.nombre}</td>
            <td>${a.categoria || 'General'}</td>
            <td>${a.stock_actual}</td>
            <td>${a.stock_minimo}</td>
            <td><span class="chip-estado chip-bajo">Stock Bajo</span></td>
          </tr>
        `).join('');
      }
    } catch (err) {
      M.toast({ html: `Error cargando resumen: ${err.message}` });
    }
  }

  async function cargarMovimientos() {
    if (!getToken()) return;
    const tbody = document.getElementById('tbody-movimientos');
    try {
      const res = await apiFetch('/api/v1/movimientos');
      const movs = res.data || [];
      if (movs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="center-align grey-text">Sin movimientos registrados aún.</td></tr>';
      } else {
        tbody.innerHTML = movs.slice(0, 15).map((m) => `
          <tr>
            <td>${new Date(m.fecha).toLocaleString('es-CO')}</td>
            <td>ID #${m.producto_id}</td>
            <td><span class="chip-estado ${m.tipo === 'ENTRADA' ? 'chip-ok' : 'chip-bajo'}">${m.tipo}</span></td>
            <td>${m.cantidad}</td>
            <td>${m.observacion || '-'}</td>
          </tr>
        `).join('');
      }
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5" class="center-align red-text">${err.message}</td></tr>`;
    }
  }

  async function cargarUsuarios() {
    const user = getUser();
    if (!getToken() || !user || user.rol !== 'Administrador') return;
    const tbody = document.getElementById('tbody-usuarios');
    try {
      const res = await apiFetch('/api/v1/usuarios');
      const usuarios = res.data || [];
      tbody.innerHTML = usuarios.map((u) => `
        <tr>
          <td>${u.nombre}</td>
          <td>${u.email}</td>
          <td>${u.rol}</td>
          <td><span class="chip-estado ${u.activo ? 'chip-ok' : 'chip-bajo'}">${u.activo ? 'Activo' : 'Inactivo'}</span></td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="4" class="center-align red-text">${err.message}</td></tr>`;
    }
  }

  async function cargarTodo() {
    await cargarProductos();
    if (getToken()) {
      await Promise.all([
        cargarDashboardYAlertas(),
        cargarMovimientos(),
        cargarUsuarios()
      ]);
    }
  }

  // Login (RF-01)
  document.getElementById('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-pass').value;
    try {
      const data = await apiFetch('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      setSession(data.token, data.usuario);
      const modal = M.Modal.getInstance(document.getElementById('modal-login'));
      if (modal) modal.close();
      M.toast({ html: `Bienvenido, ${data.usuario.nombre} (${data.usuario.rol})` });
      await cargarTodo();
    } catch (err) {
      M.toast({ html: err.message });
    }
  });

  // Cerrar sesión
  document.getElementById('btn-cerrar-sesion').addEventListener('click', () => {
    clearSession();
    mostrarVista('resumen');
    M.toast({ html: 'Sesión cerrada correctamente.' });
  });

  // Crear producto + subir imagen <= 2 MB (RF-03 / RF-08 / RNF-12)
  document.getElementById('form-producto').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!getToken()) return M.toast({ html: 'Debes iniciar sesión primero.' });

    const fileInput = document.getElementById('prod-imagen');
    const file = fileInput.files[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        return M.toast({ html: 'Formato inválido. Usa JPG, PNG o WebP.' });
      }
      if (file.size > 2 * 1024 * 1024) {
        return M.toast({ html: 'La imagen supera el máximo de 2 MB (RNF-12).' });
      }
    }

    const payload = {
      codigo: document.getElementById('prod-codigo').value.trim(),
      nombre: document.getElementById('prod-nombre').value.trim(),
      descripcion: document.getElementById('prod-descripcion').value.trim(),
      categoria: document.getElementById('prod-categoria').value.trim() || 'General',
      stock_actual: Number(document.getElementById('prod-stock').value),
      stock_minimo: Number(document.getElementById('prod-minimo').value)
    };

    try {
      const created = await apiFetch('/api/v1/productos', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      if (file && created.data?.id) {
        const fd = new FormData();
        fd.append('imagen', file);
        await apiFetch(`/api/v1/productos/${created.data.id}/imagen`, {
          method: 'POST',
          body: fd
        });
      }

      e.target.reset();
      M.toast({ html: 'Producto guardado en la nube correctamente.' });
      await cargarTodo();
    } catch (err) {
      M.toast({ html: err.message });
    }
  });

  // Registrar movimiento (RF-04)
  document.getElementById('form-movimiento').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!getToken()) return M.toast({ html: 'Debes iniciar sesión primero.' });

    const payload = {
      producto_id: Number(document.getElementById('mov-producto').value),
      tipo: document.getElementById('mov-tipo').value,
      cantidad: Number(document.getElementById('mov-cantidad').value),
      observacion: document.getElementById('mov-obs').value.trim()
    };

    try {
      const res = await apiFetch('/api/v1/movimientos', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      M.toast({ html: `Movimiento registrado. Stock actualizado: ${res.stock_actualizado}` });
      document.getElementById('mov-obs').value = '';
      await cargarTodo();
    } catch (err) {
      M.toast({ html: err.message });
    }
  });

  // Reportes consolidados (RF-06)
  document.getElementById('btn-actualizar-reporte').addEventListener('click', async () => {
    if (!getToken()) return M.toast({ html: 'Debes iniciar sesión primero.' });
    const cont = document.getElementById('contenedor-reporte');
    try {
      const rep = await apiFetch('/api/v1/reportes');
      const r = rep.resumen || {};
      cont.innerHTML = `
        <div class="row">
          <div class="col s12 m3"><strong>Productos:</strong> ${r.total_productos ?? 0}</div>
          <div class="col s12 m3"><strong>Unidades:</strong> ${r.unidades_totales ?? 0}</div>
          <div class="col s12 m3"><strong>Stock Bajo:</strong> ${r.productos_bajo_minimo ?? 0}</div>
          <div class="col s12 m3"><strong>Movimientos:</strong> ${r.total_movimientos ?? 0}</div>
        </div>
        <p class="grey-text">Generado el ${new Date(rep.generado_en).toLocaleString('es-CO')}</p>
      `;
      M.toast({ html: 'Reporte consolidado actualizado.' });
    } catch (err) {
      M.toast({ html: err.message });
    }
  });

  // Crear usuario (RF-02 - solo Admin)
  document.getElementById('form-usuario').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      nombre: document.getElementById('usr-nombre').value.trim(),
      email: document.getElementById('usr-email').value.trim(),
      password: document.getElementById('usr-pass').value,
      rol: document.getElementById('usr-rol').value
    };
    try {
      await apiFetch('/api/v1/usuarios', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      e.target.reset();
      M.FormSelect.init(document.getElementById('usr-rol'));
      M.toast({ html: 'Usuario creado correctamente.' });
      await cargarUsuarios();
    } catch (err) {
      M.toast({ html: err.message });
    }
  });

  // Exportar respaldo JSON (RF-09 - solo Admin)
  document.getElementById('btn-exportar-json').addEventListener('click', async () => {
    try {
      const backup = await apiFetch('/api/v1/respaldos/exportar');
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `respaldo-inventarios-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      M.toast({ html: 'Respaldo JSON descargado.' });
    } catch (err) {
      M.toast({ html: err.message });
    }
  });

  // Arranque inicial
  actualizarUISesion();
  verificarSalud();
  cargarTodo();
});
