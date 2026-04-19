# Apify Platform Notes

This repo uses Apify in two different ways:

- Apify CLI for operator workflows and platform management
- Apify API client for deterministic, non-interactive runtime execution inside automations

## What matters for this project

- The current Apify CLI documentation says Node.js 22+ is supported for the NPM install path, which matches the local runtime here.
- The CLI command surface we care about most is `actors`, especially `actors ls`, `actors search`, `actors call`, `actors pull`, and `actors push`.
- The API flow for data collection is: run an Actor, wait for completion, then read items from the run's `defaultDatasetId`.
- This repo uses `ApifyClient.actor(actorId).call(input)` followed by `dataset(defaultDatasetId).listItems()` because that matches Apify's current documented Actor execution pattern.

## Practical split

- Use CLI when you want to inspect available Actors, manage local Actor projects, or push custom Actors to Apify.
- Use the API client from code when an automation should run a job without interactive login.
- Keep Actor IDs config-driven. The platform and Store evolve; hardcoded marketplace assumptions age badly.

## Current integration strategy

- Each worker in `config/workers.json` points to one Actor ID.
- Each client in `config/clients.json` selects which workers run and which seed terms feed those workers.
- Multiple Apify API tokens can be rotated through `APIFY_TOKENS` to spread load or isolate billing.
