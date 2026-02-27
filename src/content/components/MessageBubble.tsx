import ReactMarkdown from 'react-markdown';
import type { ChatMessage } from '../../shared/messages';
import { ToolResultCard } from './ToolResultCard';

interface MessageBubbleProps {
  message: ChatMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  if (message.role === 'tool' && message.toolResult) {
    return (
      <ToolResultCard
        toolName={message.toolCall?.name ?? 'unknown'}
        method={message.toolResult.status >= 0 ? 'API' : 'ERROR'}
        result={message.toolResult}
        args={message.toolCall?.arguments}
      />
    );
  }

  if (message.role === 'tool') {
    return (
      <div className="message message--assistant">
        <code>{message.content}</code>
      </div>
    );
  }

  if (message.role === 'user') {
    return (
      <div className="message message--user">
        {message.content}
      </div>
    );
  }

  const isError = message.content.startsWith('Error:');

  return (
    <div className={`message ${isError ? 'message--error' : 'message--assistant'}`}>
      <ReactMarkdown>{message.content}</ReactMarkdown>
    </div>
  );
}
