import "server-only";
import { ProviderError } from "@/lib/ai/providers/http";
import { gh } from "./client";

const PER_PAGE = 100;
const MAX_PAGES = 20;

type InstallationList = { total_count: number; installations: { id: number }[] };
type RepositoryList = { total_count: number; repositories: { full_name: string }[] };

function pageCount(total: unknown) {
  if (!Number.isSafeInteger(total) || (total as number) < 0) {
    throw new ProviderError("GitHub returned an invalid installation listing. Repository access was denied.", 503);
  }
  const pages = Math.max(1, Math.ceil((total as number) / PER_PAGE));
  if (pages > MAX_PAGES) {
    throw new ProviderError("The GitHub installation listing is too large to verify safely. Narrow the app installation to the repositories you need.", 503);
  }
  return pages;
}

/**
 * Verifies that the requested repo is included in an installation visible to
 * the authenticated GitHub App user token. Repository visibility alone is not
 * treated as authorization. Fail closed if pagination cannot be completed.
 */
export async function hasInstalledRepositoryAccess(token: string, repo: string): Promise<boolean> {
  const first = await gh(token, `/user/installations?per_page=${PER_PAGE}&page=1`) as InstallationList;
  if (!Array.isArray(first?.installations)) {
    throw new ProviderError("Could not verify GitHub App installations. Repository access was denied.", 503);
  }

  const installations = [...first.installations];
  const installationPages = pageCount(first.total_count);
  for (let page = 2; page <= installationPages; page++) {
    const next = await gh(token, `/user/installations?per_page=${PER_PAGE}&page=${page}`) as InstallationList;
    if (!Array.isArray(next?.installations)) {
      throw new ProviderError("Could not verify GitHub App installations. Repository access was denied.", 503);
    }
    installations.push(...next.installations);
  }

  const expected = repo.toLowerCase();
  for (const installation of installations) {
    if (!Number.isSafeInteger(installation?.id) || installation.id <= 0) {
      throw new ProviderError("GitHub returned an invalid installation identifier. Repository access was denied.", 503);
    }
    const path = `/user/installations/${installation.id}/repositories`;
    const firstPage = await gh(token, `${path}?per_page=${PER_PAGE}&page=1`) as RepositoryList;
    if (!Array.isArray(firstPage?.repositories)) {
      throw new ProviderError("Could not verify repositories in the GitHub App installation. Access was denied.", 503);
    }
    if (firstPage.repositories.some((item) => item.full_name?.toLowerCase() === expected)) return true;

    const pages = pageCount(firstPage.total_count);
    for (let page = 2; page <= pages; page++) {
      const next = await gh(token, `${path}?per_page=${PER_PAGE}&page=${page}`) as RepositoryList;
      if (!Array.isArray(next?.repositories)) {
        throw new ProviderError("Could not verify repositories in the GitHub App installation. Access was denied.", 503);
      }
      if (next.repositories.some((item) => item.full_name?.toLowerCase() === expected)) return true;
    }
  }
  return false;
}
