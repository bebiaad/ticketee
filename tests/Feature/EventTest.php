<?php

use App\Models\Event;
use App\Models\Order;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

const STORAGE = SUPABASE_TEST_URL.'/storage/v1/object';
const OTHER_USER_ID = '99999999-8888-7777-6666-555555555555';

beforeEach(fn () => fakeSupabaseConfig());

function eventInput(array $overrides = []): array
{
    return [
        'intent' => 'publish',
        'nama_event' => 'Seminar AI',
        'organisasi' => 'HIMA TI',
        'kategori_event' => 'Seminar',
        'deskripsi_event' => 'Seminar tentang AI.',
        'lokasi' => 'Aula Utama',
        'start_at' => '2026-12-10T09:00',
        'end_at' => '2026-12-10T12:00',
        'registration_close_at' => '2026-12-09T23:59',
        'harga_tiket' => 35000,
        'quota_tiket' => 100,
        ...$overrides,
    ];
}

function makeEvent(string $ownerId = USER_ID, array $overrides = []): Event
{
    return Event::create([
        'owner_id' => $ownerId,
        'status' => 'published',
        'detail' => ['nama_event' => 'Event Lama', 'poster_path' => "{$ownerId}/events/old.jpg", 'img_poster' => 'https://old'],
        'start_at' => '2026-12-10 01:00:00',
        'end_at' => '2026-12-10 04:00:00',
        'registration_close_at' => '2026-12-09 15:00:00',
        'harga_tiket' => 0,
        'quota_tiket' => 50,
        ...$overrides,
    ]);
}

test('creating an event uploads the poster to Supabase Storage as the user', function () {
    Http::fake([STORAGE.'/*' => Http::response(['Key' => 'posters/x'])]);
    $profile = makeProfile();

    actingAsSupabaseUser($profile)
        ->post(route('events.store'), eventInput([
            'poster' => UploadedFile::fake()->image('poster.png', 400, 500),
        ]))
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('events.mine'));

    $event = Event::sole();
    expect($event->owner_id)->toBe(USER_ID)
        ->and($event->status)->toBe('published')
        ->and($event->published_at)->not->toBeNull()
        ->and($event->detail['nama_event'])->toBe('Seminar AI')
        ->and($event->detail['poster_path'])->toStartWith(USER_ID.'/events/')
        ->and($event->detail['img_poster'])
        ->toBe(SUPABASE_TEST_URL.'/storage/v1/object/public/posters/'.$event->detail['poster_path'])
        // 09:00 WITA = 01:00 UTC
        ->and($event->start_at->utc()->format('Y-m-d H:i'))->toBe('2026-12-10 01:00');

    Http::assertSent(fn (Request $r) => $r->method() === 'POST'
        && str_starts_with($r->url(), STORAGE.'/posters/'.USER_ID.'/events/')
        && $r->hasHeader('Authorization', 'Bearer user-jwt')
        && $r->hasHeader('apikey', 'test-anon-key')
        && $r->hasHeader('Content-Type', 'image/png'));
});

test('a draft only needs a name, schedule and quota', function () {
    actingAsSupabaseUser(makeProfile())
        ->post(route('events.store'), eventInput([
            'intent' => 'draft', 'organisasi' => '', 'kategori_event' => '', 'deskripsi_event' => '', 'lokasi' => '',
        ]))
        ->assertSessionHasNoErrors();

    expect(Event::sole())->status->toBe('draft')->published_at->toBeNull();
    Http::assertNothingSent();
});

test('publishing requires the full event details', function () {
    actingAsSupabaseUser(makeProfile())
        ->post(route('events.store'), eventInput(['organisasi' => '', 'lokasi' => '']))
        ->assertSessionHasErrors(['organisasi', 'lokasi']);

    expect(Event::count())->toBe(0);
});

test('schedule rules match the database constraints', function () {
    actingAsSupabaseUser(makeProfile())
        ->post(route('events.store'), eventInput([
            'end_at' => '2026-12-10T08:00',
            'registration_close_at' => '2026-12-10T10:00',
            'quota_tiket' => 0,
        ]))
        ->assertSessionHasErrors(['end_at', 'registration_close_at', 'quota_tiket']);
});

