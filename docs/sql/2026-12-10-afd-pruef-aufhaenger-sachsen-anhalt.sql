-- AfD-Prüf-Kampagnen (pruef, prueft-die-afd): je ein Aufhänger zur Wahl in Sachsen-Anhalt.
-- Freigabe: Thomas am 2026-12-10, ohne Rückfrage bei PRÜF-Demos.
-- prueft-die-afd hat ihn laut Notiz seit 08.12. schon; dann ändert sich dort nichts.
-- personal_hooks liegt nur auf campaigns, daher keine neue Revision nötig.
-- Im Supabase SQL Editor als vollständigen Block ausführen. Mehrfaches Ausführen ist harmlos.
-- Regel: Aufhänger mit "Sachsen-Anhalt" schon da -> nichts tun.
--        Unter 3 Aufhänger -> hinten anhängen. Schon 3 -> den ersten ersetzen.

do $aufhaenger$
declare
  neu constant text := 'Seit der Wahl in Sachsen-Anhalt frage ich mich,';
  kampagne text;
  c public.campaigns%rowtype;
begin
  foreach kampagne in array array['pruef', 'prueft-die-afd'] loop
    select * into c from public.campaigns where slug = kampagne for update;
    if not found then
      raise exception 'Kampagne % wurde nicht gefunden.', kampagne;
    end if;

    raise notice '% vorher: %', kampagne, c.personal_hooks;

    if exists (select 1 from unnest(c.personal_hooks) h where h ilike '%Sachsen-Anhalt%') then
      raise notice '% hat schon einen Sachsen-Anhalt-Aufhänger. Keine Änderung.', kampagne;
      continue;
    end if;

    update public.campaigns
    set personal_hooks = case
          when cardinality(personal_hooks) < 3 then personal_hooks || neu
          else array[neu] || personal_hooks[2:3]
        end,
        updated_at = now()
    where id = c.id;
  end loop;
end;
$aufhaenger$;

select slug, status, personal_hooks
from public.campaigns
where slug in ('pruef', 'prueft-die-afd')
order by slug;
