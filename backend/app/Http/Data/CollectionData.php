<?php

namespace App\Http\Data;

use App\Models\Attendance;
use App\Models\User;
use Spatie\LaravelData\Attributes\DataCollectionOf;
use Spatie\LaravelData\Data;

class CollectionData extends Data
{
    /**
     * @param  list<ConcertData>  $concerts
     * @param  list<CollectionVenueData>  $venues
     * @param  list<CollectionArtistData>  $artists
     */
    public function __construct(
        public int $version,
        #[DataCollectionOf(ConcertData::class)]
        public array $concerts,
        #[DataCollectionOf(CollectionVenueData::class)]
        public array $venues,
        #[DataCollectionOf(CollectionArtistData::class)]
        public array $artists,
    ) {}

    /**
     * @param  iterable<Attendance>  $attendances
     */
    public static function fromAttendances(iterable $attendances, User $viewer): self
    {
        $concerts = [];
        $venues = [];
        $artists = [];
        foreach ($attendances as $attendance) {
            $venue = $attendance->event->venue;
            if ($venue !== null) {
                $venues[$venue->external_id] = CollectionVenueData::fromVenue($venue);
            }
            foreach ($attendance->event->artistLinks as $link) {
                $artists[$link->artist->external_id] = CollectionArtistData::fromArtist($link->artist);
            }
            $concerts[] = ConcertData::fromAttendance($attendance, $viewer);
        }

        return new self(1, $concerts, array_values($venues), array_values($artists));
    }
}
