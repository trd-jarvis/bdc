import { Actor, log } from 'apify';
import * as cheerio from 'cheerio';

await Actor.init();

const input = (await Actor.getInput()) ?? {};
const clientName = input.clientName ?? 'Unknown Client';
const startUrls = uniqueStrings(input.startUrls ?? []);
const domains = uniqueStrings(input.domains ?? []);

for (const startUrl of startUrls) {
  const html = await fetchText(startUrl);
  const $ = cheerio.load(html);
  const pageText = $('body').text().replace(/\s+/g, ' ').trim();
  const schemaTypes = extractSchemaTypes($);
  const links = $('a[href]')
    .map((_, element) => $(element).attr('href'))
    .get()
    .filter(Boolean);
  const absoluteLinks = links.map((link) => toAbsoluteUrl(startUrl, link)).filter(Boolean);
  const internalLinks = absoluteLinks.filter((link) => domains.length === 0 || domains.some((domain) => link.includes(domain)));
  const reviewPages = internalLinks.filter((link) => /review|testimonial|case-study|success-story/i.test(link));
  const socialLinks = absoluteLinks.filter((link) => /facebook|instagram|linkedin|youtube|x\.com|twitter|tiktok/i.test(link));
  const phoneMatch = pageText.match(/(?:\+?1[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}/);
  const hasAddressHint = /\b(street|st\.|avenue|ave\.|road|rd\.|boulevard|blvd\.|suite|ste\.|nj|new york)\b/i.test(pageText);

  if (schemaTypes.length > 0) {
    await Actor.pushData({
      title: `${clientName} publishes schema markup`,
      url: startUrl,
      snippet: `Detected schema types: ${schemaTypes.join(', ')}.`,
      publishedAt: null,
      rank: null,
      rating: null,
      signalType: 'site_entity_audit',
      positiveSignal: true,
    });
  }

  if (reviewPages.length > 0) {
    await Actor.pushData({
      title: `${clientName} links to trust-building review content`,
      url: reviewPages[0],
      snippet: `Found ${reviewPages.length} internal review or testimonial pages.`,
      publishedAt: null,
      rank: null,
      rating: null,
      signalType: 'site_entity_audit',
      positiveSignal: true,
    });
  }

  if (socialLinks.length > 0) {
    await Actor.pushData({
      title: `${clientName} links out to social profiles`,
      url: startUrl,
      snippet: `Detected ${socialLinks.length} social profile links on the site.`,
      publishedAt: null,
      rank: null,
      rating: null,
      signalType: 'site_entity_audit',
      positiveSignal: true,
    });
  }

  if (phoneMatch) {
    await Actor.pushData({
      title: `${clientName} exposes a public contact phone number`,
      url: startUrl,
      snippet: `Phone number detected on-page: ${phoneMatch[0]}.`,
      publishedAt: null,
      rank: null,
      rating: null,
      signalType: 'site_entity_audit',
      positiveSignal: true,
    });
  }

  if (hasAddressHint) {
    await Actor.pushData({
      title: `${clientName} includes location or address context`,
      url: startUrl,
      snippet: 'The site content includes location-oriented address signals.',
      publishedAt: null,
      rank: null,
      rating: null,
      signalType: 'site_entity_audit',
      positiveSignal: true,
    });
  }
}

log.info(`Completed site entity audit for ${clientName}.`);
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

function extractSchemaTypes($) {
  const types = [];
  $('script[type="application/ld+json"]').each((_, element) => {
    const raw = $(element).contents().text().trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      for (const entry of toArray(parsed)) {
        const type = entry?.['@type'];
        if (Array.isArray(type)) {
          for (const nestedType of type) {
            if (nestedType) types.push(String(nestedType));
          }
        } else if (type) {
          types.push(String(type));
        }
      }
    } catch {
      return;
    }
  });
  return [...new Set(types)];
}

function toArray(value) {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value['@graph'])) return value['@graph'];
  return [value];
}

function toAbsoluteUrl(baseUrl, href) {
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return null;
  }
}

function uniqueStrings(values) {
  return [...new Set(values.map((value) => String(value).trim()).filter(Boolean))];
}
