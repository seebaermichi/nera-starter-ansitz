# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.3.0] - 2026-12-28

### Added

-   A new blog post in Nera Pro starts with "Mark as article for search engines" switched on: `is_post` declares `default: true` in `config/cms.yaml`. Posts that exist are not changed, and Nera ignores the file as before. `nera validate` knows the key since `@nera-static/validate` 1.18.0; an older version reports it as unknown.

## [1.2.0] - 2026-12-27

### Added

-   External links in page content say in words that they open in a new tab: `config/link-attributes.yaml` sets `new_tab_hint` for `en` and `de`. The text is hidden from view, read out by screen readers at the end of the link and in the page's language; a page in another language gets it once you add an entry. The footer's social media links are not covered: they keep the theme's arrow.

### Changed

-   `@nera-static/plugin-link-attributes` ^3.2.0 (was ^3.0.0), the first release with `new_tab_hint`.

## [1.1.1] - 2026-12-21

### Changed

-   `config/cms.yaml` declares its format version: `version: 1` as its first key. Nera Pro reads it (1.42.0 and later); Nera ignores the file as before, and the built site is the same.

## [1.1.0] - 2026-12-03

A new site gets `@nera-static/theme-ansitz` 2 and the current majors of the plugins. It looks and reads the same as one from 1.0.1. A site made from an earlier version is not affected: a starter has no update path (to move such a site to the new majors, follow the Migration sections of theme-ansitz 2.0.0 and of the plugins named below).

### Changed

-   `@nera-static/theme-ansitz` ^2.0.0 (was ^1.1.0), `@nera-static/plugin-search` ^3.0.0 (was ^2.4.0), `@nera-static/plugin-social-media-links` ^3.0.0 (was ^2.3.1), `@nera-static/plugin-link-attributes` ^3.0.0 (was ^2.1.1) and `@nera-static/plugin-structured-data` ^2.0.0 (was ^1.1.2). The other plugins are raised to their current releases: `plugin-canonical-links` ^2.3.0, `plugin-feed` ^1.1.0, `plugin-images` ^1.1.0, `plugin-navigation` ^3.2.0, `plugin-page-pagination` ^2.5.0, `plugin-sitemap` ^1.2.0, `plugin-tags` ^3.5.0.
-   The search script comes from plugin-search, which copies it to `public/_nera/search.js` on every build: `theme/views/partials/scripts-extra.pug` loads `/_nera/search.js` (was `/js/search.js`), so a site always runs the script of the plugin version it has installed.
-   The published templates in `theme/views/vendor/` are those of the plugin versions above (plugin-feed, plugin-navigation, plugin-page-pagination, plugin-social-media-links and plugin-structured-data changed, in formatting and comments; the rendered pages are the same).
-   Internal: `npm run lint` runs `nera-stan`, the tests use `@nera-static/test-utils`, and `npm test` runs the suite once (`npm run test:watch` watches). The README has a Development section.

### Removed

-   `theme/assets/js/search.js`, the copy of plugin-search 2.4.0's script.
-   The note on `fontawesome-cdn-link.pug` in `theme/views/partials/footer-extra.pug`: plugin-social-media-links 3.0.0 no longer ships that template.

## [1.0.1] - 2026-11-26

### Fixed

-   `package.json` `license` is `SEE LICENSE IN LICENSE` instead of `MIT`, so the package does not claim the photographs in `theme/assets/images/` as MIT; the `LICENSE` file (MIT plus the exception for the pictures) is unchanged.
-   README: `config/validate.yaml` sets every rule of `nera check` to `error`; the checks of `nera validate` have fixed severities and are not configured there.

## [1.0.0] - 2026-11-26

### Added

-   First release: the `ansitz` starter for `nera new --starter ansitz`, a photo blog on `@nera-static/theme-ansitz`, built from the theme's English sample blog "Ansitz". Requires `@nera-static/nera` 1.11.0 or later. A scaffolded site passes `nera build --check` and `nera validate` with no findings, with every rule at `error` except `a11y-target-blank`.
-   Dependencies merged into the site: `@nera-static/theme-ansitz` ^1.1.0 and the plugins `plugin-images` ^1.0.3, `plugin-tags` ^3.4.1, `plugin-page-pagination` ^2.4.0, `plugin-feed` ^1.0.3, `plugin-sitemap` ^1.1.1, `plugin-search` ^2.4.0, `plugin-structured-data` ^1.1.2, `plugin-canonical-links` ^2.2.4, `plugin-link-attributes` ^2.1.1, `plugin-navigation` ^3.1.1 and `plugin-social-media-links` ^2.3.1.
-   `config/app.yaml`: `lang`, `name`, `robots`, `theme: ansitz`, `origin: https://example.com` with a comment to replace it before deploying, and `translations.en` with `language_name` and every theme, footer-link and page text (the search page's `No results` among them), so `--lang` copies them into a new entry to translate.
-   `config/theme.yaml` (`footer_links` to the imprint and privacy pages, `blog.featured_series`, `blog.highlight_tag`, `author`), `images.yaml` (widths 480 to 2400 px, no eager first image, no og crop), `tags.yaml`, `navigation.yaml` (Stories, Frames, About, Search, Feed), `link-attributes.yaml`, `social-media-links.yaml` (external links in a new tab, placeholder profiles), `search.yaml` (one index per language, the script loaded by the theme's `scripts-extra` seam), `plugin-order.yaml` (canonical links, structured data and search last) and `validate.yaml` (every rule at `error` except `a11y-target-blank: off`).
-   `config/structured-data.yaml`: the site entity as a `Person` named like `author.name`, and `articles.key: is_post`, so every post with `is_post: true` gets a `BlogPosting` whatever the site's language.
-   `config/cms.yaml`, the editing schema Nera Pro reads (format v1): one entry per page type, keyed by its layout, including a post's `location`, `image_note`, `series`, `series_part` (number) and `facts` (a list of `label` and `value`). Nera ignores the file.
-   `theme/views/partials/`: the theme's seams filled with the plugins' output, `head-extra` with the canonical links and the structured data, `scripts-extra` with the search script on the search page only; `theme/views/pages/search.pug`, the site's own search page type, with the no-results text through `t('No results')`; `theme/views/vendor/`: the published templates of the plugins.
-   `pages/`: home, archive, about, search, imprint and privacy placeholders citing § 5 DDG and the TDDDG, and twenty sample posts with the series "North, without colour", among them `posts/write-a-post.md`, which shows every frontmatter key the theme reads.
-   `theme/assets/js/search.js` (plugin-search 2.4.0's script) and twenty pictures in `theme/assets/images/`: nineteen Unsplash photographs, downscaled to a long edge of at most 2400 px without metadata, and a generated hero. `.neraignore` keeps the originals out of `public/`.
-   `theme/assets/images/CREDITS.md`: the photographer and the photo page of every picture, copied into every scaffolded site next to the pictures and kept out of `public/` by `.neraignore`. The pictures are under the Unsplash License, not MIT; `LICENSE` says so.
-   README: what a site gets, the picture credits, the German texts for `--lang de`, and the First steps `nera new` prints.
