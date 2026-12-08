import { BotaoAbrirMaps } from "@/components/maps/BotaoAbrirMaps";
import { MapaLeitura } from "@/components/maps/MapaLeitura";
import type { Localizacao } from "@/types/role";
import { TITULO_LOCAL } from "../constants";
import styles from "../evento-detalhe.module.css";

type Props = {
  local: Localizacao;
  /** Evento restrito e quem lê ainda não entrou: sem mapa nem endereço. */
  oculto?: boolean;
};

export const BlocoLocalizacaoEvento = ({ local, oculto }: Props) => {
  const nome = local.nome.trim() || "Local do evento";

  if (oculto) {
    return (
      <section className={styles.card}>
        <h3 className={styles.cardTitulo}>{TITULO_LOCAL}</h3>
        <p className={styles.sigiloEvento}>
          <span className="material-symbols-outlined" aria-hidden>
            lock
          </span>
          {local.endereco}
        </p>
      </section>
    );
  }

  return (
    <section className={styles.card}>
      <h3 className={styles.cardTitulo}>
        {TITULO_LOCAL}
      </h3>
      <div className={styles.enderecoBox}>
        <span className={styles.enderecoNome}>{nome}</span>
        <p className={styles.texto}>{local.endereco}</p>
      </div>
      <div className={styles.mapa}>
        <MapaLeitura
          marcadores={[{ lat: local.lat, lng: local.lng, cor: "#ff6b00" }]}
          aria-label={`Mapa de ${nome}`}
        />
      </div>
      <BotaoAbrirMaps
        ponto={{
          lat: local.lat,
          lng: local.lng,
          endereco: local.endereco,
          nome,
        }}
      />
    </section>
  );
};
