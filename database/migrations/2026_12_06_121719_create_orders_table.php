<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('orders')) {
            return;
        }

        Schema::create('orders', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('invoice_number', 64)->unique();
            $table->uuid('user_id')->index();
            $table->uuid('event_id')->index();
            $table->string('status', 32)->default('pending_payment')->index();
            $table->unsignedInteger('amount');
            $table->unsignedSmallInteger('quantity');
            $table->string('method', 32)->nullable();
            $table->timestampTz('payment_due_at')->nullable();
            $table->timestampTz('paid_at')->nullable();
            $table->timestampTz('cancelled_at')->nullable();
            $table->string('doku_request_id', 128)->nullable()->unique();
            $table->string('doku_token_id', 128)->nullable();
            $table->text('doku_payment_url')->nullable();
            $table->string('doku_expired_date', 32)->nullable();
            $table->json('doku_session')->nullable();
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
