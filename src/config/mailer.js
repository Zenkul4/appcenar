import nodemailer from 'nodemailer';
import { env } from './env.js';

// Correos enviados cuando no hay SMTP configurado (los usa el smoke test y el modo sin credenciales)
export const outbox = [];

/**
 * Transporte de Nodemailer que envía por la API HTTPS de Brevo.
 * Se usa en Railway, que bloquea los puertos SMTP (465/587) en sus planes Trial, Free y Hobby.
 */
function brevoTransport(apiKey) {
  return {
    name: 'brevo-api',
    version: '1.0.0',
    async send(mail, callback) {
      try {
        const { name, address } = parseAddress(mail.data.from);
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            sender: { name: name || 'AppCenar', email: address },
            to: [{ email: String(mail.data.to) }],
            subject: mail.data.subject,
            htmlContent: mail.data.html,
          }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(`Brevo respondió ${res.status}: ${body.message || 'error'}`);
        callback(null, { messageId: body.messageId, response: `Brevo ${res.status}` });
      } catch (err) {
        callback(err);
      }
    },
  };
}

function parseAddress(from) {
  const match = /^\s*"?([^"<]*)"?\s*<([^>]+)>\s*$/.exec(from || '');
  return match ? { name: match[1].trim(), address: match[2].trim() } : { name: '', address: String(from).trim() };
}

const useBrevo = Boolean(env.mail.brevoApiKey);
const useSmtp = !useBrevo && Boolean(env.mail.host && env.mail.user && env.mail.pass);

let transporter;
if (useBrevo) {
  transporter = nodemailer.createTransport(brevoTransport(env.mail.brevoApiKey));
} else if (useSmtp) {
  transporter = nodemailer.createTransport({
    host: env.mail.host,
    port: env.mail.port,
    secure: env.mail.secure,
    auth: { user: env.mail.user, pass: env.mail.pass },
  });
} else {
  transporter = nodemailer.createTransport({ jsonTransport: true });
}

export async function sendMail({ to, subject, html }) {
  const message = { from: env.mail.from, to, subject, html };
  try {
    const info = await transporter.sendMail(message);
    if (!useSmtp && !useBrevo) {
      outbox.push(message);
      console.log(`[mail] (sin SMTP configurado) Para: ${to} | Asunto: ${subject}`);
      const link = html.match(/href="([^"]+)"/);
      if (link) console.log(`[mail] Enlace: ${link[1]}`);
    }
    return info;
  } catch (err) {
    // El envío fallido no debe romper el registro; se registra para diagnóstico.
    console.error(`[mail] Error enviando correo a ${to}: ${err.message}`);
    return null;
  }
}
