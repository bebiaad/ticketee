<?php

namespace App\Models;

use Illuminate\Auth\Authenticatable;
use Illuminate\Contracts\Auth\Authenticatable as AuthenticatableContract;
use Illuminate\Database\Eloquent\Model;

/**
 * App user. Rows are created by the Supabase trigger `on_auth_user_created`
 * when someone signs up through Supabase Auth; `id` equals `auth.users.id`.
 * Passwords live in Supabase Auth, never in this table.
 *
 * @property string $id
 * @property string $email
 * @property array<string, mixed> $data
 */
class Profile extends Model implements AuthenticatableContract
{
    use Authenticatable;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'email', 'data'];

    protected $attributes = ['data' => '{}'];

    /** profiles has no remember_token column, so "remember me" cookies are disabled. */
    public function getRememberTokenName(): string
    {
        return '';
    }

    protected function casts(): array
    {
        return [
            'data' => 'array',
        ];
    }

    public function nama(): string
    {
        return (string) ($this->data['nama'] ?? '');
    }

    /**
     * The shape the frontend expects for `auth.user`.
     *
     * @return array<string, mixed>
     */
    public function toFrontend(): array
    {
        return [
            'id' => $this->id,
            'nama' => $this->nama(),
            'email' => $this->email,
            'avatar' => $this->data['avatar'] ?? null,
            'notifications' => $this->data['notifications'] ?? null,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
