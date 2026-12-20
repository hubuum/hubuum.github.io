# Hubuum ecosystem website

Source for <https://hubuum.github.io/>, the entry point for Hubuum Server,
Frontend, CLI, and the Rust and Python clients.

This site introduces the ecosystem and links to each project's independently
versioned documentation. It shares the theme and publishing tools from
[hubuum/.github](https://github.com/hubuum/.github), pinned in
`.github/docs-tools.env` and the documentation workflow.

## Homepage and shared styling

The Field guide homepage (`overrides/field-guide.html`) follows a repair
request at a fictional observatory. Select **Find its contract**, then
**Find the manager** to get from Antenna 07 to Ingrid Moen. Each illustration
also has a direct shortcut below the scene.

- **Relationships** lets you choose an underlined record to make it the
  subject of a new sentence. Start over returns to the antenna.
- **Data model** shows three classes. Choose one and move through the past
  year to see how an object's fields and relationships changed.
- **Automation** prints a sample dispatch for each event. Each message uses
  three sources and has a single recipient. The examples use today's records
  and run locally without contacting a server or sending messages.

The illustrations, styles, browser interactions and sample data live in
`docs/assets/field-guide/`. The history control only affects the record
card. The compass, scene transitions and printer respect reduced motion.

### Interactive demo

**Explore the demo** opens `/demo/` (`overrides/discovery.html`). Select an
object to see its fields and links below the map.
**Search** highlights matches by name, class, source or field. Press Enter to
inspect the first match. Orbit opens without the design bar.
Use `/demo/?design=orbit&compare=1` to compare designs without losing your
selection. Append `&clean=1` to any preview URL to hide the bar.

| Preview path | Concept |
| --- | --- |
| `/demo/?design=orbit` | The default star chart links a service to its infrastructure, team and contract. |
| `/demo/?design=terrain` | A coastal map traces the connections between sites and people. |
| `/demo/?design=switchboard` | A patch panel shows connections as coloured cables. |
| `/demo/?design=notes` | Threads connect pinned index cards. |

The interactive demo uses a separate sample inventory and event templates
in `docs/assets/discovery/`. The previous Orbit homepage remains on
`codex/discovery-playground`. The earlier three explorations remain on
`codex/graphic-homepage-concepts`.

Drag the history slider or use its arrow keys to explore seven fictional
snapshots of Atlas, two months apart. The graph updates in place. Watch the
team change eight months ago, the contract change six months ago and web-02
appear in Bergen four months ago. Selected details follow the same role
through time. If the selected server disappears, the graph clears the selection.

### Trying an event

1. Select an object to inspect its fields, compare dates or follow a direct
   link. Under **Play an event**, each example explains what changes, who
   receives the message and why. Hover or focus a choice to preview the path.
2. Choose **Tier is raised to Critical** on Atlas to follow a service change.
   Select the contract or a server to try a renewal or a capacity change.
3. Follow the pulse to the recipient. A notification bubble beside that
   object shows the complete message on arrival. Reduced motion shows the
   result immediately. Moving the slider stops playback and clears the bubble.
4. Choose **Edit example** to inspect or change the templates, recipient and
   attached fields. **Run simulation** renders the draft and delivery steps.
   Select a source beside the draft to highlight its contributions.

The simulator runs without network requests or persistent changes. It models
a [Hubuum webhook](https://github.com/hubuum/hubuum/blob/v0.0.25/docs/events.md)
that carries event fields to a receiving integration. The integration requests a
[related-object export](https://github.com/hubuum/hubuum/blob/v0.0.25/docs/export_template_guide.md)
and assembles the addressed draft. The second template expands editor shortcuts
into example MiniJinja loops. Template previews support a limited field list.
The page never executes arbitrary template code or connects to a chat service.

Run `node --test tests/*.test.mjs` with Node 22.12 or later to check
the Field guide examples, graph integrity, history, event filters and templates.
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
