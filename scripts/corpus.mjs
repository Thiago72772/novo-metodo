/**
 * Condensa os PDFs de estudo (já convertidos em .txt) num corpus enxuto por
 * área do ENEM, respeitando um orçamento de caracteres por arquivo.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const MAPA_AREAS = [
  { padrao: /algebra|matematica/i, area: "Matemática", materia: "Matemática" },
  { padrao: /fisica/i, area: "Ciências da Natureza", materia: "Física" },
  { padrao: /quimica/i, area: "Ciências da Natureza", materia: "Química" },
  { padrao: /biologia/i, area: "Ciências da Natureza", materia: "Biologia" },
  { padrao: /literatura/i, area: "Linguagens", materia: "Literatura" },
  { padrao: /portugues/i, area: "Linguagens", materia: "Língua Portuguesa" },
  { padrao: /alusoes|palavras-chave/i, area: "Linguagens", materia: "Repertório e redação" },
  { padrao: /geografia/i, area: "Ciências Humanas", materia: "Geografia" },
  { padrao: /historia/i, area: "Ciências Humanas", materia: "História" },
];

function limpar(texto) {
  return texto
    .replace(/\r/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && !/^[.\s|_-]+$/.test(l) && !/^\|?\d+$/.test(l))
    .join("\n");
}

/** Amostra o texto inteiro de forma uniforme para caber no orçamento. */
function amostrar(texto, limite) {
  if (texto.length <= limite) return texto;
  const blocos = 40;
  const tamanho = Math.floor(limite / blocos);
  const passo = Math.floor(texto.length / blocos);
  let saida = "";
  for (let i = 0; i < blocos; i++) {
    saida += texto.slice(i * passo, i * passo + tamanho) + "\n[...]\n";
  }
  return saida;
}

export function carregarCorpus(dir, limitePorArquivo = 24000) {
  const vistos = new Set();
  const docs = [];
  for (const arquivo of readdirSync(dir).sort()) {
    if (!arquivo.endsWith(".txt")) continue;
    const entrada = MAPA_AREAS.find((m) => m.padrao.test(arquivo));
    if (!entrada) continue;
    const bruto = limpar(readFileSync(join(dir, arquivo), "utf8"));
    if (bruto.length < 2000) continue;
    const chave = `${entrada.materia}:${bruto.length}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    docs.push({
      arquivo,
      area: entrada.area,
      materia: entrada.materia,
      texto: amostrar(bruto, limitePorArquivo),
    });
  }
  return docs;
}
