import {Button} from "@/shared/components/ui/button.tsx";
import {Check, CircleAlert, LoaderCircle, Upload} from "lucide-react";
import {useEffect, useState} from "react";
import {motion, useReducedMotion} from "motion/react";
import type {BackgroundRequest, BackgroundResponse} from "@/shared/messaging/message.types.ts";
import {NOT_SOLVED_ERROR} from "@/shared/messaging/message.errors.ts";

type SyncStatus = "idle" | "loading" | "success" | "not-solved" | "error";

const SUCCESS_RESET_MS = 2000;
const FAILURE_RESET_MS = 4000;

function getTitleSlug(): string | null {
    const [, section, slug] = window.location.pathname.split("/");

    return section === "problems" && slug ? slug : null;
}

export default function SyncButton() {
    const [status, setStatus] = useState<SyncStatus>("idle");
    const shouldReduceMotion = useReducedMotion();

    useEffect(() => {
        if (status === "idle" || status === "loading") return;

        const timer = window.setTimeout(
            () => setStatus("idle"),
            status === "success" ? SUCCESS_RESET_MS : FAILURE_RESET_MS,
        );
        return () => window.clearTimeout(timer);
    }, [status]);

    async function handleClick() {
        if (status === "loading") return;

        const titleSlug = getTitleSlug();

        if (!titleSlug) {
            setStatus("error");
            return;
        }

        setStatus("loading");
        try {
            // The background verifies with LeetCode that the problem is solved; this is not decided here.
            const syncResponse: BackgroundResponse<null> = await chrome.runtime.sendMessage({
                type: "SYNC_WITH_GITHUB",
                data: {titleSlug}
            } satisfies BackgroundRequest);

            if (!syncResponse.ok) {
                throw new Error(syncResponse.error);
            }

            setStatus("success");
        } catch (error) {
            const message = error instanceof Error ? error.message : "Failed to sync with GitHub";

            if (message === NOT_SOLVED_ERROR) {
                setStatus("not-solved");
                return;
            }

            console.error(message);
            setStatus("error");
        }
    }

    let label = "Sync with GitHub";
    let icon = <Upload aria-hidden="true" />;
    let tone = "bg-leetcode/10 border-leetcode text-leetcode hover:bg-leetcode/20";

    if (status === "loading") {
        label = "Syncing...";
        icon = <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />;
    } else if (status === "success") {
        label = "Synced!";
        icon = <Check aria-hidden="true" />;
        tone = "bg-green-500/10 border-green-500 text-green-500 hover:bg-green-500/20";
    } else if (status === "not-solved" || status === "error") {
        label = status === "not-solved" ? "Not solved" : "Sync failed";
        icon = <CircleAlert aria-hidden="true" />;
        tone = "bg-app-danger/10 border-app-danger text-app-danger hover:bg-app-danger/20";
    }

    return (
        <motion.div
            initial={false}
            animate={{scale: status === "success" && !shouldReduceMotion ? [1, 1.08, 1] : 1}}
            transition={{duration: 0.35}}
        >
            <Button
                onClick={handleClick}
                disabled={status === "loading"}
                aria-busy={status === "loading"}
                className={`min-w-40 transition-colors duration-200 hover:shadow-sm ${tone}`}
            >
                {icon}
                <span aria-live="polite" aria-atomic="true">{label}</span>
            </Button>
        </motion.div>
    )
}
