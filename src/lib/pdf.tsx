import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { getSettings } from "./db";
import { computeTotals, formatDate, formatEur, formatNumber, KIND_LABEL, lineNetCents } from "./domain";
import { getCustomer, getService, serviceActions, serviceLines, serviceMeasurements, type ServiceRow } from "./queries";

/** Kaikki PDF:n tarvitsemat tiedot haetaan etukäteen (renderöinti on synkroninen). */
type PdfData = {
  s: ServiceRow;
  settings: Record<string, string>;
  lines: Awaited<ReturnType<typeof serviceLines>>;
  customer: Awaited<ReturnType<typeof getCustomer>>;
  actions: Awaited<ReturnType<typeof serviceActions>>;
  measurements: Awaited<ReturnType<typeof serviceMeasurements>>;
};

async function loadData(serviceId: number): Promise<PdfData | null> {
  const s = await getService(serviceId);
  if (!s) return null;
  const [settings, lines, customer, actions, measurements] = await Promise.all([
    getSettings(),
    serviceLines(serviceId),
    s.customer_id ? getCustomer(s.customer_id) : Promise.resolve(undefined),
    serviceActions(serviceId),
    serviceMeasurements(serviceId),
  ]);
  return { s, settings, lines, customer, actions, measurements };
}

const ACCENT = "#c8102e";

const st = StyleSheet.create({
  page: { padding: 40, paddingBottom: 60, fontSize: 9.5, fontFamily: "Helvetica", color: "#1b1b1d", lineHeight: 1.35 },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  company: { fontSize: 13, fontFamily: "Helvetica-Bold" },
  bar: { width: 6, height: 26, backgroundColor: ACCENT, marginRight: 8 },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", textAlign: "right", lineHeight: 1.1, marginBottom: 6 },
  muted: { color: "#6b6b72" },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 16, marginBottom: 6, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: "#d8d8d3" },
  row: { flexDirection: "row" },
  infoGrid: { flexDirection: "row", gap: 24 },
  infoCol: { flex: 1 },
  kvRow: { flexDirection: "row", marginBottom: 2 },
  kvKey: { width: 95, color: "#6b6b72" },
  kvVal: { flex: 1 },
  bullet: { flexDirection: "row", marginBottom: 2 },
  th: { fontFamily: "Helvetica-Bold", fontSize: 8.5, color: "#6b6b72", textTransform: "uppercase" },
  tr: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: "#e1e1dc" },
  right: { textAlign: "right" },
  totals: { marginTop: 8, marginLeft: "auto", width: 230 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  grand: { fontFamily: "Helvetica-Bold", fontSize: 12, borderTopWidth: 1, borderTopColor: "#1b1b1d", paddingTop: 4, marginTop: 2 },
  box: { borderWidth: 1, borderColor: "#d8d8d3", padding: 10, marginTop: 16 },
  footer: { position: "absolute", bottom: 24, left: 40, right: 40, fontSize: 7.5, color: "#6b6b72", flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.5, borderTopColor: "#d8d8d3", paddingTop: 6 },
});

function KV({ k, v }: { k: string; v?: string | null }) {
  if (!v) return null;
  return (
    <View style={st.kvRow}>
      <Text style={st.kvKey}>{k}</Text>
      <Text style={st.kvVal}>{v}</Text>
    </View>
  );
}

function Header({ title, settings, meta }: { title: string; settings: Record<string, string>; meta: [string, string | null | undefined][] }) {
  return (
    <View style={st.header}>
      <View style={st.row}>
        <View style={st.bar} />
        <View>
          <Text style={st.company}>{settings.company_name}</Text>
          {settings.company_address ? <Text style={st.muted}>{settings.company_address}</Text> : null}
          <Text style={st.muted}>{[settings.company_phone, settings.company_email].filter(Boolean).join(" · ")}</Text>
          {settings.company_business_id ? <Text style={st.muted}>Y-tunnus {settings.company_business_id}</Text> : null}
        </View>
      </View>
      <View>
        <Text style={st.title}>{title}</Text>
        {meta.filter(([, v]) => v).map(([k, v]) => (
          <Text key={k} style={st.right}>
            <Text style={st.muted}>{k} </Text>
            {v}
          </Text>
        ))}
      </View>
    </View>
  );
}

