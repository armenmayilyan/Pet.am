<?php

namespace App\Http\Controllers\Api\V1;

use App\Events\LiveEvent;
use App\Events\UserUpdated;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\Live;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SessionController extends Controller
{
    private const GUEST_WORD = ['hy' => 'Հյուր', 'ru' => 'Гость', 'en' => 'Guest'];

    /** What the browser needs to open the live connection. The key is public by design. */
    public function config(): JsonResponse
    {
        return response()->json(['data' => [
            'live' => [
                'enabled' => config('broadcasting.default') === 'reverb',
                'key' => config('broadcasting.connections.reverb.key'),
                'channel' => LiveEvent::CHANNEL,
            ],
        ]]);
    }

    /**
     * Creates a guest account for a new visitor and returns its token.
     * Stands in for registration until real sign-up exists.
     */
    public function guest(Request $request): JsonResponse
    {
        $data = $request->validate(['locale' => ['nullable', 'in:hy,ru,en']]);

        $user = User::query()->create([
            'username' => 'guest-'.Str::lower(Str::random(10)),
            'name' => self::GUEST_WORD[$data['locale'] ?? 'hy'].' '.random_int(1000, 9999),
            'is_guest' => true,
        ]);

        return response()->json([
            'data' => ['token' => $user->createToken('guest')->plainTextToken, 'user' => new UserResource($user)],
        ], 201);
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }

    public function update(Request $request): UserResource
    {
        $request->merge(array_map(
            fn ($value) => is_string($value) ? trim(preg_replace('/\s+/u', ' ', $value)) : $value,
            $request->only(['name', 'city', 'bio']),
        ));

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:40'],
            'city' => ['sometimes', 'nullable', 'string', 'max:60'],
            'bio' => ['sometimes', 'nullable', 'string', 'max:300'],
        ]);

        $user = $request->user();
        $user->update($data);

        // The new name must appear next to this person's comments on every open page.
        if ($user->wasChanged('name')) {
            Live::send(new UserUpdated($user));
        }

        return new UserResource($user);
    }
}
