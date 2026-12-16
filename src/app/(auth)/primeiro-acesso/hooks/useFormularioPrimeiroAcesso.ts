"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  codigoAfiliadoValido,
  limparCodigoAfiliado,
  normalizarCodigoAfiliado,
} from "@/lib/afiliado";
import { ApiError } from "@/lib/api";
import { destinoSeguro, urlLoginComNext } from "@/lib/destino-pos-auth";
import { ERRO_FOTO_ILEGIVEL } from "@/lib/preparar-foto-perfil";
import { useAuth } from "@/hooks/useAuth";
import type { ErrosPrimeiroAcesso, Pilotagem, TipoConta } from "@/types/user";
import { COPY } from "../constants";
import { perfilPrimeiroAcessoService } from "../services/perfil.service";
import { useFotoPrimeiroAcesso } from "./useFotoPrimeiroAcesso";

const INSTAGRAM_VALIDO = /^@?[a-zA-Z0-9._]{1,30}$/;

/** Aceita "@marca", "marca" ou o link do perfil. */
const limparInstagram = (valor: string): string =>
  valor
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.)?instagram\.com\//i, "")
    .split(/[/?#]/)[0];

const validar = (campos: {
  nome: string;
  moto: string;
  pilotagem: Pilotagem | null;
  codigoAfiliado: string;
  tipoConta: TipoConta;
  empresa: string;
  instagram: string;
}): ErrosPrimeiroAcesso => {
  const erros: ErrosPrimeiroAcesso = {};
  const nome = campos.nome.trim();
  const moto = campos.moto.trim();
  const codigo = campos.codigoAfiliado.trim();

  if (!nome) erros.nome = "Informe o nome";
  else if (nome.length < 2) erros.nome = "Mínimo 2 caracteres";

  // SPEC 070: mochilinha conclui sem moto e sem ritmo.
  const piloto = campos.tipoConta === "piloto";
  if (piloto && !moto) erros.moto = "Informe a moto";
  else if (piloto && moto.length < 2) erros.moto = "Mínimo 2 caracteres";

  if (piloto && !campos.pilotagem) {
    erros.pilotagem = "Selecione o ritmo de pilotagem";
  }

  // SPEC 080 — organizador informa a empresa; Instagram é opcional.
  if (campos.tipoConta === "organizador") {
    const empresa = campos.empresa.trim();
    if (empresa.length < 2) erros.empresa = "Informe o nome da empresa ou marca";
    else if (empresa.length > 60) erros.empresa = "Máximo 60 caracteres";
    const ig = limparInstagram(campos.instagram);
    if (ig && !INSTAGRAM_VALIDO.test(ig)) erros.instagram = "Instagram inválido";
  }

  if (codigo && !normalizarCodigoAfiliado(codigo)) {
    erros.codigoAfiliado = COPY.codigoErroFormato;
  }

  return erros;
};

export const useFormularioPrimeiroAcesso = (next: string | null) => {
  const { firebaseUser, recarregarPerfil } = useAuth();
  const router = useRouter();
  const foto = useFotoPrimeiroAcesso(firebaseUser?.photoURL ?? "");

  const [nome, setNome] = useState(firebaseUser?.displayName ?? "");
  const [moto, setMoto] = useState("");
  const [codigoAfiliado, setCodigoAfiliado] = useState("");
  const [codigoVeioDoLink, setCodigoVeioDoLink] = useState(false);
  const [pilotagem, setPilotagem] = useState<Pilotagem | null>(null);
  /** SPEC 070 — `null` até escolher "Tenho moto" ou "Sou mochilinha". */
  const [tipoConta, setTipoConta] = useState<TipoConta | null>(null);
  /** Mochilinha criada: passo "Escolher piloto agora" ou "Depois". */
  const [escolhendoPiloto, setEscolhendoPiloto] = useState(false);
  /** SPEC 080 — organizador. */
  const [empresa, setEmpresa] = useState("");
  const [instagram, setInstagram] = useState("");
  /** Organizador criado: passo "mandar Direct" antes de entrar. */
  const [avisandoOrganizador, setAvisandoOrganizador] = useState(false);
  const [erros, setErros] = useState<ErrosPrimeiroAcesso>({});
  const [salvando, setSalvando] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const nomeHidratado = useRef(Boolean(firebaseUser?.displayName));
  const codigoHidratado = useRef(false);

  useEffect(() => {
    if (nomeHidratado.current || !firebaseUser) return;
    nomeHidratado.current = true;
    if (firebaseUser.displayName) {
      setNome(firebaseUser.displayName);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (codigoHidratado.current) return;
    codigoHidratado.current = true;
    const guardado = codigoAfiliadoValido();
    if (guardado) {
      setCodigoAfiliado(guardado);
      setCodigoVeioDoLink(true);
    }
  }, []);

  const codigoTrim = codigoAfiliado.trim();
  const codigoInvalido = Boolean(codigoTrim && !normalizarCodigoAfiliado(codigoTrim));

  const mochilinha = tipoConta === "mochilinha";
  const organizador = tipoConta === "organizador";
  const semMoto = mochilinha || organizador;
  const igLimpo = limparInstagram(instagram);
  const valido =
    tipoConta !== null &&
    nome.trim().length >= 2 &&
    (semMoto || (moto.trim().length >= 2 && pilotagem !== null)) &&
    (!organizador ||
      (empresa.trim().length >= 2 &&
        empresa.trim().length <= 60 &&
        (!igLimpo || INSTAGRAM_VALIDO.test(igLimpo)))) &&
    !foto.erro &&
    !codigoInvalido;

  const concluir = async () => {
    await recarregarPerfil();
    router.replace(destinoSeguro(next));
  };

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setErroGeral(null);

    if (!tipoConta) return;
    const errosAtuais = validar({
      nome,
      moto,
      pilotagem,
      codigoAfiliado,
      tipoConta,
      empresa,
      instagram,
    });
    if (foto.erro) errosAtuais.foto = foto.erro;
    setErros(errosAtuais);

    const ritmo = pilotagem ?? (semMoto ? "tranquila" : null);
    if (Object.keys(errosAtuais).length > 0 || !firebaseUser || !ritmo) {
      return;
    }

    setSalvando(true);

    try {
      let fotoUrl: string;
      try {
        fotoUrl = await foto.enviar(firebaseUser.uid, firebaseUser.photoURL ?? "");
      } catch (erroFoto) {
        console.error(erroFoto);
        const ilegivel =
          erroFoto instanceof Error && erroFoto.message === ERRO_FOTO_ILEGIVEL;
        const msg = ilegivel ? ERRO_FOTO_ILEGIVEL : COPY.erroEnvioFoto;
        setErros((atuais) => ({ ...atuais, foto: msg }));
        setErroGeral(msg);
        return;
      }

      const digitado = codigoTrim ? normalizarCodigoAfiliado(codigoTrim) : null;
      await perfilPrimeiroAcessoService.criar({
        nome: nome.trim(),
        moto: semMoto ? "" : moto.trim(),
        pilotagem: ritmo,
        fotoUrl,
        tipoConta,
        ...(organizador ? { empresa: empresa.trim(), instagram: igLimpo } : {}),
        ...(digitado ? { codigoAfiliado: digitado } : {}),
      });
      limparCodigoAfiliado();

      setConcluido(true);
      if (mochilinha) {
        // Recarregar o perfil agora tiraria a tela (proteção de rota); fica para `concluir`.
        setEscolhendoPiloto(true);
        return;
      }
      if (organizador) {
        // Mesmo motivo: o passo do Direct fica na tela até `concluir`.
        setAvisandoOrganizador(true);
        return;
      }
      await recarregarPerfil();
      router.replace(destinoSeguro(next));
    } catch (erro) {
      console.error(erro);
      if (erro instanceof ApiError && erro.status === 409) {
        await recarregarPerfil();
        router.replace(destinoSeguro(next));
        return;
      }
      if (erro instanceof ApiError && erro.status === 401) {
        router.replace(urlLoginComNext(destinoSeguro(next)));
        return;
      }
      setErroGeral(erro instanceof ApiError ? erro.message : COPY.erroGenerico);
    } finally {
      setSalvando(false);
    }
  };

  return {
    nome,
    setNome,
    moto,
    setMoto,
    codigoAfiliado,
    setCodigoAfiliado,
    codigoVeioDoLink,
    pilotagem,
    setPilotagem,
    tipoConta,
    setTipoConta,
    escolhendoPiloto,
    empresa,
    setEmpresa,
    instagram,
    setInstagram,
    avisandoOrganizador,
    concluir,
    foto,
    erros: {
      ...erros,
      codigoAfiliado: codigoInvalido ? COPY.codigoErroFormato : erros.codigoAfiliado,
    },
    salvando,
    concluido,
    erroGeral,
    valido,
    salvar,
  };
};
