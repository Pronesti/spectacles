<?php

namespace App\Http;

use App\Http\Data\ConcertDraftData;
use App\Http\Data\PendingArtistData;
use App\Http\Data\PendingCatalogData;
use App\Http\Data\PendingIdentityData;
use App\Http\Data\PendingSongData;
use App\Http\Data\PendingTourData;
use App\Http\Data\ProviderRefData;
use App\Http\Data\SetlistEntryDraftData;
use App\Models\Artist;
use App\Models\ArtistProviderId;
use App\Models\Song;
use App\Models\SongProviderId;
use App\Models\Tour;
use App\Models\TourProviderId;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class CatalogDraftResolver
{
    public function resolve(ConcertDraftData $concert, ?PendingCatalogData $pending): ConcertDraftData
    {
        if (! $pending instanceof PendingCatalogData) {
            return $concert;
        }
        $jobs = [];
        foreach (PendingCatalogData::DRAFT_KINDS as $map => $kind) {
            foreach ($pending->drafts($map) as $key => $draft) {
                $path = 'pendingCatalog.'.$map.'.'.$key.'.selection';
                $ref = $draft->selection === null ? null : match ($kind) {
                    'series' => app(CatalogProviderSelection::class)->tour($draft->selection, $path),
                    'work' => app(CatalogProviderSelection::class)->song($draft->selection, $path),
                    default => new ProviderRefData('musicbrainz', $kind, app(MusicBrainzSelection::class)->read($draft->selection, $kind, $path)),
                };
                $jobs[] = new PendingIdentityData($map, $key, $kind, $ref, $draft);
            }
        }
        usort($jobs, fn (PendingIdentityData $a, PendingIdentityData $b): int => strcmp($a->sortKey(), $b->sortKey()));
        $resolved = new ResolvedCatalogIds;
        $known = $this->existingIdentities($jobs);
        foreach ($jobs as $job) {
            if (! $job->ref instanceof ProviderRefData) {
                $resolved->record($job, $this->identity($job->kind, $job->draft, null)->external_id);

                continue;
            }
            $known[$job->kind.$job->ref->key()] ??= $this->identity($job->kind, $job->draft, $job->ref);
            $resolved->record($job, $known[$job->kind.$job->ref->key()]->external_id);
        }
        $artistIds = $concert->catalog->artistIds;
        foreach ($pending->lineup as $position => $key) {
            $artistIds[$position] = $resolved->artist($key);
        }
        $tours = $concert->catalog->tours;
        foreach ($pending->pendingTourChoices() as $position => $key) {
            $tours[$position] = $tours[$position]->copyWith(catalogId: $resolved->tour($key));
        }
        $setlist = array_map(function (SetlistEntryDraftData $row) use ($pending, $resolved): SetlistEntryDraftData {
            $refs = $pending->entries[$row->id] ?? null;
            if ($refs === null) {
                return $row;
            }

            return $row->copyWith(
                songCatalogId: is_string($refs->song) ? $resolved->song($refs->song) : $row->songCatalogId,
                artistCatalogId: is_string($refs->artist) ? $resolved->artist($refs->artist) : $row->artistCatalogId,
            );
        }, $concert->setlist);

        return $concert->copyWith(catalog: $concert->catalog->copyWith(artistIds: $artistIds, tours: $tours), setlist: $setlist);
    }

    /**
     * @param  list<PendingIdentityData>  $jobs
     * @return array<string, Artist|Song|Tour>
     */
    private function existingIdentities(array $jobs): array
    {
        $groups = [];
        foreach ($jobs as $job) {
            if ($job->ref instanceof ProviderRefData) {
                $groups[$job->kind][$job->ref->provider][$job->ref->resourceType][] = $job->ref->externalId;
            }
        }
        $known = [];
        foreach ($groups as $kind => $providers) {
            [$reference, $relation, $idColumn] = $this->reference($kind);
            foreach ($providers as $provider => $resourceTypes) {
                foreach ($resourceTypes as $resourceType => $externalIds) {
                    $references = $reference::query()->with($relation)->where('provider', $provider)->where('resource_type', $resourceType)->whereIn($idColumn, array_unique($externalIds))->get()->keyBy($idColumn);
                    foreach (array_unique($externalIds) as $externalId) {
                        $existing = $references->get($externalId);
                        if ($existing !== null) {
                            $known[$kind.(new ProviderRefData($provider, $resourceType, $externalId))->key()] = $this->parent($existing);
                        }
                    }
                }
            }
        }

        return $known;
    }

    /**
     * @param  'artist'|'work'|'series'  $kind
     * @return array{0: class-string<ArtistProviderId|SongProviderId|TourProviderId>, 1: 'artist'|'song'|'tour', 2: 'provider_resource_id'|'external_provider_id'}
     */
    private function reference(string $kind): array
    {
        return match ($kind) {
            'artist' => [ArtistProviderId::class, 'artist', 'provider_resource_id'],
            'work' => [SongProviderId::class, 'song', 'provider_resource_id'],
            'series' => [TourProviderId::class, 'tour', 'external_provider_id'],
        };
    }

    /**
     * @param  'artist'|'work'|'series'  $kind
     */
    private function identity(string $kind, PendingArtistData|PendingSongData|PendingTourData $draft, ?ProviderRefData $ref): Artist|Song|Tour
    {
        [$model, $reference, $foreignKey] = match ($kind) {
            'artist' => [Artist::class, ArtistProviderId::class, 'artist_id'],
            'work' => [Song::class, SongProviderId::class, 'song_id'],
            'series' => [Tour::class, TourProviderId::class, 'tour_id'],
        };
        if (! $ref instanceof ProviderRefData) {
            return $model::query()->create($draft->attributes());
        }
        $tuple = $ref->tuple($kind === 'series' ? 'external_provider_id' : 'provider_resource_id');
        $attributes = $draft->attributes();
        if ($draft instanceof PendingArtistData && $ref->provider === 'musicbrainz') {
            $attributes['image_url'] = app(ArtistImageClient::class)->find($ref->externalId);
        }
        try {
            return DB::transaction(function () use ($model, $reference, $foreignKey, $tuple, $attributes): Artist|Song|Tour {
                $parent = $model::query()->create($attributes);
                $reference::query()->create([$foreignKey => $parent->id, ...$tuple]);

                return $parent;
            });
        } catch (UniqueConstraintViolationException $failure) {
            $winner = $reference::query()->where($tuple)->first();
            if ($winner === null) {
                throw $failure;
            }

            return $this->parent($winner);
        }
    }

    private function parent(ArtistProviderId|SongProviderId|TourProviderId $reference): Artist|Song|Tour
    {
        if ($reference instanceof ArtistProviderId) {
            return $reference->artist;
        }

        return $reference instanceof SongProviderId ? $reference->song : $reference->tour;
    }
}
