// Os 10 temas literários (mundos). Todos vêm de obras em domínio público ou de lendas e mitos,
// então os personagens podem ser desenhados livremente. A pessoa escolhe um ao criar o perfil
// e pode trocar quando quiser: ele define cores, personagens, cenários, relógio e sombreamento.
//
// colors: primary/accent (marca), paper (fundo claro), night (fundo escuro).
// tint:   deslocamento de matiz/saturação/luz aplicado ao chão dos cenários da trilha.
// props:  objetos assinatura (ver pixel/props.js) espalhados pela trilha.

export const WORLDS = [
  {
    id: 'sherwood', name: 'Sherwood', book: 'Robin Hood', origin: 'Lenda inglesa',
    blurb: 'Arqueiros, bosque e justiça. Bom para quem gosta de mirar alto.',
    colors: { primary: '#4a7a1f', accent: '#b8651e', paper: '#eef3e2', night: '#0f1a12' },
    tint: { h: 0, s: 1, l: 1 }, road: null, props: [['target', 3], ['tent', 2], ['oak', 4]],
    hero: 'robin', villain: 'xerife', corner: 'leaf', clock: 'target', boss: 'Xerife de Nottingham', bridge: 'Ponte do Rio de Sherwood',
    titles: [[1, 'Forasteiro'], [5, 'Arqueiro'], [10, 'Fora-da-lei'], [18, 'Companheiro do Bosque'], [28, 'Mestre Arqueiro'], [40, 'Senhor de Sherwood'], [50, 'Lenda de Sherwood']],
    cast: [
      { id: 'joao', name: 'Little John', lines: ['Um passo de cada vez também cruza o bosque inteiro.', 'Meu cajado é grande, mas meu hábito é diário.', 'Estudar com os amigos rende mais que estudar sozinho.'], tips: ['Escolha um horário fixo e proteja-o como se fosse um compromisso.'] },
      { id: 'tuck', name: 'Frei Tuck', lines: ['Anotou a dúvida? Ela vale ouro amanhã.', 'Descanse. O bosque também dorme.'], tips: ['Revise o que aprendeu antes de dormir: o cérebro organiza tudo à noite.'] },
      { id: 'marian', name: 'Lady Marian', lines: ['Planejar a semana é metade da vitória.', 'Quem divide a tarefa em partes não se perde.'], tips: ['Divida cada tópico em até três partes e comemore cada uma.'] },
    ],
  },
  {
    id: 'alice', name: 'Maravilhas', book: 'Alice no País das Maravilhas', origin: 'Lewis Carroll, 1865',
    blurb: 'Curiosidade, chá e lógica de cabeça para baixo.',
    colors: { primary: '#a23d9b', accent: '#1f8a8a', paper: '#f7eef8', night: '#171021' },
    tint: { h: 150, s: 0.8, l: 1.12 }, road: null, props: [['bigmush', 3], ['card', 3], ['teapot', 2]],
    hero: 'alice', villain: 'rainha', corner: 'heart', clock: 'pocketwatch', boss: 'Rainha de Copas', bridge: 'Ponte de Cartas',
    titles: [[1, 'Curiosa'], [5, 'Caída na Toca'], [10, 'Convidada do Chá'], [18, 'Jogadora de Croqué'], [28, 'Exploradora Maluca'], [40, 'Dona das Maravilhas'], [50, 'Lenda das Maravilhas']],
    cast: [
      { id: 'coelho', name: 'Coelho Branco', lines: ['Estou atrasado! Mas você não precisa estar.', 'Quem olha o relógio com carinho nunca perde a hora.'], tips: ['Use o cronômetro: o tempo estudado vale mais que o tempo planejado.'] },
      { id: 'gato', name: 'Gato de Cheshire', lines: ['Para onde ir? Depende de onde você quer chegar.', 'Sorria: o erro de hoje é a dica de amanhã.'], tips: ['Errou? Anote o porquê. O erro explicado nunca se repete.'] },
      { id: 'chapeleiro', name: 'Chapeleiro Maluco', lines: ['Hora do chá! De estudo, claro.', 'Todo dia é dia de aprender algo novo.'], tips: ['Troque de matéria a cada hora para manter a mente fresca.'] },
    ],
  },
  {
    id: 'oz', name: 'Oz', book: 'O Mágico de Oz', origin: 'L. Frank Baum, 1900',
    blurb: 'Siga a estrada de tijolos amarelos até a Cidade das Esmeraldas.',
    colors: { primary: '#17795a', accent: '#c28a0f', paper: '#eaf6ee', night: '#0b1a14' },
    tint: { h: -5, s: 1.15, l: 1.05 }, road: { road1: '#e8c030', road2: '#d9ab1f', mortar: '#a8780f', edge: '#8a6410' },
    props: [['poppy', 4], ['emerald', 1], ['pole', 2]],
    hero: 'dorothy', villain: 'bruxa', corner: 'gem', clock: 'brick', boss: 'Bruxa Má do Oeste', bridge: 'Ponte de Esmeralda',
    titles: [[1, 'Viajante'], [5, 'Seguidora do Caminho'], [10, 'Amiga do Espantalho'], [18, 'Coração de Lata'], [28, 'Coragem de Leão'], [40, 'Cidadã da Esmeralda'], [50, 'Lenda de Oz']],
    cast: [
      { id: 'espantalho', name: 'Espantalho', lines: ['Dizem que não tenho cérebro, mas eu revisei hoje.', 'Pensar devagar ainda é pensar.'], tips: ['Explique o assunto em voz alta, como se ensinasse alguém.'] },
      { id: 'lata', name: 'Homem de Lata', lines: ['Constância é um coração que bate todo dia.', 'Cuide de quem estuda com você.'], tips: ['Pare a cada 50 minutos: até a lata precisa de óleo.'] },
      { id: 'leao', name: 'Leão Covarde', lines: ['Tenho medo da prova, mas vou mesmo assim.', 'Coragem é abrir o caderno mesmo com preguiça.'], tips: ['Comece pelo pedaço mais difícil enquanto a mente está fresca.'] },
      { id: 'toto', name: 'Totó', lines: ['Au! Hora de estudar.', 'Vou ficar do seu lado até o fim.'] },
    ],
  },
  {
    id: 'mosqueteiros', name: 'Mosqueteiros', book: 'Os Três Mosqueteiros', origin: 'Alexandre Dumas, 1844',
    blurb: 'Um por todos, todos por um. Para estudar em equipe.',
    colors: { primary: '#2f4f9a', accent: '#a87a10', paper: '#eef1fa', night: '#0e1426' },
    tint: { h: -8, s: 0.9, l: 1 }, road: null, props: [['banner', 3], ['barrel', 3], ['swords', 2]],
    hero: 'dartagnan', villain: 'richelieu', corner: 'fleur', clock: 'shield', boss: 'Cardeal Richelieu', bridge: 'Ponte da Guarda',
    titles: [[1, 'Cadete'], [5, 'Guarda'], [10, 'Mosqueteiro'], [18, 'Espadachim'], [28, 'Tenente'], [40, 'Capitão da Guarda'], [50, 'Herói da Coroa']],
    cast: [
      { id: 'athos', name: 'Athos', lines: ['Honra é cumprir o que se prometeu a si mesmo.', 'Poucas palavras, muitas horas de estudo.'], tips: ['Prometa um mínimo diário pequeno e cumpra sempre.'] },
      { id: 'porthos', name: 'Porthos', lines: ['Quem estuda de barriga cheia estuda melhor!', 'Um brinde a cada tópico concluído.'], tips: ['Comemore cada parte concluída: o cérebro adora recompensa.'] },
      { id: 'aramis', name: 'Aramis', lines: ['Planeje o golpe antes de sacar a espada.', 'Releia as anotações: elas são seu mapa.'], tips: ['Reveja as anotações no dia seguinte, em dez minutos.'] },
    ],
  },
  {
    id: 'quixote', name: 'La Mancha', book: 'Dom Quixote', origin: 'Miguel de Cervantes, 1605',
    blurb: 'Sonhos grandes, moinhos de vento e um bom escudeiro.',
    colors: { primary: '#8a6a14', accent: '#2a6f86', paper: '#f7efde', night: '#1c1409' },
    tint: { h: -25, s: 0.65, l: 1.05 }, road: null, props: [['windmill', 2], ['haystack', 3], ['olive', 3]],
    hero: 'quixote', villain: 'frestao', corner: 'sun', clock: 'windmill', boss: 'Mago Frestão', bridge: 'Ponte dos Moinhos',
    titles: [[1, 'Fidalgo'], [5, 'Escudeiro'], [10, 'Cavaleiro Andante'], [18, 'Sonhador Teimoso'], [28, 'Herói de La Mancha'], [40, 'Dom da Triste Figura'], [50, 'Lenda de La Mancha']],
    cast: [
      { id: 'sancho', name: 'Sancho Pança', lines: ['Sonhar é bom, mas almoçar também.', 'Sempre digo: devagar se vai ao longe.'], tips: ['Misture teoria e exercícios: um alimenta o outro.'] },
      { id: 'rocinante', name: 'Rocinante', lines: ['Sou magro, mas aguento a estrada inteira.', 'Constância vale mais que pressa.'] },
    ],
  },
  {
    id: 'sherlock', name: 'Baker Street', book: 'Sherlock Holmes', origin: 'Arthur Conan Doyle, 1887',
    blurb: 'Observação, dedução e muita névoa de Londres.',
    colors: { primary: '#4a4a62', accent: '#b8402f', paper: '#efebe3', night: '#12121a' },
    tint: { h: 0, s: 0.28, l: 0.95 }, road: null, props: [['gaslamp', 4], ['chimney', 2], ['crate', 3]],
    hero: 'holmes', villain: 'moriarty', corner: 'fog', clock: 'pocketwatch2', boss: 'Professor Moriarty', bridge: 'Ponte do Tâmisa',
    titles: [[1, 'Observador'], [5, 'Detetive Amador'], [10, 'Consultor'], [18, 'Dedutor'], [28, 'Mestre da Dedução'], [40, 'Mente de Londres'], [50, 'Lenda de Baker Street']],
    cast: [
      { id: 'watson', name: 'Dr. Watson', lines: ['Anotei tudo no meu diário. Recomendo.', 'Dedução é paciência com método.'], tips: ['Mantenha um diário de estudo: o que viu, o que entendeu, o que falta.'] },
      { id: 'hudson', name: 'Sra. Hudson', lines: ['O chá esfriou, mas a rotina não.', 'Quem arruma a mesa, arruma a cabeça.'], tips: ['Arrume a mesa antes de começar. Ambiente limpo, foco limpo.'] },
      { id: 'sabujo', name: 'Sabujo', lines: ['Auuu! Farejei uma dúvida mal resolvida.'] },
    ],
  },
  {
    id: 'dracula', name: 'Transilvânia', book: 'Drácula', origin: 'Bram Stoker, 1897',
    blurb: 'Castelos, luar e muita coragem para estudar de madrugada (com moderação).',
    colors: { primary: '#8a1f3a', accent: '#6a4a9a', paper: '#f4ecee', night: '#150c12' },
    tint: { h: 170, s: 0.6, l: 0.78 }, road: null, props: [['tomb', 4], ['coffin', 2], ['castle', 1]],
    hero: 'vanhelsing', villain: 'dracula', corner: 'web', clock: 'moon', boss: 'Conde Drácula', bridge: 'Ponte do Desfiladeiro',
    titles: [[1, 'Vigia da Noite'], [5, 'Aprendiz de Van Helsing'], [10, 'Caçador'], [18, 'Guardião do Alho'], [28, 'Mestre da Estaca'], [40, 'Senhor do Amanhecer'], [50, 'Lenda da Transilvânia']],
    cast: [
      { id: 'mina', name: 'Mina Harker', lines: ['Escrevo cada detalhe no diário. Memória confiável é memória escrita.', 'A noite é boa para revisar, não para virar.'], tips: ['Durma bem: sem sono, nada fica guardado.'] },
      { id: 'harker', name: 'Jonathan Harker', lines: ['Já li contratos piores. Esse capítulo eu vencia.', 'Ler com atenção salva vidas.'], tips: ['Leia o enunciado duas vezes antes de resolver.'] },
      { id: 'morcego', name: 'Morcego', lines: ['Fiu! Voo baixo, mas chego longe.'] },
    ],
  },
  {
    id: 'nemo', name: 'Nautilus', book: 'Vinte Mil Léguas Submarinas', origin: 'Júlio Verne, 1870',
    blurb: 'Mergulhe fundo: cada hora estudada é uma légua a mais.',
    colors: { primary: '#0f6a8a', accent: '#b07a10', paper: '#e8f4f6', night: '#07141c' },
    tint: { h: 70, s: 1, l: 0.95 }, road: { road1: '#d9c690', road2: '#c9b27a', mortar: '#a8946a', edge: '#8a7850' }, props: [['coral', 4], ['seaweed', 4], ['anchor', 2]],
    hero: 'aronnax', villain: 'lula', corner: 'bubble', clock: 'porthole', boss: 'Lula Gigante', bridge: 'Passarela do Nautilus',
    titles: [[1, 'Passageiro'], [5, 'Tripulante'], [10, 'Explorador das Profundezas'], [18, 'Naturalista'], [28, 'Imediato do Nautilus'], [40, 'Amigo do Capitão'], [50, 'Lenda dos Mares']],
    cast: [
      { id: 'nemo', name: 'Capitão Nemo', lines: ['O mar guarda o que a pressa não alcança.', 'Quem mergulha com método volta com tesouros.'], tips: ['Estude em blocos de 25 minutos e faça pausas curtas.'] },
      { id: 'ned', name: 'Ned Land', lines: ['Arpão na mão, foco no alvo!', 'Se a tarefa é grande, parta em três.'], tips: ['Divida o tópico em até três partes e mire uma de cada vez.'] },
      { id: 'conseil', name: 'Conseil', lines: ['Classifico tudo: matéria, tópico e parte.', 'Organização é metade do estudo.'], tips: ['Separe as matérias por cor ou por tema para achar tudo rápido.'] },
    ],
  },
  {
    id: 'odisseia', name: 'Ítaca', book: 'Odisseia', origin: 'Homero, mito grego',
    blurb: 'A longa viagem de volta para casa, com sereias e ciclopes.',
    colors: { primary: '#b0501f', accent: '#1f5fa0', paper: '#f4f0e6', night: '#101422' },
    tint: { h: -10, s: 0.85, l: 1.1 }, road: { road1: '#ece8de', road2: '#dcd6c8', mortar: '#b8b2a2', edge: '#8a8472' }, props: [['column', 3], ['amphora', 3], ['cypress', 4]],
    hero: 'ulisses', villain: 'polifemo', corner: 'meander', clock: 'meander', boss: 'Polifemo', bridge: 'Ponte da Baía',
    titles: [[1, 'Navegante'], [5, 'Marujo de Ítaca'], [10, 'Herói de Troia'], [18, 'Astuto'], [28, 'Senhor das Ondas'], [40, 'Rei de Ítaca'], [50, 'Lenda de Ítaca']],
    cast: [
      { id: 'atena', name: 'Atena', lines: ['Sabedoria é praticar um pouco todo dia.', 'Guio quem não desiste.'], tips: ['Revise por espaçamento: hoje, amanhã, em uma semana.'] },
      { id: 'penelope', name: 'Penélope', lines: ['Teci e desfiz por anos. Paciência também é método.', 'Quem espera estudando, nunca espera à toa.'], tips: ['Recomeçar não é perder: é revisar com mais calma.'] },
      { id: 'circe', name: 'Circe', lines: ['Cuidado com poções de distração!', 'Desligue as notificações, pelo menos por uma hora.'], tips: ['Deixe o celular em outro cômodo durante o bloco de estudo.'] },
    ],
  },
  {
    id: 'arthur', name: 'Camelot', book: 'Rei Arthur e a Távola Redonda', origin: 'Lenda britânica',
    blurb: 'Espadas, magia e uma mesa onde todos têm lugar.',
    colors: { primary: '#5a45a8', accent: '#a8780f', paper: '#f0eef8', night: '#100f20' },
    tint: { h: 25, s: 0.7, l: 0.9 }, road: { road1: '#b8b8c8', road2: '#a8a8ba', mortar: '#8a8aa0', edge: '#6a6a84' }, props: [['swordstone', 2], ['turret', 2], ['standing', 3]],
    hero: 'arthur', villain: 'morgana', corner: 'knot', clock: 'roundtable', boss: 'Morgana', bridge: 'Ponte de Camelot',
    titles: [[1, 'Escudeiro'], [5, 'Pajem'], [10, 'Cavaleiro'], [18, 'Cavaleiro da Távola'], [28, 'Paladino'], [40, 'Guardião de Camelot'], [50, 'Rei de Camelot']],
    cast: [
      { id: 'merlin', name: 'Merlin', lines: ['Magia é só estudo que ninguém viu acontecer.', 'Quem aprende devagar, lembra por mais tempo.'], tips: ['Ensine alguém o que acabou de aprender: é o melhor feitiço de memória.'] },
      { id: 'lancelot', name: 'Lancelot', lines: ['Treino de espada é treino de hábito.', 'Quem cai e levanta no mesmo dia nunca perde a ofensiva.'], tips: ['Perdeu um dia? Estude pouco hoje. Recomeçar pequeno vale muito.'] },
      { id: 'guinevere', name: 'Guinevere', lines: ['Uma mesa redonda não tem cabeceira: todo mundo aprende com todo mundo.', 'Estude em grupo de vez em quando.'], tips: ['Monte um grupo de estudo e some horas com os amigos.'] },
      { id: 'dragao', name: 'Dragão Vermelho', lines: ['Rrrr... Só solto fogo em quem enrola.'] },
    ],
  },
];

export const DEFAULT_WORLD = 'sherwood';
export const worldById = (id) => WORLDS.find((w) => w.id === id) || WORLDS[0];

/** Título da pessoa para o nível, no tema escolhido. */
export function titleFor(world, level) {
  let name = world.titles[0][1];
  for (const [from, t] of world.titles) if (level >= from) name = t;
  return name;
}

/** Personagens que aparecem na trilha: aliados do tema, repartidos pelas regiões. */
export const npcsForZone = (world, z, count) => {
  const out = [];
  for (let k = 0; k < count; k++) out.push(world.cast[(z + k) % world.cast.length]);
  return out;
};
