<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

// The public "feed" channel (see App\Events\LiveEvent) needs no rule.
// A person's notifications go to a private channel only they may join.
Broadcast::channel('users.{id}', fn (User $user, int $id) => $user->id === $id);
