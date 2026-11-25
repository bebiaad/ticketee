<?php

namespace App\Http\Controllers;

use App\Models\Profile;
use App\Services\SupabaseAuth;
use App\Services\SupabaseAuthException;
use App\Services\SupabaseStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class ProfileController extends Controller
{
    /**
     * Partial update of name, photo and notification preferences in profiles.data.
     * The photo itself goes to Supabase Storage; only its URL is stored.
     */
    public function update(Request $request, SupabaseStorage $storage): RedirectResponse
    {
        $fields = $request->validate([
            'nama' => ['sometimes', 'required', 'string', 'max:255'],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:1024'],
            'remove_avatar' => ['sometimes', 'boolean'],
            'notifications' => ['sometimes', 'array'],
            'notifications.*' => ['boolean'],
        ], [
            'avatar.max' => 'Pilih foto JPG, PNG, atau WebP maksimal 1 MB.',
            'avatar.mimes' => 'Pilih foto JPG, PNG, atau WebP maksimal 1 MB.',
            'avatar.image' => 'Pilih foto JPG, PNG, atau WebP maksimal 1 MB.',
        ]);

        /** @var Profile $profile */
        $profile = $request->user();
        $data = $profile->data;
        $oldAvatarPath = null;

        if (isset($fields['nama'])) {
            $data['nama'] = trim($fields['nama']);
        }

        if (isset($fields['notifications'])) {
            $data['notifications'] = $fields['notifications'];
        }

        if ($request->hasFile('avatar')) {
            try {
                $uploaded = $storage->uploadImage($request->file('avatar'), $profile->id, 'avatars');
            } catch (SupabaseAuthException $e) {
                throw ValidationException::withMessages(['avatar' => $e->userMessage()]);
            }
            $oldAvatarPath = $data['avatar_path'] ?? null;
            $data['avatar'] = $uploaded['url'];
            $data['avatar_path'] = $uploaded['path'];
        } elseif ($request->boolean('remove_avatar')) {
            $oldAvatarPath = $data['avatar_path'] ?? null;
            unset($data['avatar'], $data['avatar_path']);
        }

        $profile->data = $data;
        $profile->save();

        if ($oldAvatarPath !== null) {
            $storage->delete($oldAvatarPath);
        }

        return back();
    }

    public function updatePassword(Request $request, SupabaseAuth $supabase): RedirectResponse
    {
        $fields = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'regex:/[a-z]/i', 'regex:/\d/', 'confirmed'],
        ]);

        /** @var Profile $profile */
        $profile = $request->user();

        try {
            $supabase->changePassword($profile->email, $fields['current_password'], $fields['password']);
        } catch (SupabaseAuthException $e) {
            $field = in_array($e->errorCode, ['invalid_credentials', 'invalid_grant'], true)
                ? 'current_password'
                : 'password';
            $message = $field === 'current_password' ? 'Password saat ini salah.' : $e->userMessage();

            throw ValidationException::withMessages([$field => $message]);
        }

        return back();
    }
}
