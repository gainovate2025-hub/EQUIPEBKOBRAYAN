// Ajuda de cobrança e contestação do assistente (pesquisa de 03/12/2026).
// Regras: Anatel, Resolução 765/2023 (arts. 54, 57, 60 a 64, 67, 70 a 79) e
// CDC arts. 42 e 71. Cada item: { re, texto, copiar? }. Vale o primeiro que
// bater, então o mais específico vem antes. "copiar" é a fala pro cliente.
export const BASE = [
  // ---------- objeções na cobrança ----------
  {
    re: /ja (pagou|paguei)|diz que pagou|disse que pagou/,
    texto: 'Cliente diz que já pagou. Não insista: peça o comprovante e confira a baixa.\n\nConfira no comprovante: valor, data e se é a fatura certa.',
    copiar: 'Entendi, obrigado por avisar. Pode me enviar o comprovante? Assim eu confiro a baixa e evito uma nova cobrança.',
  },
  {
    re: /sem dinheiro|nao tem dinheiro|nao tenho dinheiro|sem condic|apertad|crise|nao (consegue|pode) pagar/,
    texto: 'Cliente está sem dinheiro. Escute, pergunte quando ele consegue e combine uma data certa. Não prometa desconto nem parcelamento sem confirmar antes.',
    copiar: 'Entendo, sei que tem mês apertado. Qual é a data mais próxima em que você consegue pagar? Vou anotar e te envio a fatura para esse dia.',
  },
  {
    re: /nao recebi|nao recebeu|nao chegou|sem fatura/,
    texto: 'Cliente diz que não recebeu a fatura. Confirme o canal e envie a segunda via na hora. A segunda via não é cobrada.',
    copiar: 'Sem problema, eu te envio a segunda via agora, sem custo. Prefere por SMS ou e-mail? Me confirma o contato, por favor.',
  },
  {
    re: /valor (alto|errado|diferente)|veio (alto|cara|mais)|muito car|aument/,
    texto: 'Cliente diz que o valor está errado. Antes de cobrar, entenda qual parte ele não reconhece. Se tiver motivo, siga para a contestação.',
    copiar: 'Quero entender com você. Qual item da fatura veio diferente do combinado? Se tiver algo errado, eu abro a contestação e te passo o protocolo.',
  },
  {
    re: /depois|mais tarde|semana que vem|pensar|enrola/,
    texto: 'Cliente deixa para depois. Troque o "depois" por um dia e um horário.',
    copiar: 'Claro. Fica melhor hoje no fim da tarde ou amanhã de manhã? Assim eu deixo anotado e não te chamo fora de hora.',
  },
  {
    re: /financeiro|responsavel|nao sou eu|dono|socio|contador/,
    texto: 'Quem atendeu não é o responsável. Peça o contato certo e não fale da dívida com outra pessoa.',
    copiar: 'Obrigado. Quem cuida das contas da TIM na empresa? Pode me passar o contato e o melhor horário para falar?',
  },
  {
    re: /nao atende|nao atendeu|nao responde|visualiz|caixa postal/,
    texto: 'Cliente não atende. Mude o horário e o canal, mande uma mensagem curta e anote a tentativa. Não ligue várias vezes seguidas.',
    copiar: 'Olá, tudo bem? Falo sobre a conta TIM da sua empresa. Qual é o melhor horário para conversarmos rapidinho?',
  },
  {
    re: /golpe|fraude|desconfi|confia/,
    texto: 'Cliente acha que é golpe. Não peça senha, código nem dados de cartão. Deixe que ele confira por um canal oficial.',
    copiar: 'Você está certo em conferir. Não vou pedir senha nem código. Se preferir, confirme a fatura pelos canais oficiais da TIM antes de pagar.',
  },
  {
    re: /recusa|nao vai pagar|nao vou pagar|nao quer pagar/,
    texto: 'Cliente se recusa a pagar. Descubra o motivo sem discutir. Se for erro na conta, veja a contestação. Se não for, registre "CLIENTE SE RECUSA A PAGAR".',
    copiar: 'Entendo. Pode me contar o motivo? Se tiver algo errado na conta, eu vejo como te ajudar.',
  },
  {
    re: /nervos|bravo|xing|irritad|grosso|reclama/,
    texto: 'Cliente nervoso. Fale mais baixo, deixe ele terminar, repita o problema com suas palavras e diga o próximo passo. Não discuta.',
    copiar: 'Entendo sua chateação. Deixa eu confirmar se entendi o problema, para resolver o que eu puder agora.',
  },
  {
    re: /cancel/,
    texto: 'Cliente quer cancelar. Não impeça nem ameace: registre o pedido pelo canal certo. Cancelar não apaga o que já é devido. Em plano com fidelidade pode ter multa, então confira o contrato antes de falar de valor.',
  },
  {
    re: /parcel|acordo|desconto/,
    texto: 'Parcelamento ou desconto: confira no sistema se está disponível antes de oferecer. No acordo, informe valor, datas e quantidade de parcelas. Se a linha estiver suspensa, o prazo da religação conta da confirmação do pagamento da primeira parcela.',
    copiar: 'Vou conferir quais condições estão disponíveis para a sua conta e já te retorno com valores e datas.',
  },
  // ---------- regras ----------
  {
    re: /nao posso (falar|fazer|dizer)|nao pode (falar|fazer|dizer)|proibid|ameac|abus/,
    texto: 'O que NÃO fazer na cobrança:\n\n- ameaçar ou envergonhar o cliente\n- dizer informação falsa\n- contar a dívida para outra pessoa\n- ligar muitas vezes seguidas\n- atrapalhar trabalho, descanso ou lazer\n- cobrar de novo quem já provou que pagou',
  },
  {
    re: /dobro|devol|pagou duas|duplicidade|pago duas|estorno|reembols/,
    texto: 'Devolução:\n\n- Cobrança indevida já paga: devolução em dobro do valor pago a mais, com correção e juros.\n- Fatura paga duas vezes: abatimento na próxima fatura ou devolução no banco em até 30 dias do pedido.\n\nNão prometa a devolução antes do resultado da análise.',
  },
  {
    re: /prazo.*contest|contest.*prazo|quanto tempo.*(contest|respost)|ate quando.*contest/,
    texto: 'Prazos da contestação (regra da Anatel):\n\n- Para contestar: até 3 anos da cobrança.\n- Para a operadora responder: até 30 dias.\n- Sem resposta no prazo: cancela a cobrança ou devolve o que foi pago.\n- Enquanto analisa: o valor contestado não é cobrado e para de contar o prazo de suspensão.\n\nEm contrato de empresa, confira com o supervisor antes de afirmar o prazo.',
  },
  {
    re: /parte (certa|que nao)|so uma parte|parcial|paga o resto/,
    texto: 'O cliente pode contestar só uma parte. A operadora deve emitir outro documento, sem custo e com novo prazo, para ele pagar o que não contestou.',
    copiar: 'Você pode contestar só o item que não reconhece. O restante vem em outro documento, com novo prazo, para você pagar.',
  },
  {
    re: /negada|improcedente|nao saiu|recusou a contest/,
    texto: 'Contestação negada: leia o motivo, explique ao cliente e veja se falta alguma prova. O valor só pode ser cobrado de novo depois que o cliente for avisado do motivo. Se apareceu "Precisa refazer", junte a prova e envie com um protocolo novo.',
  },
  {
    re: /suspen|cort|bloque|religa|negativ|serasa|spc/,
    texto: 'Falta de pagamento (regra da Anatel):\n\n- A linha só pode ser suspensa 15 dias depois do aviso.\n- O contrato pode ser encerrado 60 dias depois da suspensão, com aviso.\n- Negativação só depois do encerramento e com aviso.\n- Pagou: a linha volta em até 1 dia depois que a operadora souber do pagamento, sem taxa.\n- O nome sai da lista: a operadora pede a baixa em até 5 dias do pagamento.\n\nExplique como informação, nunca como ameaça. Em contrato de empresa, confira com o supervisor.',
  },
  {
    re: /juros|multa/,
    texto: 'Atraso (regra da Anatel): multa de até 2%, juros de até 1% ao mês e correção. Não calcule de cabeça: use o valor atualizado da fatura. Multa de fidelidade é outra coisa e depende do contrato.',
  },
  {
    re: /vencimento|prazo da fatura|cobranca (antiga|atrasada|velha)/,
    texto: 'Fatura: deve ficar disponível pelo menos 5 dias antes de vencer. Um serviço deve ser cobrado em até 90 dias depois de usado. Se a cobrança for mais antiga que isso, vale analisar para contestar.',
  },
  // ---------- como fazer ----------
  {
    re: /quando (posso |devo )?contest|motivo.*contest|o que (da|posso).*contest|argument.*contest|contest.*argument|prova/,
    texto: 'Vale analisar para contestar quando tem:\n\n- serviço que o cliente não pediu\n- valor diferente do contrato ou da oferta\n- fatura cobrada ou paga duas vezes\n- cobrança depois do cancelamento\n- linha que não é do cliente\n- uso que ele não reconhece\n- serviço antigo, com mais de 90 dias\n\nSepare: fatura, item e valor, motivo, o valor certo, prova (contrato, print, protocolo).\n\nNão conteste conta certa só para ganhar prazo.',
  },
  {
    re: /texto.*contest|modelo.*contest|escrev.*contest|descri.*contest/,
    texto: 'Modelo para descrever a contestação. Troque o que está entre colchetes:',
    copiar: 'Cliente contesta o item [ITEM], no valor de R$ [VALOR], da fatura de [MÊS].\nMotivo: [O QUE ACONTECEU].\nValor correto: R$ [VALOR], conforme [CONTRATO, OFERTA OU PROTOCOLO].\nPedido: correção do valor e nova fatura.\nProvas: [LISTA].',
  },
  {
    re: /argument|como cobr|passo a passo|abordag|convenc|fazer pagar|script/,
    texto: 'Cobrança em 6 passos:\n\n1. Cumprimente e confirme se fala com o responsável.\n2. Diga o motivo: mês, vencimento e valor.\n3. Pergunte o que aconteceu e escute.\n4. Ofereça a solução: segunda via, ou conferir o comprovante.\n5. Combine dia e horário.\n6. Repita o combinado e anote.\n\nBons argumentos: resolver evita a suspensão da linha, ajuda a empresa a não ficar sem telefone e evita que o valor aumente com juros.',
    copiar: 'Olá, falo com o responsável pela conta TIM da empresa? Consta em aberto a fatura de [MÊS], de R$ [VALOR], que venceu em [DATA]. Aconteceu algum problema com ela? Posso te enviar a segunda via agora. Qual dia fica bom para o pagamento?',
  },
  {
    re: /lembr|promet|combin/,
    texto: 'Mensagem para quem prometeu pagar:',
    copiar: 'Olá, tudo bem? Passando para lembrar do pagamento que combinamos para [DATA]. Se já pagou, me envie o comprovante, por favor. Precisa que eu mande a fatura de novo?',
  },
]

export function buscarAjuda(q) {
  const a = BASE.find((x) => x.re.test(q))
  if (!a) return null
  return { texto: a.copiar ? `${a.texto}\n\nFala pronta:\n${a.copiar}` : a.texto, copiar: a.copiar }
}
