const admin = require('firebase-admin');

/**
 * Inicializa Firebase Admin usando las credenciales disponibles.
 *
 * Se intenta en este orden:
 * 1. JSON completo en FIREBASE_SERVICE_ACCOUNT (string).
 * 2. Par FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY.
 * 3. Credenciales por defecto (GOOGLE_APPLICATION_CREDENTIALS o entorno).
 */
if (!admin.apps.length) {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const projectId = process.env.FIREBASE_PROJECT_ID;

  if (serviceAccountJson) {
    const credentials = JSON.parse(serviceAccountJson);
    admin.initializeApp({
      credential: admin.credential.cert(credentials),
    });
  } else if (clientEmail && privateKey && projectId) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
  } else {
    // Utiliza Application Default Credentials (por ejemplo, GOOGLE_APPLICATION_CREDENTIALS)
    admin.initializeApp();
  }
}

module.exports = admin;
