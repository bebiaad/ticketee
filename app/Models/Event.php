<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * Supabase table `public.events`. Searchable/constrained values have their own
 * columns; the descriptive fields live in the `detail` jsonb column:
 * nama_event, organisasi, kategori_event, lokasi, deskripsi_event,
 * img_poster (public URL) and poster_path (path inside the storage bucket).
 *
 * @property string $id
 * @property string $owner_id
 * @property string $status draft|published|closed
 * @property array<string, mixed> $detail
 * @property CarbonInterface $start_at
 * @property CarbonInterface $end_at
 * @property CarbonInterface $registration_close_at
 * @property int $harga_tiket
 * @property int $quota_tiket
 * @property int $tiket_terjual
 * @property CarbonInterface|null $published_at
 * @property-read string $display_status see displayStatus()
 */
class Event extends Model
{
    use HasUuids;

    /** Times are entered and shown as WITA in the UI. */
    public const TIMEZONE = 'Asia/Makassar';

    public const DEFAULT_POSTER = '/images/TemplateThumbnailImage.jpg';

    /** Labels of displayStatus() (also read by the React pages). */
    public const DISPLAY_DRAFT = 'Draft';

    public const DISPLAY_FINISHED = 'Selesai';

    public const DISPLAY_ONGOING = 'Berlangsung';

    public const DISPLAY_REGISTRATION_CLOSED = 'Registrasi ditutup';

    public const DISPLAY_PUBLISHED = 'Published';

    protected $fillable = [
        'owner_id', 'status', 'detail', 'start_at', 'end_at', 'registration_close_at',
        'harga_tiket', 'quota_tiket',
    ];

    protected $attributes = [
        'detail' => '{}',
        'tiket_terjual' => 0,
    ];

    protected function casts(): array
    {
        return [
            'detail' => 'array',
            'start_at' => 'datetime',
            'end_at' => 'datetime',
            'registration_close_at' => 'datetime',
            'published_at' => 'datetime',
            'harga_tiket' => 'integer',
            'quota_tiket' => 'integer',
            'tiket_terjual' => 'integer',
        ];
    }

    /**
     * Events a visitor may see: everything that isn't a draft, plus the
     * viewer's own drafts (mirrors the `event_lihat` RLS policy).
     *
     * @param  Builder<Event>  $query
     */
    public function scopeVisibleTo(Builder $query, ?string $userId): void
    {
        $query->where(fn (Builder $q) => $q
            ->where('status', '!=', 'draft')
            ->when($userId, fn (Builder $q) => $q->orWhere('owner_id', $userId)));
    }

    /**
     * Finished when end_at has passed. Database `closed` is only the
     * scheduler's bookkeeping — display and orders follow the schedule so
     * extending end_at after auto-close works again without a stuck
     * "Selesai" state.
     */
    public function isFinished(?CarbonInterface $now = null): bool
    {
        return $this->end_at->lte($now ?? now());
    }

    /**
     * Query form of `displayStatus() !== Selesai`: drafts (always "Draft",
     * whatever their dates) plus events still before end_at. Keep in step
     * with isFinished() and displayStatus().
     *
     * @param  Builder<Event>  $query
     */
    public function scopeNotFinished(Builder $query, ?CarbonInterface $now = null): void
    {
        $query->where(fn (Builder $q) => $q
            ->where('status', 'draft')
            ->orWhere('end_at', '>', $now ?? now()));
    }

    /**
     * Events in the public lists (homepage, Jelajahi Event, "Event lainnya"):
     * not a draft, and not "Selesai". A direct event link is not limited by
     * this. `closed` with end_at still ahead stays listed, matching isFinished().
     *
     * @param  Builder<Event>  $query
     */
    public function scopePubliclyListed(Builder $query, ?CarbonInterface $now = null): void
    {
        $query->where('status', '!=', 'draft')->notFinished($now);
    }

    /**
     * The one status shown everywhere (dashboard, Event Saya, event detail,
     * Jelajahi Event). Derived from the dates, so it is right even when the
     * scheduler has not run. Mirrored by `display_status` in toFrontend().
     */
    public function displayStatus(?CarbonInterface $now = null): string
    {
        $now ??= now();

        return match (true) {
            $this->status === 'draft' => self::DISPLAY_DRAFT,
            $this->isFinished($now) => self::DISPLAY_FINISHED,
            $this->start_at->lte($now) => self::DISPLAY_ONGOING,
            $this->registration_close_at->lte($now) => self::DISPLAY_REGISTRATION_CLOSED,
            default => self::DISPLAY_PUBLISHED,
        };
    }

    /** `$event->display_status`. */
    public function getDisplayStatusAttribute(): string
    {
        return $this->displayStatus();
    }

    /** Tickets can only be ordered while published and registration is open. */
    public function isOpenForOrders(?CarbonInterface $now = null): bool
    {
        return $this->displayStatus($now) === self::DISPLAY_PUBLISHED;
    }

    /** Only drafts and finished events may be deleted. */
    public function isDeletable(?CarbonInterface $now = null): bool
    {
        return $this->status === 'draft' || $this->isFinished($now);
    }

    /**
     * What the buyer saw when ordering; kept on the order so its history
     * stays readable even if the event is edited later.
     *
     * @return array<string, mixed>
     */
    public function snapshot(): array
    {
        $frontend = $this->toFrontend();

        return array_intersect_key($frontend, array_flip([
            'nama_event', 'organisasi', 'kategori_event', 'lokasi', 'img_poster',
            'start_at', 'end_at', 'harga_tiket',
        ]));
    }

    /**
     * The flat shape the React pages read via getEvents().
     *
     * @param  int  $heldSeats  seats reserved by pending orders that are still payable
     * @return array<string, mixed>
     */
    public function toFrontend(int $heldSeats = 0): array
    {
        $time = fn (?CarbonInterface $value) => $value?->copy()->setTimezone(self::TIMEZONE)->toIso8601String();

        return [
            'id' => $this->id,
            'id_user' => $this->owner_id,
            'nama_event' => $this->detail['nama_event'] ?? '',
            'organisasi' => $this->detail['organisasi'] ?? '',
            'kategori_event' => $this->detail['kategori_event'] ?? '',
            'img_poster' => $this->detail['img_poster'] ?? self::DEFAULT_POSTER,
            'lokasi' => $this->detail['lokasi'] ?? '',
            'deskripsi_event' => $this->detail['deskripsi_event'] ?? '',
            'start_at' => $time($this->start_at),
            'end_at' => $time($this->end_at),
            'registration_close_at' => $time($this->registration_close_at),
            'harga_tiket' => $this->harga_tiket,
            'quota_tiket' => $this->quota_tiket,
            'tiket_terjual' => $this->tiket_terjual,
            'sisa_tiket' => max(0, $this->quota_tiket - $this->tiket_terjual - $heldSeats),
            'status' => $this->status,
            'display_status' => $this->displayStatus(),
            'published_at' => $time($this->published_at),
            'created_at' => $time($this->created_at),
            'updated_at' => $time($this->updated_at),
        ];
    }
}
