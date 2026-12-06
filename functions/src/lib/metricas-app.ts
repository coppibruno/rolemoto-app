import {Timestamp} from "firebase-admin/firestore";
import {firestore} from "./firebase-admin";
import {paredeSaoPauloParaDate, somarDiasYmd, ymdSaoPaulo} from "./quando";
import {COLECAO_USO_APP} from "./uso-app";
import {
  diasEntre,
  montarSerie,
  type MetricasApp,
  type PeriodoMetricas,
} from "./metricas-serie";

export {periodoMetricasDe} from "./metricas-serie";


const contar = async (q: FirebaseFirestore.Query): Promise<number> =>
  (await q.count().get()).data().count;

/** Dia (SP) do `createdAt` de cada doc criado desde `desde`. */
const diasCriados = async (colecao: string, desde: Date): Promise<string[]> => {
  const snap = await firestore
    .collection(colecao)
    .where("createdAt", ">=", Timestamp.fromDate(desde))
    .select("createdAt")
    .get();
  return snap.docs.flatMap((doc) => {
    const ts = doc.get("createdAt");
    return ts instanceof Timestamp ? [ymdSaoPaulo(ts.toDate())] : [];
  });
};

const diasAtivos = async (inicio: string): Promise<string[]> => {
  const snap = await firestore
    .collection(COLECAO_USO_APP)
    .where("dia", ">=", inicio)
    .select("dia")
    .get();
  return snap.docs.map((doc) => String(doc.get("dia")));
};

const ativosDesde = (desde: Date): Promise<number> =>
  contar(
    firestore
      .collection("users")
      .where("ultimoAcessoEm", ">=", Timestamp.fromDate(desde)),
  );

export const carregarMetricasApp = async (
  dias: PeriodoMetricas,
  agora: Date = new Date(),
): Promise<MetricasApp> => {
  const fim = ymdSaoPaulo(agora);
  const inicio = somarDiasYmd(fim, -(dias - 1));
  const desde = paredeSaoPauloParaDate(inicio);
  const hoje = paredeSaoPauloParaDate(fim);
  const seteDias = paredeSaoPauloParaDate(somarDiasYmd(fim, -6));
  const trintaDias = paredeSaoPauloParaDate(somarDiasYmd(fim, -29));

  const users = firestore.collection("users");
  const [
    usuarios,
    usuariosAntes,
    ativosHoje,
    ativos7d,
    ativos30d,
    roles,
    eventos,
    gravacoes,
    posts,
    novosUsuarios,
    ativos,
    rolesDias,
    gravacoesDias,
    postsDias,
    participacoes,
  ] = await Promise.all([
    contar(users),
    contar(users.where("createdAt", "<", Timestamp.fromDate(desde))),
    ativosDesde(hoje),
    ativosDesde(seteDias),
    ativosDesde(trintaDias),
    contar(firestore.collection("roles")),
    contar(firestore.collection("eventos")),
    contar(firestore.collection("rolestelemetria")),
    contar(firestore.collection("userspostfoto")),
    diasCriados("users", desde),
    diasAtivos(inicio),
    diasCriados("roles", desde),
    diasCriados("rolestelemetria", desde),
    diasCriados("userspostfoto", desde),
    diasCriados("usersrole", desde),
  ]);

  const serie = montarSerie(
    diasEntre(inicio, fim),
    {
      novosUsuarios,
      ativos,
      roles: rolesDias,
      gravacoes: gravacoesDias,
      posts: postsDias,
      participacoes,
    },
    usuariosAntes,
  );

  return {
    periodo: {dias, inicio, fim},
    resumo: {
      usuarios,
      novosNoPeriodo: novosUsuarios.length,
      ativosHoje,
      ativos7d,
      ativos30d,
      roles,
      eventos,
      gravacoes,
      posts,
    },
    serie,
  };
};
