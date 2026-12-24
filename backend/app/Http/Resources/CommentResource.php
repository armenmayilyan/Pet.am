<?php

namespace App\Http\Resources;

use App\Models\Comment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Comment */
class CommentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'post_id' => $this->post_id,
            'parent_id' => $this->parent_id,
            'client_id' => $this->client_id,
            'author' => new UserResource($this->user),
            'reply_to' => $this->replyTo ? new UserResource($this->replyTo) : null,
            'text' => $this->translations['text'] ?? $this->body,
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }
}
