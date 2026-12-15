import type { Metadata } from "next";
import { Suspense } from "react";
import { BotaoMapaFlutuante } from "@/components/botao-mapa/BotaoMapaFlutuante";
import { MenuInferior } from "@/components/menu-inferior/MenuInferior";
import { IndicadorNavegacao } from "@/components/nav/IndicadorNavegacao";
import { AvisoAtualizarApp } from "@/components/versao-app/AvisoAtualizarApp";
import { BannerInstalarApp } from "@/components/pwa/BannerInstalarApp";
import { GuardaApp } from "./components/GuardaApp";
import { PreservarRetorno } from "./components/PreservarRetorno";
import { ToastPush } from "./components/ToastPush";
import { AvisoSessaoTelemetria } from "@/app/(app)/gravar-role/components/AvisoSessaoTelemetria";
import { BannerRoleEmAndamento } from "./components/em-andamento/BannerRoleEmAndamento";
import { BannerRoleAoVivoPerto } from "./components/em-andamento/BannerRoleAoVivoPerto";
import { AvisoErroLocalizacao } from "./components/em-andamento/AvisoErroLocalizacao";
import { AvisoRoleGravado } from "./components/em-andamento/AvisoRoleGravado";
import { CompartilhamentoAoVivoProvider } from "./components/em-andamento/CompartilhamentoAoVivoProvider";
import { EmAndamentoProvider } from "./components/em-andamento/EmAndamentoProvider";
import styles from "./app.module.css";

/** Telas do app pedem login: nada aqui vai para o Google (a landing fica em `(publico)`). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const AppLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <GuardaApp>
      <EmAndamentoProvider>
      <CompartilhamentoAoVivoProvider>
      <div className={styles.shell}>
        <div className={styles.conteudo} data-scroll-app>
          {children}
        </div>
        <PreservarRetorno />
        <BannerInstalarApp />
        <AvisoSessaoTelemetria />
        <BannerRoleEmAndamento />
        <BannerRoleAoVivoPerto />
        <AvisoErroLocalizacao />
        <AvisoRoleGravado />
        <ToastPush />
        <IndicadorNavegacao />
        <AvisoAtualizarApp />
        <MenuInferior />
        <Suspense fallback={null}>
          <BotaoMapaFlutuante />
        </Suspense>
      </div>
      </CompartilhamentoAoVivoProvider>
      </EmAndamentoProvider>
    </GuardaApp>
  );
};

export default AppLayout;
