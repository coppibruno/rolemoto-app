"use client";

import { useCallback, useEffect, useState } from "react";
import { marketplaceService } from "@/app/(app)/marketplace/services/marketplace.service";
import type { ConversaMarketplace } from "@/types/marketplace";

/** SPEC 092 AM12 — conversas do Marketplace (comprando e vendendo juntas) na caixa única, seção Anúncios. */
export const useConversasAnuncios = (habilitado: boolean) => {
  const [conversas, setConversas] = useState<ConversaMarketplace[] | null>(null);
  const [erro, setErro] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [comprando, vendendo] = await Promise.all([
        marketplaceService.conversas("comprando"),
        marketplaceService.conversas("vendendo"),
      ]);
      const vistas = new Set<string>();
      const juntas = [...comprando.conversas, ...vendendo.conversas]
        .filter((c) => (vistas.has(c.id) ? false : (vistas.add(c.id), true)))
        .sort((a, b) => Date.parse(b.ultimaMensagemEm) - Date.parse(a.ultimaMensagemEm));
      setConversas(juntas);
      setErro(false);
    } catch {
      setErro(true);
    }
  }, []);

  useEffect(() => {
    if (!habilitado) return;
    void carregar();
  }, [habilitado, carregar]);

  return { conversas, erro, recarregar: carregar };
};
