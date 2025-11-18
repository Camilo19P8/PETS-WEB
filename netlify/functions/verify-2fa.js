const admin = require('./_firebaseAdmin');
const speakeasy = require('speakeasy');

const firestore = admin.firestore();

/**
 * Netlify Function: /api/verify-2fa (/.netlify/functions/verify-2fa)
 *
 * - Verifica idToken para confirmar la identidad del usuario.
 * - Recupera el secreto almacenado en userSecrets/{uid}.
 * - Valida el código TOTP enviado por el cliente.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ success: false, error: 'Método no permitido' }),
    };
  }

  try {
    const payload = JSON.parse(event.body || '{}');
    const { idToken, code } = payload;
    if (!idToken || !code) {
      return {
        statusCode: 400,
        body: JSON.stringify({ success: false, error: 'Faltan idToken o code' }),
      };
    }

    // Confirmar que el token es válido
    const decoded = await admin.auth().verifyIdToken(idToken);
    const { uid } = decoded;

    // Traer el secreto guardado para el usuario
    const secretDoc = await firestore.collection('userSecrets').doc(uid).get();
    const secret = secretDoc.data()?.totpSecret;
    if (!secret) {
      return {
        statusCode: 400,
        body: JSON.stringify({ success: false, error: '2FA no configurado' }),
      };
    }

    // Validar el código TOTP
    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token: code,
      window: 1, // permite +/- 30s de tolerancia
    });

    if (!verified) {
      return {
        statusCode: 200,
        body: JSON.stringify({ success: false, error: 'Código inválido' }),
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ success: true }),
    };
  } catch (error) {
    console.error('verify-2fa error', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, error: error.message ?? 'Error interno' }),
    };
  }
};
