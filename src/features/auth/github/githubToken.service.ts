import {GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET} from "../../../shared/constants/constants.ts";
import type {GithubTokenResponse} from "./githubAuth.types.ts";
import {GithubTokenError, parseGithubTokenResponse} from "./githubToken.utils.ts";

const GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token";

// Shared by the login code exchange and the refresh. Errors never contain response bodies.
export async function requestGithubToken(params: Record<string, string>): Promise<GithubTokenResponse> {
    let response: Response;

    try {
        response = await fetch(GITHUB_TOKEN_URL, {
            method: "POST",
            headers: {Accept: "application/json"},
            body: new URLSearchParams({
                client_id: GITHUB_CLIENT_ID,
                client_secret: GITHUB_CLIENT_SECRET,
                ...params,
            }),
        });
    } catch {
        throw new GithubTokenError("transient");
    }

    if (response.status >= 500) {
        throw new GithubTokenError("transient");
    }

    let json: unknown;

    try {
        json = await response.json();
    } catch {
        throw new GithubTokenError("invalid");
    }

    const tokenData = parseGithubTokenResponse(json);

    if (!response.ok) {
        throw new GithubTokenError("invalid");
    }

    return tokenData;
}
