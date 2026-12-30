# Hubuum ecosystem website

Source for <https://hubuum.github.io/>, the entry point for Hubuum Server,
Frontend, CLI, and the Rust and Python clients.

This site introduces the ecosystem and links to each project's independently
versioned documentation. It shares the theme and publishing tools from
[hubuum/.github](https://github.com/hubuum/.github), pinned in
`.github/docs-tools.env` and the documentation workflow.

## Homepage and demo

The homepage introduces Hubuum, shows one relationship across three sources,
pairs the web interface with a REST lookup and links to setup, the demo and
documentation. The shared shell lives in `overrides/field-guide.html`. Edit
`overrides/partials/home.html` for the homepage and `home.css` and `home.js`
in `docs/assets/field-guide/` for its layout and interaction.

Select **Repairs** or **Insurance** to see which contract and manager apply
to Antenna 07. The demo link and API example follow that choice. The example
reads today's snapshot from `observatory.js` and makes no network requests.
The HTML includes the repair example for readers without JavaScript.

The Workbench screenshots show the Contract class in the same sample inventory.
They use the [Hubuum Frontend components](https://github.com/hubuum/hubuum-frontend/tree/769b6e2813a41dd3c3c348cb4c6a8788b4dfc330/src/components)
with the class and relation data from `observatory.import.json` supplied locally.
To refresh them, open the Contract preview in the Classes workbench with the
Forest theme and 110% text. Capture the connections in light and dark mode at
1280 × 402 and 390 × 748 CSS pixels with a device scale of 1.5. Keep the
upstream license alongside the images.

### Interactive demo

The [interactive demo](https://hubuum.github.io/demo/) contains two local
examples. The observatory map, walkthrough and simulator live in
`overrides/partials/observatory.html` and `overrides/partials/event-simulator.html`.
The Atlas examples live in `overrides/partials/inventory.html`.

- **Follow a repair** opens the illustrated walkthrough. Find the contract,
  then its manager. The last step opens Ingrid Moen's record on the map.
- Select a map object or an underlined name to open its record. Solid lines
  show direct links. Dashes trace the next link through a contract.
- Search by object, class, source or field. Press Enter to open the first match.
- Move the history slider to compare the three snapshots. Antenna 07 moves
  from South Ridge to North Ridge before Field Ops takes over maintenance.
  Open `/demo/?object=antenna&period=0` to start last year.
- On either antenna, expand **Compare example dispatches** to see who handles
  repairs, renewals and inspections at the selected date. Each message links
  to its event in the simulator.
- Choose **Simulate an event** for two examples per object. Edit the templates,
  recipient, subscription or simulated response. Run the simulation to print
  a dispatch. Add `&example=1` to an object and date URL to select the second
  event. Expand **Inspect webhook and related data** to see the event,
  payload and relationship paths used by the integration.

The simulator models a
[Hubuum webhook](https://github.com/hubuum/hubuum/blob/v0.0.25/docs/events.md)
that carries event fields to an integration. The integration requests a
[related-object export](https://github.com/hubuum/hubuum/blob/v0.0.25/docs/export_template_guide.md)
and combines the selected fields with the message. The preview only substitutes
listed example fields and never executes templates or sends a network request.

### Atlas inventory

The [Atlas v0.0.25 example](https://hubuum.github.io/hubuum/v0.0.25/getting-started/example-dataset/)
supplies the subset of records in `atlas.js`. The UI and styles live in
`inventory.js` and `inventory.css`.

- **Maintenance** switches sites and filters production services to update
  the list of affected teams and the API request.
- **Schema** checks a proposed `support.hours` requirement. Add weekday hours
  to Beacon, recheck and start over.
- **Tools** shows the same service lookup in REST, CLI, Python and Rust.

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
