const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const root = process.cwd();
const port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html;charset=utf-8",
  ".js": "application/javascript;charset=utf-8",
  ".css": "text/css;charset=utf-8",
  ".md": "text/markdown;charset=utf-8",
};

loadEnvFile();

const server = http.createServer((req, res) => {
  if (req.url === "/api/ai-action" && req.method === "POST") {
    handleAiAction(req, res);
    return;
  }
  if (req.url === "/api/template-from-doc" && req.method === "POST") {
    handleTemplateFromDoc(req, res);
    return;
  }
  if (req.url === "/api/template-docx" && req.method === "POST") {
    handleTemplateDocx(req, res);
    return;
  }

  const urlPath = decodeURIComponent(req.url.split("?")[0]);
  const filePath = path.join(root, urlPath === "/" ? "index.html" : urlPath);
  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": types[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(data);
  });
});

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 25 * 1024 * 1024) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json;charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendBinary(res, status, buffer, headers = {}) {
  res.writeHead(status, {
    "Content-Length": buffer.length,
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(buffer);
}

async function handleAiAction(req, res) {
  try {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      sendJson(res, 400, {
        error: "缺少 DEEPSEEK_API_KEY。请在启动 server.js 前设置环境变量。",
      });
      return;
    }

    const { prompt, state } = await readJson(req);
    if (!prompt || typeof prompt !== "string") {
      sendJson(res, 400, { error: "缺少 prompt" });
      return;
    }

    const model = process.env.DEEPSEEK_MODEL || "deepseek-v4-pro";
    const aiResponse = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        thinking: { type: "disabled" },
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: buildSystemPrompt(),
          },
          {
            role: "user",
            content: JSON.stringify({ prompt, state }, null, 2),
          },
        ],
      }),
    });

    const body = await aiResponse.json().catch(() => ({}));
    if (!aiResponse.ok) {
      sendJson(res, aiResponse.status, {
        error: body.error?.message || "DeepSeek API 调用失败",
        detail: body,
      });
      return;
    }

    const content = body.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(content);
    const operations = shouldSuppressOperations(prompt)
      ? []
      : Array.isArray(parsed.operations)
        ? parsed.operations
        : [];
    sendJson(res, 200, {
      reply: String(parsed.reply || "已处理。"),
      reasoningSummary: String(parsed.reasoning_summary || parsed.analysis_summary || "已根据当前项目、任务和表格结构完成需求判断。"),
      operations,
      model,
    });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "AI 处理失败" });
  }
}

async function handleTemplateFromDoc(req, res) {
  try {
    const { fileName, dataUrl, purpose } = await readJson(req);
    if (!fileName || !dataUrl) {
      sendJson(res, 400, { error: "缺少 Word 文件" });
      return;
    }
    if (!fileName.toLowerCase().endsWith(".docx")) {
      sendJson(res, 400, { error: "当前仅支持 .docx 格式" });
      return;
    }

    const base64 = String(dataUrl).includes(",") ? String(dataUrl).split(",").pop() : String(dataUrl);
    const buffer = Buffer.from(base64, "base64");
    const extractedText = extractDocxText(buffer).slice(0, 18000);
    if (!extractedText.trim()) {
      sendJson(res, 400, { error: "未能从 Word 文档中提取到正文" });
      return;
    }

    const aiTemplate = await generateTemplateWithAi({
      fileName,
      purpose,
      extractedText,
    });

    sendJson(res, 200, {
      title: aiTemplate.title,
      summary: aiTemplate.summary,
      text: aiTemplate.text,
      html: templateHtml(aiTemplate.title, aiTemplate.text, aiTemplate.summary),
      sourceTextLength: extractedText.length,
    });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Word 模板转换失败" });
  }
}

async function handleTemplateDocx(req, res) {
  try {
    const template = await readJson(req);
    const title = cleanDocxText(template.title || "ActFlow 模板");
    const fileName = safeDownloadName(`${title}.docx`);
    const buffer = buildTemplateDocxBuffer({
      title,
      summary: cleanDocxText(template.summary || "由 ActFlow 根据上传文档生成的可复用模板。"),
      text: normalizeTemplatePlaceholders(template.text || ""),
    });

    sendBinary(res, 200, buffer, {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "DOCX 模板生成失败" });
  }
}

