import { useEffect, useRef, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Send, MessageSquare, ArrowRight, Wifi, WifiOff } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { format, isToday, isYesterday, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useChatSocket } from "@/hooks/use-chat-socket";
import { useState } from "react";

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

interface ChatModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposalId?: string;
  assignmentId?: string;
  interestId?: string;
  cargoTitle: string;
  cargoOrigin?: string;
  cargoDestination?: string;
  proposalValue?: number;
  otherPartyName: string;
  chatLabel?: string;
}

function dateSeparatorLabel(date: Date) {
  if (isToday(date)) return "Hoje";
  if (isYesterday(date)) return "Ontem";
  return format(date, "dd 'de' MMMM", { locale: ptBR });
}

function roleColor(role: string) {
  if (role === "embarcador") return "text-blue-500";
  if (role === "transportadora") return "text-purple-500";
  return "text-emerald-500";
}

function roleBadgeBg(role: string) {
  if (role === "embarcador") return "bg-blue-50 text-blue-600 border-blue-100";
  if (role === "transportadora") return "bg-purple-50 text-purple-600 border-purple-100";
  return "bg-emerald-50 text-emerald-600 border-emerald-100";
}

function RoleLabel({ role }: { role: string }) {
  const map: Record<string, string> = { embarcador: "Embarcador", transportadora: "Transportadora", motorista: "Motorista" };
  return (
    <span className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded-full border inline-block", roleBadgeBg(role))}>
      {map[role] ?? role}
    </span>
  );
}

function TypingIndicator({ userName }: { userName: string }) {
  return (
    <div className="flex justify-start items-end gap-2">
      <div className="bg-white border border-slate-100 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
        <div className="flex gap-1 items-center h-4">
          {[0, 1, 2].map(i => (
            <span
              key={i}
              className="w-2 h-2 rounded-full bg-slate-300 inline-block animate-bounce"
              style={{ animationDelay: `${i * 0.18}s`, animationDuration: "1s" }}
            />
          ))}
        </div>
      </div>
      <span className="text-[10px] text-slate-400 mb-1">{userName} está digitando...</span>
    </div>
  );
}

