'use client';

import { supabase, Tentativa } from '@/lib/supabase';
import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, Loader2 } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const AREA_CORES: Record<string, string> = {
  'Linguagens': 'hsl(var(--chart-1))',
  'Matemática': 'hsl(var(--chart-2))',
  'Ciências Humanas': 'hsl(var(--chart-3))',
  'Ciências da Natureza': 'hsl(var(--chart-4))',
  'Geral': 'hsl(var(--chart-5))',
};

export default function ProgressoPage() {
  const [dados, setDados] = useState<Record<string, any[]>>({});
  const [areas, setAreas] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [resumo, setResumo] = useState<{ total: number; acertos: number; taxa: number }>({
    total: 0,
    acertos: 0,
    taxa: 0,
  });

  const carregar = useCallback(async () => {
    setLoading(true);

    const { data: tentativas } = await supabase
      .from('tentativas')
      .select('*')
      .order('criado_em', { ascending: true });

    if (!tentativas || tentativas.length === 0) {
      setLoading(false);
      return;
    }

    const total = tentativas.length;
    const acertos = tentativas.filter((t: Tentativa) => t.correta).length;
    setResumo({
      total,
      acertos,
      taxa: Math.round((acertos / total) * 100),
    });

    // Agrupar por área e por dia
    const porArea: Record<string, Record<string, { acertos: number; total: number }>> = {};

    tentativas.forEach((t: Tentativa) => {
      const area = t.area || 'Geral';
      const dia = format(new Date(t.criado_em), 'yyyy-MM-dd');

      if (!porArea[area]) porArea[area] = {};
      if (!porArea[area][dia]) porArea[area][dia] = { acertos: 0, total: 0 };

      porArea[area][dia].total++;
      if (t.correta) porArea[area][dia].acertos++;
    });

    // Obter todos os dias únicos
    const todosDias = new Set<string>();
    Object.values(porArea).forEach((dias) => {
      Object.keys(dias).forEach((d) => todosDias.add(d));
    });
    const diasOrdenados = Array.from(todosDias).sort();

    // Construir dados para o gráfico
    const areasLista = Object.keys(porArea).sort();
    setAreas(areasLista);

    const dadosPorArea: Record<string, any[]> = {};
    areasLista.forEach((area) => {
      dadosPorArea[area] = diasOrdenados.map((dia) => {
        const stats = porArea[area][dia];
        return {
          dia: format(new Date(dia + 'T00:00:00'), 'dd/MM', { locale: ptBR }),
          taxa: stats ? Math.round((stats.acertos / stats.total) * 100) : null,
          acertos: stats?.acertos || 0,
          total: stats?.total || 0,
        };
      });
    });

    setDados(dadosPorArea);
    setLoading(false);
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Combinar dados de todas as áreas em um array para o gráfico
  const dadosCombinados = areas.length > 0
    ? dados[areas[0]]?.map((item: any, i: number) => {
        const ponto: any = { dia: item.dia };
        areas.forEach((area) => {
          ponto[area] = dados[area]?.[i]?.taxa ?? null;
        });
        return ponto;
      }) || []
    : [];

  return (
    <div className="pt-4 space-y-5 animate-in-fade">
      <div>
        <h1 className="text-2xl font-bold">Progresso</h1>
        <p className="text-sm text-muted-foreground mt-1">Acompanhe sua evolução por área</p>
      </div>

      {loading ? (
        <div className="pt-20 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : resumo.total === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center space-y-2">
            <TrendingUp className="h-10 w-10 text-muted-foreground mx-auto" />
            <p className="text-muted-foreground text-sm">
              Nenhuma tentativa registrada ainda. Responda questões no estudo ou simulado para ver seu progresso aqui.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Resumo */}
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold text-primary">{resumo.total}</p>
                <p className="text-xs text-muted-foreground">Questões respondidas</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold text-success">{resumo.acertos}</p>
                <p className="text-xs text-muted-foreground">Acertos</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold">{resumo.taxa}%</p>
                <p className="text-xs text-muted-foreground">Taxa de acerto</p>
              </CardContent>
            </Card>
          </div>

          {/* Gráfico */}
          <Card>
            <CardContent className="pt-6">
              <h2 className="text-sm font-semibold mb-4">Taxa de acerto por área ao longo do tempo</h2>
              {dadosCombinados.length > 0 && (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={dadosCombinados} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="dia"
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(value: any) => [`${value}%`, '']}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {areas.map((area) => (
                      <Line
                        key={area}
                        type="monotone"
                        dataKey={area}
                        stroke={AREA_CORES[area] || 'hsl(var(--chart-5))'}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Resumo por área */}
          <div>
            <h2 className="text-sm font-semibold mb-3">Desempenho atual por área</h2>
            <div className="space-y-2">
              {areas.map((area) => {
                const dadosArea = dados[area];
                if (!dadosArea || dadosArea.length === 0) return null;
                const ultimo = dadosArea[dadosArea.length - 1];
                return (
                  <Card key={area}>
                    <CardContent className="pt-3 pb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: AREA_CORES[area] || 'hsl(var(--chart-5))' }}
                        />
                        <span className="text-sm font-medium">{area}</span>
                      </div>
                      <Badge variant="secondary">{ultimo.taxa ?? 0}%</Badge>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
