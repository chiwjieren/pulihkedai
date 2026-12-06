// Browser-side ms / en / zh strings for the web UI (BUILD-SPEC §12, S5).
// Deliberately separate from src/core/i18n.ts: core runtime code must never be imported into "use client" files.
// Aid reasons, flag details and the PDF come from the server already localised — only UI chrome lives here.
import type { Lang } from "@/core/types";

type Entry = Record<Lang, string>;

const S = {
  // ---- wizard chrome ----
  "wiz.title": { ms: "Laporan baru", en: "New report", zh: "新报告" },
  "wiz.step": { ms: "Langkah {n} / {total}", en: "Step {n} of {total}", zh: "第 {n} / {total} 步" },
  "wiz.back": { ms: "Kembali", en: "Back", zh: "返回" },
  "wiz.next": { ms: "Seterusnya", en: "Next", zh: "下一步" },
  "wiz.retry": { ms: "Cuba lagi", en: "Try again", zh: "重试" },
  "step.language": { ms: "Bahasa", en: "Language", zh: "语言" },
  "step.consent": { ms: "Kebenaran", en: "Consent", zh: "同意" },
  "step.profile": { ms: "Butiran", en: "Details", zh: "资料" },
  "step.media": { ms: "Bukti", en: "Evidence", zh: "证据" },
  "step.review": { ms: "Semak", en: "Review", zh: "核对" },
  "step.aid": { ms: "Bantuan", en: "Aid", zh: "援助" },
  "step.done": { ms: "Siap", en: "Done", zh: "完成" },

  // ---- language ----
  "lang.heading": { ms: "Pilih bahasa", en: "Choose your language", zh: "请选择语言" },
  "lang.sub": {
    ms: "Laporan dan PDF akan ditulis dalam bahasa ini.",
    en: "Your report and PDF will be written in this language.",
    zh: "报告和 PDF 将使用此语言。",
  },

  // ---- consent ----
  "consent.heading": { ms: "Sebelum bermula", en: "Before we start", zh: "开始之前" },
  "consent.body": {
    ms: "Kami akan kumpul nama, lokasi, gambar/video dan nota suara anda untuk sediakan laporan. Nilai RM adalah draf — anda sahkan. Tiada apa masuk ke daftar negeri tanpa kebenaran anda. Setuju?",
    en: "We'll collect your name, location, photos/video and voice note to prepare a report. RM values are drafts — you confirm them. Nothing goes to the state register without your OK. Agree?",
    zh: "我们将收集您的姓名、位置、照片/视频和语音来准备报告。金额为草稿，由您确认。未经您同意，不会提交至州政府登记册。同意吗？",
  },
  "consent.agree": { ms: "Setuju, teruskan", en: "Agree and continue", zh: "同意并继续" },
  "consent.decline": { ms: "Tidak", en: "No thanks", zh: "不同意" },
  "consent.declined": {
    ms: "Baik, tiada data disimpan. Anda boleh mula semula bila-bila masa.",
    en: "OK, nothing was saved. You can start again any time.",
    zh: "好的，未保存任何资料。您可以随时重新开始。",
  },
  "consent.restart": { ms: "Mula semula", en: "Start again", zh: "重新开始" },

  // ---- profile ----
  "profile.heading": { ms: "Tentang kedai anda", en: "About your shop", zh: "关于您的店铺" },
  "profile.traderName": { ms: "Nama anda", en: "Your name", zh: "您的姓名" },
  "profile.businessName": { ms: "Nama kedai", en: "Shop name", zh: "店名" },
  "profile.phone": { ms: "No. telefon (pilihan)", en: "Phone (optional)", zh: "电话（选填）" },
  "profile.businessType": { ms: "Jenis perniagaan", en: "Type of business", zh: "生意类型" },
  "profile.state": { ms: "Negeri", en: "State", zh: "州" },
  "profile.district": { ms: "Daerah", en: "District", zh: "地区" },
  "profile.districtHint": { ms: "cth: Kuala Selangor", en: "e.g. Kuala Selangor", zh: "例：Kuala Selangor" },
  "profile.useLocation": { ms: "Guna lokasi saya", en: "Use my location", zh: "使用我的位置" },
  "profile.locationOk": { ms: "Lokasi disimpan 📍", en: "Location saved 📍", zh: "位置已保存 📍" },
  "profile.locationFail": {
    ms: "Tidak dapat ambil lokasi. Taip daerah sahaja.",
    en: "Couldn't get your location. Just type the district.",
    zh: "无法获取位置，请直接输入地区。",
  },
  "profile.hasSsm": { ms: "Berdaftar dengan SSM", en: "Registered with SSM", zh: "已在 SSM 注册" },
  "profile.insured": { ms: "Ada insurans perniagaan", en: "Have business insurance", zh: "有商业保险" },
  "profile.hasLoan": { ms: "Ada pinjaman bank", en: "Have a bank loan", zh: "有银行贷款" },
  "profile.salesDropped": { ms: "Jualan menurun selepas banjir", en: "Sales dropped after the flood", zh: "水灾后营业额下降" },
  "profile.floodDate": { ms: "Tarikh banjir", en: "Flood date", zh: "水灾日期" },
  "profile.today": { ms: "Hari ini", en: "Today", zh: "今天" },
  "profile.yesterday": { ms: "Semalam", en: "Yesterday", zh: "昨天" },
  "profile.daysAgo": { ms: "2 hari lepas", en: "2 days ago", zh: "2天前" },
  "profile.required": { ms: "Sila isi ruangan bertanda *.", en: "Please fill in the fields marked *.", zh: "请填写带 * 的栏目。" },
  "profile.saveFail": { ms: "Tidak dapat simpan butiran.", en: "Couldn't save your details.", zh: "无法保存资料。" },

  // ---- media ----
  "media.heading": { ms: "Hantar bukti", en: "Add your evidence", zh: "上传证据" },
  "media.sub": {
    ms: "Tekan Ambil gambar sekarang di kedai (benarkan lokasi) untuk gambar Disahkan, atau tambah gambar lama dari galeri. Kemudian tambah nota suara. Tangkapan skrin dan muat turun tidak disahkan. Maks 20 MB setiap fail.",
    en: "Tap Take photo now at the shop (allow location) for Verified photos, or add older photos from your gallery. Then add a voice note. Screenshots and downloads are not verified. Max 20 MB each.",
    zh: "在店里点击「立即拍照」（允许定位）即可获得「已验证」照片，也可从相册添加旧照片。然后添加语音。截图和下载的图片不会被验证。每个文件最大 20 MB。",
  },
  "media.photos": { ms: "Dari galeri", en: "From gallery", zh: "从相册选择" },
  "media.takeNow": { ms: "Ambil gambar sekarang", en: "Take photo now", zh: "立即拍照" },
  "media.noFix": {
    ms: "Lokasi tidak tersedia. Gambar akan dinilai daripada data rakamannya sendiri.",
    en: "Location unavailable. The photo will be graded from its own capture data.",
    zh: "无法获取位置。照片将根据其自身的拍摄数据评估。",
  },
  "media.video": { ms: "Tambah video", en: "Add video", zh: "添加视频" },
  "media.voice": { ms: "Muat naik nota suara", en: "Upload voice note", zh: "上传语音" },
  "media.record": { ms: "Rakam nota suara", en: "Record voice note", zh: "录制语音" },
  "media.stop": { ms: "Berhenti rakam", en: "Stop recording", zh: "停止录音" },
  "media.recording": { ms: "Merakam… {s}s", en: "Recording… {s}s", zh: "录音中… {s}秒" },
  "media.micDenied": {
    ms: "Mikrofon tidak dapat diakses. Anda boleh muat naik fail suara.",
    en: "Microphone not available. You can upload an audio file instead.",
    zh: "无法使用麦克风，可改为上传音频文件。",
  },
  "media.description": { ms: "Keterangan (pilihan)", en: "Description (optional)", zh: "说明（选填）" },
  "media.descriptionHint": {
    ms: "cth: Air naik paras lutut, beras dan peti sejuk rosak",
    en: "e.g. Water knee-high, rice and fridge ruined",
    zh: "例：水深及膝，米和冰箱损坏",
  },
  "media.uploading": { ms: "Memuat naik…", en: "Uploading…", zh: "上传中…" },
  "media.uploaded": { ms: "Dimuat naik", en: "Uploaded", zh: "已上传" },
  "media.failed": { ms: "Gagal", en: "Failed", zh: "失败" },
  "media.tooBig": { ms: "{name} melebihi 20 MB.", en: "{name} is over 20 MB.", zh: "{name} 超过 20 MB。" },
  "media.tooMany": { ms: "Maksimum 10 fail setiap laporan.", en: "Maximum 10 files per report.", zh: "每份报告最多 10 个文件。" },
  "media.need": {
    ms: "Sila muat naik sekurang-kurangnya satu gambar, video atau nota suara.",
    en: "Please add at least one photo, video or voice note.",
    zh: "请至少上传一张照片、视频或语音。",
  },
  "media.wait": { ms: "Tunggu muat naik selesai.", en: "Wait for uploads to finish.", zh: "请等待上传完成。" },
  "media.analyse": { ms: "Analisis bukti", en: "Analyse evidence", zh: "分析证据" },
  "media.kind.photo": { ms: "Gambar", en: "Photo", zh: "照片" },
  "media.kind.video": { ms: "Video", en: "Video", zh: "视频" },
  "media.kind.voice": { ms: "Suara", en: "Voice", zh: "语音" },

  // ---- analysing ----
  "analysing.heading": { ms: "Sedang menganalisis…", en: "Analysing…", zh: "分析中…" },
  "analysing.sub": {
    ms: "Biasanya 20–60 saat. Jangan tutup halaman ini.",
    en: "Usually 20–60 seconds. Please keep this page open.",
    zh: "通常需要 20–60 秒，请勿关闭此页面。",
  },
  "analysing.s1": { ms: "Menyediakan bingkai & rakaman", en: "Preparing frames and audio", zh: "准备画面和音频" },
  "analysing.s2": { ms: "Membaca bukti", en: "Reading the evidence", zh: "读取证据" },
  "analysing.s3": { ms: "Menyusun senarai kerosakan", en: "Building the item list", zh: "整理损坏清单" },
  "analysing.s4": { ms: "Menyemak bantuan", en: "Checking aid schemes", zh: "核对援助项目" },
  "analysing.fail": { ms: "Analisis gagal", en: "Analysis failed", zh: "分析失败" },
  "badge.simulated": { ms: "Analisis simulasi", en: "Simulated analysis", zh: "模拟分析" },
  "badge.simulatedNote": {
    ms: "AI tidak digunakan untuk laporan ini. Senarai ini berdasarkan kata kunci dan jenis perniagaan — semak setiap baris dengan teliti.",
    en: "AI was not used for this report. The list comes from keywords and your business type — check every line carefully.",
    zh: "此报告未使用 AI。清单依据关键词和生意类型生成——请仔细核对每一行。",
  },

  // ---- review ----
  "review.heading": { ms: "Semak senarai kerosakan", en: "Review the damage list", zh: "核对损坏清单" },
  "review.sub": {
    ms: "Nilai RM ialah anggaran draf. Betulkan harga dan kuantiti, buang yang salah, kemudian sahkan.",
    en: "RM values are draft estimates. Fix prices and quantities, remove what's wrong, then confirm.",
    zh: "金额为草稿估算。请修改单价和数量，删除不对的项目，然后确认。",
  },
  "review.item": { ms: "Barang", en: "Item", zh: "物品" },
  "review.qty": { ms: "Kuantiti", en: "Qty", zh: "数量" },
  "review.unitRm": { ms: "Harga seunit (RM)", en: "Unit price (RM)", zh: "单价 (RM)" },
  "review.value": { ms: "Nilai", en: "Value", zh: "金额" },
  "review.frames": { ms: "Bingkai", en: "Frames", zh: "画面" },
  "review.frame": { ms: "Bingkai", en: "Frame", zh: "帧" },
  "review.remove": { ms: "Buang", en: "Remove", zh: "删除" },
  "review.confirmAll": { ms: "Sahkan semua", en: "Confirm all", zh: "全部确认" },
  "review.confirmed": { ms: "Disahkan", en: "Confirmed", zh: "已确认" },
  "review.estimate": { ms: "Anggaran", en: "Estimate", zh: "估算" },
  "review.empty": {
    ms: "Tiada barang dalam senarai. Kembali dan tambah bukti atau keterangan.",
    en: "No items in the list. Go back and add evidence or a description.",
    zh: "清单为空。请返回补充证据或说明。",
  },
  "review.saving": { ms: "Menyimpan…", en: "Saving…", zh: "保存中…" },
  "review.saved": { ms: "Disimpan", en: "Saved", zh: "已保存" },
  "review.saveFail": { ms: "Tidak dapat simpan perubahan.", en: "Couldn't save your change.", zh: "无法保存修改。" },
  "review.salvage": { ms: "boleh diselamatkan (30%)", en: "salvageable (30%)", zh: "可抢救 (30%)" },
  "review.mentioned": { ms: "disebut dalam suara/teks", en: "mentioned in voice/text", zh: "语音/文字中提到" },
  "review.water": { ms: "Paras air", en: "Water level", zh: "水位" },
  "review.total": { ms: "Jumlah kerugian", en: "Total loss", zh: "损失总额" },
  "review.continue": { ms: "Lihat bantuan", en: "See aid options", zh: "查看援助" },
  "cond.destroyed": { ms: "musnah", en: "destroyed", zh: "报废" },
  "cond.damaged": { ms: "rosak", en: "damaged", zh: "受损" },
  "cond.salvageable": { ms: "boleh diselamatkan", en: "salvageable", zh: "可抢救" },
  "conf.low": { ms: "keyakinan rendah", en: "low confidence", zh: "置信度低" },
  "conf.medium": { ms: "keyakinan sederhana", en: "medium confidence", zh: "置信度中" },
  "conf.high": { ms: "keyakinan tinggi", en: "high confidence", zh: "置信度高" },

  // ---- aid ----
  "aid.heading": { ms: "Bantuan yang mungkin", en: "Aid you may qualify for", zh: "您可能符合的援助" },
  "aid.sub": {
    ms: "Dipadankan dengan peraturan yang disemak tangan — bukan oleh AI. Ini petunjuk sahaja; sahkan dengan agensi.",
    en: "Matched with hand-checked rules — not by AI. This is a guide only; confirm with the agency.",
    zh: "依据人工核对的规则匹配——并非由 AI 判断。仅供参考，请向机构确认。",
  },
  "aid.status": { ms: "Status", en: "Status", zh: "状态" },
  "aid.estimate": { ms: "Anggaran jumlah", en: "Estimated amount", zh: "估算金额" },
  "aid.docs": { ms: "Dokumen diperlukan", en: "Documents needed", zh: "所需文件" },
  "aid.source": { ms: "Sumber", en: "Source", zh: "来源" },
  "aid.openSource": { ms: "Buka sumber", en: "Open source", zh: "打开来源" },
  "aid.continue": { ms: "Teruskan", en: "Continue", zh: "继续" },
  "elig.likely": { ms: "Berkemungkinan", en: "Likely", zh: "很可能" },
  "elig.maybe": { ms: "Mungkin", en: "Maybe", zh: "或许" },
  "elig.not_eligible": { ms: "Tidak layak", en: "Not eligible", zh: "不符合" },

  // ---- register ----
  "reg.heading": { ms: "Daftar disahkan", en: "Verified register", zh: "核实登记册" },
  "reg.body": {
    ms: "Tambah laporan anda ke daftar disahkan supaya pegawai negeri boleh melihatnya dan menghubungi anda tentang bantuan?",
    en: "Add your report to the verified register so state officers can see it and contact you about aid?",
    zh: "将您的报告加入核实登记册，以便州政府官员查看并就援助联系您？",
  },
  "reg.consent": {
    ms: "Saya bersetuju laporan ini, termasuk butiran dan bukti saya, dikongsi dengan pegawai negeri.",
    en: "I agree to share this report, including my details and evidence, with state officers.",
    zh: "我同意将此报告（含个人资料和证据）分享给州政府官员。",
  },
  "reg.yes": { ms: "Daftar sekarang", en: "Add to register", zh: "加入登记册" },
  "reg.no": { ms: "Bukan sekarang", en: "Not now", zh: "暂不" },
  "reg.fail": { ms: "Pendaftaran gagal.", en: "Registration failed.", zh: "登记失败。" },

  // ---- done ----
  "done.heading": { ms: "Laporan siap", en: "Your report is ready", zh: "报告已完成" },
  "done.registered": {
    ms: "Laporan anda telah ditambah ke daftar disahkan.",
    en: "Your report has been added to the verified register.",
    zh: "您的报告已加入核实登记册。",
  },
  "done.notRegistered": {
    ms: "Laporan anda disimpan tetapi tidak didaftarkan. Tiada apa dikongsi dengan pegawai.",
    en: "Your report is saved but not registered. Nothing was shared with officers.",
    zh: "报告已保存，但未登记，未与官员分享任何内容。",
  },
  "done.sealed": { ms: "Bukti dimeterai ✅", en: "Evidence sealed ✅", zh: "证据已封存 ✅" },
  "done.pdf": { ms: "Muat turun PDF", en: "Download PDF", zh: "下载 PDF" },
  "done.view": { ms: "Buka halaman laporan", en: "Open report page", zh: "打开报告页面" },
  "done.copy": { ms: "Salin pautan", en: "Copy link", zh: "复制链接" },
  "done.copied": { ms: "Pautan disalin", en: "Link copied", zh: "链接已复制" },
  "done.another": { ms: "Laporan lain", en: "Start another", zh: "再建一份" },
  "done.id": { ms: "ID laporan", en: "Report ID", zh: "报告编号" },

  // ---- report page ----
  "rep.title": { ms: "Laporan Kerugian Banjir", en: "Flood Loss Report", zh: "水灾损失报告" },
  "rep.floodDate": { ms: "Tarikh banjir", en: "Flood date", zh: "水灾日期" },
  "rep.created": { ms: "Dicipta", en: "Created", zh: "创建于" },
  "rep.summary": { ms: "Ringkasan", en: "Summary", zh: "摘要" },
  "rep.items": { ms: "Senarai kerosakan", en: "Damaged items", zh: "损坏物品" },
  "rep.noItems": { ms: "Tiada barang dalam laporan ini.", en: "No items in this report.", zh: "此报告没有物品。" },
  "rep.flags": { ms: "Untuk semakan pegawai", en: "For officer review", zh: "供官员审核" },
  "rep.evidence": { ms: "Bukti", en: "Evidence", zh: "证据" },
  "rep.ev.file": { ms: "Fail", en: "File", zh: "文件" },
  "rep.ev.type": { ms: "Jenis", en: "Type", zh: "类型" },
  "rep.ev.size": { ms: "Saiz", en: "Size", zh: "大小" },
  "rep.ev.captured": { ms: "Dirakam", en: "Captured", zh: "拍摄时间" },
  "rep.ev.received": { ms: "Diterima", en: "Received", zh: "接收时间" },
  "rep.ev.hash": { ms: "SHA-256", en: "SHA-256", zh: "SHA-256" },
  "rep.ev.unknown": { ms: "tiada", en: "n/a", zh: "无" },
  "rep.ev.trust": { ms: "Pengesahan", en: "Provenance", zh: "来源验证" },
  "rep.ev.location": { ms: "Lokasi", en: "Location", zh: "地点" },
  "rep.ev.summary": {
    ms: "{verified} daripada {total} gambar/video disahkan dengan masa + lokasi rakaman",
    en: "{verified} of {total} photos/videos verified by capture time + location",
    zh: "{total} 个照片/视频中 {verified} 个已通过拍摄时间 + 地点验证",
  },
  "rep.ev.km": { ms: "{km} km dari kedai", en: "{km} km from shop", zh: "距店铺 {km} 公里" },
  "trust.verified": { ms: "Disahkan", en: "Verified", zh: "已验证" },
  "trust.partial": { ms: "Separa", en: "Partial", zh: "部分" },
  "trust.unverified": { ms: "Tidak disahkan", en: "Unverified", zh: "未验证" },
  "trust.src.site": { ms: "dihantar di lokasi", en: "sent on site", zh: "现场发送" },
  "trust.src.camera": { ms: "kamera dalam aplikasi", en: "in-app camera", zh: "应用内拍摄" },
  "trust.why.no_time": { ms: "tiada masa rakaman", en: "no capture time", zh: "无拍摄时间" },
  "trust.why.no_gps": { ms: "tiada lokasi GPS", en: "no GPS location", zh: "无GPS地点" },
  "trust.why.before_flood": { ms: "dirakam sebelum banjir", en: "taken before the flood", zh: "拍摄于水灾之前" },
  "trust.why.future_time": { ms: "masa rakaman selepas dihantar", en: "capture time after upload", zh: "拍摄时间晚于上传" },
  "trust.why.far_from_shop": { ms: "jauh dari lokasi kedai", en: "far from the shop location", zh: "距店铺位置较远" },
  "rep.frames": { ms: "Bingkai dianalisis", en: "Frames analysed", zh: "已分析画面" },
  "rep.verify": { ms: "Sahkan bukti", en: "Verify evidence", zh: "验证证据" },
  "rep.verifying": { ms: "Menyemak…", en: "Checking…", zh: "验证中…" },
  "rep.sealed": { ms: "Bukti dimeterai pada {at}", en: "Evidence sealed on {at}", zh: "证据封存于 {at}" },
  "rep.verifyOk": { ms: "tidak berubah ✅", en: "unchanged ✅", zh: "未被更改 ✅" },
  "rep.verifyBad": {
    ms: "Bukti telah berubah sejak dimeterai ❌",
    en: "Evidence has changed since it was sealed ❌",
    zh: "证据在封存后已被更改 ❌",
  },
  "rep.verifyFail": { ms: "Tidak dapat menyemak bukti.", en: "Couldn't verify the evidence.", zh: "无法验证证据。" },
  "rep.notFound": { ms: "Laporan tidak dijumpai.", en: "Report not found.", zh: "找不到报告。" },
  "rep.loadFail": { ms: "Tidak dapat memuatkan laporan.", en: "Couldn't load the report.", zh: "无法加载报告。" },
  "nav.back": { ms: "Kembali", en: "Back", zh: "返回" },
  "nav.home": { ms: "Utama", en: "Home", zh: "首页" },
  "rep.home": { ms: "Ke halaman utama", en: "Back to home", zh: "返回首页" },
  "status.draft": { ms: "Draf", en: "Draft", zh: "草稿" },
  "status.analysed": { ms: "Dianalisis", en: "Analysed", zh: "已分析" },
  "status.confirmed": { ms: "Disahkan pemilik", en: "Confirmed by owner", zh: "业主已确认" },
  "status.registered": { ms: "Didaftarkan", en: "Registered", zh: "已登记" },

  // ---- landing ----
  "home.tag": { ms: "PulihKedai", en: "PulihKedai", zh: "PulihKedai" },
  "home.title": {
    ms: "Laporan kerugian banjir untuk peniaga kecil, dalam 5 minit.",
    en: "Flood loss reports for small traders, in 5 minutes.",
    zh: "为小商家准备水灾损失报告，只需 5 分钟。",
  },
  "home.intro": {
    ms: "Terjejas banjir? Hantar gambar, video pendek dan nota suara. Dapatkan laporan kerugian berjujukan dengan bukti, dan senarai bantuan yang mungkin anda layak.",
    en: "Flood-hit trader? Send photos, a short video and a voice note. Get an itemised, evidenced loss report and a list of aid schemes you may qualify for.",
    zh: "店铺受水灾影响？发送照片、短视频和语音，即可获得附证据的损失清单，以及您可能符合的援助项目。",
  },
  "home.start": { ms: "Mula laporan", en: "Start a report", zh: "开始报告" },
  "home.officer": { ms: "Pegawai", en: "Officer", zh: "官员入口" },
  "home.telegram": {
    ms: "Juga di Telegram — cari bot PulihKedai dan taip /start.",
    en: "Also on Telegram — find the PulihKedai bot and type /start.",
    zh: "也可在 Telegram 使用——搜索 PulihKedai 机器人并输入 /start。",
  },
  "home.s1.t": { ms: "Hantar bukti", en: "Send evidence", zh: "发送证据" },
  "home.s1.b": {
    ms: "Gambar, video pendek dan nota suara — BM, English atau 中文.",
    en: "Photos, a short video and a voice note — in BM, English or 中文.",
    zh: "照片、短视频和语音——可用马来文、英文或中文。",
  },
  "home.s2.t": { ms: "Laporan berjujukan", en: "Itemised report", zh: "逐项损失报告" },
  "home.s2.b": {
    ms: "Senarai kerosakan dengan nombor bingkai. Anda sahkan setiap harga.",
    en: "A damage list with frame numbers. You confirm every price.",
    zh: "附画面编号的损坏清单，每个价格由您确认。",
  },
  "home.s3.t": { ms: "Padanan bantuan", en: "Aid matching", zh: "援助匹配" },
  "home.s3.b": {
    ms: "Peraturan disemak tangan, dengan status dan sumber setiap skim.",
    en: "Hand-checked rules, with each scheme's status and source.",
    zh: "依据人工核对的规则，并附每项援助的状态和来源。",
  },
  "home.s4.t": { ms: "Daftar disahkan", en: "Verified register", zh: "核实登记册" },
  "home.s4.b": {
    ms: "Dengan kebenaran anda, pegawai negeri boleh lihat dan hubungi anda.",
    en: "With your consent, state officers can see your report and contact you.",
    zh: "经您同意，州政府官员可查看并联系您。",
  },
  "home.disclaimer": {
    ms: "Nilai RM adalah draf yang disahkan oleh pemilik. Kelayakan bantuan adalah petunjuk sahaja — sahkan dengan agensi. Bukan penilaian rasmi.",
    en: "RM values are owner-confirmed drafts. Aid eligibility is a guide only — confirm with the agency. Not an official assessment.",
    zh: "金额为业主确认的草稿。援助资格仅供参考，请向机构确认。非官方评估。",
  },

  // ---- officer ----
  "off.title": { ms: "Papan pemuka pegawai", en: "Officer dashboard", zh: "官员仪表板" },
  "off.gateSub": {
    ms: "Masukkan kod laluan pegawai untuk melihat daftar disahkan.",
    en: "Enter the officer passcode to view the verified register.",
    zh: "请输入官员通行码以查看核实登记册。",
  },
  "off.passcode": { ms: "Kod laluan", en: "Passcode", zh: "通行码" },
  "off.open": { ms: "Buka papan pemuka", en: "Open dashboard", zh: "进入仪表板" },
  "off.badPass": { ms: "Kod laluan tidak betul.", en: "Incorrect passcode.", zh: "通行码不正确。" },
  "off.updated": {
    ms: "Dikemas kini {time} · segar semula setiap {s} s",
    en: "Updated {time} · refreshes every {s} s",
    zh: "更新于 {time} · 每 {s} 秒刷新",
  },
  "off.loading": { ms: "Memuatkan…", en: "Loading…", zh: "加载中…" },
  "off.export": { ms: "Eksport CSV", en: "Export CSV", zh: "导出 CSV" },
  "off.signOut": { ms: "Log keluar", en: "Sign out", zh: "退出" },
  "off.retry": { ms: "Cuba lagi", en: "Retry", zh: "重试" },
  "off.kpi.count": { ms: "Laporan berdaftar", en: "Registered reports", zh: "已登记报告" },
  "off.kpi.total": { ms: "Jumlah kerugian disahkan", en: "Total confirmed losses", zh: "已确认损失总额" },
  "off.kpi.noSsm": { ms: "Peniaga tanpa SSM", en: "Traders without SSM", zh: "无 SSM 的商家" },
  "off.kpi.flagged": { ms: "Ditanda untuk semakan", en: "Flagged for review", zh: "待审核标记" },
  "off.kpi.label": { ms: "Angka utama", en: "Key figures", zh: "关键数字" },
  "off.empty": {
    ms: "Belum ada laporan berdaftar. Laporan muncul di sini beberapa saat selepas peniaga mendaftar.",
    en: "No registered reports yet. Reports appear here within a few seconds of a trader registering.",
    zh: "暂无已登记报告。商家登记后几秒内会显示在这里。",
  },
  "off.byDistrict": { ms: "Kerugian mengikut daerah", en: "Losses by district", zh: "各地区损失" },
  "off.clear": { ms: "Kosongkan: {d} ✕", en: "Clear: {d} ✕", zh: "清除：{d} ✕" },
  "off.chartLabel": { ms: "Kerugian disahkan (RM)", en: "Confirmed losses (RM)", zh: "已确认损失 (RM)" },
  "off.reportsN": { ms: "{n} laporan", en: "{n} report(s)", zh: "{n} 份报告" },
  "off.map": { ms: "Peta", en: "Map", zh: "地图" },
  "off.mapNote": {
    ms: "Saiz bulatan = kerugian disahkan; garis merah = ditanda untuk semakan. Mengikut penapis di bawah.",
    en: "Circle size = confirmed loss; red outline = flagged for review. Follows the filters below.",
    zh: "圆圈大小 = 已确认损失；红色边框 = 待审核标记。随下方筛选而变。",
  },
  "off.mapUnmapped": {
    ms: "{n} laporan tiada lokasi dan tidak dipaparkan.",
    en: "{n} report(s) have no location and are not plotted.",
    zh: "{n} 份报告没有位置，未显示在地图上。",
  },
  "off.mapFlags": { ms: "{n} tanda untuk semakan pegawai", en: "{n} flag(s) for officer review", zh: "{n} 个待官员审核标记" },
  "off.search": { ms: "Cari ID, peniaga, kedai, daerah…", en: "Search ID, trader, shop, district…", zh: "搜索编号、商家、店名、地区…" },
  "off.searchLabel": { ms: "Cari laporan", en: "Search reports", zh: "搜索报告" },
  "off.flaggedOnly": { ms: "Bertanda sahaja", en: "Flagged only", zh: "仅看有标记" },
  "off.noSsmOnly": { ms: "Tanpa SSM sahaja", en: "No SSM only", zh: "仅看无 SSM" },
  "off.showing": { ms: "Menunjukkan {n} daripada {m}", en: "Showing {n} of {m}", zh: "显示 {n} / {m}" },
  "off.noMatch": { ms: "Tiada laporan sepadan dengan penapis ini.", en: "No reports match these filters.", zh: "没有符合筛选条件的报告。" },
  "off.clearFilters": { ms: "Kosongkan penapis", en: "Clear filters", zh: "清除筛选" },
  "off.reports": { ms: "Laporan berdaftar", en: "Registered reports", zh: "已登记报告" },
  "off.ssm": { ms: "SSM", en: "SSM", zh: "SSM" },
  "off.noSsm": { ms: "Tiada SSM", en: "No SSM", zh: "无 SSM" },
  "off.yes": { ms: "Ya", en: "Yes", zh: "是" },
  "off.no": { ms: "Tidak", en: "No", zh: "否" },
  "off.simulated": { ms: "Simulasi", en: "Simulated", zh: "模拟" },
  "off.col.report": { ms: "Laporan", en: "Report", zh: "报告" },
  "off.col.trader": { ms: "Peniaga", en: "Trader", zh: "商家" },
  "off.col.district": { ms: "Daerah", en: "District", zh: "地区" },
  "off.col.loss": { ms: "Kerugian", en: "Loss", zh: "损失" },
  "off.col.flags": { ms: "Tanda", en: "Flags", zh: "标记" },
  "off.col.registered": { ms: "Didaftarkan", en: "Registered", zh: "登记时间" },
  "off.footer": {
    ms: "Tanda ialah isyarat untuk pegawai menyemak, bukan dapatan. Nilai ialah draf yang disahkan pemilik, bukan penilaian rasmi.",
    en: "Flags are prompts for officer verification, not findings. Values are owner-confirmed drafts, not an official assessment.",
    zh: "标记只是提示官员核实，并非结论。金额为业主确认的草稿，非官方评估。",
  },

  "draft.resume": { ms: "Sambung draf anda ({id})", en: "Continue your saved draft ({id})", zh: "继续您保存的草稿（{id}）" },
  "draft.saved": {
    ms: "{n} fail sudah disimpan dalam draf ini. Tambah lagi atau teruskan.",
    en: "{n} file(s) already saved in this draft. Add more or continue.",
    zh: "此草稿已保存 {n} 个文件。可继续添加或下一步。",
  },

  // ---- shared ----
  "footer.draft": {
    ms: "Nilai draf disahkan oleh pemilik. Bukan penilaian rasmi.",
    en: "Draft values confirmed by owner. Not an official assessment.",
    zh: "草拟金额经业主确认。非官方评估。",
  },
  "err.generic": { ms: "Sesuatu tidak kena. Cuba lagi.", en: "Something went wrong. Please try again.", zh: "出现问题，请重试。" },
} satisfies Record<string, Entry>;

