<?php

namespace App\Services;

use App\Models\Candidate;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Talks to the Python screening agent (agent-service/). Laravel owns the data and the
 * workflow; the Python service owns the LLM calls. This class is the only bridge.
 */
class AgentClient
{
    public function __construct(
        private readonly string $baseUrl,
        private readonly ?string $token = null,
        private readonly int $timeout = 60,
    ) {}

    private function http(): PendingRequest
    {
        return Http::baseUrl(rtrim($this->baseUrl, '/'))
            ->acceptJson()
            ->timeout($this->timeout)
            ->when($this->token, fn (PendingRequest $r) => $r->withHeaders(['X-Agent-Token' => $this->token]));
    }

    /** @return array<string, mixed> The agent's ScreeningResult. */
    public function screen(Candidate $candidate): array
    {
        try {
            $response = $this->http()->post('/screen', [
                'job' => $candidate->jobOpening->toAgentSpec(),
                'candidate' => ['name' => $candidate->name, 'cv_text' => $candidate->cv_text],
            ]);
        } catch (ConnectionException $e) {
            throw new RuntimeException('Agent service unavailable at '.$this->baseUrl, previous: $e);
        }

        if ($response->failed()) {
            throw new RuntimeException('Agent service error '.$response->status().': '.$response->json('detail', 'unknown'));
        }

        $result = $response->json();
        if (! is_array($result) || ! isset($result['score'], $result['recommendation'])) {
            throw new RuntimeException('Agent service returned an unexpected response');
        }

        return $result;
    }

    /** @return array<string, mixed> */
    public function health(): array
    {
        try {
            return $this->http()->timeout(3)->get('/health')->json() ?? [];
        } catch (ConnectionException) {
            return ['ok' => false];
        }
    }
}
