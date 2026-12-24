<?php

namespace Tests\Feature;

use App\Events\CommentCreated;
use App\Events\CommentDeleted;
use App\Events\NotificationCreated;
use App\Events\NotificationsWithdrawn;
use App\Events\PostCreated;
use App\Events\PostDeleted;
use App\Events\PostLikesChanged;
use App\Events\PostUpdated;
use App\Events\UserUpdated;
use App\Models\ActivityNotification;
use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AccountsPostsNotificationsTest extends TestCase
{
    use RefreshDatabase;

    private const ACCOUNT = ['name' => 'Бен Тестов', 'email' => 'Ben@Example.com', 'password' => 'correct horse', 'password_confirmation' => 'correct horse'];

    protected function setUp(): void
    {
        parent::setUp();
        Event::fake([NotificationCreated::class, NotificationsWithdrawn::class, PostCreated::class, PostUpdated::class, PostDeleted::class, UserUpdated::class,
            PostLikesChanged::class, CommentCreated::class, CommentDeleted::class]);
    }

    private function signIn(?User $user = null): User
    {
        return Sanctum::actingAs($user ?? User::factory()->create());
    }

    private function asToken(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    // --- Accounts ---------------------------------------------------------------------------

    public function test_registration_creates_an_account_with_a_hashed_password(): void
    {
        $response = $this->postJson('/api/v1/register', self::ACCOUNT)->assertCreated()
            ->assertJsonPath('data.user.name', 'Бен Тестов')->assertJsonPath('data.user.is_guest', false)
            ->assertJsonMissingPath('data.user.email')->assertJsonMissingPath('data.user.password');

        $user = User::query()->where('email', 'ben@example.com')->firstOrFail();
        $this->assertNotSame('correct horse', $user->password);
        $this->assertTrue(Hash::check('correct horse', $user->password));
        $this->assertStringStartsWith('ben-testov-', $user->username);

        $this->asToken($response->json('data.token'))->getJson('/api/v1/me')->assertOk()->assertJsonPath('data.id', $user->id);
    }

    public function test_a_guest_who_registers_keeps_their_comments_and_likes(): void
    {
        $guest = $this->postJson('/api/v1/guest')->json('data');
        $post = Post::factory()->create();
        $this->asToken($guest['token'])->putJson("/api/v1/posts/{$post->id}/like")->assertOk();
        $this->postJson("/api/v1/posts/{$post->id}/comments", ['body' => 'Гостевой', 'client_id' => (string) Str::uuid()])->assertCreated();

        $this->postJson('/api/v1/register', self::ACCOUNT)->assertOk()
            ->assertJsonPath('data.user.id', $guest['user']['id'])
            ->assertJsonPath('data.token', $guest['token'])
            ->assertJsonPath('data.user.is_guest', false);

        $this->assertDatabaseCount('users', 2);
        $this->assertDatabaseHas('comments', ['user_id' => $guest['user']['id'], 'body' => 'Гостевой']);
        $this->getJson('/api/v1/posts')->assertJsonPath('data.0.liked', true)->assertJsonPath('data.0.comments.0.author.name', 'Бен Тестов');
        Event::assertDispatched(UserUpdated::class);
    }

    public function test_registration_rejects_bad_input_and_a_taken_email(): void
    {
        $this->postJson('/api/v1/register', self::ACCOUNT)->assertCreated();
        $this->app['auth']->forgetGuards();

        $this->postJson('/api/v1/register', [...self::ACCOUNT, 'email' => 'BEN@example.com'])->assertJsonValidationErrors('email');
        $this->postJson('/api/v1/register', [...self::ACCOUNT, 'email' => 'not-an-email'])->assertJsonValidationErrors('email');
        $this->postJson('/api/v1/register', [...self::ACCOUNT, 'email' => 'a@b.am', 'password' => 'short', 'password_confirmation' => 'short'])->assertJsonValidationErrors('password');
        $this->postJson('/api/v1/register', [...self::ACCOUNT, 'email' => 'a@b.am', 'password_confirmation' => 'different'])->assertJsonValidationErrors('password');
        $this->postJson('/api/v1/register', [...self::ACCOUNT, 'email' => 'a@b.am', 'name' => ' '])->assertJsonValidationErrors('name');
        // Extra fields cannot grant anything.
        $this->postJson('/api/v1/register', [...self::ACCOUNT, 'email' => 'c@d.am', 'is_guest' => true, 'id' => 1, 'username' => 'admin'])->assertCreated()
            ->assertJsonPath('data.user.is_guest', false);
        $this->assertDatabaseMissing('users', ['username' => 'admin']);
        $this->assertDatabaseCount('users', 2);
    }

    public function test_login_works_with_the_right_password_only_and_says_the_same_for_any_failure(): void
    {
        $this->postJson('/api/v1/register', self::ACCOUNT)->assertCreated();
        $demo = User::factory()->create(['email' => 'demo@example.com', 'password' => null]);
        $this->app['auth']->forgetGuards();

        $wrong = $this->postJson('/api/v1/login', ['email' => 'ben@example.com', 'password' => 'wrong'])->assertStatus(422);
        $unknown = $this->postJson('/api/v1/login', ['email' => 'nobody@example.com', 'password' => 'wrong'])->assertStatus(422);
        $this->assertSame($wrong->json('errors'), $unknown->json('errors'));
        // An account without a password (a demo profile) cannot be entered at all.
        $this->postJson('/api/v1/login', ['email' => $demo->email, 'password' => ''])->assertStatus(422);

        $token = $this->postJson('/api/v1/login', ['email' => ' BEN@example.com ', 'password' => 'correct horse'])->assertOk()->json('data.token');
        $this->asToken($token)->getJson('/api/v1/me')->assertOk()->assertJsonPath('data.name', 'Бен Тестов');
    }

    public function test_repeated_wrong_passwords_are_slowed_down(): void
    {
        $this->postJson('/api/v1/register', self::ACCOUNT)->assertCreated();
        $this->app['auth']->forgetGuards();

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/login', ['email' => 'ben@example.com', 'password' => 'wrong'])->assertStatus(422);
        }

        // Even the right password has to wait now.
        $this->postJson('/api/v1/login', ['email' => 'ben@example.com', 'password' => 'correct horse'])->assertStatus(429);
    }

    public function test_logout_ends_that_session_only(): void
    {
        $this->postJson('/api/v1/register', self::ACCOUNT)->assertCreated();
        $login = ['email' => 'ben@example.com', 'password' => 'correct horse'];
        $phone = $this->postJson('/api/v1/login', $login)->json('data.token');
        $laptop = $this->postJson('/api/v1/login', $login)->json('data.token');

        $this->asToken($phone)->postJson('/api/v1/logout')->assertNoContent();

        $this->asToken($phone)->getJson('/api/v1/me')->assertUnauthorized();
        $this->asToken($laptop)->getJson('/api/v1/me')->assertOk();
    }

    // --- Posts ------------------------------------------------------------------------------

    public function test_a_post_is_published_once_and_announced_once(): void
    {
        $user = $this->signIn();
        $payload = ['body' => '  Мой первый пост  ', 'category' => 'cats', 'topic' => 'stories', 'client_id' => (string) Str::uuid()];

        $first = $this->postJson('/api/v1/posts', $payload)->assertCreated()
            ->assertJsonPath('data.text', 'Мой первый пост')->assertJsonPath('data.author.id', $user->id)
            ->assertJsonPath('data.likes_count', 0)->assertJsonPath('data.edited', false);
        $again = $this->postJson('/api/v1/posts', $payload)->assertOk();

        $this->assertSame($first->json('data.id'), $again->json('data.id'));
        $this->assertDatabaseCount('posts', 1);
        Event::assertDispatchedTimes(PostCreated::class, 1);
        Event::assertDispatched(fn (PostCreated $e) => ! array_key_exists('liked', $e->broadcastWith()['post']));
        $this->getJson('/api/v1/posts/'.$first->json('data.id'))->assertOk()->assertJsonPath('data.text', 'Мой первый пост');
    }

    public function test_bad_posts_are_rejected(): void
    {
        $this->signIn();
        $ok = ['body' => 'Текст', 'category' => 'dogs', 'topic' => 'tips', 'client_id' => (string) Str::uuid()];

        $this->postJson('/api/v1/posts', [...$ok, 'body' => '  '])->assertJsonValidationErrors('body');
        $this->postJson('/api/v1/posts', [...$ok, 'body' => str_repeat('я', 2001)])->assertJsonValidationErrors('body');
        $this->postJson('/api/v1/posts', [...$ok, 'category' => 'dragons'])->assertJsonValidationErrors('category');
        $this->postJson('/api/v1/posts', [...$ok, 'topic' => 'spam'])->assertJsonValidationErrors('topic');
        $this->postJson('/api/v1/posts', [...$ok, 'client_id' => 'x'])->assertJsonValidationErrors('client_id');
        $this->assertDatabaseCount('posts', 0);
    }

    public function test_only_the_author_edits_or_deletes_a_post(): void
    {
        $author = $this->signIn();
        $post = Post::factory()->create(['user_id' => $author->id, 'likes_base' => 3]);
        Comment::factory()->create(['post_id' => $post->id]);
        $edit = ['body' => 'Исправлено', 'category' => 'birds', 'topic' => 'tips'];

        $this->signIn();
        $this->patchJson("/api/v1/posts/{$post->id}", $edit)->assertForbidden();
        $this->deleteJson("/api/v1/posts/{$post->id}")->assertForbidden();
        $this->assertDatabaseHas('posts', ['id' => $post->id, 'body' => $post->body]);

        $this->signIn($author);
        // Another person's id in the request does not change whose post it is.
        $this->patchJson("/api/v1/posts/{$post->id}", [...$edit, 'user_id' => 999, 'likes_base' => 1000000])->assertOk()
            ->assertJsonPath('data.text', 'Исправлено')->assertJsonPath('data.category', 'birds')
            ->assertJsonPath('data.author.id', $author->id)->assertJsonPath('data.likes_count', 3)
            // Marked as edited even when the edit comes in the same second as the post.
            ->assertJsonPath('data.edited', true);
        // Saving the same text again changes nothing and announces nothing.
        $this->patchJson("/api/v1/posts/{$post->id}", $edit)->assertOk();
        Event::assertDispatchedTimes(PostUpdated::class, 1);
        // A like does not make a post "edited".
        $other = Post::factory()->create();
        $this->putJson("/api/v1/posts/{$other->id}/like")->assertOk()->assertJsonPath('data.edited', false);
        $this->getJson('/api/v1/posts/abc')->assertNotFound();

        $this->deleteJson("/api/v1/posts/{$post->id}")->assertNoContent();
        $this->assertDatabaseMissing('posts', ['id' => $post->id]);
        $this->assertDatabaseCount('comments', 0);
        Event::assertDispatched(fn (PostDeleted $e) => $e->postId === $post->id);
        $this->getJson("/api/v1/posts/{$post->id}")->assertNotFound();
    }

    // --- Notifications ----------------------------------------------------------------------

    public function test_a_like_notifies_the_author_once_and_is_withdrawn_with_the_like(): void
    {
        $author = User::factory()->create();
        $post = Post::factory()->create(['user_id' => $author->id]);
        $fan = $this->signIn();

        $this->putJson("/api/v1/posts/{$post->id}/like")->assertOk();
        $this->putJson("/api/v1/posts/{$post->id}/like")->assertOk();

        $this->assertDatabaseCount('activity_notifications', 1);
        $this->assertDatabaseHas('activity_notifications', ['user_id' => $author->id, 'actor_id' => $fan->id, 'type' => 'like']);
        Event::assertDispatchedTimes(NotificationCreated::class, 1);
        Event::assertDispatched(function (NotificationCreated $e) use ($author) {
            $channel = $e->broadcastOn();

            return $channel instanceof PrivateChannel && $channel->name === 'private-users.'.$author->id;
        });

        $id = ActivityNotification::query()->value('id');
        $this->deleteJson("/api/v1/posts/{$post->id}/like")->assertOk();
        $this->deleteJson("/api/v1/posts/{$post->id}/like")->assertOk();
        $this->assertDatabaseCount('activity_notifications', 0);

        // The author's open pages are told to drop it, privately and once.
        Event::assertDispatchedTimes(NotificationsWithdrawn::class, 1);
        Event::assertDispatched(fn (NotificationsWithdrawn $e) => $e->ids === [$id]
            && $e->broadcastOn()->name === 'private-users.'.$author->id);
    }

    public function test_nobody_is_notified_about_their_own_actions(): void
    {
        $author = $this->signIn();
        $post = Post::factory()->create(['user_id' => $author->id]);

        $this->putJson("/api/v1/posts/{$post->id}/like")->assertOk();
        $root = $this->postJson("/api/v1/posts/{$post->id}/comments", ['body' => 'Сам себе', 'client_id' => (string) Str::uuid()])->json('data.id');
        $this->postJson("/api/v1/posts/{$post->id}/comments", ['body' => 'И ответ', 'client_id' => (string) Str::uuid(), 'parent_id' => $root])->assertCreated();

        $this->assertDatabaseCount('activity_notifications', 0);
        Event::assertNotDispatched(NotificationCreated::class);
    }

    public function test_comments_and_replies_notify_the_right_people_without_duplicates(): void
    {
        [$author, $commenter, $replier] = User::factory()->count(3)->create()->all();
        $post = Post::factory()->create(['user_id' => $author->id]);
        $url = "/api/v1/posts/{$post->id}/comments";

        $this->signIn($commenter);
        $payload = ['body' => 'Комментарий', 'client_id' => (string) Str::uuid()];
        $root = $this->postJson($url, $payload)->json('data.id');
        $this->postJson($url, $payload)->assertOk(); // the same attempt again

        $this->signIn($replier);
        $reply = $this->postJson($url, ['body' => 'Ответ', 'client_id' => (string) Str::uuid(), 'parent_id' => $root])->json('data.id');

        // The commenter answers the reply inside their own thread: only the replier hears about it.
        $this->signIn($commenter);
        $this->postJson($url, ['body' => 'Ответ на ответ', 'client_id' => (string) Str::uuid(), 'parent_id' => $reply])->assertCreated();

        $rows = ActivityNotification::query()->orderBy('id')->get(['user_id', 'actor_id', 'type'])->toArray();
        $this->assertSame([
            ['user_id' => $author->id, 'actor_id' => $commenter->id, 'type' => 'comment'],
            ['user_id' => $commenter->id, 'actor_id' => $replier->id, 'type' => 'reply'],
            ['user_id' => $replier->id, 'actor_id' => $commenter->id, 'type' => 'reply'],
        ], $rows);
        Event::assertDispatchedTimes(NotificationCreated::class, 3);
    }

    public function test_people_see_only_their_own_notifications_and_can_mark_them_read(): void
    {
        $author = User::factory()->create();
        $post = Post::factory()->create(['user_id' => $author->id, 'body' => 'Мой пост']);
        $fan = $this->signIn();
        $this->putJson("/api/v1/posts/{$post->id}/like");
        $this->postJson("/api/v1/posts/{$post->id}/comments", ['body' => 'Класс', 'client_id' => (string) Str::uuid()]);

        $this->getJson('/api/v1/notifications')->assertOk()->assertJsonCount(0, 'data')->assertJsonPath('meta.unread', 0);

        $this->signIn($author);
        $this->getJson('/api/v1/notifications')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('meta.unread', 2)
            ->assertJsonPath('data.0.type', 'comment')->assertJsonPath('data.0.excerpt', 'Класс')->assertJsonPath('data.0.actor.id', $fan->id)
            ->assertJsonPath('data.1.type', 'like')->assertJsonPath('data.1.excerpt', 'Мой пост')->assertJsonPath('data.1.read', false);

        $this->postJson('/api/v1/notifications/read')->assertNoContent();
        $this->getJson('/api/v1/notifications')->assertJsonPath('meta.unread', 0)->assertJsonPath('data.0.read', true);

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/notifications')->assertUnauthorized();
    }

    public function test_notifications_disappear_with_the_comment_or_post_they_are_about(): void
    {
        $author = User::factory()->create();
        $post = Post::factory()->create(['user_id' => $author->id]);
        $this->signIn();
        $comment = $this->postJson("/api/v1/posts/{$post->id}/comments", ['body' => 'Удалю', 'client_id' => (string) Str::uuid()])->json('data.id');
        $this->putJson("/api/v1/posts/{$post->id}/like");
        $this->assertDatabaseCount('activity_notifications', 2);

        $this->deleteJson("/api/v1/comments/{$comment}")->assertNoContent();
        $this->assertDatabaseCount('activity_notifications', 1);

        $this->signIn($author);
        $this->deleteJson("/api/v1/posts/{$post->id}")->assertNoContent();
        $this->assertDatabaseCount('activity_notifications', 0);
    }
}
