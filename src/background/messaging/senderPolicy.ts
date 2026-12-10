import type {BackgroundRequest} from "@/shared/messaging/message.types.ts";

type RequestType = BackgroundRequest["type"];
type SenderContext = "extension-page" | "leetcode-content-script";

// Requests the popup (an extension page) may send.
const EXTENSION_PAGE_REQUESTS: ReadonlySet<RequestType> = new Set<RequestType>([
    "LOAD_AUTH_STATE",
    "GITHUB_LOGIN",
    "LEETCODE_LOGIN",
    "LOGOUT",
    "FETCH_GITHUB_REPOSITORIES",
    "CREATE_GITHUB_REPOSITORY",
    "FETCH_RECENT_SYNC",
    "FETCH_LEETCODE_STATS",
]);

// Requests the content script on a LeetCode problem page may send.
const CONTENT_SCRIPT_REQUESTS: ReadonlySet<RequestType> = new Set<RequestType>([
    "LOAD_AUTH_STATE",
    "SYNC_WITH_GITHUB",
]);

function isLeetCodeProblemUrl(url: string): boolean {
    try {
        const {protocol, hostname, pathname} = new URL(url);

        return protocol === "https:" && hostname === "leetcode.com" && pathname.startsWith("/problems/");
    } catch {
        return false;
    }
}

/**
 * Identifies who sent the message. Returns `null` for anything that is not this
 * extension's own popup or its content script on a LeetCode problem page.
 */
export function getSenderContext(sender: chrome.runtime.MessageSender): SenderContext | null {
    if (sender.id !== chrome.runtime.id || !sender.url) {
        return null;
    }

    if (sender.url.startsWith(chrome.runtime.getURL(""))) {
        return "extension-page";
    }

    if (sender.tab !== undefined && isLeetCodeProblemUrl(sender.url)) {
        return "leetcode-content-script";
    }

    return null;
}

/**
 * A content script may only act on the problem shown in its own tab. This stops a crafted
 * message from syncing (or probing) a different problem than the page the user is on.
 */
export function isTitleSlugFromSenderTab(titleSlug: string, sender: chrome.runtime.MessageSender): boolean {
    // `sender.url` can keep the address from page load, so after LeetCode's in-page navigation
    // (next/previous problem arrows) it is stale. The tab URL follows history changes.
    const currentUrl = sender.tab?.url;

    if (!currentUrl) {
        return false;
    }

    try {
        const [, section, slug] = new URL(currentUrl).pathname.split("/");

        return section === "problems" && slug === titleSlug;
    } catch {
        return false;
    }
}

export function isRequestAllowed(type: RequestType, context: SenderContext): boolean {
    return context === "extension-page"
        ? EXTENSION_PAGE_REQUESTS.has(type)
        : CONTENT_SCRIPT_REQUESTS.has(type);
}
