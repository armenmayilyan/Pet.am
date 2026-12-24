<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\PostResource;
use App\Http\Resources\UserResource;
use App\Models\PostLike;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function show(Request $request, User $user): JsonResponse
    {
        $viewerId = $request->user('sanctum')?->id;
        $posts = PostController::feed($user->posts()->getQuery(), $viewerId)->limit(50)->get();

        return response()->json(['data' => [
            ...(new UserResource($user))->resolve(),
            'city' => $user->text('city'),
            'bio' => $user->text('bio'),
            'pets' => $user->translations['pets'] ?? [],
            'joined_at' => $user->created_at->toIso8601String(),
            'is_me' => $viewerId === $user->id,
            'stats' => [
                'posts' => $user->posts()->count(),
                'comments' => $user->comments()->count(),
                'likes_received' => (int) $user->posts()->sum('likes_base')
                    + PostLike::query()->whereIn('post_id', $user->posts()->select('id'))->count(),
            ],
            'posts' => PostResource::collection($posts)->resolve(),
        ]]);
    }
}
