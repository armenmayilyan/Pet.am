<?php

namespace App\Support;

use App\Events\NotificationCreated;
use App\Events\NotificationsWithdrawn;
use App\Models\ActivityNotification;
use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;

/**
 * Tells people about likes, comments and replies.
 * Nobody is notified about their own actions, and one fact produces at most one notification.
 */
class Notifier
{
    public static function send(int $recipientId, User $actor, string $type, Post $post, ?Comment $comment, string $key): void
    {
        self::announce(self::record($recipientId, $actor, $type, $post, $comment, $key));
    }

    /**
     * Saves the notification without announcing it, so it can be part of a database transaction.
     * Returns it only when this call created it.
     */
    public static function record(int $recipientId, User $actor, string $type, Post $post, ?Comment $comment, string $key): ?ActivityNotification
    {
        if ($recipientId === $actor->id) {
            return null;
        }

        try {
            $notification = ActivityNotification::query()->firstOrCreate(
                ['user_id' => $recipientId, 'dedupe_key' => $key],
                ['actor_id' => $actor->id, 'type' => $type, 'post_id' => $post->id, 'comment_id' => $comment?->id],
            );
        } catch (UniqueConstraintViolationException) {
            return null; // A simultaneous request has just created it.
        } catch (QueryException $e) {
            // The post or comment was deleted at this very moment: there is nothing left to tell about.
            // Anything else is reported, but a notification never fails the action that caused it.
            if (! self::brokenLink($e)) {
                report($e);
            }

            return null;
        }

        return $notification->wasRecentlyCreated ? $notification : null;
    }

    /** Pushes a newly saved notification to its recipient's open pages. */
    public static function announce(?ActivityNotification $notification): void
    {
        if (! $notification) {
            return;
        }

        $notification->load(['actor', 'post', 'comment']);

        // What it was about may have been deleted in the meantime; then there is nothing to announce.
        if ($notification->post && ($notification->comment_id === null || $notification->comment)) {
            Live::send(new NotificationCreated($notification));
        }
    }

    /** A row this one must point to (post, comment, person) is gone. */
    public static function brokenLink(QueryException $e): bool
    {
        return $e->getCode() === '23000' && ! $e instanceof UniqueConstraintViolationException;
    }

    public static function likeKey(Post $post, User $actor): string
    {
        return "like:{$post->id}:{$actor->id}";
    }

    /**
     * A like that was taken back is no longer news. Deletes its notification
     * and returns the event that tells the recipient's open pages, if there was one.
     */
    public static function forgetLike(Post $post, User $actor): ?NotificationsWithdrawn
    {
        $mine = ActivityNotification::query()
            ->where(['user_id' => $post->user_id, 'dedupe_key' => self::likeKey($post, $actor)]);
        $ids = $mine->pluck('id')->all();

        if ($ids === []) {
            return null;
        }
        $mine->delete();

        return new NotificationsWithdrawn($post->user_id, $ids);
    }
}