async function generateTemplateWithAi({ fileName, purpose, extractedText }) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return localTemplateFallback(fileName, extractedText);
  }
  const model = process.env.DEEPSEEK_MODEL || "deepseek-v4-pro";
  const aiResponse = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      thinking: { type: "disabled" },
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: buildTemplateSystemPrompt(),
        },
        {
          role: "user",
          content: JSON.stringify({ fileName, purpose, extractedText }, null, 2),
        },
      ],
    }),
  });
  const body = await aiResponse.json().catch(() => ({}));
  if (!aiResponse.ok) {
    throw new Error(body.error?.message || "DeepSeek 模板转换失败");
  }
  const parsed = JSON.parse(body.choices?.[0]?.message?.content || "{}");
  return {
    title: String(parsed.title || fileName.replace(/\.docx$/i, "模板")),
    summary: String(parsed.summary || "已根据上传文档转换为可复用模板。"),
    text: String(parsed.template || parsed.text || ""),
  };
}

function buildTemplateSystemPrompt() {
  return `
你是 ActFlow 的 Word 模板转换助手。你必须只输出 JSON，不要输出 Markdown。

任务：
- 根据用户上传的 Word 文档正文，识别文档类型、结构和可复用字段。
- 将具体项目内容抽象成模板，但不要使用双大括号、花括号、高亮标记或 HTML。
- 可填写字段统一写成“字段名：________________”，例如“项目名称：________________”。
- 保留适合 Word/WPS A4 文档的章节结构、标题、表格语义和检查项。
- 不要编造原文不存在的业务细节，但可以补充合理的模板字段。
- 适合活动执行岗位使用，例如结案报告、执行方案、验收报告、复盘报告。

输出 JSON：
{
  "title": "模板标题，例如：活动结案报告模板",
  "summary": "一句话说明模板用途",
  "template": "完整模板正文，使用换行组织章节；字段必须写成 字段名：________________，禁止出现双大括号或任何花括号"
}
`.trim();
}

function localTemplateFallback(fileName, text) {
  const lines = text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 80);
  const title = fileName.replace(/\.docx$/i, "模板");
  const template = [
    `${title}`,
    "",
    "一、项目基本信息",
    "项目名称：________________",
    "客户名称：________________",
    "活动日期：________________",
    "活动地点：________________",
    "项目负责人：________________",
    "",
    "二、模板结构参考",
    ...lines.map((line) => line.replace(/\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?/g, "日期：________________")),
    "",
    "三、补充说明",
    "补充说明：________________",
  ].join("\n");
  return {
    title,
    summary: "未配置 AI Key 或 AI 不可用时，已基于文档正文生成基础模板。",
    text: template,
  };
}

