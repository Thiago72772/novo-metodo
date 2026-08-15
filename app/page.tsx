'use client';

import { supabase } from '@/lib/supabase';
import { Topico } from '@/lib/supabase';
import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Target, Clock, TrendingUp, Calendar, ArrowRight, Settings, FileText, PenLine } from 'lucide-react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

type MissaoItem = {
  topico: Topico;
  prioridade: number;
  revisaoVencida: boolean;
};

export default function HomePage() {
  const [missoes, setMissoes] = useState<MissaoItem[]>([]);
  const [dataProva, setDataProva] = useState<string | null>(null);
  const [meta, setMeta] = useState(5);
  const [loading, setLoading] = useState(true);
  const [showConfig, setShowConfig] = useState(false);
  const [novaData, setNovaData] = useState('');
  const [novaMeta, setNovaMeta] = useState(5);

  const carregar = useCallback(async () => {
    setLoading(true);

    const { data: config } = await supabase
      .from('config')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (config) {
      setDataProva(config.data_prova);
      setMeta(config.meta || 5);
      setNovaData(config.data_prova || '');
      setNovaMeta(config.meta || 5);
    }

    const { data: topicos } = await supabase
      .from('topicos')
      .select('*')
      .order('peso', { ascending: false });

    if (!topicos || topicos.length === 0) {
      setLoading(false);
      return;
    }

    const hoje = new Date().toISOString().split('T')[0];
    const items: MissaoItem[] = topicos.map((t: Topico) => ({
      topico: t,
      prioridade: t.peso * (100 - t.nivel_dominio),
      revisaoVencida: !!t.proxima_revisao && t.proxima_revisao <= hoje,
    }));

    // Primeiro revisões vencidas, depois por prioridade
    items.sort((a, b) => {
      if (a.revisaoVencida && !b.revisaoVencida) return -1;
      if (!a.revisaoVencida && b.revisaoVencida) return 1;
      return b.prioridade - a.prioridade;
    });

    setMissoes(items.slice(0, meta));
    setLoading(false);
  }, [meta]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const salvarConfig = async () => {
    await supabase
      .from('config')
      .upsert({
        id: 1,
        data_prova: novaData || null,
        meta: novaMeta,
        updated_at: new Date().toISOString(),
      });
    setDataProva(novaData || null);
    setMeta(novaMeta);
    setShowConfig(false);
    carregar();
  };

  const diasParaProva = dataProva
    ? Math.ceil(
        (new Date(dataProva).getTime() - new Date().getTime()) /
          (1000 * 60 * 60 * 24),
      )
    : null;

  return (
    <div className="space-y-5 animate-in-fade">
      {/* Header */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <p className="text-sm text-muted-foreground">Bem-vinda de volta,</p>
          <h1 className="text-2xl font-bold tracking-tight">Alice</h1>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setShowConfig(!showConfig)}>
          <Settings className="h-5 w-5" />
        </Button>
      </div>

      {/* Config */}
      {showConfig && (
        <Card className="animate-in-fade">
          <CardContent className="pt-4 space-y-3">
            <div>
              <label className="text-sm font-medium">Data da prova</label>
              <input
                type="date"
                value={novaData || ''}
                onChange={(e) => setNovaData(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Tópicos por dia: {novaMeta}</label>
              <input
                type="range"
                min={3}
                max={10}
                value={novaMeta}
                onChange={(e) => setNovaMeta(Number(e.target.value))}
                className="mt-1 w-full"
              />
            </div>
            <Button onClick={salvarConfig} className="w-full">Salvar</Button>
          </CardContent>
        </Card>
      )}

      {/* Countdown */}
      {diasParaProva !== null && (
        <Card className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground border-0 shadow-lg">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <p className="text-sm opacity-90 flex items-center gap-1.5">
                <Calendar className="h-4 w-4" /> Contagem regressiva
              </p>
              <p className="text-4xl font-bold mt-1">{diasParaProva}</p>
              <p className="text-sm opacity-90">dias até a prova</p>
            </div>
            <div className="text-right">
              <p className="text-xs opacity-75">Data</p>
              <p className="text-sm font-medium">
                {format(new Date(dataProva!), "dd/MM/yyyy", { locale: ptBR })}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Missão do dia */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Target className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Missão de hoje</h2>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
            ))}
          </div>
        ) : missoes.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center space-y-3">
              <p className="text-muted-foreground text-sm">
                Nenhum tópico importado ainda. Importe seus tópicos para começar a estudar.
              </p>
              <Link href="/importar">
                <Button variant="outline" className="w-full">
                  Importar conteúdo <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {missoes.map(({ topico, prioridade, revisaoVencida }) => (
              <Link key={topico.id} href={`/estudo?topico=${topico.id}`}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer group">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="secondary" className="text-xs">
                            {topico.area}
                          </Badge>
                          {revisaoVencida && (
                            <Badge variant="destructive" className="text-xs">
                              <Clock className="h-3 w-3 mr-1" /> Revisão
                            </Badge>
                          )}
                        </div>
                        <h3 className="font-semibold text-sm truncate">{topico.nome}</h3>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                      <span>Peso {topico.peso}/10</span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <TrendingUp className="h-3 w-3" /> Prioridade {prioridade}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Domínio</span>
                        <span className="font-medium">{topico.nivel_dominio}%</span>
                      </div>
                      <Progress value={topico.nivel_dominio} className="h-2" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Acesso rápido */}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Link href="/simulado">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="pt-4 flex flex-col items-center gap-1">
              <FileText className="h-6 w-6 text-primary" />
              <span className="text-sm font-medium">Simulado</span>
            </CardContent>
          </Card>
        </Link>
        <Link href="/redacao">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="pt-4 flex flex-col items-center gap-1">
              <PenLine className="h-6 w-6 text-primary" />
              <span className="text-sm font-medium">Redação</span>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
