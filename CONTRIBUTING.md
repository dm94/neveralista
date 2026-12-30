# Development guide

Follow the [setup instructions](README.md). Show changes and documentation in English (or unify the language in a single task). Use example photos and credentials in bug reports. Include platform, version, steps, expected result and observed result.

Run these checks before submitting a change:

```sh
npm run typecheck
npm run typecheck:tests
npm run lint:check
npm run format:check
npm test -- --runInBand
npm run build:web
```

For changes that affect storage, test an old copy and a clean install. For platform changes, test both the Android and web paths against the [acceptance checklist](docs/product/02-acceptance-criteria.md). Explain which checks you could not run.
