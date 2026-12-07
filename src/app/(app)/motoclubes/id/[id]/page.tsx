"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motoclubeService } from "../../services/motoclube.service";

type Props = { params: Promise<{ id: string }> };

/** Chip da foto com marca do clube: resolve o slug pelo id. */
const ClubePorIdPage = ({ params }: Props) => {
  const { id } = use(params);
  const router = useRouter();
  const [erro, setErro] = useState(false);
  useEffect(() => {
    motoclubeService
      .slugPorId(id)
      .then((r) => router.replace(`/motoclubes/${r.slug}`))
      .catch(() => setErro(true));
  }, [id, router]);
  return <main style={{ padding: 24 }}>{erro ? "Motoclube não encontrado." : null}</main>;
};

export default ClubePorIdPage;
