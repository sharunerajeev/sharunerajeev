# Portfolio development

The [live portfolio](https://sharunerajeev.github.io/sharunerajeev/) is a static Vite site. Run these commands from the repository root with Bun installed.

```sh
bun install --frozen-lockfile
bun run dev
```

Before publishing, check the TypeScript and preview the production build.

```sh
bun run check
bun run build
bun run preview
```

## Where to edit

- [Page content and case studies](../src/index.html)
- [Themes, layout and motion](../src/style.scss)
- [Navigation and interactions](../src/main.ts)
- [Command palette and GitHub activity](../src/explore.ts)
- [Three.js portrait scene](../src/hero-scene.ts)
- [GitHub profile banners](profile/)

## Publishing

The [Pages workflow](../.github/workflows/static.yml) publishes `dist/` on pushes to `main`, on a weekly schedule and on manual dispatch. Set the Pages source to **GitHub Actions**.

The build workflow refreshes public activity with `bun scripts/activity.mjs`. If the API is unavailable, the site uses the snapshot in [activity.json](../src/activity.json).
