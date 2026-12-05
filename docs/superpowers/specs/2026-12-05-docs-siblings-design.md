# Sibling documentation sites (short design, awaiting approval)

**Intent:** the docs for Notekeeper and BrewNotifier, both open source projects by the same
author, should look and work like siblings while each keeps its own colour and logo.

**Goals:** Notekeeper moves from Jekyll to Zensical; both sites share theme setup, layout,
navigation and publishing rules; no page content or working link is lost.

**Non-goals:** rewriting pages, a shared landing page, app code changes.

**Anti-goal:** two sites that look identical.

## Approaches
- **Siblings (chosen):** same generator and structure, own accent and logo.
- **Twins:** one identical theme. Easiest to keep in step, loses each project's character.
- **Family with a front door:** siblings plus a landing page. More to maintain.

## Decided
Siblings, and Notekeeper on Zensical.

## Proposed (correct any of these)
- **Pin:** `zensical==0.1.5` in both, `variant: modern`, same features and Markdown extensions.
- **Sharing:** an identical `docs/stylesheets/family.css` copied into each repo, plus a small
  per-project accent file. No shared theme package for two sites.
- **Colour:** both on warm paper neutrals, in light and dark. Notekeeper keeps forest green;
  BrewNotifier gets amber. Each uses its app icon or a matching mark as logo.
- **Navigation:** Home, Tutorials, How-to guides, Reference, Explanation in both, with the
  same labels. Each section lists its pages; Notekeeper keeps its section index pages.
- **Publishing:** both build strictly on pull requests, and publish after a release or by
  hand. This changes BrewNotifier, which today publishes on every push to `main`.
- **Version footer:** both sites state which release the pages describe.

## Notekeeper migration
- `_config.yml`, `_sass/`, `_includes/` are replaced by `mkdocs.yml` and `requirements-docs.txt`.
- Front-matter navigation becomes `nav`; `{: .note }` style callouts become `!!!` admonitions;
  Liquid `raw` tags are removed.
- `use_directory_urls: false`, so existing `.html` links keep working.
- `docs/superpowers/` is excluded from the site.
- The Release workflow still calls the Docs workflow after the app is published.
- README text about the docs is updated where it changes.

## Done when
Both strict builds pass, every old Notekeeper page URL exists in the new build, and both
sites have been checked locally in light and dark. Nothing is pushed or published without
approval.

## Left to the builder
Exact colour values, how the version footer is injected, workflow details.
