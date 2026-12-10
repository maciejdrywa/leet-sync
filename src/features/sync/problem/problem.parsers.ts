import type {ProblemStatus} from "./problem.types.ts";

// `question.status` value LeetCode reports for a problem the user has solved.
const SOLVED_STATUS = "ac";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0;
}

export function parseProblemStatus(response: unknown): ProblemStatus {
    const question = isRecord(response) ? response.question : null;

    if (!isRecord(question) || !isNonEmptyString(question.questionFrontendId) || !isNonEmptyString(question.title)) {
        throw new Error("Unexpected response while loading the LeetCode problem");
    }

    return {
        solved: question.status === SOLVED_STATUS,
        frontendId: question.questionFrontendId.trim(),
        title: question.title.trim(),
    };
}
