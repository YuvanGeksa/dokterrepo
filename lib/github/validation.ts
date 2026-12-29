export function validRepositorySlug(value: string): boolean {
  const parts = value.split("/");
  return parts.length === 2 && parts.every((part) => /^[A-Za-z0-9_.-]+$/.test(part) && part !== "." && part !== "..");
}

/** Conservative Git branch-name validation (a subset of git check-ref-format). */
export function validBranchName(value: string): boolean {
  if (!value || value === "@" || value.length > 250 || value.startsWith("-") || value.startsWith("/") || value.endsWith("/") || value.endsWith(".")) return false;
  if (value.includes("..") || value.includes("@{") || value.includes("\\") || value.includes("//")) return false;
  if (/[\u0000-\u0020\u007f~^:?*\[\]]/.test(value)) return false;
  return value.split("/").every((part) => part.length > 0 && !part.startsWith(".") && !part.endsWith(".lock"));
}
