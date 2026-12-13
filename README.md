# Hubuum ecosystem website

Source for <https://hubuum.github.io/>, the entry point for Hubuum Server,
Frontend, CLI, and the Rust and Python clients.

This site introduces the ecosystem and links to each project's independently
versioned documentation. It shares the theme and publishing tools from
[hubuum/.github](https://github.com/hubuum/.github), pinned in
`.github/docs-tools.env` and the documentation workflow.

## Homepage and shared styling

This branch explores the same fictional inventory in four designs. Start with
the whole graph, select an object to inspect its fields and follow its links,
or use **Find an object** to browse by class. The design bar preserves the
selection. Append `&clean=1` to a preview URL to hide the bar.

| Preview path | Concept |
| --- | --- |
| `/?design=orbit` | The default star chart links a service to its infrastructure, team and contract. |
| `/?design=terrain` | A coastal map traces the connections between sites and people. |
| `/?design=switchboard` | A patch panel shows connections as coloured cables. |
| `/?design=notes` | Threads connect pinned index cards. |

The entry point is `overrides/discovery.html`. The diagram, themes, example
data and browser-only simulator live in `docs/assets/discovery/`. The earlier
three explorations remain on `codex/graphic-homepage-concepts`.

The two snapshots extend the Atlas example with fictional people, groups,
contracts and sources. Last year, Bergen existed without web-02. Switching
dates follows equivalent roles, so the contract, vendor and contact change.
If a selected server disappears, the example returns to Atlas.

### Trying an event

1. Choose **Simulate event** on the overview or select a record first.
2. Change a field, pick a recipient and choose the related data to attach.
3. Edit the webhook message and the next step. **Run simulation** renders
   the draft. Select a source beside the draft to highlight its contributions.
4. Switch years, try an unmatched subscription or simulate a retry.

The simulator runs without network requests or persistent changes. It models
a [Hubuum webhook](https://github.com/hubuum/hubuum/blob/v0.0.25/docs/events.md)
that carries event fields to a receiving integration. The integration requests a
[related-object export](https://github.com/hubuum/hubuum/blob/v0.0.25/docs/export_template_guide.md)
and assembles the addressed draft. The second template expands editor shortcuts
into example MiniJinja loops. Template previews support a limited field list.
The page never executes arbitrary template code or connects to a chat service.

Run `node --test tests/discovery.test.mjs` with Node 22.12 or later to check
graph integrity, history, event filters and template handling.
The documentation build does not require Node.

`docs/assets/stylesheets/hubuum.css` is the canonical theme for all six sites,
including retained release editions. Documentation pages load the same unversioned URL
<https://hubuum.github.io/assets/stylesheets/hubuum.css>. Change the palette tokens
or shared documentation rules here and merge to `main`; other repositories need
no commit, rebuild, or release. GitHub Pages' normal browser cache lifetime applies.
Keep styles compatible with older Zensical output and check light/dark modes,
tables, search, and mobile layouts before publishing. Revert the CSS commit here
to roll back a theme change.

The exploration uses its own homepage palette and layout, separate from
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
