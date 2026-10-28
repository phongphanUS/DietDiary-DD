import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve('artifacts/label-benchmark')
const manifest = JSON.parse(await readFile(path.join(root, 'manifest.json'), 'utf8'))
const truth = JSON.parse(await readFile('scripts/label-evaluation/label-benchmark-ground-truth.json', 'utf8'))
const folders = await readdir(path.join(root, 'runs'))
const runs = []
for (const folder of folders.sort()) {
  try {
    const run = JSON.parse(await readFile(path.join(root, 'runs', folder, 'summary.json'), 'utf8'))
    // This legacy report has fixed baseline prices and observations. New candidate
    // runs have their own report; never price them as GPT-4o mini or mix datasets.
    if (['gpt-4o-mini', 'gemini-3.8-flash'].includes(run.model)) runs.push(run)
  } catch {
    /* In-progress runs have no summary yet. */
  }
}
const configId = (r) =>
  `${r.provider}:${r.model}:${r.provider === 'openai' ? r.detail : 'default-image'}`
const models = [...new Set(runs.map(configId))]
const sections = []
const comparison = []
const latestByConfig = new Map()
for (const model of models) {
  const selected = runs.filter((r) => configId(r) === model)
  // Latest attempt per image, failures retained. Repeat requests still counted for cost.
  const latest = new Map()
  for (const r of selected) for (const o of r.outcomes) latest.set(o.id, o)
  const outcomes = [...latest.values()]
  const scored = outcomes.filter((o) => o.matches)
  latestByConfig.set(model, outcomes)
  const totalUsage = selected
    .flatMap((r) => r.outcomes)
    .reduce(
      (a, o) => ({
        input: a.input + (o.usage?.input ?? 0),
        output: a.output + (o.usage?.output ?? 0),
        thinking: a.thinking + (o.usage?.thinking ?? 0),
      }),
      { input: 0, output: 0, thinking: 0 },
    )
  const times = scored.map((o) => o.elapsedMs).sort((a, b) => a - b)
  const median = times.length
    ? (times[Math.floor((times.length - 1) / 2)] + times[Math.floor(times.length / 2)]) / 2000
    : null
  const groups = [...new Set(outcomes.map((o) => truth.cases[o.id]?.group))]
  const attempts = selected.reduce((n, r) => n + r.attempted, 0)
  const numericFields = truth.fields.filter((f) => f !== 'needsReview')
  const coreCorrect = scored.filter((o) => numericFields.every((f) => o.matches[f])).length
  const failedRequests = selected.flatMap((r) => r.outcomes).filter((o) => !o.matches).length
  const usd =
    selected[0].provider === 'openai'
      ? (totalUsage.input * 0.15 + totalUsage.output * 0.6) / 1e6
      : null
  const vnd = usd === null ? null : usd * 26000
  comparison.push({
    config: model,
    attempts,
    images: outcomes.length,
    responses: scored.length,
    coreCorrect,
    allSevenCorrect: scored.filter((o) => o.allFieldsMatch).length,
    failedRequests,
    medianSeconds: median,
    inputTokens: totalUsage.input,
    outputTokens: totalUsage.output,
    thinkingTokens: totalUsage.thinking,
    estimatedUsd: usd,
    estimatedVnd: vnd,
    estimatedVndPer1000Scans: vnd === null ? null : (vnd / attempts) * 1000,
  })
  sections.push(
    `### Số liệu cốt lõi và chi phí — ${model}\n\n- Đúng lượng, đơn vị cơ sở và cả kcal/P/C/F: **${coreCorrect}/${outcomes.length} ảnh**.\n- Có ${failedRequests} lỗi request trong ${attempts} lượt gọi (giữ lại cả lỗi trước khi thử lại chủ động).\n- ${usd === null ? 'Giá Free là 0 trong quota nếu project/key ở Free. Chưa đọc trạng thái billing hoặc hóa đơn; không suy giá từ token của paid tier thành phí thực tế.' : `Giá suy từ token API và giá niêm yết (input $0.15/M, output $0.60/M, tạm quy đổi 26.000 VND/USD): **$${usd.toFixed(6)} ≈ ${Math.round(vnd).toLocaleString('vi-VN')} VND** cho ${attempts} lượt; tương đương **${Math.round((vnd / attempts) * 1000).toLocaleString('vi-VN')} VND/1.000 lượt quét**. Chưa gồm thuế/phí thanh toán; giả định input không cached, không phải hóa đơn xác nhận.`}\n`,
  )
  sections.push(
    `## ${model}\n\n- Đã gọi API: ${attempts} lượt; ${outcomes.length}/${manifest.cases.length} ảnh có lần thử, ${scored.length} phản hồi chấm được.\n- Đúng cả 7 trường (gồm needsReview): ${scored.filter((o) => o.allFieldsMatch).length}/${outcomes.length} ảnh đã thử (lỗi request vẫn nằm trong mẫu số).\n- Nhóm nhãn: ${groups.length}; ${groups.filter((g) => outcomes.filter((o) => truth.cases[o.id]?.group === g).every((o) => o.allFieldsMatch)).length} nhóm đúng tất cả biến thể đã thử.\n- Trung vị thời gian một request: ${median?.toFixed(2) ?? 'chưa có'} giây, không gồm khoảng nghỉ quota 13 giây.\n- Token API báo: input ${totalUsage.input}, output ${totalUsage.output}, thinking ${totalUsage.thinking}.\n\n| Trường | Đúng / ảnh đã thử |\n| --- | --- |\n${truth.fields.map((f) => `| ${f} | ${scored.filter((o) => o.matches[f]).length}/${outcomes.length} |`).join('\n')}\n\n| Ảnh | Kết quả | Sai/thiếu |\n| --- | --- | --- |\n${outcomes.map((o) => `| ${o.id} | ${o.allFieldsMatch ? 'Đúng' : 'Chưa đạt'} | ${o.matches ? truth.fields.filter((f) => !o.matches[f]).join(', ') || '—' : o.status + ' ' + (o.httpStatus ?? '')} |`).join('\n')}\n\nCác lần thử kết thúc với: ${selected.map((r) => r.stopReason ?? 'hoàn thành').join(', ')}.\n`,
  )
}
const report = `# Thử đọc nhãn dinh dưỡng\n\nNgày cập nhật: 2026-10-15. Kết quả chỉ của model thực sự được gọi bên dưới; không dùng khả năng đọc ảnh của trợ lý hiện tại để giả lập GPT-4o mini.\n\n## Bộ ảnh\n\n- ${manifest.cases.length} ảnh tải về thành công: 14 ảnh bao bì thuộc 10 mã sản phẩm Open Food Facts, 4 hình giáo dục FDA của cùng một nhãn. Tổng 11 nhóm; không phải 18 sản phẩm độc lập.\n- Đáp án trích trực quan từ đúng ảnh trước khi gọi provider; do trợ lý lập, chưa được một người thứ hai kiểm tra độc lập. Không lấy database nutriments làm ground truth.\n- Chấm lượng, đơn vị cơ sở, kcal, protein, tổng carbs, tổng fat và needsReview. Số liệu phải khớp nhãn với sai số số học <0.000001; không chấm tên sản phẩm tự động.\n- Khi có cột 100 g/ml, dùng cột đó; nếu không thì khẩu phần in trên nhãn. Không chấm các số quy đổi từ cột khác như thể nhãn đã in chúng.\n- Có nhãn Việt/Anh, nhiều ngôn ngữ khác, dấu phẩy thập phân, kJ/kcal, nhiều cột, ánh chói/cong và 2 ảnh thiếu bảng/cơ sở. Bộ nhỏ, thiên về ảnh có chữ đọc được, chưa đủ đánh giá camera thực tế hoặc chứng minh độ chính xác phổ quát.\n\n${sections.join('\n')}\n## GPT-4o mini và lựa chọn\n\n${models.some((m) => m.startsWith('openai:')) ? 'Xem kết quả OpenAI phía trên.' : 'Chưa gọi GPT-4o mini: chưa có OPENAI_API_KEY được cấu hình. Không có số liệu độ chính xác, độ trễ hoặc token thực nghiệm của GPT-4o mini để so sánh.'}\n\nĐề xuất hiện tại vẫn là thử Gemini trong quota Free, chỉ điền draft rồi xác nhận một lần. Nếu có lỗi cơ sở/đơn vị hoặc bịa trường thiếu, sửa prompt/validator và thử trên một bộ nhãn mới trước khi triển khai. Kết quả bộ này không tự chốt provider và không cho phép tự lưu sản phẩm. Chi phí GPT-4o mini tại [đánh giá ban đầu](nutrition-label-scan.md) là dự toán, không phải kết quả chạy model.\n\n## Nguồn và cách chạy lại\n\n- [FDA: mẫu nhãn giáo dục](https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/nutrition-facts-label-images-download).\n- Open Food Facts contributors: ảnh CC BY-SA, metadata ODbL; URL và SHA-256 từng ảnh ở artifacts/label-benchmark/manifest.json. Ảnh/response nằm ngoài Git; không thêm Food thật, không gửi dữ liệu tài khoản.\n- Đáp án và tags: scripts/label-evaluation/label-benchmark-ground-truth.json. Kết quả có prompt/schema, model báo về, token và phản hồi từng ảnh ở artifacts/label-benchmark/runs.\n- node scripts/label-evaluation/collect-label-benchmark.mjs: thu thập; node scripts/label-evaluation/run-label-benchmark.mjs --validate-only: kiểm tra file/hash, không gọi API.\n- node scripts/label-evaluation/run-label-benchmark.mjs --provider gemini --limit 18: thử Gemini.\n- node scripts/label-evaluation/run-label-benchmark.mjs --provider openai --limit 18 --detail high: thử đúng gpt-4o-mini, cần API key/quyền sử dụng và sẽ có phí. Không tự chạy khi chưa có key.\n- node scripts/label-evaluation/summarize-label-benchmark.mjs: tổng hợp những lượt đã hoàn thành. Không retry tự động; dừng khi HTTP lỗi/quota. Khóa đọc từ .env.label-eval.local hoặc environment, không ghi vào log.\n`
const commonIds = manifest.cases
  .map((c) => c.id)
  .filter((id) =>
    models.every((config) => latestByConfig.get(config).some((o) => o.id === id && o.matches)),
  )
