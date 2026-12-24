<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CommentController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\PostController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\SessionController;
use Illuminate\Support\Facades\Route;

// Ids in addresses are numbers; anything else is "not found" before it reaches a controller.
Route::pattern('post', '[0-9]+');
Route::pattern('comment', '[0-9]+');

Route::prefix('v1')->group(function () {
    // Open to everyone. A token, when sent, only adds "did I like this" to the answers.
    Route::get('config', [SessionController::class, 'config']);
    Route::get('posts', [PostController::class, 'index']);
    Route::get('posts/{post}', [PostController::class, 'show'])->whereNumber('post');
    Route::get('users/{user}', [ProfileController::class, 'show']);

    // Accounts. A guest token sent with "register" turns that guest into the new account.
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:guest');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:30,1');
    Route::post('guest', [SessionController::class, 'guest'])->middleware('throttle:guest');

    Route::middleware(['auth:sanctum', 'throttle:writes'])->group(function () {
        Route::get('me', [SessionController::class, 'me']);
        Route::patch('me', [SessionController::class, 'update']);
        Route::post('logout', [AuthController::class, 'logout']);

        Route::post('posts', [PostController::class, 'store']);
        Route::patch('posts/{post}', [PostController::class, 'update']);
        Route::delete('posts/{post}', [PostController::class, 'destroy']);

        Route::get('notifications', [NotificationController::class, 'index']);
        Route::post('notifications/read', [NotificationController::class, 'readAll']);

        // PUT/DELETE rather than "toggle": sending the same request twice gives the same result.
        Route::put('posts/{post}/like', [PostController::class, 'like']);
        Route::delete('posts/{post}/like', [PostController::class, 'unlike']);

        Route::post('posts/{post}/comments', [CommentController::class, 'store']);
        Route::delete('comments/{comment}', [CommentController::class, 'destroy']);
    });
});
