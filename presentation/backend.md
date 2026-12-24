# Presentasi Backend: Fondasi Ticketee

## Tanggung jawab
Backend mengelola aturan bisnis, autentikasi, data event dan pesanan, pembayaran, tiket elektronik, serta komunikasi dengan layanan eksternal.

## Struktur aplikasi
Ticketee dibangun dengan Laravel. Route web menghubungkan halaman Inertia dan aksi seperti login, registrasi, pengelolaan event, checkout, check-in, serta webhook pembayaran DOKU.

## Alur transaksi
1. Pengguna memilih event dan kuantitas tiket.
2. Backend memvalidasi jadwal, kuota, dan pengguna.
3. Checkout membuat/mengelola pesanan dan mengarahkan pembayaran.
4. Webhook DOKU memberi hasil pembayaran; backend memperbarui status dan menyiapkan e-tiket.

## Keamanan dan keandalan
Route terlindungi middleware autentikasi, beberapa aksi dibatasi laju permintaannya, dan endpoint pembayaran memvalidasi tanda tangan. Kepemilikan event/pesanan perlu diperiksa pada setiap aksi yang mengubah atau membaca data privat.

## Integrasi dan batas saat ini
Poster event disimpan melalui Supabase Storage. Postman saat ini mendokumentasikan API `/api/...` yang direncanakan, sedangkan route aktif yang diperiksa berada di `routes/web.php`; API REST terpisah belum diimplementasikan.

## Penutup
Backend menjaga aturan dan konsistensi data agar alur peserta dan panitia dapat berjalan aman dari browser hingga layanan pembayaran.
