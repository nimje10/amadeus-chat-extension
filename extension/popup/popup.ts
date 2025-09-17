interface Message {
  text: string;
  type: 'user' | 'assistant';
}

class ChatUI {
  private messagesContainer: HTMLElement | null = null;
  private messageInput: HTMLInputElement | null = null;
  private sendButton: HTMLButtonElement | null = null;
  private messages: Message[] = [];

  constructor() {
    console.log('ChatUI constructor called');
    this.initializeElements();
    this.setupEventListeners();
  }

  private initializeElements() {
    this.messagesContainer = document.getElementById('messages');
    this.messageInput = document.getElementById('message-input') as HTMLInputElement;
    this.sendButton = document.getElementById('send-button') as HTMLButtonElement;

    if (!this.messagesContainer || !this.messageInput || !this.sendButton) {
      console.error('Required elements not found:', {
        messagesContainer: !!this.messagesContainer,
        messageInput: !!this.messageInput,
        sendButton: !!this.sendButton
      });
    }
  }

  private setupEventListeners() {
    console.log('Setting up event listeners');
    
    if (this.sendButton) {
      this.sendButton.onclick = (e) => {
        e.preventDefault();
        console.log('Send button clicked');
        this.sendMessage();
      };
    }

    if (this.messageInput) {
      this.messageInput.onkeypress = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          console.log('Enter key pressed');
          this.sendMessage();
        }
      };
    }
  }

  private async sendMessage() {
    if (!this.messageInput || !this.messagesContainer) return;

    const text = this.messageInput.value.trim();
    console.log('Attempting to send message:', text);
    
    if (!text) return;

    // Add user message
    this.addMessage({ text, type: 'user' });
    this.messageInput.value = '';

    try {
      // Send message to background script
      const response = await chrome.runtime.sendMessage({
        type: 'CHAT_MESSAGE',
        message: text
      });

      console.log('Received response:', response);

      // Add assistant response
      if (response && response.reply) {
        this.addMessage({ text: response.reply, type: 'assistant' });
      }
    } catch (error) {
      console.error('Error sending message:', error);
      this.addMessage({
        text: 'Sorry, I encountered an error. Please try again.',
        type: 'assistant'
      });
    }
  }

  private addMessage(message: Message) {
    if (!this.messagesContainer) return;
    
    this.messages.push(message);
    
    const messageElement = document.createElement('div');
    messageElement.className = `message ${message.type}`;
    
    // Convert newlines to <br> tags and preserve whitespace
    const formattedText = message.text.split('\n').map(line => {
      // Preserve leading spaces by replacing them with non-breaking spaces
      return line.replace(/^ +/, match => '\u00A0'.repeat(match.length));
    }).join('<br>');
    
    messageElement.innerHTML = formattedText;
    messageElement.style.whiteSpace = 'pre-wrap';
    
    this.messagesContainer.appendChild(messageElement);
    this.scrollToBottom();
  }

  private scrollToBottom() {
    if (this.messagesContainer) {
      this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }
  }
}

// Initialize when the DOM is loaded
console.log('Script loaded, document.readyState:', document.readyState);

function init() {
  console.log('Initializing ChatUI');
  const chat = new ChatUI();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
} 