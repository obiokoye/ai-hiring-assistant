<?php

namespace App\Providers;

use App\Services\AgentClient;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(AgentClient::class, fn () => new AgentClient(
            baseUrl: config('services.agent.url'),
            token: config('services.agent.token') ?: null,
            timeout: config('services.agent.timeout'),
        ));
    }

    public function boot(): void
    {
        //
    }
}
