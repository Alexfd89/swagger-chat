import type { ToolDefinition } from '../shared/messages';
import { MAX_RESPONSE_LENGTH } from '../shared/constants';

export interface ExecutionResult {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: unknown;
  duration: number;
  truncated: boolean;
}

function resolveUrl(
  baseUrl: string,
  path: string,
  args: Record<string, unknown>,
  tool: ToolDefinition,
): { url: string; bodyParams: Record<string, unknown> } {
  let resolvedPath = path;
  const queryParams: Record<string, string> = {};
  const headerParams: Record<string, string> = {};
  const bodyParams: Record<string, unknown> = {};

  const properties = (tool.parameters as Record<string, unknown>)['properties'] as
    Record<string, Record<string, unknown>> | undefined;

  for (const [key, value] of Object.entries(args)) {
    if (value === undefined || value === null) continue;

    const paramMeta = properties?.[key];
    const paramIn = paramMeta?.['_in'] as string | undefined;

    if (paramIn === 'path' || resolvedPath.includes(`{${key}}`)) {
      resolvedPath = resolvedPath.replace(`{${key}}`, encodeURIComponent(String(value)));
    } else if (paramIn === 'query') {
      queryParams[key] = String(value);
    } else if (paramIn === 'header') {
      const headerName = key.startsWith('header_') ? key.slice(7) : key;
      headerParams[headerName] = String(value);
    } else if (paramIn === 'body') {
      bodyParams[key] = value;
    } else {
      // Heuristic: if it's in the path template, treat as path param
      if (resolvedPath.includes(`{${key}}`)) {
        resolvedPath = resolvedPath.replace(`{${key}}`, encodeURIComponent(String(value)));
      } else if (tool.method === 'GET') {
        queryParams[key] = String(value);
      } else {
        bodyParams[key] = value;
      }
    }
  }

  const base = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  let fullUrl = `${base}${resolvedPath}`;

  const qs = new URLSearchParams(queryParams).toString();
  if (qs) fullUrl += `?${qs}`;

  return { url: fullUrl, bodyParams };
}

function truncateBody(body: string): { text: string; truncated: boolean } {
  if (body.length <= MAX_RESPONSE_LENGTH) {
    return { text: body, truncated: false };
  }

  const half = Math.floor(MAX_RESPONSE_LENGTH / 2) - 30;
  const truncated =
    body.slice(0, half) +
    '\n\n... [TRUNCATED — response too large] ...\n\n' +
    body.slice(-half);

  return { text: truncated, truncated: true };
}

export async function executeApiCall(
  baseUrl: string,
  tool: ToolDefinition,
  args: Record<string, unknown>,
  extraHeaders?: Record<string, string>,
): Promise<ExecutionResult> {
  const { url, bodyParams } = resolveUrl(baseUrl, tool.path, args, tool);

  const headers: Record<string, string> = {
    'Accept': 'application/json',
    ...extraHeaders,
  };

  const fetchOptions: RequestInit = {
    method: tool.method,
    headers,
  };

  if (tool.method !== 'GET' && tool.method !== 'HEAD' && Object.keys(bodyParams).length > 0) {
    headers['Content-Type'] = 'application/json';
    // If there's a single "body" key wrapping the whole body, unwrap it
    fetchOptions.body = Object.keys(bodyParams).length === 1 && 'body' in bodyParams
      ? JSON.stringify(bodyParams['body'])
      : JSON.stringify(bodyParams);
  }

  const startTime = performance.now();

  const response = await fetch(url, fetchOptions);

  const duration = Math.round(performance.now() - startTime);

  const responseHeaders: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    responseHeaders[key] = value;
  });

  let body: unknown;
  const contentType = response.headers.get('content-type') ?? '';

  if (contentType.includes('json')) {
    const raw = await response.text();
    const { text, truncated } = truncateBody(raw);
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
    return { status: response.status, statusText: response.statusText, headers: responseHeaders, body, duration, truncated };
  }

  const raw = await response.text();
  const { text, truncated } = truncateBody(raw);
  body = text;

  return { status: response.status, statusText: response.statusText, headers: responseHeaders, body, duration, truncated };
}
