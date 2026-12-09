<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AgentClient;
use Illuminate\Http\JsonResponse;

class HealthController extends Controller
{
    public function __invoke(AgentClient $agent): JsonResponse
    {
        $health = $agent->health();

        return response()->json([
            'ok' => true,
            'agent_ok' => (bool) ($health['ok'] ?? false),
            'agent_demo_mode' => (bool) ($health['demo_mode'] ?? false),
            'agent_model' => $health['model'] ?? null,
        ]);
    }
}
