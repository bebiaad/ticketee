<?php

use App\Models\Profile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

const SUPABASE_TEST_URL = 'https://test-project.supabase.co';
const USER_ID = '11111111-2222-3333-4444-555555555555';

/** Point the app at a fake Supabase project and block real HTTP calls. */
function fakeSupabaseConfig(): void
{
    config([
        'services.supabase.url' => SUPABASE_TEST_URL,
        'services.supabase.anon_key' => 'test-anon-key',
        'services.supabase.storage_bucket' => 'posters',
    ]);
    Http::preventStrayRequests();
}

function supabaseUser(array $overrides = []): array
{
    return [
        'id' => USER_ID,
        'email' => 'aisyah@kampus.ac.id',
        'user_metadata' => ['nama' => 'Aisyah Putri'],
        'identities' => [['id' => 'identity']],
        ...$overrides,
    ];
}

/** Supabase's token response (what signIn / signUp / refresh return). */
function supabaseSession(array $overrides = []): array
{
    return [
        'access_token' => 'user-jwt',
        'refresh_token' => 'refresh-token',
        'expires_at' => time() + 3600,
        'user' => supabaseUser(),
        ...$overrides,
    ];
}

function makeProfile(array $data = ['nama' => 'Aisyah Putri'], string $id = USER_ID): Profile
{
    $email = $id === USER_ID ? 'aisyah@kampus.ac.id' : "{$id}@kampus.ac.id";

    return Profile::create(['id' => $id, 'email' => $email, 'data' => $data]);
}

/** Log in as a profile with Supabase tokens in the session (needed for uploads). */
function actingAsSupabaseUser(Profile $profile, array $tokens = []): TestCase
{
    return test()->actingAs($profile)->withSession(['supabase' => [
        'access_token' => 'user-jwt',
        'refresh_token' => 'refresh-token',
        'expires_at' => time() + 3600,
        ...$tokens,
    ]]);
}
