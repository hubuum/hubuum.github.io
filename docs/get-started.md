---
title: Get started
section: Documentation
heading: Get
emphasis: started
anchor: choose-your-starting-point
plate: observatory-rim
---

Antenna 07 needs a repair. Who can approve it? [Follow the observatory example](observatory.md)
to find the right contract and its manager, then see what the maintenance team receives.
You can [explore the inventory in your browser](demo.md?object=antenna&period=2)
or [load the same records into a test server](observatory.md#load-the-example).

## Choose a guide

| Your goal | Start here | Then explore |
| --- | --- | --- |
| Model an inventory | [Classes and objects](observatory.md#classes-and-objects) | [Server concepts and permissions](https://hubuum.github.io/hubuum/v0.0.25/concepts/) |
| Find related records | [Follow the contracts](observatory.md#follow-the-contracts) | [Relation endpoints](https://hubuum.github.io/hubuum/v0.0.25/relationship_endpoints/) |
| Query across several links | [Query from either end](observatory.md#query-from-either-end) | [Relationship filters](https://hubuum.github.io/hubuum/v0.0.25/querying/#filtering-class-objects-by-related-targets) |
| Send an event to a team | [Simulate a repair](observatory.md#send-a-repair-dispatch) | [Server events](https://hubuum.github.io/hubuum/v0.0.25/events/) |
| Evaluate a complete installation | [Run your first server](https://hubuum.github.io/hubuum/v0.0.25/getting-started/first-server/) | [Frontend Compose quick start](https://hubuum.github.io/hubuum-frontend/v0.0.26/quickstart-compose/) |
| Run and recover a service | [Server administration](https://hubuum.github.io/hubuum/v0.0.25/administration/) | Monitoring, identity, backups and upgrades |
| Set up Keycloak or GitHub sign-in | [External authentication](external-authentication.md) | Compatible releases, login guides and recovery |
| Work from a terminal | [Install and connect](https://hubuum.github.io/hubuum-cli/v0.0.24/getting-started/) | Search, output pipelines and extensions |
| Build a Rust integration | [Rust installation](https://hubuum.github.io/hubuum-client-rust/v0.22.0/getting-started/) | Client setup, queries and API reference |
| Build Python automation | [Python installation](https://hubuum.github.io/hubuum-client-python/v0.0.16/) | Synchronous and asynchronous APIs, credentials and tasks |
| Contribute a change | [Community and contributing](community.md) | The contributor guide in the affected repository |

## Start with a server

The frontend, CLI and libraries all connect to a Hubuum server. For production,
deploy the server with PostgreSQL. Configure an administrator and access
permissions, then connect the interface that suits your workflow.

The frontend needs its own server and session storage. Follow the
[frontend deployment guide](https://hubuum.github.io/hubuum-frontend/v0.0.26/quickstart-compose/)
to run it alongside your API.

## Keep versions explicit

The server and its clients have independent release numbers. Check the
compatibility record for each release you deploy, including any credential
approval or backup format requirements. Share the exact `/vX.Y.Z/` URL for
a release. Use `main` for unreleased behaviour.
