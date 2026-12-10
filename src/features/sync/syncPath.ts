import {isSupportedExtension} from "./editor/editor.types.ts";

const MAX_FILE_NAME_LENGTH = 200;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f]/;

export type SyncTarget = {
    fileName: string;
    path: string;
};

/**
 * Validates untrusted file name and extension and returns the file name (used as
 * commit message) and the URL-encoded repository path. Invalid input is rejected,
 * never silently corrected.
 */
export function buildSyncTarget(fileName: string, extension: string): SyncTarget {
    if (typeof fileName !== "string" || typeof extension !== "string") {
        throw new Error("Invalid file name or extension type");
    }

    const trimmed = fileName.trim();

    if (trimmed.length === 0) {
        throw new Error("File name must not be empty");
    }
    if (trimmed.length > MAX_FILE_NAME_LENGTH) {
        throw new Error(`File name must not exceed ${MAX_FILE_NAME_LENGTH} characters`);
    }
    if (trimmed.includes("/") || trimmed.includes("\\")) {
        throw new Error("File name must not contain path separators");
    }
    if (CONTROL_CHARACTERS.test(trimmed)) {
        throw new Error("File name must not contain control characters");
    }
    if (trimmed.startsWith(".")) {
        throw new Error("File name must not start with a dot");
    }
    if (trimmed.includes("..")) {
        throw new Error("File name must not contain '..'");
    }
    if (!isSupportedExtension(extension)) {
        throw new Error("Unsupported file extension");
    }

    // One path segment: a slash can never become a directory separator.
    return {fileName: trimmed, path: encodeURIComponent(`${trimmed}${extension}`)};
}
