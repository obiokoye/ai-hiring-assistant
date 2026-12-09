<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json([
    'name' => 'AI Hiring Assistant API',
    'docs' => 'https://github.com/obiokoye/ai-hiring-assistant',
    'endpoints' => ['GET /api/health', 'GET /api/jobs', 'GET /api/jobs/{id}', 'POST /api/jobs/{id}/screen', 'POST /api/jobs/{id}/candidates', 'POST /api/candidates/{id}/decision'],
]));
