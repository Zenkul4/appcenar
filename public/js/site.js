// Comportamiento mínimo de la interfaz (las validaciones reales están en el servidor).
document.addEventListener('DOMContentLoaded', () => {
  // Checkout: el botón "Pedir" se habilita al seleccionar una dirección
  const orderButton = document.getElementById('orderButton');
  document.querySelectorAll('.address-radio').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (orderButton) orderButton.disabled = false;
    });
  });

  // Administradores: el modal de confirmación recibe la acción del botón pulsado
  const statusModal = document.getElementById('statusModal');
  if (statusModal) {
    statusModal.addEventListener('show.bs.modal', (event) => {
      const button = event.relatedTarget;
      document.getElementById('statusForm').action = button.dataset.action;
      document.getElementById('statusValue').value = button.dataset.active;
      document.getElementById('statusMessage').textContent = button.dataset.message;
    });
  }
});
