<?php

use App\Models\Profile;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

const SUPABASE = SUPABASE_TEST_URL.'/auth/v1';

beforeEach(fn () => fakeSupabaseConfig());

test('login with valid Supabase credentials starts a session', function () {
    Http::fake([SUPABASE.'/token*' => Http::response(supabaseSession())]);

    $this->post(route('login.store'), [
        'email' => ' Aisyah@Kampus.ac.id ',
        'password' => 'secret123',
        'redirect' => '/tiket-saya',
    ])->assertRedirect('/tiket-saya');

    $this->assertAuthenticatedAs(Profile::find(USER_ID));
    expect(session('supabase.access_token'))->toBe('user-jwt');
    Http::assertSent(fn (Request $r) => $r->hasHeader('apikey', 'test-anon-key')
        && $r['email'] === 'aisyah@kampus.ac.id');
});

test('login ignores unsafe redirect targets', function () {
    Http::fake([SUPABASE.'/token*' => Http::response(supabaseSession())]);

    $this->post(route('login.store'), [
        'email' => 'aisyah@kampus.ac.id', 'password' => 'secret123', 'redirect' => '//evil.example',
    ])->assertRedirect(route('home'));
});

test('login with wrong password shows an error', function () {
    Http::fake([SUPABASE.'/token*' => Http::response(
        ['code' => 400, 'error_code' => 'invalid_credentials', 'msg' => 'Invalid login credentials'], 400,
    )]);

    $this->from(route('login'))
        ->post(route('login.store'), ['email' => 'aisyah@kampus.ac.id', 'password' => 'wrong'])
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors(['email' => 'Email atau password salah. Periksa kembali data kamu.']);

    $this->assertGuest();
});

test('register logs in when Supabase returns a session', function () {
    Http::fake([SUPABASE.'/signup' => Http::response(supabaseSession())]);

    $this->post(route('register.store'), [
        'nama' => 'Aisyah Putri',
        'email' => 'aisyah@kampus.ac.id',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
    ])->assertRedirect(route('home'));

    $this->assertAuthenticated();
    expect(Profile::find(USER_ID)->nama())->toBe('Aisyah Putri');
    Http::assertSent(fn (Request $r) => $r['data'] === ['nama' => 'Aisyah Putri']);
});

test('register asks for email confirmation when Supabase returns no session', function () {
    Http::fake([SUPABASE.'/signup' => Http::response(supabaseUser())]);

    $this->post(route('register.store'), [
        'nama' => 'Aisyah Putri',
        'email' => 'aisyah@kampus.ac.id',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
    ])->assertRedirect(route('login'))->assertSessionHas('status');

    $this->assertGuest();
});

test('register reports an existing email', function (array $response, int $status) {
    Http::fake([SUPABASE.'/signup' => Http::response($response, $status)]);

    $this->post(route('register.store'), [
        'nama' => 'Aisyah Putri',
        'email' => 'aisyah@kampus.ac.id',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
    ])->assertSessionHasErrors(['email' => 'Email sudah terdaftar. Coba masuk.']);
})->with([
    'error response' => [['code' => 422, 'error_code' => 'user_already_exists'], 422],
    'obfuscated user (email confirmation on)' => [supabaseUser(['identities' => []]), 200],
]);

test('register validates input before calling Supabase', function () {
    $this->post(route('register.store'), [
        'nama' => '', 'email' => 'not-an-email', 'password' => 'short', 'password_confirmation' => 'other',
    ])->assertSessionHasErrors(['nama', 'email', 'password']);

    Http::assertNothingSent();
});

test('shares the logged-in user with every page', function () {
    $this->actingAs(makeProfile())
        ->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.id', USER_ID)
            ->where('auth.user.nama', 'Aisyah Putri')
            ->where('auth.user.email', 'aisyah@kampus.ac.id'));
});

test('logged-in users are redirected away from the login page', function () {
    $this->actingAs(makeProfile())->get(route('login'))->assertRedirect();
});

test('logout ends the session', function () {
    $this->actingAs(makeProfile())
        ->post(route('logout'))
        ->assertRedirect(route('home'));

    $this->assertGuest();
});

test('profile update merges into profiles.data', function () {
    $profile = makeProfile(['nama' => 'Aisyah', 'notifications' => ['weekly' => true]]);

    $this->actingAs($profile)
        ->patch(route('settings.profile.update'), ['nama' => '  Aisyah Putri  ', 'avatar' => null])
        ->assertSessionHasNoErrors();

    $this->actingAs($profile)
        ->patch(route('settings.profile.update'), ['notifications' => ['orders' => false]])
        ->assertSessionHasNoErrors();

    expect($profile->fresh()->data)->toBe([
        'nama' => 'Aisyah Putri',
        'notifications' => ['orders' => false],
    ]);
});

test('password change verifies the current password then updates it', function () {
    Http::fake([
        SUPABASE.'/token*' => Http::response(supabaseSession()),
        SUPABASE.'/user' => Http::response(supabaseUser()),
    ]);

    $this->actingAs(makeProfile())
        ->put(route('settings.password.update'), [
            'current_password' => 'secret123',
            'password' => 'newpass456',
            'password_confirmation' => 'newpass456',
        ])->assertSessionHasNoErrors();

    Http::assertSent(fn (Request $r) => $r->method() === 'PUT'
        && $r->hasHeader('Authorization', 'Bearer user-jwt')
        && $r['password'] === 'newpass456');
});

test('password change rejects a wrong current password', function () {
    Http::fake([SUPABASE.'/token*' => Http::response(['error_code' => 'invalid_credentials'], 400)]);

    $this->actingAs(makeProfile())
        ->put(route('settings.password.update'), [
            'current_password' => 'wrong',
            'password' => 'newpass456',
            'password_confirmation' => 'newpass456',
        ])->assertSessionHasErrors(['current_password' => 'Password saat ini salah.']);

    Http::assertSentCount(1);
});
