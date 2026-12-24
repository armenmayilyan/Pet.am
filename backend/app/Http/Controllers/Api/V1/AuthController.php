<?php

namespace App\Http\Controllers\Api\V1;

use App\Events\UserUpdated;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\Live;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private const LOGIN_ATTEMPTS = 5;

    /**
     * Creates an account. A guest who registers keeps their account,
     * so the comments and likes they already made stay theirs.
     */
    public function register(Request $request): JsonResponse
    {
        $request->merge([
            'name' => is_string($request->input('name')) ? trim(preg_replace('/\s+/u', ' ', $request->input('name'))) : $request->input('name'),
            'email' => is_string($request->input('email')) ? Str::lower(trim($request->input('email'))) : $request->input('email'),
        ]);

        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:40'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'confirmed', Password::min(8), 'max:200'],
        ]);

        $account = [
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'is_guest' => false,
            'username' => $this->username($data['name']),
        ];

        try {
            return $this->createAccount($request, $account);
        } catch (UniqueConstraintViolationException) {
            // Two registrations with one e-mail at the same moment: the second gets the usual answer.
            throw ValidationException::withMessages(['email' => __('validation.unique', ['attribute' => 'email'])]);
        }
    }

    /** @param  array<string, mixed>  $account */
    private function createAccount(Request $request, array $account): JsonResponse
    {
        $guest = $request->user('sanctum');
        if ($guest?->is_guest) {
            $guest->update($account);
            Live::send(new UserUpdated($guest));

            return $this->session($guest, $request->bearerToken(), 200);
        }

        $user = User::query()->create($account);

        return $this->session($user, $user->createToken('login')->plainTextToken, 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);
        $email = Str::lower(trim($data['email']));

        // Slows down password guessing: five wrong tries per address and e-mail, then a pause.
        $throttle = 'login:'.$email.'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($throttle, self::LOGIN_ATTEMPTS)) {
            throw ValidationException::withMessages([
                'email' => __('auth.throttle', ['seconds' => RateLimiter::availableIn($throttle)]),
            ])->status(429);
        }

        $user = User::query()->where('email', $email)->first();

        // The same answer for an unknown e-mail and a wrong password: it does not reveal who is registered.
        if (! $user || ! $user->password || ! Hash::check($data['password'], $user->password)) {
            RateLimiter::hit($throttle, 60);
            throw ValidationException::withMessages(['email' => __('auth.failed')]);
        }

        RateLimiter::clear($throttle);

        return $this->session($user, $user->createToken('login')->plainTextToken, 200);
    }

    /** Ends this session only: the token used for the request stops working. */
    public function logout(Request $request): Response
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    private function session(User $user, string $token, int $status): JsonResponse
    {
        return response()->json(['data' => ['token' => $token, 'user' => new UserResource($user)]], $status);
    }

    private function username(string $name): string
    {
        $base = Str::limit(Str::slug($name) ?: 'user', 40, '');
        do {
            $username = $base.'-'.Str::lower(Str::random(5));
        } while (User::query()->where('username', $username)->exists());

        return $username;
    }
}
