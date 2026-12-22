import { ZERA_EM, textoLimiteUso } from "@/lib/oferta-local";
import type { ErrosOferta, FormOferta } from "../hooks/useFormularioOferta";
import { CampoOferta } from "./CampoOferta";
import styles from "../../ofertas.module.css";

type Props = {
  form: FormOferta;
  erros: ErrosOferta;
  alterar: <K extends keyof FormOferta>(campo: K, valor: FormOferta[K]) => void;
};

const PERIODOS: { valor: FormOferta["limitePeriodo"]; rotulo: string }[] = [
  { valor: "", rotulo: "Sem limite" },
  { valor: "dia", rotulo: "Por dia" },
  { valor: "semana", rotulo: "Por semana" },
  { valor: "mes", rotulo: "Por mês" },
  { valor: "ano", rotulo: "Por ano" },
  { valor: "total", rotulo: "No total" },
];

const ajuda = ({ limitePeriodo, limiteVezes }: FormOferta): string => {
  if (!limitePeriodo) return "O mesmo piloto pode usar quantas vezes quiser.";
  const vezes = Number(limiteVezes);
  if (!vezes) return "Diga quantas vezes cada piloto pode usar.";
  return `${textoLimiteUso({ vezes, periodo: limitePeriodo })}. ${ZERA_EM[limitePeriodo]}`;
};

/** Quantas vezes o mesmo piloto pode usar o cupom. Conta no "Já usei", tocado no caixa. */
export const CampoLimiteUso = ({ form, erros, alterar }: Props) => (
  <CampoOferta rotulo="Limite por piloto" grupo erro={erros.limiteUso} ajuda={ajuda(form)}>
    <div className={form.limitePeriodo ? styles.linhaLimite : undefined}>
      {form.limitePeriodo ? (
        <input
          className={`${styles.input} ${erros.limiteUso ? styles.inputComErro : ""}`}
          inputMode="numeric"
          maxLength={2}
          value={form.limiteVezes}
          onChange={(e) => alterar("limiteVezes", e.target.value.replace(/\D/g, ""))}
          aria-label="Quantas vezes"
        />
      ) : null}
      <select
        className={styles.input}
        value={form.limitePeriodo}
        onChange={(e) => alterar("limitePeriodo", e.target.value as FormOferta["limitePeriodo"])}
        aria-label="Período do limite"
      >
        {PERIODOS.map((p) => (
          <option key={p.valor} value={p.valor}>
            {form.limitePeriodo && p.valor ? `${form.limiteVezes === "1" ? "vez" : "vezes"} ${p.rotulo.toLowerCase()}` : p.rotulo}
          </option>
        ))}
      </select>
    </div>
  </CampoOferta>
);
