import type {GithubSession, GithubTokenResponse, GithubUser} from "./githubAuth.types.ts";
import {getGithubSession, saveGithubSession} from "./githubSesion.storage.ts";
import {requestGithubToken} from "./githubToken.service.ts";
import {disconnectGithub} from "../disconnect.service.ts";
import {
    canRefreshSession,
    computeExpiresAt,
    GithubTokenError,
    isAccessTokenUsable,
    isDefinitiveRefreshRejection,
} from "./githubToken.utils.ts";

const EXPIRATION_BUFFER_MS = 60_000;
const REFRESH_LOCK_NAME = "leetsync-github-token-refresh";

// Dedupes concurrent callers inside one worker lifetime. It is lost when the worker is
// suspended, which is why the refresh itself re-reads storage and uses a Web Lock.
let refreshInFlight: Promise<GithubSession | null> | null = null;

export function buildGithubSession(tokenData: GithubTokenResponse, userData: GithubUser): GithubSession {
    const now = Date.now();

    return {
        accessToken: tokenData.accessToken,
        expiresAt: computeExpiresAt(now, tokenData.expiresIn),
        refreshToken: tokenData.refreshToken,
        refreshTokenExpiresAt: computeExpiresAt(now, tokenData.refreshTokenExpiresIn),
        scope: tokenData.scope,
        tokenType: tokenData.tokenType,

        user: userData
    }
}


export async function getValidGithubSession(): Promise<GithubSession | null> {
    const currentSession = await getGithubSession();

    if (!currentSession) {
        return null;
    }

    const now = Date.now();

    if (isAccessTokenUsable(currentSession, now, EXPIRATION_BUFFER_MS)) {
        return currentSession;
    }

    if (!canRefreshSession(currentSession, now, EXPIRATION_BUFFER_MS)) {
        await disconnectGithub();
        return null;
    }

    refreshInFlight ??= runExclusiveRefresh().finally(() => {
        refreshInFlight = null;
    });

    return refreshInFlight;
}

// The Web Lock also serializes popup/worker contexts, not only callers of this module.
async function runExclusiveRefresh(): Promise<GithubSession | null> {
    if (typeof navigator !== "undefined" && navigator.locks) {
        return navigator.locks.request(REFRESH_LOCK_NAME, refreshStoredSession);
    }

    return refreshStoredSession();
}

async function refreshStoredSession(): Promise<GithubSession | null> {
    // Re-read: another context (or this worker before a restart) may already have refreshed.
    const storedSession = await getGithubSession();

    if (!storedSession) {
        return null;
    }

    const now = Date.now();

    if (isAccessTokenUsable(storedSession, now, EXPIRATION_BUFFER_MS)) {
        return storedSession;
    }

    if (!storedSession.refreshToken || !canRefreshSession(storedSession, now, EXPIRATION_BUFFER_MS)) {
        return null;
    }

    let tokenData: GithubTokenResponse;

    try {
        tokenData = await requestGithubToken({
            grant_type: "refresh_token",
            refresh_token: storedSession.refreshToken,
        });
    } catch (error) {
        if (isDefinitiveRefreshRejection(error)) {
            await disconnectGithub();

            return null;
        }

        // Transient or malformed response: keep the session so a later call can retry.
        throw error instanceof GithubTokenError ? error : new Error("Failed to refresh GitHub session");
    }

    // A logout (or a new login) may have happened while GitHub was answering: do not undo it.
    const latestSession = await getGithubSession();

    if (latestSession?.refreshToken !== storedSession.refreshToken) {
        return latestSession;
    }

    // Refresh tokens are single use: persist the new pair before doing anything else.
    // The GitHub user does not change on refresh, so the stored one is reused.
    const refreshedSession = buildGithubSession(tokenData, storedSession.user);

    await saveGithubSession(refreshedSession);

    return refreshedSession;
}
