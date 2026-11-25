<?php

namespace App\Http\Controllers;

use App\Models\Profile;
use App\Services\SupabaseAuth;
use App\Services\SupabaseAuthException;
use App\Services\SupabaseSession;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private readonly SupabaseAuth $supabase) {}

    public function login(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);

        try {
            $session = $this->supabase->signIn(
                strtolower(trim($credentials['email'])),
                $credentials['password'],
            );
        } catch (SupabaseAuthException $e) {
            throw ValidationException::withMessages(['email' => $e->userMessage()]);
        }

        $this->startSession($request, $session);

        return redirect()->to($this->redirectTarget($request));
    }

    public function register(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'nama' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        try {
            $result = $this->supabase->signUp(
                strtolower(trim($data['email'])),
                $data['password'],
                trim($data['nama']),
            );
        } catch (SupabaseAuthException $e) {
            $field = $e->errorCode === 'weak_password' ? 'password' : 'email';

            throw ValidationException::withMessages([$field => $e->userMessage()]);
        }

        if ($result['session'] === null) {
            return redirect()->route('login', array_filter(['redirect' => $this->safeRedirect($request)]))
                ->with('status', 'Akun berhasil dibuat. Cek email kamu untuk konfirmasi, lalu masuk.');
        }

        $this->startSession($request, $result['session']);

        return redirect()->to($this->redirectTarget($request));
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('home');
    }

    /** @param  array<string, mixed>  $supabaseSession */
    private function startSession(Request $request, array $supabaseSession): void
    {
        Auth::login($this->profileFor($supabaseSession['user']));
        $request->session()->regenerate();
        app(SupabaseSession::class)->store($supabaseSession);
    }

    /**
     * The `on_auth_user_created` trigger normally creates the profile;
     * this is a fallback for accounts made before the trigger existed.
     *
     * @param  array<string, mixed>  $user
     */
    private function profileFor(array $user): Profile
    {
        return Profile::firstOrCreate(
            ['id' => $user['id']],
            [
                'email' => $user['email'],
                'data' => ['nama' => (string) ($user['user_metadata']['nama'] ?? '')],
            ],
        );
    }

    private function redirectTarget(Request $request): string
    {
        return $this->safeRedirect($request) ?? route('home');
    }

    /** Only same-site paths, mirroring getSafeRedirectTarget() in resources/js/lib/auth.js. */
    private function safeRedirect(Request $request): ?string
    {
        $target = $request->input('redirect');

        if (! is_string($target)
            || ! str_starts_with($target, '/')
            || str_starts_with($target, '//')
            || str_contains($target, '\\')) {
            return null;
        }

        return $target;
    }
}
