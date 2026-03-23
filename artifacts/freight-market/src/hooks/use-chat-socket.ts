import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";

interface Message {
  id: string;
  proposalId?: string | null;
  assignmentId?: string | null;
  interestId?: string | null;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  createdAt: string;
}

interface UseChatSocketOptions {
  token: string | null;
  enabled: boolean;
  roomId: string | undefined;
  proposalId?: string;
  assignmentId?: string;
  interestId?: string;
}

interface UseChatSocketResult {
  messages: Message[];
  connected: boolean;
  isLoading: boolean;
  typingUser: string | null;
  sendMessage: (content: string) => void;
  emitTyping: () => void;
}

export function useChatSocket({
  token,
  enabled,
  roomId,
  proposalId,
  assignmentId,
  interestId,
}: UseChatSocketOptions): UseChatSocketResult {
  const socketRef = useRef<Socket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [connected, setConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const typingTimeout = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!enabled || !token || !roomId) return;

    setIsLoading(true);
    setMessages([]);

    const socket = io({
      path: "/api/socket.io",
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join_room", { roomId, proposalId, assignmentId, interestId });
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("init_messages", ({ messages: msgs }: { messages: Message[]; roomId: string }) => {
      setMessages(msgs);
      setIsLoading(false);
    });

    socket.on("new_message", (msg: Message) => {
      setMessages(prev => {
        if (prev.some(m => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    });

    socket.on("user_typing", ({ userName }: { userName: string }) => {
      setTypingUser(userName);
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
      typingTimeout.current = setTimeout(() => setTypingUser(null), 2500);
    });

    socket.on("error", (err: { message: string }) => {
      console.error("[ChatSocket] Error:", err.message);
      setIsLoading(false);
    });

    return () => {
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
      socket.emit("leave_room", { roomId });
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
      setMessages([]);
      setIsLoading(false);
    };
  }, [enabled, token, roomId]);

  const sendMessage = useCallback((content: string) => {
    if (!socketRef.current?.connected || !roomId || !content.trim()) return;
    socketRef.current.emit("send_message", {
      roomId,
      content: content.trim(),
      proposalId,
      assignmentId,
      interestId,
    });
  }, [roomId, proposalId, assignmentId, interestId]);

  const emitTyping = useCallback(() => {
    if (!socketRef.current?.connected || !roomId) return;
    socketRef.current.emit("typing", { roomId });
  }, [roomId]);

  return { messages, connected, isLoading, typingUser, sendMessage, emitTyping };
}
