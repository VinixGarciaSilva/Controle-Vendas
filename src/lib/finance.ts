import { z } from 'zod';
import { addMonths, format, parseISO } from 'date-fns';
export const dealSchema = z.object({ id: z.string().uuid().optional(), property_name: z.string().trim().min(2).max(160), client_name: z.string().trim().min(2).max(160), kind: z.enum(['venda','captacao']), sale_value: z.number().positive().max(1e12), commission_rate: z.number().positive().max(100), participation: z.number().positive().max(100), installments: z.number().int().min(1).max(120), deal_date: z.iso.date(), first_due: z.iso.date() });
export type DealInput = z.infer<typeof dealSchema>;
export type Deal = DealInput & { id: string; commission: number };
export type Payment = { id: string; deal_id: string; installment: number; amount: number; received_date: string };
export type FinanceData = { deals: Deal[]; payments: Payment[] };
export const money = (n: number) => n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const shortMoney = (n: number) => n >= 1000000 ? `R$ ${(n/1000000).toLocaleString('pt-BR',{maximumFractionDigits:1})} mi` : n >= 1000 ? `R$ ${(n/1000).toLocaleString('pt-BR',{maximumFractionDigits:0})} mil` : money(n);
export const commissionFor = (value: number, rate: number, share: number) => Math.round(value*rate*share/10000*100)/100;
export const todayISO = () => format(new Date(),'yyyy-MM-dd');
export function schedule(d: Deal, payments: Payment[]) {
 const cents = Math.round(d.commission*100), base = Math.floor(cents/d.installments);
 return Array.from({length:d.installments},(_,i)=>{
  const amount = (i===d.installments-1 ? cents-base*(d.installments-1) : base)/100;
  const received = payments.filter(p=>p.deal_id===d.id && p.installment===i+1).reduce((s,p)=>s+Number(p.amount),0);
  return { number:i+1, due:format(addMonths(parseISO(d.first_due),i),'yyyy-MM-dd'), amount, received, balance:Math.max(0,Math.round((amount-received)*100)/100) };
 });
}
export function dealStatus(d: Deal, payments: Payment[], today: string) {
 if(d.kind==='captacao') return 'Captação';
 const rows=schedule(d,payments), balance=rows.reduce((s,p)=>s+p.balance,0), received=rows.reduce((s,p)=>s+p.received,0);
 if(balance<0.01) return 'Recebido';
 if(rows.some(p=>p.balance>0 && p.due<today)) return 'Atrasado';
 return received>0 ? 'Recebido parcialmente' : 'A receber';
}
export type Filters = { year?: string; month?: string; property?: string; status?: string; type?: string; q?: string; section?: string };
export function filterDeals(data: FinanceData, f: Filters, today: string) {
 return data.deals.filter(d=>(!f.year || d.deal_date.slice(0,4)===f.year) && (!f.month || d.deal_date.slice(5,7)===f.month) && (!f.property || d.id===f.property) && (!f.status || dealStatus(d,data.payments,today)===f.status) && (!f.type || d.kind===f.type) && (!f.q || `${d.property_name} ${d.client_name}`.toLowerCase().includes(f.q.toLowerCase())));
}
export function totals(deals: Deal[], payments: Payment[], today: string) {
 const sales=deals.filter(d=>d.kind==='venda'), rows=sales.flatMap(d=>schedule(d,payments));
 const end=format(new Date(`${today}T12:00:00`).getTime()+30*86400000,'yyyy-MM-dd');
 return { captures:deals.filter(d=>d.kind==='captacao').length, sales:sales.length, value:sales.reduce((s,d)=>s+d.sale_value,0), commission:sales.reduce((s,d)=>s+d.commission,0), received:rows.reduce((s,p)=>s+p.received,0), balance:rows.reduce((s,p)=>s+p.balance,0), overdue:rows.filter(p=>p.due<today).reduce((s,p)=>s+p.balance,0), next30:rows.filter(p=>p.due>=today && p.due<=end).reduce((s,p)=>s+p.balance,0) };
}
export function monthlyData(deals: Deal[], payments: Payment[], year: number) {
 return Array.from({length:12},(_,i)=>{const key=`${year}-${String(i+1).padStart(2,'0')}`;const sales=deals.filter(d=>d.kind==='venda'); const ids=new Set(sales.map(d=>d.id));return { month:['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][i] ?? '', planned:sales.flatMap(d=>schedule(d,payments)).filter(p=>p.due.startsWith(key)).reduce((s,p)=>s+p.amount,0), received:payments.filter(p=>ids.has(p.deal_id)&&p.received_date.startsWith(key)).reduce((s,p)=>s+p.amount,0), sales:sales.filter(d=>d.deal_date.startsWith(key)).reduce((s,d)=>s+d.sale_value,0) };});
}
export function forecast(deals: Deal[], payments: Payment[], today: string) {
 return Array.from({length:12},(_,i)=>{const key=format(addMonths(parseISO(today),i),'yyyy-MM'); return {month:format(addMonths(parseISO(today),i),'MM/yy'), planned:deals.filter(d=>d.kind==='venda').flatMap(d=>schedule(d,payments)).filter(p=>p.due.startsWith(key)&&p.due>=today).reduce((s,p)=>s+p.balance,0)};});
}
export function validatePayment(d: Deal, payments: Payment[], installment: number, amount: number, date: string, today: string) {
 if(d.kind!=='venda') throw new Error('Captações não geram recebimentos.');
 const p=schedule(d,payments).find(p=>p.number===installment);
 if(!p || amount<=0 || amount>p.balance) throw new Error('O valor deve ser positivo e não ultrapassar o saldo da parcela.');
 if(date>today) throw new Error('A data de recebimento não pode ser futura.');
}
