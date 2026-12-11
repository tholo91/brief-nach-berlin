-- demokratie-muss-liefern: alte Kampagne vom 06.09.2026 (pausiert) wird zur Kampagne
-- "Weckruf: Demokratie muss liefern". Neuer Titel, Haupttext, zwei Varianten, Aufhänger,
-- Empfänger per Partei-Regel (ohne AfD), Startseite Platz 1, wieder aktiv.
-- Stand der alten Zeile per Skript gelesen am 2026-12-08 (updated_at als Prüfwert).
-- Erste Fassung am 2026-12-08 per Service-Role-Skript eingetragen (CLI ohne Zugriff).
-- Diese Datei zeigt die dritte Fassung der Texte (Kern: investieren und Bündnisse schmieden), dritter Aufhänger Schule statt Arzt.

do $weckruf$
declare
  c public.campaigns%rowtype;
  revision_id uuid;
  haupttext text := $h$Am 8. Dezember 2026 hat der Landtag von Sachsen-Anhalt Ulrich Siegmund zum Ministerpräsidenten gewählt. Zum ersten Mal führt damit ein AfD-Politiker eine Landesregierung. Den Landesverband seiner Partei stuft der Verfassungsschutz Sachsen-Anhalt als gesichert rechtsextremistisch ein. Mich hat das aufgeschreckt.
Ich glaube, dass dieses Ergebnis viel mit dem Alltag zu tun hat. Wo der Bus nicht mehr fährt, die Arztpraxis schließt, die Schule verfällt und eine Baustelle jahrelang stehen bleibt, haben Menschen das Gefühl, dass sich niemand mehr kümmert. Wer von der Demokratie lange nichts gehabt hat, wendet sich irgendwann ab oder hört denen zu, die am lautesten schimpfen. Untersuchungen zeigen, dass die AfD dort schwächer abschneidet, wo der Staat sichtbar in die Infrastruktur investiert.
Ich bitte Sie deshalb: Setzen Sie sich dafür ein, dass im nächsten Bundeshaushalt Investitionen in Bahn, ärztliche Versorgung, Schulen und Kommunen Vorrang vor Kürzungen haben. Suchen Sie dafür Mehrheiten mit den anderen demokratischen Fraktionen. Und schreiben Sie mir bitte, was Sie in unserem Wahlkreis konkret dafür tun.$h$;
  alt1 text := $v1$Im Bundeshaushalt 2027 sinkt der Zuschuss des Bundes an die gesetzlichen Krankenkassen um 1,35 Milliarden Euro. Gleichzeitig fehlt in vielen Städten und Gemeinden das Geld für Busse, Schwimmbäder und Schulen. Gespart wird also dort, wo es die Mitte der Gesellschaft trifft. Über einen größeren Beitrag sehr großer Vermögen wird dagegen kaum gesprochen. Dabei nähme eine höhere Besteuerung sehr großer Vermögen und Erbschaften niemandem etwas weg, was er zum Leben braucht. Diese Vermögen würden nur langsamer wachsen.
Ich halte diese Schieflage für gefährlich. Am 8. Dezember 2026 hat der Landtag von Sachsen-Anhalt mit Ulrich Siegmund erstmals einen AfD-Politiker zum Ministerpräsidenten gewählt. Der Verfassungsschutz des Landes stuft den Landesverband seiner Partei als gesichert rechtsextremistisch ein. Aus anderen europäischen Ländern weiß man, dass extreme Parteien zulegen, wenn der Staat kürzt. Kürzungen bringen außerdem Menschen gegeneinander auf, die alle auf eine funktionierende Kommune angewiesen sind.
Ich bitte Sie: Setzen Sie sich dafür ein, dass im nächsten Bundeshaushalt in Gesundheit und Kommunen investiert statt gekürzt wird und dass sehr große Vermögen und Erbschaften stärker zur Finanzierung beitragen. Schreiben Sie mir bitte, wie Sie dazu stehen und was das für unseren Wahlkreis bedeutet.$v1$;
  alt2 text := $v2$Am 8. Dezember 2026 hat der Landtag von Sachsen-Anhalt Ulrich Siegmund zum Ministerpräsidenten gewählt, als ersten AfD-Politiker an der Spitze einer Landesregierung. Den Landesverband seiner Partei stuft der Verfassungsschutz Sachsen-Anhalt als gesichert rechtsextremistisch ein. Ich möchte nicht, dass weitere Bundesländer folgen.
