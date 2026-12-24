<?php

namespace Database\Seeders;

use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Fictional people, posts and comments, so the site has something to show.
 * Safe to run again: it replaces the demo content and leaves guests' own accounts alone
 * (their likes and comments on demo posts go with the posts).
 */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $data = json_decode(file_get_contents(__DIR__.'/data/demo.json'), true, flags: JSON_THROW_ON_ERROR);

        DB::transaction(function () use ($data) {
            User::query()->where('is_guest', false)->whereNotNull('translations')->delete();

            $users = [];
            foreach ($data['users'] as $row) {
                $users[$row['key']] = User::query()->forceCreate([
                    'username' => $row['username'],
                    'name' => $row['translations']['name']['en'],
                    'translations' => $row['translations'],
                    'created_at' => now()->subDays($row['joined_days_ago']),
                    'updated_at' => now(),
                ]);
            }

            foreach ($data['posts'] as $row) {
                $at = now()->subMinutes($row['minutes_ago']);
                $post = Post::query()->create([
                    'user_id' => $users[$row['user']]->id,
                    'category' => $row['category'],
                    'topic' => $row['topic'],
                    'translations' => ['text' => $row['text'], 'pet' => $row['pet'], 'city' => $row['city']],
                    'photo' => $row['photo'],
                    'likes_base' => $row['likes'],
                    'created_at' => $at,
                    'updated_at' => $at,
                ]);

                foreach ($row['comments'] as $comment) {
                    $root = $this->comment($post, $users[$comment['user']], $comment, null);
                    foreach ($comment['replies'] as $reply) {
                        $this->comment($post, $users[$reply['user']], $reply, $root);
                    }
                }
            }
        });
    }

    private function comment(Post $post, User $author, array $row, ?Comment $parent): Comment
    {
        $at = now()->subMinutes($row['minutes_ago']);

        return Comment::query()->create([
            'post_id' => $post->id,
            'user_id' => $author->id,
            'parent_id' => $parent?->id,
            'translations' => ['text' => $row['text']],
            'created_at' => $at,
            'updated_at' => $at,
        ]);
    }
}
