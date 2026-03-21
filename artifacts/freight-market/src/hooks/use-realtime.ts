import { useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

type RealtimeEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

export function useRealtimeTable(
  table: string,
  event: RealtimeEvent = "*",
  onEvent: (payload: any) => void,
  filter?: string
) {
  const stableCallback = useCallback(onEvent, []);

  useEffect(() => {
    const channelName = `${table}-${event}-${filter ?? "all"}-${Date.now()}`;
    let channel = supabase.channel(channelName).on(
      "postgres_changes" as any,
      { event, schema: "public", table, filter },
      stableCallback
    );

    const sub = channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, event, filter]);
}
