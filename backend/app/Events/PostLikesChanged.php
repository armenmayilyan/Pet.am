<?php

namespace App\Events;

class PostLikesChanged extends LiveEvent
{
    public function __construct(
        public readonly int $postId,
        public readonly int $likesCount,
        public readonly int $likesRevision,
        public readonly int $userId,
        public readonly bool $liked,
    ) {
        parent::__construct();
    }

    public function broadcastAs(): string
    {
        return 'post.likes';
    }

    protected function payload(): array
    {
        return [
            'post_id' => $this->postId,
            // The total, not "+1": applying it twice or late cannot corrupt the counter.
            'likes_count' => $this->likesCount,
            'likes_revision' => $this->likesRevision,
            'user_id' => $this->userId,
            'liked' => $this->liked,
        ];
    }
}
