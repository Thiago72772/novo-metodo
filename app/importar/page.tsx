'use client';

import { supabase } from '@/lib/supabase';
import { estruturarConteudo, ImportItem } from '@/lib/ai';
import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Upload, CheckCircle2, AlertCircle, ChevronLeft, FileJson, Sparkles, Loader2, FileText, Code2 } from 'lucide-react';
import Link from 'next/link';

const LIMITE_CHARS = 6000;

const exemplo = `[
  {
    "area": "Matemática",
    "topico": "Funções",
    "peso": 9,
    "questoes": [
      {
        "enunciado": "Se f(x) = 2x + 3, qual o valor de f(5)?",
        "alternativas": ["8", "10", "13", "15", "7"],
        "correta": 2,
        "explicacao": "f(5) = 2(5) + 3 = 13",
        "dificuldade": "facil"
      }
    ]
  }
]`;

export default function ImportarPage() {
  const [modo, setModo] = useState<'inteligente' | 'avancado'>('inteligente');

  // Modo inteligente
  const [texto, setTexto] = useState('');
  const [estruturando, setEstruturando] = useState(false);
  const [preview, setPreview] = useState<ImportItem[] | null>(null);
  const [importando, setImportando] = useState(false);

  // Modo avançado (JSON)
  const [json, setJson] = useState('');

  // Status geral
  const [status, setStatus] = useState<'idle' | 'sucesso' | 'erro'>('idle');
  const [erro, setErro] = useState('');
  const [resultado, setResultado] = useState<{ topicos: number; questoes: number } | null>(null);

  const limpar = () => {
    setTexto('');
    setPreview(null);
    setJson('');
    setStatus('idle');
    setErro('');
    setResultado(null);
  };

  const estruturar = async () => {
    if (estruturando) return;
    if (!texto.trim()) return;
    if (texto.length > LIMITE_CHARS) {
      setErro(`O texto ultrapassou o limite de ${LIMITE_CHARS} caracteres. Divida em partes menores e importe uma de cada vez.`);
      return;
    }

    setEstruturando(true);
    setErro('');
    setPreview(null);
    setStatus('idle');

    try {
      const itens = await estruturarConteudo(texto);
      if (itens.length === 0) {
        setErro('Não consegui extrair tópicos desse texto. Tente um texto com mais conteúdo.');
        return;
      }
      setPreview(itens);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui gerar agora, tenta de novo em instantes.');
    } finally {
      setEstruturando(false);
    }
  };

  const confirmarImportacao = async () => {
    if (importando || !preview) return;
    setImportando(true);
    setErro('');

    let topicosCount = 0;
    let questoesCount = 0;

    try {
      for (const item of preview) {
        if (!item.area || !item.topico) continue;

        const { data: topicoData, error: topicoErr } = await supabase
          .from('topicos')
          .insert({
            area: item.area,
            nome: item.topico,
            peso: item.peso || 5,
            nivel_dominio: 0,
            proxima_revisao: new Date().toISOString().split('T')[0],
          })
          .select('id')
          .single();

        if (topicoErr) throw new Error(`Erro ao inserir tópico ${item.topico}: ${topicoErr.message}`);
        topicosCount++;

        if (item.questoes && item.questoes.length > 0) {
          const questoesInsert = item.questoes.map((q) => ({
            topico_id: topicoData.id,
            enunciado: q.enunciado,
            alternativas: q.alternativas,
            correta: q.correta,
            explicacao: q.explicacao || null,
            dificuldade: q.dificuldade || 'medio',
          }));

          const { error: qErr } = await supabase.from('questoes').insert(questoesInsert);
          if (qErr) throw new Error(`Erro ao inserir questões: ${qErr.message}`);
          questoesCount += item.questoes.length;
        }
      }

      setResultado({ topicos: topicosCount, questoes: questoesCount });
      setStatus('sucesso');
      setTexto('');
      setPreview(null);
    } catch (e) {
      setStatus('erro');
      setErro(e instanceof Error ? e.message : 'Erro ao importar');
    } finally {
      setImportando(false);
    }
  };

  const importarJson = async () => {
    if (importando) return;
    setStatus('idle');
    setErro('');
    setResultado(null);

    let dados: ImportItem[];
    try {
      dados = JSON.parse(json);
      if (!Array.isArray(dados)) throw new Error('O JSON deve ser um array');
    } catch {
      setStatus('erro');
      setErro('JSON inválido. Verifique o formato e tente novamente.');
      return;
    }

    setImportando(true);
    let topicosCount = 0;
    let questoesCount = 0;

    try {
      for (const item of dados) {
        if (!item.area || !item.topico) {
          throw new Error('Item inválido: area e topico são obrigatórios');
        }

        const { data: topicoData, error: topicoErr } = await supabase
          .from('topicos')
          .insert({
            area: item.area,
            nome: item.topico,
            peso: item.peso || 5,
            nivel_dominio: 0,
            proxima_revisao: new Date().toISOString().split('T')[0],
          })
          .select('id')
          .single();

        if (topicoErr) throw new Error(`Erro ao inserir tópico ${item.topico}: ${topicoErr.message}`);
        topicosCount++;

        if (item.questoes && item.questoes.length > 0) {
          const questoesInsert = item.questoes.map((q) => ({
            topico_id: topicoData.id,
            enunciado: q.enunciado,
            alternativas: q.alternativas,
            correta: q.correta,
            explicacao: q.explicacao || null,
            dificuldade: q.dificuldade || 'medio',
          }));

          const { error: qErr } = await supabase.from('questoes').insert(questoesInsert);
          if (qErr) throw new Error(`Erro ao inserir questões: ${qErr.message}`);
          questoesCount += item.questoes.length;
        }
      }

      setResultado({ topicos: topicosCount, questoes: questoesCount });
      setStatus('sucesso');
      setJson('');
    } catch (e) {
      setStatus('erro');
      setErro(e instanceof Error ? e.message : 'Erro ao importar');
    } finally {
      setImportando(false);
    }
  };

  return (
    <div className="pt-4 space-y-5 animate-in-fade">
      <Link href="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Voltar ao início
      </Link>

      <div>
        <div className="flex items-center gap-2">
          <FileJson className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Importar conteúdo</h1>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Importe tópicos e questões para o seu plano de estudos.
        </p>
      </div>

      {/* Seletor de modo */}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant={modo === 'inteligente' ? 'default' : 'outline'}
          onClick={() => { setModo('inteligente'); limpar(); }}
          className="w-full"
        >
          <Sparkles className="h-4 w-4 mr-2" /> Importação inteligente
        </Button>
        <Button
          variant={modo === 'avancado' ? 'default' : 'outline'}
          onClick={() => { setModo('avancado'); limpar(); }}
          className="w-full"
        >
          <Code2 className="h-4 w-4 mr-2" /> Modo avançado (JSON)
        </Button>
      </div>

      {/* MODO INTELIGENTE */}
      {modo === 'inteligente' && (
        <div className="space-y-4">
          <Card className="bg-muted/50">
            <CardContent className="pt-4 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" /> COMO FUNCIONA
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Cole texto cru copiado de PDF, apostila ou Google Drive (sem formatação).
                A IA organiza automaticamente em tópicos e questões no formato do app.
                Você revisa o resultado antes de confirmar.
              </p>
              <p className="text-xs text-muted-foreground">
                Limite de {LIMITE_CHARS.toLocaleString('pt-BR')} caracteres por importação. Se o texto for maior, divida em partes.
              </p>
            </CardContent>
          </Card>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm font-medium">Cole o texto aqui</label>
              <span className={`text-xs ${texto.length > LIMITE_CHARS ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
                {texto.length.toLocaleString('pt-BR')} / {LIMITE_CHARS.toLocaleString('pt-BR')}
              </span>
            </div>
            <Textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Cole aqui o texto do PDF, apostila ou documento..."
              className="min-h-[220px] text-sm leading-relaxed resize-none"
            />
          </div>

          <Button
            onClick={estruturar}
            disabled={!texto.trim() || estruturando || texto.length > LIMITE_CHARS}
            className="w-full"
            size="lg"
          >
            {estruturando ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Estruturando com IA...</>
            ) : (
              <><Sparkles className="h-4 w-4 mr-2" /> Estruturar e importar</>
            )}
          </Button>

          {erro && (
            <Card className="border-destructive bg-destructive/5 animate-in-fade">
              <CardContent className="pt-4 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                <p className="text-sm text-muted-foreground">{erro}</p>
              </CardContent>
            </Card>
          )}

          {/* Prévia do JSON estruturado */}
          {preview && (
            <div className="space-y-3 animate-in-fade">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-success" />
                <h2 className="text-sm font-semibold">Prévia do conteúdo estruturado</h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Revise abaixo. Se estiver bom, clique em confirmar. Você pode editar o texto e gerar de novo.
              </p>

              <div className="space-y-3">
                {preview.map((item, i) => (
                  <Card key={i}>
                    <CardContent className="pt-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">{item.area}</Badge>
                          <span className="text-sm font-semibold">{item.topico}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>Peso {item.peso || 5}</span>
                          <span>·</span>
                          <span>{item.questoes?.length || 0} questões</span>
                        </div>
                      </div>
                      {item.questoes && item.questoes.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          {item.questoes.slice(0, 2).map((q, qi) => (
                            <p key={qi} className="text-xs text-muted-foreground line-clamp-2">
                              {qi + 1}. {q.enunciado}
                            </p>
                          ))}
                          {item.questoes.length > 2 && (
                            <p className="text-xs text-muted-foreground">
                              +{item.questoes.length - 2} outras questões...
                            </p>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>

              <pre className="text-xs bg-muted rounded-lg p-3 overflow-x-auto leading-relaxed border border-border max-h-64 overflow-y-auto">
{JSON.stringify(preview, null, 2)}
              </pre>

              <div className="flex gap-2">
                <Button variant="outline" onClick={estruturar} disabled={estruturando} className="flex-1">
                  Gerar de novo
                </Button>
                <Button onClick={confirmarImportacao} disabled={importando} className="flex-1">
                  {importando ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Importando...</>
                  ) : (
                    <><Upload className="h-4 w-4 mr-2" /> Confirmar importação</>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODO AVANÇADO (JSON) */}
      {modo === 'avancado' && (
        <div className="space-y-4">
          <Card className="bg-muted/50">
            <CardContent className="pt-4 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">FORMATO ESPERADO</p>
              <pre className="text-xs bg-background rounded-lg p-3 overflow-x-auto leading-relaxed border border-border">
{exemplo}
              </pre>
              <div className="text-xs text-muted-foreground space-y-1">
                <p><strong>area:</strong> Linguagens, Matemática, Ciências Humanas ou Ciências da Natureza</p>
                <p><strong>peso:</strong> 1 a 10 (quanto mais importante, maior)</p>
                <p><strong>correta:</strong> índice 0-4 (0=A, 1=B, 2=C, 3=D, 4=E)</p>
                <p><strong>questoes:</strong> pode estar vazio (só importa o tópico)</p>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-2">
            <Textarea
              value={json}
              onChange={(e) => setJson(e.target.value)}
              placeholder="Cole seu JSON aqui..."
              className="min-h-[200px] text-xs font-mono resize-none"
            />
          </div>

          <Button
            onClick={importarJson}
            disabled={!json.trim() || importando}
            className="w-full"
            size="lg"
          >
            {importando ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Importando...</>
            ) : (
              <><Upload className="h-4 w-4 mr-2" /> Importar para o banco</>
            )}
          </Button>
        </div>
      )}

      {/* Status de sucesso/erro (ambos os modos) */}
      {status === 'sucesso' && resultado && (
        <Card className="border-success bg-success/5 animate-in-fade">
          <CardContent className="pt-4 flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-success flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm text-success">Importação concluída!</p>
              <p className="text-sm text-muted-foreground mt-1">
                {resultado.topicos} tópicos e {resultado.questoes} questões adicionados.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {status === 'erro' && modo === 'avancado' && (
        <Card className="border-destructive bg-destructive/5 animate-in-fade">
          <CardContent className="pt-4 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm text-destructive">Erro na importação</p>
              <p className="text-sm text-muted-foreground mt-1">{erro}</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
