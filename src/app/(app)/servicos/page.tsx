"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** SPEC 076 CR1 — a lista virou a aba Serviços do Explorar. */
const ServicosPage = () => {
  const router = useRouter();
  useEffect(() => {
    router.replace("/explorar?aba=servicos");
  }, [router]);
  return null;
};

export default ServicosPage;
