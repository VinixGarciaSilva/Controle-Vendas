import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { getFinance } from '@/lib/finance.functions';
import { FinanceDashboard } from '@/components/finance-dashboard';
const financeQuery=queryOptions({queryKey:['finance'],queryFn:()=>getFinance()});
export const Route=createFileRoute('/')({
 validateSearch:z.object({year:z.string().optional(),month:z.string().optional(),property:z.string().optional(),status:z.string().optional(),type:z.string().optional(),q:z.string().optional(),section:z.string().optional()}),
 loader:({context})=>context.queryClient.ensureQueryData(financeQuery),
 head:()=>({meta:[{title:'Meu Painel Imobiliário | Visão geral'},{name:'description',content:'Seu controle de vendas, captações, comissões e recebimentos imobiliários em um só lugar.'},{property:'og:title',content:'Meu Painel Imobiliário'},{property:'og:description',content:'Clareza para suas finanças. Mais espaço para seus negócios.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:Index,
 errorComponent:({error,reset})=><div className="error-state"><h1>Não foi possível abrir o painel</h1><p>{error.message}</p><button onClick={reset}>Tentar novamente</button></div>,
 notFoundComponent:()=> <p>Painel não encontrado.</p>,
});
function Index(){const {data}=useSuspenseQuery(financeQuery);const search=Route.useSearch();const navigate=Route.useNavigate();return <FinanceDashboard cloudData={data} filters={search} onFilters={next=>{void navigate({to:'.',search:next,replace:true});}}/>;}
