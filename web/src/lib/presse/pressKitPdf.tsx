import path from "node:path";
import { Document, Font, Image, Link, Page, Path, Polygon, Circle, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { BRIEF_EMAIL } from "@/lib/contact";
import { formatNumber } from "@/lib/formatNumber";
import { formatPressDate } from "@/lib/internalStats/pressCopy";
import type { PublicPressData } from "@/lib/internalStats/publicTeaser";
import { monthYearLabel } from "@/lib/rueckmeldung/cohort";
import {
  DATA_SENTENCE,
  FIRST_SENTENCE,
  LEAD_SENTENCE,
  LEAD_TITLE,
  METHOD_NOTE,
  PRESS_BOILERPLATE,
  PRESS_COVERAGE,
  PRESS_DEK,
  RICCI_TEXT,
  RICCI_TITLE,
  TOPICS,
  figureBasisLine,
  pressFacts,
  pressHeadline,
  publicFigureFallback,
} from "./content";
import { growthCaption, growthGeometry, pressGrowthPoints } from "./growth";

const GREEN = "#2D6A4F";
const GREEN_DARK = "#1B4332";
const RED = "#C1121F";
const BLUE = "#1D3557";
const TEXT = "#3D3D3D";
const MUTED = "#5A5A5A";
const PAGE_W = 595.28;
const CONTENT_W = PAGE_W - 80;

let fontsRegistered = false;
function registerFonts() {
  if (fontsRegistered) return;
  const dir = path.join(process.cwd(), "public", "fonts");
  Font.register({
    family: "NotoSans",
    fonts: [
      { src: path.join(dir, "NotoSans-Regular.ttf"), fontWeight: 400 },
      { src: path.join(dir, "NotoSans-Bold.ttf"), fontWeight: 700 },
    ],
  });
  Font.registerHyphenationCallback((word) => [word]);
  fontsRegistered = true;
}

const CREME = "#F3EFE6";
const HERO_IMAGE = path.join(process.cwd(), "public", "images", "img-presse-zeitung-pdf.jpg");

const s = StyleSheet.create({
  page: { fontFamily: "NotoSans", fontSize: 9.5, color: TEXT, paddingBottom: 60 },
  body: { paddingHorizontal: 44, paddingTop: 18 },
  brand: { fontSize: 9, fontWeight: 700, color: GREEN_DARK },
  hero: { marginTop: 12, width: CONTENT_W, height: 200, objectFit: "cover", borderRadius: 4 },
  title: { marginTop: 18, fontSize: 26, fontWeight: 700, color: GREEN_DARK, lineHeight: 1.15 },
  dek: { marginTop: 8, fontSize: 11.5, lineHeight: 1.45, color: TEXT },
  h2: { marginBottom: 5, fontSize: 11, fontWeight: 700, color: GREEN_DARK },
  row: { flexDirection: "row" },
  bigNumber: { fontSize: 22, fontWeight: 700, color: GREEN },
  figureCol: { flex: 1, paddingRight: 16 },
  small: { fontSize: 7.5, color: MUTED, lineHeight: 1.35 },
  text: { fontSize: 9.5, lineHeight: 1.45 },
  topic: { fontSize: 9.5, marginBottom: 4, lineHeight: 1.4 },
  bold: { fontSize: 9.5, fontWeight: 700, color: GREEN_DARK },
  link: { fontSize: 9.5, color: GREEN_DARK, marginTop: 1 },
  factBox: { flex: 1, backgroundColor: CREME, borderRadius: 4, padding: 12, borderTopWidth: 3, borderTopColor: GREEN },
  fact: { marginBottom: 6 },
  factLabel: { fontSize: 7.5, fontWeight: 700, color: GREEN },
  factValue: { fontSize: 9, lineHeight: 1.3 },
  quote: { borderLeftWidth: 2, borderLeftColor: GREEN, paddingLeft: 10 },
  contact: { marginTop: 20, backgroundColor: CREME, borderRadius: 4, padding: 14 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0 },
  footerRow: { flexDirection: "row", justifyContent: "space-between", marginHorizontal: 44, paddingTop: 8, paddingBottom: 12, borderTopWidth: 0.75, borderTopColor: "#D5DED8" },
  footerText: { fontSize: 7.5, color: MUTED },
});

function AirmailStripe() {
  const stripes = Array.from({ length: 34 }, (_, index) => {
    const left = index * 18 - 6;
    return <Polygon key={index} points={`${left},6 ${left + 5},0 ${left + 15},0 ${left + 10},6`} fill={index % 2 === 0 ? RED : BLUE} />;
  });
  return (
    <Svg width={PAGE_W} height={6} viewBox={`0 0 ${PAGE_W} 6`}>
      {stripes}
    </Svg>
  );
}

const CHART_W = CONTENT_W;
const CHART_H = 92;

function GrowthChart({ data }: { data: PublicPressData }) {
  const points = pressGrowthPoints(data);
  const box = { left: 6, right: CHART_W - 58, top: 20, bottom: CHART_H - 18 };
  const geometry = growthGeometry(points, box);
  const caption = growthCaption(points, formatNumber);
  if (!geometry || !caption) {
    return <Text style={s.small}>Der Verlauf erscheint, sobald genug Wochen gezählt sind.</Text>;
  }
  const first = points[0];
  const last = points[points.length - 1];
  return (
    <View>
      <Svg width={CHART_W} height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`}>
        <Path d={geometry.area} fill={GREEN} fillOpacity={0.1} />
        <Path d={`M${box.left} ${geometry.baseline} L${box.right} ${geometry.baseline}`} stroke={GREEN} strokeOpacity={0.3} strokeWidth={0.75} />
        <Path d={geometry.line} stroke={GREEN} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={geometry.start.x} cy={geometry.start.y} r={2.4} fill={GREEN} />
        <Circle cx={geometry.end.x} cy={geometry.end.y} r={3.4} fill={RED} />
      </Svg>
      {/* Beschriftungen als Text, damit Umlaute und Schrift sicher stimmen */}
      <View style={{ position: "absolute", left: geometry.start.x - 2, top: geometry.start.y - 15 }}>
        <Text style={s.small}>{formatNumber(geometry.start.value)}</Text>
      </View>
      <View style={{ position: "absolute", left: geometry.end.x + 7, top: geometry.end.y - 6 }}>
        <Text style={[s.bold, { fontSize: 10.5 }]}>{formatNumber(geometry.end.value)}</Text>
      </View>
      <View style={{ position: "absolute", left: box.left, top: CHART_H - 12 }}>
        <Text style={s.small}>{monthYearLabel(first.key)}</Text>
      </View>
      <View style={{ position: "absolute", left: box.right - 90, top: CHART_H - 12, width: 90 }}>
        <Text style={[s.small, { textAlign: "right" }]}>{monthYearLabel(last.key)}</Text>
      </View>
    </View>
  );
}

function PageHead({ asOf }: { asOf: string }) {
  return (
    <View style={[s.row, { justifyContent: "space-between", alignItems: "baseline" }]}>
      <Text style={s.brand}>Brief-nach-Berlin</Text>
      <Text style={s.small}>Pressemappe, Stand {formatPressDate(asOf)}</Text>
    </View>
  );
}

function Footer() {
  return (
    <View fixed style={s.footer}>
      <View style={s.footerRow}>
        <Text style={s.footerText}>
          <Text style={[s.bold, { fontSize: 7.5 }]}>Pressekontakt</Text>  Thomas Lorenz   {BRIEF_EMAIL}   brief-nach-berlin.de/presse
        </Text>
        <Text style={s.footerText} render={({ pageNumber, totalPages }) => `Seite ${pageNumber} von ${totalPages}`} />
      </View>
      <AirmailStripe />
    </View>
  );
}

function Figure({ title, figure, sentence }: { title: string; figure: PublicPressData["leadQuote"]; sentence: string }) {
  return (
    <View style={s.figureCol}>
      <Text style={s.bold}>{title}</Text>
      {figure.percent !== null ? (
        <>
          <Text style={s.bigNumber}>{figure.percent} %</Text>
          <Text style={s.text}>{figure.percent} % {sentence}</Text>
        </>
      ) : (
        <Text style={[s.text, { marginTop: 3 }]}>{publicFigureFallback(figure)}</Text>
      )}
      <Text style={[s.small, { marginTop: 3 }]}>{figureBasisLine(figure)}</Text>
    </View>
  );
}

function PressKitDocument({ data }: { data: PublicPressData }) {
  const { leadQuote, firstLetter, letterDrafts } = data;
  const facts = pressFacts(letterDrafts.count, data.asOf);
  const outlets = PRESS_COVERAGE.map((c) => c.short ?? c.outlet.replace(/ \(.*\)$/, ""));
  return (
    <Document
      title="Pressemappe Brief-nach-Berlin"
      author="Brief-nach-Berlin"
      creator="Brief-nach-Berlin"
      producer="Brief-nach-Berlin"
      language="de"
    >
      <Page size="A4" style={s.page}>
        <AirmailStripe />
        <View style={s.body}>
          <PageHead asOf={data.asOf} />
          <Image src={HERO_IMAGE} style={s.hero} />
          <Text style={s.title}>{pressHeadline(letterDrafts.count)}</Text>
          <Text style={s.dek}>{PRESS_DEK}</Text>

          <View style={[s.row, { marginTop: 18 }]}>
            <View style={{ flex: 1.4, paddingRight: 20 }}>
              <Text style={s.h2}>{RICCI_TITLE}</Text>
              <Text style={s.text}>{RICCI_TEXT}</Text>
              <Text style={[s.h2, { marginTop: 16 }]}>Kurztext zum Übernehmen</Text>
              <View style={s.quote}>
                <Text style={s.text}>{PRESS_BOILERPLATE}</Text>
              </View>
            </View>
            <View style={s.factBox}>
              <Text style={[s.h2, { marginBottom: 6 }]}>Fakten auf einen Blick</Text>
              {facts.map((fact) => (
                <View key={fact.label} style={s.fact}>
                  <Text style={s.factLabel}>{fact.label}</Text>
                  <Text style={s.factValue}>{fact.value}</Text>
                </View>
              ))}
            </View>
          </View>

        </View>
        <Footer />
      </Page>

      <Page size="A4" style={s.page}>
        <AirmailStripe />
        <View style={s.body}>
          <PageHead asOf={data.asOf} />

          <Text style={[s.h2, { marginTop: 18 }]}>Die Zahlen</Text>
          <View style={[s.row, { alignItems: "baseline" }]}>
            <Text style={s.bigNumber}>{formatNumber(letterDrafts.count)}</Text>
            <Text style={[s.text, { marginLeft: 8 }]}>Briefentwürfe seit Mitte Mai 2026</Text>
          </View>
          <GrowthChart data={data} />

          <View style={[s.row, { marginTop: 14 }]}>
            <Figure title={LEAD_TITLE} figure={leadQuote} sentence={LEAD_SENTENCE} />
            <Figure title="Erster Brief an die Politik" figure={firstLetter} sentence={FIRST_SENTENCE} />
          </View>

          <View style={[s.row, { marginTop: 20 }]}>
            <View style={s.figureCol}>
              <Text style={s.h2}>Worüber ich spreche</Text>
              {TOPICS.map((topic) => (
                <Text key={topic.title} style={s.topic}>
                  <Text style={s.bold}>{topic.title}</Text> {topic.text}
                </Text>
              ))}
            </View>
            <View style={s.figureCol}>
              <Text style={s.h2}>Berichterstattung</Text>
              <Text style={s.text}>{outlets.join(", ")}.</Text>
            </View>
          </View>

          <View style={s.contact}>
            <Text style={[s.h2, { marginTop: 0 }]}>Pressekontakt</Text>
            <Text style={s.text}>Thomas Lorenz, Gründer von Brief-nach-Berlin</Text>
            <Link src={`mailto:${BRIEF_EMAIL}`} style={s.link}>{BRIEF_EMAIL}</Link>
            <Link src="https://www.brief-nach-berlin.de/presse" style={s.link}>brief-nach-berlin.de/presse</Link>
            <Text style={[s.small, { marginTop: 4 }]}>
              Ich antworte meist am selben oder am nächsten Werktag. {DATA_SENTENCE}
            </Text>
          </View>

          <Text style={[s.small, { marginTop: 14 }]}>
            Methodik: {METHOD_NOTE} Quelle: {leadQuote.source}; Briefentwürfe: {letterDrafts.source}.
          </Text>
        </View>
        <Footer />
      </Page>
    </Document>
  );
}

/** Zwei A4-Seiten aus öffentlichen Aggregaten; ohne Server aufrufbar (liest nur die Schriftdateien aus public/fonts). */
export async function renderPressKitPdf(data: PublicPressData): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<PressKitDocument data={data} />);
}
