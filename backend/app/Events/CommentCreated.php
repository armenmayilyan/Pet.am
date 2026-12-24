<?php

namespace App\Events;

use App\Http\Resources\CommentResource;
use App\Models\Comment;

class CommentCreated extends LiveEvent
{
    public function __construct(public readonly Comment $comment)
    {
        parent::__construct();
    }

    public function broadcastAs(): string
    {
        return 'comment.created';
    }

    protected function payload(): array
    {
        return ['comment' => (new CommentResource($this->comment))->resolve()];
    }
}
