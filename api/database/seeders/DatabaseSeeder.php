<?php

namespace Database\Seeders;

use App\Models\JobOpening;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\File;

class DatabaseSeeder extends Seeder
{
    /** Two open roles and six fictional applicants from ../shared/sample-data.json (all pending). */
    public function run(): void
    {
        $data = json_decode(File::get(base_path('../shared/sample-data.json')), true, flags: JSON_THROW_ON_ERROR);

        foreach ($data['jobs'] as $job) {
            $opening = JobOpening::create([
                'title' => $job['title'],
                'team' => $job['team'],
                'location' => $job['location'],
                'requirements' => $job['requirements'],
                'nice_to_have' => $job['nice_to_have'],
            ]);

            foreach ($job['candidates'] as $candidate) {
                $opening->candidates()->create([
                    'name' => $candidate['name'],
                    'email' => $candidate['email'],
                    'cv_text' => $candidate['cv_text'],
                ]);
            }
        }
    }
}
