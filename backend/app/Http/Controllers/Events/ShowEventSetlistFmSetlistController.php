<?php

namespace App\Http\Controllers\Events;

use App\Http\Controllers\Controller;
use App\Http\Data\ProviderPageData;
use App\Http\ProviderResponse;
use App\Http\Requests\CatalogProviderRequest;
use App\Http\SetlistFmDiscovery;
use App\Models\Event;
use Illuminate\Http\JsonResponse;

class ShowEventSetlistFmSetlistController extends Controller
{
    public function __invoke(CatalogProviderRequest $request, string $uuid, SetlistFmDiscovery $discovery): JsonResponse
    {
        $event = Event::query()->where('external_id', $uuid)->firstOrFail();

        return ProviderResponse::from(fn (): ProviderPageData => ProviderPageData::of($discovery->eventSetlist($event) ?? [], null, false), true);
    }
}
