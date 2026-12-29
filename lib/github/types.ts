export type GitHubRepository = { id: number; name: string; fullName: string; private: boolean; defaultBranch: string; updatedAt: string };
export type RepositoryFile = { path: string; type: "file" | "dir"; size?: number; sha?: string };
export type ProposedFileChange = { path: string; operation: "create" | "update" | "delete"; before?: string; after?: string };
export type ApprovedChangeSet = { repositoryId: number; baseBranch: string; workingBranch: string; changes: ProposedFileChange[]; approvedAt: string };

