"use client";

import { useState } from "react";
import { Loader2Icon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminProducts } from "@/lib/fake-admin-data";

export function ReindexButton() {
  const [busy, setBusy] = useState(false);

  function reindex() {
    setBusy(true);
    // Fake job: the real one re-embeds product text for AI search.
    setTimeout(() => {
      setBusy(false);
      toast.success("Embeddings reindexed", { description: `${adminProducts.length} products re-embedded for search.` });
    }, 1600);
  }

  return (
    <Button variant="outline" onClick={reindex} disabled={busy}>
      {busy ? <Loader2Icon className="animate-spin" /> : <SparklesIcon />}
      {busy ? "Reindexing…" : "Reindex embeddings"}
    </Button>
  );
}
