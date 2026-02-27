import { useReducer, useCallback } from "react";
import type {
  ChatMessage,
  ToolDefinition,
  ChatRequest,
  ChatResponseChunk,
} from "../../shared/messages";
import type { ProviderName } from "../../shared/constants";
import { executeApiCall, type ExecutionResult } from "../../core/executor";
import {
  requiresConfirmation,
  isRateLimited,
  maskSensitiveFields,
} from "../../core/guardrails";
import { loadSettings, getApiKeyForProvider } from "../../core/storage";

interface PendingConfirmation {
  callId: string;
  toolName: string;
  method: string;
  path: string;
  args: Record<string, unknown>;
  resolve: (approved: boolean) => void;
}

interface ChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  pendingConfirmation: PendingConfirmation | null;
}

type ChatAction =
  | { type: "add_message"; message: ChatMessage }
  | { type: "set_loading"; loading: boolean }
  | { type: "set_error"; error: string | null }
  | { type: "set_pending_confirmation"; pending: PendingConfirmation | null }
  | { type: "clear_messages" };

function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "add_message":
      return { ...state, messages: [...state.messages, action.message] };
    case "set_loading":
      return { ...state, isLoading: action.loading };
    case "set_error":
      return { ...state, error: action.error };
    case "set_pending_confirmation":
      return { ...state, pendingConfirmation: action.pending };
    case "clear_messages":
      return { ...state, messages: [], error: null };
    default:
      return state;
  }
}

function createMessage(
  role: ChatMessage["role"],
  content: string,
  extra?: Partial<ChatMessage>,
): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    timestamp: Date.now(),
    ...extra,
  };
}

export function useChat(tools: ToolDefinition[], baseUrl: string) {
  const [state, dispatch] = useReducer(chatReducer, {
    messages: [],
    isLoading: false,
    error: null,
    pendingConfirmation: null,
  });

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || state.isLoading) return;

      const userMessage = createMessage("user", text.trim());
      dispatch({ type: "add_message", message: userMessage });
      dispatch({ type: "set_loading", loading: true });
      dispatch({ type: "set_error", error: null });

      const allMessages = [...state.messages, userMessage];

      try {
        const settings = await loadSettings();
        let toolCallCount = 0;
        let currentMessages = allMessages;

        const systemPrompt = `You are an API assistant helping users interact with a REST API. You have access to the following API endpoints as tools. When a user asks to perform an API operation, call the appropriate tool. After receiving the result, summarize it clearly for the user. If the request is ambiguous, ask for clarification. Always explain what you're doing.`;

        // Tool-calling loop: keep going until the AI produces a final text response
        while (true) {
          const request: ChatRequest = {
            type: "chat_request",
            messages: currentMessages,
            tools,
            provider: settings.activeProvider as ProviderName,
            model: settings.activeModel,
            systemPrompt,
          };

          const response = await new Promise<ChatResponseChunk>(
            (resolve, reject) => {
              chrome.runtime.sendMessage(request, (resp: ChatResponseChunk) => {
                if (chrome.runtime.lastError) {
                  reject(new Error(chrome.runtime.lastError.message));
                } else {
                  resolve(resp);
                }
              });
            },
          );

          if (response.error) {
            dispatch({ type: "set_error", error: response.error });
            const errMsg = createMessage(
              "assistant",
              `Error: ${response.error}`,
            );
            dispatch({ type: "add_message", message: errMsg });
            break;
          }

          if (
            response.content &&
            (!response.toolCalls || response.toolCalls.length === 0)
          ) {
            const assistantMsg = createMessage("assistant", response.content);
            dispatch({ type: "add_message", message: assistantMsg });
            break;
          }

          if (response.content) {
            const partialMsg = createMessage("assistant", response.content);
            dispatch({ type: "add_message", message: partialMsg });
            currentMessages = [...currentMessages, partialMsg];
          }

          if (response.toolCalls && response.toolCalls.length > 0) {
            for (const tc of response.toolCalls) {
              if (isRateLimited(toolCallCount)) {
                const limitMsg = createMessage(
                  "assistant",
                  "Rate limit reached — too many API calls in one turn. Please send a new message to continue.",
                );
                dispatch({ type: "add_message", message: limitMsg });
                dispatch({ type: "set_loading", loading: false });
                return;
              }

              const tool = tools.find((t) => t.name === tc.name);
              if (!tool) {
                const errMsg = createMessage(
                  "assistant",
                  `Unknown tool: ${tc.name}`,
                );
                dispatch({ type: "add_message", message: errMsg });
                continue;
              }

              const needsConfirm = requiresConfirmation(
                tool.method,
                settings.autoExecuteGet,
              );

              if (needsConfirm) {
                const approved = await new Promise<boolean>((resolve) => {
                  dispatch({
                    type: "set_pending_confirmation",
                    pending: {
                      callId: tc.id,
                      toolName: tc.name,
                      method: tool.method,
                      path: tool.path,
                      args: tc.arguments,
                      resolve,
                    },
                  });
                });

                dispatch({ type: "set_pending_confirmation", pending: null });

                if (!approved) {
                  const declinedMsg = createMessage(
                    "tool",
                    "Request declined by user.",
                    {
                      toolCall: { name: tc.name, arguments: tc.arguments },
                    },
                  );
                  dispatch({ type: "add_message", message: declinedMsg });
                  currentMessages = [...currentMessages, declinedMsg];
                  continue;
                }
              }

              let result: ExecutionResult;
              try {
                const apiKey = getApiKeyForProvider(
                  settings,
                  settings.activeProvider as ProviderName,
                );
                const extraHeaders: Record<string, string> = {};
                if (apiKey && settings.baseUrlOverride) {
                  // User might want auth headers; this is a placeholder
                }

                result = await executeApiCall(
                  baseUrl,
                  tool,
                  tc.arguments,
                  extraHeaders,
                );
              } catch (err) {
                const errText =
                  err instanceof Error ? err.message : "API call failed";
                const errMsg = createMessage("tool", errText, {
                  toolCall: { name: tc.name, arguments: tc.arguments },
                });
                dispatch({ type: "add_message", message: errMsg });
                currentMessages = [...currentMessages, errMsg];
                toolCallCount++;
                continue;
              }

              const maskedBody = maskSensitiveFields(result.body);
              const toolMsg = createMessage(
                "tool",
                JSON.stringify(maskedBody, null, 2),
                {
                  toolCall: { name: tc.name, arguments: tc.arguments },
                  toolResult: {
                    status: result.status,
                    statusText: result.statusText,
                    body: maskedBody,
                    duration: result.duration,
                  },
                },
              );

              dispatch({ type: "add_message", message: toolMsg });
              currentMessages = [...currentMessages, toolMsg];
              toolCallCount++;
            }

            // Continue the loop so the AI can process tool results
            continue;
          }

          break;
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "An error occurred";
        dispatch({ type: "set_error", error: message });
        const errMsg = createMessage("assistant", `Error: ${message}`);
        dispatch({ type: "add_message", message: errMsg });
      } finally {
        dispatch({ type: "set_loading", loading: false });
      }
    },
    [state.messages, state.isLoading, tools, baseUrl],
  );

  const clearMessages = useCallback(() => {
    dispatch({ type: "clear_messages" });
  }, []);

  const handleConfirmation = useCallback(
    (approved: boolean) => {
      state.pendingConfirmation?.resolve(approved);
    },
    [state.pendingConfirmation],
  );

  return {
    messages: state.messages,
    isLoading: state.isLoading,
    error: state.error,
    pendingConfirmation: state.pendingConfirmation,
    sendMessage,
    clearMessages,
    handleConfirmation,
  };
}