Viele Menschen erleben Politik als Dauerstreit, während sich bei ihnen vor Ort wenig bewegt. Wenn die demokratischen Parteien sich gegenseitig blockieren oder Themen und Ton der AfD übernehmen, stärkt das am Ende die AfD. Überzeugen kann die Demokratie mit Ergebnissen: mit Zügen, die fahren, Arztterminen, die man bekommt, und Schulen, die in Ordnung sind. Das hilft auch der Wirtschaft, denn Betriebe brauchen eine funktionierende Infrastruktur und Menschen, die in ihrer Region bleiben wollen.
Ich bitte Sie: Schmieden Sie mit den anderen demokratischen Fraktionen pragmatische Bündnisse für Investitionen in Menschen und Infrastruktur, und geben Sie diesen Investitionen im nächsten Bundeshaushalt Vorrang vor Kürzungen. Erklären Sie Ihre Entscheidungen so, dass sie auch Menschen erreichen, die sich von der Politik abgewandt haben. Schreiben Sie mir bitte, wann und wo ich Sie in unserem Wahlkreis persönlich ansprechen kann.$v2$;
begin
  select * into c from public.campaigns where slug = 'demokratie-muss-liefern' for update;
  if not found then
    raise exception 'Kampagne demokratie-muss-liefern wurde nicht gefunden.';
  end if;

  if c.issue_text = haupttext and c.status = 'active' then
    raise notice 'Die Weckruf-Fassung ist bereits live. Keine Änderung.';
    return;
  end if;

  if c.status <> 'paused'
    or c.title <> 'Demokratie muss liefern'
    or c.updated_at <> '2026-09-08T00:17:48.976967+00:00'::timestamptz then
    raise exception 'Die Kampagne wurde seit der Prüfung geändert. Bitte SQL neu vorbereiten.';
  end if;

  -- Startseite: Platz 1 frei machen. Es werden höchstens 3 Pillen gezeigt,
  -- die bisherige Nummer 3 (es-ist-punkt-12) rutscht damit aus der Anzeige.
  update public.campaigns
  set landing_rank = landing_rank + 1
  where landing_rank is not null and landing_rank < 9 and id <> c.id;

  update public.campaigns
  set title = 'Weckruf: Demokratie muss liefern',
      description = 'In Sachsen-Anhalt regiert seit dem 8. Dezember zum ersten Mal ein AfD-Ministerpräsident. Das ist ein Weckruf. Schreib deinen Bundestagsabgeordneten: Investiert in Menschen und Infrastruktur, bevor sich noch mehr von der Demokratie abwenden. Ziel: 100 Briefe bis Weihnachten.',
      issue_text = haupttext,
      issue_text_alternatives = array[alt1, alt2],
      issue_text_alternatives_base = haupttext,
      creator_name = 'Bündnis „Demokratie muss liefern“',
      target_politician_ids = '{}',
      target_parties = array['SPD', 'CDU/CSU', 'BÜNDNIS 90/DIE GRÜNEN', 'Die Linke'],
      personal_hooks = array['Bei uns vor Ort fehlt mir', 'Mit Bahn und Bus erlebe ich', 'An unseren Schulen sehe ich'],
      landing_rank = 1,
      landing_label = 'Weckruf Demokratie',
      status = 'active',
      activated_at = now(),
      paused_at = null,
      updated_at = now()
  where id = c.id
  returning * into c;

  insert into public.campaign_revisions (
    campaign_id, snapshot_reason, title, issue_text,
    issue_text_alternatives, issue_text_alternatives_base,
    description, creator_name, external_url, moderation_status,
    moderation_categories, target_level, target_state, target_recipient,
    target_politician_ids
  ) values (
    c.id, 'activated', c.title, c.issue_text,
    c.issue_text_alternatives, c.issue_text_alternatives_base,
    c.description, c.creator_name, c.external_url, c.moderation_status,
    c.moderation_categories, c.target_level, c.target_state, c.target_recipient,
    c.target_politician_ids
  ) returning id into revision_id;

  update public.campaigns set last_published_revision_id = revision_id where id = c.id;
end;
$weckruf$;

select slug, title, status, creator_name, target_parties, personal_hooks,
       landing_rank, landing_label,
       1 + cardinality(issue_text_alternatives) as anzahl_vorlagen,
       issue_text_alternatives_base = issue_text as basis_passt
from public.campaigns
where slug = 'demokratie-muss-liefern' or landing_rank is not null
order by landing_rank nulls last;
