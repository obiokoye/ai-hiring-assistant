<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\DecisionRequest;
use App\Http\Requests\StoreCandidateRequest;
use App\Http\Resources\CandidateResource;
use App\Jobs\ScreenCandidate;
use App\Models\Candidate;
use App\Models\JobOpening;
use Illuminate\Http\JsonResponse;

class CandidateController extends Controller
{
    public function store(StoreCandidateRequest $request, JobOpening $job): JsonResponse
    {
        $candidate = $job->candidates()->create($request->validated());

        ScreenCandidate::dispatch($candidate);

        return (new CandidateResource($candidate->refresh()))->response()->setStatusCode(201);
    }

    /** Human in the loop: the AI only recommends; a person records the decision. */
    public function decide(DecisionRequest $request, Candidate $candidate): CandidateResource|JsonResponse
    {
        if ($candidate->status !== Candidate::SCREENED) {
            return response()->json(['message' => 'Screen the candidate before deciding'], 422);
        }

        $candidate->update(['decision' => $request->validated('decision'), 'decided_at' => now()]);

        return new CandidateResource($candidate);
    }
}
