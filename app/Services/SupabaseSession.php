<?php

namespace App\Services;

use Illuminate\Contracts\Session\Session;

/**
 * Keeps the logged-in user's Supabase tokens in the Laravel session, so the
 * server can call Supabase (e.g. Storage) as that user and Supabase's own
 * Row Level Security rules apply. Tokens are refreshed shortly before expiry.
 */
class SupabaseSession
{
    private const KEY = 'supabase';

    public function __construct(
        private readonly Session $session,
        private readonly SupabaseAuth $auth,
    ) {}

    /** @param  array<string, mixed>  $supabaseSession */
    public function store(array $supabaseSession): void
    {
        $this->session->put(self::KEY, [
            'access_token' => $supabaseSession['access_token'],
            'refresh_token' => $supabaseSession['refresh_token'],
            'expires_at' => (int) ($supabaseSession['expires_at']
                ?? time() + (int) ($supabaseSession['expires_in'] ?? 3600)),
        ]);
    }

    /** @throws SupabaseAuthException when there is no usable session (user must log in again). */
    public function accessToken(): string
    {
        $tokens = $this->session->get(self::KEY);

        if (! is_array($tokens)) {
            throw new SupabaseAuthException('session_missing');
        }

        if (time() < $tokens['expires_at'] - 60) {
            return $tokens['access_token'];
        }

        try {
            $fresh = $this->auth->refresh($tokens['refresh_token']);
        } catch (SupabaseAuthException $e) {
            $this->session->forget(self::KEY);

            throw new SupabaseAuthException('session_missing', $e);
        }

        $this->store($fresh);

        return $fresh['access_token'];
    }
}
