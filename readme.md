# Cognitive Biases

An interactive D3 chart, packaged as the `<human-biases>` web component, for exploring human cognitive biases.

[Explore the published chart](https://designerzen.github.io/biases/).

## Development

The project uses [Vite](https://vite.dev/) and requires Node.js 20.19+ or 22.12+.

```sh
pnpm install
pnpm dev
```

The default development server uses `source/` and is available at `http://localhost:5173`.

There are two complete source trees. Select either one with the corresponding script:

| Source folder | Development | Production build | Preview |
| --- | --- | --- | --- |
| `source/` | `pnpm dev:source` | `pnpm build:source` | `pnpm preview:source` |
| `source21/` | `pnpm dev:source21` | `pnpm build:source21` | `pnpm preview:source21` |

`pnpm build` builds `source/`. To verify both source trees in one command, run:

```sh
pnpm test
```

Vite writes the selected build directly to `dist/`, replacing the previous build. Runtime bias data is copied into `dist/data/` automatically.

## Offline articles

Articles are stored under stable chart labels in each source tree's `data/` folder. Run `pnpm data` to repair missing articles and redirect stubs in both trees. The downloader follows Wikipedia redirects and preserves the canonical title, revision and source URL. Known spelling differences and related articles for labels without a standalone Wikipedia page are recorded in `actions/article-aliases.json`.

Run `pnpm data:check` for an offline audit of every chart leaf. This also runs as part of `pnpm test`, so missing articles and unresolved redirects fail validation. To refresh every cached article from Wikipedia, run `pnpm data --refresh`.

## Using the web component

Import `component.js`, then add the custom element to the page:

```html
<script type="module" src="/component.js"></script>

<human-biases show-controls></human-biases>
```

The included `index.html` in either source folder is a working example.

## Deployment

### Cloudflare Pages

Configure the production branch as `master`, leave the root directory at the repository root, set the build command to `npm run build`, and set the build output directory to `dist`.

Deploy the latest commit on `master`. Commit `56fe506` predates the build scripts and fails with `Missing script: "build"`; deploying that old commit again will produce the same error.

For the alternate source tree, use `npm run build:source21` with the same output directory, `dist`.

### GitHub Pages

GitHub Actions builds and deploys the site to GitHub Pages whenever a commit is pushed to `master`. A deployment can also be started manually from the repository's **Actions** tab. The workflow uses GitHub's Pages artifact and deployment actions; generated files are not committed to a publishing branch.

In the repository's **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**.

The workflow publishes `source/` by default. To publish the alternate tree, create an Actions repository variable named `PAGES_SOURCE` with the value `source21`. The only accepted values are `source` and `source21`.

The workflow definition is in [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml).

## Thanks

- [Buster Benson's Cognitive Bias Cheat Sheet](https://betterhumans.pub/cognitive-bias-cheat-sheet-55a472476b18) and its [source data](https://github.com/busterbenson/public/blob/master/cognitive-bias-cheat-sheet.json)
- Martin Dittus, for many great conversations about biases
