import { Actor, log } from 'apify';
import * as cheerio from 'cheerio';

const DEFAULT_REVIEW_KEYWORDS = [
  'reviews',
  'testimonials',
  '"5 star"',
  '"highly recommend"',
  '"best"',
];

await Actor.init();

const input = (await Actor.getInput()) ?? {};
const clientName = input.clientName ?? 'Unknown Client';
const brandTerms = uniqueStrings([clientName, ...(input.brandTerms ?? [])]);
const reviewKeywords = uniqueStrings(input.reviewKeywords ?? DEFAULT_REVIEW_KEYWORDS);
const maxResultsPerQuery = Number(input.maxResultsPerQuery ?? 6);

for (const brandTerm of brandTerms) {
  for (const keyword of reviewKeywords) {
    const query = `"${brandTerm}" ${keyword}`;
    const html = await fetchText(`https://www.bing.com/search?q=${encodeURIComponent(query)}`);
    const results = extractBingResults(html).slice(0, maxResultsPerQuery);

    for (const result of results) {
      const pageHtml = await safeFetchText(result.url);
      const rating = extractRating(`${result.snippet}\n${stripHtml(pageHtml ?? '')}`);

      await Actor.pushData({
        title: result.title,
        url: result.url,
        snippet: result.snippet,
        publishedAt: null,
        rank: result.rank,
        rating,
        query,
        keyword,
        sourceEngine: 'bing',
        signalType: 'review_signal',
        positiveSignal: rating === null ? /recommend|best|excellent|amazing/i.test(result.snippet) : rating >= 4,
      });
    }
  }
}

log.info(`Completed review signal monitoring for ${clientName}.`);
await Actor.exit();

async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; TRDSignalBot/1.0; +https://truerankdigital.com)',
      'accept-language': 'en-US,en;q=0.9',
    },
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }

  return response.text();
}

async function safeFetchText(url) {
  try {
    return await fetchText(url);
  } catch {
    return null;
  }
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

function extractRating(text) {
  const match = text.match(/\b([0-5](?:\.\d)?)\s*(?:\/\s*5|stars?)\b/i);
  return match ? Number(match[1]) : null;
}

function stripHtml(html) {
  const $ = cheerio.load(html);
  return $('body').text().replace(/\s+/g, ' ').trim();
}

function uniqueStrings(values) {
  return [...new Set(values.map((value) => String(value).trim()).filter(Boolean))];
}
