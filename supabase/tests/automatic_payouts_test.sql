-- Automatic payout tests. Moves no money and keeps nothing: it always ends in an error that rolls everything back.
-- Expected ending: ROLLBACK_RESULTS with "failed": []. Run on a day other than Monday before 08:00 UTC.
do $test$
declare
  v_week timestamptz := date_trunc('week', now() at time zone 'UTC') at time zone 'UTC';
  v_sunday timestamptz := date_trunc('week', now() at time zone 'UTC') at time zone 'UTC' - interval '1 hour';
  v_admin uuid; v_student uuid;
  v_ids jsonb := '{}'; v_passed int := 0; v_failed text[] := '{}';
  v_result jsonb; v_json jsonb; v_id uuid; v_text text; v_before jsonb; r record;
  v_queue bigint; v_old_requests bigint;
begin
  select id into v_admin from public.profiles where role = 'super_admin' limit 1;
  select id into v_student from public.profiles where role = 'student' limit 1;
  select count(*) into v_queue from net.http_request_queue;
  select count(*) into v_old_requests from public.payout_requests;

  create function pg_temp.person(p_role text, p_verified boolean, p_number text, p_changed interval) returns uuid language plpgsql as $f$
  declare v uuid := gen_random_uuid();
  begin
    insert into auth.users (id) values (v);
    insert into public.profiles (id, role, full_name, momo_network, momo_number, payout_destination_changed_at)
    values (v, p_role::public.profile_role, 'Test ' || left(v::text, 8), case when p_number is not null then 'MTN' end, p_number, now() - p_changed);
    if p_role = 'vendor' then insert into public.vendors (profile_id, is_approved) values (v, p_verified);
    else insert into public.riders (profile_id, is_verified) values (v, p_verified); end if;
    return v;
  end $f$;
  create function pg_temp.sale(p_role text, p_person uuid, p_amount numeric, p_at timestamptz, p_student uuid, p_status text default 'delivered', p_flag boolean default false, p_order_amount numeric default null) returns uuid language plpgsql as $f$
  declare v uuid := gen_random_uuid(); e uuid := gen_random_uuid();
  begin
    insert into public.orders (id, student_profile_id, vendor_profile_id, rider_profile_id, status, subtotal_mc, delivery_fee_mc, total_amount_mc,
      placed_at, delivered_at, needs_admin_attention, vendor_net_amount, rider_earning_amount, rider_earning_status, gross_order_amount, platform_fee_amount, platform_fee_rate, rider_earning_currency, settlement_locked)
    values (v, p_student, p_person, case when p_role = 'rider' then p_person end, p_status::public.order_status, p_amount, 0, p_amount,
      p_at - interval '1 hour', p_at, p_flag, coalesce(p_order_amount, p_amount), coalesce(p_order_amount, p_amount), 'available', coalesce(p_order_amount, p_amount), 0, 0, 'GHS', true);
    if p_role = 'vendor' then
      insert into public.vendor_earnings (id, order_id, vendor_profile_id, gross_amount_mc, commission_mc, net_amount_mc, settlement_status, available_at)
      values (e, v, p_person, p_amount, 0, p_amount, 'on_hold', p_at + interval '48 hours');
    else
      insert into public.rider_earnings (id, order_id, rider_profile_id, gross_amount_mc, commission_mc, net_amount_mc, settlement_status, available_at)
      values (e, v, p_person, p_amount, 0, p_amount, 'available', p_at);
    end if;
    return v;
  end $f$;

  -- Test people and orders, written without the app's triggers.
  set local session_replication_role = replica;
  for r in select * from (values
    ('normal', true, '0240000001', '10 days'), ('small', true, '0240000002', '10 days'), ('unapproved', false, '0240000003', '10 days'),
    ('suspended', true, '0240000004', '10 days'), ('big', true, '0240000005', '10 days'), ('no_number', true, null, '10 days'),
    ('complaint', true, '0240000007', '10 days'), ('flagged', true, '0240000008', '10 days'), ('new_number', true, '0240000009', '1 hour'),
    ('shared_a', true, '0240000010', '10 days'), ('shared_b', true, '0240000010', '10 days'), ('cancelled', true, '0240000012', '10 days'),
    ('mismatch', true, '0240000013', '10 days'), ('partly_paid', true, '0240000014', '10 days'), ('exact_min', true, '0240000015', '10 days'),
    ('old', true, '0240000016', '10 days'), ('unusual', true, '0240000017', '10 days')
  ) t(k, ok, num, changed) loop
    v_ids := v_ids || jsonb_build_object(r.k, pg_temp.person('vendor', r.ok, r.num, r.changed::interval));
  end loop;
  for r in select * from (values ('r_normal', true, '0250000001'), ('r_recent', true, '0250000002'), ('r_unverified', false, '0250000003'), ('r_small', true, '0250000004'), ('r_big', true, '0250000005')) t(k, ok, num) loop
    v_ids := v_ids || jsonb_build_object(r.k, pg_temp.person('rider', r.ok, r.num, '10 days'));
  end loop;
  for r in select * from (values
    ('normal', 60.00), ('small', 49.99), ('unapproved', 80), ('suspended', 80), ('big', 1000.01), ('no_number', 80), ('new_number', 80),
    ('shared_a', 80), ('shared_b', 80), ('partly_paid', 100), ('exact_min', 50), ('unusual', 400)) t(k, amt) loop
    perform pg_temp.sale('vendor', (v_ids->>r.k)::uuid, r.amt, v_sunday, v_student);
  end loop;
  perform pg_temp.sale('vendor', (v_ids->>'normal')::uuid, 100, v_week + interval '1 second', v_student);
  perform pg_temp.sale('vendor', (v_ids->>'cancelled')::uuid, 90, v_sunday, v_student, 'refunded');
  perform pg_temp.sale('vendor', (v_ids->>'flagged')::uuid, 90, v_sunday, v_student, 'delivered', true);
  perform pg_temp.sale('vendor', (v_ids->>'mismatch')::uuid, 90, v_sunday, v_student, 'delivered', false, 70);
  perform pg_temp.sale('vendor', (v_ids->>'old')::uuid, 90, v_week - interval '60 days', v_student);
  v_id := pg_temp.sale('vendor', (v_ids->>'complaint')::uuid, 90, v_sunday, v_student);
  insert into public.order_issues (order_id, issue_type, description, status, reported_by_profile_id, vendor_profile_id)
  values (v_id, 'other', 'test', 'open', v_student, (v_ids->>'complaint')::uuid);
  insert into public.account_suspensions (profile_id, reason, suspended_by) values ((v_ids->>'suspended')::uuid, 'test', v_admin);
  insert into public.payout_requests (id, beneficiary_profile_id, beneficiary_role, request_type, status, total_amount_mc, approved_at, paid_at)
  values (gen_random_uuid(), (v_ids->>'partly_paid')::uuid, 'vendor', 'vendor_payout', 'paid', 30, now(), now()) returning id into v_id;
  insert into public.payout_request_items (payout_request_id, vendor_earning_id, amount_mc)
  select v_id, id, 30 from public.vendor_earnings where vendor_profile_id = (v_ids->>'partly_paid')::uuid;
  insert into public.payout_requests (beneficiary_profile_id, beneficiary_role, request_type, status, total_amount_mc, approved_at, paid_at, source, period_end)
  select (v_ids->>'unusual')::uuid, 'vendor', 'vendor_payout', 'paid', 60, now(), now(), 'automatic', current_date - 7 * g - 7 from generate_series(1, 3) g;
  perform pg_temp.sale('rider', (v_ids->>'r_normal')::uuid, 10, now() - interval '3 hours', v_student);
  perform pg_temp.sale('rider', (v_ids->>'r_normal')::uuid, 10, now() - interval '4 hours', v_student);
  perform pg_temp.sale('rider', (v_ids->>'r_recent')::uuid, 30, now() - interval '1 hour', v_student);
  perform pg_temp.sale('rider', (v_ids->>'r_unverified')::uuid, 30, now() - interval '3 hours', v_student);
  perform pg_temp.sale('rider', (v_ids->>'r_small')::uuid, 19.99, now() - interval '3 hours', v_student);
  perform pg_temp.sale('rider', (v_ids->>'r_big')::uuid, 210, now() - interval '3 hours', v_student);
  set local session_replication_role = origin;

  create temp table checks (name text, ok boolean) on commit drop;

  insert into checks values ('switch starts off', not (select auto_send_enabled from public.payout_settings));
  v_result := public.prepare_automatic_payouts('vendor');
  insert into checks values ('switch off: nothing created', v_result->>'enabled' = 'false' and not exists (
    select 1 from public.payout_requests where source = 'automatic' and status <> 'paid'));

  for r in select * from (values
    ('normal', 'pay', 60.00, null), ('small', 'roll_over', 49.99, 'Below the minimum'), ('unapproved', 'roll_over', 80, 'Not verified'),
    ('suspended', 'hold', 80, 'Account is suspended'), ('big', 'hold', 1000.01, 'Over the 1000 MC limit for automatic payouts'),
    ('no_number', 'roll_over', 80, 'No mobile money number saved'), ('complaint', 'hold', 90, 'An order has an open complaint'),
    ('flagged', 'hold', 90, 'An order is flagged for an admin'), ('new_number', 'hold', 80, 'Mobile money number was added or changed recently'),
    ('shared_a', 'hold', 80, 'Another account uses the same mobile money number'), ('shared_b', 'hold', 80, 'Another account uses the same mobile money number'),
    ('mismatch', 'hold', 90, 'Earnings don''t match the order'), ('partly_paid', 'pay', 70, null), ('exact_min', 'pay', 50, null),
    ('old', 'hold', 90, 'Includes old earnings'), ('unusual', 'hold', 400, 'More than 3 times their usual payout')
  ) t(k, decision, amount, reason) loop
    insert into checks select 'vendor ' || r.k, exists (select 1 from public.preview_automatic_payouts('vendor') p
      where p.profile_id = (v_ids->>r.k)::uuid and p.decision = r.decision and p.amount_mc = r.amount
        and p.reasons = case when r.reason is null then '{}'::text[] else array[r.reason] end);
  end loop;
  insert into checks select 'refunded order never paid', not exists (select 1 from public.preview_automatic_payouts('vendor') where profile_id = (v_ids->>'cancelled')::uuid);
  for r in select * from (values ('r_normal', 'pay', 20.00), ('r_unverified', 'roll_over', 30), ('r_small', 'roll_over', 19.99), ('r_big', 'hold', 210)) t(k, decision, amount) loop
    insert into checks select 'rider ' || r.k, exists (select 1 from public.preview_automatic_payouts('rider') p
      where p.profile_id = (v_ids->>r.k)::uuid and p.decision = r.decision and p.amount_mc = r.amount);
  end loop;
  insert into checks select 'rider inside 2 hour hold waits', not exists (select 1 from public.preview_automatic_payouts('rider') where profile_id = (v_ids->>'r_recent')::uuid);

  update public.payout_settings set run_review_over_mc = 120;
  insert into checks select 'run total over the limit holds the rest',
    (select sum(amount_mc) from public.preview_automatic_payouts('vendor') where decision = 'pay') = 110
    and (select decision = 'hold' from public.preview_automatic_payouts('vendor') where profile_id = (v_ids->>'partly_paid')::uuid);
  update public.payout_settings set run_review_over_mc = 5000, auto_send_enabled = true;

  v_result := public.prepare_automatic_payouts('vendor');
  insert into checks values ('vendor run: 3 to pay, 10 held', jsonb_array_length(v_result->'pay') = 3 and (v_result->>'held')::int = 10);
  insert into checks select 'items add up to each total', not exists (select 1 from public.payout_requests pr where source = 'automatic' and status = 'requested'
    and total_amount_mc <> (select sum(amount_mc) from public.payout_request_items i where i.payout_request_id = pr.id));
  insert into checks select 'period ends on a Sunday', bool_and(extract(isodow from period_end) = 7) from public.payout_requests where source = 'automatic' and status = 'requested';
  v_json := public.prepare_automatic_payouts('vendor');
  insert into checks values ('running twice pays nobody twice', jsonb_array_length(v_json->'pay') = 0 and (v_json->>'held')::int = 0);
  v_json := public.prepare_automatic_payouts('rider');
  insert into checks values ('rider run: 1 to pay, 1 held', jsonb_array_length(v_json->'pay') = 1 and (v_json->>'held')::int = 1);
  insert into checks select 'held payouts notify admins', exists (select 1 from public.notifications where profile_id = v_admin and category = 'payout' and created_at >= now());

  -- Normal: claim once, blocked from hand payment while sending, then paid.
  select id into v_id from public.payout_requests where beneficiary_profile_id = (v_ids->>'normal')::uuid and source = 'automatic';
  v_json := public.claim_automatic_payout(v_id);
  insert into checks values ('claim gives the exact amount', (v_json->>'claimed')::boolean and (v_json->>'amount_ghs')::numeric = 60 and v_json->>'momo_number' = '0240000001');
  insert into checks values ('second claim refused', not (public.claim_automatic_payout(v_id)->>'claimed')::boolean);
  begin perform public.admin_mark_payout_paid(v_id, v_admin, 'HAND-1', null); insert into checks values ('hand payment blocked while sending', false);
  exception when others then insert into checks values ('hand payment blocked while sending', sqlerrm like 'Paystack is still working%'); end;
  begin perform public.admin_reject_payout(v_id, v_admin, null); insert into checks values ('reject blocked while sending', false);
  exception when others then insert into checks values ('reject blocked while sending', sqlerrm like 'Paystack is still working%'); end;
  perform public.record_payout_transfer(v_json->>'reference', 'pending');
  perform public.record_payout_transfer(v_json->>'reference', 'success');
  insert into checks select 'success marks it paid and settles the order', pr.status = 'paid' and pr.transfer_status = 'success' and pr.paid_by_profile_id is null
    and (select bool_and(ve.settlement_status = 'settled') from public.payout_request_items i join public.vendor_earnings ve on ve.id = i.vendor_earning_id where i.payout_request_id = pr.id)
    from public.payout_requests pr where id = v_id;
  insert into checks select 'this week''s order is untouched', exists (select 1 from public.vendor_earnings where vendor_profile_id = (v_ids->>'normal')::uuid and net_amount_mc = 100 and settlement_status = 'on_hold');
  perform public.record_payout_transfer(v_json->>'reference', 'failed');
  insert into checks select 'late failure can''t undo a paid payout', status = 'paid' from public.payout_requests where id = v_id;

  -- Suspended after the run was prepared: caught at the last check.
  insert into public.account_suspensions (profile_id, reason, suspended_by) values ((v_ids->>'exact_min')::uuid, 'test', v_admin);
  select id into v_id from public.payout_requests where beneficiary_profile_id = (v_ids->>'exact_min')::uuid and source = 'automatic';
  v_json := public.claim_automatic_payout(v_id);
  insert into checks select 'suspended after prepare is held', not (v_json->>'claimed')::boolean and hold_reasons = array['Account is suspended'] and status = 'requested' from public.payout_requests where id = v_id;

  -- Switch turned off mid-run, then a failed transfer finished by hand.
  select id into v_id from public.payout_requests where beneficiary_profile_id = (v_ids->>'partly_paid')::uuid and source = 'automatic';
  update public.payout_settings set auto_send_enabled = false;
  insert into checks values ('switch off mid-run stops sending', not (public.claim_automatic_payout(v_id)->>'claimed')::boolean);
  update public.payout_settings set auto_send_enabled = true;
  v_json := public.claim_automatic_payout(v_id);
  perform public.record_payout_transfer(v_json->>'reference', 'failed', 'test failure');
  begin perform public.admin_mark_payout_paid(v_id, v_admin, ' ', null); insert into checks values ('payment reference required', false);
  exception when others then insert into checks values ('payment reference required', sqlerrm like 'Enter the payment reference%'); end;
  perform public.admin_mark_payout_paid(v_id, v_admin, 'HAND-2', 'paid by hand');
  insert into checks select 'super admin pays a failed one by hand', status = 'paid' and payout_reference = 'HAND-2' and paid_by_profile_id = v_admin from public.payout_requests where id = v_id;
  insert into checks select 'hand payment is in the audit log', exists (select 1 from public.admin_audit_logs where target_id = v_id and action = 'payout_paid' and payload->>'payout_reference' = 'HAND-2');

  -- Held: never sent automatically; the super admin approves it or sends the money back to the balance.
  select id into v_id from public.payout_requests where beneficiary_profile_id = (v_ids->>'suspended')::uuid and source = 'automatic';
  insert into checks values ('held payout can''t be sent', not (public.claim_automatic_payout(v_id)->>'claimed')::boolean);
  begin perform public.admin_approve_payout(v_id, v_student, null); insert into checks values ('student can''t approve', false);
  exception when others then insert into checks values ('student can''t approve', sqlerrm like 'only admin%'); end;
  perform public.admin_approve_payout(v_id, v_admin, null);
  insert into checks values ('approved by hand is never sent automatically', not (public.claim_automatic_payout(v_id)->>'claimed')::boolean);
  perform public.admin_mark_payout_paid(v_id, v_admin, 'HAND-3', null);
  insert into checks select 'super admin approves and marks paid', status = 'paid' from public.payout_requests where id = v_id;
  select id into v_id from public.payout_requests where beneficiary_profile_id = (v_ids->>'big')::uuid and source = 'automatic';
  perform public.admin_reject_payout(v_id, v_admin, null);
  insert into checks select 'rejected money returns to the balance', exists (select 1 from public.preview_automatic_payouts('vendor') where profile_id = (v_ids->>'big')::uuid and amount_mc = 1000.01);

  -- Old manual requests are never touched.
  insert into checks select 'manual requests are never sent', not exists (select 1 from public.payout_requests pr where source = 'manual' and status = 'requested' and (public.claim_automatic_payout(pr.id)->>'claimed')::boolean);

  -- Account holders can't fake the safety dates or point Paystack at someone else.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_ids->>'old', 'role', 'authenticated')::text, true);
  update public.profiles set paystack_recipient_code = 'RCP_x', payout_destination_changed_at = now() - interval '1 year' where id = (v_ids->>'old')::uuid;
  insert into checks select 'user can''t set recipient or date', paystack_recipient_code is null and payout_destination_changed_at > now() - interval '11 days' from public.profiles where id = (v_ids->>'old')::uuid;
  perform public.update_payout_destination('MTN', '0249999999');
  insert into checks select 'changing the number restarts the wait', payout_destination_changed_at = now() from public.profiles where id = (v_ids->>'old')::uuid;
  perform set_config('request.jwt.claims', '', true);

  insert into checks select 'app users can''t call payout functions', not bool_or(has_function_privilege(u, f, 'execute'))
  from unnest(array['anon', 'authenticated']) u, unnest(array['public.prepare_automatic_payouts(text)', 'public.claim_automatic_payout(uuid)',
    'public.record_payout_transfer(text,text,text)', 'public.preview_automatic_payouts(text,timestamptz)', 'public.check_payout_process_secret(text)']) f;
  insert into checks select 'app users can''t flip the switch', not (has_table_privilege('authenticated', 'public.payout_settings', 'update') or has_table_privilege('anon', 'public.payout_settings', 'update'));
  insert into checks values ('no secret accepted', not public.check_payout_process_secret(null) and not public.check_payout_process_secret(repeat('x', 40)));
  insert into checks select 'no web request was queued', count(*) = v_queue from net.http_request_queue;

  select count(*) filter (where ok), coalesce(array_agg(name) filter (where ok is not true), '{}') into v_passed, v_failed from checks;
  raise exception 'ROLLBACK_RESULTS %', jsonb_build_object('passed', v_passed, 'failed', v_failed, 'vendor_run', v_result);
end;
$test$;