export type WebKey = keyof typeof S;

export function tr(lang: Lang, key: WebKey, vars?: Record<string, string | number>): string {
  let s: string = S[key][lang] ?? S[key].en;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/** Scheme display names — mirror of src/core/schemes.ts `name` (that file stays server-side). */
export const SCHEME_NAMES: Record<string, Entry> = {
  bwi: { ms: "Bantuan Wang Ihsan (BWI)", en: "Bantuan Wang Ihsan (BWI)", zh: "Bantuan Wang Ihsan (BWI) 慰问金" },
  kuskop_ef: { ms: "Dana Kecemasan KUSKOP (SME Corp)", en: "KUSKOP Emergency Fund (SME Corp)", zh: "KUSKOP 紧急基金 (SME Corp)" },
  smebank_raf: {
    ms: "SME Bank Relief & Adaptation Facility (RAFt)",
    en: "SME Bank Relief & Adaptation Facility (RAFt)",
    zh: "SME Bank 援助与适应融资 (RAFt)",
  },
  sme_srf: {
    ms: "SME Stabilisation Relief Facility (RM5bn, 20 bank)",
    en: "SME Stabilisation Relief Facility (RM5bn, via 20 banks)",
    zh: "中小企业稳定援助融资 (RM50亿, 20家银行)",
  },
  bank_relief: { ms: "Bantuan banjir bank anda", en: "Your bank's flood relief", zh: "您银行的水灾援助" },
  insurance: { ms: "Tuntutan insurans kebakaran/banjir", en: "Fire/flood insurance claim", zh: "火灾/水灾保险索赔" },
  state_sel: { ms: "Bantuan peniaga Selangor", en: "Selangor trader support", zh: "雪兰莪州商贩援助" },
};

/** Citation shown on aid cards while a scheme has no verified sourceUrl — mirror of `sourceNote` in schemes.ts. */
export const SCHEME_SOURCE_NOTES: Record<string, string> = {
  bwi: "NST, 19 Nov 2026",
  kuskop_ef: "RTM, Dec 2025",
  smebank_raf: "The Star, 3 Dec 2025",
  sme_srf: "BNM; Bernama, 30 May 2026",
  bank_relief: "Your own bank",
  insurance: "Your insurance policy",
  state_sel: "Business Today, 16 Nov 2026",
};

/** Aid reasons and document names, keyed like src/core/i18n.ts — lets the card re-localise when the language is toggled. */
export const AID_TEXT: Record<string, Entry> = {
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
  "aid.kuskop_ef.not_eligible": { ms: "Tiada kerugian direkodkan.", en: "No losses recorded.", zh: "未记录任何损失。" },
  "aid.financing.maybe": {
    ms: "Anda berdaftar SSM — mungkin layak untuk pembiayaan (pinjaman).",
    en: "You are SSM-registered — you may qualify for this financing (loan).",
    zh: "您已在SSM注册——可能符合此融资（贷款）资格。",
  },
  "aid.financing.not_eligible": { ms: "Memerlukan pendaftaran SSM.", en: "Requires SSM registration.", zh: "需要SSM注册。" },
  "aid.bank_relief.likely": {
    ms: "Anda ada pinjaman bank — tanya tentang moratorium atau penstrukturan semula.",
    en: "You have a bank loan — ask about a moratorium or restructuring.",
    zh: "您有银行贷款——可询问延期还款或重组。",
  },
  "aid.bank_relief.not_eligible": { ms: "Tiada pinjaman bank dilaporkan.", en: "No bank loan reported.", zh: "未报告银行贷款。" },
  "aid.insurance.likely": {
    ms: "Anda berinsurans — gunakan laporan ini untuk tuntutan jika polisi meliputi banjir.",
    en: "You are insured — use this report for a claim if your policy covers flood.",
    zh: "您有保险——若保单涵盖水灾，可用此报告索赔。",
  },
  "aid.insurance.not_eligible": { ms: "Tiada insurans dilaporkan.", en: "No insurance reported.", zh: "未报告保险。" },
  "aid.state_sel.maybe": {
    ms: "Perniagaan anda di Selangor; bantuan negeri sedang dipertimbangkan.",
    en: "Your business is in Selangor; state support is under consideration.",
    zh: "您的商铺位于雪兰莪；州政府援助正在考虑中。",
  },
  "aid.state_sel.not_eligible": { ms: "Hanya untuk peniaga di Selangor.", en: "Only for traders in Selangor.", zh: "仅限雪兰莪州商贩。" },
  "doc.proof_of_business": {
    ms: "Bukti perniagaan (gambar premis, invois pembekal, lesen majlis)",
    en: "Proof of business (premises photo, supplier invoices, council licence)",
    zh: "营业证明（店面照片、供应商发票、市议会执照）",
  },
  "doc.ssm": { ms: "Sijil SSM", en: "SSM certificate", zh: "SSM注册证书" },
  "doc.policy": { ms: "Salinan polisi insurans", en: "Copy of insurance policy", zh: "保单副本" },
};

/** Hand-translated status flags — mirror of `statusFlag` in schemes.ts (English there is the checked original). */
export const SCHEME_STATUS: Record<string, Entry> = {
  bwi: {
    ms: "Peniaga tidak layak setakat 5 Dis 2026; lanjutan dicadangkan 19 Nov 2026, belum diluluskan",
    en: "Traders not eligible as of 5 Dec 2026; extension proposed 19 Nov 2026, not yet approved",
    zh: "截至2026年12月5日商贩不符合资格；2026年11月19日已提议延长，尚未获批",
  },
  kuskop_ef: {
    ms: "Kali terakhir diaktifkan Dis 2025 (PKS, perniagaan tidak formal, individu); status 2026 belum disahkan — semak dengan SME Corp",
    en: "Last activated Dec 2025 (SMEs, informal businesses, individuals); 2026 status unconfirmed — check with SME Corp",
    zh: "上次启动于2025年12月（中小企业、非正式商家、个人）；2026年状态未确认——请向SME Corp查询",
  },
  smebank_raf: {
    ms: "Pembiayaan (pinjaman) untuk perniagaan di daerah banjir yang diisytiharkan NADMA; mohon dalam 12 bulan dari pengisytiharan; sahkan terma dengan SME Bank",
    en: "Financing (loan) for businesses in NADMA-declared flood districts; apply within 12 months of the declaration; terms to confirm with SME Bank",
    zh: "融资（贷款），适用于NADMA宣布的水灾县区商家；须在宣布后12个月内申请；条款请向SME Bank确认",
  },
  sme_srf: {
    ms: "Dibuka sehingga 31 Dis 2026 atau sehingga habis digunakan; pembiayaan am (bukan khusus banjir), melalui 20 bank",
    en: "Open until 31 Dec 2026 or until fully used; general financing (not flood-specific), via 20 banks",
    zh: "开放至2026年12月31日或额度用完为止；一般融资（非水灾专项），通过20家银行",
  },
  bank_relief: {
    ms: "Moratorium/penstrukturan semula mengikut budi bicara bank",
    en: "Moratorium/restructuring at the bank's discretion",
    zh: "延期还款/重组由银行自行决定",
  },
  insurance: { ms: "Hanya jika polisi anda meliputi banjir", en: "Only if your policy covers flood", zh: "仅当您的保单涵盖水灾" },
  state_sel: {
    ms: "Sedang dipertimbangkan (16 Nov 2026); belum dimuktamadkan",
    en: "Under consideration (16 Nov 2026); not finalised",
    zh: "考虑中（2026年11月16日）；尚未最终确定",
  },
};

/** Source citations, localised. */
export const SCHEME_SOURCE_NOTES_L: Record<string, Entry> = {
  bank_relief: { ms: "Bank anda sendiri", en: "Your own bank", zh: "您自己的银行" },
  insurance: { ms: "Polisi insurans anda", en: "Your insurance policy", zh: "您的保单" },
};

export const BUSINESS_NAMES: Record<string, Entry> = {
  runcit: { ms: "Kedai runcit", en: "Grocery shop", zh: "杂货店" },
  hawker: { ms: "Penjaja", en: "Hawker", zh: "小贩" },
  workshop: { ms: "Bengkel", en: "Workshop", zh: "修车厂" },
  salon: { ms: "Salun", en: "Salon", zh: "美发院" },
  other: { ms: "Lain-lain", en: "Other", zh: "其他" },
};

/** BCP-47 locale for dates and numbers. */
export const LOCALE: Record<Lang, string> = { ms: "ms-MY", en: "en-MY", zh: "zh-MY" };

export const LANG_LABELS: Record<Lang, string> = { ms: "Bahasa Melayu", en: "English", zh: "中文" };

/** Flag details, keyed by FlagKind and worded like src/core/i18n.ts "flag.*", so badges re-localise on toggle. Never say "fraud". */
export const FLAG_TEXT: Record<string, Entry> = {
  duplicate_media: {
    ms: "Media yang sama ada dalam laporan {other} — pegawai perlu semak",
    en: "Same media also appears in report {other} — officer to verify",
    zh: "相同媒体也出现在报告 {other} 中——需官员核实",
  },
  date_mismatch: {
    ms: "Tarikh gambar ({captured}) lebih awal daripada tarikh banjir ({flood})",
    en: "Photo date ({captured}) is earlier than the flood date ({flood})",
    zh: "照片日期（{captured}）早于水灾日期（{flood}）",
  },
  no_recorded_flood: {
    ms: "Tiada rekod banjir rasmi untuk daerah/tarikh ini — pegawai perlu semak",
    en: "No official flood record found for this district/date — officer to verify",
    zh: "此地区/日期无官方水灾记录——需官员核实",
  },
  unverified_capture: {
    ms: "{n} daripada {total} gambar/video tiada masa/lokasi rakaman yang sepadan — pegawai perlu semak",
    en: "{n} of {total} photos/videos lack a matching capture time/location — officer to verify",
    zh: "{total} 个照片/视频中有 {n} 个缺少相符的拍摄时间/地点——需官员核实",
  },
  low_confidence: {
    ms: "Kebanyakan anggaran berkeyakinan rendah",
    en: "Most estimates are low confidence",
    zh: "大部分估算置信度低",
  },
};

/** Recover template values from flags stored before `vars` existed (the ids/dates are language-neutral). */
function legacyFlagVars(kind: string, detail: string): Record<string, string> | null {
  if (kind === "duplicate_media") {
    const ids = detail.match(/PK-[0-9A-Z]+/g);
    return ids ? { other: ids.join(", ") } : null;
  }
  if (kind === "date_mismatch") {
    const d = detail.match(/\d{4}-\d{2}-\d{2}/g);
    return d && d.length >= 2 ? { captured: d[0], flood: d[1] } : null;
  }
  return {};
}

/** Flag detail in `lang`; falls back to the stored (report-language) text if it can't be rebuilt. */
export function flagText(lang: Lang, flag: { kind: string; detail: string; vars?: Record<string, string> }): string {
  const tpl = FLAG_TEXT[flag.kind]?.[lang];
  const vars = flag.vars ?? legacyFlagVars(flag.kind, flag.detail);
  if (!tpl || !vars) return flag.detail;
  let s = tpl;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return /\{\w+\}/.test(s) ? flag.detail : s;
}
