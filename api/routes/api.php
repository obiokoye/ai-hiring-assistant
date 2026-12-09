<?php

use App\Http\Controllers\Api\CandidateController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\JobOpeningController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

Route::get('/jobs', [JobOpeningController::class, 'index']);
Route::get('/jobs/{job}', [JobOpeningController::class, 'show']);
Route::post('/jobs/{job}/screen', [JobOpeningController::class, 'screen']);
Route::post('/jobs/{job}/candidates', [CandidateController::class, 'store']);

Route::post('/candidates/{candidate}/decision', [CandidateController::class, 'decide']);
