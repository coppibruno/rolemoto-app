declare module "heic-decode" {
  /** Imagem principal em RGBA, já com a rotação aplicada. */
  export default function decodificar(opcoes: {buffer: Uint8Array}): Promise<{
    width: number;
    height: number;
    data: Uint8ClampedArray;
  }>;
}
