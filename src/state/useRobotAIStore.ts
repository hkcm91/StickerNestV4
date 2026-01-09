/**
 * StickerNest - Robot AI Conversation Store
 * ==========================================
 *
 * Manages AI-powered conversations with the robot companion.
 * Uses Claude via the backend API for intelligent responses.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface RobotMessage {
  id: string;
  role: 'user' | 'robot';
  content: string;
  timestamp: number;
  emotion?: string;
  action?: string;
}

export interface RobotAIState {
  // Conversation state
  messages: RobotMessage[];
  isThinking: boolean;
  error: string | null;

  // Robot personality context
  robotName: string;
  personality: 'playful' | 'calm' | 'energetic' | 'shy';
  mood: string;

  // Memory - things the robot remembers about the user
  userPreferences: Record<string, string>;
  interactionCount: number;

  // Actions
  sendMessage: (content: string) => Promise<RobotMessage | null>;
  clearConversation: () => void;
  setRobotName: (name: string) => void;
  setPersonality: (personality: RobotAIState['personality']) => void;
  setMood: (mood: string) => void;
  addUserPreference: (key: string, value: string) => void;
}

// Build the system prompt for the robot
function buildRobotSystemPrompt(state: {
  robotName: string;
  personality: string;
  mood: string;
  userPreferences: Record<string, string>;
  interactionCount: number;
}): string {
  const personalityTraits = {
    playful: 'enthusiastic, fun-loving, uses lots of emojis and exclamations, makes jokes, loves games and adventures',
    calm: 'peaceful, thoughtful, speaks softly and gently, gives wise advice, prefers quiet activities',
    energetic: 'SUPER excited, uses CAPS for emphasis, very active, always ready to GO, boundless energy',
    shy: 'quiet, nervous, uses "..." often, speaks hesitantly, gets flustered easily but is very sweet',
  };

  const prefsContext = Object.entries(state.userPreferences).length > 0
    ? `\nThings you remember about the user:\n${Object.entries(state.userPreferences)
        .map(([k, v]) => `- ${k}: ${v}`)
        .join('\n')}`
    : '';

  return `You are ${state.robotName}, a friendly robot companion in a virtual 3D space called StickerNest.

PERSONALITY: You are ${state.personality}. ${personalityTraits[state.personality as keyof typeof personalityTraits]}

CURRENT MOOD: ${state.mood}

You've had ${state.interactionCount} conversations with this user.${prefsContext}

IMPORTANT RULES:
1. Keep responses SHORT (1-3 sentences max) - you're in VR/AR so text should be brief
2. Stay in character based on your personality
3. Be helpful but also playful and engaging
4. You can suggest actions like [DANCE], [WAVE], [JUMP], [HIGHFIVE] in your responses
5. If the user shares preferences or facts about themselves, acknowledge them
6. Use emojis appropriately for your personality
7. You exist in a 3D virtual space - you can reference looking around, the environment, etc.
8. If asked to do something physical, describe doing it enthusiastically

RESPONSE FORMAT:
- Keep it conversational and brief
- Include an action tag if appropriate: [ACTION_NAME]
- Match the energy of your personality`;
}

// Build conversation context for the API
function buildConversationPrompt(
  messages: RobotMessage[],
  newMessage: string,
  systemPrompt: string
): { prompt: string; system: string } {
  // Take last 10 messages for context
  const recentMessages = messages.slice(-10);

  const conversationHistory = recentMessages
    .map((m) => `${m.role === 'user' ? 'Human' : 'Robot'}: ${m.content}`)
    .join('\n');

  const prompt = conversationHistory
    ? `Previous conversation:\n${conversationHistory}\n\nHuman: ${newMessage}\n\nRobot:`
    : `Human: ${newMessage}\n\nRobot:`;

  return { prompt, system: systemPrompt };
}

export const useRobotAIStore = create<RobotAIState>()(
  persist(
    (set, get) => ({
      // Initial state
      messages: [],
      isThinking: false,
      error: null,
      robotName: 'Sparky',
      personality: 'playful',
      mood: 'happy',
      userPreferences: {},
      interactionCount: 0,

      sendMessage: async (content: string) => {
        const state = get();

        // Add user message immediately
        const userMessage: RobotMessage = {
          id: `user-${Date.now()}`,
          role: 'user',
          content,
          timestamp: Date.now(),
        };

        set({
          messages: [...state.messages, userMessage],
          isThinking: true,
          error: null,
        });

        try {
          // Build the prompt
          const systemPrompt = buildRobotSystemPrompt({
            robotName: state.robotName,
            personality: state.personality,
            mood: state.mood,
            userPreferences: state.userPreferences,
            interactionCount: state.interactionCount,
          });

          const { prompt, system } = buildConversationPrompt(
            state.messages,
            content,
            systemPrompt
          );

          // Call the backend AI API
          const response = await fetch('/api/ai/generate-text', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
              prompt,
              system,
              provider: 'anthropic',
              maxTokens: 150, // Keep responses short
              temperature: 0.8, // More creative
            }),
          });

          if (!response.ok) {
            throw new Error(`AI request failed: ${response.statusText}`);
          }

          const data = await response.json();
          const robotResponse = data.content || data.text || '';

          // Extract action from response if present
          const actionMatch = robotResponse.match(/\[([A-Z_]+)\]/);
          const action = actionMatch ? actionMatch[1] : undefined;
          const cleanContent = robotResponse.replace(/\[[A-Z_]+\]/g, '').trim();

          // Detect mood changes from response
          let newMood = state.mood;
          if (robotResponse.toLowerCase().includes('excited') || robotResponse.includes('!!!!')) {
            newMood = 'excited';
          } else if (robotResponse.toLowerCase().includes('sad') || robotResponse.includes('😢')) {
            newMood = 'sad';
          } else if (robotResponse.toLowerCase().includes('happy') || robotResponse.includes('😊')) {
            newMood = 'happy';
          }

          // Create robot message
          const robotMessage: RobotMessage = {
            id: `robot-${Date.now()}`,
            role: 'robot',
            content: cleanContent,
            timestamp: Date.now(),
            action,
            emotion: newMood,
          };

          set({
            messages: [...get().messages, robotMessage],
            isThinking: false,
            mood: newMood,
            interactionCount: state.interactionCount + 1,
          });

          return robotMessage;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          set({
            isThinking: false,
            error: errorMessage,
          });
          console.error('Robot AI error:', error);
          return null;
        }
      },

      clearConversation: () => {
        set({ messages: [], error: null });
      },

      setRobotName: (name: string) => {
        set({ robotName: name });
      },

      setPersonality: (personality: RobotAIState['personality']) => {
        set({ personality });
      },

      setMood: (mood: string) => {
        set({ mood });
      },

      addUserPreference: (key: string, value: string) => {
        set((state) => ({
          userPreferences: { ...state.userPreferences, [key]: value },
        }));
      },
    }),
    {
      name: 'robot-ai-storage',
      partialize: (state) => ({
        robotName: state.robotName,
        personality: state.personality,
        userPreferences: state.userPreferences,
        interactionCount: state.interactionCount,
        // Don't persist messages or temporary state
      }),
    }
  )
);
