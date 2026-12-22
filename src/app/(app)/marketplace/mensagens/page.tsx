import { redirect } from "next/navigation";

/** SPEC 092 AM12 — a caixa do Marketplace virou a seção "Anúncios" de `/mensagens`. */
const MensagensMarketplacePage = () => redirect("/mensagens?secao=anuncios");

export default MensagensMarketplacePage;
