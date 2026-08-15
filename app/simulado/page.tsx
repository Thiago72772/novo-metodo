'use client';

import { supabase, Questao, Topico } from '@/lib/supabase';
import { aplicarResultadoTeste } from '@/lib/ciclo';
import { useEffect, useState, useRef, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Clock, CheckCircle2, XCircle, Play, ArrowRight, ChevronLeft } from 'lucide-react';
import Link from 'next/link';

export default function SimuladoPage() {
  const [etapa, setEtapa] = useState<'config' | 'simulado' | 'resultado'>('config');
  const [numQuestoes, setNumQuestoes] = useState(10);
  const [tempoMin, setTempoMin] = useState(30);
  const [questoes, setQuestoes] = useState<Questao[]>([]);
  const [atual, setAtual] = useState(0);
  const [respostas, setRespostas] = useState<(number | null)[]>([]);
  const [tempoRestante, setTempoRestante] = useState(0);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const finalizandoRef = useRef(false);

  // Resultado
  const [resultado, setResultado] = useState<{
    acertos: number;
    total: number;
    porArea: Record<string, { acertos: number; total: number }>;
  } | null>(null);

  const iniciar = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('questoes')
      .select('*, topico:topicos(*)')
      .limit(numQuestoes * 6);

    if (!data || data.length === 0) {
      setLoading(false);
      alert('Nenhuma questão disponível. Importe questões primeiro.');
      return;
    }

    // Sorteio ponderado pelo peso do tópico: quanto maior o peso, maior a chance.
    const selecionadas = (data as Questao[])
      .map((q) => ({ q, chave: Math.random() / ((q.topico?.peso ?? 5) + 1) }))
      .sort((a, b) => a.chave - b.chave)
      .slice(0, numQuestoes)
      .map(({ q }) => q);

    setQuestoes(selecionadas);
    setRespostas(new Array(selecionadas.length).fill(null));
    setAtual(0);
    finalizandoRef.current = false;
    setTempoRestante(tempoMin * 60);
    setEtapa('simulado');
    setLoading(false);
  };

  const finalizar = useCallback(async (resps: (number | null)[], qs: Questao[]) => {
    if (finalizandoRef.current) return;
    finalizandoRef.current = true;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    let acertos = 0;
    const porArea: Record<string, { acertos: number; total: number }> = {};
    const porTopico = new Map<string, { topico: Topico; acertos: number; total: number }>();

    for (let i = 0; i < qs.length; i++) {
      const q = qs[i];
      const resp = resps[i];
      const correta = resp === q.correta;
      const area = q.topico?.area || 'Geral';

      if (q.topico) {
        const entrada = porTopico.get(q.topico.id) || { topico: q.topico, acertos: 0, total: 0 };
        entrada.total++;
        if (correta) entrada.acertos++;
        porTopico.set(q.topico.id, entrada);
      }

      if (!porArea[area]) porArea[area] = { acertos: 0, total: 0 };
      porArea[area].total++;
      if (correta) {
        acertos++;
        porArea[area].acertos++;
      }

      await supabase.from('tentativas').insert({
        questao_id: q.id,
        resposta: resp ?? -1,
        correta,
        area,
      });
    }

    // Fecha o ciclo dos tópicos envolvidos: nível de domínio e próxima revisão.
    for (const { topico, acertos: a, total } of Array.from(porTopico.values())) {
      await aplicarResultadoTeste(topico, a, total);
    }

    setResultado({ acertos, total: qs.length, porArea });
    setEtapa('resultado');
  }, []);

  useEffect(() => {
    if (etapa !== 'simulado') return;

    timerRef.current = setInterval(() => {
      setTempoRestante((prev) => {
        if (prev <= 1) {
          finalizar(respostas, questoes);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [etapa, finalizar, questoes, respostas]);

  const responder = (index: number) => {
    const novas = [...respostas];
    novas[atual] = index;
    setRespostas(novas);
  };

  const proxima = () => {
    if (atual < questoes.length - 1) {
      setAtual((v) => v + 1);
    } else {
      finalizar(respostas, questoes);
    }
  };

  const anterior = () => {
    if (atual > 0) setAtual((v) => v - 1);
  };

  const formatarTempo = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const letras = ['A', 'B', 'C', 'D', 'E'];

  // CONFIG
  if (etapa === 'config') {
    return (
      <div className="pt-4 space-y-5 animate-in-fade">
        <div>
          <h1 className="text-2xl font-bold">Simulado</h1>
          <p className="text-sm text-muted-foreground mt-1">Configure e teste seus conhecimentos</p>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-5">
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm font-medium">Número de questões</label>
                <span className="text-2xl font-bold text-primary">{numQuestoes}</span>
              </div>
              <input
                type="range"
                min={5}
                max={30}
                step={5}
                value={numQuestoes}
                onChange={(e) => setNumQuestoes(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm font-medium">Tempo (minutos)</label>
                <span className="text-2xl font-bold text-primary">{tempoMin}min</span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                step={5}
                value={tempoMin}
                onChange={(e) => setTempoMin(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="text-xs text-muted-foreground bg-muted rounded-lg p-3">
              Aproximadamente {Math.round(tempoMin / numQuestoes * 60)}s por questão.
              As questões vêm do seu banco, com prioridade para os tópicos de maior peso no ENEM.
            </div>

            <Button onClick={iniciar} disabled={loading} className="w-full" size="lg">
              {loading ? 'Carregando...' : <><Play className="h-4 w-4 mr-2" /> Iniciar simulado</>}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // RESULTADO
  if (etapa === 'resultado' && resultado) {
    const taxa = Math.round((resultado.acertos / resultado.total) * 100);
    return (
      <div className="pt-6 space-y-5 animate-in-fade">
        <Card className="text-center">
          <CardContent className="pt-8 space-y-4">
            <p className="text-sm text-muted-foreground">Simulado concluído, Alice!</p>
            <div className="text-5xl font-bold text-primary">
              {resultado.acertos}<span className="text-2xl text-muted-foreground">/{resultado.total}</span>
            </div>
            <Progress value={taxa} className="h-3 max-w-xs mx-auto" />
            <p className="text-sm text-muted-foreground">{taxa}% de acerto</p>
          </CardContent>
        </Card>

        <div>
          <h2 className="text-sm font-semibold mb-3">Desempenho por área</h2>
          <div className="space-y-3">
            {Object.entries(resultado.porArea).map(([area, stats]) => {
              const taxaArea = Math.round((stats.acertos / stats.total) * 100);
              return (
                <Card key={area}>
                  <CardContent className="pt-4 space-y-2">
                    <div className="flex justify-between items-center">
                      <Badge variant="secondary">{area}</Badge>
                      <span className="text-sm font-bold">{stats.acertos}/{stats.total}</span>
                    </div>
                    <Progress value={taxaArea} className="h-2" />
                    <p className="text-xs text-muted-foreground text-right">{taxaArea}%</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        <div className="flex gap-2">
          <Link href="/" className="flex-1"><Button variant="outline" className="w-full">Início</Button></Link>
          <Button className="flex-1" onClick={() => setEtapa('config')}>Novo simulado</Button>
        </div>
      </div>
    );
  }

  // SIMULADO
  const questao = questoes[atual];
  if (!questao) return null;

  return (
    <div className="pt-4 space-y-4 animate-in-fade">
      {/* Timer */}
      <div className="sticky top-0 z-10 -mx-4 px-4 py-3 bg-background/95 backdrop-blur-lg border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className={`h-5 w-5 ${tempoRestante < 60 ? 'text-destructive' : 'text-primary'}`} />
            <span className={`text-lg font-bold tabular-nums ${tempoRestante < 60 ? 'text-destructive' : ''}`}>
              {formatarTempo(tempoRestante)}
            </span>
          </div>
          <span className="text-sm text-muted-foreground">
            {atual + 1}/{questoes.length}
          </span>
        </div>
        <Progress value={((atual + 1) / questoes.length) * 100} className="h-1 mt-2" />
      </div>

      {/* Questão */}
      <Card>
        <CardContent className="pt-6">
          {questao.topico && (
            <Badge variant="secondary" className="mb-3">{questao.topico.area}</Badge>
          )}
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{questao.enunciado}</p>
        </CardContent>
      </Card>

      {/* Alternativas */}
      <div className="space-y-2">
        {questao.alternativas.map((alt, i) => {
          const isSelecionada = i === respostas[atual];
          return (
            <button
              key={i}
              onClick={() => responder(i)}
              className={`w-full text-left rounded-lg border-2 p-3 transition-all ${
                isSelecionada
                  ? 'border-primary bg-primary/10'
                  : 'border-input bg-background hover:border-primary/50'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  isSelecionada ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}>
                  {letras[i]}
                </span>
                <span className="text-sm leading-relaxed flex-1">{alt}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Navegação */}
      <div className="flex gap-2 pt-2">
        <Button variant="outline" onClick={anterior} disabled={atual === 0} className="flex-1">
          <ChevronLeft className="h-4 w-4 mr-1" /> Anterior
        </Button>
        {atual < questoes.length - 1 ? (
          <Button onClick={proxima} className="flex-1">
            Próxima <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        ) : (
          <Button onClick={() => finalizar(respostas, questoes)} className="flex-1">
            Finalizar <CheckCircle2 className="h-4 w-4 ml-1" />
          </Button>
        )}
      </div>

      <Button variant="ghost" onClick={() => finalizar(respostas, questoes)} className="w-full text-destructive">
        Encerrar simulado
      </Button>
    </div>
  );
}
