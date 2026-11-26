const COOKIE_NAME = "mlbkb_session";
const SESSION_SECONDS = 8 * 60 * 60;

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function hex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

async function makeSession(secret) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = String(expires);
  return `${payload}.${await sign(payload, secret)}`;
}

async function validSession(request, secret) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.split(";").map(v => v.trim()).find(v => v.startsWith(COOKIE_NAME + "="));
  if (!match) return false;

  const token = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
  const [expires, signature, extra] = token.split(".");
  if (!expires || !signature || extra || !/^\d+$/.test(expires)) return false;
  if (Number(expires) <= Math.floor(Date.now() / 1000)) return false;

  const expected = await sign(expires, secret);
  if (signature.length !== expected.length) return false;

  // Constant-time comparison for the fixed-length signature.
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= signature.charCodeAt(i) ^ expected.charCodeAt(i);
  return mismatch === 0;
}

function loginPage(message = "") {
  const safeMessage = String(message).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
  return new Response(`<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PIN MASTER LBKB</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f1f5f9;font:16px Segoe UI,Arial,sans-serif;color:#17324f}
.card{width:min(92vw,390px);background:white;border:1px solid #dbe4ef;border-radius:18px;padding:30px;box-shadow:0 12px 35px #0f27401a;text-align:center}
h1{font-size:24px;margin:0 0 6px;color:#12345a}.sub{color:#64748b;font-size:14px;margin-bottom:24px}
input{width:100%;padding:14px;border:1px solid #bfd0e2;border-radius:9px;font-size:24px;text-align:center;letter-spacing:10px;outline:none}
input:focus{border-color:#1769aa;box-shadow:0 0 0 3px #1769aa20}
button{width:100%;margin-top:14px;padding:13px;border:0;border-radius:9px;background:#1769aa;color:white;font-weight:700;font-size:15px;cursor:pointer}
#error{min-height:22px;color:#b91c1c;font-size:13px;margin-top:12px}
</style></head><body><main class="card"><h1>MASTER LBKB</h1><div class="sub">Masukkan PIN untuk membuka aplikasi</div>
<form id="f"><input id="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" minlength="6" autocomplete="current-password" placeholder="••••••" aria-label="PIN 6 digit" required><button id="go">MASUK</button></form>
<div id="error">${safeMessage}</div></main>
<script>
const form=document.getElementById('f'),pin=document.getElementById('pin'),btn=document.getElementById('go'),err=document.getElementById('error');
form.addEventListener('submit',async e=>{e.preventDefault();if(!/^\\d{6}$/.test(pin.value)){err.textContent='PIN harus terdiri dari 6 angka.';return}
btn.disabled=true;btn.textContent='MEMERIKSA...';err.textContent='';
try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin:pin.value})});const d=await r.json();if(r.ok&&d.ok){location.replace('/')}else{err.textContent=d.message||'PIN salah.';pin.value='';pin.focus()}}
catch(_){err.textContent='Tidak dapat terhubung. Coba lagi.'}
finally{btn.disabled=false;btn.textContent='MASUK'}
});
</script></body></html>`, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    if (!env.APP_PIN || !/^\d{6}$/.test(env.APP_PIN)) {
      return new Response("Konfigurasi PIN belum diatur di Cloudflare Worker Secrets.", { status: 503 });
    }

    if (url.pathname === "/api/login" && method === "POST") {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const limit = await env.LOGIN_LIMITER.limit({ key: ip });
      if (!limit.success) return json({ ok: false, message: "Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi." }, 429);

      let body;
      try { body = await request.json(); } catch { return json({ ok: false, message: "Permintaan tidak valid." }, 400); }
      if (typeof body.pin !== "string" || body.pin !== env.APP_PIN) {
        return json({ ok: false, message: "PIN salah. Silakan coba lagi." }, 401);
      }

      const token = await makeSession(env.APP_PIN);
      return json({ ok: true }, 200, {
        "Set-Cookie": `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`,
      });
    }

    if (url.pathname === "/api/logout" && method === "POST") {
      return json({ ok: true }, 200, {
        "Set-Cookie": `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`,
      });
    }

    if (method !== "GET" && method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { "Allow": "GET, HEAD, POST" } });
    }

    if (!(await validSession(request, env.APP_PIN))) {
      if (url.pathname.startsWith("/api/")) return json({ ok: false, message: "Sesi tidak berlaku." }, 401);
      return loginPage();
    }

    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "private, no-store");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("X-Frame-Options", "DENY");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};
