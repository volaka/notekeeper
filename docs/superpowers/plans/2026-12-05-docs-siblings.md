# Sibling Documentation Sites Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Notekeeper's docs to Zensical and make them and BrewNotifier's docs siblings.

**Architecture:** Each repo keeps its own `mkdocs.yml` and docs. Two files are byte-identical in both (`docs/stylesheets/family.css`, `scripts/docs-release-note.sh`); colour lives in a per-repo `docs/stylesheets/accent.css`.

**Tech Stack:** Zensical 0.1.5, GitHub Actions, GitHub Pages, Python 3 standard library for checks.

**Spec:** `docs/superpowers/specs/2026-12-05-docs-siblings-design.md`

## Global Constraints
- Repos: `NK` = `/Users/volaka/go/src/github.com/volaka/notekeeper` (branch `docs/zensical`, exists); `BN` = `/Users/volaka/go/src/github.com/volaka/macos-homebrew-plugin` (create branch `docs/family`).
- `zensical==0.1.5` in `requirements-docs.txt`; `theme.variant: modern`.
- No page text rewrites, no app code changes.
- NK sets `use_directory_urls: false`; BN does not.
- Both configs use exactly these features: `navigation.sections`, `navigation.indexes`, `navigation.footer`, `navigation.top`, `content.code.copy`, `search.highlight`.
- Both use exactly these extensions: `admonition`, `attr_list`, `tables`, `toc` (`permalink: true`), `pymdownx.details`, `pymdownx.superfences`, `pymdownx.keys`, `pymdownx.tabbed` (`alternate_style: true`).
- Both: `exclude_docs: superpowers/`, `validation: {anchors: warn}`, light and dark palette toggle as in BN today with `primary: custom`, `accent: custom`.
- Nav labels: `Home`, `Tutorials`, `How-to guides`, `Reference`, `Explanation`.
- Verified on 0.1.5: `use_directory_urls: false`, `copyright: !ENV [DOCS_RELEASE_NOTE, ""]`, `exclude_docs`, and `build --clean --strict` failing on a broken link.
- Local setup in either repo: `python3 -m venv .venv && .venv/bin/pip install -r requirements-docs.txt`.
- Never push, run a workflow, or change repository settings without the user's approval.

## Review Focus
1. A bookmarked old page or `#heading` link should still land in the same place (Task 1).
2. Lists, tables and code blocks that Jekyll rendered should not collapse into paragraphs (Task 1).
3. `{{title}}` and `{{date}}` should appear literally, with no `raw` tags visible (Task 1).
4. A build between releases, or without the version tag, should not claim to describe a release (Task 2).
5. Internal design notes under `docs/superpowers/` should never reach either site (Tasks 1 and 4).

---

### Task 1: Notekeeper builds with Zensical

**Files:**
- Create: `NK/mkdocs.yml`, `NK/requirements-docs.txt`, `NK/scripts/check-docs.py`, `NK/scripts/fixtures/old-docs-anchors.txt`
- Modify: every `NK/docs/**/*.md` outside `superpowers/`, `NK/.gitignore` (add `site/`, `.venv/`, `.cache/`)
- Delete: `NK/docs/_config.yml`, `NK/docs/_sass/`, `NK/docs/_includes/`

**Interfaces:**
- Produces: `python3 scripts/check-docs.py site` exits 0 on success; `copyright: !ENV [DOCS_RELEASE_NOTE, ""]` in `mkdocs.yml`.

- [ ] **Step 1: Capture the old anchors** from the live site before changing anything. For each `docs/**/*.md` page, fetch `https://volaka.github.io/notekeeper/<path>.html` and write one `<path>.html#<id>` line per `h1`-`h4` id to the fixture. Expected: every page returns 200 and the file is non-empty. If the live site lacks a page that exists in `docs/`, record the page without anchors.
- [ ] **Step 2: Write `scripts/check-docs.py <site-dir>`** (standard library only). It fails with a message naming each offender unless:
  - every non-superpowers `docs/**/*.md` has a matching `<site>/<path>.html`;
  - every fixture line resolves to a page containing that `id`;
  - no path under `<site>` contains `superpowers`;
  - no page's article contains `{% raw %}`, `{% endraw %}`, `{: .` or a literal `!!! `;
  - `how-to/daily-notes-and-templates.html` contains `{{title}}` and `{{date}}`;
  - per page, the article's `li`, `table` and `pre` counts equal the counts of list items, tables and fenced blocks in the Markdown source.
- [ ] **Step 3: Run it against a missing build.** `python3 scripts/check-docs.py site` → non-zero exit, missing pages listed.
- [ ] **Step 4: Convert.** Write `mkdocs.yml` (`site_name: Notekeeper`, `site_description` and URLs from `_config.yml`, `site_url: https://volaka.github.io/notekeeper/`, `repo_url: https://github.com/volaka/notekeeper`, `repo_name: volaka/notekeeper`, `edit_uri: edit/main/docs/`). Build `nav` from the front matter's `parent` and `nav_order`, with each section's `index.md` as its first, unlabelled entry. Reduce front matter to `title`. Turn `{: .note|.tip|.warning }` paragraphs into `!!! note|tip|warning` with a four-space body. Remove `raw` tags. Delete the Jekyll files.
- [ ] **Step 5: Build and check.** `.venv/bin/zensical build --clean --strict && python3 scripts/check-docs.py site` → `No issues found`, exit 0. For anchor failures, set `toc.slugify` or add an explicit `{ #old-id }` to the heading. For count failures, fix Markdown spacing or indentation only.
- [ ] **Step 6: Commit** `docs: build the documentation with Zensical`.

