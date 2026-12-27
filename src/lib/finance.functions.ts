import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { dealSchema } from './finance';
export const getFinance=createServerFn({method:'GET'}).handler(async()=>{const {readFinance}=await import('./finance.server');return readFinance(getRequestHeader('authorization'));});
export const saveDeal=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(dealSchema).handler(async({data,context})=>{
 const {id,...values}=data;
 const result=id ? await context.supabase.from('deals').update(values).eq('id',id).select('id').single() : await context.supabase.from('deals').insert({...values,user_id:context.userId}).select('id').single();
 if(result.error) throw new Error('Não foi possível salvar. Se já recebeu parcelas, mantenha os termos financeiros originais.');
 return result.data;
});
export const deleteDeal=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid()})).handler(async({data,context})=>{
 const {error}=await context.supabase.from('deals').delete().eq('id',data.id); if(error) throw new Error('Não foi possível excluir a negociação.'); return {ok:true};
});
export const addPayment=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({deal_id:z.string().uuid(),installment:z.number().int().positive(),amount:z.number().positive().max(1e12),received_date:z.iso.date()})).handler(async({data,context})=>{
 const {error}=await context.supabase.from('payments').insert({...data,user_id:context.userId}); if(error) throw new Error('Recebimento não salvo. Confira o saldo, a parcela e a data de recebimento.'); return {ok:true};
});
