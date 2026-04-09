import { type APIRequestContext, type APIResponse } from '@playwright/test';

interface ApiResponse<T> {
    status: number;
    body: T;
    headers: Record<string, string>;
}

interface ApiEmptyResponse {
    status: number;
    headers: Record<string, string>;
}

async function parseJson<T>(response: APIResponse): Promise<T> {
    const contentType = response.headers()['content-type'] || '';
    if (!contentType.includes('application/json')) {
        throw new Error(
            `Expected JSON response but got '${contentType}' (status ${response.status()})`,
        );
    }
    return (await response.json()) as T;
}

export async function apiGet<T>(request: APIRequestContext, url: string): Promise<ApiResponse<T>> {
    const response = await request.get(url);
    return {
        status: response.status(),
        body: await parseJson<T>(response),
        headers: response.headers(),
    };
}

export async function apiPost<T>(
    request: APIRequestContext,
    url: string,
    data: unknown,
): Promise<ApiResponse<T>> {
    const response = await request.post(url, { data });
    return {
        status: response.status(),
        body: await parseJson<T>(response),
        headers: response.headers(),
    };
}

export async function apiPut<T>(
    request: APIRequestContext,
    url: string,
    data: unknown,
): Promise<ApiResponse<T>> {
    const response = await request.put(url, { data });
    return {
        status: response.status(),
        body: await parseJson<T>(response),
        headers: response.headers(),
    };
}

export async function apiDelete(
    request: APIRequestContext,
    url: string,
): Promise<ApiEmptyResponse> {
    const response = await request.delete(url);
    return {
        status: response.status(),
        headers: response.headers(),
    };
}
