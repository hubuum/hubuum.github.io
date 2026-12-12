# External authentication

Hubuum Server handles sign-in with an external identity provider. The web frontend,
CLI and SDKs discover the methods the server offers. You authenticate in the browser,
approve the requesting client in Hubuum, and return to that client with a Hubuum
session. The server handles callbacks and keeps the provider credentials. Local
passwords, LDAP and personal access tokens (PATs) remain available.

Start with the [compatible versions and upgrade order](#compatible-versions-and-upgrade-order).
For an existing installation, keep a local administrator signed in until you
have tested both the new login method and your recovery procedure.

## Sign in or integrate a client

| Task | Product guide |
| --- | --- |
| Sign in on the web and return to your workspace | [Browser login and approvals][browser] |
| Sign in from the CLI, including a terminal on another machine | [CLI browser and remote-device login][cli-login] |
| Integrate a Rust client | [Async and blocking interactions, session persistence and approval][rust-guide] |
| Integrate a Python client | [Sync and async interactions, session persistence and approval][python-guide] |

For a terminal on another machine, run `hubuum-cli auth methods` with your
configured server. Copy the provider UUID and run the following command,
replacing `PROVIDER_UUID` with that value.

```sh
hubuum-cli --auth-provider PROVIDER_UUID --no-browser whoami
```

Open the verification address on a trusted device, enter the displayed code,
and check the requesting client and account before approving. The terminal
prints the signed-in identity. For unattended jobs, use a protected token file.
Password prompts require a terminal.

## Choose a provider

| Provider | Qualified behavior |
| --- | --- |
| Keycloak OIDC | Hubuum validates the realm issuer and subject. Group claims can come from the signed ID token or subject-matched UserInfo. Keycloak can supply fresh authentication for a privileged operation. [Keycloak setup][keycloak] |
| GitHub.com OAuth App | Public identity is sufficient for CLI and web sign-in. Hubuum uses the stable numeric GitHub ID and local memberships. GitHub OAuth cannot supply fresh credential approval. Hubuum invalidates its own session on logout. Upstream token revocation is best effort. [GitHub setup and limits][oauth] |
| Generic OAuth | The administrator defines how to read a stable subject from one authenticated JSON user endpoint. Qualification covered a synthetic provider. Check a specific provider’s endpoint, subject type and capabilities before adoption. [JSON profile requirements][json-profile] |
| Brokered identity | If a user signs in to Keycloak through an upstream provider, Hubuum trusts the Keycloak realm. Direct Google and Apple integrations have separate qualification work. [Google tracking][google] · [Apple tracking][apple] |

## Configure access and recover service

Configure the [deployment settings][deployment] on all replicas. Register the
provider callback on the server's public origin. For the web frontend, register
the exact return URL on the console origin ending in
`/_hubuum-bff/auth/interactions/return`. These URLs serve different clients.
Keep sessions in a private Valkey store. [Browser configuration][browser-config]

Keep a password-capable local recovery administrator. To add or change a provider
at runtime, create a candidate and supply its secret through the write-only field
or a deployment-managed secret reference. Assigning a reference requires the
local administrator's current password. A connectivity check alone cannot
verify a user's identity or groups. Complete an actual test sign-in to preview
the proposed result. The preview leaves users, memberships and sessions untouched.
The local administrator then uses the verification receipt and a fresh approval
to activate that exact revision. Replicas apply the change without a restart,
subject to deployment locks. [Server setup][candidate] · [Web administration][web-admin] · [CLI administration][cli-admin]

Admission controls who may sign in. Access comes from Hubuum group memberships.
Administrators can grant local memberships manually. With synchronization enabled,
explicit mappings turn complete provider claims into groups scoped to that provider.
When a claim disappears from a complete set, Hubuum removes only that provider's grant.
Manual grants and grants from other sources survive. Group reads show effective
membership and omit the per-source history. Direct mappings into existing local
groups and automatic account linking by email are deferred. [Identity and membership policy][membership]

A required claim that is missing or incomplete invalidates cached provider authority.
During a temporary outage, an existing session can use its last verified membership
only within the configured maximum stale interval. Rotating a Hubuum token does
not extend that interval. A Treetop outage can also block privileged access and new
logins. Restore connectivity or follow the offline local-administrator recovery
procedure. [Freshness policy][freshness] · [Offline recovery][recovery]

## Compatible versions and upgrade order

These versions use the [server v0.0.25 API][openapi]. The frontend and
server have independent version numbers. Frontend v0.0.25 targets the older
server v0.0.22.

| Component | Release | Installation or verification |
| --- | --- | --- |
| Server | [v0.0.25][server-release] | [Build metadata][metadata] and [image attestation][attestation] |
| Rust SDK | [v0.22.0][rust-release] | [hubuum_client 0.22.0][rust-package] |
| Python SDK | [v0.0.16][python-release] | [hubuum-client 0.0.16][python-package] |
| CLI | [v0.0.24][cli-release] | [Platform archives and checksums][cli-install] |
| Web frontend | [v0.0.26][web-release] | [Compose quickstart][web-install] and [Helm chart][helm] |

1. Upgrade the server first. Stop all API and worker replicas. Back up the
   database and private configuration, including the encryption key. Apply
   the offline migrations and reconcile grants before restarting matching
   binaries. The upgrade from server v0.0.24 adds
   `2026-12-06-000001_external_authentication`. Restore the pre-upgrade
   snapshot and matching configuration before downgrading. [Server upgrade notes][upgrade]
2. Upgrade the SDKs used by your applications. Replace direct authentication
   configuration writes with candidate verification and activation. External
   storage adapter authors must upgrade all ten storage SDK crates together
   to 0.11.0. [Storage adapter upgrade][storage]
3. Install the CLI and frontend. CLI v0.0.24 uses Rust client 0.22.0. Begin
   new browser interactions and check provider availability on each replica.
   Verify local recovery before granting access. [Release evidence][promotion]

## Qualification scope

The [automated matrix][matrix] covered 255 checks across 16 product and
provider combinations. The later [live GitHub.com sign-ins][acceptance]
used the CLI and web builds identified in that record. Release checks with
synthetic OAuth exercise the protocol without using a personal GitHub account.

[acceptance]: https://github.com/hubuum/hubuum/issues/581#issuecomment-7063706082
[promotion]: https://github.com/hubuum/hubuum/issues/582
[browser]: https://github.com/hubuum/hubuum-frontend/blob/v0.0.26/docs/session-security.md#project-login-and-approval-interface
[cli-login]: https://github.com/hubuum/hubuum-cli/blob/v0.0.24/docs/authentication.md#authentication-project-candidate
[rust-guide]: https://github.com/hubuum/hubuum-client-rust/blob/653177c7a1588e4ee508fa72a9b0156060a011f5/docs/external-authentication.md
[python-guide]: https://github.com/hubuum/hubuum-client-python/blob/7832b1f414043ff6d8dc58eb01fc1f866858a9b4/docs/authentication.md
[keycloak]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/authentication/keycloak.md
[oauth]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/authentication/oauth.md#githubcom
[json-profile]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/authentication/oauth.md#bounded-json-user-profiles
[google]: https://github.com/hubuum/hubuum/issues/579
[apple]: https://github.com/hubuum/hubuum/issues/580
[candidate]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/security_candidates.md#create-verify-and-activate
[web-admin]: https://github.com/hubuum/hubuum-frontend/blob/v0.0.26/docs/session-security.md#runtime-security-administration
[cli-admin]: https://github.com/hubuum/hubuum-cli/blob/v0.0.24/docs/authentication.md#runtime-setup-for-ldap-oidc-and-oauth
[membership]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/authentication/contract.md#choose-who-manages-groups
[freshness]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/authentication/keycloak.md#freshness-refresh-and-logout
[recovery]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/security_candidates.md#upgrade-and-recovery
[matrix]: https://github.com/hubuum/hubuum/blob/ccfa220cd8f69e74d4c705273c1b86098e2d79e7/docs/authentication/ecosystem_qualification.md#recorded-automated-matrix
[upgrade]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/security_candidates.md#upgrade-and-recovery
[storage]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/storage_adapter_sdk.md#upgrading-from-07-to-011
[server-release]: https://github.com/hubuum/hubuum/releases/tag/v0.0.25
[openapi]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/openapi.json
[deployment]: https://github.com/hubuum/hubuum/blob/ccf4f8456f24f6136286e82cda30fddfa3981a5a/docs/authentication/index.md#configure-the-deployment
[metadata]: https://github.com/hubuum/hubuum/releases/download/v0.0.25/release-build-metadata.json
[attestation]: https://github.com/hubuum/hubuum/releases/download/v0.0.25/release-manifest.provenance.sigstore.json
[rust-release]: https://github.com/hubuum/hubuum-client-rust/releases/tag/v0.22.0
[python-release]: https://github.com/hubuum/hubuum-client-python/releases/tag/v0.0.16
[rust-package]: https://crates.io/crates/hubuum_client/0.22.0
[python-package]: https://pypi.org/project/hubuum-client/0.0.16/
[cli-release]: https://github.com/hubuum/hubuum-cli/releases/tag/v0.0.24
[web-release]: https://github.com/hubuum/hubuum-frontend/releases/tag/v0.0.26
[cli-install]: https://github.com/hubuum/hubuum-cli/blob/v0.0.24/README.md#release-binaries
[web-install]: https://github.com/hubuum/hubuum-frontend/blob/v0.0.26/docs/quickstart-compose.md
[helm]: https://github.com/hubuum/hubuum-frontend/blob/v0.0.26/docs/deployment.md#container-and-helm-publishing
[browser-config]: https://github.com/hubuum/hubuum-frontend/blob/v0.0.26/docs/session-security.md#project-6-browser-authentication
