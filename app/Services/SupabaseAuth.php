<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Thin client for the Supabase Auth (GoTrue) REST API.
 * Laravel uses it to check credentials and create accounts; the logged-in
 * state is a normal Laravel session, which also keeps the user's Supabase
 * tokens (see SupabaseSession) for calls that must run as that user.
 *
 * A "session" array is Supabase's token response:
 * access_token, refresh_token, expires_at (unix time), user.
 */
class SupabaseAuth
{
    public function __construct(
        private readonly ?string $url,
        private readonly ?string $anonKey,
    ) {}

    /**
     * @return array<string, mixed> Supabase session (tokens + user).
     *
     * @throws SupabaseAuthException
     */
    public function signIn(string $email, string $password): array
    {
        return $this->passwordGrant($email, $password)->json();
    }

    /**
     * @return array<string, mixed> A fresh Supabase session.
     *
     * @throws SupabaseAuthException
     */
    public function refresh(string $refreshToken): array
    {
        return $this->send(fn (PendingRequest $http) => $http->post('token?grant_type=refresh_token', [
            'refresh_token' => $refreshToken,
        ]))->json();
    }

    /**
     * Verifies the current password, then sets the new one using that session.
     *
     * @throws SupabaseAuthException
     */
    public function changePassword(string $email, string $currentPassword, string $newPassword): void
    {
        $token = $this->passwordGrant($email, $currentPassword)->json('access_token');

        $this->send(fn (PendingRequest $http) => $http
            ->withToken($token)
            ->put('user', ['password' => $newPassword]));
    }

    /** @throws SupabaseAuthException */
    private function passwordGrant(string $email, string $password): Response
    {
        return $this->send(fn (PendingRequest $http) => $http->post('token?grant_type=password', [
            'email' => $email,
            'password' => $password,
        ]));
    }

    /**
     * session is null when Supabase requires email confirmation first.
     *
     * @return array{user: array<string, mixed>, session: array<string, mixed>|null}
     *
     * @throws SupabaseAuthException
     */
    public function signUp(string $email, string $password, string $nama): array
    {
        $response = $this->send(fn (PendingRequest $http) => $http->post('signup', [
            'email' => $email,
            'password' => $password,
            'data' => ['nama' => $nama],
        ]));

        $session = $response->json('access_token') !== null ? $response->json() : null;
        $user = $session['user'] ?? $response->json();

        // With email confirmation on, Supabase answers a duplicate sign-up with a
        // fake user that has no identities instead of an error.
        if ($session === null && ($user['identities'] ?? null) === []) {
            throw new SupabaseAuthException('user_already_exists');
        }

        return ['user' => $user, 'session' => $session];
    }

    /**
     * @param  callable(PendingRequest): Response  $request
     *
     * @throws SupabaseAuthException
     */
    private function send(callable $request): Response
    {
        if (blank($this->url) || blank($this->anonKey)) {
            throw new RuntimeException('SUPABASE_URL and SUPABASE_ANON_KEY must be set in .env.');
        }

        $http = Http::baseUrl(rtrim($this->url, '/').'/auth/v1/')
            ->withHeaders(['apikey' => $this->anonKey])
            ->acceptJson()
            ->timeout(10);

        try {
            $response = $request($http);
        } catch (ConnectionException $e) {
            throw new SupabaseAuthException('connection_failed', previous: $e);
        }

        if ($response->failed()) {
            throw new SupabaseAuthException(
                (string) ($response->json('error_code') ?? $response->json('error') ?? 'unknown'),
            );
        }

        return $response;
    }
}
