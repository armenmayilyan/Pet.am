<?php

namespace App\Http\Resources;

use App\Models\Post;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Post */
class PostResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'category' => $this->category,
            'topic' => $this->topic,
            'author' => new UserResource($this->user),
            'text' => $this->translations['text'] ?? $this->body,
            'pet' => $this->translations['pet'] ?? null,
            'city' => $this->translations['city'] ?? null,
            'photo' => $this->photo,
            'created_at' => $this->created_at->toIso8601String(),
            'edited' => $this->edited_at !== null,
            'likes_count' => $this->likesCount(),
            'likes_revision' => $this->likes_revision,
            'liked' => (bool) ($this->liked ?? false),
            'comments' => CommentResource::collection($this->comments),
        ];
    }
}