const coreFields = truth.fields.filter((f) => f !== 'needsReview')
const overview = `## Kết quả và lựa chọn

Đã chạy đúng GPT-4o mini qua OpenAI key được cấu hình trên máy (model trả về gpt-4o-mini-2024-07-18), không sử dụng gói Plus làm quyền gọi model này. Gemini cũng được gọi bằng API key, không mô phỏng.

| Cấu hình | Đúng số liệu cốt lõi / phản hồi | Hoàn tất đúng / ảnh đã thử | Trung vị | Phí suy cho 1.000 lượt |
| --- | --- | --- | --- | --- |
${comparison.map((c) => `| ${c.config} | ${c.coreCorrect}/${c.responses} | ${c.coreCorrect}/${c.images} | ${c.medianSeconds.toFixed(2)} s | ${c.estimatedVndPer1000Scans === null ? '0 trong quota Free nếu project ở Free' : Math.round(c.estimatedVndPer1000Scans).toLocaleString('vi-VN') + ' VND'} |`).join('\n')}

Số liệu cốt lõi = lượng, đơn vị cơ sở và cả kcal/P/C/F. needsReview được chấm riêng phía dưới. Chi phí OpenAI tính từ token thật + giá niêm yết và tỷ giá giả định 26.000 VND/USD, chưa phải hóa đơn; tổng phép thử OpenAI khoảng ${Math.round(comparison.reduce((n, c) => n + (c.estimatedVnd ?? 0), 0)).toLocaleString('vi-VN')} VND.

Quyết định mới 2026-10-20: tăng ngân sách và ưu tiên độ chính xác, chưa chốt trần mới/provider. Đề xuất ưu tiên Gemini vì miễn phí ở lượt thử 2026-10-15 không còn là kết luận hiện hành; cần đánh giá trên nhãn mới và kiểm tra lỗi bị lọt. Thống kê ban đầu giữ nguyên: Gemini có 3 lỗi 503 và 3 lỗi 429 trong 19 request, 13 phản hồi chấm được, 5 ảnh còn không có kết quả sau một lần thử lại chủ động thành công. Lệnh cuối thử các ảnh riêng tiếp tục hai request sau 429 trước khi trả kết quả; không gọi thêm sau đó. Không biết quota phút/ngày vì không lưu nội dung lỗi provider.

GPT-4o mini high vượt mức ngân sách cũ 10.000 VND/1.000 món, nhưng mức này không còn là trần bắt buộc. Các lỗi đọc thực tế vẫn cần xử lý; không loại high chỉ vì giá hoặc chọn lại chỉ vì đã tăng ngân sách. Low sai nhiều nên không đề xuất. Chưa chốt provider hoặc nối UI lưu sản phẩm.

### So sánh trên cùng ảnh có phản hồi

Có ${commonIds.length} ảnh chung; lỗi API/quota không được coi là lỗi đọc ảnh trong phép so này, vẫn nằm trong thống kê hoàn tất.

| Cấu hình | Đúng dữ liệu cốt lõi |
| --- | --- |
${models.map((config) => `| ${config} | ${latestByConfig.get(config).filter((o) => commonIds.includes(o.id) && coreFields.every((f) => o.matches[f])).length}/${commonIds.length} |`).join('\n')}

### Lỗi đáng chú ý

- GPT-4o mini high: ảnh Nutella thiếu bảng trả 811 kcal/15 g; nhãn có 81 kcal/15 g và 546 kcal/100 g. Các macro không thấy vẫn null, nhưng năng lượng/cơ sở sai.
- GPT-4o mini high: một ảnh kem nhiều cột lấy 123 kcal của khẩu phần 43,1 ml, còn cơ sở và macro dùng cột 100 ml (đúng là 286 kcal). JSON hợp lệ vẫn có thể trộn cột.
- GPT-4o mini low: protein 3 g trong mẫu FDA thành 19 hoặc 23 g; ảnh Oishi dùng đường 10 g thay carbs 21 g.
- Gemini: các phản hồi đúng trong bộ nhỏ này không đảm bảo chính xác với mọi nhãn/camera. Các mẫu cùng sản phẩm có tương quan; đáp án do trợ lý đọc, chưa được kiểm tra độc lập.

`
await writeFile(
  'docs/nutrition-label-benchmark.md',
  report.replace('## Bộ ảnh', overview + '## Bộ ảnh'),
)
await writeFile(path.join(root, 'comparison.json'), JSON.stringify(comparison, null, 2))
console.log(
  JSON.stringify({
    report: 'docs/nutrition-label-benchmark.md',
    models,
    completedRuns: runs.length,
  }),
)
