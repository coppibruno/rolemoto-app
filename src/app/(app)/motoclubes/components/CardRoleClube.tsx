import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import { dataRole } from "@/lib/motoclube";
import type { RoleMotoclubeResumo } from "@/types/motoclube";
import styles from "../motoclubes.module.css";

export const CardRoleClube = ({ role, sigla }: { role: RoleMotoclubeResumo; sigla: string }) => (
  <Link href={`/r/${role.id}`} className={styles.cardRole}>
    {role.fotoCapaUrl ? (
      <Foto src={role.fotoCapaUrl} tamanho="media" alt="" className={styles.capaRole} />
    ) : (
      <span className={`${styles.capaRole} ${styles.avatarVazio}`} aria-hidden>
        <span className="material-symbols-outlined">two_wheeler</span>
      </span>
    )}
    <span className={styles.roleTextos}>
      <span className={styles.roleData}>{dataRole(role.dataHoraSaida, role.saidaOculta)}</span>
      <span className={styles.roleTitulo}>{role.titulo}</span>
      <span className={styles.roleMeta}>
        {role.saidaNome} → {role.destinoNome}
      </span>
      <span className={styles.roleMeta}>
        {role.confirmados} {role.confirmados === 1 ? "piloto" : "pilotos"}
      </span>
      {role.soMembros ? (
        <span className={styles.chipExclusivo}>
          <span className="material-symbols-outlined" aria-hidden>
            lock
          </span>
          Só membros do {sigla}
        </span>
      ) : null}
    </span>
  </Link>
);
