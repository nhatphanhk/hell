# Inferno: The Seven Sins

A scroll-driven descent through the seven deadly sins. Static site, built with Vite and TypeScript.

## Run

```
npm ci
npm run dev
```

## Build and check

```
npm run build     # static build to dist/
npm run preview   # serve dist/ on http://localhost:4173
npm run verify    # lint, typecheck, unit tests, build, size budget, e2e
```

Browsers for e2e: `npx playwright install chromium`.

## Deploy

Pushes to `main` deploy to GitHub Pages through `.github/workflows/ci.yml`.
Set the repository's Pages source to "GitHub Actions" once.
`BASE_PATH` sets the base URL; CI sets it from the repository name.

## License

MIT. See `LICENSE`.
