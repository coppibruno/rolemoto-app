import Link from "next/link";
import {
  LINK_APP_STORE,
  LINK_PLAY_STORE,
  SECOES,
  type SecaoLanding,
} from "../constants";
import { RedirecionarLogado } from "./RedirecionarLogado";
import styles from "../landing.module.css";

/** No app nativo a landing não aparece: vai direto ao login antes de pintar. */
const SCRIPT_NATIVO = `try{if(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()){document.documentElement.style.visibility="hidden";location.replace("/login")}}catch(e){}`;

const Celular = ({ src, alt, prioridade }: { src: string; alt: string; prioridade?: boolean }) => (
  <div className={styles.celular}>
    <img
      src={src}
      alt={alt}
      width={540}
      height={1090}
      loading={prioridade ? "eager" : "lazy"}
      fetchPriority={prioridade ? "high" : "auto"}
    />
  </div>
);

const BotoesLoja = () => (
  <div className={styles.lojas}>
    <a href={LINK_PLAY_STORE} className={styles.botaoLoja} target="_blank" rel="noopener noreferrer">
      <span className="material-symbols-outlined" aria-hidden>
        android
      </span>
      <span>
        <small>Baixar no</small>
        Google Play
      </span>
    </a>
    <a href={LINK_APP_STORE} className={styles.botaoLoja} target="_blank" rel="noopener noreferrer">
      <span className="material-symbols-outlined" aria-hidden>
        phone_iphone
      </span>
      <span>
        <small>Baixar na</small>
        App Store
      </span>
    </a>
  </div>
);

const Secao = ({ secao, indice }: { secao: SecaoLanding; indice: number }) => (
  <section
    id={secao.id}
    className={`${styles.secao} ${indice % 2 === 1 ? styles.secaoInvertida : ""}`}
    aria-labelledby={`titulo-${secao.id}`}
  >
    <div className={styles.secaoTexto}>
      <p className={styles.rotulo}>{secao.rotulo}</p>
      <h2 id={`titulo-${secao.id}`} className={styles.secaoTitulo}>
        {secao.titulo}
      </h2>
      <p className={styles.secaoParagrafo}>{secao.texto}</p>
      <ul className={styles.itens}>
        {secao.itens.map((item) => (
          <li key={item}>
            <span className="material-symbols-outlined" aria-hidden>
              check
            </span>
            {item}
          </li>
        ))}
      </ul>
    </div>
    <div
      className={`${styles.secaoCelulares} ${secao.imagens.length > 1 ? styles.dupla : ""}`}
    >
      {secao.imagens.map((img) => (
        <Celular key={img.src} src={img.src} alt={img.alt} />
      ))}
    </div>
  </section>
);

export const TelaLanding = () => (
  <div className={styles.pagina}>
    <script dangerouslySetInnerHTML={{ __html: SCRIPT_NATIVO }} />
    <RedirecionarLogado />

    <header className={styles.topo}>
      <div className={styles.topoConteudo}>
        <Link href="/" className={styles.marca} aria-label="Rolê Moto, início">
          <img src="/logo-rolemoto.png" alt="" width={150} height={40} />
        </Link>
        <nav className={styles.topoNav} aria-label="Seções">
          <a href="#eventos">Eventos</a>
          <a href="#roles">Rolês</a>
          <a href="#motoclubes">Motoclubes</a>
        </nav>
        <Link href="/login" className={styles.botaoEntrarTopo}>
          Entrar
        </Link>
      </div>
    </header>

    <main>
      <section className={styles.hero} aria-labelledby="titulo-hero">
        <div className={styles.heroTexto}>
          <p className={styles.rotulo}>Rio Grande do Sul · Santa Catarina · Paraná</p>
          <h1 id="titulo-hero" className={styles.heroTitulo}>
            Rolês e eventos de moto no Sul, num app só
          </h1>
          <p className={styles.heroParagrafo}>
            Ache o encontro deste fim de semana, monte o rolê com partida e paradas
            e chame o seu motoclube. No Android, no iPhone ou no navegador.
          </p>
          <div className={styles.acoes}>
            <Link href="/login?modo=cadastro" className={styles.botaoPrimario}>
              Criar conta
            </Link>
            <Link href="/login" className={styles.botaoSecundario}>
              Entrar
            </Link>
          </div>
          <BotoesLoja />
        </div>
        <div className={`${styles.heroCelulares} ${styles.dupla}`}>
          <Celular
            src="/landing/inicio.webp"
            alt="Tela Início do Rolê Moto com eventos perto de você"
            prioridade
          />
          <Celular
            src="/landing/explorar.webp"
            alt="Tela Explorar com a lista de eventos"
            prioridade
          />
        </div>
      </section>

      {SECOES.map((secao, i) => (
        <Secao key={secao.id} secao={secao} indice={i} />
      ))}

      <section className={styles.fechamento} aria-labelledby="titulo-fechamento">
        <h2 id="titulo-fechamento" className={styles.fechamentoTitulo}>
          Bora pro próximo rolê?
        </h2>
        <p className={styles.heroParagrafo}>
          Baixe o Rolê Moto na loja do seu celular ou entre pelo navegador.
        </p>
        <BotoesLoja />
        <div className={styles.acoes}>
          <Link href="/login?modo=cadastro" className={styles.botaoPrimario}>
            Criar conta
          </Link>
          <Link href="/login" className={styles.botaoSecundario}>
            Entrar
          </Link>
        </div>
      </section>
    </main>

    <footer className={styles.rodape}>
      <span>© {new Date().getFullYear()} Rolê Moto</span>
      <nav aria-label="Links legais">
        <Link href="/privacidade">Política de Privacidade</Link>
        <Link href="/excluir-conta">Excluir conta</Link>
      </nav>
    </footer>
  </div>
);
