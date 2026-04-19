import { Actor, log } from 'apify';
import * as cheerio from 'cheerio';

const DEFAULT_POSITIVE_KEYWORDS = [
  'best',
  'top',
  'award',
  'featured',
  'trusted',
  'recommended',
  'expert',
  'leader',
  '5 star',
];

await Actor.init();

const input = (await Actor.getInput()) ?? {};
const clientName = input.clientName ?? 'Unknown Client';
const brandTerms = uniqueStrings([clientName, ...(input.brandTerms ?? [])]);
const domains = uniqueStrings(input.domains ?? []);
const queries = uniqueStrings(input.queries ?? brandTerms);
const maxResultsPerQuery = Number(input.maxResultsPerQuery ?? 10);
const positiveKeywords = uniqueStrings(input.positiveKeywords ?? DEFAULT_POSITIVE_KEYWORDS);

if (domains.length === 0) {
  throw new Error('At least one domain is required.');
}

for (const query of queries) {
  const html = await fetchText(`https://www.bing.com/search?q=${encodeURIComponent(query)}`);
  const results = extractBingResults(html).slice(0, maxResultsPerQuery);

  for (const result of results) {
    const haystack = `${result.title}\n${result.snippet}`.toLowerCase();
    const matchedDomain = domains.find((domain) => result.url.includes(domain)) ?? null;
    const matchedBrandTerms = brandTerms.filter((term) => haystack.includes(term.toLowerCase()));
    const positiveTerms = positiveKeywords.filter((term) => haystack.includes(term.toLowerCase()));

    await Actor.pushData({
      title: result.title,
      url: result.url,
      snippet: result.snippet,
      publishedAt: null,
      rank: result.rank,
      rating: null,
      query,
      matchedDomain,
      matchedBrandTerms,
      positiveTerms,
      sourceEngine: 'bing',
      signalType: 'brand_serp',
      positiveSignal: matchedDomain !== null || matchedBrandTerms.length > 0 || positiveTerms.length > 0,
    });
  }
}

log.info(`Completed SERP monitoring for ${clientName}.`);
await Actor.exit();

async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; TRDSignalBot/1.0; +https://truerankdigital.com)',
      'accept-language': 'en-US,en;q=0.9',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }

  return response.text();
}

function extractBingResults(html) {
  const $ = cheerio.load(html);
  return $('li.b_algo')
    .map((index, element) => {
      const anchor = $(element).find('h2 a').first();
      const snippet = $(element).find('.b_caption p').first().text().trim();
      return {
        rank: index + 1,
        title: anchor.text().trim(),
        url: anchor.attr('href') ?? '',
        snippet,
      };
    })
    .get()
    .filter((result) => result.title && result.url);
}

function uniqueStrings(values) {
  return [...new Set(values.map((value) => String(value).trim()).filter(Boolean))];
}
