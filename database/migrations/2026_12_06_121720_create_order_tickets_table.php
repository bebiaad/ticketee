<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('order_tickets')) {
            return;
        }

        Schema::create('order_tickets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('order_id')->constrained('orders')->cascadeOnDelete();
            $table->string('name');
            $table->string('email');
            $table->string('code', 32)->nullable()->unique();
            $table->string('status', 64)->default('Menunggu pembayaran');
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_tickets');
    }
};
