import type {BackgroundRequest, BackgroundResponse} from "../shared/messaging/message.types.ts";
import {authHandler} from "./handlers/authHandler.ts";
import {githubHandler} from "./handlers/githubHandler.ts";
import {leetcodeHandler} from "@/background/handlers/leetcodeHandler.ts";
import {saveLeetCodeSession} from "@/features/auth/leetcode/leetcodeSession.storage.ts";
import {getUserStatus} from "@/features/auth/leetcode/leetcodeUser.service.ts";
import {disconnectLeetCode} from "@/features/auth/disconnect.service.ts";
import {parseBackgroundRequest} from "@/shared/messaging/message.guards.ts";
import {getSenderContext, isRequestAllowed, isTitleSlugFromSenderTab} from "./messaging/senderPolicy.ts";


chrome.runtime.onInstalled.addListener(() => {
    console.log("leet-sync bg-worker was installed");
})


let leetcodeSessionUpdate: Promise<void> = Promise.resolve();

chrome.cookies.onChanged.addListener(({cookie, removed, cause}) => {
    const domain = cookie.domain.replace(/^\./, "");

    if (cookie.name !== "LEETCODE_SESSION" || domain !== "leetcode.com") {
        return;
    }

    if (removed && cause === "overwrite") {
        return;
    }

    leetcodeSessionUpdate = leetcodeSessionUpdate
        .then(async () => {
            if (removed || !cookie.value) {
                await disconnectLeetCode();
                return;
            }

            const user = await getUserStatus(cookie.value);

            await saveLeetCodeSession({
                sessionToken: cookie.value,
                refreshedAt: Date.now(),
                user,
            });
        })
        .catch(error => {
            console.error(
                "Failed to update LeetCode session:",
                error instanceof Error ? error.message : "Unknown error",
            );
        });
});


function rejectRequest(sendResponse: (response: BackgroundResponse<never>) => void, reason: string): false {
    // Log only the reason, never the payload, which may contain code or tokens.
    console.warn(`Rejected background message: ${reason}`);
    sendResponse({ok: false, error: reason});

    return false;
}

chrome.runtime.onMessage.addListener((rawRequest: unknown, sender, sendResponse) => {
    const senderContext = getSenderContext(sender);

    if (!senderContext) {
        return rejectRequest(sendResponse, "Unauthorized sender");
    }

    const request = parseBackgroundRequest(rawRequest);

    if (!request) {
        return rejectRequest(sendResponse, "Invalid request");
    }

    if (!isRequestAllowed(request.type, senderContext)) {
        return rejectRequest(sendResponse, "Request not allowed for this sender");
    }

    if (
        senderContext === "leetcode-content-script" &&
        request.type === "SYNC_WITH_GITHUB" &&
        !isTitleSlugFromSenderTab(request.data.titleSlug, sender)
    ) {
        return rejectRequest(sendResponse, "Problem does not match the sender tab");
    }

    handleRequest(request)
        .then(sendResponse)
        .catch(error => {
            sendResponse({
                ok: false,
                error: error instanceof Error ? error.message : "Request error",
            });
        });

    return true;
})

async function handleRequest(request: BackgroundRequest): Promise<BackgroundResponse<unknown>> {
    switch (request.type) {
        case "LOAD_AUTH_STATE":
        case "GITHUB_LOGIN":
        case "LEETCODE_LOGIN":
        case "LOGOUT":
            return await authHandler(request);
        case "FETCH_GITHUB_REPOSITORIES":
        case "CREATE_GITHUB_REPOSITORY":
        case "FETCH_RECENT_SYNC":
        case "SYNC_WITH_GITHUB":
            return await githubHandler(request);
        case "FETCH_LEETCODE_STATS":
            return await leetcodeHandler(request);
    }
}
