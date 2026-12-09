import {getGithubSession, removeGithubSession} from "./github/githubSesion.storage.ts";
import {getLeetCodeSession, removeLeetCodeSession} from "./leetcode/leetcodeSession.storage.ts";
import type {AuthState} from "./auth.types.ts";
import type {GithubSession} from "./github/githubAuth.types.ts";
import {getValidGithubSession} from "./github/githubSession.service.ts";

export async function logoutAll(): Promise<void> {
    await removeGithubSession();
    await removeLeetCodeSession();
}


export async function loadSavedAuthState(): Promise<AuthState> {
    const github = await loadGithubSessionForState();
    const leetcode = await getLeetCodeSession();

    return {
        github: github,
        leetcode: leetcode,
    }
}

// A transient refresh failure must not look like a logout: the popup clears the selected
// repository when GitHub is disconnected. Fall back to the stored session; the next real
// API call retries the refresh and reports its own error.
async function loadGithubSessionForState(): Promise<GithubSession | null> {
    try {
        return await getValidGithubSession();
    } catch {
        return await getGithubSession();
    }
}
