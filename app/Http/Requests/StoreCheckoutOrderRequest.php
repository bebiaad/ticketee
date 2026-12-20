<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCheckoutOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'tickets' => ['required', 'array', 'min:1', 'max:5'],
            'tickets.*.name' => ['required', 'string', 'max:255'],
            'tickets.*.email' => ['required', 'email', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'tickets.required' => 'Data peserta wajib diisi.',
            'tickets.*.name.required' => 'Nama peserta wajib diisi.',
            'tickets.*.email.required' => 'Email peserta wajib diisi.',
            'tickets.*.email.email' => 'Format email tidak valid.',
        ];
    }
}
