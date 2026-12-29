import { test } from "node:test";
import assert from "node:assert/strict";
import { hasInstalledRepositoryAccess } from "../lib/github/access";

const originalFetch = globalThis.fetch;

test("repository authorization checks installation repository membership, including later pages", async () => {
  const calls: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    // Compare the real query param: the substring "page=1" also occurs inside "per_page=100".
    const page = new URL(url).searchParams.get("page");
    if (url.includes("/user/installations?")) {
      return Response.json({ total_count: 1, installations: [{ id: 42 }] });
    }
    if (url.includes("/user/installations/42/repositories?") && page === "1") {
      return Response.json({ total_count: 101, repositories: Array.from({ length: 100 }, (_, i) => ({ full_name: `owner/repo-${i}` })) });
    }
    if (url.includes("/user/installations/42/repositories?") && page === "2") {
      return Response.json({ total_count: 101, repositories: [{ full_name: "Owner/Private-Project" }] });
    }
    throw new Error(`Unexpected GitHub endpoint ${url}`);
  };
  try {
    assert.equal(await hasInstalledRepositoryAccess("token", "owner/private-project"), true);
    assert.equal(calls.length, 3);
    assert.ok(calls[2].includes("page=2"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("public/readable repositories outside all listed app installations are denied", async () => {
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes("/user/installations?")) return Response.json({ total_count: 1, installations: [{ id: 7 }] });
    if (url.includes("/user/installations/7/repositories?")) return Response.json({ total_count: 1, repositories: [{ full_name: "someone/other-repo" }] });
    throw new Error(`Unexpected GitHub endpoint ${url}`);
  };
  try {
    assert.equal(await hasInstalledRepositoryAccess("token", "public/repo"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
