// Acesso ainda sem funcionário: nome tipo "BKO44" e nada lançado. Fica
// escondido até alguém trocar o nome (Brayan, 03/12/2026). Com algo lançado
// aparece, pra não sumir dinheiro do total.
export function acessoVago(p) {
  const f = p.performance || {}
  const zerado = !Number(f.commission) && !f.contestations_done && !f.rescheduling_done && !f.faturas_done
  return /^bko ?\d+$/i.test(p.name.trim()) && zerado
}
