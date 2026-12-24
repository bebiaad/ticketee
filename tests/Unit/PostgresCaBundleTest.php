<?php

use App\Providers\AppServiceProvider;
use Tests\TestCase;

uses(TestCase::class);

test('postgres system trust store uses an installed CA bundle', function () {
    config(['database.connections.pgsql.sslrootcert' => 'system']);

    (new AppServiceProvider(app()))->boot();

    $bundles = [
        '/etc/ssl/certs/ca-certificates.crt',
        '/etc/ssl/cert.pem',
        '/etc/pki/tls/certs/ca-bundle.crt',
    ];
    $installed = null;
    foreach ($bundles as $path) {
        if (is_file($path)) {
            $installed = $path;
            break;
        }
    }

    expect(config('database.connections.pgsql.sslrootcert'))->toBe($installed ?? 'system');
});

test('an explicit postgres CA path is left unchanged', function () {
    config(['database.connections.pgsql.sslrootcert' => '/tmp/custom-root.crt']);

    (new AppServiceProvider(app()))->boot();

    expect(config('database.connections.pgsql.sslrootcert'))->toBe('/tmp/custom-root.crt');
});
