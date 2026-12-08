<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * On Supabase, `tickets` already exists, so this migration does nothing
 * there. It creates an equivalent table for local/test databases.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('tickets')) {
            return;
        }

        Schema::create('tickets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('order_id')->constrained('orders')->cascadeOnDelete();
            $table->uuid('event_id')->index();
            $table->text('ticket_code')->unique();
            $table->json('peserta');
            $table->json('email_status')->default('{"is_sent":false,"sent_at":null}');
            $table->json('check_in')->nullable();
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        // Never drop the Supabase-managed table.
    }
};