function templateHtml(title, text, summary) {
  const generatedAt = new Date().toLocaleDateString("zh-CN");
  const sections = buildTemplateBlocks(text);
  return `
    <html>
      <head>
        <meta charset="UTF-8">
        <title>${escapeHtml(title)}</title>
        <style>
          @page { margin: 2.2cm 2cm; }
          body { font-family: "Microsoft YaHei", Arial, sans-serif; color: #111827; line-height: 1.75; font-size: 11pt; }
          .cover { border: 1px solid #d7deea; padding: 26px 28px; margin-bottom: 26px; background: #f8fafc; }
          .brand-line { color: #2f5bea; font-size: 10pt; font-weight: bold; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 16px; }
          h1 { text-align: center; font-size: 24pt; margin: 6px 0 12px; color: #0f172a; letter-spacing: 0; }
          .subtitle { text-align: center; color: #64748b; margin: 0 0 20px; font-size: 10.5pt; }
          .meta-table, .content-table { width: 100%; border-collapse: collapse; margin: 12px 0 18px; }
          .meta-table td { border: 1px solid #d7deea; padding: 8px 10px; font-size: 10.5pt; }
          .meta-table td:nth-child(odd), .field-name { background: #eef2ff; color: #1e3a8a; font-weight: bold; width: 20%; }
          .section { margin: 18px 0 20px; page-break-inside: avoid; }
          h2 { font-size: 15pt; color: #0f172a; margin: 18px 0 10px; padding: 0 0 6px; border-bottom: 2px solid #2f5bea; }
          p { margin: 7px 0; }
          .content-table td { border: 1px solid #d7deea; padding: 8px 10px; vertical-align: top; }
          .placeholder { color: #111827; background: transparent; font-weight: normal; padding: 0; }
          .footer-note { margin-top: 28px; padding-top: 10px; border-top: 1px solid #d7deea; color: #64748b; font-size: 9.5pt; }
        </style>
      </head>
      <body>
        <div class="cover">
          <div class="brand-line">ActFlow Template</div>
          <h1>${escapeHtml(title)}</h1>
          <p class="subtitle">${escapeHtml(summary || "由 ActFlow 根据上传文档生成的可复用模板。")}</p>
          <table class="meta-table">
            <tr><td>项目名称</td><td>________________</td><td>客户名称</td><td>________________</td></tr>
            <tr><td>活动日期</td><td>________________</td><td>活动地点</td><td>________________</td></tr>
            <tr><td>负责人</td><td>________________</td><td>生成日期</td><td>${escapeHtml(generatedAt)}</td></tr>
          </table>
        </div>
        <div class="content">${sections}</div>
        <div class="footer-note">提示：双大括号内容为可替换字段，填写时请保留章节结构并替换为实际项目内容。</div>
      </body>
    </html>
  `;
}

function buildTemplateBlocks(text) {
  const blocks = String(text || "")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  if (!blocks.length) return `<div class="section"><h2>一、模板内容</h2><p>________________</p></div>`;
  return blocks
    .map((block, index) => {
      const lines = block.split(/\n/).map((line) => line.trim()).filter(Boolean);
      const first = lines[0] || "";
      const isTitle = index === 0 && lines.length === 1;
      const isHeading = /^[一二三四五六七八九十]+、/.test(first) || /^\d+[.、]/.test(first);
      if (isTitle) return "";
      if (isHeading) return `<div class="section"><h2>${formatTemplateInline(first)}</h2>${formatTemplateLines(lines.slice(1))}</div>`;
      return `<div class="section">${formatTemplateLines(lines)}</div>`;
    })
    .join("");
}

function formatTemplateLines(lines) {
  if (!lines.length) return "";
  const keyValueLines = lines.filter((line) => /[:：]/.test(line));
  if (keyValueLines.length >= Math.max(2, Math.ceil(lines.length * 0.6))) {
    const rows = lines
      .map((line) => {
        const parts = line.split(/[:：]/);
        const key = parts.shift() || "";
        const value = parts.join("：") || "________________";
        return `<tr><td class="field-name">${formatTemplateInline(key)}</td><td>${formatTemplateInline(value)}</td></tr>`;
      })
      .join("");
    return `<table class="content-table">${rows}</table>`;
  }
  return lines.map((line) => `<p>${formatTemplateInline(line)}</p>`).join("");
}

function formatTemplateInline(value) {
  return escapeHtml(value)
    .replace(/([^\n：:]{1,30})[：:]\s*\{\{[^}]+\}\}/g, "$1：________________")
    .replace(/\{\{([^}]+)\}\}/g, "$1：________________")
    .replace(/[{}]/g, "");
}

function buildTemplateDocxBuffer({ title, summary, text }) {
  const generatedAt = new Date().toLocaleDateString("zh-CN");
  const normalizedText = normalizeTemplatePlaceholders(text);
  const documentXml = buildDocumentXml({
    title,
    summary,
    generatedAt,
    contentXml: buildTemplateContentXml(normalizedText, title),
  });

  return createZipArchive({
    "[Content_Types].xml": contentTypesXml(),
    "_rels/.rels": rootRelsXml(),
    "word/_rels/document.xml.rels": documentRelsXml(),
    "word/document.xml": documentXml,
    "word/styles.xml": stylesXml(),
  });
}

