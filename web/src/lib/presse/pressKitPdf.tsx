import path from "node:path";
import { Document, Font, Link, Page, Path, Polygon, Circle, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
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
  RICCI_TEXT,
  RICCI_TITLE,
  TOPICS,
  draftsPeriod,
  figureBasisLine,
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

const s = StyleSheet.create({
  page: { fontFamily: "NotoSans", fontSize: 9, color: TEXT, paddingBottom: 28 },
  body: { paddingHorizontal: 40, paddingTop: 20 },
  brand: { fontSize: 9, fontWeight: 700, color: GREEN_DARK },
  title: { marginTop: 2, fontSize: 18, fontWeight: 700, color: GREEN_DARK },
  intro: { marginTop: 3, lineHeight: 1.12 },
  h2: { marginTop: 11, marginBottom: 3, fontSize: 10, fontWeight: 700, color: GREEN_DARK },
  row: { flexDirection: "row" },
  bigNumber: { fontSize: 20, fontWeight: 700, color: GREEN },
  figureCol: { flex: 1, paddingRight: 12 },
  small: { fontSize: 7.5, color: MUTED, lineHeight: 1.1 },
  text: { lineHeight: 1.12 },
  topic: { marginBottom: 2.5, lineHeight: 1.1 },
  bold: { fontWeight: 700, color: GREEN_DARK },
  rule: { marginTop: 10, borderTopWidth: 0.75, borderTopColor: "#B7C7BD" },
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

function PressKitDocument({ data }: { data: PublicPressData }) {
  const { leadQuote, firstLetter, letterDrafts } = data;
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
          <Text style={s.brand}>Brief-nach-Berlin</Text>
          <Text style={s.title}>Pressemappe</Text>
          <Text style={s.intro}>
            Brief-nach-Berlin macht aus ein paar Sätzen einen formellen Brief an die zuständige Abgeordnete oder den
            zuständigen Abgeordneten. Kostenlos, ohne Konto, mit europäischer KI. Stand {formatPressDate(data.asOf)}.
          </Text>

          <Text style={s.h2}>Briefentwürfe insgesamt</Text>
          <View style={s.row}>
            <Text style={s.bigNumber}>{formatNumber(letterDrafts.count)}</Text>
            <Text style={[s.small, { marginLeft: 8, marginTop: 8 }]}>
              {draftsPeriod(letterDrafts.asOf)}. Entwürfe, keine Aussage über Personen oder versendete Briefe.
            </Text>
          </View>
          <GrowthChart data={data} />

          <View style={[s.row, { marginTop: 10 }]}>
            <View style={s.figureCol}>
              <Text style={s.bold}>{LEAD_TITLE}</Text>
              {leadQuote.percent !== null ? (
                <>
                  <Text style={s.bigNumber}>{leadQuote.percent} %</Text>
                  <Text style={s.text}>{leadQuote.percent} % {LEAD_SENTENCE}</Text>
                </>
              ) : (
                <Text style={[s.text, { marginTop: 3 }]}>{publicFigureFallback(leadQuote)}</Text>
              )}
              <Text style={[s.small, { marginTop: 2 }]}>{figureBasisLine(leadQuote)}</Text>
            </View>
            <View style={s.figureCol}>
              <Text style={s.bold}>Erster Brief an die Politik</Text>
              {firstLetter.percent !== null ? (
                <>
                  <Text style={s.bigNumber}>{firstLetter.percent} %</Text>
                  <Text style={s.text}>{firstLetter.percent} % {FIRST_SENTENCE}</Text>
                </>
              ) : (
                <Text style={[s.text, { marginTop: 3 }]}>{publicFigureFallback(firstLetter)}</Text>
              )}
              <Text style={[s.small, { marginTop: 2 }]}>{figureBasisLine(firstLetter)}</Text>
            </View>
          </View>

          <Text style={s.h2}>{RICCI_TITLE}</Text>
          <Text style={s.text}>{RICCI_TEXT}</Text>

          <Text style={s.h2}>Worüber ich spreche</Text>
          {TOPICS.map((topic) => (
            <Text key={topic.title} style={s.topic}>
              <Text style={s.bold}>{topic.title}</Text> {topic.text}
            </Text>
          ))}

          <View style={s.rule} />
          <Text style={[s.small, { marginTop: 6 }]}>
            Methodik: {METHOD_NOTE} Quelle: {leadQuote.source}; Briefentwürfe: {letterDrafts.source}.
          </Text>
          <Text style={[s.small, { marginTop: 3 }]}>{DATA_SENTENCE}</Text>

          <Text style={s.h2}>Pressekontakt</Text>
          <Text style={s.text}>Thomas Lorenz, Gründer von Brief-nach-Berlin</Text>
          <Link src={`mailto:${BRIEF_EMAIL}`} style={{ color: GREEN_DARK }}>{BRIEF_EMAIL}</Link>
          <Link src="https://www.brief-nach-berlin.de/presse" style={{ color: GREEN_DARK, marginTop: 1 }}>
            brief-nach-berlin.de/presse
          </Link>
        </View>
      </Page>
    </Document>
  );
}

/** Eine A4-Seite aus öffentlichen Aggregaten; ohne Server aufrufbar (liest nur die Schriftdateien aus public/fonts). */
export async function renderPressKitPdf(data: PublicPressData): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<PressKitDocument data={data} />);
}
