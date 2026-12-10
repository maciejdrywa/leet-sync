import {removeLeetCodeStats} from "@/features/leetcodeStats/leetStats.storage.ts";
import {removeSelectedRepository} from "@/features/repositories/repositories.storage.ts";
import {removeGithubSession} from "./github/githubSesion.storage.ts";
import {removeLeetCodeSession} from "./leetcode/leetcodeSession.storage.ts";

// A provider can be disconnected without a logout (rejected refresh token, removed cookie),
// so each one owns the cleanup of everything derived from its session.

export async function disconnectGithub(): Promise<void> {
    await Promise.all([removeGithubSession(), removeSelectedRepository()]);
}

export async function disconnectLeetCode(): Promise<void> {
    await Promise.all([removeLeetCodeSession(), removeLeetCodeStats()]);
}
