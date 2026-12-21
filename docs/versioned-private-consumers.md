# Using dev-scripts from a private workspace

Keep the two Git repositories side by side. For example, use
`~/code/dev-scripts` and `~/code/private-scripts`. Each owns its workspace,
dependencies and lockfile. Only the private checkout needs configuration.

## Link local source

In `private-scripts/pnpm-workspace.yaml`, resolve shared dependencies relative
to the private workspace root. This lets all private packages use the same
checkout without editing each manifest when the public checkout moves.

```yaml
packages:
  - "packages/*"

overrides:
  "@daniel-price/util": "link:../dev-scripts/packages/util"
  "@daniel-price/aws": "link:../dev-scripts/packages/aws"
  "@daniel-price/scripts": "link:../dev-scripts/packages/scripts"
```

Declare each dependency where it is imported. For example, in
`private-scripts/packages/private-scripts/package.json` use the following
if the other private package is named `@example/private-util`.

```json
{
  "name": "@example/private-scripts",
  "private": true,
  "dependencies": {
    "@example/private-util": "workspace:*",
    "@daniel-price/util": "0.0.1",
    "@daniel-price/aws": "0.0.1"
  }
}
```

The overrides replace the shared package versions with local links at install
time. They also handle existing `workspace:*` references to these shared packages.
Private packages still resolve each other through their own workspace.

From the directory containing both checkouts, install dependencies for each.

```sh
(cd dev-scripts && mise install && pnpm install --frozen-lockfile)
(cd private-scripts && pnpm install)
```

Commit the resulting private lockfile in the private repository. Bun reads
the linked TypeScript directly on each run. Restart long-running scripts to
pick up edits. Reinstall in the relevant checkout when dependencies change.

## CI with local links

Check out both repositories into sibling directories, naming the public one
`dev-scripts`. Pin the public checkout to a reviewed commit SHA because the
private lockfile records link paths only. Install the toolchain and run
`pnpm install --frozen-lockfile` in each checkout, public first. Run the private
tests from the private workspace. This setup needs no package publishing.

## Optional registry releases

To install without a sibling checkout, publish the shared packages first.
Remove the local overrides, specify published versions for all shared
dependencies and regenerate the private lockfile. Keep `workspace:*` for
dependencies between private packages.

Public packages declare their internal dependencies with `workspace:*`.
pnpm resolves those as symlinks while developing this repository and converts
them to real version numbers when packaging or publishing.

Install and test the public checkout:

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm check-types
pnpm --filter @daniel-price/util pack --dry-run
```

Before publishing any package:

1. Audit its source and the pack preview for internal data, credentials and
   files that shouldn't leave your machine.
2. Packages use the **`@daniel-price`** namespace on GitHub Packages,
   associated with the personal GitHub account that owns this repository.
   This does not claim an npmjs.org namespace.
3. Update package versions and dependency ranges together, and regenerate
   the public lockfile with pnpm 10.
4. Publish packages in dependency order (util, aws, scripts) using a
   GitHub personal access token (classic) with `write:packages` permission.
   For example, `pnpm --filter @daniel-price/util publish --no-git-checks`
   after performing the release review and version commit. Do **not** put the
   token in Git. Package visibility is administered in GitHub's package settings.
   Consider publishing as private until source auditing is complete.

GitHub Packages requires authentication for **installing public as well as
private packages**. Give consumers a classic PAT with `read:packages` and
configure it in their user-level `~/.npmrc` or CI secrets, never in Git:

```ini
@daniel-price:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_PACKAGES_TOKEN}
```

Alternatively, configure the auth token in `~/.npmrc` directly and keep
only the scope registry line in the repository. Private CI needs access to
this GitHub package owner and a securely injected token.

The current packages expose TypeScript files directly via `module: "index.ts"`.
Published packages therefore target **Bun/TypeScript-aware consumers**, not
plain Node.js without a TypeScript loader/build. Compiled JS and declaration
files would be a separate release-format change.
