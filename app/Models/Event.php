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
 */
class Event extends Model
{
    use HasUuids;

    /** Times are entered and shown as WITA in the UI. */
    public const TIMEZONE = 'Asia/Makassar';

    public const DEFAULT_POSTER = '/images/TemplateThumbnailImage.jpg';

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
     * The flat shape the frontend has always used (see resources/js/data/events.json).
     *
     * @return array<string, mixed>
     */
    public function toFrontend(): array
    {
        $time = fn (?CarbonInterface $value) => $value?->setTimezone(self::TIMEZONE)->toIso8601String();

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
            'status' => $this->status,
            'published_at' => $time($this->published_at),
            'created_at' => $time($this->created_at),
            'updated_at' => $time($this->updated_at),
        ];
    }
}
