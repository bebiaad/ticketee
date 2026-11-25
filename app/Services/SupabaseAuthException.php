<?php

namespace App\Services;

use Exception;
use Throwable;

class SupabaseAuthException extends Exception
{
    public function __construct(
        public readonly string $errorCode,
        ?Throwable $previous = null,
    ) {
        parent::__construct("Supabase Auth error: {$errorCode}", previous: $previous);
    }

    /** User-facing message (Indonesian, matching the rest of the UI). */
    public function userMessage(): string
    {
        return match ($this->errorCode) {
            'invalid_credentials', 'invalid_grant' => 'Email atau password salah. Periksa kembali data kamu.',
            'email_not_confirmed' => 'Email belum dikonfirmasi. Cek inbox kamu untuk link konfirmasi.',
            'user_already_exists', 'email_exists' => 'Email sudah terdaftar. Coba masuk.',
            'same_password' => 'Password baru harus berbeda dari password saat ini.',
            'weak_password' => 'Password terlalu lemah. Gunakan minimal 8 karakter dengan huruf dan angka.',
            'over_request_rate_limit', 'over_email_send_rate_limit' => 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.',
            'session_missing' => 'Sesi kamu sudah berakhir. Silakan keluar lalu masuk lagi.',
            'upload_failed' => 'Gambar gagal diunggah. Coba lagi atau gunakan gambar lain.',
            'connection_failed' => 'Tidak dapat terhubung ke server autentikasi. Coba lagi.',
            default => 'Terjadi kesalahan saat memproses akun. Coba lagi.',
        };
    }
}
