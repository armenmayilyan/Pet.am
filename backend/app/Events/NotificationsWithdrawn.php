<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;

/**
 * Notifications that stopped being true (a like was taken back) and were deleted.
 * Without this an open page would keep showing them, and counting them, until reloaded.
 */
class NotificationsWithdrawn extends LiveEvent
{
    /** @param  list<int>  $ids */
    public function __construct(public readonly int $userId, public readonly array $ids)
    {
        parent::__construct();
    }

    public function broadcastOn(): Channel
    {
        return new PrivateChannel('users.'.$this->userId);
    }

    public function broadcastAs(): string
    {
        return 'notification.deleted';
    }

    protected function payload(): array
    {
        return ['ids' => $this->ids];
    }
}
