/**
 * StickerNest - Robot Chat Panel (3D)
 * ====================================
 *
 * A 3D chat interface for talking to the AI-powered robot companion.
 * Renders as a floating panel in VR/AR space.
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Text, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useRobotAIStore, type RobotMessage } from '../../../../state/useRobotAIStore';

interface RobotChatPanelProps {
  position: [number, number, number];
  visible: boolean;
  onClose: () => void;
  onAction?: (action: string) => void;
  robotName: string;
  personality: 'playful' | 'calm' | 'energetic' | 'shy';
}

// Quick response suggestions based on personality
const quickResponses: Record<string, string[]> = {
  playful: ['Tell me a joke!', 'Let\'s play!', 'Do a trick!', 'What\'s up?'],
  calm: ['How are you?', 'Tell me something wise', 'What do you see?', 'Relax with me'],
  energetic: ['DANCE!', 'Let\'s GO!', 'What\'s exciting?', 'Race me!'],
  shy: ['Hi...', 'Are you okay?', 'What do you like?', 'Tell me a secret'],
};

// Message bubble component
function MessageBubble({
  message,
  position,
  isUser,
}: {
  message: RobotMessage;
  position: [number, number, number];
  isUser: boolean;
}) {
  const bgColor = isUser ? '#4f46e5' : '#1f2937';
  const textColor = '#ffffff';

  return (
    <group position={position}>
      {/* Background */}
      <RoundedBox args={[0.9, 0.15, 0.02]} radius={0.02} position={[isUser ? 0.05 : -0.05, 0, 0]}>
        <meshStandardMaterial color={bgColor} transparent opacity={0.9} />
      </RoundedBox>
      {/* Text */}
      <Text
        position={[isUser ? 0.05 : -0.05, 0, 0.015]}
        fontSize={0.04}
        maxWidth={0.85}
        color={textColor}
        anchorX="center"
        anchorY="middle"
        textAlign={isUser ? 'right' : 'left'}
      >
        {message.content.slice(0, 80)}{message.content.length > 80 ? '...' : ''}
      </Text>
    </group>
  );
}

