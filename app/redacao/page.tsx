'use client';

import { supabase, Redacao } from '@/lib/supabase';
import { callAI, AiResultado } from '@/lib/ai';
import { useEffect, useState, useRef, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Sparkles, Clock, PenLine, Loader2, CheckCircle2, RotateCcw, History } from 'lucide-react';

const COMPETENCIAS = [
  { key: 'c1', nome: 'Norma-padrão', desc: 'Domínio da norma culta' },
  { key: 'c2', nome: 'Proposta e repertório', desc: 'Compreensão e conceitos' },
  { key: 'c3', nome: 'Argumentação', desc: 'Argumentos e informações' },
  { key: 'c4', nome: 'Coesão', desc: 'Coerência e coesão textual' },
  { key: 'c5', nome: 'Proposta de intervenção', desc: 'Solução para o problema' },
] as const;

export default function RedacaoPage() {
  const [etapa, setEtapa] = useState<'inicio' | 'escrevendo' | 'corrigida'>('inicio');
  const [tema, setTema] = useState('');
  const [contexto, setContexto] = useState('');
  const [texto, setTexto] = useState('');
  const [tempoRestante, setTempoRestante] = useState(60 * 60);
  const [correcao, setCorrecao] = useState<AiResultado | null>(null);
  const [loadingTema, setLoadingTema] = useState(false);
  const [loadingCorrecao, setLoadingCorrecao] = useState(false);
  const [historico, setHistorico] = useState<Redacao[]>([]);
  const [showHistorico, setShowHistorico] = useState(false);
  const [erro, setErro] = useState('');
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const carregarHistorico = useCallback(async () => {
    const { data } = await supabase
      .from('redacoes')
      .select('*')
      .order('criado_em', { ascending: false })
      .limit(10);
    setHistorico((data as Redacao[]) || []);
  }, []);

  useEffect(() => {
    carregarHistorico();
  }, [carregarHistorico]);

  useEffect(() => {
    if (etapa !== 'escrevendo') return;
    timerRef.current = setInterval(() => {
      setTempoRestante((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [etapa]);

  const gerarTema = async () => {
    if (loadingTema) return;
    setLoadingTema(true);
    setErro('');
    try {
      const resultado = await callAI('gerar_tema', {});
      if (resultado.tipo === 'tema') {
        setTema(resultado.tema);
        setContexto(resultado.contexto || '');
        setTexto('');
        setTempoRestante(60 * 60);
        setCorrecao(null);
        setEtapa('escrevendo');
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui gerar agora, tenta de novo em instantes.');
    } finally {
      setLoadingTema(false);
    }
  };

  const corrigir = async () => {
    if (loadingCorrecao) return;
    if (texto.trim().length < 100) {
      setErro('Escreva pelo menos 100 palavras antes de corrigir.');
      return;
    }
    setLoadingCorrecao(true);
    setErro('');
    try {
      const resultado = await callAI('corrigir_redacao', { tema, texto });
      if (resultado.tipo === 'correcao') {
        setCorrecao(resultado);
        setEtapa('corrigida');
        // Salvar no banco
        await supabase.from('redacoes').insert({
          tema,
          texto,
          nota_c1: resultado.nota_c1,
          nota_c2: resultado.nota_c2,
          nota_c3: resultado.nota_c3,
          nota_c4: resultado.nota_c4,
          nota_c5: resultado.nota_c5,
          nota_total: resultado.nota_total,
          comentario: resultado.comentario_geral,
        });
        carregarHistorico();
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui gerar agora, tenta de novo em instantes.');
    } finally {
      setLoadingCorrecao(false);
    }
  };

  const reiniciar = () => {
    setEtapa('inicio');
    setTema('');
    setContexto('');
    setTexto('');
    setCorrecao(null);
    setErro('');
    setTempoRestante(60 * 60);
  };

  const formatarTempo = (s: number) => {
    const h = Math.floor(s / 3600);
    const min = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h}:${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const palavras = texto.trim() ? texto.trim().split(/\s+/).length : 0;

  // INÍCIO
  if (etapa === 'inicio') {
    return (
      <div className="pt-4 space-y-5 animate-in-fade">
        <div>
          <h1 className="text-2xl font-bold">Redação</h1>
          <p className="text-sm text-muted-foreground mt-1">Treine como na prova real</p>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="text-center space-y-2">
              <PenLine className="h-10 w-10 text-primary mx-auto" />
              <h2 className="font-semibold">Nova redação</h2>
              <p className="text-sm text-muted-foreground">
                A IA gera um tema inédito no estilo ENEM. Você tem 60 minutos para escrever e pode pedir a correção quando terminar.
              </p>
            </div>
            <Button onClick={gerarTema} disabled={loadingTema} className="w-full" size="lg">
              {loadingTema ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Gerando tema...</>
              ) : (
                <><Sparkles className="h-4 w-4 mr-2" /> Gerar tema</>
              )}
            </Button>
            {erro && <p className="text-sm text-destructive text-center">{erro}</p>}
          </CardContent>
        </Card>

        {historico.length > 0 && (
          <div>
            <button
              onClick={() => setShowHistorico(!showHistorico)}
              className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <History className="h-4 w-4" /> Histórico ({historico.length})
            </button>
            {showHistorico && (
              <div className="space-y-2 mt-3">
                {historico.map((r) => (
                  <Card key={r.id}>
                    <CardContent className="pt-3 pb-3">
                      <div className="flex justify-between items-start gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{r.tema}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(r.criado_em).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                        <Badge variant={r.nota_total >= 700 ? 'default' : r.nota_total >= 500 ? 'secondary' : 'destructive'}>
                          {r.nota_total}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // CORRIGIDA
  if (etapa === 'corrigida' && correcao && correcao.tipo === 'correcao') {
    const c = correcao;
    return (
      <div className="pt-4 space-y-5 animate-in-fade">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle2 className="h-5 w-5 text-success" />
            <h1 className="text-lg font-bold">Correção pronta, Alice</h1>
          </div>
          <p className="text-sm text-muted-foreground truncate">Tema: {tema}</p>
        </div>

        {/* Nota total */}
        <Card className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground border-0 shadow-lg">
          <CardContent className="pt-6 text-center">
            <p className="text-sm opacity-90">Nota final</p>
            <p className="text-6xl font-bold">{c.nota_total}</p>
            <p className="text-sm opacity-90">de 1000</p>
          </CardContent>
        </Card>

        {/* Competências */}
        <div className="space-y-3">
          {COMPETENCIAS.map((comp) => {
            const nota = c[`nota_${comp.key}` as keyof typeof c] as number;
            const comentario = c.comentarios[comp.key as keyof typeof c.comentarios] as string;
            return (
              <Card key={comp.key}>
                <CardContent className="pt-4 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm font-semibold">{comp.nome}</p>
                      <p className="text-xs text-muted-foreground">{comp.desc}</p>
                    </div>
                    <Badge variant={nota >= 150 ? 'default' : nota >= 100 ? 'secondary' : 'destructive'}>
                      {nota}/200
                    </Badge>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${nota >= 150 ? 'bg-success' : nota >= 100 ? 'bg-warning' : 'bg-destructive'}`}
                      style={{ width: `${(nota / 200) * 100}%` }}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">{comentario}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Comentário geral */}
        <Card>
          <CardContent className="pt-4">
            <h3 className="text-sm font-semibold mb-2">Comentário geral</h3>
            <p className="text-sm leading-relaxed">{c.comentario_geral}</p>
          </CardContent>
        </Card>

        <Button onClick={reiniciar} className="w-full" size="lg">
          <RotateCcw className="h-4 w-4 mr-2" /> Nova redação
        </Button>
      </div>
    );
  }

  // ESCREVENDO
  return (
    <div className="pt-4 space-y-4 animate-in-fade">
      {/* Timer */}
      <div className="sticky top-0 z-10 -mx-4 px-4 py-3 bg-background/95 backdrop-blur-lg border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className={`h-5 w-5 ${tempoRestante < 300 ? 'text-destructive' : 'text-primary'}`} />
            <span className={`text-lg font-bold tabular-nums ${tempoRestante < 300 ? 'text-destructive' : ''}`}>
              {formatarTempo(tempoRestante)}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">{palavras} palavras</span>
        </div>
      </div>

      {/* Tema */}
      <Card className="bg-accent/50 border-primary/20">
        <CardContent className="pt-4">
          <p className="text-xs text-primary font-semibold mb-1">TEMA</p>
          <h2 className="text-base font-bold leading-snug">{tema}</h2>
          {contexto && (
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{contexto}</p>
          )}
        </CardContent>
      </Card>

      {/* Texto */}
      <div className="space-y-2">
        <Textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escreva sua redação aqui... Lembre-se: mínimo 8 linhas, proposta de intervenção ao final."
          className="min-h-[300px] text-sm leading-relaxed resize-none"
        />
        {erro && <p className="text-sm text-destructive">{erro}</p>}
      </div>

      <div className="flex gap-2">
        <Button variant="outline" onClick={reiniciar} className="flex-1">Cancelar</Button>
        <Button onClick={corrigir} disabled={loadingCorrecao || palavras < 50} className="flex-1">
          {loadingCorrecao ? (
            <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Corrigindo...</>
          ) : (
            <><CheckCircle2 className="h-4 w-4 mr-2" /> Corrigir</>
          )}
        </Button>
      </div>
    </div>
  );
}
