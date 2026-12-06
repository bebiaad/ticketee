<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('doku_webhook_notifications')) {
            return;
        }

        Schema::create('doku_webhook_notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('request_id', 128)->unique();
            $table->string('invoice_number', 64)->nullable()->index();
            $table->string('transaction_status', 32)->nullable();
            $table->json('payload');
            $table->timestampTz('processed_at')->nullable();
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('doku_webhook_notifications');
    }
};
