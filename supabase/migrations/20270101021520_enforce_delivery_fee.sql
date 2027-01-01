-- The delivery fee comes from the database. An order sent with any other fee is
-- refused, so a student is never charged more than their checkout page showed.
do $patch$
declare
  v_def text := pg_get_functiondef('public.place_order(uuid,uuid,jsonb,numeric,timestamptz,uuid,text,text,jsonb)'::regprocedure);
  v_change text[];
begin
  foreach v_change slice 1 in array array[
    array[
      E'  v_total_quantity integer := 0;\n',
      E'  v_total_quantity integer := 0;\n  v_delivery_fee_mc numeric(14,2) := public.get_delivery_fee_mc();\n'
    ],
    array[
      E'  if p_dropoff_location_id is null then\n',
      E'  if p_delivery_fee_mc <> v_delivery_fee_mc then\n    raise exception ''The delivery fee is now % MC. Please refresh the page and try again.'', trim_scale(v_delivery_fee_mc);\n  end if;\n\n  if p_dropoff_location_id is null then\n'
    ],
    array[
      E'    p_delivery_fee_mc,\n    v_subtotal_mc + p_delivery_fee_mc,\n',
      E'    v_delivery_fee_mc,\n    v_subtotal_mc + v_delivery_fee_mc,\n'
    ]
  ] loop
    if (length(v_def) - length(replace(v_def, v_change[1], ''))) <> length(v_change[1]) then
      raise exception 'expected exactly one match for: %', v_change[1];
    end if;
    v_def := replace(v_def, v_change[1], v_change[2]);
  end loop;
  execute v_def;
end;
$patch$;
