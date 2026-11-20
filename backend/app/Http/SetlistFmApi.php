<?php

namespace App\Http;

use App\Http\Data\CalendarDateData;
use App\Http\Data\ProviderEntityInputData;
use App\Http\Data\ProviderEntityValuesInputData;
use App\Http\Data\ProviderPerformanceData;
use App\Http\Data\ProviderPerformanceInputData;
use App\Http\Data\ProviderRefInputData;
use App\Http\Data\ProviderSetlistSongData;
use App\Http\Data\ProviderVenueData;
use App\Http\Data\SetlistFmCityData;
use App\Http\Data\SetlistFmCityListData;
use App\Http\Data\SetlistFmCitySearchQueryData;
use App\Http\Data\SetlistFmSearchQueryData;
use App\Http\Data\SetlistFmSearchResultData;
use App\Http\Data\SetlistOverviewData;
use App\Http\Integrations\SetlistFm\Data\SetlistFmArtistPayloadData;
use App\Http\Integrations\SetlistFm\Data\SetlistFmCitiesPayloadData;
use App\Http\Integrations\SetlistFm\Data\SetlistFmSearchPayloadData;
use App\Http\Integrations\SetlistFm\Data\SetlistFmSetlistPayloadData;
use App\Http\Integrations\SetlistFm\Data\SetlistFmSetsPayloadData;
use App\Http\Integrations\SetlistFm\Data\SetlistFmTourPayloadData;
use App\Http\Integrations\SetlistFm\Data\SetlistFmVenuePayloadData;
use Illuminate\Support\Str;

class SetlistFmApi
{
    public function __construct(private readonly SetlistFmClient $client, private readonly ProviderReadGate $gate) {}

    public function search(SetlistFmSearchQueryData $query): SetlistFmSearchResultData
    {
        return $this->gate->run('setlist_api', 'search:v3:'.json_encode($query->parameters()), SetlistFmSearchResultData::class, function () use ($query): SetlistFmSearchResultData {
            $page = $this->client->api('search/setlists', SetlistFmSearchPayloadData::class, $query);
            if ($page->setlist === null || ! array_is_list($page->setlist) || count($page->setlist) > 100 || $page->total === null || $page->total < 0 || $page->page !== $query->p || $page->itemsPerPage === null || $page->itemsPerPage < 1 || $page->itemsPerPage > 100 || count($page->setlist) > $page->itemsPerPage) {
                throw new CatalogProviderUnavailable;
            }
            $rows = [];
            foreach ($page->setlist as $setlist) {
                $value = $this->performance($setlist);
                if (is_string($query->artistMbid) && $value->artist->ref->externalId !== $query->artistMbid || is_string($query->venueId) && $value->venue->ref->externalId !== $query->venueId) {
                    throw new CatalogProviderUnavailable;
                }
                if (isset($rows[$value->ref->externalId])) {
                    throw new CatalogProviderUnavailable;
                }
                $rows[$value->ref->externalId] = $value;
            }

            return new SetlistFmSearchResultData(array_values($rows), $page->total > $page->page * $page->itemsPerPage, $page->total, $page->itemsPerPage);
        }, true);
    }

    public function cities(SetlistFmCitySearchQueryData $query): SetlistFmCityListData
    {
        return $this->gate->run('setlist_api', 'cities:v1:'.json_encode($query->parameters()), SetlistFmCityListData::class, function () use ($query): SetlistFmCityListData {
            $page = $this->client->api('search/cities', SetlistFmCitiesPayloadData::class, $query);
            if ($page->cities === null || ! array_is_list($page->cities) || count($page->cities) > 100) {
                throw new CatalogProviderUnavailable;
            }
            $cities = [];
            foreach ($page->cities as $city) {
                $name = $this->text($city->name);
                $country = $city->country?->code;
                if ($city->id === null || ! preg_match('/^[0-9]{1,16}$/D', $city->id) || $name === null || ! is_string($country) || ! preg_match('/^[A-Z]{2}$/D', $country)) {
                    continue;
                }
                $cities[$city->id] ??= new SetlistFmCityData($city->id, $name, $this->text($city->state), is_string($city->stateCode) && preg_match('/^[A-Za-z0-9]{1,10}$/D', $city->stateCode) ? $city->stateCode : null, $country);
            }

            return new SetlistFmCityListData(array_slice(array_values($cities), 0, 10));
        }, true);
    }

