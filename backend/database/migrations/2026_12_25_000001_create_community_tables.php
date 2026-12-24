<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Guests have no e-mail or password until real registration exists.
            $table->string('email')->nullable()->change();
            $table->string('password')->nullable()->change();

            $table->string('username', 60)->unique()->after('id');
            $table->boolean('is_guest')->default(false)->after('name');
            $table->string('city', 60)->nullable()->after('is_guest');
            $table->string('bio', 300)->nullable()->after('city');
            // Demo profiles carry their texts in three languages: name, initials, city, bio, pets.
            $table->json('translations')->nullable()->after('bio');
        });

        Schema::create('posts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('category', 20)->index();
            $table->string('topic', 20);
            $table->text('body')->nullable();
            // Demo posts: text, pet and city in three languages.
            $table->json('translations')->nullable();
            $table->json('photo')->nullable();
            // Likes the demo post "already had"; real likes are rows in post_likes.
            $table->unsignedInteger('likes_base')->default(0);
            // Grows by one on every real change, so clients can drop out-of-order updates.
            $table->unsignedBigInteger('likes_revision')->default(0);
            $table->timestamps();
            $table->index('created_at');
        });

        Schema::create('post_likes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('created_at')->nullable();
            // One like per person per post, enforced by the database.
            $table->unique(['post_id', 'user_id']);
        });

        Schema::create('comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Replies point at the top-level comment; threads are one level deep.
            $table->foreignId('parent_id')->nullable()->constrained('comments')->cascadeOnDelete();
            $table->foreignId('reply_to_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('body', 500)->nullable();
            $table->json('translations')->nullable();
            // Chosen by the client per attempt to send; a retry with the same id creates nothing new.
            $table->uuid('client_id')->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'client_id']);
            $table->index(['post_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('comments');
        Schema::dropIfExists('post_likes');
        Schema::dropIfExists('posts');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['username', 'is_guest', 'city', 'bio', 'translations']);
        });
    }
};
