import { useState, useEffect } from 'react';
import { detectOpenApiSpec, fetchSpec } from '../../core/openapi/detector';
import { parseSpec, type ParsedSpec } from '../../core/openapi/parser';
import { generateTools } from '../../core/openapi/tool-generator';
import type { ToolDefinition } from '../../shared/messages';

interface SwaggerSpecState {
  loading: boolean;
  error: string | null;
  spec: ParsedSpec | null;
  tools: ToolDefinition[];
  baseUrl: string;
}

export function useSwaggerSpec(): SwaggerSpecState {
  const [state, setState] = useState<SwaggerSpecState>({
    loading: true,
    error: null,
    spec: null,
    tools: [],
    baseUrl: '',
  });

  useEffect(() => {
    let cancelled = false;

    async function detect() {
      try {
        const result = await detectOpenApiSpec();

        if (cancelled) return;

        if (!result) {
          setState({
            loading: false,
            error: 'No OpenAPI/Swagger spec detected on this page.',
            spec: null,
            tools: [],
            baseUrl: '',
          });
          return;
        }

        let rawSpec: Record<string, unknown>;
        if (result.spec) {
          rawSpec = result.spec;
        } else if (result.specUrl) {
          rawSpec = await fetchSpec(result.specUrl);
        } else {
          throw new Error('Detection returned no spec or URL');
        }

        if (cancelled) return;

        const parsed = parseSpec(rawSpec);
        const tools = generateTools(parsed);

        const baseUrl = parsed.baseUrl.startsWith('http')
          ? parsed.baseUrl
          : new URL(parsed.baseUrl || '/', window.location.origin).href;

        setState({
          loading: false,
          error: null,
          spec: parsed,
          tools,
          baseUrl: baseUrl.replace(/\/$/, ''),
        });
      } catch (err) {
        if (cancelled) return;
        setState({
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to detect OpenAPI spec',
          spec: null,
          tools: [],
          baseUrl: '',
        });
      }
    }

    detect();

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
