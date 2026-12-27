CREATE TABLE public.deals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), property_name text NOT NULL, client_name text NOT NULL, kind text NOT NULL DEFAULT 'venda' CHECK (kind in ('venda','captacao')), sale_value numeric(16,2) NOT NULL CHECK (sale_value > 0), commission_rate numeric(6,3) NOT NULL CHECK (commission_rate > 0 AND commission_rate <= 100), participation numeric(6,3) NOT NULL CHECK (participation > 0 AND participation <= 100), installments integer NOT NULL DEFAULT 1 CHECK (installments between 1 and 120), deal_date date NOT NULL, first_due date NOT NULL, commission numeric(16,2) GENERATED ALWAYS AS (round(sale_value * commission_rate / 100 * participation / 100,2)) STORED, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.deals TO authenticated;
GRANT ALL ON public.deals TO service_role;
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own deals" ON public.deals FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX deals_user_date_idx ON public.deals(user_id,deal_date desc,id);
CREATE TABLE public.payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), deal_id uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE, user_id uuid NOT NULL DEFAULT auth.uid(), installment integer NOT NULL CHECK (installment > 0), amount numeric(16,2) NOT NULL CHECK (amount > 0), received_date date NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own payment reads" ON public.payments FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own payment inserts" ON public.payments FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.deals d WHERE d.id = deal_id AND d.user_id = (select auth.uid())));
CREATE POLICY "Own payment deletes" ON public.payments FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX payments_deal_idx ON public.payments(deal_id);
CREATE INDEX payments_user_idx ON public.payments(user_id,received_date,id);
CREATE FUNCTION public.validate_broker_payment() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE d public.deals; paid numeric; target numeric;
BEGIN
 SELECT * INTO d FROM public.deals WHERE id=NEW.deal_id AND user_id=NEW.user_id FOR UPDATE;
 IF NOT FOUND OR d.kind <> 'venda' THEN RAISE EXCEPTION 'Negociação inválida para recebimento'; END IF;
 IF NEW.installment > d.installments THEN RAISE EXCEPTION 'Parcela inválida'; END IF;
 IF NEW.received_date > CURRENT_DATE THEN RAISE EXCEPTION 'Recebimento não pode ser futuro'; END IF;
 target := trunc(d.commission/d.installments,2); IF NEW.installment=d.installments THEN target:=d.commission-target*(d.installments-1); END IF;
 SELECT coalesce(sum(amount),0) INTO paid FROM public.payments WHERE deal_id=NEW.deal_id AND installment=NEW.installment;
 IF paid+NEW.amount>target THEN RAISE EXCEPTION 'Valor ultrapassa o saldo da parcela'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_payment BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.validate_broker_payment();
CREATE FUNCTION public.validate_broker_deal() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM public.payments WHERE deal_id=OLD.id) AND (NEW.sale_value,NEW.commission_rate,NEW.participation,NEW.installments,NEW.kind,NEW.first_due) IS DISTINCT FROM (OLD.sale_value,OLD.commission_rate,OLD.participation,OLD.installments,OLD.kind,OLD.first_due) THEN RAISE EXCEPTION 'Com recebimentos registrados, os termos financeiros não podem ser alterados'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_deal BEFORE UPDATE ON public.deals FOR EACH ROW EXECUTE FUNCTION public.validate_broker_deal();
CREATE FUNCTION public.broker_data() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT jsonb_build_object('deals',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.deal_date desc,d.id) FROM public.deals d),'[]'::jsonb),'payments',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.received_date,p.id) FROM public.payments p),'[]'::jsonb))
$$;
REVOKE EXECUTE ON FUNCTION public.broker_data() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.broker_data() TO authenticated,service_role;