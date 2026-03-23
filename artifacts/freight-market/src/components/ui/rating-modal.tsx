import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Star, Loader2 } from "lucide-react";
import { getAuthOptions } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface RatingModalProps {
  open: boolean;
  onClose: () => void;
  cargoId: string;
  cargoTitle: string;
  toUserId: string;
  toUserName: string;
  onSuccess?: () => void;
}

export function RatingModal({ open, onClose, cargoId, cargoTitle, toUserId, toUserName, onSuccess }: RatingModalProps) {
  const { token } = useAuth();
  const { toast } = useToast();
  const [score, setScore] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [isPending, setIsPending] = useState(false);

  const labels = ["", "Ruim", "Regular", "Bom", "Muito bom", "Excelente"];

  const handleSubmit = async () => {
    if (score === 0) {
      toast({ title: "Selecione uma nota", description: "Escolha de 1 a 5 estrelas.", variant: "destructive" });
      return;
    }
    setIsPending(true);
    try {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthOptions(token).headers },
        body: JSON.stringify({ cargoId, toUserId, score, comment: comment.trim() || undefined }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Erro ao enviar avaliação");
      }
      toast({ title: "Avaliação enviada!", description: `Você avaliou ${toUserName} com ${score} estrela${score > 1 ? "s" : ""}.` });
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden rounded-3xl">
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 p-6 border-b border-amber-100">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display font-bold flex items-center gap-2">
              <Star className="w-6 h-6 text-amber-500 fill-amber-500" />
              Avaliar Frete Concluído
            </DialogTitle>
            <DialogDescription className="text-base mt-1">
              Como foi sua experiência com <strong className="text-foreground">{toUserName}</strong> no frete "{cargoTitle}"?
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-6">
          <div className="text-center space-y-3">
            <p className="text-sm font-bold text-slate-500 uppercase tracking-wider">Sua Nota</p>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setScore(star)}
                  onMouseEnter={() => setHovered(star)}
                  onMouseLeave={() => setHovered(0)}
                  className="transition-transform hover:scale-110 focus:outline-none"
                >
                  <Star
                    className={cn(
                      "w-10 h-10 transition-all duration-150",
                      (hovered || score) >= star
                        ? "text-amber-400 fill-amber-400"
                        : "text-slate-200 fill-slate-200"
                    )}
                  />
                </button>
              ))}
            </div>
            {(hovered || score) > 0 && (
              <p className="text-sm font-semibold text-amber-600">
                {labels[hovered || score]}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-bold text-foreground mb-2">Comentário (Opcional)</label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              rows={3}
              maxLength={300}
              className="w-full px-4 py-3 rounded-xl border border-input focus:ring-2 focus:ring-primary/50 resize-none shadow-sm text-sm"
              placeholder="Compartilhe sua experiência com a comunidade..."
            />
            <p className="text-xs text-slate-400 mt-1 text-right">{comment.length}/300</p>
          </div>
        </div>

        <DialogFooter className="px-6 pb-6 gap-3 sm:gap-0">
          <Button type="button" variant="outline" className="h-12 rounded-xl" onClick={onClose}>Pular</Button>
          <Button type="button" className="h-12 rounded-xl px-8 shadow-lg shadow-primary/20" onClick={handleSubmit} disabled={isPending}>
            {isPending ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Star className="w-5 h-5 mr-2" />}
            Enviar Avaliação
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
