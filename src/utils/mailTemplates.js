const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function layout(title, body) {
  return `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #eee;border-radius:8px;overflow:hidden">
    <div style="background:#dc3545;color:#fff;padding:16px 24px;font-size:20px;font-weight:bold">AppCenar</div>
    <div style="padding:24px;color:#333">
      <h2 style="margin-top:0">${escapeHtml(title)}</h2>
      ${body}
    </div>
  </div>`;
}

export function activationEmail(name, link) {
  return layout(
    'Activa tu cuenta',
    `<p>Hola ${escapeHtml(name)}, gracias por registrarte en AppCenar.</p>
     <p>Para activar tu cuenta haz clic en el siguiente botón:</p>
     <p><a href="${link}" style="background:#dc3545;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Activar cuenta</a></p>
     <p style="font-size:12px;color:#777">Si el botón no funciona copia este enlace: ${link}</p>`
  );
}

export function resetPasswordEmail(name, link) {
  return layout(
    'Restablecer contraseña',
    `<p>Hola ${escapeHtml(name)}, recibimos una solicitud para restablecer tu contraseña.</p>
     <p><a href="${link}" style="background:#dc3545;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Cambiar contraseña</a></p>
     <p style="font-size:12px;color:#777">Si no solicitaste este cambio ignora este correo. Enlace: ${link}</p>`
  );
}
