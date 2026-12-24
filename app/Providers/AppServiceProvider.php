<?php

namespace App\Providers;

use App\Services\SupabaseAuth;
use App\Services\SupabaseSession;
use App\Services\SupabaseStorage;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(SupabaseAuth::class, fn () => new SupabaseAuth(
            config('services.supabase.url'),
            config('services.supabase.anon_key'),
        ));

        $this->app->bind(SupabaseSession::class, fn ($app) => new SupabaseSession(
            $app['session.store'],
            $app->make(SupabaseAuth::class),
        ));

        $this->app->bind(SupabaseStorage::class, fn ($app) => new SupabaseStorage(
            config('services.supabase.url'),
            config('services.supabase.anon_key'),
            config('services.supabase.storage_bucket'),
            $app->make(SupabaseSession::class),
        ));
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->useInstalledCaBundle();
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }

    /**
     * libpq 16 accepts sslrootcert=system. Debian bookworm ships libpq 15, which
     * opens a file named "system" and refuses the connection. Hand it the CA
     * bundle that ca-certificates already installed.
     *
     * Paths outside open_basedir are skipped. InfinityFree warns on those
     * stat calls, and Laravel turns the warning into an exception during boot.
     */
    protected function useInstalledCaBundle(): void
    {
        if (config('database.connections.pgsql.sslrootcert') !== 'system') {
            return;
        }

        foreach ([
            '/etc/ssl/certs/ca-certificates.crt',
            '/etc/ssl/cert.pem',
            '/etc/pki/tls/certs/ca-bundle.crt',
        ] as $path) {
            if (! $this->pathIsInsideOpenBasedir($path) || ! is_file($path)) {
                continue;
            }

            config(['database.connections.pgsql.sslrootcert' => $path]);

            return;
        }
    }

    protected function pathIsInsideOpenBasedir(string $path): bool
    {
        $basedir = (string) ini_get('open_basedir');
        if ($basedir === '') {
            return true;
        }

        foreach (explode(PATH_SEPARATOR, $basedir) as $root) {
            $root = rtrim($root, '/\\');
            if ($root !== '' && ($path === $root || str_starts_with($path, $root.'/'))) {
                return true;
            }
        }

        return false;
    }
}
