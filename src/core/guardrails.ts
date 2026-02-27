import { MAX_TOOL_CALLS_PER_TURN } from '../shared/constants';

const SENSITIVE_PATTERNS = [
  /password/i,
  /secret/i,
  /token/i,
  /api[_-]?key/i,
  /authorization/i,
  /credential/i,
  /private[_-]?key/i,
];

/**
 * Check if a tool call requires user confirmation.
 * Non-GET methods always require confirmation.
 * GET methods are auto-approved when autoExecuteGet is true.
 */
export function requiresConfirmation(
  method: string,
  autoExecuteGet: boolean,
): boolean {
  if (method === 'GET' && autoExecuteGet) return false;
  if (method === 'GET') return false;
  return true;
}

/**
 * Checks if the tool call loop should stop due to rate limiting.
 */
export function isRateLimited(toolCallCount: number): boolean {
  return toolCallCount >= MAX_TOOL_CALLS_PER_TURN;
}

/**
 * Mask sensitive fields in a response object for display in the UI.
 * The original response sent to the AI is not modified.
 */
export function maskSensitiveFields(obj: unknown): unknown {
  if (typeof obj === 'string') return obj;
  if (Array.isArray(obj)) return obj.map(maskSensitiveFields);
  if (typeof obj !== 'object' || obj === null) return obj;

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const isSensitive = SENSITIVE_PATTERNS.some((p) => p.test(key));
    if (isSensitive && typeof value === 'string') {
      result[key] = value.length > 4
        ? '•'.repeat(value.length - 4) + value.slice(-4)
        : '•'.repeat(value.length);
    } else if (typeof value === 'object' && value !== null) {
      result[key] = maskSensitiveFields(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Generate a human-readable description of a tool call for the confirmation dialog.
 */
export function describeToolCall(
  method: string,
  path: string,
  args: Record<string, unknown>,
): string {
  const argSummary = Object.entries(args)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join(', ');

  return `${method} ${path}${argSummary ? ` (${argSummary})` : ''}`;
}