test('posters over 2 MB are rejected before upload', function () {
    actingAsSupabaseUser(makeProfile())
        ->post(route('events.store'), eventInput([
            'poster' => UploadedFile::fake()->create('big.jpg', 3000, 'image/jpeg'),
        ]))
        ->assertSessionHasErrors('poster');

    Http::assertNothingSent();
});

test('a failed upload shows an error and saves nothing', function () {
    Http::fake([STORAGE.'/*' => Http::response(['statusCode' => '403', 'message' => 'new row violates row-level security policy'], 400)]);

    actingAsSupabaseUser(makeProfile())
        ->post(route('events.store'), eventInput(['poster' => UploadedFile::fake()->image('p.jpg')]))
        ->assertSessionHasErrors(['poster' => 'Gambar gagal diunggah. Coba lagi atau gunakan gambar lain.']);

    expect(Event::count())->toBe(0);
});

test('an expired Supabase token is refreshed before uploading', function () {
    Http::fake([
        SUPABASE_TEST_URL.'/auth/v1/token*' => Http::response(supabaseSession(['access_token' => 'fresh-jwt'])),
        STORAGE.'/*' => Http::response(['Key' => 'x']),
    ]);

    actingAsSupabaseUser(makeProfile(), ['expires_at' => time() - 10])
        ->post(route('events.store'), eventInput(['poster' => UploadedFile::fake()->image('p.jpg')]))
        ->assertSessionHasNoErrors();

    Http::assertSent(fn (Request $r) => str_contains($r->url(), 'grant_type=refresh_token')
        && $r['refresh_token'] === 'refresh-token');
    Http::assertSent(fn (Request $r) => str_starts_with($r->url(), STORAGE)
        && $r->hasHeader('Authorization', 'Bearer fresh-jwt'));
    expect(session('supabase.access_token'))->toBe('fresh-jwt');
});

test('uploading without Supabase tokens asks the user to log in again', function () {
    $this->actingAs(makeProfile())
        ->post(route('events.store'), eventInput(['poster' => UploadedFile::fake()->image('p.jpg')]))
        ->assertSessionHasErrors(['poster' => 'Sesi kamu sudah berakhir. Silakan keluar lalu masuk lagi.']);
});

test('replacing a poster deletes the old file', function () {
    Http::fake([STORAGE.'/*' => Http::response(['Key' => 'x'])]);
    $event = makeEvent();

    actingAsSupabaseUser(makeProfile())
        ->put(route('events.update', $event), eventInput(['poster' => UploadedFile::fake()->image('new.jpg')]))
        ->assertSessionHasNoErrors();

    expect($event->fresh()->detail['poster_path'])->not->toBe(USER_ID.'/events/old.jpg');
    Http::assertSent(fn (Request $r) => $r->method() === 'DELETE'
        && $r['prefixes'] === [USER_ID.'/events/old.jpg']);
});

test('updating keeps the poster when no new file is sent', function () {
    $event = makeEvent();

    actingAsSupabaseUser(makeProfile())
        ->put(route('events.update', $event), eventInput(['nama_event' => 'Nama Baru']))
        ->assertSessionHasNoErrors();

    expect($event->fresh()->detail)
        ->nama_event->toBe('Nama Baru')
        ->poster_path->toBe(USER_ID.'/events/old.jpg');
    Http::assertNothingSent();
});

test('publishing a closed event reopens it to published', function () {
    $event = makeEvent(overrides: ['status' => 'closed']);

    actingAsSupabaseUser(makeProfile())
        ->put(route('events.update', $event), eventInput())
        ->assertSessionHasNoErrors();

    // Status follows the publish intent; finished display still comes from end_at.
    expect($event->fresh()->status)->toBe('published');
});

test('quota cannot drop below tickets already sold', function () {
    $event = makeEvent();
    $event->forceFill(['tiket_terjual' => 30])->save();

    actingAsSupabaseUser(makeProfile())
        ->put(route('events.update', $event), eventInput(['quota_tiket' => 20]))
        ->assertSessionHasErrors('quota_tiket');
});

test('users cannot edit or delete someone else\'s event', function () {
    makeProfile(id: OTHER_USER_ID);
    $event = makeEvent(OTHER_USER_ID);

    actingAsSupabaseUser(makeProfile())->put(route('events.update', $event), eventInput())->assertNotFound();
    actingAsSupabaseUser(makeProfile(id: '22222222-2222-2222-2222-222222222222'))
        ->delete(route('events.destroy', $event))->assertNotFound();

    expect(Event::count())->toBe(1);
});

