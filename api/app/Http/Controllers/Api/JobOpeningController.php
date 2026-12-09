<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\JobOpeningResource;
use App\Jobs\ScreenCandidate;
use App\Models\Candidate;
use App\Models\JobOpening;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class JobOpeningController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $jobs = JobOpening::withCount([
            'candidates',
            'candidates as pending_count' => fn ($q) => $q->where('status', Candidate::PENDING),
        ])->orderBy('id')->get();

        return JobOpeningResource::collection($jobs);
    }

    public function show(JobOpening $job): JobOpeningResource
    {
        return $this->detail($job);
    }

    /** Queue a screening for every pending (or previously failed) candidate. */
    public function screen(JobOpening $job): JobOpeningResource
    {
        $job->candidates()
            ->whereIn('status', [Candidate::PENDING, Candidate::FAILED])
            ->each(fn (Candidate $c) => ScreenCandidate::dispatch($c));

        return $this->detail($job);
    }

    private function detail(JobOpening $job): JobOpeningResource
    {
        $job->load(['candidates' => fn ($q) => $q->ranked()])
            ->loadCount(['candidates', 'candidates as pending_count' => fn ($q) => $q->where('status', Candidate::PENDING)]);

        return new JobOpeningResource($job);
    }
}
