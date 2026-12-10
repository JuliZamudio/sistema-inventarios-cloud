document.addEventListener('DOMContentLoaded', () => {
  // Inicialización de componentes de Materialize CSS
  const sidenavs = document.querySelectorAll('.sidenav');
  M.Sidenav.init(sidenavs);

  const selects = document.querySelectorAll('select');
  M.FormSelect.init(selects);

  const modals = document.querySelectorAll('.modal');
  M.Modal.init(modals);

  const tabs = document.querySelectorAll('.tabs');
  M.Tabs.init(tabs);

  // Navegación entre vistas (SPA ligera)
  const navLinks = document.querySelectorAll('[data-vista]');
  const secciones = document.querySelectorAll('.vista-seccion');

  function mostrarVista(nombreVista) {
    secciones.forEach((sec) => {
      if (sec.id === `vista-${nombreVista}`) {
        sec.classList.remove('vista-oculta');
      } else {
        sec.classList.add('vista-oculta');
      }
    });

    document.querySelectorAll('.nav-item').forEach((li) => li.classList.remove('active'));
    document.querySelectorAll(`[data-vista="${nombreVista}"]`).forEach((el) => {
      if (el.parentElement) el.parentElement.classList.add('active');
    });
  }

  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const vista = link.getAttribute('data-vista');
      mostrarVista(vista);
      const sidenavInstance = M.Sidenav.getInstance(document.getElementById('mobile-nav'));
      if (sidenavInstance && sidenavInstance.isOpen) sidenavInstance.close();
    });
  });

  // Simulación visual de cambio de rol estático (Administrador vs Auxiliar de Bodega)
  const selectorRol = document.getElementById('selector-rol-demo');
  const etiquetaRol = document.getElementById('badge-rol-activo');
  const elementosAdmin = document.querySelectorAll('.solo-admin');

  if (selectorRol) {
    selectorRol.addEventListener('change', () => {
      const rol = selectorRol.value;
      etiquetaRol.textContent = rol;
      elementosAdmin.forEach((el) => {
        el.style.display = rol === 'Administrador' ? '' : 'none';
      });
      M.toast({ html: `Vista previa cambiada a rol: ${rol}` });
    });
  }

  // Retroalimentación visual en formularios de prototipo
  document.querySelectorAll('.form-demo').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      M.toast({ html: 'Diseño validado (la conexión Fetch API se integrará en GA6-AA4).' });
    });
  });
});
