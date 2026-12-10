// Economia da casa: em vez de esperar horas ou níveis, cada foco de 10 minutos rende moedas
// (ver studyquest/rules.json → economy) e a pessoa compra, na ordem que quiser, os itens de
// qualquer cômodo da casa — não precisa mais restaurar um cômodo inteiro antes de ir para o outro.
// Alguns itens têm mais de um visual à venda (mesmo item, aparências diferentes).
// Este arquivo não usa DOM: serve ao app e aos testes.

export const AMBIENTES = [
  {
    id: 'quarto', name: 'Quarto de estudos', blurb: 'Um cantinho só seu: compre o que quiser, na ordem que quiser.',
    items: [
      { id: 'tapete', name: 'Tapete', price: 25, hint: 'Aquece o chão do quarto.' },
      { id: 'escrivaninha', name: 'Escrivaninha', price: 45, hint: 'O lugar do foco.' },
      { id: 'luminaria', name: 'Luminária', price: 35, hint: 'Acende a luz do quarto.' },
      { id: 'cadeira', name: 'Cadeira', price: 40, hint: 'Para as sessões longas.' },
      { id: 'estante', name: 'Estante', price: 65, hint: 'Guarda os livros que você já domina.' },
      { id: 'planta', name: 'Planta', price: 20, hint: 'Um pouco de verde para respirar.' },
      { id: 'janela', name: 'Janela com vista', price: 55, hint: 'Deixa a luz do dia entrar.' },
      { id: 'gato', name: 'Gato de companhia', price: 90, hint: 'Cochila ao lado de quem estuda.' },
    ],
  },
  {
    id: 'biblioteca', name: 'Biblioteca', blurb: 'Poeira, silêncio e livros esquecidos. Compre peça por peça e devolva a vida ao lugar.',
    items: [
      { id: 'escada', name: 'Escada de estante', price: 60, hint: 'Alcança as prateleiras mais altas.' },
      { id: 'estantealta', name: 'Estante alta', price: 90, hint: 'Cheia de livros que voltam a ser lidos.' },
      { id: 'mesaleitura', name: 'Mesa de leitura', price: 85, hint: 'Com uma lâmpada verde de biblioteca.' },
      { id: 'globo', name: 'Globo antigo', price: 70, hint: 'Gira com o mundo que você aprende.' },
      {
        id: 'poltrona', name: 'Poltrona', price: 100, hint: 'Para ler sem pressa.',
        variants: [
          { id: 'classica', name: 'Clássica', priceDelta: 0 },
          { id: 'moderna', name: 'Moderna', priceDelta: 40 },
          { id: 'puff', name: 'Puff', priceDelta: 30 },
        ],
      },
      { id: 'lareira', name: 'Lareira', price: 120, hint: 'Aquece as noites de estudo.' },
      { id: 'lustre', name: 'Lustre de velas', price: 160, hint: 'Ilumina o salão inteiro.' },
      { id: 'livros', name: 'Pilha de livros raros', price: 140, hint: 'Edições que poucos já viram.' },
    ],
  },
  {
    id: 'observatorio', name: 'Observatório', blurb: 'Uma torre silenciosa sob o céu. Cada compra abre mais um pedaço do universo.',
    items: [
      { id: 'telescopio', name: 'Telescópio', price: 150, hint: 'Aponta para o que ninguém viu.' },
      { id: 'mesaestelar', name: 'Mesa de mapas estelares', price: 130, hint: 'Constelações para planejar a noite.' },
      { id: 'banqueta', name: 'Banqueta do astrônomo', price: 70, hint: 'Boa para esperar o céu limpar.' },
      { id: 'planetario', name: 'Planetário de mesa', price: 160, hint: 'Os planetas girando em miniatura.' },
      { id: 'lanterna', name: 'Lanterna de latão', price: 60, hint: 'Luz suave, que não ofusca o céu.' },
      { id: 'projetor', name: 'Projetor de estrelas', price: 180, hint: 'Enche as paredes de estrelas.' },
      { id: 'claraboia', name: 'Claraboia estrelada', price: 220, hint: 'Um pedaço do céu dentro da sala.' },
      { id: 'cometa', name: 'Cometa na vitrine', price: 260, hint: 'Um visitante raro, guardado com carinho.' },
    ],
  },
];

/** Coisas raras que só aparecem no app quando a ofensiva completa uma semana (ver engine: streaks). */
export const SURPRISES = [
  { id: 'moeda-sorte', name: 'Moeda da sorte', hint: 'Ninguém sabe de onde veio. Dizem que dá sorte nos estudos.' },
  { id: 'marcador-dourado', name: 'Marcador de página dourado', hint: 'Guarda exatamente onde você parou.' },
  { id: 'coruja-mensageira', name: 'Coruja mensageira', hint: 'Pousa na janela quando a semana foi boa.' },
  { id: 'bussola-antiga', name: 'Bússola antiga', hint: 'Sempre aponta para o próximo capítulo.' },
  { id: 'lampiao-viajante', name: 'Lampião de viajante', hint: 'Já visitou todos os mundos literários.' },
  { id: 'constelacao-propria', name: 'Constelação com o seu nome', hint: 'Um presente do observatório, para quem nunca faltou.' },
];

export const ambienteById = (id) => AMBIENTES.find((a) => a.id === id) || AMBIENTES[0];
export const allItems = () => AMBIENTES.flatMap((a) => a.items.map((it) => ({ ...it, ambiente: a.id })));
export const itemById = (id) => allItems().find((it) => it.id === id) || null;

/** Próxima surpresa ainda não aberta, na ordem da lista (ou null se já abriu todas). */
export const nextSurprise = (ownedIds) => SURPRISES.find((s) => !ownedIds.includes(s.id)) || null;
export const surpriseById = (id) => SURPRISES.find((s) => s.id === id) || null;

/** Preço de um visual extra do item (0 para o visual que já vem incluso no preço base). */
export function variantPrice(item, variantId) {
  const v = (item.variants || []).find((x) => x.id === variantId);
  return v ? v.priceDelta : 0;
}

export function variantsOf(item) {
  return item.variants && item.variants.length ? item.variants : [{ id: 'classica', name: 'Padrão', priceDelta: 0 }];
}
