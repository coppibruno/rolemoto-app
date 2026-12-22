export const frasePassouAberturas = (semana: number): string =>
  semana === 1
    ? "Seus álbuns foram abertos 1 vez esta semana"
    : `Seus álbuns foram abertos ${semana} vezes esta semana`;
