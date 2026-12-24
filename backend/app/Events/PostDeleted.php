<?php

namespace App\Events;

class PostDeleted extends LiveEvent
{
    public function __construct(public readonly int $postId)
    {
        parent::__construct();
    }

    public function broadcastAs(): string
    {
        return 'post.deleted';
    }

    protected function payload(): array
    {
        return ['post_id' => $this->postId];
    }
}
