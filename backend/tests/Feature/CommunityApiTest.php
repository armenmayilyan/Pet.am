<?php

namespace Tests\Feature;

use App\Events\CommentCreated;
use App\Events\CommentDeleted;
use App\Events\PostLikesChanged;
use App\Events\UserUpdated;
use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use Database\Seeders\DemoSeeder;
use Illuminate\Contracts\Events\Dispatcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CommunityApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Event::fake([PostLikesChanged::class, CommentCreated::class, CommentDeleted::class, UserUpdated::class]);
    }

    private function signInAsGuest(): User
    {
        return Sanctum::actingAs(User::factory()->create());
    }

    public function test_a_visitor_gets_a_guest_account_and_a_working_token(): void
    {
        $response = $this->postJson('/api/v1/guest', ['locale' => 'ru'])->assertCreated();

        $this->assertStringStartsWith('Гость ', $response->json('data.user.name'));
        $this->assertTrue($response->json('data.user.is_guest'));

        $this->app['auth']->forgetGuards();
        $this->withToken($response->json('data.token'))->getJson('/api/v1/me')
            ->assertOk()->assertJsonPath('data.username', $response->json('data.user.username'));
    }

    public function test_writing_requires_a_token(): void
    {
        $post = Post::factory()->create();

        $this->putJson("/api/v1/posts/{$post->id}/like")->assertUnauthorized();
        $this->postJson("/api/v1/posts/{$post->id}/comments", ['body' => 'x', 'client_id' => (string) Str::uuid()])->assertUnauthorized();
        $this->getJson('/api/v1/posts')->assertOk();
    }

    public function test_liking_twice_counts_once_and_announces_once(): void
    {
        $post = Post::factory()->create(['likes_base' => 10]);
        $this->signInAsGuest();

        $this->putJson("/api/v1/posts/{$post->id}/like")->assertOk()
            ->assertJsonPath('data.likes_count', 11)->assertJsonPath('data.liked', true)->assertJsonPath('data.likes_revision', 1);
        $this->putJson("/api/v1/posts/{$post->id}/like")->assertOk()
            ->assertJsonPath('data.likes_count', 11)->assertJsonPath('data.likes_revision', 1);

        $this->assertDatabaseCount('post_likes', 1);
        Event::assertDispatchedTimes(PostLikesChanged::class, 1);
    }

    public function test_unliking_is_also_repeatable_and_each_person_has_their_own_like(): void
    {
        $post = Post::factory()->create(['likes_base' => 10]);

        $this->signInAsGuest();
        $this->putJson("/api/v1/posts/{$post->id}/like")->assertJsonPath('data.likes_count', 11);

        $second = $this->signInAsGuest();
        $this->getJson('/api/v1/posts')->assertJsonPath('data.0.liked', false)->assertJsonPath('data.0.likes_count', 11);
        $this->putJson("/api/v1/posts/{$post->id}/like")->assertJsonPath('data.likes_count', 12);
        $this->deleteJson("/api/v1/posts/{$post->id}/like")->assertJsonPath('data.likes_count', 11)->assertJsonPath('data.liked', false);
        $this->deleteJson("/api/v1/posts/{$post->id}/like")->assertJsonPath('data.likes_count', 11);

        $this->assertDatabaseMissing('post_likes', ['user_id' => $second->id]);
        Event::assertDispatchedTimes(PostLikesChanged::class, 3);
        Event::assertDispatched(fn (PostLikesChanged $e) => $e->likesRevision === 3 && $e->likesCount === 11 && ! $e->liked);
    }

    public function test_a_comment_is_saved_trimmed_and_announced(): void
    {
        $post = Post::factory()->create();
        $user = $this->signInAsGuest();

        $this->postJson("/api/v1/posts/{$post->id}/comments", ['body' => '  Привет!  ', 'client_id' => (string) Str::uuid()])
            ->assertCreated()
            ->assertJsonPath('data.text', 'Привет!')
            ->assertJsonPath('data.parent_id', null)
            ->assertJsonPath('data.author.username', $user->username);

        Event::assertDispatched(fn (CommentCreated $e) => $e->broadcastWith()['comment']['text'] === 'Привет!' && Str::isUuid($e->eventId));
    }

    public function test_the_same_attempt_sent_twice_creates_one_comment(): void
    {
        $post = Post::factory()->create();
        $this->signInAsGuest();
        $payload = ['body' => 'Один раз', 'client_id' => (string) Str::uuid()];

        $first = $this->postJson("/api/v1/posts/{$post->id}/comments", $payload)->assertCreated();
        $second = $this->postJson("/api/v1/posts/{$post->id}/comments", $payload)->assertOk();

        $this->assertSame($first->json('data.id'), $second->json('data.id'));
        $this->assertDatabaseCount('comments', 1);
        Event::assertDispatchedTimes(CommentCreated::class, 1);
    }

    public function test_bad_comments_are_rejected(): void
    {
        $post = Post::factory()->create();
        $other = Comment::factory()->create();
        $this->signInAsGuest();
        $url = "/api/v1/posts/{$post->id}/comments";
        $id = fn () => (string) Str::uuid();

        $this->postJson($url, ['body' => '   ', 'client_id' => $id()])->assertJsonValidationErrors('body');
        $this->postJson($url, ['body' => str_repeat('я', 501), 'client_id' => $id()])->assertJsonValidationErrors('body');
        $this->postJson($url, ['body' => 'ok'])->assertJsonValidationErrors('client_id');
        // A comment from another post cannot be answered here.
        $this->postJson($url, ['body' => 'ok', 'client_id' => $id(), 'parent_id' => $other->id])->assertJsonValidationErrors('parent_id');
        $this->postJson('/api/v1/posts/999999/comments', ['body' => 'ok', 'client_id' => $id()])->assertNotFound();

        $this->assertDatabaseCount('comments', 1);
        Event::assertNotDispatched(CommentCreated::class);
    }

    public function test_an_answer_to_a_reply_stays_in_the_thread_and_names_its_addressee(): void
    {
        $post = Post::factory()->create();
        $root = Comment::factory()->create(['post_id' => $post->id]);
        $reply = Comment::factory()->create(['post_id' => $post->id, 'parent_id' => $root->id]);
        $this->signInAsGuest();
        $url = "/api/v1/posts/{$post->id}/comments";

        $this->postJson($url, ['body' => 'К первому', 'client_id' => (string) Str::uuid(), 'parent_id' => $root->id])
            ->assertCreated()->assertJsonPath('data.parent_id', $root->id)->assertJsonPath('data.reply_to', null);

        $this->postJson($url, ['body' => 'К ответу', 'client_id' => (string) Str::uuid(), 'parent_id' => $reply->id])
            ->assertCreated()->assertJsonPath('data.parent_id', $root->id)
            ->assertJsonPath('data.reply_to.username', $reply->user->username);
    }

    public function test_only_the_author_deletes_a_comment_and_its_replies_go_with_it(): void
    {
        $author = $this->signInAsGuest();
        $root = Comment::factory()->create(['user_id' => $author->id]);
        $reply = Comment::factory()->create(['post_id' => $root->post_id, 'parent_id' => $root->id]);

        $this->signInAsGuest();
        $this->deleteJson("/api/v1/comments/{$root->id}")->assertForbidden();
        Event::assertNotDispatched(CommentDeleted::class);

        Sanctum::actingAs($author);
        $this->deleteJson("/api/v1/comments/{$root->id}")->assertNoContent();

        $this->assertDatabaseCount('comments', 0);
        Event::assertDispatched(fn (CommentDeleted $e) => $e->postId === $root->post_id && $e->commentIds === [$root->id, $reply->id]);
        $this->deleteJson("/api/v1/comments/{$root->id}")->assertNotFound();
    }

    public function test_a_profile_shows_the_person_their_posts_and_stats(): void
    {
        $user = User::factory()->create(['name' => 'Ани Тест', 'bio' => 'О себе', 'city' => 'Ереван']);
        $post = Post::factory()->create(['user_id' => $user->id, 'likes_base' => 5]);
        Post::factory()->create();
        Comment::factory()->count(2)->create(['user_id' => $user->id]);

        $this->getJson("/api/v1/users/{$user->username}")->assertOk()
            ->assertJsonPath('data.name', 'Ани Тест')
            ->assertJsonPath('data.initials', 'АТ')
            ->assertJsonPath('data.bio', 'О себе')
            ->assertJsonPath('data.is_me', false)
            ->assertJsonPath('data.stats', ['posts' => 1, 'comments' => 2, 'likes_received' => 5])
            ->assertJsonCount(1, 'data.posts')
            ->assertJsonPath('data.posts.0.id', $post->id)
            ->assertJsonMissingPath('data.email');

        Sanctum::actingAs($user);
        $this->getJson("/api/v1/users/{$user->username}")->assertJsonPath('data.is_me', true);
        $this->getJson('/api/v1/users/nobody')->assertNotFound();
    }

    public function test_a_person_edits_their_own_profile_and_the_new_name_is_announced(): void
    {
        $user = $this->signInAsGuest();

        $this->patchJson('/api/v1/me', ['name' => '  Нарек   В. ', 'bio' => 'Люблю собак', 'city' => ''])
            ->assertOk()->assertJsonPath('data.name', 'Нарек В.')->assertJsonPath('data.initials', 'НВ');

        $this->assertSame('Люблю собак', $user->fresh()->bio);
        $this->assertNull($user->fresh()->city);
        Event::assertDispatchedTimes(UserUpdated::class, 1);

        $this->patchJson('/api/v1/me', ['name' => 'Я'])->assertJsonValidationErrors('name');
        $this->patchJson('/api/v1/me', ['bio' => str_repeat('a', 301)])->assertJsonValidationErrors('bio');
        // Changing only the bio is not news for the feed.
        $this->patchJson('/api/v1/me', ['bio' => 'Другое'])->assertOk();
        Event::assertDispatchedTimes(UserUpdated::class, 1);
    }

    public function test_the_demo_content_loads_and_can_be_loaded_again(): void
    {
        $this->seed(DemoSeeder::class);
        $guest = User::factory()->create();
        $this->seed(DemoSeeder::class);

        $this->assertDatabaseCount('posts', 10);
        $this->assertSame(11, User::query()->where('is_guest', false)->count());
        $this->assertModelExists($guest);

        $feed = $this->getJson('/api/v1/posts')->assertOk();
        $this->assertSame('Ани Мкртчян', $feed->json('data.0.author.name.ru'));
        $this->assertSame(148, $feed->json('data.0.likes_count'));
        $this->assertSame(4, count($feed->json('data.0.comments')));
        $this->assertNotNull($feed->json('data.0.comments.2.parent_id'));

        $this->getJson('/api/v1/users/ani-mkrtchyan')->assertOk()->assertJsonPath('data.pets.0.emoji', '🐕');
    }

    public function test_a_change_is_saved_even_when_the_live_server_is_down(): void
    {
        Event::swap($this->app->make(Dispatcher::class));
        Event::listen(PostLikesChanged::class, fn () => throw new \RuntimeException('realtime server is down'));
        $this->withoutExceptionHandling();

        $post = Post::factory()->create();
        $this->signInAsGuest();

        $this->putJson("/api/v1/posts/{$post->id}/like")->assertOk()->assertJsonPath('data.likes_count', 1);
        $this->assertDatabaseCount('post_likes', 1);
    }
}
