/** Rejeita se a promessa não responder em `ms`. A original segue, mas ninguém mais espera por ela. */
export const comLimite = <T>(promessa: Promise<T>, ms: number): Promise<T> =>
  new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error("timeout")), ms);
    promessa.then(
      (valor) => {
        clearTimeout(id);
        resolve(valor);
      },
      (erro) => {
        clearTimeout(id);
        reject(erro);
      },
    );
  });

/** SPEC 095 PF2: avisar o comboio que parou é cortesia; não segura o fim do passeio. */
export const LIMITE_AVISO_COMBOIO_MS = 5_000;
