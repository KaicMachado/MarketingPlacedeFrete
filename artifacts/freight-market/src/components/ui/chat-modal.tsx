import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Send, MessageSquare, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Message {
  id: string;
  proposalId?: string | null;
  assignmentId?: string | null;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  createdAt: string;
}

interface ChatModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Identificador do canal de chat: EITHER proposalId OR assignmentId
  proposalId?: string;
  assignmentId?: string;
  cargoTitle: string;
  cargoOrigin?: string;
  cargoDestination?: string;
  proposalValue?: number;
  otherPartyName: string;
  // Badge descrevendo o tipo de chat para o usuário
  chatLabel?: string;
}

async function fetchMessages(params: { proposalId?: string; assignmentId?: string }): Promise<Message[]> {
  const qs = params.proposalId
    ? `proposalId=${params.proposalId}`
    : `assignmentId=${params.assignmentId}`;
  const res = await fetch(`/api/messages?${qs}`, { headers: getAuthOptions().headers });
  if (!res.ok) return [];
  return res.json();
}

async function postMessage(params: { proposalId?: string; assignmentId?: string; content: string }): Promise<Message | null> {
  const res = await fetch("/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthOptions().headers },
    body: JSON.stringify(params),
  });
  if (!res.ok) return null;
  return res.json();
}

export function ChatModal({
  open,
  onOpenChange,
  proposalId,
  assignmentId,
  cargoTitle,
  cargoOrigin,
  cargoDestination,
  proposalValue,
  otherPartyName,
  chatLabel,
}: ChatModalProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const channelId = proposalId || assignmentId;

  const load = async () => {
    const msgs = await fetchMessages({ proposalId, assignmentId });
    setMessages(msgs);
  };

  useEffect(() => {
    if (!open || !channelId) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    setMessages([]);
    setLoading(true);
    load().finally(() => setLoading(false));
    intervalRef.current = setInterval(load, 4000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [open, channelId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput("");
    setSending(true);
    const msg = await postMessage({ proposalId, assignmentId, content: text });
    if (msg) setMessages(prev => [...prev, msg]);
    setSending(false);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const roleColor = (role: string) => {
    if (role === "embarcador") return "text-blue-400";
    if (role === "transportadora") return "text-purple-400";
    return "text-emerald-400";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] p-0 overflow-hidden rounded-3xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="bg-primary px-6 py-5 shrink-0">
          <DialogHeader>
            <DialogTitle className="text-white font-display text-lg leading-tight">
              <div className="flex items-center gap-2 mb-1">
                <MessageSquare className="w-5 h-5 opacity-80" />
                <span>Chat com {otherPartyName}</span>
                {chatLabel && (
                  <span className="ml-1 text-xs bg-white/20 px-2.5 py-1 rounded-full font-bold">
                    {chatLabel}
                  </span>
                )}
              </div>
            </DialogTitle>
            <div className="mt-2 text-primary-foreground/80 text-sm space-y-1">
              <p className="font-semibold text-white/90 line-clamp-1">{cargoTitle}</p>
              {cargoOrigin && cargoDestination && (
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="truncate max-w-[140px]">{cargoOrigin}</span>
                  <ArrowRight className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[140px]">{cargoDestination}</span>
                </div>
              )}
              {proposalValue != null && (
                <p className="text-xs font-bold text-white/70">Valor: {formatCurrency(proposalValue)}</p>
              )}
            </div>
          </DialogHeader>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50/60 min-h-0">
          {loading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-center text-slate-400">
              <MessageSquare className="w-10 h-10 text-slate-200 mb-2" />
              <p className="text-sm font-medium">Nenhuma mensagem ainda.</p>
              <p className="text-xs mt-1">Inicie a negociação abaixo!</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = msg.senderId === user?.id;
              return (
                <div key={msg.id} className={cn("flex", isMe ? "justify-end" : "justify-start")}>
                  <div className={cn(
                    "max-w-[78%] rounded-2xl px-4 py-2.5 shadow-sm",
                    isMe
                      ? "bg-primary text-white rounded-br-sm"
                      : "bg-white text-foreground rounded-bl-sm border border-slate-100"
                  )}>
                    {!isMe && (
                      <p className={cn("text-[10px] font-bold uppercase tracking-wider mb-1", roleColor(msg.senderRole))}>
                        {msg.senderName}
                      </p>
                    )}
                    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{msg.content}</p>
                    <p className={cn("text-[10px] mt-1 text-right", isMe ? "text-primary-foreground/60" : "text-slate-400")}>
                      {format(new Date(msg.createdAt), "dd/MM HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="shrink-0 border-t border-slate-100 bg-white px-4 py-3">
          <div className="flex gap-2 items-end">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              rows={1}
              placeholder="Digite sua mensagem... (Enter para enviar)"
              className="flex-1 resize-none rounded-xl border border-input bg-slate-50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 max-h-24 overflow-y-auto"
              style={{ minHeight: "42px" }}
            />
            <Button
              size="icon"
              className="h-[42px] w-[42px] rounded-xl shadow-md shadow-primary/20 shrink-0"
              onClick={send}
              disabled={!input.trim() || sending}
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
          <p className="text-[10px] text-slate-400 mt-1.5 text-center">Visível apenas para você e {otherPartyName} · Histórico salvo</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
