<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Candidate extends Model
{
    use HasFactory;

    public const PENDING = 'pending';
    public const SCREENED = 'screened';
    public const FAILED = 'failed';

    protected $fillable = [
        'job_opening_id', 'name', 'email', 'cv_text', 'status', 'score',
        'recommendation', 'screening', 'error', 'decision', 'decided_at',
    ];

    protected $hidden = ['cv_text'];

    protected function casts(): array
    {
        return [
            'screening' => 'array',
            'score' => 'integer',
            'decided_at' => 'datetime',
        ];
    }

    public function jobOpening(): BelongsTo
    {
        return $this->belongsTo(JobOpening::class);
    }

    public function scopeRanked(Builder $query): Builder
    {
        // Highest score first; unscreened candidates (NULL score) at the bottom, newest first.
        return $query->orderByRaw('score IS NULL')->orderByDesc('score')->orderByDesc('id');
    }
}
