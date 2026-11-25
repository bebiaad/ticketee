<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * On Supabase, `profiles` already exists (created in the Supabase dashboard,
 * linked to auth.users and filled by the `on_auth_user_created` trigger),
 * so this migration does nothing there. It creates an equivalent table for
 * local/test databases (e.g. the SQLite database used by the test suite).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('profiles')) {
            return;
        }

        Schema::create('profiles', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->text('email');
            $table->json('data')->default('{}');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        // Never drop the Supabase-managed table.
    }
};
