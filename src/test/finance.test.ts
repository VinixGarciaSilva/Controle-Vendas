import { describe,it,expect } from 'vitest';
import { commissionFor,schedule,dealStatus,totals,forecast,filterDeals,validatePayment,type Deal,type Payment } from '../lib/finance';
const d:Deal={id:'a',property_name:'Casa',client_name:'Ana',kind:'venda',sale_value:1000000,commission_rate:6,participation:50,commission:30000,installments:3,deal_date:'2026-12-01',first_due:'2026-12-10'};
const p:Payment={id:'p',deal_id:'a',installment:1,amount:5000,received_date:'2026-12-10'};
describe('Regras financeiras do corretor',()=>{
 it('calcula comissão com participação pessoal',()=>expect(commissionFor(1000000,6,50)).toBe(30000));
 it('divide parcelas preservando centavos',()=>{const r=schedule({...d,commission:100,installments:3},[]);expect(r.map(x=>x.amount)).toEqual([33.33,33.33,33.34]);});
 it('registra recebimento parcial e saldo',()=>{expect(totals([d],[p],'2026-12-10').balance).toBe(25000);expect(dealStatus(d,[p],'2026-12-10')).toBe('Recebido parcialmente');});
 it('destaca saldo vencido sem contar parcelas futuras',()=>{expect(dealStatus(d,[p],'2026-12-27')).toBe('Atrasado');expect(totals([d],[p],'2026-12-27').overdue).toBe(5000);});
 it('não trata captação como venda ou comissão a receber',()=>{const r=totals([{...d,kind:'captacao'}],[],'2026-12-27');expect(r.captures).toBe(1);expect(r.commission).toBe(0);expect(r.sales).toBe(0);});
 it('prevê somente saldos futuros durante 12 meses',()=>{const r=forecast([d],[p],'2026-12-27');expect(r).toHaveLength(12);expect(r[0]?.planned).toBe(0);expect(r[1]?.planned).toBe(10000);expect(totals([d],[p],'2026-12-27').next30).toBe(10000);});
 it('marca recebido quando todas as parcelas foram quitadas',()=>{const ps=[1,2,3].map(n=>({...p,id:String(n),installment:n,amount:10000}));expect(dealStatus(d,ps,'2026-12-27')).toBe('Recebido');});
 it('aplica filtros combinados aos registros',()=>{expect(filterDeals({deals:[d],payments:[p]},{year:'2026',month:'12',status:'Atrasado',type:'venda'},'2026-12-27')).toHaveLength(1);expect(filterDeals({deals:[d],payments:[p]},{year:'2025'},'2026-12-27')).toHaveLength(0);});
 it('recusa recebimentos acima do saldo',()=>expect(()=>validatePayment(d,[p],1,5001,'2026-12-27','2026-12-27')).toThrow('saldo'));
 it('recusa recebimentos futuros',()=>expect(()=>validatePayment(d,[],1,1000,'2027-01-01','2026-12-27')).toThrow('futura'));
});
