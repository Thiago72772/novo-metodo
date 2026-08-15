import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Microaula = {
  titulo: string;
  conteudo: string;
};

export type Topico = {
  id: string;
  area: string;
  nome: string;
  peso: number;
  ordem: number;
  microaulas: Microaula[];
  nivel_dominio: number;
  proxima_revisao: string;
  created_at: string;
};

export type Questao = {
  id: string;
  topico_id: string;
  enunciado: string;
  alternativas: string[];
  correta: number;
  explicacao: string | null;
  dificuldade: string;
  created_at: string;
  topico?: Topico;
};

export type Tentativa = {
  id: string;
  questao_id: string;
  resposta: number;
  correta: boolean;
  area: string | null;
  criado_em: string;
};

export type Redacao = {
  id: string;
  tema: string;
  texto: string;
  nota_c1: number;
  nota_c2: number;
  nota_c3: number;
  nota_c4: number;
  nota_c5: number;
  nota_total: number;
  comentario: string | null;
  criado_em: string;
};

export type Cronograma = {
  id: string;
  data: string;
  topico_id: string;
  status: string;
  created_at: string;
};

export type Config = {
  id: number;
  data_prova: string | null;
  meta: number;
  updated_at: string;
};

export const AREAS_ENEM = [
  "Linguagens",
  "Matemática",
  "Ciências Humanas",
  "Ciências da Natureza",
] as const;
