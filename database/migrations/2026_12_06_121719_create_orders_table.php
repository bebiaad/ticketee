<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * On Supabase, `orders` already exists (created in the Supabase dashboard with
 * its checks and triggers), so this migration does nothing there. It creates
 * an equivalent table for local/test databases such as SQLite.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('orders')) {
            return;
        }

        Schema::create('orders', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('user_id')->index();
            $table->uuid('event_id')->index();
            $table->text('invoice_number')->nullable()->unique();
            $table->string('return_token', 64)->nullable()->unique();
            $table->integer('jumlah_tiket');
            $table->integer('total_harga');
            $table->text('status')->default('pending')->index();
            $table->json('event_snapshot');
            $table->timestampTz('paid_at')->nullable();
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        // Never drop the Supabase-managed table.
    }
};
