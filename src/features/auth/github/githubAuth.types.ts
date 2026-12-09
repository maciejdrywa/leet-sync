// Expiry fields are null/absent when the OAuth App has token expiration disabled:
// such a token never expires. Sessions saved by older versions have all fields set,
// or have null/missing ones (NaN is stored as null by chrome.storage).
export type GithubSession = {
    accessToken: string;
    expiresAt?: number | null;
    refreshToken?: string | null;
    refreshTokenExpiresAt?: number | null;
    scope: string;
    tokenType: string;

    user: GithubUser
}

export type GithubTokenResponse = {
    accessToken: string;
    expiresIn: number | null;
    refreshToken: string | null;
    refreshTokenExpiresIn: number | null;
    scope: string;
    tokenType: string;
}

export type GithubUser = {
    id: number;
    login: string;
    name: string;
    email: string;
    avatarUrl: string
}
