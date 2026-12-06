// ms / en / zh strings for bot, PDF and aid reasons. Never LLM-generated.
// B2 owns aid/pdf/flag strings; B3 adds bot.* strings.
import type { Lang } from "./types";

type Entry = Record<Lang, string>;

const S = {
  // ---------- aid reasons (§9) ----------
  "aid.bwi.not_eligible": {
    ms: "Peniaga belum layak. Laporan anda sedia jika lanjutan diluluskan.",
    en: "Traders are not yet eligible. Your report is ready if the extension is approved.",
    zh: "商贩目前不符合资格。如延长方案获批，您的报告已准备就绪。",
  },
  "aid.kuskop_ef.likely": {
    ms: "Kerugian perniagaan direkodkan; dana ini pernah membantu PKS dan perniagaan tidak formal.",
    en: "Business losses recorded; this fund previously covered SMEs and informal businesses.",
    zh: "已记录营业损失；此基金曾援助中小企业及非正式商家。",
  },
  "aid.kuskop_ef.not_eligible": {
    ms: "Tiada kerugian direkodkan.",
    en: "No losses recorded.",
    zh: "未记录任何损失。",
  },
  "aid.financing.maybe": {
    ms: "Anda berdaftar SSM — mungkin layak untuk pembiayaan (pinjaman).",
    en: "You are SSM-registered — you may qualify for this financing (loan).",
    zh: "您已在SSM注册——可能符合此融资（贷款）资格。",
  },
  "aid.financing.not_eligible": {
    ms: "Memerlukan pendaftaran SSM.",
    en: "Requires SSM registration.",
    zh: "需要SSM注册。",
  },
  "aid.bank_relief.likely": {
    ms: "Anda ada pinjaman bank — tanya tentang moratorium atau penstrukturan semula.",
    en: "You have a bank loan — ask about a moratorium or restructuring.",
    zh: "您有银行贷款——可询问延期还款或重组。",
  },
  "aid.bank_relief.not_eligible": {
    ms: "Tiada pinjaman bank dilaporkan.",
    en: "No bank loan reported.",
    zh: "未报告银行贷款。",
  },
  "aid.insurance.likely": {
    ms: "Anda berinsurans — gunakan laporan ini untuk tuntutan jika polisi meliputi banjir.",
    en: "You are insured — use this report for a claim if your policy covers flood.",
    zh: "您有保险——若保单涵盖水灾，可用此报告索赔。",
  },
  "aid.insurance.not_eligible": {
    ms: "Tiada insurans dilaporkan.",
    en: "No insurance reported.",
    zh: "未报告保险。",
  },
  "aid.state_sel.maybe": {
    ms: "Perniagaan anda di Selangor; bantuan negeri sedang dipertimbangkan.",
    en: "Your business is in Selangor; state support is under consideration.",
    zh: "您的商铺位于雪兰莪；州政府援助正在考虑中。",
  },
  "aid.state_sel.not_eligible": {
    ms: "Hanya untuk peniaga di Selangor.",
    en: "Only for traders in Selangor.",
    zh: "仅限雪兰莪州商贩。",
  },
  "doc.proof_of_business": {
    ms: "Bukti perniagaan (gambar premis, invois pembekal, lesen majlis)",
    en: "Proof of business (premises photo, supplier invoices, council licence)",
    zh: "营业证明（店面照片、供应商发票、市议会执照）",
  },
  "doc.ssm": { ms: "Sijil SSM", en: "SSM certificate", zh: "SSM注册证书" },
  "doc.policy": { ms: "Salinan polisi insurans", en: "Copy of insurance policy", zh: "保单副本" },

  "eligibility.likely": { ms: "Berkemungkinan", en: "Likely", zh: "很可能" },
  "eligibility.maybe": { ms: "Mungkin", en: "Maybe", zh: "或许" },
  "eligibility.not_eligible": { ms: "Tidak layak", en: "Not eligible", zh: "不符合" },

  // ---------- flags (§10) — never say "fraud" ----------
  "flag.duplicate_media": {
    ms: "Media yang sama ada dalam laporan {other} — pegawai perlu semak",
    en: "Same media also appears in report {other} — officer to verify",
    zh: "相同媒体也出现在报告 {other} 中——需官员核实",
  },
  "flag.date_mismatch": {
    ms: "Tarikh gambar ({captured}) lebih awal daripada tarikh banjir ({flood})",
    en: "Photo date ({captured}) is earlier than the flood date ({flood})",
    zh: "照片日期（{captured}）早于水灾日期（{flood}）",
  },
  "flag.no_recorded_flood": {
    ms: "Tiada rekod banjir rasmi untuk daerah/tarikh ini — pegawai perlu semak",
    en: "No official flood record found for this district/date — officer to verify",
    zh: "此地区/日期无官方水灾记录——需官员核实",
  },
  "flag.unverified_capture": {
    ms: "{n} daripada {total} gambar/video tiada masa/lokasi rakaman yang sepadan — pegawai perlu semak",
    en: "{n} of {total} photos/videos lack a matching capture time/location — officer to verify",
    zh: "{total} 个照片/视频中有 {n} 个缺少相符的拍摄时间/地点——需官员核实",
  },
  "flag.low_confidence": {
    ms: "Kebanyakan anggaran berkeyakinan rendah",
    en: "Most estimates are low confidence",
    zh: "大部分估算置信度低",
  },

  // ---------- general / PDF ----------
  "app.name": { ms: "PulihKedai", en: "PulihKedai", zh: "PulihKedai" },
  "pdf.title": { ms: "Laporan Kerugian Banjir", en: "Flood Loss Report", zh: "水灾损失报告" },
  "pdf.footer": {
    ms: "Nilai draf disahkan oleh pemilik. Bukan penilaian rasmi.",
    en: "Draft values confirmed by owner. Not an official assessment.",
    zh: "草拟金额经业主确认。非官方评估。",
  },
  "pdf.simulated": {
    ms: "Analisis simulasi (tiada AI digunakan)",
    en: "Simulated analysis (no AI used)",
    zh: "模拟分析（未使用AI）",
  },
  "label.total": { ms: "Jumlah kerugian", en: "Total loss", zh: "损失总额" },
  "label.items": { ms: "Senarai kerosakan", en: "Damaged items", zh: "损坏物品" },
  "label.aid": { ms: "Bantuan yang mungkin", en: "Possible aid", zh: "可能的援助" },
  "label.flags": { ms: "Untuk semakan pegawai", en: "For officer review", zh: "供官员审核" },
  "label.evidence": { ms: "Bukti", en: "Evidence", zh: "证据" },
  "label.provenance": {
    ms: "{verified} daripada {total} gambar/video disahkan (masa + lokasi rakaman)",
    en: "{verified} of {total} photos/videos verified (capture time + location)",
    zh: "{total} 个照片/视频中 {verified} 个已验证（拍摄时间 + 地点）",
  },
  "trust.verified": { ms: "Disahkan", en: "Verified", zh: "已验证" },
  "trust.partial": { ms: "Separa", en: "Partial", zh: "部分" },
  "trust.unverified": { ms: "Tidak disahkan", en: "Unverified", zh: "未验证" },
  "label.waterLevel": { ms: "Paras air", en: "Water level", zh: "水位" },
  "label.missingDocs": { ms: "Dokumen diperlukan", en: "Documents needed", zh: "所需文件" },
  "label.status": { ms: "Status", en: "Status", zh: "状态" },
  "label.source": { ms: "Sumber", en: "Source", zh: "来源" },
  "label.frame": { ms: "Bingkai", en: "Frame", zh: "帧" },

  // ---------- bot (B3 extends) ----------
  "bot.welcome": {
    ms: "Selamat datang ke PulihKedai 🌧️ Kami bantu sediakan laporan kerugian banjir untuk kedai anda. Pilih bahasa:",
    en: "Welcome to PulihKedai 🌧️ We help you prepare a flood loss report for your shop. Choose a language:",
    zh: "欢迎使用 PulihKedai 🌧️ 我们帮您准备店铺的水灾损失报告。请选择语言：",
  },
  "bot.consent": {
    ms: "Kami akan kumpul nama, lokasi, gambar/video dan nota suara anda untuk sediakan laporan. Nilai RM adalah draf — anda sahkan. Tiada apa masuk ke daftar negeri tanpa kebenaran anda. Setuju?",
    en: "We'll collect your name, location, photos/video and voice note to prepare a report. RM values are drafts — you confirm them. Nothing goes to the state register without your OK. Agree?",
    zh: "我们将收集您的姓名、位置、照片/视频和语音来准备报告。金额为草稿，由您确认。未经您同意，不会提交至州政府登记册。同意吗？",
  },
  "bot.yes": { ms: "Setuju", en: "Agree", zh: "同意" },
  "bot.no": { ms: "Tidak", en: "No", zh: "不同意" },
  "bot.declined": {
    ms: "Baik, tiada data disimpan. Taip /start bila-bila masa.",
    en: "OK, nothing saved. Type /start any time.",
    zh: "好的，未保存任何资料。随时输入 /start。",
  },
  "bot.askName": {
    ms: "Nama anda dan nama kedai? (cth: Mei, Kedai Runcit Mei)",
    en: "Your name and shop name? (e.g. Mei, Mei Grocery)",
    zh: "您的姓名和店名？（例：Mei，Mei杂货店）",
  },
  "bot.askBusiness": { ms: "Jenis perniagaan?", en: "Type of business?", zh: "生意类型？" },
  "bot.askLocation": {
    ms: "Kongsi lokasi 📍 atau taip daerah, negeri (cth: Kuala Selangor, Selangor)",
    en: "Share location 📍 or type district, state (e.g. Kuala Selangor, Selangor)",
    zh: "分享位置 📍 或输入地区, 州（例：Kuala Selangor, Selangor）",
  },
  "bot.askDistrict": {
    ms: "Terima kasih 📍 Sila taip juga daerah, negeri (cth: Kuala Selangor, Selangor)",
    en: "Thanks 📍 Please also type district, state (e.g. Kuala Selangor, Selangor)",
    zh: "谢谢 📍 请再输入地区, 州（例：Kuala Selangor, Selangor）",
  },
  "bot.badDate": {
    ms: "Format tarikh tidak sah. Guna YYYY-MM-DD.",
    en: "Invalid date. Use YYYY-MM-DD.",
    zh: "日期格式无效。请使用 YYYY-MM-DD。",
  },
  "bot.ask.hasSsm": { ms: "Berdaftar dengan SSM?", en: "Registered with SSM?", zh: "是否已在SSM注册？" },
  "bot.ask.insured": { ms: "Ada insurans perniagaan?", en: "Have business insurance?", zh: "有商业保险吗？" },
  "bot.ask.hasLoan": { ms: "Ada pinjaman bank?", en: "Have a bank loan?", zh: "有银行贷款吗？" },
  "bot.ask.salesDropped": { ms: "Jualan menurun selepas banjir?", en: "Sales dropped after the flood?", zh: "水灾后营业额下降吗？" },
  "bot.ya": { ms: "Ya", en: "Yes", zh: "是" },
  "bot.tidak": { ms: "Tidak", en: "No", zh: "否" },
  "bot.askFloodDate": {
    ms: "Bila banjir berlaku? Atau taip tarikh (YYYY-MM-DD)",
    en: "When did the flood happen? Or type a date (YYYY-MM-DD)",
    zh: "水灾何时发生？或输入日期（YYYY-MM-DD）",
  },
  "bot.today": { ms: "Hari ini", en: "Today", zh: "今天" },
  "bot.yesterday": { ms: "Semalam", en: "Yesterday", zh: "昨天" },
  "bot.daysAgo": { ms: "2–3 hari lepas", en: "2–3 days ago", zh: "2–3天前" },
  "bot.askMedia": {
    ms: "Hantar gambar atau video pendek kerosakan (maks 8 gambar / 30 saat), kemudian nota suara menerangkan kerosakan. Tekan Selesai.\n\n📎 Hantar sebagai FAIL (📎 → Fail), bukan Gambar, supaya masa dan lokasi rakaman disimpan. Gambar dengan masa + lokasi ditanda ✅ Disahkan.",
    en: "Send photos or a short video of the damage (max 8 photos / 30 s), then a voice note describing the damage. Tap Done.\n\n📎 Send them as a FILE (📎 → File), not as Photo, so the capture time and location are kept. Photos with time + location are marked ✅ Verified.",
    zh: "请发送损坏的照片或短视频（最多8张/30秒），然后发送语音描述损坏情况。完成后点击「完成」。\n\n📎 请以「文件」形式发送（📎 → 文件），不要以「照片」发送，以保留拍摄时间和地点。带有时间和地点的照片会标记为 ✅ 已验证。",
  },
  "bot.done": { ms: "Selesai", en: "Done", zh: "完成" },
  "bot.received": { ms: "Diterima {n} fail ✅", en: "Received {n} file(s) ✅", zh: "已收到 {n} 个文件 ✅" },
  "bot.needMedia": {
    ms: "Sila hantar sekurang-kurangnya satu gambar, video atau nota suara.",
    en: "Please send at least one photo, video or voice note.",
    zh: "请至少发送一张照片、视频或语音。",
  },
  "bot.analysing": { ms: "Menganalisis… ⏳ (~20 saat)", en: "Analysing… ⏳ (~20 s)", zh: "分析中… ⏳（约20秒）" },
  "bot.simulated": {
    ms: "⚠️ Analisis simulasi — AI tidak digunakan",
    en: "⚠️ Simulated analysis — AI was not used",
    zh: "⚠️ 模拟分析——未使用AI",
  },
  "bot.reviewHelp": {
    ms: "Tukar harga: balas `3 250`. Buang: `-3`.",
    en: "Change price: reply `3 250`. Remove: `-3`.",
    zh: "修改价格：回复 `3 250`。删除：`-3`。",
  },
  "bot.confirmAll": { ms: "✅ Sahkan semua", en: "✅ Confirm all", zh: "✅ 全部确认" },
  "bot.askRegister": {
    ms: "Tambah laporan anda ke daftar disahkan supaya negeri boleh hubungi anda tentang bantuan?",
    en: "Add your report to the verified register so the state can contact you about aid?",
    zh: "将您的报告加入核实登记册，以便州政府就援助联系您？",
  },
  "bot.notNow": { ms: "Bukan sekarang", en: "Not now", zh: "暂不" },
  "bot.finished": {
    ms: "Laporan {id} siap 📄 {url}\nTaip /new untuk laporan lain.",
    en: "Report {id} ready 📄 {url}\nType /new for another report.",
    zh: "报告 {id} 已完成 📄 {url}\n输入 /new 创建新报告。",
  },
  "bot.sealed": { ms: "Bukti dimeterai ✅", en: "Evidence sealed ✅", zh: "证据已封存 ✅" },
  "bot.error": {
    ms: "Maaf, ada masalah. Cuba lagi atau taip /reset.",
    en: "Sorry, something went wrong. Try again or type /reset.",
    zh: "抱歉，出现问题。请重试或输入 /reset。",
  },
} satisfies Record<string, Entry>;

export type StringKey = keyof typeof S;

export function t(lang: Lang, key: StringKey, vars?: Record<string, string | number>): string {
  let s: string = S[key][lang] ?? S[key].en;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export const BUSINESS_LABELS: Record<string, Entry> = {
  runcit: { ms: "Kedai runcit", en: "Grocery shop", zh: "杂货店" },
  hawker: { ms: "Penjaja", en: "Hawker", zh: "小贩" },
  workshop: { ms: "Bengkel", en: "Workshop", zh: "修车厂" },
  salon: { ms: "Salun", en: "Salon", zh: "美发院" },
  other: { ms: "Lain-lain", en: "Other", zh: "其他" },
};

export function formatRm(n: number): string {
  return "RM" + Math.round(n).toLocaleString("en-MY");
}