// Input button component
function InputButton({
  label,
  position,
  onClick,
  width = 0.4,
  color = '#6366f1',
}: {
  label: string;
  position: [number, number, number];
  onClick: () => void;
  width?: number;
  color?: string;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <group position={position}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onPointerEnter={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerLeave={(e) => {
          e.stopPropagation();
          setHovered(false);
        }}
        scale={hovered ? 1.05 : 1}
      >
        <RoundedBox args={[width, 0.1, 0.02]} radius={0.015}>
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={hovered ? 0.4 : 0.2}
          />
        </RoundedBox>
      </mesh>
      <Text
        position={[0, 0, 0.015]}
        fontSize={0.035}
        color="white"
        anchorX="center"
        anchorY="middle"
        maxWidth={width - 0.05}
      >
        {label}
      </Text>
    </group>
  );
}

export function RobotChatPanel({
  position,
  visible,
  onClose,
  onAction,
  robotName,
  personality,
}: RobotChatPanelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [inputText, setInputText] = useState('');
  const [showQuickReplies, setShowQuickReplies] = useState(true);

  // Get store state and actions
  const {
    messages,
    isThinking,
    sendMessage,
    setRobotName,
    setPersonality,
  } = useRobotAIStore();

  // Sync robot name and personality with store
  useEffect(() => {
    setRobotName(robotName);
    setPersonality(personality);
  }, [robotName, personality, setRobotName, setPersonality]);

  // Handle sending a message
  const handleSend = useCallback(async (text: string) => {
    if (!text.trim() || isThinking) return;

    setShowQuickReplies(false);
    const response = await sendMessage(text);

    // If the robot suggested an action, trigger it
    if (response?.action && onAction) {
      onAction(response.action);
    }
  }, [sendMessage, isThinking, onAction]);

  // Animate panel visibility
  useFrame((_, delta) => {
    if (!groupRef.current) return;

    const targetScale = visible ? 1 : 0;
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      delta * 8
    );
  });

  // Get recent messages to display (last 4)
  const recentMessages = messages.slice(-4);

  // Quick replies for this personality
  const quickReplies = quickResponses[personality] || quickResponses.playful;

  if (!visible && groupRef.current?.scale.x < 0.01) return null;

  return (
    <group ref={groupRef} position={position} scale={visible ? 1 : 0}>
      {/* Panel background */}
      <RoundedBox args={[1.2, 1.0, 0.03]} radius={0.03} position={[0, 0, -0.02]}>
        <meshStandardMaterial color="#111827" transparent opacity={0.95} />
      </RoundedBox>

      {/* Header */}
      <group position={[0, 0.4, 0]}>
        <Text
          fontSize={0.06}
          color="#f9fafb"
          anchorX="center"
          anchorY="middle"
        >
          Chat with {robotName}
        </Text>

        {/* Close button */}
        <mesh
          position={[0.5, 0, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
        >
          <circleGeometry args={[0.04, 16]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
        <Text
          position={[0.5, 0, 0.01]}
          fontSize={0.04}
          color="white"
          anchorX="center"
          anchorY="middle"
        >
          X
        </Text>
      </group>

      {/* Messages area */}
      <group position={[0, 0.1, 0]}>
        {recentMessages.map((msg, i) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            position={[0, 0.12 - i * 0.18, 0]}
            isUser={msg.role === 'user'}
          />
        ))}

        {/* Thinking indicator */}
        {isThinking && (
          <group position={[0, 0.12 - recentMessages.length * 0.18, 0]}>
            <Text
              fontSize={0.04}
              color="#9ca3af"
              anchorX="center"
              anchorY="middle"
            >
              {robotName} is thinking...
            </Text>
          </group>
        )}

        {/* Empty state */}
        {messages.length === 0 && !isThinking && (
          <Text
            position={[0, 0, 0]}
            fontSize={0.045}
            color="#6b7280"
            anchorX="center"
            anchorY="middle"
            maxWidth={1}
            textAlign="center"
          >
            Say hi to {robotName}!{'\n'}Tap a quick reply below
          </Text>
        )}
      </group>

      {/* Quick replies */}
      {showQuickReplies && (
        <group position={[0, -0.25, 0]}>
          <Text
            position={[0, 0.08, 0]}
            fontSize={0.035}
            color="#9ca3af"
            anchorX="center"
          >
            Quick replies:
          </Text>
          {quickReplies.map((reply, i) => (
            <InputButton
              key={reply}
              label={reply}
              position={[(i % 2 === 0 ? -0.25 : 0.25), -0.02 - Math.floor(i / 2) * 0.12, 0]}
              onClick={() => handleSend(reply)}
              width={0.45}
              color={isThinking ? '#4b5563' : '#6366f1'}
            />
          ))}
        </group>
      )}

      {/* Custom input area - show after first message */}
      {!showQuickReplies && (
        <group position={[0, -0.35, 0]}>
          {/* Preset responses */}
          <InputButton
            label="More options"
            position={[-0.25, 0, 0]}
            onClick={() => setShowQuickReplies(true)}
            width={0.45}
            color="#374151"
          />
          <InputButton
            label="Clear chat"
            position={[0.25, 0, 0]}
            onClick={() => {
              useRobotAIStore.getState().clearConversation();
              setShowQuickReplies(true);
            }}
            width={0.45}
            color="#7c3aed"
          />
        </group>
      )}

      {/* Personality indicator */}
      <Text
        position={[0, -0.45, 0]}
        fontSize={0.03}
        color="#6b7280"
        anchorX="center"
      >
        Mood: {personality} | Powered by AI
      </Text>
    </group>
  );
}

export default RobotChatPanel;
