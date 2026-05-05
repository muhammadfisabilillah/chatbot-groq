const fs = require("fs");
const path = require("path");

// ── ANSI colors ──
const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const GREEN = "\x1b[32m";
const RED = "\x1b[31m";
const YELLOW = "\x1b[33m";
const CYAN = "\x1b[36m";

const pass = (msg) => console.log(`  ${GREEN}✓${RESET} ${msg}`);
const fail = (msg) => console.log(`  ${RED}✗${RESET} ${msg}`);
const warn = (msg) => console.log(`  ${YELLOW}⚠${RESET} ${msg}`);
const info = (msg) => console.log(`    ${CYAN}→${RESET} ${msg}`);

// ── Paths ──
const ENV_PATH = path.join(__dirname, "..", ".env");
const GROQ_SERVICE_PATH = path.join(__dirname, "..", "src", "services", "groqService.ts");

// ── Models to test ──
const MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-70b-versatile",
  "mixtral-8x7b-32768",
];

async function testModel(apiKey, model) {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Hi" }],
        max_tokens: 10,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.error?.message || `HTTP ${res.status}` };
    }

    const data = await res.json();
    const reply = data.choices?.[0]?.message?.content || "";
    return { ok: true, reply };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function main() {
  console.log(`\n${BOLD}======================================${RESET}`);
  console.log(`${BOLD}   Groq AI Chatbot Health Check${RESET}`);
  console.log(`${BOLD}======================================${RESET}`);

  let allPassed = true;

  // ── Test 1: API Key ──
  console.log(`\n${BOLD}[1/4] API Key${RESET}`);
  let apiKey = null;

  if (!fs.existsSync(ENV_PATH)) {
    fail("File .env tidak ditemukan!");
    info("Buat file .env di root project dengan isi:");
    info("VITE_GROQ_API_KEY=your_api_key_here");
    allPassed = false;
  } else {
    pass("File .env ditemukan");
    const envContent = fs.readFileSync(ENV_PATH, "utf8");
    const match = envContent.match(/VITE_GROQ_API_KEY\s*=\s*(.+)/);

    if (!match || !match[1]) {
      fail("VITE_GROQ_API_KEY tidak ditemukan di .env!");
      allPassed = false;
    } else {
      apiKey = match[1].trim();
      if (apiKey === "paste_your_groq_api_key_here") {
        warn("API Key masih placeholder!");
        info("Ganti dengan API Key asli dari https://console.groq.com/keys");
        allPassed = false;
      } else if (!apiKey.startsWith("gsk_")) {
        warn("API Key tidak dimulai dengan 'gsk_'");
        info("Pastikan API Key yang Anda salin benar");
        allPassed = false;
      } else {
        pass("Format API Key valid (diawali gsk_)");
      }
    }
  }

  // ── Test 2: Internet connectivity ──
  console.log(`\n${BOLD}[2/4] Koneksi Internet${RESET}`);
  try {
    const res = await fetch("https://www.google.com", { method: "HEAD", signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      pass("Koneksi internet aktif");
    } else {
      fail(`Respons tidak normal: HTTP ${res.status}`);
      allPassed = false;
    }
  } catch (err) {
    fail("Tidak dapat terhubung ke internet!");
    info(`Error: ${err.message}`);
    info("Periksa koneksi WiFi/LAN Anda");
    allPassed = false;
  }

  // ── Test 3: Groq API reachable ──
  console.log(`\n${BOLD}[3/4] Koneksi ke Server Groq${RESET}`);
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", { method: "GET", signal: AbortSignal.timeout(5000) });
    pass(`Server Groq API dapat dijangkau (HTTP ${res.status})`);
  } catch (err) {
    fail("Tidak dapat terhubung ke server Groq API!");
    info(`Error: ${err.message}`);
    info("Kemungkinan koneksi diblokir oleh firewall atau proxy kampus");
    allPassed = false;
  }

  // ── Test 4: Test multiple models ──
  console.log(`\n${BOLD}[4/4] Validasi API Key & Model${RESET}`);

  if (!apiKey || apiKey === "paste_your_groq_api_key_here") {
    warn("Skipped — API Key belum diisi");
  } else {
    console.log(`  Testing ${MODELS.length} model...`);
    let workingModel = null;

    for (const model of MODELS) {
      const result = await testModel(apiKey, model);
      if (result.ok) {
        pass(`${model} ${GREEN}WORKS${RESET} — Respons: "${result.reply}"`);
        if (!workingModel) workingModel = model;
      } else {
        const shortErr = result.error.length > 60 ? result.error.substring(0, 60) + "..." : result.error;
        fail(`${model} ${RED}FAILED${RESET} — ${shortErr}`);
      }
    }

    if (workingModel) {
      // Read current groqService.ts to check which model is used
      if (fs.existsSync(GROQ_SERVICE_PATH)) {
        const serviceContent = fs.readFileSync(GROQ_SERVICE_PATH, "utf8");
        const modelMatch = serviceContent.match(/const MODEL\s*=\s*"([^"]+)"/);
        const currentModel = modelMatch ? modelMatch[1] : "unknown";

        if (currentModel === workingModel) {
          pass(`groqService.ts sudah menggunakan model yang benar: ${workingModel}`);
        } else {
          warn(`groqService.ts menggunakan "${currentModel}" tapi yang berfungsi adalah "${workingModel}"`);
          info(`Mengupdate groqService.ts ke model: ${workingModel}...`);
          const updated = serviceContent.replace(
            /const MODEL\s*=\s*"[^"]+"/,
            `const MODEL = "${workingModel}"`
          );
          fs.writeFileSync(GROQ_SERVICE_PATH, updated);
          pass(`groqService.ts berhasil diupdate ke: ${workingModel}`);
          info("Restart dev server (npm run dev) agar perubahan diterapkan");
        }
      }
    } else {
      allPassed = false;
      console.log("");
      fail("Tidak ada model yang berfungsi dengan API Key ini!");
      info("Kemungkinan penyebab:");
      info("  1. API Key tidak valid — buat key baru di https://console.groq.com/keys");
      info("  2. Rate limit tercapai — tunggu beberapa menit lalu coba lagi");
      info("  3. Model sudah deprecated — cek https://console.groq.com/docs/models");
    }
  }

  // ── Summary ──
  console.log(`\n${BOLD}======================================${RESET}`);
  if (allPassed) {
    console.log(`${GREEN}${BOLD}  Semua pengecekan PASSED!${RESET}`);
    console.log(`  Chatbot seharusnya berfungsi normal.`);
    console.log(`  Jalankan: npm run dev`);
  } else {
    console.log(`${RED}${BOLD}  Ada masalah yang perlu diperbaiki!${RESET}`);
    console.log(`  Perbaiki error di atas lalu jalankan ulang:`);
    console.log(`  npm run health:check`);
  }
  console.log(`${BOLD}======================================${RESET}\n`);
}

main();