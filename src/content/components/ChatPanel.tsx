import type { ChatMessage } from '../../shared/messages';
import { MessageList } from './MessageList';
import { InputBar } from './InputBar';
import { ConfirmDialog } from './ConfirmDialog';

interface PendingConfirmation {
  callId: string;
  toolName: string;
  method: string;
  path: string;
  args: Record<string, unknown>;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  specTitle: string;
  specEndpointCount: number;
  pendingConfirmation: PendingConfirmation | null;
  onSend: (text: string) => void;
  onClear: () => void;
  onClose: () => void;
  onConfirm: (approved: boolean) => void;
}

export function ChatPanel({
  messages,
  isLoading,
  error,
  specTitle,
  specEndpointCount,
  pendingConfirmation,
  onSend,
  onClear,
  onClose,
  onConfirm,
}: ChatPanelProps) {
  return (
    <div className="chat-panel">
      <div className="panel-header">
        <div className="panel-header-title">
          <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" />
          </svg>
          Swagger Chat
        </div>
        <div className="panel-header-actions">
          <button className="panel-header-btn" onClick={onClear} title="Clear chat">
            <svg viewBox="0 0 24 24">
              <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
            </svg>
          </button>
          <button className="panel-header-btn" onClick={onClose} title="Close">
            <svg viewBox="0 0 24 24">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>
        </div>
      </div>

      {error ? (
        <div className="status-bar status-bar--error">
          <span className="status-dot" />
          {error}
        </div>
      ) : (
        <div className="status-bar">
          <span className="status-dot" />
          {specTitle} &middot; {specEndpointCount} endpoints
        </div>
      )}

      <MessageList messages={messages} isLoading={isLoading} />

      <InputBar onSend={onSend} disabled={isLoading} />

      {pendingConfirmation && (
        <ConfirmDialog
          method={pendingConfirmation.method}
          path={pendingConfirmation.path}
          toolName={pendingConfirmation.toolName}
          args={pendingConfirmation.args}
          onConfirm={() => onConfirm(true)}
          onCancel={() => onConfirm(false)}
        />
      )}
    </div>
  );
}
