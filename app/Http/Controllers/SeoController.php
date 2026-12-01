<?php

namespace App\Http\Controllers;

use Illuminate\Http\Response;
use Statamic\Facades\Entry;
use Statamic\Facades\Term;

class SeoController extends Controller
{
    public function robots(): Response
    {
        $lines = config('seo.indexable')
            ? ['User-agent: *', 'Allow: /', '', 'Sitemap: '.url('/sitemap.xml')]
            : ['User-agent: *', 'Disallow: /'];

        return response(implode("\n", $lines)."\n", 200, ['Content-Type' => 'text/plain']);
    }

    public function sitemap(): Response
    {
        $entries = Entry::query()
            ->whereIn('collection', ['pages', 'projects'])
            ->where('published', true)
            ->get()
            ->filter(fn ($entry) => $entry->url() && ! $entry->get('seo_noindex'))
            ->map(fn ($entry) => ['url' => $entry->absoluteUrl(), 'lastmod' => $entry->lastModified()->toAtomString()]);

        // Tjänstesidorna (taxonomin "tjanster").
        $terms = Term::whereTaxonomy('tjanster')
            ->filter(fn ($term) => ! $term->get('seo_noindex'))
            ->map(fn ($term) => ['url' => $term->absoluteUrl(), 'lastmod' => $term->lastModified()->toAtomString()]);

        $entries = $entries->concat($terms)->sortBy(fn ($row) => rtrim(str_replace(url('/'), '', $row['url']), '/'));

        $xml = view('sitemap', ['entries' => $entries])->render();

        return response($xml, 200, ['Content-Type' => 'application/xml']);
    }
}
