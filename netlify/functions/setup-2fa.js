const admin = require('./_firebaseAdmin');
const speakeasy = require('speakeasy');

const firestore = admin.firestore();

/**
 * Netlify Function: /api/setup-2fa (se expone como /.netlify/functions/setup-2fa)
 *
 * - Verifica el idToken de Firebase recibido desde el cliente.
 * - Genera un secreto TOTP compatible con Google Authenticator.
 * - Guarda el secreto en la colección userSecrets/{uid} (no accesible al cliente)
 *   y marca en users/{uid} que el usuario tiene 2FA activo.
 * - Devuelve la URL otpauth para que el frontend genere un QR.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Método no permitido' }),
    };
  }

  try {
    const payload = JSON.parse(event.body || '{}');
    const idToken = payload.idToken;
    if (!idToken) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Debes enviar un idToken' }),
      };
    }

    // Validar el token emitido por Firebase Auth y recuperar uid/email
    const decoded = await admin.auth().verifyIdToken(idToken);
    const { uid, email } = decoded;

    // Generar el secreto TOTP
    const secret = speakeasy.generateSecret({
      name: `Pets App (${email || uid})`,
      issuer: 'Pets App',
    });

    // Guardar el secreto en un documento separado para impedir accesos desde clientes.
    const secretRef = firestore.collection('userSecrets').doc(uid);
    await secretRef.set(
      {
        totpSecret: secret.base32,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    // Marcar en el perfil del usuario que tiene 2FA habilitado
    await firestore.collection('users').doc(uid).set(
      {
        twoFactorEnabled: true,
        mfaEnrolled: true,
        twoFactorSetupAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    return {
      statusCode: 200,
      body: JSON.stringify({
        otpauth_url: secret.otpauth_url,
        base32: secret.base32,
      }),
    };
  } catch (error) {
    console.error('setup-2fa error', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message ?? 'Error interno' }),
    };
  }
};
