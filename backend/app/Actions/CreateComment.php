<?php

namespace App\Actions;

use App\Events\CommentCreated;
use App\Models\ActivityNotification;
use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use App\Support\Live;
use App\Support\Notifier;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Validation\ValidationException;

class CreateComment
{
    /**
     * @return array{0: Comment, 1: bool} the comment and whether this call created it
     */
    public function handle(Post $post, User $user, string $body, string $clientId, ?int $answeredId): array
    {
        // The same attempt sent twice (double click, retry after a lost response) returns the first result.
        if ($existing = $this->existing($user, $clientId)) {
            return [$existing, false];
        }

        $answered = $answeredId === null ? null : Comment::query()->where('post_id', $post->id)->find($answeredId);

        if ($answeredId !== null && $answered === null) {
            throw ValidationException::withMessages(['parent_id' => __('validation.exists', ['attribute' => 'parent_id'])]);
        }

        try {
            $comment = Comment::query()->create([
                'post_id' => $post->id,
                'user_id' => $user->id,
                // Threads are one level deep: an answer to a reply joins the same thread and names its addressee.
                'parent_id' => $answered?->parent_id ?? $answered?->id,
                'reply_to_user_id' => $answered?->parent_id ? $answered->user_id : null,
                'body' => $body,
                'client_id' => $clientId,
            ]);
        } catch (UniqueConstraintViolationException) {
            // Two identical requests raced; the database let only one through.
            return [$this->existing($user, $clientId) ?? throw new \RuntimeException('Comment vanished after a duplicate insert.'), false];
        } catch (QueryException $e) {
            if (! Notifier::brokenLink($e)) {
                throw $e;
            }
            // Deleted while this comment was on its way: the post, or the comment being answered.
            if (! Post::query()->whereKey($post->id)->exists()) {
                throw (new ModelNotFoundException)->setModel(Post::class, [$post->id]);
            }
            throw ValidationException::withMessages(['parent_id' => __('validation.exists', ['attribute' => 'parent_id'])]);
        }

        $comment->load(['user', 'replyTo']);
        Live::send(new CommentCreated($comment));
        $this->notify($post, $user, $comment, $answered);

        return [$comment, true];
    }

    private function notify(Post $post, User $author, Comment $comment, ?Comment $answered): void
    {
        if ($answered === null) {
            Notifier::send($post->user_id, $author, ActivityNotification::COMMENT, $post, $comment, "comment:{$comment->id}");

            return;
        }

        // The person answered directly, and the owner of the thread if that is someone else.
        // Both get the same key, so one person is never told twice about one reply.
        $root = $answered->parent_id ? Comment::query()->find($answered->parent_id) : $answered;
        foreach (array_unique(array_filter([$answered->user_id, $root?->user_id])) as $recipientId) {
            Notifier::send($recipientId, $author, ActivityNotification::REPLY, $post, $comment, "reply:{$comment->id}");
        }
    }

    private function existing(User $user, string $clientId): ?Comment
    {
        return Comment::query()->with(['user', 'replyTo'])->where(['user_id' => $user->id, 'client_id' => $clientId])->first();
    }
}
