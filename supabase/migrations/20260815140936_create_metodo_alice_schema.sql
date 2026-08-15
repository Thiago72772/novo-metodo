/*
# Método Alice - Database Schema

1. Overview
- Single-user personal ENEM study app (no auth, fixed user "Alice").
- All tables use anon+authenticated access since the app has no sign-in screen.
- 6 tables: topicos, questoes, tentativas, redacoes, cronograma, config.

2. New Tables
- `topicos`: Study topics grouped by ENEM area, with weight (1-10), mastery level (0-100), and next review date for spaced repetition.
- `questoes`: Multiple-choice questions linked to a topic, with 5 alternatives (jsonb), correct index, explanation, and difficulty.
- `tentativas`: Records of every question attempt (answer, whether correct, timestamp) — used for progress charts.
- `redacoes`: Essays with theme, full text, 5 ENEM competency scores (0-200 each), overall note (0-1000), and AI comment.
- `cronograma`: Study schedule entries (date, topic, status).
- `config`: Single-row app configuration (exam date, daily goal).

3. Security
- RLS enabled on all tables.
- All policies use TO anon, authenticated because this is a single-user no-auth app — the anon-key client must be able to read and write its own data.
- USING (true) / WITH CHECK (true) is acceptable here because all data is intentionally shared (single-user personal app, documented as such).

4. Important Notes
- Tables start EMPTY — no mock data. User imports content via /importar screen.
- `config` table holds a single row (id=1) for app-wide settings; a default row is inserted.
- Indexes added on frequently queried columns (area, topico_id, questao_id, criado_em).
*/

-- TOPICOS
CREATE TABLE IF NOT EXISTS topicos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  area text NOT NULL,
  nome text NOT NULL,
  peso int NOT NULL DEFAULT 5 CHECK (peso >= 1 AND peso <= 10),
  nivel_dominio int NOT NULL DEFAULT 0 CHECK (nivel_dominio >= 0 AND nivel_dominio <= 100),
  proxima_revisao date DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE topicos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_topicos" ON topicos;
CREATE POLICY "anon_select_topicos" ON topicos FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_topicos" ON topicos;
CREATE POLICY "anon_insert_topicos" ON topicos FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_topicos" ON topicos;
CREATE POLICY "anon_update_topicos" ON topicos FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_topicos" ON topicos;
CREATE POLICY "anon_delete_topicos" ON topicos FOR DELETE
  TO anon, authenticated USING (true);

-- QUESTOES
CREATE TABLE IF NOT EXISTS questoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topico_id uuid REFERENCES topicos(id) ON DELETE CASCADE,
  enunciado text NOT NULL,
  alternativas jsonb NOT NULL,
  correta int NOT NULL CHECK (correta >= 0 AND correta <= 4),
  explicacao text,
  dificuldade text DEFAULT 'medio' CHECK (dificuldade IN ('facil', 'medio', 'dificil')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE questoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_questoes" ON questoes;
CREATE POLICY "anon_select_questoes" ON questoes FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_questoes" ON questoes;
CREATE POLICY "anon_insert_questoes" ON questoes FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_questoes" ON questoes;
CREATE POLICY "anon_update_questoes" ON questoes FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_questoes" ON questoes;
CREATE POLICY "anon_delete_questoes" ON questoes FOR DELETE
  TO anon, authenticated USING (true);

-- TENTATIVAS
CREATE TABLE IF NOT EXISTS tentativas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  questao_id uuid REFERENCES questoes(id) ON DELETE CASCADE,
  resposta int NOT NULL,
  correta boolean NOT NULL,
  area text,
  criado_em timestamptz DEFAULT now()
);

ALTER TABLE tentativas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_tentativas" ON tentativas;
CREATE POLICY "anon_select_tentativas" ON tentativas FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_tentativas" ON tentativas;
CREATE POLICY "anon_insert_tentativas" ON tentativas FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_tentativas" ON tentativas;
CREATE POLICY "anon_update_tentativas" ON tentativas FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_tentativas" ON tentativas;
CREATE POLICY "anon_delete_tentativas" ON tentativas FOR DELETE
  TO anon, authenticated USING (true);

