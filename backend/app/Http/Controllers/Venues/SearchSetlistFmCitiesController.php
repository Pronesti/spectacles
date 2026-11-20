<?php

declare(strict_types=1);

namespace App\Http\Controllers\Venues;

use App\Http\Controllers\Controller;
use App\Http\Data\ProviderCitySearchData;
use App\Http\Data\ProviderPageData;
use App\Http\ProviderResponse;
use App\Http\Requests\CatalogProviderRequest;
use App\Http\SetlistFmDiscovery;
use Illuminate\Http\JsonResponse;

class SearchSetlistFmCitiesController extends Controller
{
    public function __invoke(CatalogProviderRequest $request, SetlistFmDiscovery $discovery): JsonResponse
    {
        return ProviderResponse::from(fn (): ProviderPageData => $discovery->cities(ProviderCitySearchData::from($request->validated())), true);
    }
}
