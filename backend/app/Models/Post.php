<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Post extends Model
{
    use HasFactory;

    public const CATEGORIES = ['dogs', 'cats', 'birds', 'rodents', 'fish', 'reptiles', 'other'];

    public const TOPICS = ['stories', 'questions', 'tips', 'meetups'];

    public const MAX_LENGTH = 2000;

    protected $fillable = ['user_id', 'category', 'topic', 'body', 'translations', 'photo', 'likes_base', 'client_id', 'created_at', 'updated_at'];

    protected function casts(): array
    {
        return ['translations' => 'array', 'photo' => 'array'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function likes(): HasMany
    {
        return $this->hasMany(PostLike::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    /** Likes shown to visitors: the demo starting number plus real likes. */
    public function likesCount(): int
    {
        return $this->likes_base + ($this->likes_count ?? $this->likes()->count());
    }
}
