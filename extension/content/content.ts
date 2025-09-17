// Function to create and inject the chat widget
function createChatWidget() {
  // Create the chat button
  const chatButton = document.createElement('div');
  chatButton.id = 'amadeus-chat-button';
  chatButton.innerHTML = `
    <div class="chat-icon">
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
    </div>
  `;

  // Create the chat container
  const chatContainer = document.createElement('div');
  chatContainer.id = 'amadeus-chat-container';
  chatContainer.style.display = 'none';

  // Create the iframe that will load our Next.js app
  const chatFrame = document.createElement('iframe');
  chatFrame.id = 'amadeus-chat-frame';
  chatFrame.src = chrome.runtime.getURL('popup/index.html');
  chatContainer.appendChild(chatFrame);

  // Add click handler to toggle chat
  chatButton.addEventListener('click', () => {
    const isVisible = chatContainer.style.display === 'block';
    chatContainer.style.display = isVisible ? 'none' : 'block';
    chatButton.classList.toggle('active');
  });

  // Append elements to body
  document.body.appendChild(chatButton);
  document.body.appendChild(chatContainer);
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', createChatWidget);
} else {
  createChatWidget();
} 