function Footer({ settings }: { settings: Record<string, string> }) {
  return (
    <View style={st.footer} fixed>
      <Text>
        {settings.company_name}
        {settings.company_business_id ? ` · Y-tunnus ${settings.company_business_id}` : ""}
        {settings.company_iban ? ` · IBAN ${settings.company_iban}` : ""}
      </Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

function LinesTable({ d, showPrices }: { d: PdfData; showPrices: boolean }) {
  const lines = d.lines.filter((l) => l.quantity !== 0);
  const shown = showPrices ? lines : lines.filter((l) => l.kind === "osa");
  if (shown.length === 0) return null;
  const totals = computeTotals(lines);
  const cols = showPrices ? { d: 3.4, q: 1, p: 1.2, v: 0.7, t: 1.3 } : { d: 4, q: 1.2, p: 0, v: 0, t: 0 };
  return (
    <View>
      <Text style={st.h2}>{showPrices ? "Erittely" : "Vaihdetut osat"}</Text>
      <View style={[st.tr, { borderBottomColor: "#1b1b1d" }]}>
        <Text style={[st.th, { flex: cols.d }]}>Kuvaus</Text>
        <Text style={[st.th, st.right, { flex: cols.q }]}>Määrä</Text>
        {showPrices && <Text style={[st.th, st.right, { flex: cols.p }]}>À-hinta</Text>}
        {showPrices && <Text style={[st.th, st.right, { flex: cols.v }]}>Alv %</Text>}
        {showPrices && <Text style={[st.th, st.right, { flex: cols.t }]}>Yht. (alv 0)</Text>}
      </View>
      {shown.map((l) => (
        <View key={l.id} style={st.tr} wrap={false}>
          <View style={{ flex: cols.d }}>
            <Text>{l.description}{l.discount_percent ? ` (ale ${formatNumber(l.discount_percent)} %)` : ""}</Text>
            <Text style={[st.muted, { fontSize: 8 }]}>
              {KIND_LABEL[l.kind]}
              {l.part_number ? ` · ${l.part_number}` : ""}
            </Text>
          </View>
          <Text style={[st.right, { flex: cols.q }]}>{formatNumber(l.quantity)} {l.unit}</Text>
          {showPrices && <Text style={[st.right, { flex: cols.p }]}>{formatEur(l.unit_price_cents)}</Text>}
          {showPrices && <Text style={[st.right, { flex: cols.v }]}>{formatNumber(l.vat_percent)}</Text>}
          {showPrices && <Text style={[st.right, { flex: cols.t }]}>{formatEur(lineNetCents(l))}</Text>}
        </View>
      ))}
      {showPrices && (
        <View style={st.totals} wrap={false}>
          <View style={st.totalRow}><Text>Veroton yhteensä</Text><Text>{formatEur(totals.netCents)}</Text></View>
          {totals.byVat.map((g) => (
            <View key={g.vatPercent} style={st.totalRow}>
              <Text style={st.muted}>ALV {formatNumber(g.vatPercent)} % ({formatEur(g.netCents)})</Text>
              <Text style={st.muted}>{formatEur(g.vatCents)}</Text>
            </View>
          ))}
          <View style={[st.totalRow, st.grand]}><Text>Yhteensä</Text><Text>{formatEur(totals.grossCents)}</Text></View>
        </View>
      )}
    </View>
  );
}

function EngineInfo({ d }: { d: PdfData }) {
  const { s, customer: c } = d;
  return (
    <View style={st.infoGrid}>
      <View style={st.infoCol}>
        <Text style={st.h2}>Moottori</Text>
        <KV k="Malli" v={`IAME ${s.model}`} />
        <KV k="Sarjanumero" v={s.serial_number} />
        <KV k="Ajotunnit" v={s.hours_reading != null ? `${formatNumber(s.hours_reading, 1)} h` : null} />
        <KV k="Uusi sinetti" v={s.seal_number_out} />
      </View>
      <View style={st.infoCol}>
        <Text style={st.h2}>Asiakas</Text>
        <KV k="Nimi" v={c?.name ?? "–"} />
        <KV k="Tiimi" v={c?.team} />
        <KV k="Puhelin" v={c?.phone} />
        <KV k="Sähköposti" v={c?.email} />
      </View>
    </View>
  );
}

function ReportDoc({ d, prices }: { d: PdfData; prices: boolean }) {
  const { s, settings, actions, measurements } = d;
  return (
    <Document title={`Huoltoraportti ${s.serial_number} ${s.received_date}`} author={settings.company_name}>
      <Page size="A4" style={st.page}>
        <Header
          title="Huoltoraportti"
          settings={settings}
          meta={[
            ["Huolto", s.service_type],
            ["Vastaanotettu", formatDate(s.received_date)],
            ["Valmistunut", formatDate(s.completed_date)],
            ["Mekaanikko", s.mechanic_name],
          ]}
        />
        <EngineInfo d={d} />

        {s.customer_request ? (
          <>
            <Text style={st.h2}>Asiakkaan toive</Text>
            <Text>{s.customer_request}</Text>
          </>
        ) : null}

        <Text style={st.h2}>Tehdyt toimenpiteet</Text>
        {actions.length === 0 ? (
          <Text style={st.muted}>Ei kirjattuja toimenpiteitä.</Text>
        ) : (
          actions.map((a) => (
            <View key={a.id} style={st.bullet}>
              <Text style={{ width: 12, color: ACCENT }}>•</Text>
              <Text style={{ flex: 1 }}>{a.name}{a.notes ? ` – ${a.notes}` : ""}</Text>
            </View>
          ))
        )}

        {measurements.length > 0 && (
          <View wrap={false}>
            <Text style={st.h2}>Mittaukset</Text>
            {measurements.map((m) => (
              <View key={m.id} style={st.tr}>
                <Text style={{ flex: 3 }}>{m.name}</Text>
                <Text style={[st.right, { flex: 1 }]}>{formatNumber(m.value, 3)} {m.unit ?? ""}</Text>
              </View>
            ))}
          </View>
        )}

        {s.findings ? (
          <>
            <Text style={st.h2}>Havainnot</Text>
            <Text>{s.findings}</Text>
          </>
        ) : null}

        <LinesTable d={d} showPrices={prices} />

        {s.recommendations ? (
          <View style={st.box} wrap={false}>
            <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 4 }}>Suositukset</Text>
            <Text>{s.recommendations}</Text>
          </View>
        ) : null}

        <Footer settings={settings} />
      </Page>
    </Document>
  );
}

