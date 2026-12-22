# Presentasi Project Lead: API Ticketee

## Tujuan
Menjelaskan kontrak API yang direncanakan untuk Ticketee dan status implementasinya saat ini.

## Gambaran API
Dokumen OpenAPI 3.1 dan koleksi Postman menggambarkan REST API untuk autentikasi, event, pemesanan tiket, dan dashboard. Klien terlindungi memakai Bearer token.

## Kelompok endpoint yang didokumentasikan
- Auth: daftar, login, profil, dan pencabutan token.
- Events: daftar event publik, detail, buat, ubah, dan hapus.
- Orders: checkout, daftar pesanan, dan detail pesanan.
- Dashboard: ringkasan data pengguna.

## Catatan status dan akurasi
Spesifikasi ini adalah rancangan untuk arsitektur terpisah. Aplikasi Laravel saat ini memakai route web dan Inertia; route API `/api/...` yang tercantum belum tersedia di `routes/api.php`. Karena itu, request Postman belum dapat dianggap sebagai API aktif.

## Rekomendasi
Sebelum integrasi klien, sepakati endpoint dan format respons, implementasikan autentikasi/otorisasi, lalu uji setiap request Postman terhadap server. Perbarui spesifikasi hanya berdasarkan kontrak yang benar-benar diterapkan.

## Penutup
API memberi batas integrasi yang konsisten untuk frontend atau klien lain, tetapi dokumentasi dan implementasi harus bergerak bersama.
