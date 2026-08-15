import { supabase } from "./supabase";

export type ImportItem = {
  area: string;
  topico: string;
  peso?: number;
  questoes?: {
    enunciado: string;
    alternativas: string[];
    correta: number;
    explicacao?: string;
    dificuldade?: string;
  }[];
};

export type AiResultado =
  | { tipo: "tema"; tema: string; contexto: string }
  | {
      tipo: "correcao";
      nota_c1: number;
      nota_c2: number;
      nota_c3: number;
      nota_c4: number;
      nota_c5: number;
      nota_total: number;
      comentarios: { c1: string; c2: string; c3: string; c4: string; c5: string };
      comentario_geral: string;
    }
  | {
      tipo: "questao";
      enunciado: string;
      alternativas: string[];
      correta: number;
      explicacao: string;
      dificuldade: string;
    }
  | { tipo: "estruturar"; [k: string]: unknown };

const MENSAGEM_ERRO = "Não consegui gerar agora, tenta de novo em instantes.";

export async function callAI(
  tipo: "gerar_tema" | "corrigir_redacao" | "gerar_questao" | "estruturar_conteudo",
  dados: { tema?: string; texto?: string; area?: string; topico?: string },
): Promise<AiResultado> {
  const { data: sessionData } = await supabase.auth.getSession();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (sessionData.session?.access_token) {
    headers["Authorization"] = `Bearer ${sessionData.session.access_token}`;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const url = `${supabaseUrl}/functions/v1/ai`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ tipo, ...dados }),
    });
  } catch {
    throw new Error(MENSAGEM_ERRO);
  }

  if (!response.ok) {
    throw new Error(MENSAGEM_ERRO);
  }

  const json = await response.json();
  if (json.error) {
    throw new Error(MENSAGEM_ERRO);
  }
  return { tipo, ...json } as AiResultado;
}

export async function estruturarConteudo(texto: string): Promise<ImportItem[]> {
  const resultado = await callAI("estruturar_conteudo", { texto });
  if (resultado.tipo === "estruturar") {
    const itens = (resultado as unknown) as ImportItem[];
    if (!Array.isArray(itens)) {
      throw new Error(MENSAGEM_ERRO);
    }
    return itens;
  }
  throw new Error(MENSAGEM_ERRO);
}