function InvoiceDoc({ d }: { d: PdfData }) {
  const { s, settings, customer: c } = d;
  const totals = computeTotals(d.lines);
  return (
    <Document title={`Lasku ${s.invoice_number}`} author={settings.company_name}>
      <Page size="A4" style={st.page}>
        <Header
          title="LASKU"
          settings={settings}
          meta={[
            ["Laskun numero", String(s.invoice_number)],
            ["Päivämäärä", formatDate(s.invoice_date)],
            ["Eräpäivä", formatDate(s.due_date)],
            ["Viitenumero", s.reference_number],
            ["Maksuehto", `${settings.payment_terms_days} pv netto`],
          ]}
        />
        <View style={st.infoGrid}>
          <View style={st.infoCol}>
            <Text style={st.h2}>Laskutettava</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{c?.name ?? "–"}</Text>
            {c?.team ? <Text>{c.team}</Text> : null}
            {c?.address ? <Text>{c.address}</Text> : null}
            {c?.business_id ? <Text>Y-tunnus {c.business_id}</Text> : null}
          </View>
          <View style={st.infoCol}>
            <Text style={st.h2}>Kohde</Text>
            <KV k="Huolto" v={`${s.service_type}, ${formatDate(s.completed_date ?? s.received_date)}`} />
            <KV k="Moottori" v={`IAME ${s.model}`} />
            <KV k="Sarjanumero" v={s.serial_number} />
          </View>
        </View>

        <LinesTable d={d} showPrices />

        <View style={st.box} wrap={false}>
          <View style={st.infoGrid}>
            <View style={st.infoCol}>
              <KV k="Saaja" v={settings.company_name} />
              <KV k="IBAN" v={settings.company_iban || "–"} />
              <KV k="BIC" v={settings.company_bic} />
            </View>
            <View style={st.infoCol}>
              <KV k="Viitenumero" v={s.reference_number} />
              <KV k="Eräpäivä" v={formatDate(s.due_date)} />
              <View style={st.kvRow}>
                <Text style={st.kvKey}>Maksettava</Text>
                <Text style={[st.kvVal, { fontFamily: "Helvetica-Bold", fontSize: 12 }]}>{formatEur(totals.grossCents)}</Text>
              </View>
            </View>
          </View>
        </View>
        <Text style={[st.muted, { marginTop: 8, fontSize: 8 }]}>
          Viivästyskorko korkolain mukaan. Huomautukset laskusta 7 päivän kuluessa.
        </Text>
        <Footer settings={settings} />
      </Page>
    </Document>
  );
}

export async function renderReport(serviceId: number, prices: boolean) {
  const d = await loadData(serviceId);
  if (!d) return null;
  return { buffer: await renderToBuffer(<ReportDoc d={d} prices={prices} />), s: d.s };
}

export async function renderInvoice(serviceId: number) {
  const d = await loadData(serviceId);
  if (!d || !d.s.invoice_number) return null;
  return { buffer: await renderToBuffer(<InvoiceDoc d={d} />), s: d.s };
}
