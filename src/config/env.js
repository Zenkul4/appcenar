import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';
const port = Number(process.env.PORT) || 3000;

const dbUris = {
  development: process.env.DB_URI_DEVELOPMENT,
  qa: process.env.DB_URI_QA,
};

export const env = {
  nodeEnv,
  port,
  appUrl: (process.env.APP_URL || `http://localhost:${port}`).replace(/\/$/, ''),
  // DB_URI permite sobreescribir la conexión (lo usa el smoke test con una BD en memoria)
  dbUri: process.env.DB_URI || dbUris[nodeEnv],
  sessionSecret: process.env.SESSION_SECRET || 'appcenar-session-secret',
  jwtSecret: process.env.JWT_SECRET || 'appcenar-jwt-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  tokenExpiresHours: Number(process.env.TOKEN_EXPIRES_HOURS) || 24,
  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB) || 2,
  mail: {
    host: process.env.MAIL_HOST,
    port: Number(process.env.MAIL_PORT) || 465,
    secure: (process.env.MAIL_SECURE ?? 'true') === 'true',
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
    from: process.env.MAIL_FROM || 'AppCenar <no-reply@appcenar.com>',
    // Railway bloquea SMTP en sus planes Trial/Free/Hobby: ahí se envía por la API HTTPS de Brevo
    brevoApiKey: process.env.BREVO_API_KEY,
  },
  defaultAdmin: {
    userName: process.env.DEFAULT_ADMIN_USERNAME || 'admin',
    email: (process.env.DEFAULT_ADMIN_EMAIL || 'admin@appcenar.com').toLowerCase(),
    password: process.env.DEFAULT_ADMIN_PASSWORD || 'P@ssw0rd!',
    firstName: process.env.DEFAULT_ADMIN_FIRSTNAME || 'Administrador',
    lastName: process.env.DEFAULT_ADMIN_LASTNAME || 'Principal',
    phone: process.env.DEFAULT_ADMIN_PHONE || '8090000000',
    idCard: process.env.DEFAULT_ADMIN_IDCARD || '00000000000',
  },
};

if (!env.dbUri) {
  throw new Error(
    `No hay cadena de conexión para el entorno "${nodeEnv}". Define DB_URI_${nodeEnv.toUpperCase()} en el archivo .env`
  );
}
