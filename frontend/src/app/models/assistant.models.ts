export interface AssistantAnswer {
  answer: string;
}

export interface AssistantChatMessage {
  role: 'user' | 'assistant';
  content: string;
}
