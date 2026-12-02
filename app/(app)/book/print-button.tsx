"use client";

import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button type="button" variant="soft" size="sm" onClick={() => window.print()}>
      📖 Cetak / simpan PDF
    </Button>
  );
}