test('deleting an event removes its poster', function () {
    Http::fake([STORAGE.'/*' => Http::response([])]);
    $event = makeEvent(overrides: ['status' => 'draft']);

    actingAsSupabaseUser(makeProfile())
        ->delete(route('events.destroy', $event))
        ->assertSessionHasNoErrors();

    expect(Event::count())->toBe(0);
    Http::assertSent(fn (Request $r) => $r->method() === 'DELETE'
        && $r['prefixes'] === [USER_ID.'/events/old.jpg']);
});

test('published events that have not finished cannot be deleted', function () {
    $event = makeEvent(overrides: [
        'start_at' => now()->addDays(2),
        'end_at' => now()->addDays(2)->addHours(3),
        'registration_close_at' => now()->addDay(),
    ]);

    actingAsSupabaseUser(makeProfile())
        ->delete(route('events.destroy', $event))
        ->assertSessionHasErrors(['event' => 'Event hanya bisa dihapus jika masih draft atau sudah selesai.']);

    expect(Event::count())->toBe(1);
});

test('finished events without orders can be deleted', function () {
    Http::fake([STORAGE.'/*' => Http::response([])]);
    $event = makeEvent(overrides: [
        'start_at' => now()->subDays(2),
        'end_at' => now()->subDay(),
        'registration_close_at' => now()->subDays(3),
    ]);

    actingAsSupabaseUser(makeProfile())
        ->delete(route('events.destroy', $event))
        ->assertSessionHasNoErrors();

    expect(Event::count())->toBe(0);
});

test('finished events with orders are kept so order history survives', function () {
    $event = makeEvent(overrides: [
        'start_at' => now()->subDays(2),
        'end_at' => now()->subDay(),
        'registration_close_at' => now()->subDays(3),
    ]);
    Order::factory()->paid()->create(['event_id' => $event->id]);

    actingAsSupabaseUser(makeProfile())
        ->delete(route('events.destroy', $event))
        ->assertSessionHasErrors('event');

    expect(Event::count())->toBe(1);
});

test('guests cannot create events', function () {
    $this->post(route('events.store'), eventInput())->assertRedirect(route('login'));
});

test('pages share published events plus the viewer\'s own drafts', function () {
    makeProfile(id: OTHER_USER_ID);
    $published = makeEvent(OTHER_USER_ID);
    makeEvent(OTHER_USER_ID, ['status' => 'draft']);
    $ownDraft = makeEvent(USER_ID, ['status' => 'draft']);

    $this->get(route('events.index'))->assertInertia(fn (Assert $page) => $page
        ->has('events', 1)
        ->where('events.0.id', $published->id));

    $this->actingAs(makeProfile())->get(route('events.index'))->assertInertia(fn (Assert $page) => $page
        ->has('events', 2)
        ->where('events.0.id_user', OTHER_USER_ID)
        ->where('events.1.id', $ownDraft->id)
        ->where('events.1.status', 'draft')
        // Shown in WITA (UTC+8), same shape as the old events.json fixtures.
        ->where('events.0.start_at', '2026-12-10T09:00:00+08:00')
        ->where('events.0.nama_event', 'Event Lama'));
});

test('profile photo is uploaded to Supabase Storage', function () {
    Http::fake([STORAGE.'/*' => Http::response(['Key' => 'x'])]);
    $profile = makeProfile(['nama' => 'Aisyah', 'avatar_path' => USER_ID.'/avatars/old.png', 'avatar' => 'https://old']);

    actingAsSupabaseUser($profile)
        ->patch(route('settings.profile.update'), [
            'nama' => 'Aisyah',
            'avatar' => UploadedFile::fake()->image('me.png', 200, 200),
        ])
        ->assertSessionHasNoErrors();

    $data = $profile->fresh()->data;
    expect($data['avatar_path'])->toStartWith(USER_ID.'/avatars/')
        ->and($data['avatar'])->toContain('/storage/v1/object/public/posters/'.USER_ID.'/avatars/');
    Http::assertSent(fn (Request $r) => $r->method() === 'DELETE'
        && $r['prefixes'] === [USER_ID.'/avatars/old.png']);
});
