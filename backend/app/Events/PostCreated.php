<?php

namespace App\Events;

use App\Http\Resources\PostResource;
use App\Models\Post;

class PostCreated extends LiveEvent
{
    public function __construct(public readonly Post $post)
    {
        parent::__construct();
    }

    public function broadcastAs(): string
    {
        return 'post.created';
    }

    protected function payload(): array
    {
        // "liked" is per viewer and is not part of a message sent to everyone.
        return ['post' => collect((new PostResource($this->post))->resolve())->except('liked')->all()];
    }
}
