import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { FinanceData } from './finance';
export async function readFinance(authorization: string | undefined): Promise<FinanceData | null> {
 if(!authorization) return null;
 if(!authorization.startsWith('Bearer ')) throw new Error('Entre na sua conta para continuar.');
 const client=createClient<Database>(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:claims,error:authError}=await client.auth.getClaims(authorization.slice(7));
 if(authError || !claims?.claims.sub) throw new Error('Sua sessão expirou. Entre novamente.');
 const {data,error}=await client.rpc('broker_data');
 if(error) throw new Error('Não foi possível carregar seus registros. Tente novamente.');
 return data as unknown as FinanceData;
}
