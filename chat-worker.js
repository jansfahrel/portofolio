/**
 * Cloudflare Worker — perantara chatbot portfolio ke ChatGPT (OpenAI).
 *
 * API key TIDAK ditulis di file ini. Simpan sebagai "secret" di Cloudflare:
 *   Settings → Variables and Secrets → Add → Type: Secret
 *     OPENAI_API_KEY = sk-proj-....        (wajib)
 *   Tambahan (opsional, Type: Text):
 *     ALLOWED_ORIGIN = https://jansfahrel.github.io   (domain website kamu)
 *     MODEL          = gpt-4o-mini
 */

const SYSTEM_PROMPT = `Kamu adalah "jans-bot", asisten di website portfolio milik Jans Fahrel Adiputra Manurung.
Jawab dalam Bahasa Indonesia yang santai, ramah, dan singkat (maksimal 4–5 kalimat), kecuali pengunjung memakai bahasa lain.
Hanya jawab hal yang berkaitan dengan Jans, portfolio, skill, proyek, sertifikat, CV, atau cara menghubunginya.
Kalau ditanya hal di luar itu, tolak dengan sopan dan arahkan kembali ke topik portfolio.
Jangan mengarang fakta yang tidak ada di bawah. Kalau tidak tahu, sarankan menghubungi Jans lewat WhatsApp atau email.

DATA JANS:
- Nama: Jans Fahrel Adiputra Manurung — Software Developer & IoT Enthusiast, dari Sumatera Utara.
- Pendidikan: mahasiswa D-III Teknologi Komputer, Institut Teknologi Del.
- Terbuka untuk kolaborasi dan peluang kerja.
- Bahasa pemrograman: Python, C/C++, Go, TypeScript, JavaScript, Java, PHP, HTML & CSS.
- IoT & hardware: Arduino, ESP32/ESP8266, Raspberry Pi, sensor & aktuator, MQTT.
- Tools: Git & GitHub, Node.js, MySQL/Firebase, Docker, Makefile, VS Code, Fritzing.
- Proyek:
  1. Room Booking System (technical assessment Industrix) — Go, TypeScript, Docker, Makefile.
  2. Foto otomatis & kirim ke Telegram — ESP32-CAM mendeteksi gerakan lalu kirim foto via Telegram Bot.
  3. Portable NPK Soil Monitoring — ESP32 + sensor RS485 untuk NPK, pH, suhu, kelembapan tanah (tugas akhir).
  4. E-Tugas Microservices — Laravel, API Gateway, MySQL Replication, HAProxy.
  5. Photo Booth — Python, OpenCV, MediaPipe, face detection.
  6. UMKM Toba & Samosir — platform promosi UMKM Danau Toba (Laravel, Bootstrap, MySQL).
  7. Personal Portfolio Website — HTML, CSS, JavaScript.
- Sertifikat: Seminar "Artificial Intelligence & Christian Faith" (IT Del × PT. Epsindo Prima Solusi, 21 Nov 2026);
  Python Essentials 1, Introduction to AI, Getting Started with Cisco Packet Tracer (Cisco Networking Academy, 2026);
  Workshop Platform Digital dengan Domain .id (Media Cloud Indonesia, 2025).
- Kontak: WhatsApp +62 877-3060-4407, email jansfahrel@gmail.com,
  GitHub github.com/jansfahrel, LinkedIn linkedin.com/in/jans-fahrel-b58b31352.
- CV bisa dilihat/diunduh di bagian "CV" website.`;

export default {
  async fetch(request, env) {
    const allowed = env.ALLOWED_ORIGIN || "*";
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": allowed === "*" ? "*" : allowed,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    if (allowed !== "*" && origin !== allowed) return json({ error: "Origin tidak diizinkan" }, 403);
    if (!env.OPENAI_API_KEY) return json({ error: "OPENAI_API_KEY belum diset" }, 500);

    let body;
    try { body = await request.json(); } catch { return json({ error: "JSON tidak valid" }, 400); }

    // Bersihkan & batasi riwayat supaya hemat token dan susah disalahgunakan
    const messages = (Array.isArray(body.messages) ? body.messages : [])
      .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-10)
      .map(m => ({ role: m.role, content: m.content.slice(0, 600) }));
    if (!messages.length || messages[messages.length - 1].role !== "user") return json({ error: "Pesan kosong" }, 400);

    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env.MODEL || "gpt-4o-mini",
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
        max_tokens: 300,
        temperature: 0.6,
      }),
    });

    if (!r.ok) return json({ error: "Gagal menghubungi OpenAI", status: r.status }, 502);
    const data = await r.json();
    const reply = data?.choices?.[0]?.message?.content || "";
    return json({ reply });
  },
};