<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class JobOpening extends Model
{
    use HasFactory;

    protected $fillable = ['title', 'team', 'location', 'requirements', 'nice_to_have'];

    protected function casts(): array
    {
        return [
            'requirements' => 'array',
            'nice_to_have' => 'array',
        ];
    }

    public function candidates(): HasMany
    {
        return $this->hasMany(Candidate::class);
    }

    /** The job as the Python agent expects it. */
    public function toAgentSpec(): array
    {
        return [
            'title' => $this->title,
            'requirements' => array_values($this->requirements),
            'nice_to_have' => array_values($this->nice_to_have ?? []),
        ];
    }
}
