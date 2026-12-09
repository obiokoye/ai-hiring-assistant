<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Candidate */
class CandidateResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'job_opening_id' => $this->job_opening_id,
            'name' => $this->name,
            'email' => $this->email,
            'status' => $this->status,
            'score' => $this->score,
            'recommendation' => $this->recommendation,
            'screening' => $this->screening,
            'error' => $this->error,
            'decision' => $this->decision,
            'decided_at' => $this->decided_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
