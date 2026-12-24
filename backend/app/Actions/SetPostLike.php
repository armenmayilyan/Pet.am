<?php

namespace App\Actions;

use App\Events\PostLikesChanged;
use App\Models\ActivityNotification;
use App\Models\Post;
use App\Models\PostLike;
use App\Models\User;
use App\Support\Live;
use App\Support\Notifier;
use Illuminate\Support\Facades\DB;

class SetPostLike
{
    /**
     * Puts the like into the wanted state. Repeating the same call changes nothing
     * and announces nothing, so a double click or a retried request is harmless.
     */
    public function handle(Post $post, User $user, bool $liked): Post
    {
        [$post, $changed, $notification, $withdrawn] = DB::transaction(function () use ($post, $user, $liked) {
            // Lock the post so two simultaneous likes are counted one after the other.
            $post = Post::query()->lockForUpdate()->findOrFail($post->id);
            $key = ['post_id' => $post->id, 'user_id' => $user->id];

            $changed = $liked
                ? PostLike::query()->firstOrCreate($key)->wasRecentlyCreated
                : PostLike::query()->where($key)->delete() > 0;

            $notification = $withdrawn = null;
            if ($changed) {
                $post->increment('likes_revision');

                // Under the same lock as the like itself. Done afterwards, a like and its immediate
                // withdrawal could finish in the wrong order and leave a notification about nothing.
                $liked
                    ? $notification = Notifier::record($post->user_id, $user, ActivityNotification::LIKE, $post, null, Notifier::likeKey($post, $user))
                    : $withdrawn = Notifier::forgetLike($post, $user);
            }

            return [$post->loadCount('likes'), $changed, $notification, $withdrawn];
        });

        $post->setAttribute('liked', $liked);

        if ($changed) {
            Live::send(new PostLikesChanged($post->id, $post->likesCount(), $post->likes_revision, $user->id, $liked));
            Notifier::announce($notification);
            if ($withdrawn) {
                Live::send($withdrawn);
            }
        }

        return $post;
    }
}
