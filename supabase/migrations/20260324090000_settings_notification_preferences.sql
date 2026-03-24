begin;

alter table public.profiles
  add column if not exists notification_preferences jsonb not null default jsonb_build_object(
    'order_updates', true,
    'offers_promotions', false,
    'support_updates', true
  );

update public.profiles
set notification_preferences = jsonb_build_object(
  'order_updates', coalesce((notification_preferences ->> 'order_updates')::boolean, true),
  'offers_promotions', coalesce((notification_preferences ->> 'offers_promotions')::boolean, false),
  'support_updates', coalesce((notification_preferences ->> 'support_updates')::boolean, true)
);

commit;
