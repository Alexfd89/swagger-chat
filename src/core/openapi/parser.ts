/**
 * Parses OpenAPI 2.0 (Swagger) and 3.0/3.1 specs into a normalized
 * intermediate representation used by the tool generator.
 */

export interface ParsedParameter {
  name: string;
  in: 'path' | 'query' | 'header' | 'cookie' | 'body';
  required: boolean;
  description: string;
  schema: Record<string, unknown>;
}

export interface ParsedEndpoint {
  operationId: string;
  method: string;
  path: string;
  summary: string;
  description: string;
  parameters: ParsedParameter[];
  requestBody?: {
    description: string;
    required: boolean;
    schema: Record<string, unknown>;
  };
  tags: string[];
}

export interface ParsedSpec {
  title: string;
  version: string;
  baseUrl: string;
  endpoints: ParsedEndpoint[];
}

function resolveRef(spec: Record<string, unknown>, ref: string): Record<string, unknown> {
  const parts = ref.replace(/^#\//, '').split('/');
  let current: unknown = spec;
  for (const part of parts) {
    if (typeof current !== 'object' || current === null) return {};
    current = (current as Record<string, unknown>)[part];
  }
  return (current as Record<string, unknown>) ?? {};
}

function resolveSchema(spec: Record<string, unknown>, schema: Record<string, unknown>): Record<string, unknown> {
  if (!schema) return {};
  if (typeof schema['$ref'] === 'string') {
    return resolveSchema(spec, resolveRef(spec, schema['$ref']));
  }

  const result = { ...schema };

  if (result['properties'] && typeof result['properties'] === 'object') {
    const resolved: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(result['properties'] as Record<string, unknown>)) {
      resolved[key] = resolveSchema(spec, val as Record<string, unknown>);
    }
    result['properties'] = resolved;
  }

  if (result['items'] && typeof result['items'] === 'object') {
    result['items'] = resolveSchema(spec, result['items'] as Record<string, unknown>);
  }

  if (result['allOf'] && Array.isArray(result['allOf'])) {
    const merged: Record<string, unknown> = { type: 'object', properties: {}, required: [] };
    for (const sub of result['allOf']) {
      const resolved = resolveSchema(spec, sub as Record<string, unknown>);
      if (resolved['properties']) {
        Object.assign(
          merged['properties'] as Record<string, unknown>,
          resolved['properties']
        );
      }
      if (Array.isArray(resolved['required'])) {
        (merged['required'] as string[]).push(...(resolved['required'] as string[]));
      }
    }
    return merged;
  }

  return result;
}

function parseSwagger2(spec: Record<string, unknown>): ParsedSpec {
  const info = (spec['info'] as Record<string, unknown>) ?? {};
  const basePath = (spec['basePath'] as string) ?? '';
  const host = (spec['host'] as string) ?? '';
  const schemes = (spec['schemes'] as string[]) ?? ['https'];
  const baseUrl = host ? `${schemes[0]}://${host}${basePath}` : basePath;

  const paths = (spec['paths'] as Record<string, unknown>) ?? {};
  const endpoints: ParsedEndpoint[] = [];

  for (const [path, methods] of Object.entries(paths)) {
    if (typeof methods !== 'object' || methods === null) continue;

    const pathParams = ((methods as Record<string, unknown>)['parameters'] as unknown[]) ?? [];

    for (const method of ['get', 'post', 'put', 'patch', 'delete', 'options', 'head']) {
      const operation = (methods as Record<string, unknown>)[method] as Record<string, unknown> | undefined;
      if (!operation) continue;

      const opParams = (operation['parameters'] as unknown[]) ?? [];
      const allParams = [...pathParams, ...opParams];

      const parameters: ParsedParameter[] = [];
      let requestBody: ParsedEndpoint['requestBody'] | undefined;

      for (const raw of allParams) {
        const param = typeof (raw as Record<string, unknown>)['$ref'] === 'string'
          ? resolveRef(spec, (raw as Record<string, unknown>)['$ref'] as string)
          : raw as Record<string, unknown>;

        if (param['in'] === 'body') {
          requestBody = {
            description: (param['description'] as string) ?? '',
            required: (param['required'] as boolean) ?? false,
            schema: resolveSchema(spec, (param['schema'] as Record<string, unknown>) ?? {}),
          };
        } else {
          parameters.push({
            name: param['name'] as string,
            in: param['in'] as ParsedParameter['in'],
            required: (param['required'] as boolean) ?? false,
            description: (param['description'] as string) ?? '',
            schema: resolveSchema(spec, (param['schema'] as Record<string, unknown>) ?? {
              type: param['type'] as string,
              format: param['format'] as string | undefined,
              enum: param['enum'] as unknown[] | undefined,
            }),
          });
        }
      }

      endpoints.push({
        operationId: (operation['operationId'] as string) ?? `${method}_${path.replace(/[^a-zA-Z0-9]/g, '_')}`,
        method: method.toUpperCase(),
        path,
        summary: (operation['summary'] as string) ?? '',
        description: (operation['description'] as string) ?? '',
        parameters,
        requestBody,
        tags: (operation['tags'] as string[]) ?? [],
      });
    }
  }

  return {
    title: (info['title'] as string) ?? 'API',
    version: (info['version'] as string) ?? '',
    baseUrl,
    endpoints,
  };
}

