import {type SubmitEventHandler, useEffect, useState} from "react";
import type {GithubRepository} from "@/features/repositories/repositories.types.ts";
import {
    Dialog, DialogClose,
    DialogContent,
    DialogDescription, DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger
} from "@/shared/components/ui/dialog.tsx";
import {Button} from "@/shared/components/ui/button.tsx";
import {Field, FieldLabel} from "@/shared/components/ui/field.tsx";
import RepositoryComboBox from "@/popup/components/RepositoryComboBox.tsx";
import {useRepositories} from "@/features/repositories/contexts/useRepositories.ts";


export default function ChangeRepositoryDialog() {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [repository, setRepository] = useState<GithubRepository | null>(null);

    const { githubRepositories, getGithubRepositories, setSelectedRepository } = useRepositories();

    useEffect(() => {
        const loadRepositories = async () => {
            setLoading(true);
            setError(null);
            try {
                await getGithubRepositories();
            } catch (error) {
                setError(
                    error instanceof Error
                        ? error.message
                        : "Failed to fetch github repositories."
                );
            } finally {
                setLoading(false);
            }
        }

        void loadRepositories();
    }, [getGithubRepositories])

    const handleSubmit: SubmitEventHandler<HTMLFormElement> = async (e) => {
        e.preventDefault();
        if (!repository) return

        setIsSubmitting(true);
        setError(null);

        try {
            await setSelectedRepository(repository);
            setRepository(null);
            setOpen(false);
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Failed to change selected repository"
            );
        } finally {
            setIsSubmitting(false);
        }
        return
    }

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => {
            if (isSubmitting) return;
            setError(null);
            setOpen(nextOpen);
            setRepository(null);
        }}>
            <DialogTrigger className="text-app-muted hover:cursor-pointer" render={<Button variant="link" size="xs"/>}>
                Change repository
            </DialogTrigger>
            <DialogContent>
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle>Change repository</DialogTitle>
                        <DialogDescription>Select repository where your LeetCode solutions will be stored.</DialogDescription>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor="repository">Repository</FieldLabel>
                        <RepositoryComboBox repositories={githubRepositories} value={repository?.fullName ?? ""} onValueChange={setRepository} />
                    </Field>
                    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                    <DialogFooter className="flex-row">
                        <DialogClose
                            render={<Button variant="outline" className="flex-1" disabled={isSubmitting}/>}
                        >
                            Close
                        </DialogClose>
                        <Button
                            type="submit"
                            className="flex-1"
                            disabled={isSubmitting || loading || !repository}
                        >
                            {isSubmitting ? "Changing…" : "Change repository"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}