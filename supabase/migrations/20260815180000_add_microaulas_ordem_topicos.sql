/*
# Microaulas e ordem de progressão nos tópicos

1. Alterações
- `topicos.microaulas` (jsonb): microaulas curtas do tópico, no formato
  [{"titulo": "...", "conteudo": "..."}]. Alimenta a etapa ENSINAR do ciclo.
- `topicos.ordem` (int): ordem de progressão dentro da área, do básico ao nível
  de prova (1 = primeiro a estudar).
- Índice único (area, nome) para o seed de conteúdo ser idempotente.

2. Notas
- Alteração aditiva: nenhuma tabela nova, nenhuma coluna existente alterada.
*/

ALTER TABLE topicos ADD COLUMN IF NOT EXISTS microaulas jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE topicos ADD COLUMN IF NOT EXISTS ordem int NOT NULL DEFAULT 99;

CREATE UNIQUE INDEX IF NOT EXISTS idx_topicos_area_nome ON topicos(area, nome);
CREATE INDEX IF NOT EXISTS idx_topicos_ordem ON topicos(area, ordem);
