import {ClientError} from "graphql-request";
import {getLeetCodeSession} from "@/features/auth/leetcode/leetcodeSession.storage.ts";
import {createLeetcodeGraphqlClient} from "@/infrastructure/leetcode/leetcodeApi.client.ts";
import type {AcceptedSubmission} from "./submission.types.ts";
import {
    getExtensionForLanguage,
    parseSubmissionDetails,
    parseSubmissionList,
    pickLatestAcceptedId,
} from "./submission.parsers.ts";

// Large enough that older failed attempts do not hide an accepted submission.
export const SUBMISSION_LIST_LIMIT = 50;
const REQUEST_TIMEOUT_MS = 10_000;

// All LeetCode GraphQL documents for submissions live here (the API is unofficial and may change).
const SUBMISSION_LIST_QUERY = `
    query submissionList($offset: Int!, $limit: Int!, $questionSlug: String!) {
        questionSubmissionList(offset: $offset, limit: $limit, questionSlug: $questionSlug) {
            submissions {
                id
                statusDisplay
                lang
            }
        }
    }
`;

const SUBMISSION_DETAILS_QUERY = `
    query submissionDetails($submissionId: Int!) {
        submissionDetails(submissionId: $submissionId) {
            code
            lang {
                name
            }
        }
    }
`;

async function requestLeetcode(
    sessionToken: string,
    document: string,
    variables: Record<string, string | number>,
): Promise<unknown> {
    try {
        return await createLeetcodeGraphqlClient(sessionToken).request<unknown>({
            document,
            variables,
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch (error) {
        // Never surface the raw error: it can embed the response body.
        if (error instanceof ClientError && (error.response.status === 401 || error.response.status === 403)) {
            throw new Error("LeetCode session expired. Reconnect LeetCode and try again", {cause: error});
        }
        throw new Error("Failed to load the submission from LeetCode", {cause: error});
    }
}

/** Fetches code and language of the user's newest Accepted submission for the given problem. */
export async function fetchLatestAcceptedSubmission(titleSlug: string): Promise<AcceptedSubmission> {
    const session = await getLeetCodeSession();

    if (!session) {
        throw new Error("User is not authenticated");
    }

    const listResponse = await requestLeetcode(session.sessionToken, SUBMISSION_LIST_QUERY, {
        offset: 0,
        limit: SUBMISSION_LIST_LIMIT,
        questionSlug: titleSlug,
    });
    const submissionId = pickLatestAcceptedId(parseSubmissionList(listResponse));

    const detailsResponse = await requestLeetcode(session.sessionToken, SUBMISSION_DETAILS_QUERY, {submissionId});
    const {code, language} = parseSubmissionDetails(detailsResponse);

    return {submissionId, code, extension: getExtensionForLanguage(language)};
}
