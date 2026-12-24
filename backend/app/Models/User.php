<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = ['username', 'name', 'is_guest', 'city', 'bio', 'translations', 'email', 'password'];

    protected $hidden = ['password', 'remember_token', 'email'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_guest' => 'boolean',
            'translations' => 'array',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'username';
    }

    public function posts(): HasMany
    {
        return $this->hasMany(Post::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    /**
     * A text as the API returns it: all three languages for demo profiles, a plain string otherwise.
     *
     * @return array<string, string>|string|null
     */
    public function text(string $field): array|string|null
    {
        return $this->translations[$field] ?? $this->getAttribute($field);
    }

    /** @return array<string, string>|string */
    public function initials(): array|string
    {
        if (isset($this->translations['initials'])) {
            return $this->translations['initials'];
        }

        $words = preg_split('/\s+/u', trim($this->name), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $letters = array_map(fn (string $word) => mb_strtoupper(mb_substr($word, 0, 1)), array_slice($words, 0, 2));

        return implode('', $letters) ?: '?';
    }
}