    public function detail(string $id): ProviderPerformanceData
    {
        return $this->gate->run('setlist_api', 'detail:v3:'.$id, ProviderPerformanceData::class, function () use ($id): ProviderPerformanceData {
            $value = $this->performance($this->client->api('setlist/'.$id, SetlistFmSetlistPayloadData::class));
            if ($value->ref->externalId !== $id) {
                throw new CatalogProviderUnavailable;
            }

            return $value;
        }, true);
    }

    public function venue(string $id): ProviderVenueData
    {
        return $this->gate->run('setlist_api', 'venue:v1:'.$id, ProviderVenueData::class, function () use ($id): ProviderVenueData {
            $value = CatalogProviderData::venue($this->venueInput($this->client->api('venue/'.$id, SetlistFmVenuePayloadData::class)));
            if ($value->ref->externalId !== $id) {
                throw new CatalogProviderUnavailable;
            }

            return $value;
        }, true);
    }

    private function venueInput(?SetlistFmVenuePayloadData $venue): ProviderEntityInputData
    {
        $country = $venue?->city?->country?->code;

        return new ProviderEntityInputData(
            ref: new ProviderRefInputData('setlist_fm', 'venue', $venue?->id),
            url: $venue?->url,
            values: new ProviderEntityValuesInputData(name: $venue?->name, city: $venue?->city->name ?? '', region: $venue?->city?->state, countryCode: $country === null ? null : strtoupper($country)),
        );
    }

    private function performance(SetlistFmSetlistPayloadData $setlist): ProviderPerformanceData
    {
        if (! $setlist->artist instanceof SetlistFmArtistPayloadData || ! $setlist->venue instanceof SetlistFmVenuePayloadData || $setlist->eventDate === null || ! preg_match('/^(\d{2})-(\d{2})-(\d{4})$/D', $setlist->eventDate, $parts)) {
            throw new CatalogProviderUnavailable;
        }
        $artist = $setlist->artist;

        $value = CatalogProviderData::performance(new ProviderPerformanceInputData(
            ref: new ProviderRefInputData('setlist_fm', 'setlist', $setlist->id),
            url: $setlist->url,
            date: new CalendarDateData((int) $parts[3], (int) $parts[2], (int) $parts[1]),
            artist: new ProviderEntityInputData(
                ref: new ProviderRefInputData('musicbrainz', 'artist', $artist->mbid),
                url: $artist->url,
                values: new ProviderEntityValuesInputData(name: $artist->name, disambiguation: ($artist->disambiguation ?? '') === '' ? null : $artist->disambiguation),
            ),
            venue: $this->venueInput($setlist->venue),
            tourName: $setlist->tour instanceof SetlistFmTourPayloadData ? CatalogProviderData::text($setlist->tour->name) : null,
        ));
        $songs = $this->songs($setlist->sets, $artist);

        return $value->copyWith(setlist: $this->overview($songs), songs: $songs);
    }

    /**
     * @return list<ProviderSetlistSongData>
     */
    private function songs(?SetlistFmSetsPayloadData $sets, SetlistFmArtistPayloadData $artist): array
    {
        $songs = [];
        foreach ($sets->set ?? [] as $set) {
            foreach ($set->song ?? [] as $song) {
                $original = $song->cover instanceof SetlistFmArtistPayloadData && $this->text($song->cover->name) !== null ? $song->cover : $artist;
                $songs[] = new ProviderSetlistSongData(
                    title: $this->text($song->name),
                    tape: $song->tape === true,
                    info: $this->text($song->info),
                    setName: $this->text($set->name),
                    encore: ($set->encore ?? 0) > 0,
                    originalArtistMbid: $this->mbid($original->mbid),
                    originalArtistName: $this->text($original->name) ?? '',
                    guestMbid: $this->mbid($song->with?->mbid),
                    guestName: $this->text($song->with?->name),
                );
            }
        }

        return array_slice($songs, 0, 500);
    }

    /**
     * @param  list<ProviderSetlistSongData>  $songs
     */
    private function overview(array $songs): SetlistOverviewData
    {
        $played = array_values(array_filter($songs, fn (ProviderSetlistSongData $song): bool => ! $song->tape));
        $named = array_values(array_filter(array_map(fn (ProviderSetlistSongData $song): ?string => $song->title, $played), fn (?string $title): bool => $title !== null));

        return new SetlistOverviewData(count($played), $named[0] ?? null, count($named) > 1 ? $named[count($named) - 1] : null);
    }

    private function text(?string $value): ?string
    {
        return is_string($value) && trim($value) !== '' && mb_strlen($value) <= 255 && ! preg_match('/[\x00-\x1f]/', $value) ? trim($value) : null;
    }

    private function mbid(?string $value): ?string
    {
        return is_string($value) && Str::isUuid($value) ? strtolower($value) : null;
    }
}
