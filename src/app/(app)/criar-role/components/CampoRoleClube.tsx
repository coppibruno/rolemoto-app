"use client";

import { Foto } from "@/components/fotos/Foto";
import styles from "../criar-role.module.css";

type Props = {
  sigla: string;
  brasaoUrl: string;
  doClube: boolean;
  soMembros: boolean;
  onDoClube: (valor: boolean) => void;
  onSoMembros: (valor: boolean) => void;
  desabilitado?: boolean;
};

const Chave = ({
  id,
  valor,
  onChange,
  desabilitado,
}: {
  id: string;
  valor: boolean;
  onChange: (v: boolean) => void;
  desabilitado?: boolean;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={valor}
    aria-labelledby={id}
    className={`${styles.chaveLocalizacao} ${valor ? styles.chaveLocalizacaoAtiva : ""}`}
    onClick={() => onChange(!valor)}
    disabled={desabilitado}
  >
    <span className={styles.chaveLocalizacaoBolinha} />
  </button>
);

/** SPEC 078 (MC20) — só o líder vê: "Rolê do {sigla}" e, ligado, "Só membros". */
export const CampoRoleClube = ({
  sigla,
  brasaoUrl,
  doClube,
  soMembros,
  onDoClube,
  onSoMembros,
  desabilitado,
}: Props) => (
  <div className={styles.cartao}>
    <div className={styles.labelLinha}>
      <span className={styles.label} id="role-clube-label">
        {brasaoUrl ? (
          <Foto src={brasaoUrl} tamanho="mini" alt="" width={22} height={22} style={{ borderRadius: 5 }} />
        ) : (
          <span className="material-symbols-outlined" aria-hidden>
            shield
          </span>
        )}
        Rolê do {sigla}
      </span>
      <Chave id="role-clube-label" valor={doClube} onChange={onDoClube} desabilitado={desabilitado} />
    </div>
    <p className={styles.hintRitmo}>
      O rolê aparece com o brasão do clube e os membros recebem um aviso.
    </p>
    {doClube ? (
      <>
        <div className={styles.labelLinha}>
          <span className={styles.label} id="role-so-membros-label">
            <span className="material-symbols-outlined" aria-hidden>
              lock
            </span>
            Só membros
          </span>
          <Chave
            id="role-so-membros-label"
            valor={soMembros}
            onChange={onSoMembros}
            desabilitado={desabilitado}
          />
        </div>
        <p className={styles.hintRitmo}>
          Some do feed e da busca para quem não é do {sigla}. Pelo link, quem é de fora vê
          “Rolê exclusivo”.
        </p>
      </>
    ) : null}
  </div>
);
