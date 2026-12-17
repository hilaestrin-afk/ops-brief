# Releases and how to check them

A release starts only when a version tag such as `v1.0.0` is pushed. Pushing
a tag is the maintainer's decision; nothing tags a release by itself.

## What a release makes

The [release workflow](../.github/workflows/release.yml) then:

1. Builds the Docker image from the tagged commit.
2. Pushes it to GitHub's container registry as
   `ghcr.io/hilaestrin-afk/ops-brief`, tagged with the version.
3. Adds an SBOM (the list of every library inside) and a build provenance
   record to the image.
4. Signs the image with Sigstore cosign, using GitHub's identity for the
   workflow, so there is no signing key to leak.
5. Records a GitHub build attestation for the image.
6. Creates a GitHub release with notes and the SBOM file attached.

The workflow's own permissions are only what those steps need.

## Check an image before you run it

Check the signature (needs [cosign](https://docs.sigstore.dev/cosign/system_config/installation/)):

```bash
cosign verify ghcr.io/hilaestrin-afk/ops-brief:1.0.0 \
  --certificate-identity-regexp '^https://github.com/hilaestrin-afk/ops-brief/\.github/workflows/release\.yml@refs/tags/v' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

Check the build attestation (needs the GitHub CLI):

```bash
gh attestation verify oci://ghcr.io/hilaestrin-afk/ops-brief:1.0.0 \
  --repo hilaestrin-afk/ops-brief
```

Read the SBOM: download `ops-brief-sbom.spdx.json` from the release page.

## First release, once

GitHub makes a new container package private. After the first release, the
maintainer sets the `ops-brief` package to public in the repository's
Packages settings, so others can pull it.

## OpenSSF Scorecard

The [Scorecard workflow](../.github/workflows/scorecard.yml) grades the
project's security habits (pinned actions, branch protection, signed
releases and more) on every push to `main` and weekly, and publishes the
score behind the badge in the README.
