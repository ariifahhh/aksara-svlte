# AKSARA · SvelteKit

Antara muka web AKSARA (AI Bahasa & Warisan Melayu) dengan rupa manuskrip: latar biru tua, kertas beige, emas dan jalur batik. Dibina dengan SvelteKit 3, Svelte 5 dan Motion. Font Inter, Cinzel dan Cormorant Garamond disertakan secara tempatan melalui Fontsource (OFL).

## Jalankan

Perlu Node.js 24+ dan npm.

```powershell
npm ci
npm run dev
```

Buka http://127.0.0.1:5173. `npm.cmd` boleh digunakan jika PowerShell menyekat skrip `npm.ps1`.

## Ciri

- Tanya AKSARA melalui API dengan Top-k, glos tepat dan tetapan LoRA; keadaan menunggu, ralat dan cuba semula.
- Jawapan, sumber dengan skor retriever asal, konteks mentah dan salin jawapan.
- Buku "Jelajah korpus" (19,284 peribahasa) yang boleh diselak, lompat A-Z dan dialog carian koleksi.
- Simpanan kegemaran (bintang, localStorage) dengan tab "Simpanan saya" yang boleh disalin atau dicetak.
- Kongsi: pautan `?q=...` dan kad poster untuk WhatsApp/Instagram (muat turun atau Web Share).
- Cadangan peribahasa semasa menaip, dari korpus setempat (tidak memanggil Hugging Face).
- Suara: baca peribahasa dan tanya melalui mikrofon (Web Speech API; kualiti bergantung pada peranti).
- Akronim AKSARA beranimasi, butang jeda animasi dan penghormatan kepada `prefers-reduced-motion`.

## Backend

```text
Browser → SvelteKit /api/answer → Warisan2026/QA_Proverbs /answer
Browser → SvelteKit /api/collection → salinan korpus tempatan
```

UI baharu tidak menjalankan Python, Qwen, FAISS atau model setempat. Ia menggunakan `@gradio/client` pada server Node untuk menghubungi backend asal. Pengguna tidak memerlukan akaun Hugging Face untuk backend awam. Soalan dan tetapan dihantar ke Hugging Face; tiada sejarah soalan disimpan oleh aplikasi ini.

`AKSARA_SPACE` boleh menukar ID backend. `HF_TOKEN` adalah pilihan untuk backend peribadi dan kekal pada server. Salin `.env.example` sebagai `.env` untuk pembangunan. Production Node boleh menggunakan `node --env-file=.env build` atau environment daripada host. Jangan commit token.

Respons backend mempunyai lima nilai: soalan, konteks, jawapan, latensi, log model. Aplikasi mengekalkan susunan sumber dan menganggap skor sebagai persamaan carian, bukan keyakinan jawapan. Backend boleh tidur, lambat atau memberikan padanan salah. Semak jawapan dengan sumber; `LoRA: ON` pada log ialah tetapan yang diminta, bukan pengesahan adapter dimuatkan.

## Model setempat (tanpa Hugging Face)

Secara lalai AKSARA memanggil Space `Warisan2026/QA_Proverbs`. Untuk menjalankan model di komputer sendiri (Qwen2.5-1.5B + LoRA + retriever + FAISS, CPU sahaja):

```bash
docker compose -f compose.yaml -f compose.local.yaml up --build
```

Buka http://localhost:3000. Folder `backend/` ialah salinan `app.py` Space asal. Semasa `docker build`, fail model dimuat turun daripada Space HF awam dan Qwen (lebih kurang 3.5 GB) dan dimasukkan ke dalam imej, jadi selepas itu backend berjalan tanpa internet. Tiada fail model dalam Git. Perlu kira-kira 6 GB RAM kosong dan 8 GB ruang cakera. Imej pertama lambat dibina; permintaan pertama lambat sedikit kerana model dimuat ke RAM.

