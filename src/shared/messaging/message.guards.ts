import type {BackgroundRequest} from "./message.types.ts";

// GitHub "owner/repo" format: letters, digits, "-", "_" and "." only.
const REPOSITORY_FULL_NAME_PATTERN = /^[\w.-]+\/[\w.-]+$/;

// LeetCode problem slug, e.g. "two-sum".
const TITLE_SLUG_PATTERN = /^[a-z0-9-]+$/;
const MAX_TITLE_SLUG_LENGTH = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0;
}

function isTitleSlug(value: unknown): value is string {
    return typeof value === "string" && value.length <= MAX_TITLE_SLUG_LENGTH && TITLE_SLUG_PATTERN.test(value);
}

/**
 * Validates an untrusted message at runtime and returns a freshly built, typed request.
 * Unknown types, missing or wrongly typed fields yield `null`. Extra fields are dropped.
 */
export function parseBackgroundRequest(value: unknown): BackgroundRequest | null {
    if (!isRecord(value)) {
        return null;
    }

    switch (value.type) {
        case "LOAD_AUTH_STATE":
        case "GITHUB_LOGIN":
        case "LEETCODE_LOGIN":
        case "LOGOUT":
        case "FETCH_GITHUB_REPOSITORIES":
        case "FETCH_LEETCODE_STATS":
            return {type: value.type};

        case "CREATE_GITHUB_REPOSITORY": {
            const data = value.data;

            if (!isRecord(data) || !isNonEmptyString(data.name) || typeof data.isPublic !== "boolean") {
                return null;
            }

            return {type: value.type, data: {name: data.name, isPublic: data.isPublic}};
        }

        case "FETCH_RECENT_SYNC": {
            const data = value.data;

            if (
                !isRecord(data) ||
                typeof data.repositoryFullName !== "string" ||
                !REPOSITORY_FULL_NAME_PATTERN.test(data.repositoryFullName)
            ) {
                return null;
            }

            return {type: value.type, data: {repositoryFullName: data.repositoryFullName}};
        }

        case "SYNC_WITH_GITHUB": {
            const data = value.data;

            if (!isRecord(data) || !isTitleSlug(data.titleSlug)) {
                return null;
            }

            // The file name is intentionally not accepted: the background derives it from LeetCode.
            return {type: value.type, data: {titleSlug: data.titleSlug}};
        }

        default:
            return null;
    }
}
