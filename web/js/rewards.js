// Recompensas: em vez de só "plantar uma árvore", o foco restaura um ambiente inteiro.
// Cada ambiente é um cômodo isométrico que começa às escuras e ganha vida item por item.
//
// Dois jeitos de desbloquear um item:
//   ritmo:  por NÍVEL. Como o nível sobe no ritmo escolhido pela pessoa (rápido, equilibrado ou calmo),
//           o tempo de estudo necessário muda com a configuração dela.
//   minimo: por HORAS TOTAIS DE ESTUDO, um mínimo fixo que não muda com o ritmo.
// Este arquivo não usa DOM: serve ao app e aos testes.

export const AMBIENTES = [
  {
    id: 'quarto', name: 'Quarto de estudos', blurb: 'Um cantinho só seu: comece no escuro e termine com tudo aceso.',
    items: [
      { id: 'tapete', name: 'Tapete', kind: 'ritmo', level: 2, hint: 'Aquece o chão do quarto.' },
      { id: 'escrivaninha', name: 'Escrivaninha', kind: 'ritmo', level: 3, hint: 'O lugar do foco.' },
      { id: 'luminaria', name: 'Luminária', kind: 'ritmo', level: 4, hint: 'Acende a luz do quarto.' },
      { id: 'cadeira', name: 'Cadeira', kind: 'ritmo', level: 6, hint: 'Para as sessões longas.' },
      { id: 'estante', name: 'Estante', kind: 'ritmo', level: 8, hint: 'Guarda os livros que você já domina.' },
      { id: 'planta', name: 'Planta', kind: 'ritmo', level: 10, hint: 'Um pouco de verde para respirar.' },
      { id: 'janela', name: 'Janela com vista', kind: 'minimo', hours: 1, hint: 'Deixa a luz do dia entrar.' },
      { id: 'gato', name: 'Gato de companhia', kind: 'minimo', hours: 4, hint: 'Cochila ao lado de quem estuda.' },
    ],
  },
  {
    id: 'biblioteca', name: 'Biblioteca abandonada', blurb: 'Poeira, silêncio e livros esquecidos. Acenda as luzes e devolva a vida ao lugar.',
    items: [
      { id: 'escada', name: 'Escada de estante', kind: 'ritmo', level: 12, hint: 'Alcança as prateleiras mais altas.' },
      { id: 'estantealta', name: 'Estante alta', kind: 'ritmo', level: 14, hint: 'Cheia de livros que voltam a ser lidos.' },
      { id: 'mesaleitura', name: 'Mesa de leitura', kind: 'ritmo', level: 16, hint: 'Com uma lâmpada verde de biblioteca.' },
      { id: 'globo', name: 'Globo antigo', kind: 'ritmo', level: 19, hint: 'Gira com o mundo que você aprende.' },
      { id: 'poltrona', name: 'Poltrona', kind: 'ritmo', level: 22, hint: 'Para ler sem pressa.' },
      { id: 'lareira', name: 'Lareira', kind: 'ritmo', level: 25, hint: 'Aquece as noites de estudo.' },
      { id: 'lustre', name: 'Lustre de velas', kind: 'minimo', hours: 20, hint: 'Ilumina o salão inteiro.' },
      { id: 'livros', name: 'Pilha de livros raros', kind: 'minimo', hours: 40, hint: 'Edições que poucos já viram.' },
    ],
  },
  {
    id: 'observatorio', name: 'Observatório espacial', blurb: 'Uma torre silenciosa sob o céu. Cada hora de estudo abre mais um pedaço do universo.',
    items: [
      { id: 'telescopio', name: 'Telescópio', kind: 'ritmo', level: 28, hint: 'Aponta para o que ninguém viu.' },
      { id: 'mesaestelar', name: 'Mesa de mapas estelares', kind: 'ritmo', level: 31, hint: 'Constelações para planejar a noite.' },
      { id: 'banqueta', name: 'Banqueta do astrônomo', kind: 'ritmo', level: 34, hint: 'Boa para esperar o céu limpar.' },
      { id: 'planetario', name: 'Planetário de mesa', kind: 'ritmo', level: 38, hint: 'Os planetas girando em miniatura.' },
      { id: 'lanterna', name: 'Lanterna de latão', kind: 'ritmo', level: 42, hint: 'Luz suave, que não ofusca o céu.' },
      { id: 'projetor', name: 'Projetor de estrelas', kind: 'ritmo', level: 46, hint: 'Enche as paredes de estrelas.' },
      { id: 'claraboia', name: 'Claraboia estrelada', kind: 'minimo', hours: 75, hint: 'Um pedaço do céu dentro da sala.' },
      { id: 'cometa', name: 'Cometa na vitrine', kind: 'minimo', hours: 120, hint: 'Um visitante raro, guardado com carinho.' },
    ],
  },
];

export const ambienteById = (id) => AMBIENTES.find((a) => a.id === id) || AMBIENTES[0];
export const allItems = () => AMBIENTES.flatMap((a) => a.items.map((it) => ({ ...it, ambiente: a.id })));

/** `progress` = { level, totalSec }. */
export function isItemUnlocked(item, { level, totalSec }) {
  return item.kind === 'ritmo' ? level >= item.level : totalSec >= item.hours * 3600;
}

/** Quanto falta para o item (em segundos de estudo). `secForLevel(level)` vem do motor de níveis. */
export function secondsMissing(item, { totalSec }, secForLevel) {
  const need = item.kind === 'ritmo' ? secForLevel(item.level) : item.hours * 3600;
  return Math.max(0, need - totalSec);
}

export const unlockedIn = (ambiente, progress) => ambiente.items.filter((it) => isItemUnlocked(it, progress));

/** Itens que passaram a estar liberados entre dois estados (para comemorar). */
export function newlyUnlocked(before, after) {
  return allItems().filter((it) => !isItemUnlocked(it, before) && isItemUnlocked(it, after));
}

/** Primeiro ambiente que ainda tem item bloqueado (o que a pessoa está restaurando agora). */
export function currentAmbiente(progress) {
  return AMBIENTES.find((a) => unlockedIn(a, progress).length < a.items.length) || AMBIENTES[AMBIENTES.length - 1];
}

/** O próximo item de ritmo ou mínimo mais próximo de ser liberado (para o cabeçalho da trilha). */
export function nextItem(progress, secForLevel) {
  let best = null;
  for (const it of allItems()) {
    if (isItemUnlocked(it, progress)) continue;
    const missing = secondsMissing(it, progress, secForLevel);
    if (!best || missing < best.missing) best = { item: it, missing };
  }
  return best;
}