function buildDocumentXml({ title, summary, generatedAt, contentXml }) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${docxParagraph("ActFlow Template", { align: "center", size: 18, color: "475569", bold: true, spacingAfter: 120 })}
    ${docxParagraph(title, { align: "center", size: 32, bold: true, color: "111827", spacingAfter: 160 })}
    ${docxParagraph(summary, { align: "center", size: 20, color: "64748B", spacingAfter: 280 })}
    ${docxTable(
      [
        ["项目名称", "________________", "客户名称", "________________"],
        ["活动日期", "________________", "活动地点", "________________"],
        ["负责人", "________________", "生成日期", generatedAt],
      ],
      [1700, 2813, 1700, 2813],
      [0, 2]
    )}
    ${docxParagraph("", { spacingAfter: 120 })}
    ${contentXml}
    ${docxParagraph("填写说明：请在下划线处录入实际项目内容，保留章节结构后即可作为正式文档复用。", {
      size: 18,
      color: "64748B",
      spacingBefore: 220,
      borderTop: true,
    })}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

function buildTemplateContentXml(text, title) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => cleanDocxText(line).trim())
    .filter(Boolean)
    .filter((line, index) => !(index === 0 && line === title));

  if (!lines.length) {
    return `${docxHeading("一、模板内容")}${docxTable([["内容", "________________"]], [2200, 6826], [0])}`;
  }

  const xml = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (isDocxHeading(line)) {
      xml.push(docxHeading(line));
      continue;
    }
    if (isKeyValueLine(line)) {
      const rows = [];
      while (index < lines.length && isKeyValueLine(lines[index]) && !isDocxHeading(lines[index])) {
        const { key, value } = splitKeyValue(lines[index]);
        rows.push([key, value || "________________"]);
        index += 1;
      }
      index -= 1;
      xml.push(docxTable(rows, [2200, 6826], [0]));
      continue;
    }
    xml.push(docxParagraph(line, { size: 21, spacingAfter: 100 }));
  }

  return xml.join("");
}

function docxHeading(text) {
  return docxParagraph(text, {
    style: "Heading2",
    size: 26,
    bold: true,
    color: "111827",
    spacingBefore: 260,
    spacingAfter: 120,
    borderBottom: true,
  });
}

function docxParagraph(text, options = {}) {
  const pPr = [];
  const rPr = [];
  if (options.style) pPr.push(`<w:pStyle w:val="${xmlEscape(options.style)}"/>`);
  if (options.align) pPr.push(`<w:jc w:val="${xmlEscape(options.align)}"/>`);
  if (options.spacingBefore || options.spacingAfter) {
    pPr.push(`<w:spacing w:before="${options.spacingBefore || 0}" w:after="${options.spacingAfter || 0}" w:line="360" w:lineRule="auto"/>`);
  }
  if (options.borderBottom || options.borderTop) {
    pPr.push(`<w:pBdr>${options.borderTop ? '<w:top w:val="single" w:sz="4" w:space="8" w:color="CBD5E1"/>' : ""}${options.borderBottom ? '<w:bottom w:val="single" w:sz="8" w:space="6" w:color="CBD5E1"/>' : ""}</w:pBdr>`);
  }
  rPr.push('<w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="Microsoft YaHei"/>');
  if (options.bold) rPr.push("<w:b/>");
  if (options.size) rPr.push(`<w:sz w:val="${Number(options.size)}"/><w:szCs w:val="${Number(options.size)}"/>`);
  if (options.color) rPr.push(`<w:color w:val="${xmlEscape(options.color)}"/>`);
  return `<w:p>${pPr.length ? `<w:pPr>${pPr.join("")}</w:pPr>` : ""}<w:r><w:rPr>${rPr.join("")}</w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
}

function docxTable(rows, widths, labelColumns = []) {
  const grid = widths.map((width) => `<w:gridCol w:w="${width}"/>`).join("");
  const rowXml = rows
    .map((row) => {
      const cells = row
        .map((cell, index) => docxCell(String(cell || ""), widths[index] || widths[widths.length - 1], labelColumns.includes(index)))
        .join("");
      return `<w:tr>${cells}</w:tr>`;
    })
    .join("");

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="${widths.reduce((sum, width) => sum + width, 0)}" w:type="dxa"/>
      <w:tblLayout w:type="fixed"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="4" w:color="D7DEE8"/>
        <w:left w:val="single" w:sz="4" w:color="D7DEE8"/>
        <w:bottom w:val="single" w:sz="4" w:color="D7DEE8"/>
        <w:right w:val="single" w:sz="4" w:color="D7DEE8"/>
        <w:insideH w:val="single" w:sz="4" w:color="D7DEE8"/>
        <w:insideV w:val="single" w:sz="4" w:color="D7DEE8"/>
      </w:tblBorders>
      <w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:left w:w="130" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="130" w:type="dxa"/></w:tblCellMar>
    </w:tblPr>
    <w:tblGrid>${grid}</w:tblGrid>
    ${rowXml}
  </w:tbl>`;
}

