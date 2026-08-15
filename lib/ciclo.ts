import { supabase, Topico } from './supabase';

export type StatusTopico = 'novo' | 'reforco' | 'revisao' | 'dominado' | 'em_dia';

export const NIVEL_DOMINADO = 80;
export const NIVEL_REFORCO = 60;
export const ACERTOS_PARA_DOMINIO = 3;
export const MINIMO_QUESTOES_TESTE = 3;
export const MAXIMO_QUESTOES_TESTE = 5;

const INTERVALO_BASE_DIAS = 3;
const FATOR_PADRAO = 1.5;
const FATOR_DOMINADO = 2;

export function hoje(): string {
  return new Date().toISOString().split('T')[0];
}

function emDias(dias: number): string {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  return data.toISOString().split('T')[0];
}

/** Acertos consecutivos mais recentes nos testes do tópico. */
export async function acertosSeguidos(topicoId: string): Promise<number> {
  const { data } = await supabase
    .from('tentativas')
    .select('correta, criado_em, questao:questoes!inner(topico_id)')
    .eq('questao.topico_id', topicoId)
    .order('criado_em', { ascending: false })
    .limit(20);

  let seguidos = 0;
  for (const tentativa of (data as { correta: boolean }[]) || []) {
    if (!tentativa.correta) break;
    seguidos++;
  }
  return seguidos;
}

export function estaDominado(topico: Topico, seguidos: number): boolean {
  return topico.nivel_dominio >= NIVEL_DOMINADO && seguidos >= ACERTOS_PARA_DOMINIO;
}

export function statusTopico(topico: Topico, seguidos: number): StatusTopico {
  if (topico.nivel_dominio === 0) return 'novo';
  if (estaDominado(topico, seguidos)) return 'dominado';
  if (topico.nivel_dominio < NIVEL_REFORCO) return 'reforco';
  if (topico.proxima_revisao && topico.proxima_revisao <= hoje()) return 'revisao';
  return 'em_dia';
}

/**
 * Prioridade da missão do dia: novos primeiro (por peso), depois revisões
 * vencidas, depois tópicos que precisam de reforço. Tópicos em dia ficam fora.
 */
export function prioridadeMissao(status: StatusTopico, topico: Topico): number {
  const base =
    status === 'novo' ? 3000 : status === 'revisao' ? 2000 : status === 'reforco' ? 1000 : 0;
  return base + topico.peso * 10 + (100 - topico.nivel_dominio) / 10;
}

export const ROTULO_STATUS: Record<StatusTopico, string> = {
  novo: 'Novo',
  revisao: 'Revisão vencida',
  reforco: 'Precisa reforço',
  dominado: 'Dominado',
  em_dia: 'Em dia',
};

/**
 * Fecha o ciclo de um tópico após um mini-teste: recalcula o nível de domínio,
 * define a próxima revisão (intervalo dobrado quando o tópico está dominado) e
 * devolve o novo estado.
 */
export async function aplicarResultadoTeste(
  topico: Topico,
  acertos: number,
  total: number,
): Promise<{ nivel: number; status: StatusTopico; proximaRevisao: string }> {
  const taxa = total > 0 ? Math.round((acertos / total) * 100) : 0;
  const nivel = Math.max(
    0,
    Math.min(100, Math.round(topico.nivel_dominio * 0.5 + taxa * 0.5)),
  );

  const seguidos = await acertosSeguidos(topico.id);
  const dominado = nivel >= NIVEL_DOMINADO && seguidos >= ACERTOS_PARA_DOMINIO;

  let proximaRevisao: string;
  if (nivel < NIVEL_REFORCO) {
    // Precisa reforço: volta amanhã, com prioridade alta na missão do dia.
    proximaRevisao = emDias(1);
  } else {
    const fator = dominado ? FATOR_DOMINADO : FATOR_PADRAO;
    const repeticoes = Math.max(1, seguidos);
    proximaRevisao = emDias(
      Math.round(INTERVALO_BASE_DIAS * Math.pow(fator, repeticoes - 1)),
    );
  }

  await supabase
    .from('topicos')
    .update({ nivel_dominio: nivel, proxima_revisao: proximaRevisao })
    .eq('id', topico.id);

  const atualizado: Topico = {
    ...topico,
    nivel_dominio: nivel,
    proxima_revisao: proximaRevisao,
  };

  return { nivel, status: statusTopico(atualizado, seguidos), proximaRevisao };
}
