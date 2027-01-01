-- The student app now reads the PIN from public.order_delivery_pins.
drop trigger mirror_delivery_pin_to_orders on public.order_delivery_pins;
drop function public._mirror_delivery_pin_to_orders();

create or replace function public._block_direct_order_status_update()
returns trigger
language plpgsql
as $function$
declare
  v_context text;
begin
  v_context := current_setting('chopbox.order_transition_context', true);

  if (
    new.status is distinct from old.status
    or new.rider_profile_id is distinct from old.rider_profile_id
    or new.placed_at is distinct from old.placed_at
    or new.accepted_at is distinct from old.accepted_at
    or new.ready_at is distinct from old.ready_at
    or new.picked_up_at is distinct from old.picked_up_at
    or new.delivered_at is distinct from old.delivered_at
    or new.cancelled_at is distinct from old.cancelled_at
    or new.rejected_at is distinct from old.rejected_at
    or new.delivery_pin_hash is distinct from old.delivery_pin_hash
    or new.delivery_pin_expires_at is distinct from old.delivery_pin_expires_at
    or new.delivery_pin_used_at is distinct from old.delivery_pin_used_at
    or new.gross_order_amount is distinct from old.gross_order_amount
    or new.platform_fee_amount is distinct from old.platform_fee_amount
    or new.vendor_net_amount is distinct from old.vendor_net_amount
    or new.platform_fee_rate is distinct from old.platform_fee_rate
    or new.rider_earning_amount is distinct from old.rider_earning_amount
    or new.rider_earning_currency is distinct from old.rider_earning_currency
    or new.rider_earning_status is distinct from old.rider_earning_status
    or new.rider_earned_at is distinct from old.rider_earned_at
    or new.settlement_locked is distinct from old.settlement_locked
  ) and v_context not in (
    'transition_order_status',
    'assign_rider_to_order',
    'confirm_order_pickup_with_code',
    'confirm_order_delivery_with_pin',
    'claim_order_as_rider',
    'initialize_order_settlement',
    'mark_order_earnings_available',
    'admin_mark_payout_paid'
  ) then
    raise exception 'order status, rider assignment, delivery confirmation, and settlement fields must be changed through backend handlers';
  end if;

  return new;
end;
$function$;

alter table public.orders drop column delivery_pin_plaintext;
