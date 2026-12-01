<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * On Supabase, `events` already exists (created in the Supabase dashboard with
 * its checks, RLS policies and published_at/updated_at triggers), so this
 * migration does nothing there. It creates an equivalent table for local/test
 * databases such as the SQLite database used by the test suite.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('events')) {
            return;
        }

        Schema::create('events', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('owner_id')->index();
            $table->string('status')->default('draft');
            $table->json('detail')->default('{}');
            $table->timestampTz('start_at');
            $table->timestampTz('end_at');
            $table->timestampTz('registration_close_at');
            $table->integer('harga_tiket');
            $table->integer('quota_tiket');
            $table->integer('tiket_terjual')->default(0);
            $table->timestampTz('published_at')->nullable();
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        // Never drop the Supabase-managed table.
    }
};
