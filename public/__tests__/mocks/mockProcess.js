// Mock process.send for IPC communication
const mockProcessSend = jest.fn();

// Store sent messages for assertions
mockProcessSend.sentMessages = [];

// Override the mock implementation to store messages
mockProcessSend.mockImplementation((message) => {
  mockProcessSend.sentMessages.push(message);
});

// Helper to get messages by type
mockProcessSend.getMessagesByType = (type) => {
  return mockProcessSend.sentMessages.filter(msg => msg.type === type);
};

// Helper to get the last message
mockProcessSend.getLastMessage = () => {
  return mockProcessSend.sentMessages[mockProcessSend.sentMessages.length - 1];
};

// Helper to reset
mockProcessSend.reset = () => {
  mockProcessSend.mockClear();
  mockProcessSend.sentMessages = [];
};

// Helper to check if a message type was sent
mockProcessSend.wasTypeSent = (type) => {
  return mockProcessSend.sentMessages.some(msg => msg.type === type);
};

export default mockProcessSend;