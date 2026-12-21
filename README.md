# Hubuum ecosystem website

Source for <https://hubuum.github.io/>, the entry point for Hubuum Server,
Frontend, CLI, and the Rust and Python clients.

This site introduces the ecosystem and links to each project's independently
versioned documentation. It shares the theme and publishing tools from
[hubuum/.github](https://github.com/hubuum/.github), pinned in
`.github/docs-tools.env` and the documentation workflow.

## Homepage and shared styling

The Field guide homepage (`overrides/field-guide.html`) follows a repair
request at a fictional observatory. Select **Find the repair contract**, then
**Find the manager** to get from Antenna 07 to Ingrid Moen. Each illustration
also has a direct shortcut below the scene.

- **Explore inventory** pairs a sentence with its subject's record. Follow
  an underlined name or select a class to explore another object at the same
  date. Move the history slider to see how that object's relationships and
  fields changed. The explorer follows contracts to show the managers for
  each antenna and the antennas covered by each manager's contracts. Select
  a result to go straight to that record. Start over returns to Antenna 07 today.
- **Automation** prints a sample dispatch for each event. Each message uses
  three sources and has a single recipient. The examples use today's records
  and run locally without contacting a server or sending messages.

The illustrations, styles, browser interactions and sample data live in
`docs/assets/field-guide/`. The scene transitions and printer respect
reduced motion.

### Interactive demo

The [interactive demo](https://hubuum.github.io/demo/) uses the same Field
Guide template, illustrations, records and history as the homepage. Choose
**Explore in the demo** under a sentence to open the same object at the
selected date. For example, `/demo/?object=antenna&period=0` opens Antenna 07
last year. The sample data lives in `docs/assets/field-guide/observatory.js`.

- Select a map object or an underlined name to open its record. Solid lines
  show direct links. Dashes trace the next link through a contract.
- Search by object, class, source or field. Press Enter to open the first match.
- Move the history slider to compare the three snapshots. Antenna 07 moves
  from South Ridge to North Ridge before Field Ops takes over maintenance.
- Choose **Simulate an event** for two examples per object. Edit the templates,
  recipient, subscription or simulated response. Run the simulation to print
  a dispatch. Expand **Inspect webhook and related data** to see the event,
  payload and relationship paths used by the integration.

The simulator models a
[Hubuum webhook](https://github.com/hubuum/hubuum/blob/v0.0.25/docs/events.md)
that carries event fields to an integration. The integration requests a
[related-object export](https://github.com/hubuum/hubuum/blob/v0.0.25/docs/export_template_guide.md)
and combines the selected fields with the message. The preview only substitutes
listed example fields and never executes templates or sends a network request.

### Documentation and examples

The **Docs** link opens `docs/get-started.md`. The walkthrough in
`docs/observatory.md` links to the demo by object and date. Its downloadable
v2 import uses today's inventory and starts in dry-run mode. The import
includes JSON data and relations. The historical snapshots and simulator
stay in the browser. The Group and Person examples are inventory objects.

After changing the records in `observatory.js`, update the walkthrough and
regenerate the download. Use Node 22.12 or later for this step and the tests.
The documentation build itself does not require Node.

```sh
node scripts/observatory-import.mjs > docs/assets/field-guide/observatory.import.json
node --test tests/*.test.mjs
```

### Appearance

`docs/assets/stylesheets/field.css` defines the Field Guide colours and fonts.
The homepage, demo and documentation on this site share an appearance
selector in `overrides/partials/palette.html`. It follows system changes by
default. A light or dark override persists across pages in the same browser.
The local documentation layout lives in `overrides/main.html` and
`docs/assets/field-guide/docs.css`. Keep the desktop navigation, mobile
drawer, search, code and table styles usable in both modes.

`docs/assets/stylesheets/hubuum.css` is the canonical theme for all six sites,
including retained release editions. It imports `field.css` using a relative
URL. This site loads its own copy so local previews show pending changes.
Product sites load <https://hubuum.github.io/assets/stylesheets/hubuum.css>
and keep their native Zensical palette controls and release-specific examples.
Publishing a shared CSS change updates those sites after normal browser
cache expiry, without rebuilding their HTML.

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
