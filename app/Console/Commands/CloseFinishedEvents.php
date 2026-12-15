<?php

namespace App\Console\Commands;

use App\Models\Event;
use Illuminate\Console\Command;

/**
 * Keeps events.status in step with the schedule: published events whose
 * end_at has passed become closed. Drafts are never touched. Pages do not
 * depend on this (they use Event::displayStatus()); it only keeps the
 * database consistent.
 */
class CloseFinishedEvents extends Command
{
    protected $signature = 'events:close-finished';

    protected $description = 'Ubah status event published yang sudah lewat end_at menjadi closed';

    public function handle(): int
    {
        $closed = Event::query()
            ->where('status', 'published')
            ->where('end_at', '<=', now())
            ->update(['status' => 'closed', 'updated_at' => now()]);

        $this->info("{$closed} event ditutup.");

        return self::SUCCESS;
    }
}