export function ChatModal({
  open,
  onOpenChange,
  proposalId,
  assignmentId,
  interestId,
  cargoTitle,
  cargoOrigin,
  cargoDestination,
  proposalValue,
  otherPartyName,
  chatLabel,
}: ChatModalProps) {
  const { user, token } = useAuth();
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevCountRef = useRef(0);

  const roomId = proposalId ?? assignmentId ?? interestId;

  const { messages, connected, isLoading, typingUser, sendMessage, emitTyping } = useChatSocket({
    token,
    enabled: open,
    roomId,
    proposalId,
    assignmentId,
    interestId,
  });

  const scrollToBottom = useCallback((smooth = true) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "instant" });
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    const wasAtBottom = messages.length !== prevCountRef.current;
    prevCountRef.current = messages.length;
    scrollToBottom(wasAtBottom);
  }, [messages.length]);

  const adjustHeight = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "42px";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    adjustHeight();
    emitTyping();
  };

  const send = async () => {
    if (!input.trim() || sending || !connected) return;
    const text = input.trim();
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "42px";
    setSending(true);
    sendMessage(text);
    setSending(false);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const grouped = messages.reduce<{ date: Date; msgs: Message[] }[]>((acc, msg) => {
    const d = new Date(msg.createdAt);
    const last = acc[acc.length - 1];
    if (!last || !isSameDay(last.date, d)) {
      acc.push({ date: d, msgs: [msg] });
    } else {
      last.msgs.push(msg);
    }
    return acc;
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] p-0 overflow-hidden rounded-3xl flex flex-col max-h-[88vh]">

        {/* Header */}
        <div className="bg-gradient-to-r from-primary to-primary/80 px-5 py-4 shrink-0">
          <DialogHeader>
            <DialogTitle className="text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-bold text-base leading-tight">{otherPartyName}</span>
                    {chatLabel && (
                      <span className="text-[10px] bg-white/25 px-2 py-0.5 rounded-full font-bold tracking-wide">
                        {chatLabel}
                      </span>
                    )}
                    {/* Connection status indicator */}
                    <span className={cn(
                      "flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full",
                      connected ? "bg-emerald-500/30 text-emerald-100" : "bg-white/20 text-white/60"
                    )}>
                      {connected
                        ? <><Wifi className="w-2.5 h-2.5" /> Ao vivo</>
                        : <><WifiOff className="w-2.5 h-2.5" /> Conectando...</>
                      }
                    </span>
                  </div>
                  <p className="text-white/75 text-xs font-medium truncate mt-0.5">{cargoTitle}</p>
                </div>
              </div>
              {(cargoOrigin || proposalValue != null) && (
                <div className="flex items-center gap-3 mt-3 bg-white/10 rounded-xl px-3 py-2">
                  {cargoOrigin && cargoDestination && (
                    <div className="flex items-center gap-1.5 text-xs text-white/80 flex-1 min-w-0">
                      <span className="truncate">{cargoOrigin}</span>
                      <ArrowRight className="w-3 h-3 shrink-0 opacity-60" />
                      <span className="truncate">{cargoDestination}</span>
                    </div>
                  )}
                  {proposalValue != null && (
                    <span className="text-xs font-bold text-white shrink-0">{formatCurrency(proposalValue)}</span>
                  )}
                </div>
              )}
            </DialogTitle>
          </DialogHeader>
        </div>

        {/* Messages */}
        <div
          className="flex-1 overflow-y-auto px-4 py-4 space-y-1 bg-slate-50 min-h-0"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(0,0,0,0.03) 1px, transparent 0)", backgroundSize: "24px 24px" }}
        >
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-center">
              <div className="w-16 h-16 rounded-3xl bg-white shadow-sm border border-slate-100 flex items-center justify-center mb-3">
                <MessageSquare className="w-8 h-8 text-slate-300" />
              </div>
              <p className="text-sm font-semibold text-slate-500">Nenhuma mensagem ainda</p>
              <p className="text-xs text-slate-400 mt-1">Inicie a conversa abaixo!</p>
            </div>
          ) : (
            grouped.map(({ date, msgs: dayMsgs }) => (
              <div key={date.toISOString()}>
                {/* Date separator */}
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 bg-white rounded-full border border-slate-100 shadow-sm">
                    {dateSeparatorLabel(date)}
                  </span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>

                <div className="space-y-1">
                  {dayMsgs.map((msg, idx) => {
                    const isMe = msg.senderId === user?.id;
                    const nextMsg = dayMsgs[idx + 1];
                    const prevMsg = dayMsgs[idx - 1];
                    const isLastInGroup = !nextMsg || nextMsg.senderId !== msg.senderId;
                    const isFirstInGroup = !prevMsg || prevMsg.senderId !== msg.senderId;
                    const showName = !isMe && isFirstInGroup;

                    return (
                      <div key={msg.id} className={cn("flex flex-col", isMe ? "items-end" : "items-start", isLastInGroup ? "mb-2" : "mb-0.5")}>
                        {showName && (
                          <div className="flex items-center gap-1.5 mb-1 ml-1">
                            <span className={cn("text-xs font-bold", roleColor(msg.senderRole))}>{msg.senderName}</span>
                            <RoleLabel role={msg.senderRole} />
                          </div>
                        )}
                        <div className={cn(
                          "max-w-[78%] px-4 py-2.5 shadow-sm",
                          isMe
                            ? cn("bg-primary text-white",
                                isFirstInGroup && isLastInGroup ? "rounded-2xl rounded-br-sm"
                                  : isFirstInGroup ? "rounded-2xl rounded-br-sm"
                                    : isLastInGroup ? "rounded-2xl rounded-br-sm"
                                      : "rounded-2xl rounded-r-sm")
                            : cn("bg-white text-foreground border border-slate-100",
                                isFirstInGroup && isLastInGroup ? "rounded-2xl rounded-bl-sm"
                                  : isFirstInGroup ? "rounded-2xl rounded-bl-sm"
                                    : isLastInGroup ? "rounded-2xl rounded-bl-sm"
                                      : "rounded-2xl rounded-l-sm")
                        )}>
                          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{msg.content}</p>
                          <p className={cn("text-[10px] mt-1 select-none", isMe ? "text-right text-primary-foreground/50" : "text-right text-slate-400")}>
                            {format(new Date(msg.createdAt), "HH:mm")}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}

          {typingUser && <TypingIndicator userName={typingUser} />}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="shrink-0 border-t border-slate-100 bg-white px-4 py-3">
          <div className="flex gap-2 items-end">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKey}
              rows={1}
              placeholder={connected ? "Mensagem... (Enter para enviar)" : "Conectando..."}
              disabled={!connected}
              className="flex-1 resize-none rounded-2xl border border-input bg-slate-50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all overflow-y-auto disabled:opacity-50"
              style={{ minHeight: "42px", maxHeight: "120px" }}
            />
            <Button
              size="icon"
              className={cn(
                "h-[42px] w-[42px] rounded-2xl shadow-md shadow-primary/20 shrink-0 transition-all",
                input.trim() && connected ? "bg-primary hover:bg-primary/90 scale-100" : "bg-slate-200 hover:bg-slate-200 scale-95 cursor-not-allowed"
              )}
              onClick={send}
              disabled={!input.trim() || sending || !connected}
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
          <p className="text-[10px] text-slate-400 mt-2 text-center">
            Conversa em tempo real com {otherPartyName}
          </p>
        </div>

      </DialogContent>
    </Dialog>
  );
}
