import {
    SUBMISSION_LANGUAGE_EXTENSIONS,
    type SubmissionDetails,
    type SubmissionSummary,
} from "./submission.types.ts";

export const ACCEPTED_STATUS = "Accepted";

/** The problem has no Accepted submission, i.e. the user has not solved it. */
export class NoAcceptedSubmissionError extends Error {
    constructor() {
        super("No accepted submission found for this problem");
        this.name = "NoAcceptedSubmissionError";
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

// LeetCode may expose ids as numbers or numeric strings; normalise to a safe integer.
function parseSubmissionId(value: unknown): number | null {
    const id = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;

    return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function parseSubmissionList(response: unknown): SubmissionSummary[] {
    const list = isRecord(response) ? response.questionSubmissionList : null;
    const submissions = isRecord(list) ? list.submissions : null;

    if (!Array.isArray(submissions)) {
        throw new Error("Unexpected response while loading LeetCode submissions");
    }

    const result: SubmissionSummary[] = [];

    for (const item of submissions) {
        if (!isRecord(item)) {
            continue;
        }

        const id = parseSubmissionId(item.id);

        if (id !== null && typeof item.statusDisplay === "string") {
            result.push({id, statusDisplay: item.statusDisplay});
        }
    }

    return result;
}

/** Picks the newest accepted submission (ids grow monotonically) or throws when there is none. */
export function pickLatestAcceptedId(submissions: readonly SubmissionSummary[]): number {
    const acceptedIds = submissions
        .filter(submission => submission.statusDisplay === ACCEPTED_STATUS)
        .map(submission => submission.id);

    if (acceptedIds.length === 0) {
        throw new NoAcceptedSubmissionError();
    }

    return Math.max(...acceptedIds);
}

// `lang` is an object ({name, verboseName}) in the live schema as far as known; a plain string is tolerated.
function parseLanguageSlug(lang: unknown): string | null {
    const slug = isRecord(lang) ? lang.name : lang;

    return typeof slug === "string" && slug.length > 0 ? slug : null;
}

export function parseSubmissionDetails(response: unknown): SubmissionDetails {
    const details = isRecord(response) ? response.submissionDetails : null;

    if (!isRecord(details)) {
        throw new Error("Unexpected response while loading LeetCode submission details");
    }

    const language = parseLanguageSlug(details.lang);

    if (typeof details.code !== "string" || details.code.trim().length === 0 || language === null) {
        throw new Error("Unexpected response while loading LeetCode submission details");
    }

    return {code: details.code, language};
}

export function getExtensionForLanguage(language: string): string {
    const key = language.toLowerCase();

    // hasOwn guards against inherited keys such as "constructor".
    if (!Object.hasOwn(SUBMISSION_LANGUAGE_EXTENSIONS, key)) {
        throw new Error(`Unsupported LeetCode language: ${language.slice(0, 40)}`);
    }

    return SUBMISSION_LANGUAGE_EXTENSIONS[key];
}
