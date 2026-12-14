// Para cadastrar um novo plano, copie o bloco { ... } abaixo, cole depois dele
// (separado por vírgula) e troque os dados. Use um "id" diferente em cada plano.
const PLANOS = [
  {
    id: "01",
    titulo: "CDD Belém  →  CDR Belém",
    origem: {
      nome: "Fábrica Equatorial São Luís",
      endereco: "Rodovia Barão 135, Km 16.5, s/n - Zona Rural, MA, 65095-600"
    },
    destinoNome: "CDD/CDR Belém",
    destinos: [
      { nome: "CDD Belém", cidade: "Belém - PA",
        endereco: "Av. Pedro Álvares Cabral, 1240 - A, Marambaia, Belém - PA, 66613-150" },
      { nome: "CDR Belém", cidade: "Ananindeua - PA",
        endereco: "R. Osvaldo Cruz, 21, Águas Lindas, Ananindeua - PA, 67000-000" }
    ],
    distancia: "759 km",
    pontosHomologados: 12,
    tmvPerna: "1 dia, 23h, 50min e 13s",
    tmvTotal: "3 dias, 23h, 40min e 26s",
    atendimento: "2 horas",
    paradas: [
      { nome: "Posto Magnólia 03", cidade: "Bom Jardim - MA", endereco: "Av. José Pedro Vasconcelos", tempo: "4h20" },
      { nome: "Posto Joyce", cidade: "Zé Doca - MA", tempo: "4h52" },
      { nome: "Auto Posto Pinheirense", cidade: "Santa Luzia do Paruá - MA", endereco: "BR-316", tempo: "5h53" },
      { nome: "Posto Ale", cidade: "Presidente Médici - MA", endereco: "BR-316", tempo: "6h30" },
      { nome: "Posto Ipiranga Maracaçumé", cidade: "Maracaçumé - MA", endereco: "Av. Deyse de Souza, 273", tempo: "7h09" },
      { nome: "Posto Fiscal de Quatro Bocas", cidade: "Boa Vista do Gurupi - MA", motivo: "Apresentação de documentos", tempo: "7h56", fiscal: true },
      { nome: "Posto Fiscal CECOMT Gurupi", cidade: "Cachoeira do Piriá - PA", endereco: "BR-316, 315", motivo: "Apresentação de documentos", tempo: "8h02", fiscal: true },
      { nome: "Posto Santa Luzia - Shell", cidade: "Santa Luzia do Pará - PA", endereco: "BR-316, 24", tempo: "9h00" },
      { nome: "Posto Garoupa - Ipiranga", cidade: "Capanema - PA", endereco: "Rod. Cap. Pedro Teixeira, 242", tempo: "9h50" },
      { nome: "Posto Santa Maria Ltda", cidade: "Santa Maria do Pará - PA", endereco: "BR-316, 100", tempo: "10h30" },
      { nome: "Posto Fiscal São Francisco", cidade: "São Francisco do Pará - PA", motivo: "Apresentação de documentos", tempo: "10h50", fiscal: true },
      { nome: "Posto Cartruck", cidade: "Benevides - PA", endereco: "BR-316, 7968, Km 17", tempo: "11h53" }
    ],
    regras: [
      ["Jornada diária", "8 horas + até 4 horas extras"],
      ["Direção contínua", "Máximo de 5h30"],
      ["Intervalo para refeição", "Mínimo de 1 hora"],
      ["Descanso preventivo", "30 minutos"],
      ["Interjornada", "11 horas ininterruptas"]
    ],
     contatos: [
      { nome: "Monitoramento", telefone: "(98) 8405-0100" },
      { nome: "Ana Lucia", cargo: "Técnica de Segurança", telefone: "(98) 8731-6827" },
      { nome: "Elisama", cargo: "Supervisor de Operações", telefone: "(98) 8405-6064" },
      { nome: "Rayton Froz", cargo: "Coordenador de Operação", telefone: "(98) 8116-5632" },
      { nome: "Luis Vilhena", cargo: "Gerente de Filial", telefone: "(92) 9124-3931" }
    ]
  },
  {
    id: "02",
    titulo: "São Luís → Imperatriz",
    origem: {
      nome: "Fábrica Equatorial São Luís",
      endereco: "Rodovia Barão 135, Km 16.5, s/n - Zona Rural, MA, CEP 65095-600"
    },
    destinoNome: "CDD Imperatriz",
    destinos: [
      { nome: "CDD Imperatriz", cidade: "Imperatriz - MA",
        endereco: "77, BR-010 - Jardim Tropical, Imperatriz - MA, CEP 65910-680" }
    ],
    distancia: "613 km",
    pontosResumo: 12,
    tmvPerna: "1 dia e 1h50",
    tmvTotal: "2 dias e 3h40",
    atendimento: "2 horas",
    mapa: true,
    paradas: [
      { nome: "Posto Paizão - Bela Vista do MA", cidade: "São Luís - MA", endereco: "Bela Vista do Maranhão - MA, 65350-000",
        lat: "-3.546592", lon: "-45.602809", tempo: "3h53", motivo: "Refeição 1h; descanso 30 min",
        alerta: "A cidade registrada (São Luís) difere do endereço (Bela Vista do Maranhão)." },
      { nome: "Posto Dois Irmãos", cidade: "Buriticupu - MA", endereco: "BR-222, Buriticupu - MA, 65393-000",
        lat: "-3.295130", lon: "-45.658020", tempo: "2h37", motivo: "Refeição 1h; interjornada 11h" },
      { nome: "Posto Boa Viagem", cidade: "Imperatriz - MA", endereco: "Imperatriz - MA",
        lat: "-2.533341", lon: "-45.778068", tempo: "3h09", motivo: "Refeição 1h; interjornada 11h",
        alerta: "A coordenada informada fica a centenas de km de Imperatriz. Valide antes de usar." },
      { nome: "Posto Boa Viagem", cidade: "Imperatriz - MA", endereco: "Imperatriz - MA",
        lat: "-2.387785", lon: "-45.817271", tempo: "16min", motivo: "Refeição 1h; interjornada 11h",
        alerta: "A coordenada informada fica a centenas de km de Imperatriz. Valide antes de usar." },
      { nome: "Posto Cruzeiro do Sul", cidade: "Açailândia - MA", endereco: "Av. Santa Luzia - Parque das Nações, Açailândia - MA, 65930-000",
        lat: "-2.050452", lon: "-45.959699", tempo: "2h00", motivo: "Refeição 1h; interjornada 11h" },
      { nome: "Posto Dois Irmãos", cidade: "Buriticupu - MA", endereco: "BR-222, Buriticupu - MA, 65393-000",
        lat: "-1.792632", lon: "-46.303476", tempo: "4h06", motivo: "Refeição 1h; interjornada 11h; descanso 30 min" },
      { nome: "Posto Santa Rita", cidade: "Santa Rita - MA", endereco: "Santa Rita - MA, 65145-000",
        lat: "-1.803705", lon: "-46.321818", tempo: "3h56", motivo: "Refeição 1h; interjornada 11h; descanso 30 min",
        alerta: "A coordenada informada fica a centenas de km de Santa Rita. Valide antes de usar." }
    ],
    regras: [
      ["Jornada diária", "8 horas + até 4 horas extras"],
      ["Direção contínua", "Máximo de 5h30"],
      ["Intervalo para refeição", "Mínimo de 1 hora"],
      ["Descanso preventivo", "30 minutos"],
      ["Interjornada", "11 horas ininterruptas"]
    ],
    contatos: [
      { nome: "Monitoramento", telefone: "(98) 8405-0100" },
      { nome: "Ana Lucia", cargo: "Técnica de Segurança", telefone: "(98) 8731-6827" },
      { nome: "Elisama", cargo: "Supervisor de Operações", telefone: "(98) 8405-6064" },
      { nome: "Rayton Froz", cargo: "Coordenador de Operação", telefone: "(98) 8116-5632" },
      { nome: "Luis Vilhena", cargo: "Gerente de Filial", telefone: "(92) 9124-3931" }
    ]
  },
  {
    id: "03",
    titulo: "São Luís → Belém",
    origem: {
      nome: "Fábrica Equatorial São Luís",
      endereco: "Rodovia Barão 135, Km 16.5, s/n - Zona Rural, MA, CEP 65095-600"
    },
    destinoNome: "CDD/CDR Belém",
    destinos: [
      { nome: "CDD/CDR Belém", cidade: "Belém - PA",
        endereco: "Av. Pedro Álvares Cabral, 1240 - A, Marambaia, Belém - PA, CEP 66613-150" }
    ],
    distancia: "763 km",
    pontosHomologados: 13,
    tmvPerna: "1 dia, 11h e 8 segundos",
    tmvTotal: "2 dias, 22h e 16 segundos",
    atendimento: "Não informado",
    mapaEndereco: true,
    paradas: [
      { nome: "Posto Fiscal", cidade: "São Luís - MA", endereco: "BR-135, 3206, São Luís - MA", tempo: "18 min", fiscal: true },
      { nome: "Posto Santa Rita", cidade: "Santa Rita - MA", endereco: "Santa Rita - MA, 65145-000", tempo: "59 min" },
      { nome: "Posto Maranhense", cidade: "Santa Rita - MA", endereco: "BR-135 KM 75 Nº 3 - Pedreiras, Santa Rita - MA", tempo: "59 min" },
      { nome: "Posto Bubasa", cidade: "Itapecuru Mirim - MA", endereco: "Itapecuru Mirim - MA, 65485-000", tempo: "1h37" },
      { nome: "Posto Marrecão", cidade: "Arari - MA", endereco: "BR-222, 2608-2599, Arari - MA, 65480-000", tempo: "2h20" },
      { nome: "Posto Paizão - Bela Vista do MA", cidade: "Bela Vista - MA", endereco: "Bela Vista do Maranhão - MA, 65350-000", tempo: "4h16" },
      { nome: "Posto Magnólia 07", cidade: "Santa Inês - MA", endereco: "BR-316, KM 265 - Zona Rural, Santa Inês - MA", tempo: "4h19" },
      { nome: "Posto Magnólia 08", cidade: "Santa Inês - MA", endereco: "MA-006, 395, Santa Inês - MA, 65370-000", tempo: "4h28" },
      { nome: "Posto Magnólia 03", cidade: "Bom Jardim - MA", endereco: "Av. José Pedro Vasconcelos, Bom Jardim - MA, 65380-000", tempo: "4h52" },
      { nome: "Posto Joyce", cidade: "Zé Doca - MA", endereco: "Zé Doca - MA, 65363-000", tempo: "5h23" },
      { nome: "Posto Marapar. Pombal 1", cidade: "Boa Vista do Gurupi - PA", endereco: "Rodovia BR-316, Km 1, s/n, Centro, Boa Vista do Gurupi - MA, 65292-000", tempo: "8h25",
        alerta: "A cidade registrada indica PA, mas o endereço indica MA. Confirme antes de usar." },
      { nome: "Posto Santa Luzia - Shell", cidade: "Santa Luzia do Pará - PA", endereco: "BR-316, 24, Santa Luzia do Pará - PA, 68644-000", tempo: "9h55" },
      { nome: "Posto Garoupa", cidade: "Capanema - PA", endereco: "Rod. Cap. Pedro Teixeira, 242 - Inussun, Capanema - PA", tempo: "10h28" }
    ],
    regras: [
      ["Jornada trabalhada", "12 horas + 1 hora de refeição"],
      ["Direção contínua", "Máximo de 5 horas"],
      ["Refeição", "Mínimo de 1 hora"],
      ["Descanso preventivo", "30 minutos ou refeição antes de 5 horas de direção contínua"],
      ["Interjornada", "11 horas ininterruptas"]
    ],
    // Limites em minutos usados pelo controle de jornada.
    controle: { jornada: 720, direcao: 300, refeicao: 60, descanso: 30, interjornada: 660, aviso: 30 },
    contatos: [
      { nome: "Monitoramento", telefone: "(98) 8405-0100" },
      { nome: "Ana Lucia", cargo: "Técnica de Segurança", telefone: "(98) 8731-6827" },
      { nome: "Elisama", cargo: "Supervisor de Operações", telefone: "(98) 8405-6064" },
      { nome: "Rayton Froz", cargo: "Coordenador de Operação", telefone: "(98) 8116-5632" },
      { nome: "Luis Vilhena", cargo: "Gerente de Filial", telefone: "(92) 9124-3931" }
    ]
  }
];
