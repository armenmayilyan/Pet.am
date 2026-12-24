<?php

namespace App\Events;

class CommentDeleted extends LiveEvent
{
    /** @param list<int> $commentIds the comment and, for a top-level one, its replies */
    public function __construct(public readonly int $postId, public readonly array $commentIds)
    {
        parent::__construct();
    }

    public function broadcastAs(): string
    {
        return 'comment.deleted';
    }

    protected function payload(): array
    {
        return ['post_id' => $this->postId, 'comment_ids' => $this->commentIds];
    }
}
