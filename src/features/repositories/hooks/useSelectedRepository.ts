import {useEffect, useState} from "react";
import type {GithubRepository} from "../repositories.types.ts";
import {
    getSelectedRepository,
    GITHUB_SELECTED_REPOSITORY_KEY,
    saveSelectedRepository,
} from "../repositories.storage.ts";


export function useSelectedRepository() {
    const [repository, setRepository] = useState<GithubRepository | null>(null);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function loadSelectedRepository() {
            try {
                setLoading(true);
                setError(null);

                const repository = await getSelectedRepository();

                setRepository(repository);
            }
            catch (error) {
                setError(
                    error instanceof Error
                        ? error.message
                        : "Failed to load selected repository"
                )
            }
            finally {
                setLoading(false);
            }
        }

        void loadSelectedRepository()
    }, [])

    // The background clears the repository on disconnect; mirror that in the popup state.
    useEffect(() => {
        function handleStorageChange(changes: Record<string, chrome.storage.StorageChange>, areaName: string) {
            const change = changes[GITHUB_SELECTED_REPOSITORY_KEY];

            if (areaName === "local" && change && change.newValue === undefined) {
                setRepository(null);
            }
        }

        chrome.storage.onChanged.addListener(handleStorageChange);

        return () => chrome.storage.onChanged.removeListener(handleStorageChange);
    }, [])

    async function setSelectedRepository(repository: GithubRepository) {
        try {
            setUpdating(true);
            setError(null);

            await saveSelectedRepository(repository);

            setRepository(repository);
        }
        catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Failed to set selected repository"
            );
        }
        finally {
            setUpdating(false);
        }
    }

    return {
        selectedRepository: repository,
        selectedRepositoryLoading: loading,
        selectedRepositoryUpdating: updating,
        selectedRepositoryError: error,
        setSelectedRepository
    }
}
