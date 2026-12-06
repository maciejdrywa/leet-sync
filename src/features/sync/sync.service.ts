import {getValidGithubSession} from "@/features/auth/github/githubSession.service.ts";
import {getSelectedRepository} from "@/features/repositories/repositories.storage.ts";
import {GithubApiError, githubApiRequest} from "@/infrastructure/github/githubApi.client.ts";
import {buildSyncTarget} from "@/features/sync/syncPath.ts";
import {isConflictError, toSyncError} from "@/features/sync/syncErrors.ts";
import {fetchLatestAcceptedSubmission} from "@/features/sync/submission/submission.service.ts";

type GithubFile = {
    type: string;
    sha: string;
};

async function getFileSha(accessToken: string, requestUrl: string): Promise<string | null> {
    try {
        const response = await githubApiRequest<GithubFile>(requestUrl, accessToken);

        if (response.type !== "file" || !response.sha) {
            throw new Error("GitHub path does not point to a regular file");
        }

        return response.sha;
    } catch (error) {
        if (error instanceof GithubApiError && error.status === 404) {
            return null;
        }
        throw error;
    }
}

async function putFile(
    accessToken: string,
    requestUrl: string,
    commitMessage: string,
    encodedContent: string,
    sha: string | null,
): Promise<void> {
    await githubApiRequest(requestUrl, accessToken, {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
            message: commitMessage,
            content: encodedContent,
            ...(sha && {sha})
        })
    });
}

/** Writes the file; on a stale SHA (409/422) re-reads the SHA and retries exactly once. */
async function putFileWithRetry(
    accessToken: string,
    requestUrl: string,
    commitMessage: string,
    encodedContent: string,
): Promise<void> {
    const sha = await getFileSha(accessToken, requestUrl);

    try {
        await putFile(accessToken, requestUrl, commitMessage, encodedContent, sha);
    } catch (error) {
        if (!isConflictError(error)) {
            throw error;
        }

        const freshSha = await getFileSha(accessToken, requestUrl);
        await putFile(accessToken, requestUrl, commitMessage, encodedContent, freshSha);
    }
}

/**
 * Fetches the latest accepted submission of the problem and writes it to GitHub.
 * Shared entry point for manual (and future automatic) sync.
 */
export async function syncAcceptedSubmission(titleSlug: string, fileName: string): Promise<void> {
    const {code, extension} = await fetchLatestAcceptedSubmission(titleSlug);

    await syncWithGithub(code, fileName, extension);
}

export async function syncWithGithub(content: string, rawFileName: string, extension: string): Promise<void> {
    // Validate untrusted input before any network or storage access.
    const {fileName, path} = buildSyncTarget(rawFileName, extension);

    const session = await getValidGithubSession();

    if (!session) {
        throw new Error("User is not authenticated");
    }

    const selectedRepository = await getSelectedRepository();

    if (!selectedRepository) {
        throw new Error("No selected repository");
    }

    const repositoryPath = selectedRepository.fullName.split("/").map(encodeURIComponent).join("/");
    const requestUrl = `/repos/${repositoryPath}/contents/${path}`;

    const bytes = new TextEncoder().encode(content);
    const encodedContent = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""));
    const commitMessage = fileName;

    try {
        await putFileWithRetry(session.accessToken, requestUrl, commitMessage, encodedContent);
    } catch (error) {
        throw toSyncError(error);
    }
}
