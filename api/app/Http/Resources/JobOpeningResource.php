<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\JobOpening */
class JobOpeningResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'team' => $this->team,
            'location' => $this->location,
            'requirements' => $this->requirements,
            'nice_to_have' => $this->nice_to_have,
            'candidates_count' => $this->candidates_count ?? $this->candidates()->count(),
            'pending_count' => $this->pending_count ?? $this->candidates()->where('status', 'pending')->count(),
            'candidates' => CandidateResource::collection($this->whenLoaded('candidates')),
        ];
    }
}
