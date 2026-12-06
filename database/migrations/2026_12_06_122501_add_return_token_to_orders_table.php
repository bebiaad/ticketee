<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('orders') || Schema::hasColumn('orders', 'return_token')) {
            return;
        }

        Schema::table('orders', function (Blueprint $table) {
            $table->string('return_token', 64)->nullable()->unique()->after('invoice_number');
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('orders') || ! Schema::hasColumn('orders', 'return_token')) {
            return;
        }

        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique(['return_token']);
            $table->dropColumn('return_token');
        });
    }
};