-- REDACOES
CREATE TABLE IF NOT EXISTS redacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tema text NOT NULL,
  texto text NOT NULL,
  nota_c1 int DEFAULT 0 CHECK (nota_c1 >= 0 AND nota_c1 <= 200),
  nota_c2 int DEFAULT 0 CHECK (nota_c2 >= 0 AND nota_c2 <= 200),
  nota_c3 int DEFAULT 0 CHECK (nota_c3 >= 0 AND nota_c3 <= 200),
  nota_c4 int DEFAULT 0 CHECK (nota_c4 >= 0 AND nota_c4 <= 200),
  nota_c5 int DEFAULT 0 CHECK (nota_c5 >= 0 AND nota_c5 <= 200),
  nota_total int DEFAULT 0 CHECK (nota_total >= 0 AND nota_total <= 1000),
  comentario text,
  criado_em timestamptz DEFAULT now()
);

ALTER TABLE redacoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_redacoes" ON redacoes;
CREATE POLICY "anon_select_redacoes" ON redacoes FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_redacoes" ON redacoes;
CREATE POLICY "anon_insert_redacoes" ON redacoes FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_redacoes" ON redacoes;
CREATE POLICY "anon_update_redacoes" ON redacoes FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_redacoes" ON redacoes;
CREATE POLICY "anon_delete_redacoes" ON redacoes FOR DELETE
  TO anon, authenticated USING (true);

-- CRONOGRAMA
CREATE TABLE IF NOT EXISTS cronograma (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  data date NOT NULL,
  topico_id uuid REFERENCES topicos(id) ON DELETE CASCADE,
  status text DEFAULT 'pendente' CHECK (status IN ('pendente', 'concluido', 'pulado')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE cronograma ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_cronograma" ON cronograma;
CREATE POLICY "anon_select_cronograma" ON cronograma FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_cronograma" ON cronograma;
CREATE POLICY "anon_insert_cronograma" ON cronograma FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_cronograma" ON cronograma;
CREATE POLICY "anon_update_cronograma" ON cronograma FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_cronograma" ON cronograma;
CREATE POLICY "anon_delete_cronograma" ON cronograma FOR DELETE
  TO anon, authenticated USING (true);

-- CONFIG (single-row app config)
CREATE TABLE IF NOT EXISTS config (
  id int PRIMARY KEY DEFAULT 1,
  data_prova date,
  meta int DEFAULT 5,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_config" ON config;
CREATE POLICY "anon_select_config" ON config FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_config" ON config;
CREATE POLICY "anon_insert_config" ON config FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_config" ON config;
CREATE POLICY "anon_update_config" ON config FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_config" ON config;
CREATE POLICY "anon_delete_config" ON config FOR DELETE
  TO anon, authenticated USING (true);

-- Insert default config row if not exists
INSERT INTO config (id, data_prova, meta)
VALUES (1, NULL, 5)
ON CONFLICT (id) DO NOTHING;

-- INDEXES for performance
CREATE INDEX IF NOT EXISTS idx_topicos_area ON topicos(area);
CREATE INDEX IF NOT EXISTS idx_topicos_revisao ON topicos(proxima_revisao);
CREATE INDEX IF NOT EXISTS idx_questoes_topico ON questoes(topico_id);
CREATE INDEX IF NOT EXISTS idx_tentativas_questao ON tentativas(questao_id);
CREATE INDEX IF NOT EXISTS idx_tentativas_criado ON tentativas(criado_em);
CREATE INDEX IF NOT EXISTS idx_tentativas_area ON tentativas(area);
CREATE INDEX IF NOT EXISTS idx_cronograma_data ON cronograma(data);