### Task 2: Notekeeper look, footer and publishing

**Files:**
- Create: `NK/docs/stylesheets/family.css`, `NK/docs/stylesheets/accent.css`, `NK/docs/assets/images/logo.png` (copy of `src-tauri/icons/128x128.png`), `NK/scripts/docs-release-note.sh`, `NK/scripts/test-docs-release-note.sh`
- Modify: `NK/mkdocs.yml`, `NK/.github/workflows/docs.yml`, `NK/README.md`

**Interfaces:**
- Produces: `scripts/docs-release-note.sh <app-name> <owner/repo> <version>` prints one line of HTML. `accent.css` defines `--family-accent` under `[data-md-color-scheme="default"]` and `[data-md-color-scheme="slate"]`; `family.css` maps it to the theme's primary, accent and link variables and sets the neutrals.

- [ ] **Step 1: Write the failing test** `scripts/test-docs-release-note.sh`: in a temporary git repo with one commit, running with `Notekeeper volaka/notekeeper 1.2.3`
  - untagged → output contains `Published between releases` and `after Notekeeper 1.2.3`;
  - after `git tag v1.2.3` → contains `These pages describe` and `releases/tag/v1.2.3`;
  - after one more commit → `Published between releases` again.
- [ ] **Step 2: Run it.** `bash scripts/test-docs-release-note.sh` → FAIL, script not found.
- [ ] **Step 3: Write `docs-release-note.sh`**, wording taken from the old `_includes/footer_custom.html` (in git history); released means tag `v<version>` points at `HEAD`.
- [ ] **Step 4: Run the test** → exit 0.
- [ ] **Step 5: Style.** Light neutrals: background `#fbf9f4`, panel `#f2eee3`, border `#e3ddcd`, text `#3d3f3a`, headings `#1f231d`. Dark: background `#161a16`, panel `#1e231d`, border `#363d33`, text `#e9e6da`. Accent: `#2f6b4f` light; for dark use the dark Paper & forest accent in `src/styles.css`. Add `extra_css` (family, then accent) and `theme.logo`.
- [ ] **Step 6: Rewrite `docs.yml`.** Triggers: `workflow_call`, `workflow_dispatch`, `pull_request` (paths: `docs/**`, `mkdocs.yml`, `requirements-docs.txt`, `scripts/*docs*`, the workflow). `build` job: checkout with `fetch-depth: 0`, Python 3.12, install, run the release-note test, export `DOCS_RELEASE_NOTE` using the version from `src-tauri/tauri.conf.json`, strict build, `check-docs.py site`, upload `site`. `deploy` job: `needs: build`, `if: github.event_name != 'pull_request'`, `pages`/`id-token` permissions on this job. Use the action versions in BN's `docs.yml`. `release.yml` stays unchanged.
- [ ] **Step 7: README.** Add the local setup and build commands next to the existing publishing paragraph.
- [ ] **Step 8: Verify.** Strict build and `check-docs.py` pass; serve with `.venv/bin/zensical serve` and screenshot Home, one how-to and a page with a callout in light and dark. Expected: palette applied, text and links readable, logo and footer shown.
- [ ] **Step 9: Commit** `docs: family styling, release footer and publishing`.

### Task 3: BrewNotifier joins the family

**Files:**
- Create: `BN/docs/stylesheets/family.css`, `BN/scripts/docs-release-note.sh` (both copied unchanged from NK), `BN/docs/stylesheets/accent.css`, `BN/docs/images/logo.png`
- Modify: `BN/mkdocs.yml`

- [ ] **Step 1:** `git -C BN switch -c docs/family`.
- [ ] **Step 2:** Make the logo: `sips -s format png -Z 128 packaging/AppIcon.icns --out docs/images/logo.png`.
- [ ] **Step 3:** `accent.css`: amber, `#8a5300` light and `#f0b44c` dark.
- [ ] **Step 4:** Apply the Global Constraints to `mkdocs.yml`; use `theme.logo` in place of `icon.logo`, add `extra_css` and `copyright`, rename `Tutorial` to `Tutorials`.
- [ ] **Step 5: Verify.** `cmp` of both shared files against NK is silent; `.venv/bin/zensical build --clean --strict` reports no issues; `git diff --stat` shows no `.md` page changed; screenshots in light and dark are readable.
- [ ] **Step 6: Commit** `docs: family styling`.

### Task 4: BrewNotifier publishes after a release

**Files:**
- Modify: `BN/.github/workflows/docs.yml`, `BN/justfile` (`release` recipe), `BN/README.md`, `BN/.gitignore` (add `.venv/`)

- [ ] **Step 1: Workflow.** Triggers: `pull_request` (existing paths plus `scripts/docs-release-note.sh`) and `workflow_dispatch`; remove `push`. Checkout with `fetch-depth: 0`; export `DOCS_RELEASE_NOTE` for `BrewNotifier volaka/macos-homebrew-plugin <version>`, version read from `Sources/BrewNotifierCore/Version.swift`. Keep the upload and deploy guards on `refs/heads/main`.
- [ ] **Step 2: Release recipe.** After the tap update, run `gh workflow run docs.yml --repo "$REPO" --ref main`; on failure print that command and do not fail the release. Dispatching on `main` keeps the Pages environment rules as they are.
- [ ] **Step 3: README.** State when the docs are published and how to publish by hand.
- [ ] **Step 4: Verify.** `just --list` parses; the workflow YAML loads; after a strict build, `find site -path '*superpowers*'` prints nothing.
- [ ] **Step 5: Commit** `ci: publish docs after a release`.
