<?php

namespace App\Events;

use App\Http\Resources\NotificationResource;
use App\Models\ActivityNotification;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;

class NotificationCreated extends LiveEvent
{
    public function __construct(public readonly ActivityNotification $notification)
    {
        parent::__construct();
    }

    /** Private: only the person it is addressed to may listen (see routes/channels.php). */
    public function broadcastOn(): Channel
    {
        return new PrivateChannel('users.'.$this->notification->user_id);
    }

    public function broadcastAs(): string
    {
        return 'notification.created';
    }

    protected function payload(): array
    {
        return ['notification' => (new NotificationResource($this->notification))->resolve()];
    }
}
