<?php

namespace App\Jobs;

use App\Models\Candidate;
use App\Services\AgentClient;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

/** Sends one candidate to the AI agent and stores the result. Runs inline with QUEUE_CONNECTION=sync. */
class ScreenCandidate implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 2;

    public int $backoff = 5;

    public function __construct(public Candidate $candidate) {}

    public function handle(AgentClient $agent): void
    {
        try {
            $result = $agent->screen($this->candidate);
        } catch (RuntimeException $e) {
            // Record the failure so the UI can show it, then retry later on a real queue.
            $this->failed($e);
            if ($this->attempts() < $this->tries) {
                $this->release($this->backoff);
            }

            return;
        }

        $this->candidate->update([
            'status' => Candidate::SCREENED,
            'score' => (int) $result['score'],
            'recommendation' => $result['recommendation'],
            'screening' => $result,
            'error' => null,
        ]);
    }

    public function failed(Throwable $e): void
    {
        Log::warning('Screening failed', ['candidate' => $this->candidate->id, 'error' => $e->getMessage()]);
        $this->candidate->update(['status' => Candidate::FAILED, 'error' => mb_substr($e->getMessage(), 0, 250)]);
    }
}
