const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));

const S = system({ ground: { light: "#FFFFFF", dark: "#111214" }, well: { light: "#F2F3F5", dark: "#1E2024" }, accent: { light: "#2563EB", dark: "#7AA7FF" } });
const { ink, gray, muted, accent, t, second, hero, tile, round, root: base } = S;
const AMBER = { light: "#B45309", dark: "#F5A524" }, OK = { light: "#1E7B34", dark: "#4ADE80" }, BAD = { light: "#C62828", dark: "#FF7A7A" };
const EVERY = 30, LATE = (EVERY - 1) * 60000, TEN = 600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, P = { privacy: true };
const CALL = /^https:\/\/meet\.google\.com\/[a-z]+-[a-z]+-[a-z]+(\?|$)/, EVENT = /^https:\/\/www\.google\.com\/calendar\/event\?/, safe = (u, form) => (form.test(u) && !/[\\\s]/.test(u) ? String(u) : "");
// k: "r" lembrete ("Lembrar: ..."), "a" automação ("⚙ NOME · ✓/✗"), "e" evento
const kindOf = s => (/^\s*⚙/.test(s) ? "a" : /^\s*lembrar\s*:/i.test(s) ? "r" : "e");
const rowsOf = ({ data: d }) => { if (d && d.timeZone && d.events === undefined && !d.nextPageToken) return [];
  if (!d || !Array.isArray(d.events)) throw new Error("list_events gave another shape");
  return d.events.filter(e => e && e.status !== "cancelled" && /^default$/i.test(e.eventType || "default") && !e.attendees?.some?.(p => p?.self && p.responseStatus === "declined"))
    .map(e => { const raw = String(e.summary || "Ocupado"), k = kindOf(raw);
      const title = k === "a" ? raw.replace(/^\s*⚙\s*/, "").replace(/\s*·\s*[✓✗]\s*$/, "") : k === "r" ? raw.replace(/^\s*lembrar\s*:\s*/i, "") : raw;
      return { k, title: title || raw, ok: !/✗\s*$/.test(raw), a: Date.parse(e.start?.dateTime || e.start?.date), b: Date.parse(e.end?.dateTime || e.end?.date), join: safe(e.conferenceUrl, CALL), open: safe(e.htmlLink, EVENT) }; })
    .filter(e => e.b > e.a).sort((x, y) => x.a - y.a); };

