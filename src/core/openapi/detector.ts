/**
 * Multi-strategy OpenAPI/Swagger spec detection.
 * Tries several approaches to find the spec URL or inline spec object
 * on a Swagger UI page.
 */

interface DetectionResult {
  specUrl?: string;
  spec?: Record<string, unknown>;
}

function isOpenApiSpec(obj: unknown): obj is Record<string, unknown> {
  if (typeof obj !== 'object' || obj === null) return false;
  const record = obj as Record<string, unknown>;
  return (
    typeof record['openapi'] === 'string' ||
    typeof record['swagger'] === 'string'
  );
}

/** Strategy 1: Extract spec URL from Swagger UI's top-bar input field */
function detectFromTopBarInput(): string | null {
  const input = document.querySelector<HTMLInputElement>(
    '.download-url-input, input[name="url"], .topbar input[type="text"]'
  );
  if (!input?.value) return null;

  const val = input.value.trim();
  if (!val || val.endsWith('.css') || val.endsWith('.js')) return null;

  if (
    val.endsWith('.json') ||
    val.endsWith('.yaml') ||
    val.endsWith('.yml') ||
    val.includes('api-docs') ||
    val.includes('swagger') ||
    val.includes('openapi')
  ) {
    return val;
  }

  return null;
}

/** Strategy 2: Read the Swagger UI config from the page's JS globals */
function detectFromSwaggerUIGlobals(): DetectionResult | null {
  try {
    const script = document.createElement('script');
    script.textContent = `
      (function() {
        let result = null;
        if (window.ui && window.ui.getConfigs) {
          const cfg = window.ui.getConfigs();
          if (cfg.url) result = { specUrl: cfg.url };
          else if (cfg.spec) result = { spec: cfg.spec };
        }
        if (!result && window.ui && window.ui.specSelectors) {
          const spec = window.ui.specSelectors.specJson().toJS?.() || window.ui.specSelectors.specJson();
          if (spec && (spec.openapi || spec.swagger)) {
            result = { spec };
          }
        }
        document.dispatchEvent(new CustomEvent('__swagger_chat_spec__', { detail: result }));
      })();
    `;

    let detected: DetectionResult | null = null;
    const handler = (e: Event) => {
      detected = (e as CustomEvent).detail;
    };
    document.addEventListener('__swagger_chat_spec__', handler);
    document.documentElement.appendChild(script);
    script.remove();
    document.removeEventListener('__swagger_chat_spec__', handler);
    return detected;
  } catch {
    return null;
  }
}

const NON_SPEC_EXTENSIONS = ['.css', '.js', '.map', '.png', '.ico', '.svg', '.woff', '.woff2', '.ttf'];

function looksLikeSpecUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (NON_SPEC_EXTENSIONS.some((ext) => lower.endsWith(ext))) return false;
  return (
    lower.endsWith('.json') ||
    lower.endsWith('.yaml') ||
    lower.endsWith('.yml') ||
    lower.includes('api-docs') ||
    lower.includes('openapi.json') ||
    lower.includes('swagger.json')
  );
}

/** Strategy 3: Look for <link> or <script> tags that reference spec files */
function detectFromLinkAndScriptTags(): string | null {
  const links = document.querySelectorAll<HTMLLinkElement>('link[href*="swagger"], link[href*="openapi"], link[href*="api-docs"]');
  for (const link of links) {
    if (link.href && looksLikeSpecUrl(link.href)) return link.href;
  }

  const scripts = document.querySelectorAll<HTMLScriptElement>('script[src*="swagger.json"], script[src*="openapi.json"]');
  for (const script of scripts) {
    if (script.src && looksLikeSpecUrl(script.src)) return script.src;
  }

  return null;
}

