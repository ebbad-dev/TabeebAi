import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "../../components/Button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { resetDemoData } from "./api";

export function ResetDemoData({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setBusy(true);
    setError(null);
    try {
      await resetDemoData();
      setOpen(false);
      onDone();
    } catch {
      setError("Reset failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Reset demo data
      </Button>
      {error && <p className="mt-2 text-sm text-error">{error}</p>}
      <ConfirmDialog
        open={open}
        title="Reset demo data?"
        description="This deletes every appointment, chat and change-history entry, and restores the exact original seed data. This cannot be undone."
        confirmLabel="Reset"
        destructive
        busy={busy}
        onConfirm={handleConfirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
