// chat-worker.js (Cloudflare Worker untuk Gemini API)
export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    try {
      const { messages } = await request.json();

      const contents = messages.map(msg => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }]
      }));

      const geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${env.GEMINI_API_KEY}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{
              text: "Kamu adalah jans-bot, asisten AI yang cerdas, ramah, santai, dan serba tahu di dalam website portofolio Jans Fahrel Adiputra Manurung. Kamu bebas menjawab pertanyaan apa saja dari pengguna—mulai dari topik umum, teknologi, coding, IoT, rekomendasi kuliah, hingga obrolan santai—dalam bahasa Indonesia yang natural. Jika pengguna bertanya tentang Jans Fahrel (Software Developer & IoT Enthusiast dari Sumatera Utara), bantu jelaskan dengan ramah dan arahkan mereka untuk menghubungi lewat WhatsApp atau melihat bagian proyek/CV di web ini."
            }]
          },
          contents: contents,
          generationConfig: {
            temperature: 0.7,
          }
        }),
      });

      const data = await geminiResponse.json();

      if (!geminiResponse.ok) {
        throw new Error(data.error?.message || "Gagal mengambil respons dari Gemini API");
      }

      const reply = data.candidates && data.candidates[0]?.content?.parts?.[0]?.text 
        ? data.candidates[0].content.parts[0].text 
        : "Maaf, tidak ada respons dari AI.";

      return new Response(JSON.stringify({ reply }), {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      });
    } catch (err) {
      return new Response(JSON.stringify({ reply: "Maaf, koneksi ke server AI sedang bermasalah." }), {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }
  },
};