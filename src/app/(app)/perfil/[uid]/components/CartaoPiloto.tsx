import Link from "next/link";
import { AvatarStories } from "@/app/(app)/components/AvatarStories";
import { FaixaRotas } from "@/components/roles/FaixaRotas";
import { BotaoSeguir } from "@/app/(app)/seguir/components/BotaoSeguir";
import {
  LABEL_PILOTAGEM,
  LABEL_TIPO_MOTO_BADGE,
} from "@/components/perfil/constants-tipo-moto";
import type { PerfilPublico } from "@/types/perfil-publico";
import type { Pilotagem } from "@/types/user";
import { ehMochilinha } from "@/lib/mochilinha";
import { BotaoMensagem } from "./BotaoMensagem";
import { FaixaConquistas } from "./FaixaConquistas";
import { FaixaBandeiras } from "./FaixaBandeiras";
import { FaixaSelos } from "./FaixaSelos";
import { SelosVinculo } from "./SelosVinculo";
import { SeloMotoclube } from "@/components/motoclube/SeloMotoclube";
import { ListaGrupos } from "@/components/motoclube/ListaGrupos";
import { TagOrganizador } from "@/components/organizador/TagOrganizador";
import { BotaoConvidarClube } from "@/app/(app)/motoclubes/components/BotaoConvidarClube";
import styles from "../perfil-publico.module.css";

type Props = {
  perfil: PerfilPublico;
  /** `/perfil` do próprio piloto: a faixa de conquistas leva ao ranking. */
  proprio?: boolean;
};

const classeRitmo: Record<Pilotagem, string> = {
  tranquila: styles.ritmoTranquila,
  moderada: styles.ritmoModerada,
  agressiva: styles.ritmoAgressiva,
};

export const CartaoPiloto = ({ perfil, proprio = false }: Props) => {
  const cidade = perfil.cidade?.trim() ?? "";
  const mochilinha = ehMochilinha(perfil.tipoConta);
  // SPEC 080 — organizador sem moto não mostra ritmo nem a linha da moto.
  const organizadorSemMoto = perfil.tipoConta === "organizador" && !perfil.moto?.trim();
  const vinculos = perfil.vinculos ?? [];
  const emMemoria = perfil.emMemoria === true;

  return (
    <section className={styles.cartaoPiloto} aria-label="Identidade do piloto">
      <div className={styles.identidade}>
        <AvatarStories
          uid={perfil.uid}
          fotoUrl={perfil.fotoUrl}
          nome={perfil.nome}
        />
        <div className={styles.identidadeTextos}>
          {emMemoria ? <span className={styles.emMemoria}>Em memória de</span> : null}
          <span className={styles.nome}>{perfil.nome}</span>
          {perfil.apelido ? <span className={styles.apelido}>@{perfil.apelido}</span> : null}
          {organizadorSemMoto || emMemoria ? null : mochilinha ? (
            <span className={`${styles.pillRitmo} ${styles.pillMochilinha}`}>Mochilinha</span>
          ) : (
            <span className={`${styles.pillRitmo} ${classeRitmo[perfil.pilotagem]}`}>
              {LABEL_PILOTAGEM[perfil.pilotagem]}
            </span>
          )}
        </div>
      </div>
      <TagOrganizador organizador={perfil.organizador} />
      {perfil.motoclube ? <SeloMotoclube motoclube={perfil.motoclube} /> : null}
      <ListaGrupos grupos={perfil.grupos ?? []} />
      {vinculos.length > 0 ? <SelosVinculo vinculos={vinculos} /> : null}

      <div className={styles.contadores}>
        <div className={styles.contador}>
          <span className={styles.contadorNumero}>{perfil.totalFotos ?? 0}</span>
          <span className={styles.contadorRotulo}>
            {(perfil.totalFotos ?? 0) === 1 ? "foto" : "fotos"}
          </span>
        </div>
        <Link
          href={`/perfil/${perfil.uid}/seguindo?aba=seguindo`}
          className={styles.contador}
        >
          <span className={styles.contadorNumero}>{perfil.seguindo ?? 0}</span>
          <span className={styles.contadorRotulo}>seguindo</span>
        </Link>
        <Link
          href={`/perfil/${perfil.uid}/seguindo?aba=seguidores`}
          className={styles.contador}
        >
          <span className={styles.contadorNumero}>{perfil.seguidores ?? 0}</span>
          <span className={styles.contadorRotulo}>seguidores</span>
        </Link>
      </div>

      {typeof perfil.seguidoPorMim === "boolean" && !emMemoria ? (
        <div className={styles.blocoSeguir}>
          {perfil.segueVoce ? <p className={styles.segueVoceCartao}>Segue você</p> : null}
          <div className={styles.acoesPiloto}>
            <BotaoSeguir
              uid={perfil.uid}
              apelido={perfil.apelido}
              seguido={perfil.seguidoPorMim}
              largo
            />
            <BotaoMensagem uid={perfil.uid} />
          </div>
          <BotaoConvidarClube uid={perfil.uid} temClube={Boolean(perfil.motoclube)} />
        </div>
      ) : null}

      <div className={styles.divisor} role="presentation" />

      <dl className={styles.ficha}>
        {mochilinha || organizadorSemMoto ? null : (
          <div className={styles.fichaLinha}>
            <dt className={styles.fichaRotulo}>
              <span className="material-symbols-outlined" aria-hidden>
                two_wheeler
              </span>
              Moto
            </dt>
            <dd className={styles.fichaValor}>
              <span className={styles.motoNome}>{perfil.moto || "—"}</span>
              {perfil.tipoMoto ? (
                <span className={styles.badgeTipo}>{LABEL_TIPO_MOTO_BADGE[perfil.tipoMoto]}</span>
              ) : null}
            </dd>
          </div>
        )}
        {cidade ? (
          <div className={styles.fichaLinha}>
            <dt className={styles.fichaRotulo}>
              <span className="material-symbols-outlined" aria-hidden>
                location_on
              </span>
              Cidade
            </dt>
            <dd className={styles.fichaValor}>{cidade}</dd>
          </div>
        ) : null}
        {/* SPEC 070: com vínculo ativo, o selo substitui "Costuma levar". */}
        {perfil.garupaFrequente && !mochilinha && vinculos.length === 0 ? (
          <div className={styles.fichaLinha}>
            <dt className={styles.fichaRotulo}>
              <span className="material-symbols-outlined" aria-hidden>
                group
              </span>
              Garupa
            </dt>
            <dd className={styles.fichaValor}>Costuma levar</dd>
          </div>
        ) : null}
      </dl>
      {(perfil.selos ?? []).length > 0 ? (
        <>
          <div className={styles.divisor} role="presentation" />
          <FaixaSelos selos={perfil.selos ?? []} />
        </>
      ) : null}
      {proprio || (perfil.bandeiras?.estados.length ?? 0) + (perfil.bandeiras?.paises.length ?? 0) > 0 ? (
        <>
          <div className={styles.divisor} role="presentation" />
          <FaixaBandeiras bandeiras={perfil.bandeiras} proprio={proprio} />
        </>
      ) : null}
      {proprio || (perfil.conquistas ?? []).length > 0 ? (
        <>
          <div className={styles.divisor} role="presentation" />
          <FaixaConquistas conquistas={perfil.conquistas ?? []} proprio={proprio} />
        </>
      ) : null}
      {proprio || (perfil.rolesFixados ?? []).length > 0 ? (
        <>
          <div className={styles.divisor} role="presentation" />
          <FaixaRotas rotas={perfil.rolesFixados ?? []} proprio={proprio} />
        </>
      ) : null}
    </section>
  );
};
