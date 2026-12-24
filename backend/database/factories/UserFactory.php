<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<User> */
class UserFactory extends Factory
{
    public function definition(): array
    {
        return [
            'username' => 'user-'.Str::lower(Str::random(10)),
            'name' => fake()->name(),
            'is_guest' => true,
        ];
    }
}
