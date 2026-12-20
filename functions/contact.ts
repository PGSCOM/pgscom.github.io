interface TurnstileResponse {
  success: boolean;
  'error-codes'?: string[];
}

interface TelegramResponse {
  ok: boolean;
  description?: string;
}

// Variables de entorno / secretos configurados en Cloudflare Pages.
interface Env {
  TURNSTILE_SECRET_KEY?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const contentType = request.headers.get('content-type') || '';
    let data: Record<string, string> = {};

    if (contentType.includes('application/json')) {
      data = await request.json();
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      const form = await request.formData();
      data = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
    } else {
      console.error('❌ Content-type no soportado:', contentType);
      return new Response(JSON.stringify({ ok: false, error: 'Unsupported content type' }), {
        status: 415,
        headers: { 'content-type': 'application/json' },
      });
    }

    // Límites de longitud: Telegram corta en 4096 caracteres y el body es input no confiable.
    // El navegador cuenta los saltos del textarea como \n para maxlength pero puede
    // enviarlos como \r\n: normalizar antes de medir para no rechazar un mensaje válido.
    if (data && typeof data.mensaje === 'string') data.mensaje = data.mensaje.replace(/\r\n?/g, '\n');
    const limites = { nombre: 100, email: 254, asunto: 200, mensaje: 3000 };
    const invalido = !data || typeof data !== 'object' ||
      Object.entries(limites).some(([k, max]) => typeof data[k] !== 'string' || data[k].length > max);
    if (invalido) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid fields' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }

    const { nombre, email, asunto, mensaje } = data;

    if (!nombre || !email || !asunto || !mensaje) {
      console.error('❌ Campos faltantes');
      return new Response(JSON.stringify({ ok: false, error: 'Missing fields' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      console.error('❌ Email inválido');
      return new Response(JSON.stringify({ ok: false, error: 'Invalid email' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }

    // Validar Turnstile
    const turnstileToken = data['cf-turnstile-response'];
    if (!turnstileToken) {
      console.error('❌ Token de Turnstile faltante');
      return new Response(JSON.stringify({ ok: false, error: 'Turnstile token missing' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }

    // Sin secret real no hay protección anti-bot: fallar en cerrado (nunca el secret de prueba).
    if (!env.TURNSTILE_SECRET_KEY) {
      console.error('❌ TURNSTILE_SECRET_KEY no configurada');
      return new Response(JSON.stringify({ ok: false, error: 'Server misconfigured' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }

    const ip = request.headers.get('CF-Connecting-IP');
    const formData = new FormData();
    formData.append('secret', env.TURNSTILE_SECRET_KEY);
    formData.append('response', turnstileToken);
    formData.append('remoteip', ip || '');

    const turnstileUrl = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
    const turnstileResult = await fetch(turnstileUrl, {
      body: formData,
      method: 'POST',
    });

    const turnstileOutcome: TurnstileResponse = await turnstileResult.json();
    if (!turnstileOutcome.success) {
      console.error('❌ Validación de Turnstile fallida:', turnstileOutcome);
      return new Response(JSON.stringify({ ok: false, error: 'Invalid Turnstile token' }), {
        status: 403,
        headers: { 'content-type': 'application/json' },
      });
    }

    // Enviar mensaje via Telegram Bot
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
      console.error('❌ Variables de entorno de Telegram NO configuradas');
      return new Response(JSON.stringify({ 
        ok: false, 
        error: 'Telegram no configurado. Contacta al administrador.' 
      }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }

    const tgApi = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;
    const text = [
      `✨ Nuevo contacto en PGSCOM`,
      ``,
      `👤 Nombre: ${nombre}`,
      `📧 Email: ${email}`,
      `📝 Asunto: ${asunto}`,
      ``,
      `💬 Mensaje:`,
      `${mensaje}`,
      ``,
      `🕐 ${new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' })}`,
    ].join('\n');

    const tgResp = await fetch(tgApi, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text,
        disable_web_page_preview: true,
      }),
    });

    const tgData: TelegramResponse = await tgResp.json();

    if (!tgResp.ok || !tgData.ok) {
      console.error('❌ Error de Telegram:', JSON.stringify(tgData));
      return new Response(JSON.stringify({ 
        ok: false, 
        error: 'Error al enviar mensaje a Telegram' 
      }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  } catch (error) {
    console.error('❌ Error en la función:', error);
    return new Response(JSON.stringify({ 
      ok: false, 
      error: 'Server error'
    }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }
};
