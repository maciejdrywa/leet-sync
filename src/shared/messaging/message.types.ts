export type BackgroundRequest =
    {
       type: "LOAD_AUTH_STATE"
    } |
    {
        type: "GITHUB_LOGIN"
    } |
    {
       type: "LEETCODE_LOGIN"
    } |
    {
        type: "LOGOUT"
    } |
    {
        type: "FETCH_GITHUB_REPOSITORIES"
    } |
    {
        type: "CREATE_GITHUB_REPOSITORY",
        data: {
            name: string
            isPublic: boolean
        }
    } |
    {
        type: "FETCH_RECENT_SYNC"
        data: {
            repositoryFullName: string
        }
    } |
    {
        type: "FETCH_LEETCODE_STATS"
    } |
    {
        type: "SYNC_WITH_GITHUB"
        data: {
            titleSlug: string
            fileName: string
        }
    };


export type BackgroundResponse<T> =
    {
        ok: true,
        data: T,
    } |
    {
        ok: false;
        error: string;
    }