widget = {
  layout: 2,
  initialState: { items: [], runs: [], more: false, at: 0 }, refreshMinutes: EVERY,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    const from = new Date(ctx.now).setHours(0, 0, 0, 0), today = dayOf(ctx.now, ctx.timeZone);
    const r = await connector.call("list_events", { calendarId: "primary", startTime: new Date(from).toISOString(), endTime: new Date(from + 4 * DAY).toISOString(), timeZone: ctx.timeZone, orderBy: "startTime", pageSize: 80 }), all = rowsOf(r);
    // Automações: só hoje, a execução mais recente de cada nome
    const runs = new Map(); for (const e of all) if (e.k === "a" && dayOf(e.a, ctx.timeZone) === today) runs.set(e.title, { title: e.title, ok: e.ok, a: e.a, open: e.open });
    ctx.state.runs = [...runs.values()].sort((x, y) => y.a - x.a).slice(0, 8);
    const items = all.filter(e => e.k !== "a" && (e.k === "r" ? dayOf(e.a, ctx.timeZone) >= today : e.b > ctx.now)).map(({ k, title, a, b, join, open }) => ({ k, title: title.slice(0, 120), a, b, join, open }));
    ctx.state.items = items.slice(0, 30); ctx.state.more = items.length > 30 || !!r.data?.nextPageToken; ctx.state.at = ctx.now;
  },
  timeline(ctx) { const at = ctx.state.items.filter(e => e.b > ctx.now).slice(0, 5).flatMap(e => [e.a - TEN, e.a, e.b]);
    return [...new Set([...at, new Date(ctx.now).setHours(24, 0, 1), ctx.loadError ? ctx.state.at + LATE + 1000 : 0])].filter(x => x > ctx.now).sort((x, y) => x - y).slice(0, 12).map(at => ({ at, state: {} })); },
  relevantNow(ctx) { return ctx.state.items.some(e => ctx.now >= e.a - TEN && ctx.now < e.a + TEN); },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const n = info(ctx).pend; return VStack({ spacing: 0 }, Icon("bell", { font: 15, label: "Pendências" }), Text(String(n), { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const { pend, rows, hm } = info(ctx), nx = rows.find(e => e.b > ctx.now);
      return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(pend + (pend === 1 ? " pendência hoje" : " pendências hoje"), { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        nx ? Text(hm(nx.a) + " " + nx.title, { font: 15, lineLimit: 2, privacy: true }) : Text("Nada mais hoje", { font: 15, color: "secondary", lineLimit: 1 })); },
    inline: ctx => Text(info(ctx).pend + " pendências hoje"),
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, now = ctx.now, { pend, evs, fails, rows, hm, today, day } = info(ctx);
    const runWord = !s.runs.length ? "—" : fails ? fails + " ✗" : s.runs.length + " ✓";
    const head = (pend === 1 ? "1 pendência" : pend + " pendências") + (s.runs.length ? (fails ? " · ⚙ " + fails + " falhou" : " · ⚙ ok") : "");
    const wd = e => (day(e.a) === today ? "" : sayDay(day(e.a), ctx.locale, { weekday: "short" }) + " ");
    const whenOf = e => e.k === "a" ? "Automação · " + hm(e.a) + (e.ok ? " · ok" : " · falhou") : e.a <= now && e.b > now && e.k === "e" ? "Agora · até " + hm(e.b) : wd(e) + hm(e.a) + (e.k === "r" ? " · Lembrete" : "");
    const mark = e => e.k === "a" ? Icon(e.ok ? "check-circle" : "x-circle", { font: 17, style: "fill", color: e.ok ? OK : BAD, label: e.ok ? "Concluída" : "Falhou" }) : Icon(e.k === "r" ? "bell" : "calendar", { font: 17, color: e.k === "r" ? AMBER : accent, label: e.k === "r" ? "Lembrete" : "Evento" });
    // Linha: ícone do tipo, título, hora · tipo. Medium: hora e título dividem 2 linhas
    const row = (e, h, tight) => { const size = tight ? 13 : 15;
      const words = tight ? t((e.k === "a" ? "⚙ " : wd(e) + hm(e.a) + " · ") + e.title, 13, "semibold", { ...P, lineLimit: 2, textAlign: "leading", ...LEFT })
        : VStack({ align: "leading", spacing: 4, ...LEFT }, t(e.title, size, "semibold", { ...P, textAlign: "leading", lineLimit: 2 }), second(whenOf(e), size, P));
      const line = HStack({ spacing: 10, height: h, ...LEFT }, mark(e), words);
      return e.open ? Link(e.join && e.a - now < TEN && e.b > now ? e.join : e.open, line) : line; };
    const empty = () => { const [note, big, icon] = !s.at ? ["Um momento", "Abrindo", "calendar"] : ctx.loadError && now - s.at > LATE ? ["Sem dados agora", "Não carregou", "cloud-slash"] : ["Nada pendente", "Tudo em dia", "check-circle"];
      return VStack({ align: "leading", spacing: 2, ...FULL }, Spacer(), tile(icon), Spacer({ minLength: 8 }), hero(note, big, f === "small" ? 17 : 28, { weight: "semibold", minScale: 0.8 })); };
    const runRows = s.runs.map(r => ({ ...r, k: "a", b: r.a + 1 }));
    const list = (n, top, withRuns) => { const all = withRuns ? [...rows, ...runRows] : rows, h = Math.floor((ctx.height - 40 - top - 32) / n);
      return all.length ? List({ id: "dia", spacing: 0 }, Header({ height: 32, padding: { trailing: 36 } }, t(head, 17, "semibold", { ...LEFT, minScale: 0.8 })), all.map(e => row(e, h, true))) : empty(); };
    const stats = () => HStack({ align: "top", spacing: 16, ...LEFT, height: 56 },
      hero("Pendências", String(pend), 28, { ...LEFT }), hero("Eventos", String(evs), 28, { ...LEFT }),
      hero("Automações", runWord, 28, { ...LEFT, color: fails ? BAD : ink, accentable: false }));
    const strip = () => HStack({ spacing: 8, ...LEFT, height: 44 }, [0, 1, 2, 3].map(i => { const d = today + i, n = rows.filter(e => day(e.a) === d).length;
      return VStack({ align: "leading", spacing: 2, ...LEFT }, second(i ? sayDay(d, ctx.locale, { weekday: "short" }) : "Hoje", 13), t(n === 1 ? "1 item" : n + " itens", 15, "semibold", { color: i ? gray : ink })); }));
    const again = round("arrow-clockwise", "Atualizar", "refresh", {}, { frameAlign: "trailing" });
    if (f === "small") { const all = [...rows, ...runRows];
      return ZStack({ ...base, align: "topLeading" }, all.length ? List({ id: "dia", spacing: 0 }, Header({ height: 32 }, t(pend + " pend.", 15, "semibold", LEFT)),
      all.map(e => VStack({ align: "leading", spacing: 4, height: ctx.height - 72, ...LEFT }, HStack({ spacing: 6 }, mark(e), second(e.k === "a" ? hm(e.a) : wd(e) + hm(e.a), 13, P)),
        t(e.title, 15, "semibold", { ...P, lineLimit: 3, ...LEFT }), Spacer({ minLength: 0 })))) : empty()); }
    if (f === "medium") return ZStack({ ...base, align: "topTrailing" }, list(2, 0, true), again);
    if (f === "extraWide") return HStack({ ...base, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 16, ...FULL }, stats(), strip(), Spacer({ minLength: 0 })),
      ZStack({ align: "topTrailing", ...FULL }, list(5, 0, true), again));
    const xl = f === "extraLarge";
    return VStack({ ...base, align: "leading", spacing: 16 }, stats(), xl ? strip() : null,
      ZStack({ align: "topTrailing", ...FULL }, list(xl ? 6 : 4, xl ? 56 + 44 + 32 : 56 + 16, true), again));
  },
};
function info(ctx) {
  const s = ctx.state, now = ctx.now, day = x => dayOf(x, ctx.timeZone), today = day(now), clock = formatOf(ctx.locale, { hour: "2-digit", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone });
  const items = s.items || [], rows = items.filter(e => (e.k === "r" ? day(e.a) >= today : e.b > now));
  return { day, today, rows, hm: x => clock.format(new Date(x)), pend: rows.filter(e => e.k === "r" && day(e.a) === today).length,
    evs: rows.filter(e => e.k === "e" && day(e.a) === today).length, fails: (s.runs || []).filter(r => !r.ok).length };
}
