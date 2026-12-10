// Pure logic only (relative type-only imports) so it can be checked outside the extension build.
import type {GithubSession, GithubTokenResponse} from "./githubAuth.types.ts";

export type GithubTokenErrorKind = "rejected" | "invalid" | "transient";

const TOKEN_ERROR_MESSAGES: Record<GithubTokenErrorKind, string> = {
    rejected: "GitHub rejected the token request",
    invalid: "GitHub returned an invalid token response",
    transient: "GitHub token endpoint is unavailable",
};

// Error codes meaning the refresh token itself is dead and the user must log in again.
const DEFINITIVE_REFRESH_REJECTIONS = new Set(["bad_refresh_token", "invalid_grant"]);

export class GithubTokenError extends Error {
    readonly kind: GithubTokenErrorKind;
    // GitHub's short error code (e.g. "bad_refresh_token"); never a response body.
    readonly code: string | null;

    constructor(kind: GithubTokenErrorKind, code: string | null = null) {
        super(TOKEN_ERROR_MESSAGES[kind]);
        this.name = "GithubTokenError";
        this.kind = kind;
        this.code = code;
    }
}

export function isDefinitiveRefreshRejection(error: unknown): boolean {
    return error instanceof GithubTokenError
        && error.kind === "rejected"
        && error.code !== null
        && DEFINITIVE_REFRESH_REJECTIONS.has(error.code);
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveNumberOrNull(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function nonEmptyStringOrNull(value: unknown): string | null {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function safeErrorCode(value: string): string | null {
    return /^[a-z_]{1,64}$/.test(value) ? value : null;
}

export function parseGithubTokenResponse(json: unknown): GithubTokenResponse {
    if (!isRecord(json)) {
        throw new GithubTokenError("invalid");
    }

    // GitHub answers HTTP 200 with {error, error_description} for many bad requests.
    if (typeof json.error === "string") {
        throw new GithubTokenError("rejected", safeErrorCode(json.error));
    }

    const accessToken = nonEmptyStringOrNull(json.access_token);

    if (!accessToken) {
        throw new GithubTokenError("invalid");
    }

    return {
        accessToken,
        expiresIn: positiveNumberOrNull(json.expires_in),
        refreshToken: nonEmptyStringOrNull(json.refresh_token),
        refreshTokenExpiresIn: positiveNumberOrNull(json.refresh_token_expires_in),
        scope: typeof json.scope === "string" ? json.scope : "",
        tokenType: typeof json.token_type === "string" ? json.token_type : "",
    };
}

// null means "does not expire".
export function computeExpiresAt(now: number, expiresInSeconds: number | null): number | null {
    return expiresInSeconds === null ? null : now + expiresInSeconds * 1000;
}

function isStillValid(expiresAt: number | null | undefined, now: number, bufferMs: number): boolean {
    // Missing/null/non-finite expiry = non-expiring (also covers NaN saved by older versions).
    if (typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) {
        return true;
    }

    return expiresAt > now + bufferMs;
}

export function isAccessTokenUsable(session: GithubSession, now: number, bufferMs: number): boolean {
    return session.accessToken.length > 0 && isStillValid(session.expiresAt, now, bufferMs);
}

export function canRefreshSession(session: GithubSession, now: number, bufferMs: number): boolean {
    return typeof session.refreshToken === "string"
        && session.refreshToken.length > 0
        && isStillValid(session.refreshTokenExpiresAt, now, bufferMs);
}
