<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Order;
use App\Models\Profile;
use App\Services\SupabaseAuthException;
use App\Services\SupabaseStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class EventController extends Controller
{
    public function __construct(private readonly SupabaseStorage $storage) {}

    public function store(Request $request): RedirectResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        $data = $this->validated($request);

        $event = new Event(['owner_id' => $user->id]);
        $this->fill($event, $data, $request);

        return redirect()->route('events.mine');
    }

    public function update(Request $request, Event $event): RedirectResponse
    {
        $this->authorizeOwner($request, $event);
        $data = $this->validated($request, $event);

        $this->fill($event, $data, $request);

        return redirect()->route('events.mine');
    }

    public function destroy(Request $request, Event $event): RedirectResponse
    {
        $this->authorizeOwner($request, $event);

        if (! $event->isDeletable()) {
            throw ValidationException::withMessages([
                'event' => 'Event hanya bisa dihapus jika masih draft atau sudah selesai.',
            ]);
        }

        // orders/tickets reference events without ON DELETE CASCADE, and buyers'
        // order history must survive, so events with orders cannot be removed.
        if (Order::query()->where('event_id', $event->id)->exists()) {
            throw ValidationException::withMessages([
                'event' => 'Event yang sudah memiliki pesanan tidak bisa dihapus agar riwayat pesanan peserta tetap tersimpan.',
            ]);
        }

        $posterPath = $event->detail['poster_path'] ?? null;
        $event->delete();
        $this->storage->delete($posterPath);

        return back();
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Event $event = null): array
    {
        $publishing = $request->input('intent') !== 'draft';
        // Fields every event needs (the database requires them even for drafts).
        $required = 'required';
        // Fields only needed before an event can be published.
        $requiredToPublish = $publishing ? 'required' : 'nullable';

        return $request->validate([
            'intent' => ['required', Rule::in(['draft', 'publish'])],
            'nama_event' => [$required, 'string', 'max:255'],
            'organisasi' => [$requiredToPublish, 'string', 'max:255'],
            'kategori_event' => [$requiredToPublish, 'string', 'max:100'],
            'deskripsi_event' => [$requiredToPublish, 'string', 'max:5000'],
            'lokasi' => [$requiredToPublish, 'string', 'max:255'],
            'start_at' => [$required, 'date'],
            'end_at' => [$required, 'date', 'after:start_at'],
            'registration_close_at' => [$required, 'date', 'before:start_at'],
            'harga_tiket' => [$required, 'integer', 'min:0', 'max:100000000'],
            'quota_tiket' => [$required, 'integer', 'min:'.max(1, $event->tiket_terjual ?? 0), 'max:1000000'],
            'poster' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_poster' => ['sometimes', 'boolean'],
        ], [
            'end_at.after' => 'Event harus selesai setelah waktu mulai.',
            'registration_close_at.before' => 'Registrasi harus ditutup sebelum event dimulai.',
            'quota_tiket.min' => 'Kuota minimal :min dan tidak boleh kurang dari tiket terjual.',
            'poster.max' => 'Poster maksimal 2 MB.',
            'poster.mimes' => 'Poster harus JPG, PNG, atau WebP.',
            'poster.image' => 'Poster harus berupa gambar.',
        ]);
    }

    /** @param  array<string, mixed>  $data */
    private function fill(Event $event, array $data, Request $request): void
    {
        $detail = $event->detail ?? [];
        $oldPosterPath = null;

        if ($request->hasFile('poster')) {
            try {
                $uploaded = $this->storage->uploadImage($request->file('poster'), $event->owner_id, 'events');
            } catch (SupabaseAuthException $e) {
                throw ValidationException::withMessages(['poster' => $e->userMessage()]);
            }
            $oldPosterPath = $detail['poster_path'] ?? null;
            $detail['img_poster'] = $uploaded['url'];
            $detail['poster_path'] = $uploaded['path'];
        } elseif ($request->boolean('remove_poster')) {
            $oldPosterPath = $detail['poster_path'] ?? null;
            unset($detail['img_poster'], $detail['poster_path']);
        }

        foreach (['nama_event', 'organisasi', 'kategori_event', 'deskripsi_event', 'lokasi'] as $key) {
            $detail[$key] = trim((string) ($data[$key] ?? ''));
        }

        $time = fn (string $value) => Carbon::parse($value, Event::TIMEZONE)->utc();

        // Publish intent always sets published, including after the
        // scheduler closed the event — otherwise a reschedule would stay
        // stuck as closed in the database.
        $event->fill([
            'detail' => $detail,
            'status' => $data['intent'] === 'draft' ? 'draft' : 'published',
            'start_at' => $time($data['start_at']),
            'end_at' => $time($data['end_at']),
            'registration_close_at' => $time($data['registration_close_at']),
            'harga_tiket' => (int) $data['harga_tiket'],
            'quota_tiket' => (int) $data['quota_tiket'],
        ]);

        // The Supabase trigger sets published_at; do it here too for other databases.
        if ($event->status === 'published' && $event->published_at === null) {
            $event->published_at = now();
        }

        $event->save();

        if ($oldPosterPath !== null) {
            $this->storage->delete($oldPosterPath);
        }
    }

    private function authorizeOwner(Request $request, Event $event): void
    {
        abort_unless($event->owner_id === $request->user()?->getAuthIdentifier(), 404);
    }
}
