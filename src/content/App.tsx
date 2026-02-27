import { useState } from 'react';
import { ChatBubble } from './components/ChatBubble';
import { ChatPanel } from './components/ChatPanel';
import { useSwaggerSpec } from './hooks/useSwaggerSpec';
import { useChat } from './hooks/useChat';

export function App() {
  const [isOpen, setIsOpen] = useState(false);
  const { spec, tools, baseUrl, loading: specLoading, error: specError } = useSwaggerSpec();
  const {
    messages,
    isLoading,
    error: chatError,
    pendingConfirmation,
    sendMessage,
    clearMessages,
    handleConfirmation,
  } = useChat(tools, baseUrl);

  const statusError = specError ?? chatError;

  return (
    <>
      <ChatBubble onClick={() => setIsOpen(!isOpen)} isOpen={isOpen} />
      {isOpen && (
        <ChatPanel
          messages={messages}
          isLoading={isLoading || specLoading}
          error={statusError}
          specTitle={spec?.title ?? 'Loading...'}
          specEndpointCount={tools.length}
          pendingConfirmation={pendingConfirmation}
          onSend={sendMessage}
          onClear={clearMessages}
          onClose={() => setIsOpen(false)}
          onConfirm={handleConfirmation}
        />
      )}
    </>
  );
}
