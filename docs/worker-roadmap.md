# Worker Roadmap

These are the worker categories this repo is designed to support as you add real Actor IDs and client seeds.

## 1. AI Search Presence

- `ai-overview-citations`: detect when the client is cited or discussed in AI-generated answer surfaces
- `geo-brand-visibility`: measure brand/entity visibility across generative search prompts
- `answer-engine-footprint`: collect pages and snippets most likely to feed LLM retrieval or summaries

## 2. Niche SEO Wins

- `search-visibility`: track high-value rankings and SERP appearances for target commercial phrases
- `competitor-gap`: compare client appearance vs. competitor appearance on niche queries
- `review-wins`: watch for strong review content, roundups, and recommendation pages

## 3. Brand Reputation

- `brand-mentions`: collect editorial mentions, interviews, features, and citations
- `community-praise`: monitor forums, Reddit, Quora, and niche communities for favorable discussion
- `local-proof`: detect positive local map, directory, and review movement

## 4. Authority Signals

- `backlink-wins`: collect newly discovered high-trust links and mentions
- `content-amplification`: detect when content is republished, quoted, or syndicated
- `expert-entity-growth`: surface signals that strengthen topical authority and entity recognition

## 5. Reporting and Ops

- `email-reporter`: convert queued positive findings into the branded HTML report
- `log-sync-publisher`: export and push audit logs to Git
- `seed-maintainer`: refresh client keyword/brand/entity inputs as campaigns evolve

## Data model expectation

Every worker should end up producing the same normalized fields:

- `title`
- `url`
- `snippet`
- `publishedAt`
- `rank`
- `rating`
- raw payload JSON

That normalization layer is what lets one scoring system, one email renderer, and one SQLite schema serve all workers.
