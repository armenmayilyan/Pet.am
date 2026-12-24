<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // New guest accounts: enough for a family behind one address, not for a script.
        RateLimiter::for('guest', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));

        // Likes, comments and profile edits, per signed-in person.
        RateLimiter::for('writes', fn (Request $request) => Limit::perMinute(120)->by($request->user()?->id ?: $request->ip()));
    }
}
