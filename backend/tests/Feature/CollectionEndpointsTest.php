<?php

namespace Tests\Feature;

use App\Models\Artist;
use App\Models\Attendance;
use App\Models\AttendanceMember;
use App\Models\Event;
use App\Models\SetlistEntryArtist;
use App\Models\User;
use App\Models\Venue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CollectionEndpointsTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array{concert: array{
     *     id: string, title: string, artists: list<string>, venueId: string|null,
     *     date: array{year: int, month: int|null, day: int|null}, time: string, timezone: string|null,
     *     interested: bool, ticketsBought: bool, notes: string,
     *     catalog: array{artistIds: list<string|null>, tours: list<array<string, mixed>>, eventId?: string},
     *     setlist: list<array{id: string, type: string, title: string, artist: string, tape: bool}>
     * }}
     */
    private function draft(): array
    {
        return ['concert' => [
            'id' => (string) Str::uuid(), 'title' => 'Noche Ñ', 'artists' => ['Björk, guest', 'Björk, guest'],
            'venueId' => null, 'date' => ['year' => 2024, 'month' => null, 'day' => null], 'time' => '00:00:07', 'timezone' => null,
            'interested' => false, 'ticketsBought' => true, 'notes' => 'My notes',
            'catalog' => ['artistIds' => [null, null], 'tours' => []],
            'setlist' => [
                ['id' => (string) Str::uuid(), 'type' => 'song', 'title' => 'Canción', 'artist' => 'Mi artista', 'tape' => false],
                ['id' => (string) Str::uuid(), 'type' => 'note', 'title' => 'Encore', 'artist' => '', 'tape' => false],
            ],
        ]];
    }

    public function test_collection_requires_authentication_and_starts_empty_without_demo_data(): void
    {
        $this->getJson('/api/v1/collection')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson('/api/v1/collection')->assertOk()->assertJsonPath('data.concerts', [])->assertJsonPath('data.venues', []);
    }

    public function test_collection_lists_each_lineup_artist_once_with_its_image(): void
    {
        $owner = User::factory()->create();
        $saved = $this->arrayAt($this->actingAs($owner)->postJson('/api/v1/attendances', $this->draft())->assertOk()->json('data.concerts.0'));
        $withImage = Artist::query()->where('external_id', $this->stringAt($saved, 'catalog.artistIds.0'))->firstOrFail();
        $withImage->update(['image_url' => 'https://r2.theaudiodb.com/images/a.jpg']);

        $artists = $this->arrayAt($this->getJson('/api/v1/collection')->assertOk()->json('data.artists'));

        expect($artists)->toHaveCount(2)
            ->and($artists)->toContain(['id' => $withImage->external_id, 'imageUrl' => 'https://r2.theaudiodb.com/images/a.jpg'])
            ->and($artists)->toContain(['id' => $this->stringAt($saved, 'catalog.artistIds.1'), 'imageUrl' => null]);
    }

    public function test_manual_concert_and_setlist_round_trip_and_other_accounts_cannot_see_or_change_it(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $draft = $this->draft();
        $saved = $this->arrayAt($this->actingAs($owner)->postJson('/api/v1/attendances', $draft)->assertOk()
            ->assertJsonPath('data.concerts.0.id', $draft['concert']['id'])
            ->assertJsonPath('data.concerts.0.artists', ['Björk, guest', 'Björk, guest'])
            ->assertJsonPath('data.concerts.0.time', '00:00:07')->assertJsonPath('data.concerts.0.timezone', null)
            ->assertJsonPath('data.concerts.0.interested', false)->assertJsonPath('data.concerts.0.notes', 'My notes')
            ->json('data.concerts.0'));
        expect($this->stringAt($saved, 'catalog.artistIds.1'))->not->toBe($this->stringAt($saved, 'catalog.artistIds.0'));
        $this->actingAs($other)->getJson('/api/v1/collection')->assertJsonPath('data.concerts', []);
        $this->patchJson('/api/v1/attendances/'.$this->stringAt($saved, 'id'), ['concert' => $saved])->assertNotFound();
        $this->deleteJson('/api/v1/attendances/'.$this->stringAt($saved, 'id'))->assertNotFound();
        $this->actingAs($owner)->getJson('/api/v1/collection')->assertJsonPath('data.concerts.0', $saved);
    }

    public function test_collection_payload_shape_status_and_cache_header_are_stable(): void
    {
        $this->actingAs(User::factory()->create());
        $venue = Venue::factory()->create();
        $draft = $this->draft();
        $draft['concert']['venueId'] = $venue->external_id;
        $saved = $this->postJson('/api/v1/attendances?except=concerts', $draft)->assertStatus(200)->assertHeader('Cache-Control', 'no-store, private');
        expect(array_keys($this->arrayAt($saved->json())))->toBe(['data'])
            ->and(array_keys($this->arrayAt($saved->json('data'))))->toBe(['version', 'concerts', 'venues', 'artists'])
            ->and(array_keys($this->arrayAt($saved->json('data.concerts.0'))))->toBe(['id', 'title', 'eventType', 'artists', 'venueId', 'date', 'time', 'timezone', 'interested', 'ticketsBought', 'notes', 'catalog', 'setlist'])
            ->and(array_keys($this->arrayAt($saved->json('data.concerts.0.catalog'))))->toBe(['eventId', 'artistIds', 'tours'])
            ->and(array_keys($this->arrayAt($saved->json('data.venues.0'))))->toBe(['id', 'catalogId', 'address', 'aliases', 'image', 'region', 'countryCode', 'name', 'city', 'neighborhood', 'lat', 'lng', 'timezone']);
        $this->getJson('/api/v1/collection?only=version&include=concerts')->assertOk()->assertHeader('Cache-Control', 'no-store, private')->assertExactJson($this->arrayAt($saved->json()));
    }

    public function test_setlist_entries_omit_catalog_ids_they_do_not_have(): void
    {
        $this->actingAs(User::factory()->create());
        [$song, $note] = $this->arraysAt($this->postJson('/api/v1/attendances', $this->draft())->assertOk()->json('data.concerts.0.setlist'));

        expect(array_keys($song))->toBe(['id', 'type', 'title', 'artist', 'tape', 'artistCatalogId'])
            ->and(array_keys($note))->toBe(['id', 'type', 'title', 'artist', 'tape']);
    }

    public function test_resaving_a_setlist_keeps_its_performers_without_new_artists_or_link_churn(): void
    {
        $this->actingAs(User::factory()->create());
        $saved = $this->arrayAt($this->postJson('/api/v1/attendances', $this->draft())->assertOk()->json('data.concerts.0'));
        $links = SetlistEntryArtist::query()->orderBy('id')->pluck('id')->all();
        $artists = Artist::query()->count();

        $this->patchJson('/api/v1/attendances/'.$this->stringAt($saved, 'id'), ['concert' => $saved])->assertOk()
            ->assertJsonPath('data.concerts.0.setlist', $saved['setlist']);

        expect(SetlistEntryArtist::query()->orderBy('id')->pluck('id')->all())->toBe($links)
            ->and(Artist::query()->count())->toBe($artists);
    }

    public function test_new_setlist_entry_with_a_catalog_performer_links_that_artist(): void
    {
        $this->actingAs(User::factory()->create());
        $saved = $this->arrayAt($this->postJson('/api/v1/attendances', $this->draft())->assertOk()->json('data.concerts.0'));
        $performer = $this->stringAt($saved, 'catalog.artistIds.0');
        $artists = Artist::query()->count();
        $saved['setlist'] = [...$this->arrayAt($saved, 'setlist'), ['id' => (string) Str::uuid(), 'type' => 'song', 'title' => 'Otra', 'artist' => 'Björk, guest', 'tape' => false, 'artistCatalogId' => $performer]];

        $this->patchJson('/api/v1/attendances/'.$this->stringAt($saved, 'id'), ['concert' => $saved])->assertOk()
            ->assertJsonPath('data.concerts.0.setlist.2.artistCatalogId', $performer);

        expect(Artist::query()->count())->toBe($artists);
    }

    public function test_setlist_reorder_and_delete_are_atomic_and_undo_can_restore_public_entry_ids(): void
    {
        $this->actingAs(User::factory()->create());
        $saved = $this->arrayAt($this->postJson('/api/v1/attendances', $this->draft())->assertOk()->json('data.concerts.0'));
        $id = $this->stringAt($saved, 'id');
        $saved['setlist'] = array_reverse($this->arrayAt($saved, 'setlist'));
        $this->patchJson('/api/v1/attendances/'.$id, ['concert' => $saved])->assertOk()->assertJsonPath('data.concerts.0.setlist.0.type', 'note');
        $original = $saved['setlist'];
        $saved['setlist'] = [$saved['setlist'][0]];
        $this->patchJson('/api/v1/attendances/'.$id, ['concert' => $saved])->assertOk();
        $saved['setlist'] = $original;
        $this->patchJson('/api/v1/attendances/'.$id, ['concert' => $saved])->assertOk()->assertJsonCount(2, 'data.concerts.0.setlist');
        $this->deleteJson('/api/v1/attendances/'.$id)->assertOk()->assertJsonPath('data.concerts', []);
        $this->postJson('/api/v1/attendances', ['concert' => $saved])->assertOk()->assertJsonPath('data.concerts.0.id', $id);
    }

    public function test_catalog_event_reused_and_personal_updates_do_not_change_shared_facts(): void
    {
        $this->actingAs(User::factory()->create());
        $event = Event::factory()->create(['title' => 'Shared Event']);
        $draft = $this->draft();
        $draft['concert']['catalog']['eventId'] = $event->external_id;
        $saved = $this->arrayAt($this->postJson('/api/v1/attendances', $draft)->assertOk()->assertJsonPath('data.concerts.0.title', 'Shared Event')->json('data.concerts.0'));
        $saved['notes'] = 'Updated';
        $this->patchJson('/api/v1/attendances/'.$this->stringAt($saved, 'id'), ['concert' => $saved])->assertOk()->assertJsonPath('data.concerts.0.notes', 'Updated');
        expect($this->present($event->fresh())->title)->toBe('Shared Event');
        $this->postJson('/api/v1/attendances', $draft)->assertConflict();
    }

    public function test_shared_fact_edit_preserves_seats_and_entries_without_modifying_the_original_event(): void
    {
        $this->actingAs(User::factory()->create());
        $saved = $this->arrayAt($this->postJson('/api/v1/attendances', $this->draft())->assertOk()->json('data.concerts.0'));
        $oldEvent = $this->stringAt($saved, 'catalog.eventId');
        $member = AttendanceMember::query()->firstOrFail();
        $seat = $member->seats()->create(['label' => 'Keep this seat']);
        $catalog = $this->arrayAt($saved, 'catalog');
        unset($catalog['eventId']);
        $saved['catalog'] = $catalog;
        $saved['title'] = 'Edited';
        $this->patchJson('/api/v1/attendances/'.$this->stringAt($saved, 'id'), ['concert' => $saved])->assertOk()->assertJsonPath('data.concerts.0.title', 'Edited');
        expect(Event::query()->where('external_id', $oldEvent)->firstOrFail()->title)->toBe('Noche Ñ');
        $this->assertDatabaseHas('attendance_member_seats', ['external_id' => $seat->external_id, 'label' => 'Keep this seat']);
        expect(Attendance::query()->count())->toBe(1);
    }

    public function test_invalid_partial_dates_and_note_identity_or_tape_are_rejected_without_writes(): void
    {
        $this->actingAs(User::factory()->create());
        $draft = $this->draft();
        $draft['concert']['date'] = ['year' => 2025, 'month' => 2, 'day' => 29];
        $this->postJson('/api/v1/attendances', $draft)->assertUnprocessable();
        $draft = $this->draft();
        $draft['concert']['setlist'][1]['tape'] = true;
        $this->postJson('/api/v1/attendances', $draft)->assertUnprocessable();
        $this->assertDatabaseCount('events', 0);
    }

    public function test_accepted_members_share_notes_and_setlist_but_keep_their_own_flags_and_cannot_delete(): void
    {
        $owner = User::factory()->create();
        $guest = User::factory()->create();
        $id = $this->stringAt($this->actingAs($owner)->postJson('/api/v1/attendances', $this->draft())->assertOk()->json(), 'data.concerts.0.id');
        $attendance = Attendance::query()->firstOrFail();
        $attendance->members()->create(['event_id' => $attendance->event_id, 'user_id' => $guest->id, 'interested' => true, 'tickets_bought' => false]);
        $guestConcert = $this->actingAs($guest)->getJson('/api/v1/collection')->assertOk()->assertJsonPath('data.concerts.0.ticketsBought', false)->json('data.concerts.0');
        if (! is_array($guestConcert)) {
            $this->fail('The guest concert must be an object.');
        }
        $guestConcert['notes'] = 'Shared notes';
        $guestConcert['interested'] = false;
        $this->patchJson('/api/v1/attendances/'.$id, ['concert' => $guestConcert])->assertOk();
        $this->deleteJson('/api/v1/attendances/'.$id)->assertNotFound();
        $this->actingAs($owner)->getJson('/api/v1/collection')->assertJsonPath('data.concerts.0.ticketsBought', true)->assertJsonPath('data.concerts.0.notes', 'Shared notes');
    }

    public function test_archive_and_restore_retain_other_members_and_seats_and_readding_the_same_event_works(): void
    {
        $owner = User::factory()->create();
        $this->actingAs($owner);
        $saved = $this->arrayAt($this->postJson('/api/v1/attendances', $this->draft())->assertOk()->json('data.concerts.0'));
        $member = AttendanceMember::query()->firstOrFail();
        $seat = $member->seats()->create(['label' => 'Retained']);
        $this->deleteJson('/api/v1/attendances/'.$this->stringAt($saved, 'id'))->assertOk()->assertJsonPath('data.concerts', []);
        $saved['id'] = (string) Str::uuid();
        $this->postJson('/api/v1/attendances', ['concert' => $saved])->assertOk()->assertJsonCount(1, 'data.concerts');
        $this->assertDatabaseHas('attendance_member_seats', ['external_id' => $seat->external_id]);
    }
}
