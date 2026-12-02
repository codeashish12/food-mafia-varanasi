-- Food Mafia — Migration 004: Security Hardening & Draft Menu Default
-- Restricts QR table tokens from public anonymous reads (server verifies tokens via service role)
-- and ensures unverified sample items stay unpublished until approved by owner.

drop policy if exists "Public can read active tables" on public.restaurant_tables;

alter table public.restaurant_settings
  alter column show_demo_menu set default false;
