<?php

namespace Tests\Feature;

use App\Models\Candidate;
use App\Models\JobOpening;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** The Python agent is faked with Http::fake(), so these run offline with no API key. */
class HiringApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.agent.url' => 'http://agent.test', 'queue.default' => 'sync']);
        $this->seed(DatabaseSeeder::class);
    }

    private function fakeAgent(int $score = 82, string $rec = 'advance'): void
    {
        Http::fake([
            'agent.test/screen' => Http::response([
                'score' => $score,
                'recommendation' => $rec,
                'summary' => 'Strong Laravel background.',
                'requirements' => [['requirement' => 'PHP 8 and Laravel', 'met' => true, 'evidence' => 'Built APIs in Laravel', 'note' => null]],
                'nice_to_have' => [],
                'interview_questions' => ['Tell us about queues.'],
                'redactions' => ['name', 'email'],
                'steps' => [],
                'model' => 'fake',
            ]),
            'agent.test/health' => Http::response(['ok' => true, 'demo_mode' => true, 'model' => 'demo-script']),
        ]);
    }

    public function test_lists_jobs_with_counts(): void
    {
        $this->getJson('/api/jobs')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.title', 'Senior Laravel Developer (AI features)')
            ->assertJsonPath('data.0.candidates_count', 4)
            ->assertJsonPath('data.0.pending_count', 4);
    }

    public function test_job_detail_hides_raw_cv_text(): void
    {
        $this->getJson('/api/jobs/1')
            ->assertOk()
            ->assertJsonCount(4, 'data.candidates')
            ->assertJsonMissingPath('data.candidates.0.cv_text');
    }

    public function test_screening_sends_job_and_cv_to_agent_and_stores_result(): void
    {
        $this->fakeAgent();

        $this->postJson('/api/jobs/1/screen')
            ->assertOk()
            ->assertJsonPath('data.pending_count', 0)
            ->assertJsonPath('data.candidates.0.score', 82)
            ->assertJsonPath('data.candidates.0.status', 'screened');

        Http::assertSentCount(4);
        Http::assertSent(fn (Request $r) => $r->url() === 'http://agent.test/screen'
            && $r['job']['requirements'][0] === 'PHP 8 and Laravel'
            && str_contains($r['candidate']['cv_text'], 'Experience'));
    }

    public function test_agent_token_is_sent_when_configured(): void
    {
        config(['services.agent.token' => 's3cret']);
        $this->app->forgetInstance(\App\Services\AgentClient::class);
        $this->fakeAgent();

        $this->postJson('/api/jobs/2/screen')->assertOk();

        Http::assertSent(fn (Request $r) => $r->hasHeader('X-Agent-Token', 's3cret'));
    }

    public function test_agent_outage_marks_candidate_failed(): void
    {
        Http::fake(['agent.test/screen' => Http::response(['detail' => 'boom'], 502)]);

        $this->postJson('/api/jobs/2/screen')->assertOk();

        $this->assertSame(2, Candidate::where('status', Candidate::FAILED)->count());
        $this->assertStringContainsString('502', Candidate::where('status', Candidate::FAILED)->value('error'));
    }

    public function test_store_candidate_validates_and_screens(): void
    {
        $this->fakeAgent(64, 'maybe');

        $this->postJson('/api/jobs/1/candidates', ['name' => 'A', 'cv_text' => 'short'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'cv_text']);

        $this->postJson('/api/jobs/1/candidates', [
            'name' => 'Ngozi Uche',
            'email' => 'ngozi@example.com',
            'cv_text' => str_repeat('Built payment APIs in PHP 8 and Laravel. ', 3),
        ])->assertCreated()
            ->assertJsonPath('data.status', 'screened')
            ->assertJsonPath('data.recommendation', 'maybe');
    }

    public function test_human_decision_requires_screening_first(): void
    {
        $candidate = JobOpening::first()->candidates()->first();

        $this->postJson("/api/candidates/{$candidate->id}/decision", ['decision' => 'advance'])->assertUnprocessable();

        $this->fakeAgent();
        $this->postJson('/api/jobs/1/screen');

        $this->postJson("/api/candidates/{$candidate->id}/decision", ['decision' => 'hire'])
            ->assertJsonValidationErrors('decision');
        $this->postJson("/api/candidates/{$candidate->id}/decision", ['decision' => 'advance'])
            ->assertOk()
            ->assertJsonPath('data.decision', 'advance');
        $this->assertNotNull($candidate->fresh()->decided_at);
    }

    public function test_health_reports_agent_demo_mode(): void
    {
        $this->fakeAgent();

        $this->getJson('/api/health')->assertOk()->assertJson(['agent_ok' => true, 'agent_demo_mode' => true]);
    }
}
