import type { ParsedSpec, ParsedEndpoint, ParsedParameter } from './parser';
import type { ToolDefinition } from '../../shared/messages';

/**
 * Converts parsed OpenAPI endpoints into AI-callable tool definitions.
 * Each endpoint becomes a tool with a JSON Schema for its parameters.
 */

function sanitizeName(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 64);
}

function buildToolName(endpoint: ParsedEndpoint): string {
  if (endpoint.operationId && !endpoint.operationId.includes('/')) {
    return sanitizeName(endpoint.operationId);
  }

  const pathPart = endpoint.path
    .replace(/\{[^}]+\}/g, 'by_id')
    .replace(/^\//, '')
    .replace(/\//g, '_');

  return sanitizeName(`${endpoint.method.toLowerCase()}_${pathPart}`);
}

function parameterToProperty(param: ParsedParameter): Record<string, unknown> {
  const prop: Record<string, unknown> = { ...param.schema };
  if (param.description) {
    prop['description'] = param.description;
  }
  if (!prop['type']) {
    prop['type'] = 'string';
  }
  return prop;
}

function buildParametersSchema(endpoint: ParsedEndpoint): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const param of endpoint.parameters) {
    const key = param.in === 'header' ? `header_${param.name}` : param.name;
    properties[key] = {
      ...parameterToProperty(param),
      _in: param.in,
    };
    if (param.required) {
      required.push(key);
    }
  }

  if (endpoint.requestBody?.schema) {
    const bodySchema = endpoint.requestBody.schema;

    if (bodySchema['type'] === 'object' && bodySchema['properties']) {
      const bodyProps = bodySchema['properties'] as Record<string, unknown>;
      for (const [key, val] of Object.entries(bodyProps)) {
        properties[key] = {
          ...(val as Record<string, unknown>),
          _in: 'body',
        };
      }
      if (Array.isArray(bodySchema['required'])) {
        for (const r of bodySchema['required'] as string[]) {
          if (endpoint.requestBody.required && !required.includes(r)) {
            required.push(r);
          }
        }
      }
    } else {
      properties['body'] = {
        ...bodySchema,
        _in: 'body',
        description: endpoint.requestBody.description || 'Request body',
      };
      if (endpoint.requestBody.required) {
        required.push('body');
      }
    }
  }

  return {
    type: 'object',
    properties,
    required: required.length > 0 ? required : undefined,
  };
}

export function generateTools(spec: ParsedSpec): ToolDefinition[] {
  const seenNames = new Set<string>();

  return spec.endpoints.map((endpoint) => {
    let name = buildToolName(endpoint);

    if (seenNames.has(name)) {
      let counter = 2;
      while (seenNames.has(`${name}_${counter}`)) counter++;
      name = `${name}_${counter}`;
    }
    seenNames.add(name);

    const description = [endpoint.summary, endpoint.description]
      .filter(Boolean)
      .join(' — ')
      || `${endpoint.method} ${endpoint.path}`;

    return {
      name,
      description: `[${endpoint.method}] ${endpoint.path}: ${description}`,
      method: endpoint.method,
      path: endpoint.path,
      parameters: buildParametersSchema(endpoint),
      requiresConfirmation: endpoint.method !== 'GET',
    };
  });
}
