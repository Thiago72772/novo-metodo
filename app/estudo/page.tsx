'use client';

import { supabase, Topico, Questao } from '@/lib/supabase';
import { callAI } from '@/lib/ai';
import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, XCircle, ArrowRight, Sparkles, Loader2, ChevronLeft } from 'lucide-react';
import Link from 'next/link';

export default function EstudoPage() {
  return (
    <Suspense fallback={<div className="pt-20 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <EstudoContent />
    </Suspense>
  );
}

function EstudoContent() {
  const searchParams = useSearchParams();
  const topicoId = searchParams.get('topico');

  const [topico, setTopico] = useState<Topico | null>(null);
  const [questoes, setQuestoes] = useState<Questao[]>([]);
  const [atual, setAtual] = useState(0);
  const [respostaSelecionada, setRespostaSelecionada] = useState<number | null>(null);
  const [respondido, setRespondido] = useState(false);
  const [acertos, setAcertos] = useState(0);
  const [totalRespondido, setTotalRespondido] = useState(0);
  const [loading, setLoading] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');
  const [acertosSeguidos, setAcertosSeguidos] = useState(0);
  const [showResultado, setShowResultado] = useState(false);

  const carregar = useCallback(async () => {
    if (!topicoId) {
      setLoading(false);
      return;
    }

    const { data: t } = await supabase
      .from('topicos')
      .select('*')
      .eq('id', topicoId)
      .maybeSingle();

    setTopico(t as Topico | null);

    const { data: q } = await supabase
      .from('questoes')
      .select('*')
      .eq('topico_id', topicoId);

    setQuestoes((q as Questao[]) || []);
    setLoading(false);
  }, [topicoId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const responder = async (index: number) => {
    if (respondido) return;
    setRespostaSelecionada(index);
    setRespondido(true);

    const questao = questoes[atual];
    const correta = index === questao.correta;
    setTotalRespondido((v) => v + 1);

    if (correta) {
      setAcertos((v) => v + 1);
      const novosAcertosSeguidos = acertosSeguidos + 1;
      setAcertosSeguidos(novosAcertosSeguidos);
      // Repetição espaçada: +3 dias * 1.5^acertosSeguidos
      const dias = Math.round(3 * Math.pow(1.5, novosAcertosSeguidos - 1));
      const proxima = new Date();
      proxima.setDate(proxima.getDate() + dias);
      const novoNivel = Math.min(100, (topico?.nivel_dominio || 0) + 5);
      await supabase
        .from('topicos')
        .update({
          nivel_dominio: novoNivel,
          proxima_revisao: proxima.toISOString().split('T')[0],
        })
        .eq('id', topicoId!);
    } else {
      setAcertosSeguidos(0);
      const proxima = new Date();
      proxima.setDate(proxima.getDate() + 1);
      await supabase
        .from('topicos')
        .update({ proxima_revisao: proxima.toISOString().split('T')[0] })
        .eq('id', topicoId!);
    }

    await supabase.from('tentativas').insert({
      questao_id: questao.id,
      resposta: index,
      correta,
      area: topico?.area || null,
    });
  };

  const proxima = () => {
    if (atual < questoes.length - 1) {
      setAtual((v) => v + 1);
      setRespostaSelecionada(null);
      setRespondido(false);
    } else {
      setShowResultado(true);
    }
  };

  const gerarQuestao = async () => {
    if (!topico || gerando) return;
    setGerando(true);
    setErro('');
    try {
      const resultado = await callAI('gerar_questao', {
        area: topico.area,
        topico: topico.nome,
      });
      if (resultado.tipo === 'questao') {
        const { data } = await supabase
          .from('questoes')
          .insert({
            topico_id: topicoId,
            enunciado: resultado.enunciado,
            alternativas: resultado.alternativas,
            correta: resultado.correta,
            explicacao: resultado.explicacao,
            dificuldade: resultado.dificuldade,
          })
          .select('*')
          .single();
        if (data) {
          setQuestoes((prev) => [...prev, data as Questao]);
        }
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui gerar agora, tenta de novo em instantes.');
    } finally {
      setGerando(false);
    }
  };

  if (!topicoId) {
    return (
      <div className="pt-10 text-center space-y-4">
        <p className="text-muted-foreground">Selecione um tópico na tela inicial.</p>
        <Link href="/"><Button variant="outline">Voltar ao início</Button></Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="pt-20 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (showResultado) {
    const taxa = totalRespondido > 0 ? Math.round((acertos / totalRespondido) * 100) : 0;
    return (
      <div className="pt-8 space-y-6 animate-in-fade">
        <Card className="text-center">
          <CardContent className="pt-8 space-y-4">
            <div className="text-5xl">{taxa >= 70 ? '🎯' : '💪'}</div>
            <div>
              <p className="text-sm text-muted-foreground">Sessão concluída, Alice!</p>
              <h2 className="text-3xl font-bold mt-1">{acertos}/{totalRespondido}</h2>
              <p className="text-sm text-muted-foreground mt-1">{taxa}% de acerto</p>
            </div>
            <div className="w-full max-w-xs mx-auto">
              <Progress value={taxa} className="h-3" />
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Link href="/"><Button className="w-full">Voltar ao início</Button></Link>
              <Button variant="outline" onClick={() => { setAtual(0); setShowResultado(false); setAcertos(0); setTotalRespondido(0); setRespostaSelecionada(null); setRespondido(false); }}>
                Refazer
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const questao = questoes[atual];

  if (!questao) {
    return (
      <div className="pt-8 space-y-5 animate-in-fade">
        <Link href="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-4 w-4" /> Voltar
        </Link>
        <Card>
          <CardContent className="pt-6 text-center space-y-4">
            {topico && (
              <>
                <Badge variant="secondary">{topico.area}</Badge>
                <h2 className="text-xl font-bold">{topico.nome}</h2>
              </>
            )}
            <p className="text-muted-foreground text-sm">
              Nenhuma questão cadastrada para este tópico ainda.
            </p>
            <Button onClick={gerarQuestao} disabled={gerando} className="w-full">
              {gerando ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Gerando questão...</>
              ) : (
                <><Sparkles className="h-4 w-4 mr-2" /> Gerar questão com IA</>
              )}
            </Button>
            {erro && <p className="text-sm text-destructive text-center">{erro}</p>}
            <p className="text-xs text-muted-foreground">
              Ou importe questões pela tela de importação.
            </p>
            <Link href="/importar"><Button variant="outline" className="w-full">Importar conteúdo</Button></Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const letras = ['A', 'B', 'C', 'D', 'E'];

  return (
    <div className="pt-4 space-y-4 animate-in-fade">
      <Link href="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Voltar
      </Link>

      {/* Cabeçalho do tópico */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{topico?.area}</Badge>
          <span className="text-xs text-muted-foreground">
            Questão {atual + 1} de {questoes.length}
          </span>
        </div>
        <h1 className="text-lg font-bold">{topico?.nome}</h1>
        <Progress value={(atual / questoes.length) * 100} className="h-1.5" />
      </div>

      {/* Questão */}
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{questao.enunciado}</p>
        </CardContent>
      </Card>

      {/* Alternativas */}
      <div className="space-y-2">
        {questao.alternativas.map((alt, i) => {
          const isCorreta = i === questao.correta;
          const isSelecionada = i === respostaSelecionada;

          let style = 'border-input bg-background hover:border-primary/50';
          if (respondido && isCorreta) {
            style = 'border-success bg-success/10 text-success';
          } else if (respondido && isSelecionada && !isCorreta) {
            style = 'border-destructive bg-destructive/10 text-destructive';
          } else if (respondido) {
            style = 'border-input bg-muted opacity-60';
          }

          return (
            <button
              key={i}
              onClick={() => responder(i)}
              disabled={respondido}
              className={`w-full text-left rounded-lg border-2 p-3 transition-all ${style} ${
                !respondido ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  respondido && isCorreta
                    ? 'bg-success text-success-foreground'
                    : respondido && isSelecionada && !isCorreta
                    ? 'bg-destructive text-destructive-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {letras[i]}
                </span>
                <span className="text-sm leading-relaxed flex-1">{alt}</span>
                {respondido && isCorreta && <CheckCircle2 className="h-5 w-5 text-success flex-shrink-0" />}
                {respondido && isSelecionada && !isCorreta && <XCircle className="h-5 w-5 text-destructive flex-shrink-0" />}
              </div>
            </button>
          );
        })}
      </div>

      {/* Feedback */}
      {respondido && (
        <Card className={`animate-in-fade ${respostaSelecionada === questao.correta ? 'border-success' : 'border-destructive'}`}>
          <CardContent className="pt-4 space-y-2">
            <div className="flex items-center gap-2">
              {respostaSelecionada === questao.correta ? (
                <><CheckCircle2 className="h-5 w-5 text-success" />
                <p className="font-semibold text-success text-sm">Mandou bem, Alice!</p></>
              ) : (
                <><XCircle className="h-5 w-5 text-destructive" />
                <p className="font-semibold text-destructive text-sm">Quase, Alice. Presta atenção:</p></>
              )}
            </div>
            {questao.explicacao && (
              <p className="text-sm text-muted-foreground leading-relaxed">{questao.explicacao}</p>
            )}
            <Button onClick={proxima} className="w-full mt-2">
              {atual < questoes.length - 1 ? 'Próxima questão' : 'Ver resultado'}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Gerar mais questões */}
      {!respondido && atual === questoes.length - 1 && (
        <>
          <Button variant="outline" onClick={gerarQuestao} disabled={gerando} className="w-full">
            {gerando ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Gerando...</>
            ) : (
              <><Sparkles className="h-4 w-4 mr-2" /> Gerar mais questões</>
            )}
          </Button>
          {erro && <p className="text-sm text-destructive text-center">{erro}</p>}
        </>
      )}
    </div>
  );
}
