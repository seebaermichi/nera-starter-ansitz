# @nera-static/starter-ansitz

[![Test](https://github.com/seebaermichi/nera-starter-ansitz/actions/workflows/test.yml/badge.svg)](https://github.com/seebaermichi/nera-starter-ansitz/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/@nera-static/starter-ansitz)](https://www.npmjs.com/package/@nera-static/starter-ansitz)

📖 **Documentation:** [nera.js.org](https://nera.js.org)

A ready-to-edit photo blog for the
[Nera](https://github.com/seebaermichi/nera) static site generator, on
[`@nera-static/theme-ansitz`](https://www.npmjs.com/package/@nera-static/theme-ansitz)
2.x: the sample blog "Ansitz" of the theme, in English. Twenty sample posts, all
but one with a photograph, the series "North, without colour" on the home page, a contact
sheet of the posts tagged "Frames", tags with a page per tag, an archive by
year, prev/next between posts, search, an Atom feed, a sitemap, structured
data (a `BlogPosting` per post), canonical links, a menu, responsive images
in AVIF and WebP, social links and imprint and privacy placeholders. The
only JavaScript is the search script, on the search page; no third-party
requests. A fresh site passes `nera build --check` and `nera validate`
without a single finding, with every rule of `nera check` at `error` except
`a11y-target-blank`.

## Usage

```bash
npx @nera-static/nera new my-blog --starter ansitz
npx @nera-static/nera new my-blog --starter ansitz --name "My Blog" --lang de
```

`--name` and `--lang` set `name` and `lang` in `config/app.yaml`; a new
language gets a copy of the English `translations:` entry to translate. The
sample pages stay in English.

The first `nera build` takes a minute or two: plugin-images encodes every
photograph into its sizes and keeps them in `.nera-cache/`, so every later
build is fast.

## What you get

- `pages/index.md` (home), `archive.md`, `about.md`, `search.md`, and twenty
  posts in `pages/posts/`, among them `write-a-post.md`, which uses every
  frontmatter key the theme reads (`lead`, `updated`, `image`, `image_alt`,
  `location`, `image_note`, `tags`, `series`, `series_part`, `facts`) plus
  `is_post`
- `pages/imprint.md`, `pages/privacy.md`: **placeholders, not legal texts**
- `config/app.yaml`: name, language, `theme: ansitz`, `origin`, the theme and
  page texts
- `config/theme.yaml`: the footer links, `blog.featured_series` (the series
  shown on the home page), `blog.highlight_tag` (the tag of the home's
  contact sheet) and `author.name`, `author.bio`, `author.href` (the about
  block, and the byline of every post without its own `author`)
- `config/structured-data.yaml`: the site entity, a `Person` named like
  `author.name`, and `articles.key: is_post`, so every post with
  `is_post: true` gets a `BlogPosting`, in any language
- `config/images.yaml`: the widths the theme's edge-to-edge heroes need
  (480 to 2400 px)
- `config/search.yaml`, `plugin-order.yaml` (canonical links, structured data
  and search run last, so the tag pages get them too), `tags.yaml`,
  `navigation.yaml`, `link-attributes.yaml`, `social-media-links.yaml`
- `config/validate.yaml`: every rule of `nera check` at `error` (the checks of
  `nera validate` have fixed severities), except `a11y-target-blank`
  (external links open in a new tab and the theme marks them with ↗; those in
  page content also say so to screen readers, `new_tab_hint` in
  `config/link-attributes.yaml`)
- `config/cms.yaml`: the editing schema for Nera Pro (format `version: 1`;
  labels, help texts, field types and default values per page type, including a
  post's `location`, `image_note`, `series`, `series_part` and `facts`); Nera
  ignores it
- `theme/views/partials/`: the theme's seams, filled with the plugins' output
  (`head-extra` carries the canonical links and the structured data,
  `scripts-extra` loads `/_nera/search.js`, where plugin-search puts its
  script on every build, on the search page only)
- `theme/views/pages/search.pug` and `theme/views/vendor/`: the search page
  and the plugins' published templates
- the twenty pictures in `theme/assets/images/` with their `CREDITS.md`; `.neraignore`
  keeps that folder out of `public/`, which gets only the sizes
  plugin-images makes
- plugins: images, tags, page-pagination, feed, sitemap, search,
  structured-data, canonical-links, link-attributes, navigation,
  social-media-links

## Picture credits

The pictures in `theme/assets/images/` are **not** under the MIT licence of
this package. Nineteen are photographs from [Unsplash](https://unsplash.com),
used under the [Unsplash License](https://unsplash.com/license) and
downscaled to a long edge of at most 2400 px without metadata; `hero-bear.jpg`
is a generated picture with no photographer.
[`theme/assets/images/CREDITS.md`](theme/assets/images/CREDITS.md) names each
photographer and links each photo; `nera new` copies it into the site, next
to the pictures. Replace them with your own
pictures before you publish the site as yours.

## German texts for `--lang de`

Replace the copied `de:` entry in `config/app.yaml` with:

```yaml
    de:
        language_name: Deutsch
        Skip to content: Zum Inhalt springen
        Main navigation: Hauptnavigation
        Language: Sprache
        Legal: Rechtliches
        Recent posts: Neueste Geschichten
        All posts: Alle Geschichten
        Published: Veröffentlicht
        Updated: Aktualisiert
        Series: Serie
        Part: Teil
        About the author: Über die Fotografin
        Read more: Weiterlesen
        posts: Geschichten
        Imprint: Impressum
        Privacy: Datenschutz
        Pagination: Blätternavigation
        Search: Suche
        No results: Keine Treffer
```

The menu entries in `config/navigation.yaml` are plain text: `Geschichten`,
`Frames`, `Über mich`, `Suche`, `Feed`. Set the social links' label in
`config/social-media-links.yaml`:

```yaml
aria_label: Anderswo
```

## Development

```bash
npx vitest run   # scaffolds sites from this repo and builds them with the real CLI
npm run lint     # nera-stan: code, Pug and structure
```

The first test run encodes the photographs (about a minute and a half) and
keeps the result in `test/.nera-cache/` for the next runs. The published
templates in `theme/views/vendor/` are the installed plugins' own, unedited;
a test fails when a plugin update changes one, until it is published again
(`npx nera-<name> --force`).

## Requirements

- `@nera-static/nera` 1.11.0 or later, with `@nera-static/core` 4.15.0 or
  later (the theme's floor; a fresh install brings the newest)
- Node.js `>=22.12.0` (its bundled npm 10.9 or later)

## License

MIT, except the pictures in `theme/assets/images/` (see
[Picture credits](#picture-credits)).

## First steps

After `nera new` the files are yours: a starter has no update path.

1. Replace `origin: https://example.com` in `config/app.yaml` with your
   site's real address. The feed, the sitemap, the canonical links and the
   structured data are built from it.
2. Replace `pages/imprint.md` and `pages/privacy.md` with your own legal texts.
3. Put your name and a sentence about yourself under `author:` in
   `config/theme.yaml`, the same name under `entity:` in
   `config/structured-data.yaml`, and your profiles in
   `config/social-media-links.yaml` and under `same_as:`; then rewrite the
   about page.
4. Add `theme/assets/search-index*.json` to `.gitignore`: plugin-search
   writes the index there on every build. Keep `.nera-cache` in it too
   (`nera new` puts it there): the image sizes are rebuilt from your
   pictures.
5. Replace the sample photographs in `theme/assets/images/` with your own:
   they are under the Unsplash License, not your work. Who took each one is
   in `theme/assets/images/CREDITS.md`; delete it with the last of them.
6. When you delete the sample posts, set `blog.featured_series` and
   `blog.highlight_tag` in `config/theme.yaml` to a series and a tag of your
   own, or to `''` to leave the blocks out. A new post is a Markdown file in
   `pages/posts/` with `date` and `is_post: true`; `write-a-post.md` shows
   the rest.
