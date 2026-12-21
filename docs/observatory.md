---
title: Observatory example
section: Example inventory
heading: The
emphasis: observatory
anchor: observatory
plate: contract
---

[Antenna 07](demo.md?object=antenna&period=2) has two contracts, one for
repairs and one for insurance. Who can approve a technician’s visit to
North Ridge? Select any object below to open its record in the demo.

## Classes and objects

A **class** defines a kind of record. An **object** is one member of that class
with its own JSON data. The observatory has 11 objects in five classes.

| Class | Objects | Source | Validation |
| --- | --- | --- | --- |
| Equipment | [Antenna 07](demo.md?object=antenna&period=2), [Antenna 12](demo.md?object=antenna12&period=2) | Equipment register | JSON Schema |
| Contract | [Northstar Care](demo.md?object=contract&period=2), [Fjord Mutual](demo.md?object=insurance&period=2) | Hubuum | JSON Schema |
| Person | [Ingrid Moen](demo.md?object=ingrid&period=2), [Olav Strand](demo.md?object=olav&period=2) | Staff directory | Free-form JSON |
| Group | [Field Ops](demo.md?object=field&period=2), [Engineering](demo.md?object=engineering&period=2), [Procurement](demo.md?object=procurement&period=2) | Staff directory | Free-form JSON |
| Site | [North Ridge](demo.md?object=north&period=2), [South Ridge](demo.md?object=south&period=2) | Site directory | JSON Schema |

You can choose how to validate each class regardless of its source. The
observatory maintains contracts in Hubuum and imports antenna details from
its equipment register. Both classes use JSON Schema.

The **Northstar Care** object stores these contract fields.

```json
{
  "status": "Active",
  "number": "NC-814",
  "coverage": "On-site repairs"
}
```

The manager’s email lives on the **Ingrid Moen** object. Link the contract
to Ingrid so that changing her address only takes one edit.

```json
{
  "role": "Contract manager",
  "email": "ingrid@example.org"
}
```

## Follow the contracts

A class relation allows **Equipment** to connect to **Contract**. The actual
links between the antennas and their agreements are object relations.
They work in both directions.

1. Open [Antenna 07](demo.md?object=antenna&period=2). Under **Managers via contracts**,
   you’ll find Ingrid Moen and Olav Strand. The dashed lines show how each
   contract leads to a person.
2. Open [Northstar Care](demo.md?object=contract&period=2). It covers on-site
   repairs for both antennas. Ingrid manages this contract. Olav manages
   [Fjord Mutual](demo.md?object=insurance&period=2), which covers insurance.
3. Start at [Ingrid Moen](demo.md?object=ingrid&period=2) instead. **Antennas via
   contracts** returns Antenna 07 and Antenna 12 without a direct link from
   Ingrid to either antenna.

## Compare the history

Open [Antenna 07 last year](demo.md?object=antenna&period=0) and move **Record
history** forward. Last year, Engineering maintained it at South Ridge and
Olav managed both contracts. The query returns Olav once, even though two
paths lead to him.

[Six months ago](demo.md?object=antenna&period=1), the antenna had moved to
North Ridge. Engineering still maintained it. [Today](demo.md?object=antenna&period=2),
Field Ops maintains it and Ingrid manages Northstar Care.

## Send a repair dispatch

Open [Antenna 07 today](demo.md?object=antenna&period=2#automation), choose
**A repair is requested** and select **Run simulation**. Expand **Inspect
webhook and related data** to see which fields the integration reads.

- The event identifies the antenna and its new status.
- The repair contract supplies the number `NC-814` and coverage. Its manager
  supplies `ingrid@example.org`.
- The maintenance group supplies the destination, `#field-ops`. The team
  receives the request and knows whom to ask for approval.

Repeat the [same request last year](demo.md?object=antenna&period=0#automation).
The preview addresses `#engineering` and names Olav. The simulation stays in
your browser. For a real integration, connect a [webhook](https://hubuum.github.io/hubuum/v0.0.25/events/)
and use a [related-object export](https://hubuum.github.io/hubuum/v0.0.25/export_template_guide/)
to fill the message.

## Load the example

[Download the observatory import](assets/field-guide/observatory.import.json){download="observatory.import.json"}
as `observatory.import.json`. It contains today’s objects and
relationships in one collection. The history and event simulator live in the
demo. **Group** and **Person** are inventory classes here. Importing them
creates no accounts, access grants or subscriptions.

Use a [test server](https://hubuum.github.io/hubuum/v0.0.25/getting-started/first-server/)
with the v0.0.25 import API. Creating a collection requires an unscoped
administrator token. Set `HUBUUM_URL` to the API origin and `HUBUUM_TOKEN` to
the token. The file starts with `dry_run` set to `true` for a preview.

```sh
curl --fail-with-body --silent --show-error \
  -H "Authorization: Bearer $HUBUUM_TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary @observatory.import.json \
  "$HUBUUM_URL/api/v1/imports"
```

Set `TASK_ID` to the `id` in the response. Check the task until it finishes,
then inspect the [import results](https://hubuum.github.io/hubuum/v0.0.25/import_api/).

```sh
curl --fail-with-body --silent --show-error \
  -H "Authorization: Bearer $HUBUUM_TOKEN" \
  "$HUBUUM_URL/api/v1/imports/$TASK_ID"

curl --fail-with-body --silent --show-error \
  -H "Authorization: Bearer $HUBUUM_TOKEN" \
  "$HUBUUM_URL/api/v1/imports/$TASK_ID/results"
```

Once the preview reports `succeeded`, change `dry_run` to `false` and submit
the file again. Check the new task ID and wait for that import to succeed
before running the queries below. The import aborts on name collisions.

## Query from either end

To find the people connected to Antenna 07, ask for **Person** objects
within two links of that antenna. In this inventory the paths go through
Northstar Care and Fjord Mutual. The query returns Ingrid Moen and Olav Strand.

```sh
curl --fail-with-body --silent --show-error --get \
  -H "Authorization: Bearer $HUBUUM_TOKEN" \
  --data-urlencode "related.dish.class.name=Equipment" \
  --data-urlencode "related.dish.object.name=Antenna 07" \
  --data-urlencode "related.dish.depth__lte=2" \
  "$HUBUUM_URL/api/v1/classes/by-name/Person/objects"
```

Reverse the query to find both antennas connected to Ingrid.

```sh
curl --fail-with-body --silent --show-error --get \
  -H "Authorization: Bearer $HUBUUM_TOKEN" \
  --data-urlencode "related.manager.class.name=Person" \
  --data-urlencode "related.manager.object.name=Ingrid Moen" \
  --data-urlencode "related.manager.depth__lte=2" \
  "$HUBUUM_URL/api/v1/classes/by-name/Equipment/objects"
```

The [depth limit](https://hubuum.github.io/hubuum/v0.0.25/querying/#filtering-class-objects-by-related-targets)
allows any visible path of up to two links. In a larger inventory, other
paths could also match. To identify the repair contact specifically,
follow the contract whose coverage is **On-site repairs**.
