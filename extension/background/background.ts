// Listen for installation
chrome.runtime.onInstalled.addListener(() => {
  console.log('Amadeus Chat Extension installed');
});

interface ChatMessage {
  query: string;
  chatHistory: Array<{ role: string; content: string; }>;
}

interface APIResponse {
  answer: string;
  relevantChunks: Array<any>;
}

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'CHAT_MESSAGE') {
    // Make API call to RAG endpoint
    fetch('https://amadeus-rag-api-production.up.railway.app/api/rag/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: request.message,
        chatHistory: [] // For now sending empty chat history, can be enhanced later
      })
    })
    .then(response => response.json())
    .then((data: APIResponse) => {
      console.log('API Response:', data);
      if (data.answer) {
        sendResponse({ reply: data.answer });
      } else {
        sendResponse({ reply: 'Sorry, I could not process your request.' });
      }
    })
    .catch(error => {
      console.error('API Error:', error);
      sendResponse({ reply: 'Sorry, I encountered an error while processing your request.' });
    });

    return true; // Required for async response
  }
  return true;
}); 