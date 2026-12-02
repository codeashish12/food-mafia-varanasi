-- Food Mafia — Migration 004: Security Hardening & Table Token Protection
-- Restricts QR table tokens from public anonymous reads (server verifies tokens via service role).

drop policy if exists "Public can read active tables" on public.restaurant_tables;
