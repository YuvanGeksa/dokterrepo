import { test } from "node:test";
import assert from "node:assert/strict";
import { validBranchName, validRepositorySlug } from "../lib/github/validation";
import { writable } from "../lib/agent/changes";

test("repository slugs accept owner/repo and reject URL/path tricks", () => {
  assert.equal(validRepositorySlug("owner/repo-name"), true);
  assert.equal(validRepositorySlug("owner/repo.name"), true);
  for (const value of ["owner", "owner/repo/extra", "../repo", "owner/..", "owner/repo?x=1", "https://github.com/a/b"]) {
    assert.equal(validRepositorySlug(value), false, value);
  }
});

test("branch validator rejects malformed Git refs", () => {
  for (const value of ["", "-option", "/main", "main/", "main..test", "main//other", "main~1", "main?x", "main\\x", ".hidden", "main.lock"]) {
    assert.equal(validBranchName(value), false, value);
  }
  assert.equal(validBranchName("feature/dokter-repo"), true);
});

test("write path policy blocks traversal, absolute paths, credentials and workflow files", () => {
  for (const value of ["../outside", "/etc/passwd", "a\\b.ts", ".git/config", "src/../x.ts", ".env.local", "id_rsa", ".github/workflows/release.yml", "a\n.ts"]) {
    assert.equal(writable(value), false, value);
  }
  assert.equal(writable("src/feature.ts"), true);
});
