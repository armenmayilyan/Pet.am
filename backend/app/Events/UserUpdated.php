<?php

namespace App\Events;

use App\Http\Resources\UserResource;
use App\Models\User;

class UserUpdated extends LiveEvent
{
    public function __construct(public readonly User $user)
    {
        parent::__construct();
    }

    public function broadcastAs(): string
    {
        return 'user.updated';
    }

    protected function payload(): array
    {
        return ['user' => (new UserResource($this->user))->resolve()];
    }
}
