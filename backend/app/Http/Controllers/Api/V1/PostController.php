<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\SetPostLike;
use App\Events\PostCreated;
use App\Events\PostDeleted;
use App\Events\PostUpdated;
use App\Http\Controllers\Controller;
use App\Http\Resources\PostResource;
use App\Models\Post;
use App\Support\Live;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class PostController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        return PostResource::collection(
            self::feed(Post::query(), $request->user('sanctum')?->id)->limit(100)->get()
        );
    }

    public function show(Request $request, Post $post): PostResource
    {
        return new PostResource(self::feed(Post::query(), $request->user('sanctum')?->id)->findOrFail($post->id));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request, ['client_id' => ['required', 'uuid']]);
        $user = $request->user();
        $same = ['user_id' => $user->id, 'client_id' => $data['client_id']];

        // The same attempt sent twice returns the post created the first time.
        if ($existing = Post::query()->where($same)->first()) {
            return $this->summary($existing)->response()->setStatusCode(200);
        }

        try {
            $post = Post::query()->create([...$data, 'user_id' => $user->id]);
        } catch (UniqueConstraintViolationException) {
            return $this->summary(Post::query()->where($same)->firstOrFail())->response()->setStatusCode(200);
        }

        Live::send(new PostCreated($post->load('user', 'comments')));

        return $this->summary($post)->response()->setStatusCode(201);
    }

    public function update(Request $request, Post $post): PostResource
    {
        Gate::authorize('update', $post);

        $post->fill($this->validated($request));
        if ($post->isDirty()) {
            $post->edited_at = now();
            $post->save();
            Live::send(new PostUpdated($post->load('user', 'comments.user', 'comments.replyTo')));
        }

        return new PostResource(self::feed(Post::query(), $request->user()->id)->findOrFail($post->id));
    }

    public function destroy(Request $request, Post $post): Response
    {
        Gate::authorize('delete', $post);

        // Likes, comments and notifications about the post go with it (database cascade).
        $post->delete();
        Live::send(new PostDeleted($post->id));

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, array $extra = []): array
    {
        if (is_string($request->input('body'))) {
            $request->merge(['body' => trim($request->input('body'))]);
        }

        return $request->validate([
            'body' => ['required', 'string', 'max:'.Post::MAX_LENGTH],
            'category' => ['required', Rule::in(Post::CATEGORIES)],
            'topic' => ['required', Rule::in(Post::TOPICS)],
            ...$extra,
        ]);
    }

    public function like(Request $request, Post $post, SetPostLike $action): PostResource
    {
        return $this->summary($action->handle($post, $request->user(), true));
    }

    public function unlike(Request $request, Post $post, SetPostLike $action): PostResource
    {
        return $this->summary($action->handle($post, $request->user(), false));
    }

    /** Posts with everything a card shows, newest first. */
    public static function feed(Builder $query, ?int $viewerId): Builder
    {
        return $query
            ->with(['user', 'comments' => fn ($comments) => $comments->with(['user', 'replyTo'])->oldest()->oldest('id')])
            ->withCount('likes')
            ->withExists(['likes as liked' => fn ($likes) => $likes->where('user_id', $viewerId ?? 0)])
            ->latest()->latest('id');
    }

    /** The post as a card shows it, read again after the change. */
    private function summary(Post $post): PostResource
    {
        // Read afresh rather than completing the object in hand:
        // the post may have been deleted by its author a moment ago, and then the answer is "not found".
        $fresh = Post::query()
            ->withCount('likes')
            ->with(['user', 'comments' => fn ($c) => $c->with(['user', 'replyTo'])->oldest()->oldest('id')])
            ->findOrFail($post->id);

        // Whether this viewer likes it is known to the caller, not to the query above.
        if (array_key_exists('liked', $post->getAttributes())) {
            $fresh->setAttribute('liked', $post->getAttribute('liked'));
        }

        return new PostResource($fresh);
    }
}
