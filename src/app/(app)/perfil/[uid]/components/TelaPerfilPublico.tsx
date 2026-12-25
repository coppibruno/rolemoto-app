"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { AbasConteudoPerfil } from "../../components/AbasConteudoPerfil";
import { GradeFotos } from "../../components/GradeFotos";
import { ListaAlbunsAutor } from "../../components/ListaAlbunsAutor";
import { useHistoricoPublico } from "../hooks/useHistoricoPublico";
import { usePerfilPublico } from "../hooks/usePerfilPublico";
import { CabecalhoVisaoComunitaria } from "./CabecalhoVisaoComunitaria";
import { CartaoPiloto } from "./CartaoPiloto";
import { EstadoCarregandoPublico } from "./EstadoCarregandoPublico";
import { EstadoErroPublico } from "./EstadoErroPublico";
import { HistoricoPublicoSecao } from "./HistoricoPublico";
import styles from "../perfil-publico.module.css";

type Props = {
  uid: string;
};

export const TelaPerfilPublico = ({ uid }: Props) => {
  const router = useRouter();
  const { usuario, loading: authLoading } = useAuth();
  const { perfil, carregando, naoEncontrado, erro } = usePerfilPublico(uid);
  const historico = useHistoricoPublico(uid);

  useEffect(() => {
    if (authLoading || !usuario || !uid) return;
    if (usuario.uid === uid) {
      router.replace("/perfil");
    }
  }, [authLoading, usuario, uid, router]);

  if (!uid) {
    return <EstadoErroPublico />;
  }

  if (authLoading || (usuario && usuario.uid === uid)) {
    return <EstadoCarregandoPublico />;
  }

  if (carregando) {
    return <EstadoCarregandoPublico />;
  }

  if (naoEncontrado) {
    return <EstadoErroPublico />;
  }

  if (erro || !perfil) {
    return <EstadoErroPublico mensagem={erro ?? undefined} />;
  }

  return (
    <div className={styles.tela}>
      <CabecalhoVisaoComunitaria
        uid={perfil.uid}
        apelido={perfil.apelido}
        titulo={perfil.emMemoria || perfil.organizador?.soFotografo ? "Perfil" : undefined}
      />
      <CartaoPiloto perfil={perfil} />
      <AbasConteudoPerfil
        fotos={<GradeFotos uid={perfil.uid} propria={false} />}
        albuns={perfil.organizador?.fotografo ? <ListaAlbunsAutor uid={perfil.uid} /> : undefined}
        historico={
          <HistoricoPublicoSecao
            historico={historico.historico}
            aba={historico.aba}
            filtroTipo={historico.filtroTipo}
            itens={historico.itens}
            telemetrias={historico.telemetrias}
            modoTelemetria={historico.modoTelemetria}
            mostrarTelemetriaEmTodos={historico.mostrarTelemetriaEmTodos}
            carregando={historico.carregando}
            erro={historico.erro}
            onAba={historico.setAba}
            onFiltroTipo={historico.setFiltroTipo}
          />
        }
      />
    </div>
  );
};
