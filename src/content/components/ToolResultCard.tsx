import { useState } from 'react';

interface ToolResultCardProps {
  toolName: string;
  method: string;
  result: {
    status: number;
    statusText: string;
    body: unknown;
    duration: number;
  };
  args?: Record<string, unknown>;
}

function extractMethodFromToolName(toolName: string): string {
  const prefix = toolName.split('_')[0]?.toUpperCase();
  if (['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(prefix)) {
    return prefix;
  }
  return 'GET';
}

export function ToolResultCard({ toolName, result, args }: ToolResultCardProps) {
  const [expanded, setExpanded] = useState(false);
  const method = extractMethodFromToolName(toolName);
  const isSuccess = result.status >= 200 && result.status < 400;

  const pathFromName = toolName.replace(/^(get|post|put|patch|delete|head|options)_/i, '/').replace(/_/g, '/');

  return (
    <div className="tool-result">
      <div className="tool-result-header" onClick={() => setExpanded(!expanded)}>
        <span className={`tool-result-method tool-result-method--${method.toLowerCase()}`}>
          {method}
        </span>
        <span className="tool-result-path" title={pathFromName}>
          {toolName}
          {args && Object.keys(args).length > 0 && (
            <> ({Object.entries(args).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(', ')})</>
          )}
        </span>
        <span className={`tool-result-status ${isSuccess ? 'tool-result-status--success' : 'tool-result-status--error'}`}>
          {result.status}
        </span>
        <span className="tool-result-meta">{result.duration}ms</span>
        <svg className={`tool-result-chevron ${expanded ? 'tool-result-chevron--open' : ''}`} viewBox="0 0 24 24">
          <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
        </svg>
      </div>
      {expanded && (
        <div className="tool-result-body">
          <pre>{typeof result.body === 'string' ? result.body : JSON.stringify(result.body, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