Tanpa Docker: `cd backend && pip install -r requirements.txt` (dalam venv, Python 3.11), muat turun artifak ke `backend/artifacts`, jalankan `python app.py`, dan tetapkan `AKSARA_SPACE=http://127.0.0.1:7860` dalam `.env`. Backend lain juga boleh digunakan selagi ada titik akhir `/answer` yang menerima (soalan, top_k, ekstraksi, lora) dan memulangkan (soalan, konteks, jawapan, latensi, status).

## Maklum balas jawapan (👍 / 👎)

Pengguna boleh menandakan jawapan membantu atau tidak (dengan catatan pilihan). `POST /api/feedback` menyimpan rekod JSON (soalan, jawapan, tiga sumber teratas, tetapan, masa; tiada data peribahasa pengguna) ke:

- **Google Sheet** melalui `FEEDBACK_WEBHOOK_URL` (URL web app Google Apps Script), dan/atau
- **fail JSONL** `FEEDBACK_FILE` (lalai `./feedback/feedback.jsonl`; dalam Docker `/data/feedback.jsonl` pada volume `aksara-data`).

Skrip Apps Script untuk Google Sheet (Extensions → Apps Script → Deploy → Web app, akses "Anyone"):

```js
function doPost(e) {
  const r = JSON.parse(e.postData.contents);
  SpreadsheetApp.getActiveSheet().appendRow([r.time, r.vote, r.question, r.answer, r.note, r.sources.join(' | '), r.topK, r.lora, r.extraction]);
  return ContentService.createTextOutput('ok');
}
```

## Docker

Dockerfile berperingkat dan Compose sudah disediakan. Pasang/jalankan Docker Desktop dahulu, kemudian:

```powershell
docker compose up --build -d
```

Buka http://localhost:3000. Container menggunakan port dalaman 7860, berjalan sebagai pengguna bukan root dan mempunyai healthcheck `/api/health`.

Untuk domain awam, tetapkan `AKSARA_ORIGIN` sebelum build. SvelteKit 3 menetapkan origin semasa build; ubah nilai dan rebuild apabila domain bertukar.

```powershell
$env:AKSARA_ORIGIN = 'https://domain-anda.example'
docker compose up --build -d
```

Build terus tanpa Compose:

```powershell
docker build --build-arg AKSARA_ORIGIN=http://localhost:3000 -t aksara-svelte .
docker run --rm -p 3000:7860 -e AKSARA_SPACE=Warisan2026/QA_Proverbs aksara-svelte
```

Untuk reverse proxy, pastikan origin awam betul. Jika tiada origin tetap semasa build, `PROTOCOL_HEADER=x-forwarded-proto` boleh digunakan hanya di belakang proxy yang dipercayai dan menulis semula header itu. Jangan dedahkan token sebagai build argument. Image tidak memerlukan fail daripada folder Gradio.

## Semakan

```powershell
npm run check
npm test
npm run build
npm start
```

Semak server yang sedang berjalan (tambah `--live` untuk menghantar satu soalan kepada backend):

```powershell
node scripts/smoke.mjs http://127.0.0.1:5173 --live
```

`npm start` menghidupkan output production pada port 3000 secara lalai. `HOST` dan `PORT` boleh diubah pada runtime.

Docker belum diuji pada komputer pembangun ketika README ini ditulis.

## Struktur

- `src/routes/+page.svelte` — halaman dan interaksi.
- `src/app.css` — reka bentuk, animasi dan susun atur responsif.
- `src/lib/Logo.svelte`, `src/lib/Icon.svelte` — logo dan ikon.
- `src/lib/server/corpus.json` — data koleksi yang dijana daripada `artifacts/passages.jsonl` dalam Space (maksud berbilang digabungkan sebagai `1) ...; 2) ...`).
- `src/routes/api/answer/+server.ts` — sambungan server ke backend, validasi, had permintaan serentak dan timeout.
- `Dockerfile`, `compose.yaml` — konfigurasi container.

Backend dan korpus asal: https://huggingface.co/spaces/Warisan2026/QA_Proverbs

Rujukan framework: https://svelte.dev/docs/kit/adapter-node · https://motion.dev/docs/animate
