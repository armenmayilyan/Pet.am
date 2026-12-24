<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Models\ActivityNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class NotificationController extends Controller
{
    /** The signed-in person's own notifications; nobody else's can be requested. */
    public function index(Request $request): JsonResponse
    {
        $mine = ActivityNotification::query()->where('user_id', $request->user()->id);

        return response()->json([
            'data' => NotificationResource::collection(
                (clone $mine)->with(['actor', 'post', 'comment'])->latest()->latest('id')->limit(30)->get()
            )->resolve(),
            'meta' => ['unread' => (clone $mine)->whereNull('read_at')->count()],
        ]);
    }

    public function readAll(Request $request): Response
    {
        ActivityNotification::query()
            ->where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->noContent();
    }
}
