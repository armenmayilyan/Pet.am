<?php

namespace App\Http\Resources;

use App\Models\ActivityNotification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/** @mixin ActivityNotification */
class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'actor' => new UserResource($this->actor),
            'post_id' => $this->post_id,
            'comment_id' => $this->comment_id,
            // What it is about: the comment's text, or the liked post's.
            'excerpt' => $this->excerpt(
                $this->comment
                    ? ($this->comment->translations['text'] ?? $this->comment->body)
                    : ($this->post?->translations['text'] ?? $this->post?->body ?? '')
            ),
            'read' => $this->read_at !== null,
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }

    /** A line is enough for a notification. Text is one string, or one per language. */
    private function excerpt(string|array $text): string|array
    {
        $short = fn (string $value) => Str::limit($value, 140);

        return is_array($text) ? array_map($short, $text) : $short($text);
    }
}
