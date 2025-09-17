/// <reference types="chrome"/>

declare namespace chrome {
  export const runtime: {
    getURL(path: string): string;
    onInstalled: {
      addListener(callback: () => void): void;
    };
    onMessage: {
      addListener(
        callback: (
          message: any,
          sender: chrome.runtime.MessageSender,
          sendResponse: (response?: any) => void
        ) => void
      ): void;
    };
  };
} 