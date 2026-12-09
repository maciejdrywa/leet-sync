import {getLeetCodeSession} from "@/features/auth/leetcode/leetcodeSession.storage.ts";
import {requestLeetcode} from "@/features/sync/submission/submission.service.ts";
import {parseProblemStatus} from "./problem.parsers.ts";
import type {ProblemStatus} from "./problem.types.ts";

// LeetCode GraphQL document for the problem status (the API is unofficial and may change).
const PROBLEM_STATUS_QUERY = `
    query problemStatus($titleSlug: String!) {
        question(titleSlug: $titleSlug) {
            questionFrontendId
            title
            status
        }
    }
`;

/** Loads the problem title, number and whether the signed-in user has solved it. */
export async function fetchProblemStatus(titleSlug: string): Promise<ProblemStatus> {
    const session = await getLeetCodeSession();

    if (!session) {
        throw new Error("User is not authenticated");
    }

    const response = await requestLeetcode(session.sessionToken, PROBLEM_STATUS_QUERY, {titleSlug});

    return parseProblemStatus(response);
}
