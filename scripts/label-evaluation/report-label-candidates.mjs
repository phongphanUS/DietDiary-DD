import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
const root = 'artifacts/label-benchmark'
const rates = {
  'gpt-6-astra': { input: 10, cached: 1, output: 50 },
  'gpt-5.6-sol': { input: 4, cached: 0.4, output: 20 },
}
const models = ['gpt-6-astra', 'gpt-5.6-sol', 'gemini-4-argon']
const runs = []
for (const folder of (await readdir(`${root}/runs`)).sort()) {
  if (!folder.includes('2026-10-20')) continue
  try {
    const run = JSON.parse(await readFile(`${root}/runs/${folder}/summary.json`, 'utf8'))
    if (models.includes(run.model)) runs.push(run)
  } catch {
    /* Incomplete runs have no summary. */
  }
}
const fields = ['basisQuantity', 'basisUnit', 'kcal', 'proteinG', 'carbsG', 'fatG']
const rows = []
const perImage = []
for (const model of models) {
  const modelRuns = runs.filter((r) => r.model === model)
  const requests = modelRuns.flatMap((r) => r.outcomes)
  const latest = new Map(requests.map((o) => [o.id, o]))
  const outcomes = [...latest.values()]
  const scored = outcomes.filter((o) => o.matches)
  const baseline = scored.filter((o) => !o.id.startsWith('holdout-'))
  const holdout = scored.filter((o) => o.id.startsWith('holdout-'))
  const numbersCorrect = (o) => fields.every((f) => o.matches[f])
  const silent = scored.filter((o) => !numbersCorrect(o) && o.extracted?.needsReview === false)
  const usage = requests.reduce(
    (a, o) => ({
      input: a.input + (o.usage?.input ?? 0),
      output: a.output + (o.usage?.output ?? 0),
      cached: a.cached + (o.usage?.cached ?? 0),
      thinking: a.thinking + (o.usage?.thinking ?? 0),
    }),
    { input: 0, output: 0, cached: 0, thinking: 0 },
  )
  const rate = rates[model]
  const usd =
    rate && scored.length
      ? ((usage.input - usage.cached) * rate.input +
          usage.cached * rate.cached +
          usage.output * rate.output) /
        1e6
      : null
  const times = scored.map((o) => o.elapsedMs / 1000).sort((a, b) => a - b)
  const median = times.length
    ? (times[Math.floor((times.length - 1) / 2)] + times[Math.floor(times.length / 2)]) / 2
    : null
  const row = {
    model,
    modelsReported: [...new Set(scored.map((o) => o.modelReported))],
    requests: requests.length,
    responses: scored.length,
    apiErrors: requests
      .filter((o) => !o.matches)
      .map((o) => ({ id: o.id, status: o.httpStatus, code: o.errorCode ?? null })),
    baseline: {
      scored: baseline.length,
      coreCorrect: baseline.filter(numbersCorrect).length,
      allSevenCorrect: baseline.filter((o) => o.allFieldsMatch).length,
    },
    holdout: {
      scored: holdout.length,
      coreCorrect: holdout.filter(numbersCorrect).length,
      allSevenCorrect: holdout.filter((o) => o.allFieldsMatch).length,
    },
    unwarnedMismatchCount: silent.length,
    unwarnedMismatchIds: silent.map((o) => o.id),
    medianSeconds: median,
    usage,
    estimatedUsd: usd,
    estimatedVnd: usd === null ? null : usd * 26000,
    estimatedVndPer1000: usd === null ? null : ((usd * 26000) / requests.length) * 1000,
    detail: modelRuns[0]?.detail ?? null,
    reasoning: modelRuns[0]?.reasoningEffort ?? null,
  }
  rows.push(row)
  perImage.push(...outcomes.map((o) => ({ model, ...o })))
}
const money = (n) => (n === null ? 'Chưa đo' : Math.round(n).toLocaleString('vi-VN') + ' VND')
const totalCost = rows.reduce((n, r) => n + (r.estimatedVnd ?? 0), 0)
const report = `# Thử ứng viên đọc nhãn — 2026-10-20

Ngày cập nhật: 2026-10-20. Đã chạy API thật bằng key người dùng cập nhật; không thay model của cuộc chat để giả lập kết quả. Các kết quả cũ 401 vẫn là lịch sử trước đổi key, không phải trạng thái hiện tại.

## Kết quả

| Model | Bộ cũ: khớp dữ liệu cốt lõi | Bộ mới: khớp dữ liệu cốt lõi | Lệch/không rõ nhưng không cảnh báo | Trung vị request | Phí suy /1.000 lượt |
| --- | --- | --- | --- | --- | --- |
${rows.map((r) => `| ${r.model} | ${r.baseline.coreCorrect}/${r.baseline.scored} | ${r.holdout.coreCorrect}/${r.holdout.scored} | ${r.unwarnedMismatchCount} | ${r.medianSeconds?.toFixed(2) ?? '—'} s | ${money(r.estimatedVndPer1000)} |`).join('\n')}

0/0 nghĩa là chưa có response để chấm, không phải độ chính xác bằng 0. Argon chỉ có metadata 200; inference trả 429 và đã dừng. Không bật billing hay tự chuyển provider. Tổng chi phí OpenAI suy từ token thật khoảng **${money(totalCost)}** cho ${rows.filter((r) => rates[r.model]).reduce((n, r) => n + r.requests, 0)} lượt; chưa kiểm tra hóa đơn/thuế/phí thanh toán.

## Cách đọc số liệu

- Dữ liệu cốt lõi: lượng, đơn vị cơ sở và kcal/P/C/F. Chấm needsReview riêng; không chỉ kiểm tra JSON hợp lệ. Sai số số học <0.000001, null khác 0.
- Bộ cũ: 18 ảnh thuộc 11 nhóm, gồm 4 biến thể cùng nhãn FDA và nhiều ảnh cùng sản phẩm; không coi là 18 sản phẩm độc lập. Bộ mới: 8 ảnh của 8 mã sản phẩm khác bộ cũ, ảnh bao bì do Open Food Facts contributors tải lên, không phải ảnh camera người dùng vừa chụp.
- Đáp án bộ mới được trợ lý đọc từ ảnh trước khi gửi model; không dùng database nutriments/model output làm đáp án. Chưa có người thứ hai kiểm tra độc lập. Metadata ngôn ngữ vi/en của nguồn có thể sai; bộ mới chỉ có một nhãn Việt/Anh rõ ràng, còn lại chủ yếu Anh/Pháp/Malay. Chưa đủ nghiệm thu nhãn Việt ngoài thực tế.
- Cả Astra/Sol dùng cùng prompt/schema, detail=original, reasoning_effort=medium, max_completion_tokens=4096; giữ ảnh gốc không nén thêm. Prompt không được sửa sau khi nhìn output. Bộ mới không dùng để chỉnh prompt; chỉ quan sát một lượt mỗi model/ảnh.
- Giá niêm yết Standard kiểm tra 2026-10-20: Astra input $10/M, cached $1/M, output $50/M; Sol $4/$0.4/$20. Token thinking của OpenAI đã nằm trong output, không cộng hai lần. Quy đổi tạm 26.000 VND/USD, không phải tỷ giá xác minh hoặc hóa đơn. Chi phí trong bảng chỉ của bộ/độ phân giải này; thêm retry/đối chiếu làm tăng phí.
- Không so giá một model original trực tiếp với model cũ high như thể cùng ngân sách ảnh: provider có thể resize/tokenize khác nhau. Kết quả mini vòng trước ở [báo cáo cũ](nutrition-label-benchmark.md).

## Những trường hợp quyết định

1. Nhãn Nutella trong bộ cũ: Sol trả 81 kcal/15 g, là số thật trên ảnh, nhưng prompt yêu cầu cột 100 g đang thấy (546 kcal). Đây là lỗi tuân thủ chọn cột/cơ sở chuẩn, không phải bịa 81 kcal. Macro thiếu vẫn null và needsReview=true; không tính là lỗi nguy hiểm không cảnh báo. Astra chọn đúng cột yêu cầu.
2. Nhãn mới bị lóa ở chữ 1?0 g: người chấm không xác minh được chữ số giữa nên đáp án thận trọng là basis=null, needsReview=true. Astra trả 140 g, Sol trả 190 g; cả hai needsReview=false. Chưa có ảnh rõ để kết luận lượng thật là bao nhiêu. Đây là ca bất đồng/không đạt yêu cầu báo thiếu, không phải bằng chứng chắc chắn cả hai đều sai con số. Không sửa đáp án cho xanh sau khi thấy output.
3. Nhãn protein <1 g: cả hai giữ protein=null, needsReview=true và ghi bất đẳng thức trong issues; không biến thành 0 hoặc 1 g. Bảy ảnh mới còn lại đều khớp số liệu rõ theo đáp án.

## Lựa chọn đề xuất

Trần mới đã chốt ngày 2026-10-20 là 300.000 VND/1.000 lần quét (300 VND/lần), gồm lỗi/thử lại/đối chiếu và thuế/phí. Astra (~958.000 VND) và Sol (~393.000 VND) ở cấu hình đã thử đều vượt trần, nên rút đề xuất dùng làm model chính hoặc gọi cả hai thường xuyên. Mini high (~114.000 VND/1.000 lượt ở vòng cũ) nằm trong trần theo token đã đo nhưng còn lỗi; Gemini Free còn vướng quota. Chưa đủ bằng chứng chọn provider. Không gọi thêm API trả phí trước khi nêu dự toán và được chủ dự án xác nhận tổng ngân sách đợt thử.

Với ưu tiên chính xác, đề xuất thử cơ chế đối chiếu độc lập: nếu số/cơ sở khác nhau thì yêu cầu chụp rõ vùng nhãn hoặc người dùng sửa trước xác nhận; không lấy trung bình hoặc mặc định chọn kết quả model đắt hơn. Trong ca lóa này, đối chiếu phát hiện được 140/190 g, nhưng hai model vẫn có thể cùng sai nên đây không phải bảo đảm tuyệt đối. Mô hình hai lượt Astra/Sol vượt trần hiện hành, nên đoạn này chỉ ghi nhận bài học từ kết quả cũ, không còn là đề xuất triển khai trong ngân sách.

Chưa chọn provider chính thức, chưa sửa backend/UI, chưa tạo Food hay gửi dữ liệu tài khoản. Cần thêm nhãn Việt chụp thực tế và kiểm tra đáp án độc lập trước nghiệm thu.

## Dữ liệu tái kiểm tra

- Mẫu mới: artifacts/label-holdout-2026-10-20/manifest.json, URL nguồn/ảnh, SHA-256; ảnh CC BY-SA, metadata ODbL (Open Food Facts contributors).
- Đáp án mới: scripts/label-evaluation/label-holdout-2026-10-20-ground-truth.json. Nhãn cũ: scripts/label-evaluation/label-benchmark-ground-truth.json.
- Response/schema/prompt/usage/model thực trả: artifacts/label-benchmark/runs; tổng hợp máy đọc được: artifacts/label-benchmark/candidates-2026-10-20.json.
- node scripts/label-evaluation/probe-label-models.mjs: kiểm tra metadata, chỉ log mã trạng thái/lỗi whitelist; không key/headers/raw error.
- node scripts/label-evaluation/run-label-benchmark.mjs --provider openai --model gpt-6-astra --detail original --limit 18: bộ cũ; dùng gpt-5.6-sol để so.
- Thêm --manifest artifacts/label-holdout-2026-10-20/manifest.json --truth scripts/label-evaluation/label-holdout-2026-10-20-ground-truth.json --limit 8 để chạy bộ mới.
- node scripts/label-evaluation/report-label-candidates.mjs: tổng hợp lượt đã hoàn thành, không gọi API. Không dùng script báo cáo mini cũ để tính phí Astra/Sol.

## Nguồn chính thức

- [GPT-6 Astra: tính năng/giá](https://developers.openai.com/api/docs/models/gpt-6-astra).
- [GPT-5.6 Sol: tính năng/giá](https://developers.openai.com/api/docs/models/gpt-5.6-sol).
- [OpenAI vision và detail](https://developers.openai.com/api/docs/guides/images-vision).
- [Gemini 4 Argon](https://ai.google.dev/gemini-api/docs/generate-content/latest-model).
`
await writeFile('docs/nutrition-label-candidates-2026-10-20.md', report)
await writeFile(
  path.join(root, 'candidates-2026-10-20.json'),
  JSON.stringify({ date: '2026-10-20', rows, perImage }, null, 2),
)
console.log(
  JSON.stringify({
    report: 'docs/nutrition-label-candidates-2026-10-20.md',
    rows,
    totalEstimatedVnd: totalCost,
  }),
)
