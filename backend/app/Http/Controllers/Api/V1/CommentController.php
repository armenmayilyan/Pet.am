<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\CreateComment;
use App\Events\CommentDeleted;
use App\Http\Controllers\Controller;
use App\Http\Resources\CommentResource;
use App\Models\Comment;
use App\Models\Post;
use App\Support\Live;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class CommentController extends Controller
{
    public function store(Request $request, Post $post, CreateComment $action): JsonResponse
    {
        if (is_string($request->input('body'))) {
            $request->merge(['body' => trim($request->input('body'))]);
        }

        $data = $request->validate([
            'body' => ['required', 'string', 'max:'.Comment::MAX_LENGTH],
            'client_id' => ['required', 'uuid'],
            'parent_id' => ['nullable', 'integer'],
        ]);

        [$comment, $created] = $action->handle($post, $request->user(), $data['body'], $data['client_id'], $data['parent_id'] ?? null);

        return (new CommentResource($comment))->response()->setStatusCode($created ? 201 : 200);
    }

    public function destroy(Request $request, Comment $comment): Response
    {
        Gate::authorize('delete', $comment);

        // A top-level comment takes its replies with it (the database cascades the delete).
        // Locking the comment makes replies sent at this moment wait and then fail cleanly,
        // so the list announced to everyone is exactly what was deleted.
        $ids = DB::transaction(function () use ($comment) {
            Comment::query()->lockForUpdate()->findOrFail($comment->id);
            $ids = [$comment->id, ...$comment->replies()->pluck('id')->all()];
            $comment->delete();

            return $ids;
        });

        Live::send(new CommentDeleted($comment->post_id, $ids));

        return response()->noContent();
    }
}
