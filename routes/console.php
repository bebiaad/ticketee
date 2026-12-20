<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Keeps events.status consistent; the pages rely on Event::displayStatus().
Schedule::command('events:close-finished')->everyTenMinutes()->withoutOverlapping();
