# GitHub Actions and SHA-256 repositories

TELEPORA uses Git repositories with SHA-256 object identifiers. Older checkout actions may initialize a SHA-1 repository on the runner and then fail during fetch with an object-format mismatch.

## Checkout policy

- Use the repository's pinned actions/checkout v7 revision for workflows that clone this repository.
- Avoid hard-coded commit IDs as ref values when a branch ref is available.
- Pull-request validation checks out the PR head branch, while push validation checks out the triggering branch.
- Keep Node.js test jobs on supported runtime versions (20 and 22), matching the application's declared runtime baseline.

## Validation

The TELEPORA CI workflow runs the Node API test suite. The Node.js Compatibility workflow runs the same suite on supported Node versions. Prototype checks validates JavaScript syntax, the web manifest and patch whitespace.

Deployment workflows still require their own deployment credentials, configuration and release-specific checks; a successful test workflow does not imply a successful production deployment.