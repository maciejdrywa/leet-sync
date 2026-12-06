import type {BackgroundRequest} from "./message.types.ts";

// GitHub "owner/repo" format: letters, digits, "-", "_" and "." only.
const REPOSITORY_FULL_NAME_PATTERN = /^[\w.-]+\/[\w.-]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0;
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
        case "GET_LEETCODE_EDITOR_DATA":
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

            if (
                !isRecord(data) ||
                typeof data.content !== "string" ||
                !isNonEmptyString(data.fileName) ||
                !isNonEmptyString(data.extension)
            ) {
                return null;
            }

            return {
                type: value.type,
                data: {content: data.content, fileName: data.fileName, extension: data.extension},
            };
        }

        default:
            return null;
    }
}
