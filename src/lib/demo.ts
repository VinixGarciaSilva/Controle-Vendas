import { commissionFor, type FinanceData } from './finance';
export function demoData(): FinanceData {
 const rows: [string,string,number,number,number,number,string,string,'venda'|'captacao'][] = [
 ['Apartamento Jardins','Mariana Oliveira',1250000,6,50,3,'2026-10-08','2026-11-10','venda'],
 ['Casa Alphaville','Ricardo Santos',2450000,5,50,5,'2026-11-15','2026-12-15','venda'],
 ['Cobertura Vila Madalena','Fernanda Costa',1800000,6,50,4,'2026-12-05','2027-01-10','venda'],
 ['Studio Pinheiros','Lucas Almeida',480000,6,100,3,'2026-09-18','2026-10-20','venda'],
 ['Casa Jardim Europa','Ana Paula Ribeiro',3200000,5,50,8,'2026-08-22','2026-09-22','venda'],
 ['Apartamento Moema','Carlos Mendes',890000,6,50,3,'2026-12-12','2027-01-15','venda'],
 ['Terreno em Atibaia','Pedro Lima',650000,6,50,1,'2026-12-18','2027-01-20','captacao'],
 ['Apartamento Brooklin','Juliana Rocha',980000,6,50,1,'2026-12-20','2027-01-20','captacao']
 ];
 const deals=rows.map((r,i)=>({id:`demo-${i}`,property_name:r[0],client_name:r[1],sale_value:r[2],commission_rate:r[3],participation:r[4],installments:r[5],deal_date:r[6],first_due:r[7],kind:r[8],commission:commissionFor(r[2],r[3],r[4])}));
 const payments=[{id:'p1',deal_id:'demo-0',installment:1,amount:12500,received_date:'2026-11-10'},{id:'p2',deal_id:'demo-0',installment:2,amount:5000,received_date:'2026-12-10'},{id:'p3',deal_id:'demo-1',installment:1,amount:12250,received_date:'2026-12-15'},...[1,2,3].map(n=>({id:`studio-${n}`,deal_id:'demo-3',installment:n,amount:9600,received_date:`2026-${String(n+9).padStart(2,'0')}-20`})),...[1,2,3].map(n=>({id:`casa-${n}`,deal_id:'demo-4',installment:n,amount:10000,received_date:`2026-${String(n+8).padStart(2,'0')}-22`}))];
 return {deals,payments};
}
