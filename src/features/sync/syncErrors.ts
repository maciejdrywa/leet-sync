import {GithubApiError} from "../../infrastructure/github/githubApi.client.ts";

export function isConflictError(error: unknown): boolean {
    return error instanceof GithubApiError && (error.status === 409 || error.status === 422);
}

/**
 * Translates GitHub API failures into short user-facing messages. Response bodies are
 * never forwarded; other errors are returned unchanged.
 */
export function toSyncError(error: unknown): Error {
    if (!(error instanceof GithubApiError)) {
        return error instanceof Error ? error : new Error("Failed to sync with GitHub");
    }

    switch (error.status) {
        case 401:
            return new Error("GitHub session expired. Reconnect GitHub and try again");
        case 403:
            return new Error(
                /rate limit/i.test(error.message)
                    ? "GitHub rate limit reached. Try again later"
                    : "Missing permission to write to the selected repository",
            );
        case 404:
            return new Error("Repository not found or no access to it");
        case 429:
            return new Error("GitHub rate limit reached. Try again later");
        case 409:
        case 422:
            return new Error("The file changed on GitHub during sync. Try again");
        default:
            return new Error("Failed to sync with GitHub");
    }
}