function docxCell(text, width, isLabel) {
  return `<w:tc>
    <w:tcPr>
      <w:tcW w:w="${width}" w:type="dxa"/>
      ${isLabel ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>' : ""}
      <w:vAlign w:val="center"/>
    </w:tcPr>
    ${docxParagraph(text, { size: 20, bold: isLabel, color: isLabel ? "334155" : "111827", spacingAfter: 0 })}
  </w:tc>`;
}

function normalizeTemplatePlaceholders(value) {
  return cleanDocxText(value)
    .replace(/([^\r\n：:]{1,30})[：:]\s*\{\{[^}]+\}\}/g, "$1：________________")
    .replace(/\{\{([^}]+)\}\}/g, (_, name) => `${cleanDocxText(name).replace(/[：:]/g, "").trim() || "填写内容"}：________________`)
    .replace(/[{}]/g, "")
    .replace(/([：:])\s*$/gm, "$1________________")
    .replace(/\bTODO\b/gi, "________________");
}

function isDocxHeading(line) {
  return /^([一二三四五六七八九十]+[、.．]|[0-9]+[、.．])/.test(line);
}

function isKeyValueLine(line) {
  return /[:：]/.test(line) && line.length <= 120;
}

function splitKeyValue(line) {
  const parts = line.split(/[:：]/);
  const key = cleanDocxText(parts.shift() || "填写项").trim() || "填写项";
  const value = cleanDocxText(parts.join("：")).trim();
  return { key, value };
}

