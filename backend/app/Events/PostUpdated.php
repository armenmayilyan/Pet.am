<?php

namespace App\Events;

use App\Http\Resources\PostResource;
use App\Models\Post;

class PostUpdated extends LiveEvent
{
    public function __construct(public readonly Post $post)
    {
        parent::__construct();
    }

    public function broadcastAs(): string
    {
        return 'post.updated';
    }

    protected function payload(): array
    {
        // Only what an edit can change. "liked" is per viewer; likes and comments have their own messages,
        // and leaving them out keeps the message small however long the discussion is.
        return ['post' => collect((new PostResource($this->post))->resolve())->except(['liked', 'comments'])->all()];
    }
}
