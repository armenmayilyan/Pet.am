<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Support\Str;

/**
 * Base for everything sent to browsers over the public "feed" channel.
 *
 * Sent immediately rather than through the queue, so no queue worker is needed.
 * Each event has a unique id; browsers ignore an id they have already handled.
 */
abstract class LiveEvent implements ShouldBroadcastNow
{
    public const CHANNEL = 'feed';

    public readonly string $eventId;

    public function __construct()
    {
        $this->eventId = (string) Str::uuid();
    }

    abstract public function broadcastAs(): string;

    /** @return array<string, mixed> */
    abstract protected function payload(): array;

    public function broadcastOn(): Channel
    {
        return new Channel(self::CHANNEL);
    }

    /** @return array<string, mixed> */
    public function broadcastWith(): array
    {
        return ['event_id' => $this->eventId, ...$this->payload()];
    }
}
