# Releasing @netshlabs/bloodstream

CI runs on pull requests and pushes to `main`. It checks the native kernel, Wasm API, and TypeScript declarations, then tests an offline install of the tarball. The `npm-package` artifact contains the tested archive.

## First publication

If the package does not exist yet, use an npm account with permission to publish public packages in [@netshlabs](https://www.npmjs.com/settings/netshlabs/packages). From the reviewed commit on `main`, run the following commands with the [build toolchain](../README.md#building-and-benchmarking) installed.

```sh
npm ci
npm run blood -- lint
npm test
npm run test:package
npm publish ./netshlabs-bloodstream-0.1.0.tgz --access public --dry-run
```

Check the archive contents and version. When ready to make the first version public, sign in with `npm login` and run `npm publish ./netshlabs-bloodstream-0.1.0.tgz --access public`. Tag that commit `v0.1.0`. Publishing a GitHub Release triggers another npm publish, so skip that step for a version already published manually.

## Subsequent releases

1. Update the version in `package.json` and `package-lock.json` together, for example with `npm version patch --no-git-tag-version`. Merge the reviewed changes into `main` after CI passes.
2. Before the first automated release, configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) in the package settings. Select GitHub Actions, owner `netshlabs`, repository `bloodstream`, workflow filename `publish.yml`, and leave the environment blank. Enable direct `npm publish`. Complete the first automated publication within two days of setup. No npm token is needed in GitHub.
3. Publish a stable GitHub Release from the reviewed commit with a tag matching the package version, for example `v0.1.1`. Drafts, prereleases and tag pushes alone do not publish to npm.
4. Verify the version with `npm view @netshlabs/bloodstream version` and check the README on npm.

The release workflow reruns CI at the release tag. Only the publish job can request an OIDC token. It verifies the archived package name and version and publishes that same tarball with provenance.