function parseOpenApi3(spec: Record<string, unknown>): ParsedSpec {
  const info = (spec['info'] as Record<string, unknown>) ?? {};
  const servers = (spec['servers'] as Record<string, unknown>[]) ?? [];
  const baseUrl = servers.length > 0 ? (servers[0]['url'] as string) ?? '' : '';

  const paths = (spec['paths'] as Record<string, unknown>) ?? {};
  const endpoints: ParsedEndpoint[] = [];

  for (const [path, methods] of Object.entries(paths)) {
    if (typeof methods !== 'object' || methods === null) continue;

    const pathParams = ((methods as Record<string, unknown>)['parameters'] as unknown[]) ?? [];

    for (const method of ['get', 'post', 'put', 'patch', 'delete', 'options', 'head']) {
      const operation = (methods as Record<string, unknown>)[method] as Record<string, unknown> | undefined;
      if (!operation) continue;

      const opParams = (operation['parameters'] as unknown[]) ?? [];
      const allParams = [...pathParams, ...opParams];

      const parameters: ParsedParameter[] = allParams.map((raw) => {
        const param = typeof (raw as Record<string, unknown>)['$ref'] === 'string'
          ? resolveRef(spec, (raw as Record<string, unknown>)['$ref'] as string)
          : raw as Record<string, unknown>;

        return {
          name: param['name'] as string,
          in: param['in'] as ParsedParameter['in'],
          required: (param['required'] as boolean) ?? false,
          description: (param['description'] as string) ?? '',
          schema: resolveSchema(spec, (param['schema'] as Record<string, unknown>) ?? {}),
        };
      });

      let requestBody: ParsedEndpoint['requestBody'] | undefined;
      let rawBody = operation['requestBody'] as Record<string, unknown> | undefined;
      if (rawBody) {
        if (typeof rawBody['$ref'] === 'string') {
          rawBody = resolveRef(spec, rawBody['$ref']);
        }
        const content = (rawBody['content'] as Record<string, unknown>) ?? {};
        const jsonContent = (content['application/json'] as Record<string, unknown>)
          ?? (content['*/*'] as Record<string, unknown>)
          ?? Object.values(content)[0] as Record<string, unknown> | undefined;

        if (jsonContent) {
          requestBody = {
            description: (rawBody['description'] as string) ?? '',
            required: (rawBody['required'] as boolean) ?? false,
            schema: resolveSchema(spec, (jsonContent['schema'] as Record<string, unknown>) ?? {}),
          };
        }
      }

      endpoints.push({
        operationId: (operation['operationId'] as string) ?? `${method}_${path.replace(/[^a-zA-Z0-9]/g, '_')}`,
        method: method.toUpperCase(),
        path,
        summary: (operation['summary'] as string) ?? '',
        description: (operation['description'] as string) ?? '',
        parameters,
        requestBody,
        tags: (operation['tags'] as string[]) ?? [],
      });
    }
  }

  return {
    title: (info['title'] as string) ?? 'API',
    version: (info['version'] as string) ?? '',
    baseUrl,
    endpoints,
  };
}

export function parseSpec(spec: Record<string, unknown>): ParsedSpec {
  if (typeof spec['swagger'] === 'string' && spec['swagger'].startsWith('2.')) {
    return parseSwagger2(spec);
  }
  if (typeof spec['openapi'] === 'string') {
    return parseOpenApi3(spec);
  }
  throw new Error('Unsupported spec format: neither Swagger 2.x nor OpenAPI 3.x detected');
}
