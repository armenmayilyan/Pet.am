<?php

namespace App\Support;

use Throwable;

/**
 * Sends live updates to connected browsers.
 *
 * The change is already saved when this runs. If the realtime server is down, the request
 * must still succeed: browsers reload the feed when they reconnect, so nothing is lost.
 */
class Live
{
    public static function send(object $event): void
    {
        try {
            event($event);
        } catch (Throwable $exception) {
            report($exception);
        }
    }
}
