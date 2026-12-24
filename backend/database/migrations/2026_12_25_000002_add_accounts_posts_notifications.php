<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('posts', function (Blueprint $table) {
            // Chosen by the client per attempt to publish; a retry with the same id creates nothing new.
            $table->uuid('client_id')->nullable()->after('likes_revision');
            $table->unique(['user_id', 'client_id']);
        });

        Schema::create('activity_notifications', function (Blueprint $table) {
            $table->id();
            // Who is told, and who did it.
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('actor_id')->constrained('users')->cascadeOnDelete();
            $table->string('type', 20); // like | comment | reply
            $table->foreignId('post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('comment_id')->nullable()->constrained()->cascadeOnDelete();
            // One notification per real-world fact: "like:{post}:{actor}", "comment:{id}", "reply:{id}".
            $table->string('dedupe_key', 80);
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'dedupe_key']);
            $table->index(['user_id', 'read_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_notifications');
        Schema::table('posts', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'client_id']);
            $table->dropColumn('client_id');
        });
    }
};
