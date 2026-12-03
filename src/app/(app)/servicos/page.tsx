"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { STORAGE_ABA } from "../feed/constants";

/** SPEC 076 CR1 — a lista virou a aba Serviços do Explorar. */
const ServicosPage = () => {
  const router = useRouter();
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_ABA, "servicos");
    } catch {
      /* ignore */
    }
    router.replace("/explorar");
  }, [router]);
  return null;
};

export default ServicosPage;