/** Strategy 4: Probe well-known spec paths */
async function detectFromCommonPaths(baseUrl: string): Promise<string | null> {
  const paths = [
    '/v3/api-docs',
    '/v2/api-docs',
    '/swagger.json',
    '/openapi.json',
    '/api/swagger.json',
    '/api/openapi.json',
    '/swagger/v1/swagger.json',
    '/api-docs',
    '/docs/openapi.json',
  ];

  for (const path of paths) {
    try {
      const url = new URL(path, baseUrl).href;
      const resp = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
      if (!resp.ok) continue;

      const contentType = resp.headers.get('content-type') ?? '';
      if (!contentType.includes('json')) continue;

      const body = await resp.json();
      if (isOpenApiSpec(body)) return url;
    } catch {
      // continue to next path
    }
  }

  return null;
}

/** Strategy 5: Look for spec URL in embedded page scripts */
function detectFromInlineScripts(): string | null {
  const scripts = document.querySelectorAll<HTMLScriptElement>('script:not([src])');
  const urlPattern = /["'](https?:\/\/[^"']*(?:swagger|openapi|api-docs)[^"']*\.(?:json|yaml|yml))["']/i;
  const relativePattern = /url\s*[:=]\s*["'](\/[^"']*(?:swagger|openapi|api-docs)[^"']*)["']/i;

  for (const script of scripts) {
    const text = script.textContent ?? '';
    const absMatch = text.match(urlPattern);
    if (absMatch) return absMatch[1];

    const relMatch = text.match(relativePattern);
    if (relMatch) return new URL(relMatch[1], window.location.origin).href;
  }

  return null;
}

/**
 * Run all detection strategies and return the first successful result.
 * Returns either a spec URL to fetch, or an inline spec object.
 */
export async function detectOpenApiSpec(): Promise<DetectionResult | null> {
  // Strategy 1: top-bar input
  const topBarUrl = detectFromTopBarInput();
  if (topBarUrl) return { specUrl: topBarUrl };

  // Strategy 2: Swagger UI globals
  const globals = detectFromSwaggerUIGlobals();
  if (globals?.specUrl || globals?.spec) return globals;

  // Strategy 3: link/script tags
  const linkUrl = detectFromLinkAndScriptTags();
  if (linkUrl) return { specUrl: linkUrl };

  // Strategy 4: inline scripts
  const inlineUrl = detectFromInlineScripts();
  if (inlineUrl) return { specUrl: inlineUrl };

  // Strategy 5: common paths (async, last resort)
  const baseUrl = window.location.origin;
  const probeUrl = await detectFromCommonPaths(baseUrl);
  if (probeUrl) return { specUrl: probeUrl };

  return null;
}

/** Fetch and parse a spec from a URL */
export async function fetchSpec(specUrl: string): Promise<Record<string, unknown>> {
  const resp = await fetch(specUrl, {
    headers: { Accept: 'application/json, application/yaml, text/yaml' },
  });

  if (!resp.ok) {
    throw new Error(`Failed to fetch spec from ${specUrl}: ${resp.status} ${resp.statusText}`);
  }

  const contentType = resp.headers.get('content-type') ?? '';
  if (contentType.includes('text/css') || contentType.includes('text/html') || contentType.includes('javascript')) {
    throw new Error(`URL returned non-spec content type: ${contentType}`);
  }

  const text = await resp.text();

  try {
    const json = JSON.parse(text);
    if (isOpenApiSpec(json)) return json;
    throw new Error('Parsed JSON is not a valid OpenAPI/Swagger spec');
  } catch (jsonErr) {
    if (jsonErr instanceof Error && jsonErr.message.includes('not a valid OpenAPI')) {
      throw jsonErr;
    }
    try {
      const { parse } = await import('yaml');
      const yaml = parse(text) as Record<string, unknown>;
      if (isOpenApiSpec(yaml)) return yaml;
      throw new Error('Parsed YAML is not a valid OpenAPI/Swagger spec');
    } catch (yamlErr) {
      throw new Error(`Failed to parse spec from ${specUrl}: ${yamlErr instanceof Error ? yamlErr.message : 'unknown error'}`);
    }
  }
}
