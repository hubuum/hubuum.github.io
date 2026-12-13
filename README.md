# Hubuum ecosystem website

Source for <https://hubuum.github.io/>, the entry point for Hubuum Server,
Frontend, CLI, and the Rust and Python clients.

This site introduces the ecosystem and links to each project's independently
versioned documentation. It shares the theme and publishing tools from
[hubuum/.github](https://github.com/hubuum/.github), pinned in
`.github/docs-tools.env` and the documentation workflow.

## Homepage and shared styling

This branch compares three interactive homepage designs. Use the bar above
the navigation to switch designs while keeping your selected object and year.
The URL sets the starting design. Append `&clean=1` to hide the review bar.

| Preview path | Design |
| --- | --- |
| `/?design=fjord` | A Norwegian landscape connecting Atlas to Oslo and Bergen. This is the default. |
| `/?design=transit` | A route map with a station for each object, drawn vertically on phones. |
| `/?design=signal` | An exploded circuit diagram with selectable callouts. |

The three openings live in `overrides/studies.html` and `docs/assets/studies/`.
They share the interactive inventory in `overrides/home.html` and
`docs/assets/landing/`. The original [design studies](design/README.md)
remain outside the published site.

The opening, inventory cards and map share the same records and relationships
in the homepage template. The locations and servers are grouped by class, with
each location opposite its server. Selecting a record in any view highlights
its direct links on the map. Dashed lines show additional steps in the open
question. The history switches above the cards and the map control the same
point in time.

The data model illustration groups objects by the source that maintains them.
Selecting a source opens its most recently viewed object when available.
The Fields view reads the same example JSON shown by the JSON switch.
Following a related object updates the source, inventory and map together.

The Objects view shows individual records and their links. The Classes view
groups those records by type and shows the maximum number of links allowed
on each side of a relationship. Selecting an example object in the class
details opens it in the Objects view. The location and server limits match
the Atlas dataset. The contract rules are illustrative, with at most one
vendor and one manager per contract.

The downloadable Atlas dataset includes web-01 in Oslo and web-02 in Bergen.
The homepage adds fictional contracts, vendors, a manager and two points in
time. Last year Atlas ran only on web-01. Bergen was already a location, but
had no server. Today Atlas also runs on web-02 and has a new support contract.
The example runs entirely in the browser.

`docs/assets/stylesheets/hubuum.css` is the canonical theme for all six sites,
including retained release editions. Each page loads the same unversioned URL:
<https://hubuum.github.io/assets/stylesheets/hubuum.css>. Change the palette tokens
or shared documentation rules here and merge to `main`; other repositories need
no commit, rebuild, or release. GitHub Pages' normal browser cache lifetime applies.
Keep styles compatible with older Zensical output and check light/dark modes,
tables, search, and mobile layouts before publishing. Revert the CSS commit here
to roll back a theme change.

The studies override palette tokens on the homepage only. Its layout remains separate from
the documentation shell, so changes to landing-page composition do not affect
reference pages. Navigation uses normal page loads between these two layouts.

## Preview

Requirements: Python 3.11+, Git, Bash, and Docker.

```sh
bash scripts/docs.sh build
bash scripts/docs.sh serve
```

Open `http://127.0.0.1:8000/`. Rebuild after editing `docs/`, `overrides/`, or `zensical.toml`.
Generated files stay in `target/`. Every page must appear in the navigation;
strict builds check links and anchors.

## Publish

Pull requests build a downloadable preview. Merging to `main` publishes through
GitHub Actions Pages. The shared setup script enables the repository's Pages
settings. This editorial landing page is unversioned; product sites default to
their latest release and provide their own version selectors.

Update the tooling and reusable-workflow pins together after reviewing a build
or publishing change; stylesheet-only changes do not need new tooling pins. Keep detailed API, deployment, language, and command reference in the
repository that owns it. The ecosystem links use stable product entry URLs.
Specific walkthroughs link to released editions so the instructions match
the examples.
