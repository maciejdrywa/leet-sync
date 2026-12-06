export type AcceptedSubmission = {
    submissionId: number;
    code: string;
    extension: string;
};

export type SubmissionSummary = {
    id: number;
    statusDisplay: string;
};

export type SubmissionDetails = {
    code: string;
    language: string;
};

// Keyed by LeetCode language slugs (the `lang` field of a submission), not by Monaco language ids.
// Values match the extensions in LEETCODE_LANGUAGE_EXTENSIONS (editor.types.ts).
export const SUBMISSION_LANGUAGE_EXTENSIONS: Readonly<Record<string, string>> = {
    c: ".c",
    cpp: ".cpp",
    csharp: ".cs",
    java: ".java",
    python: ".py",
    python3: ".py",
    pythondata: ".py",
    javascript: ".js",
    typescript: ".ts",
    golang: ".go",
    rust: ".rs",
    kotlin: ".kt",
    swift: ".swift",
    ruby: ".rb",
    php: ".php",
    scala: ".scala",
    dart: ".dart",
    racket: ".rkt",
    erlang: ".erl",
    elixir: ".ex",
    bash: ".sh",
    mysql: ".sql",
    mssql: ".sql",
    oraclesql: ".sql",
    postgresql: ".sql",
    react: ".jsx",
    vanillajs: ".js",
};