function cleanDocxText(value) {
  return String(value || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function safeDownloadName(value) {
  return cleanDocxText(value).replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim() || "ActFlow-template.docx";
}

function xmlEscape(value) {
  return cleanDocxText(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function contentTypesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;
}

function rootRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
}

function documentRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;
}

function stylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="Microsoft YaHei"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:color w:val="111827"/></w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr><w:spacing w:after="100" w:line="360" w:lineRule="auto"/></w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/><w:qFormat/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:outlineLvl w:val="1"/>
    <w:rPr><w:b/><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="Microsoft YaHei"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr>
  </w:style>
</w:styles>`;
}

function createZipArchive(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBuffer = Buffer.from(name, "utf8");
    const dataBuffer = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    const crc = crc32(dataBuffer);
    const { time, date } = dosTimeDate(new Date());
    const local = Buffer.alloc(30 + nameBuffer.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuffer.length, 18);
    local.writeUInt32LE(dataBuffer.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuffer.copy(local, 30);
    localParts.push(local, dataBuffer);

    const central = Buffer.alloc(46 + nameBuffer.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuffer.length, 20);
    central.writeUInt32LE(dataBuffer.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuffer.copy(central, 46);
    centralParts.push(central);
    offset += local.length + dataBuffer.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(centralParts.length, 8);
  end.writeUInt16LE(centralParts.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function dosTimeDate(date) {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

let crcTable;
function crc32(buffer) {
  if (!crcTable) {
    crcTable = Array.from({ length: 256 }, (_, index) => {
      let crc = index;
      for (let bit = 0; bit < 8; bit += 1) {
        crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
      }
      return crc >>> 0;
    });
  }
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function extractDocxText(buffer) {
  const files = unzipEntries(buffer);
  const names = Object.keys(files).filter((name) => /^word\/(document|header\d+|footer\d+)\.xml$/.test(name));
  return names
    .map((name) => xmlToText(files[name].toString("utf8")))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function unzipEntries(buffer) {
  const entries = {};
  let offset = 0;
  while (offset < buffer.length - 30) {
    const signature = buffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) {
      offset += 1;
      continue;
    }
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const fileNameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const fileName = buffer.slice(nameStart, nameStart + fileNameLength).toString("utf8");
    const dataStart = nameStart + fileNameLength + extraLength;
    const dataEnd = dataStart + compressedSize;
    const compressed = buffer.slice(dataStart, dataEnd);
    if (compressedSize > 0 && !fileName.endsWith("/")) {
      if (method === 0) entries[fileName] = compressed;
      if (method === 8) entries[fileName] = zlib.inflateRawSync(compressed);
    }
    offset = dataEnd;
  }
  return entries;
}

function xmlToText(xml) {
  return xml
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:br\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<\/w:tr>/g, "\n")
    .replace(/<\/w:tc>/g, "\t")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\t+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function shouldSuppressOperations(prompt) {
  return /只回复|不要写入|不写入|不修改|别修改|不要改|只分析|仅分析|测试一下|测试/.test(prompt);
}

function buildSystemPrompt() {
  return `
你是 ActFlow 活动执行工作台的 AI 执行助手。你必须只输出 JSON，不要输出 Markdown。

目标：
- 理解用户的活动执行需求。
- 生成可写入页面的数据操作。
- 如果用户说要询价某个具体产品或一批物料，优先向物料询价表 inquiry 写入专业行。
- 如果当前没有项目，可以先创建一个项目。
- 价格、供应商、交期等不确定时，写“待询”或“待确认”，不要编造确定价格。
- 如果用户明确说“只回复”“不要写入”“不修改页面”“只分析”“测试一下”，operations 必须返回空数组 []。
- 如果用户只是提问、咨询、让你解释，而没有要求生成/更新/添加内容，operations 必须返回空数组 []。
- reasoning_summary 是给用户看的“分析摘要/处理步骤”，必须简洁、可执行、面向业务，不要暴露内部草稿式推理。

只允许输出如下 JSON：
{
  "reasoning_summary": "用 2-5 条短句说明你如何理解需求、准备写入哪些内容、为什么这样处理。不要输出隐藏推理链，不要写长篇过程。",
  "reply": "给用户看的简短中文说明",
  "operations": [
    {
      "type": "create_project",
      "project": {
        "name": "项目名",
        "type": "发布会|展会|年会|路演|沙龙|开业活动|促销活动|会议会务",
        "client": "",
        "owner": "我",
        "start": "YYYY-MM-DD",
        "end": "YYYY-MM-DD",
        "status": "进行中",
        "modules": ["execution","inquiry","assignment","budget","material"],
        "notes": ""
      }
    },
    {
      "type": "add_task",
      "projectId": "已有项目 id；没有就省略",
      "task": {
        "title": "任务名",
        "start": "YYYY-MM-DD",
        "due": "YYYY-MM-DD",
        "priority": "高|中|低",
        "status": "未开始|进行中|已完成",
        "owner": "我",
        "risk": false,
        "note": ""
      }
    },
    {
      "type": "add_table_rows",
      "projectId": "已有项目 id；没有就省略",
      "module": "execution|inquiry|assignment|budget|material",
      "rows": [
        {
          "物料/服务": "",
          "规格": "",
          "供应商": "",
          "单价": "",
          "数量": "",
          "总价": "",
          "是否下单": "否",
          "付款状态": "未付款",
          "备注": ""
        }
      ]
    },
    {
      "type": "update_project_note",
      "projectId": "已有项目 id；没有就省略",
      "note": "补充说明"
    }
  ]
}

表格模块字段：
- execution：阶段、执行事项、负责人、开始日期、截止日期、状态、备注
- inquiry：物料/服务、规格、供应商、单价、数量、总价、是否下单、付款状态、备注
- assignment：任务、负责人、协作方、开始日期、截止日期、优先级、状态、备注
- budget：费用类别、项目、预算金额、实际金额、付款状态、发票状态、备注
- material：物料名称、规格、数量、单位、到货日期、存放位置、状态、备注
`.trim();
}

function loadEnvFile() {
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !process.env[key]) process.env[key] = value;
  }
}

server.listen(port, "127.0.0.1", () => {
  console.log(`ActFlow running at http://127.0.0.1:${port}`);
});
