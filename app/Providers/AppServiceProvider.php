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
            if (is_file($path)) {
                config(['database.connections.pgsql.sslrootcert' => $path]);

                return;
            }
        }
    }
}
