import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatarFaixaHero } from "@/app/(app)/feed/formatar-horario";
import { tituloLocal } from "@/lib/localizacao";
import { TelaConviteRole } from "./components/TelaConviteRole";
import { TelaRoleExclusivo } from "./components/TelaRoleExclusivo";
import { obterRolePublico } from "./services/role-publico.service";

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { id } = await params;
  const role = await obterRolePublico(id);
  if (!role) return { title: "Rolê não encontrado · Rolê Moto" };
  if ("exclusivoMotoclube" in role) {
    return { title: `Rolê exclusivo do ${role.exclusivoMotoclube.sigla} · Rolê Moto` };
  }

  const local = tituloLocal({
    nome: role.localSaidaNome,
    endereco: role.localSaidaEndereco,
  });
  const descricao = `${formatarFaixaHero(role.dataHoraSaida, role.saidaOculta)} · ${local}`;

  return {
    title: `${role.titulo} · Rolê Moto`,
    description: descricao,
    openGraph: {
      title: role.titulo,
      description: descricao,
      url: `/r/${id}`,
      images: role.fotoCapaUrl ? [{ url: role.fotoCapaUrl }] : undefined,
      locale: "pt_BR",
      type: "website",
    },
  };
};

const ConviteRolePage = async ({ params }: Props) => {
  const { id } = await params;
  const role = await obterRolePublico(id);
  if (!role) notFound();
  if ("exclusivoMotoclube" in role) {
    return (
      <main>
        <TelaRoleExclusivo resumo={role} />
      </main>
    );
  }

  return (
    <main>
      <TelaConviteRole role={role} />
    </main>
  );
};

export default ConviteRolePage;
