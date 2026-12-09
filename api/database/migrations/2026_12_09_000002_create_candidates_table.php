<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('candidates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_opening_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('email')->nullable();
            $table->text('cv_text');
            $table->string('status')->default('pending'); // pending | screened | failed
            $table->unsignedTinyInteger('score')->nullable();
            $table->string('recommendation')->nullable(); // advance | maybe | decline (the AI's view)
            $table->json('screening')->nullable();
            $table->string('error')->nullable();
            $table->string('decision')->nullable(); // advance | reject (the human's call)
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();

            $table->index(['job_opening_id', 'score']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('candidates');
    }
};
