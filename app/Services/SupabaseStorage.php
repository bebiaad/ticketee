<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Uploads images to the public Supabase Storage bucket as the logged-in user.
 * The bucket's policies only let a user write inside a folder named after
 * their own id, so every path starts with "{userId}/".
 */
class SupabaseStorage
{
    public function __construct(
        private readonly ?string $url,
        private readonly ?string $anonKey,
        private readonly string $bucket,
        private readonly SupabaseSession $session,
    ) {}

    /**
     * @return array{path: string, url: string}
     *
     * @throws SupabaseAuthException
     */
    public function uploadImage(UploadedFile $file, string $userId, string $folder): array
    {
        $path = sprintf('%s/%s/%s.%s', $userId, $folder, Str::uuid(), $file->extension());

        try {
            $response = Http::withHeaders(['apikey' => $this->anonKey, 'x-upsert' => 'false'])
                ->withToken($this->session->accessToken())
                ->withBody((string) $file->get(), (string) $file->getMimeType())
                ->timeout(30)
                ->post($this->objectUrl($path));
        } catch (ConnectionException $e) {
            throw new SupabaseAuthException('connection_failed', $e);
        }

        if ($response->failed()) {
            Log::warning('Supabase Storage upload failed', [
                'status' => $response->status(),
                'body' => $response->json() ?? $response->body(),
            ]);

            throw new SupabaseAuthException('upload_failed');
        }

        return ['path' => $path, 'url' => $this->publicUrl($path)];
    }

    /** Best effort: a leftover file is harmless, so failures are only logged. */
    public function delete(?string $path): void
    {
        if (blank($path)) {
            return;
        }

        try {
            $response = Http::withHeaders(['apikey' => $this->anonKey])
                ->withToken($this->session->accessToken())
                ->timeout(10)
                ->delete($this->objectUrl(''), ['prefixes' => [$path]]);

            if ($response->failed()) {
                Log::warning('Supabase Storage delete failed', ['path' => $path, 'status' => $response->status()]);
            }
        } catch (SupabaseAuthException|ConnectionException $e) {
            Log::warning('Supabase Storage delete failed', ['path' => $path, 'error' => $e->getMessage()]);
        }
    }

    public function publicUrl(string $path): string
    {
        return $this->baseUrl().'/object/public/'.$this->bucket.'/'.$path;
    }

    private function objectUrl(string $path): string
    {
        return rtrim($this->baseUrl().'/object/'.$this->bucket.'/'.$path, '/');
    }

    private function baseUrl(): string
    {
        return rtrim((string) $this->url, '/').'/storage/v1';
    }
}
