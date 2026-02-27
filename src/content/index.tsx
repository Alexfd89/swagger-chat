import { createRoot } from 'react-dom/client';
import { App } from './App';
import chatStyles from './styles/chat.css?inline';

function mount() {
  const host = document.createElement('div');
  host.id = 'swagger-chat-root';
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = chatStyles;
  shadow.appendChild(style);

  const container = document.createElement('div');
  shadow.appendChild(container);

  const root = createRoot(container);
  root.render(<App />);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mount);
} else {
  mount();
}
