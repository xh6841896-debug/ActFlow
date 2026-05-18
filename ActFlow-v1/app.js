const STORAGE_KEY = "actflow.mvp.state.v2";

const ACTIVITY_TYPES = ["发布会", "展会", "年会", "路演", "沙龙", "开业活动", "促销活动", "会议会务"];

const MODULES = {
  execution: {
    label: "项目执行表",
    en: "Project Execution Sheet",
    columns: ["阶段", "执行事项", "负责人", "开始日期", "截止日期", "状态", "备注"],
    sample: ["前期筹备", "", "", "", "", "未开始", ""],
  },
  inquiry: {
    label: "物料询价表",
    en: "Material Quotation Sheet",
    columns: ["物料/服务", "规格", "供应商", "单价", "数量", "总价", "是否下单", "付款状态", "备注"],
    sample: ["", "", "", "", "", "", "否", "未付款", ""],
  },
  assignment: {
    label: "任务分工表",
    en: "Task Assignment Sheet",
    columns: ["任务", "负责人", "协作方", "开始日期", "截止日期", "优先级", "状态", "备注"],
    sample: ["", "", "", "", "", "中", "未开始", ""],
  },
  budget: {
    label: "费用预算表",
    en: "Budget Control Sheet",
    columns: ["费用类别", "项目", "预算金额", "实际金额", "付款状态", "发票状态", "备注"],
    sample: ["", "", "", "", "未付款", "未开票", ""],
  },
  material: {
    label: "物料清单表",
    en: "Material Checklist",
    columns: ["物料名称", "规格", "数量", "单位", "到货日期", "存放位置", "状态", "备注"],
    sample: ["", "", "", "", "", "", "待确认", ""],
  },
};

const COLUMN_EN = {
  阶段: "Phase",
  执行事项: "Action Item",
  负责人: "Owner",
  开始日期: "Start Date",
  截止日期: "Due Date",
  状态: "Status",
  备注: "Notes",
  "物料/服务": "Item / Service",
  规格: "Specification",
  供应商: "Vendor",
  单价: "Unit Price",
  数量: "Qty",
  总价: "Amount",
  是否下单: "Ordered",
  付款状态: "Payment",
  任务: "Task",
  协作方: "Support",
  优先级: "Priority",
  费用类别: "Category",
  项目: "Item",
  预算金额: "Budget",
  实际金额: "Actual",
  发票状态: "Invoice",
  物料名称: "Material",
  单位: "Unit",
  到货日期: "Arrival Date",
  存放位置: "Location",
};

const PRIORITY_WEIGHT = { 高: 3, 中: 2, 低: 1 };
const STATUS_DONE = "已完成";

const icons = {
  dashboard: path("M4 13h7V4H4v9Zm9 7h7V4h-7v16ZM4 20h7v-5H4v5Z"),
  projects: path("M4 6h16v12H4z M4 10h16 M8 6v12"),
  tasks: path("M5 7h14 M5 12h14 M5 17h14 M3 7h.01 M3 12h.01 M3 17h.01"),
  table: path("M4 5h16v14H4z M4 10h16 M4 15h16 M10 5v14 M15 5v14"),
  files: path("M7 3h7l5 5v13H7z M14 3v6h5"),
  report: path("M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4"),
  ai: path("M12 3l1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3Z M5 15l.9 2.1L8 18l-2.1.9L5 21l-.9-2.1L2 18l2.1-.9L5 15Z M19 14l.8 1.8L22 17l-2.2 1.2L19 20l-.8-1.8L16 17l2.2-1.2L19 14Z"),
  plus: path("M12 5v14 M5 12h14"),
  download: path("M12 4v10 M8 10l4 4 4-4 M5 20h14"),
  upload: path("M12 20V10 M8 14l4-4 4 4 M5 4h14"),
  trash: path("M5 7h14 M10 11v6 M14 11v6 M8 7l1-3h6l1 3 M7 7l1 13h8l1-13"),
  up: path("M6 14l6-6 6 6"),
  down: path("M6 10l6 6 6-6"),
  check: path("M5 12l4 4 10-10"),
};

function path(d) {
  return `<svg class="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="${d}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function bilingualHeader(column) {
  return `${column} / ${COLUMN_EN[column] || column}`;
}

function renderBilingualHeader(column) {
  return `<span class="th-cn">${escapeHtml(column)}</span><span class="th-en">${escapeHtml(COLUMN_EN[column] || "")}</span>`;
}

function emptyRows(moduleKey, count = 6) {
  const module = MODULES[moduleKey];
  return Array.from({ length: count }, (_, index) => {
    const row = {};
    module.columns.forEach((col, colIndex) => {
      row[col] = index === 0 ? module.sample[colIndex] || "" : "";
    });
    return row;
  });
}

function createTables(modules) {
  return modules.reduce((tables, key) => {
    tables[key] = emptyRows(key);
    return tables;
  }, {});
}

function defaultState() {
  return {
    view: "dashboard",
    selectedProjectId: "",
    selectedModule: "execution",
    taskSortMode: "smart",
    modal: null,
    toast: "",
    aiBusy: false,
    aiDraft: "",
    aiMessages: [],
    meta: { hasUserData: false, initializedAt: new Date().toISOString() },
    projects: [],
    tasks: [],
    files: [],
    templates: [],
    templateBusy: false,
  };
}

let state = loadState();
saveState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (isSeedState(parsed)) return defaultState();
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      aiBusy: false,
      aiDraft: "",
      aiMessages: parsed.aiMessages || [],
      templates: parsed.templates || [],
      templateBusy: false,
      meta: { ...base.meta, ...(parsed.meta || {}), hasUserData: Boolean(parsed.meta?.hasUserData || parsed.projects?.length || parsed.tasks?.length || parsed.files?.length) },
    };
  } catch {
    return defaultState();
  }
}

function isSeedState(parsed) {
  if (parsed?.meta?.hasUserData) return false;
  const projectNames = (parsed?.projects || []).map((project) => project.name);
  return projectNames.length === 1 && projectNames[0] === "新品发布会执行" && (parsed?.tasks || []).length === 3;
}

function saveState() {
  state.meta = {
    ...(state.meta || {}),
    hasUserData: Boolean(state.projects.length || state.tasks.length || state.files.length || state.aiMessages.length || state.templates.length),
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function setState(patch) {
  state = { ...state, ...patch };
  saveState();
  render();
}

function toast(message) {
  state.toast = message;
  render();
  window.clearTimeout(window.__actflowToast);
  window.__actflowToast = window.setTimeout(() => {
    state.toast = "";
    render();
  }, 2200);
}

function getProject(id = state.selectedProjectId) {
  return state.projects.find((project) => project.id === id) || state.projects[0];
}

function projectTasks(projectId) {
  return state.tasks.filter((task) => task.projectId === projectId);
}

function calcProgress(projectId) {
  const tasks = projectTasks(projectId);
  if (!tasks.length) return 0;
  const done = tasks.filter((task) => task.status === STATUS_DONE).length;
  return Math.round((done / tasks.length) * 100);
}

function isOverdue(task) {
  return task.status !== STATUS_DONE && task.due && task.due < todayISO();
}

function isDueSoon(task) {
  return task.status !== STATUS_DONE && task.due && task.due <= addDays(2);
}

function sortTasks(tasks) {
  const clone = [...tasks];
  if (state.taskSortMode === "manual") {
    return clone.sort((a, b) => (a.order || 0) - (b.order || 0));
  }
  return clone.sort((a, b) => {
    if (Number(b.risk) !== Number(a.risk)) return Number(b.risk) - Number(a.risk);
    if ((PRIORITY_WEIGHT[b.priority] || 0) !== (PRIORITY_WEIGHT[a.priority] || 0)) {
      return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
    }
    return String(a.due || "9999-12-31").localeCompare(String(b.due || "9999-12-31"));
  });
}

function currentAlerts() {
  const taskAlerts = state.tasks
    .filter((task) => task.risk || isDueSoon(task) || isOverdue(task))
    .map((task) => ({
      id: task.id,
      title: task.risk ? `风险任务：${task.title}` : `临近截止：${task.title}`,
      detail: `${getProject(task.projectId)?.name || "未归属项目"} · 截止 ${task.due || "未设置"}`,
      tone: task.risk || isOverdue(task) ? "risk" : "medium",
    }));

  const projectAlerts = state.projects
    .filter((project) => project.end && project.end <= addDays(3) && calcProgress(project.id) < 100)
    .map((project) => ({
      id: project.id,
      title: `项目即将到期：${project.name}`,
      detail: `结束日期 ${project.end} · 当前进度 ${calcProgress(project.id)}%`,
      tone: "medium",
    }));

  return [...taskAlerts, ...projectAlerts].slice(0, 8);
}

function render() {
  const app = document.querySelector("#app");
  app.innerHTML = `
    <div class="app-shell" data-view="${state.view}">
      ${renderSidebar()}
      <main class="main">
        ${renderTopbar()}
        ${renderView()}
      </main>
      ${renderModal()}
      ${state.toast ? `<div class="toast">${escapeHtml(state.toast)}</div>` : ""}
    </div>
  `;
  bindFileInputs();
}

function renderSidebar() {
  const nav = [
    ["dashboard", "工作台", icons.dashboard],
    ["projects", "项目", icons.projects],
    ["tasks", "待办", icons.tasks],
    ["tables", "表格", icons.table],
    ["files", "文件", icons.files],
    ["report", "汇报", icons.report],
    ["ai", "AI", icons.ai],
  ];
  return `
    <aside class="side-nav">
      <div class="brand">
        <div class="brand-mark">A</div>
        <div>
          <div class="brand-title">ActFlow</div>
          <div class="brand-subtitle">活动执行工作台</div>
        </div>
      </div>
      <nav class="nav-list">
        ${nav
          .map(
            ([key, label, icon]) => `
            <button class="nav-button ${state.view === key ? "active" : ""}" data-action="view" data-view="${key}">
              ${icon}<span>${label}</span>
            </button>
          `
          )
          .join("")}
      </nav>
    </aside>
  `;
}

function renderTopbar() {
  const titles = {
    dashboard: ["工作台", "今日待办、风险提醒、进度和汇报入口。"],
    projects: ["项目中心", "创建活动项目，选择活动类型和需要生成的执行模块。"],
    tasks: ["事件待办", "按风险、优先级、截止日期和手动排序管理每日执行事项。"],
    tables: ["表格中心", "编辑项目执行、询价、分工、预算和物料清单，并导出 CSV 或 Excel 可打开文件。"],
    files: ["资料沉淀", "上传并保存项目相关资料，建立自己的活动执行档案。"],
    report: ["项目汇报", "根据当前项目进度、待办、风险和费用自动生成汇报。"],
    ai: ["AI 处理台", "调用 DeepSeek V4 Pro，根据你的指令生成项目、待办、询价表和汇报内容。"],
  };
  const [title, subtitle] = titles[state.view];
  return `
    <div class="topbar">
      <div>
        <h1 class="page-title">${title}</h1>
        <p class="page-subtitle">${subtitle}</p>
      </div>
      <div class="top-actions">
        <button class="btn" data-action="open-modal" data-modal="task">${icons.plus}新待办</button>
        <button class="btn primary" data-action="open-modal" data-modal="project">${icons.plus}新项目</button>
      </div>
    </div>
  `;
}

function renderView() {
  const views = {
    dashboard: renderDashboard,
    projects: renderProjects,
    tasks: renderTasks,
    tables: renderTables,
    files: renderFiles,
    report: renderReport,
    ai: renderAi,
  };
  return views[state.view]();
}

function renderDashboard() {
  const totalTasks = state.tasks.length;
  const doneTasks = state.tasks.filter((task) => task.status === STATUS_DONE).length;
  const riskTasks = state.tasks.filter((task) => task.risk || isOverdue(task)).length;
  const avgProgress = state.projects.length
    ? Math.round(state.projects.reduce((sum, project) => sum + calcProgress(project.id), 0) / state.projects.length)
    : 0;
  const todayTasks = sortTasks(state.tasks.filter((task) => task.status !== STATUS_DONE)).slice(0, 6);
  const alerts = currentAlerts();

  return `
    <div class="grid stats">
      ${stat("项目数量", state.projects.length, "浏览器本地保存")}
      ${stat("任务完成", `${doneTasks}/${totalTasks}`, "按已完成状态统计")}
      ${stat("风险提醒", riskTasks, "风险和延期会靠前显示")}
      ${stat("平均进度", `${avgProgress}%`, "来自项目任务完成率")}
    </div>

    <div class="grid two section">
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">今日待办</h2>
          <button class="btn small" data-action="view" data-view="tasks">查看全部</button>
        </div>
        <div class="panel-body">
          ${todayTasks.length ? `<div class="task-list">${todayTasks.map(renderTaskRow).join("")}</div>` : empty("今天没有待处理任务")}
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">消息提醒</h2>
          <button class="btn small" data-action="view" data-view="report">生成汇报</button>
        </div>
        <div class="panel-body">
          ${
            alerts.length
              ? `<div class="alert-list">${alerts
                  .map(
                    (alert) => `
                    <div class="alert-row">
                      <div class="row-head">
                        <div>
                          <div class="row-title">${escapeHtml(alert.title)}</div>
                          <div class="meta-line">${escapeHtml(alert.detail)}</div>
                        </div>
                        <span class="tag ${alert.tone}">${alert.tone === "risk" ? "风险" : "提醒"}</span>
                      </div>
                    </div>
                  `
                  )
                  .join("")}</div>`
              : empty("暂无风险或临近截止提醒")
          }
        </div>
      </section>
    </div>

    <section class="panel section">
      <div class="panel-header">
        <h2 class="panel-title">项目列表</h2>
        <button class="btn small" data-action="view" data-view="projects">管理项目</button>
      </div>
      <div class="panel-body">
        ${state.projects.length ? `<div class="project-list">${state.projects.map(renderProjectCard).join("")}</div>` : empty("从空白开始。你可以手动创建项目，也可以让 AI 生成询价表、任务和项目记录。")}
      </div>
    </section>
  `;
}

function stat(label, value, note) {
  return `
    <div class="stat-card">
      <div class="stat-label">${label}</div>
      <div class="stat-value">${value}</div>
      <div class="stat-note">${note}</div>
    </div>
  `;
}

function renderProjects() {
  return `
    <div class="grid two">
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">项目列表</h2>
          <button class="btn small primary" data-action="open-modal" data-modal="project">${icons.plus}创建</button>
        </div>
        <div class="panel-body">
          ${state.projects.length ? `<div class="project-list">${state.projects.map(renderProjectCard).join("")}</div>` : empty("还没有项目，先创建一个活动项目")}
        </div>
      </section>
      ${renderProjectDetail()}
    </div>
  `;
}

function renderProjectCard(project) {
  const progress = calcProgress(project.id);
  const tasks = projectTasks(project.id);
  const risks = tasks.filter((task) => task.risk || isOverdue(task)).length;
  return `
    <article class="project-card ${project.id === state.selectedProjectId ? "selected" : ""}" data-action="select-project" data-id="${project.id}">
      <div class="project-head">
        <div>
          <div class="project-name">${escapeHtml(project.name)}</div>
          <div class="meta-line">
            <span>${escapeHtml(project.type)}</span>
            <span>${escapeHtml(project.client || "未填写客户")}</span>
            <span>${escapeHtml(project.start || "未设开始")} 至 ${escapeHtml(project.end || "未设结束")}</span>
          </div>
        </div>
        <span class="tag ${risks ? "risk" : "progress"}">${risks ? `${risks} 个风险` : project.status}</span>
      </div>
      <div class="progress-shell"><div class="progress-bar" style="width:${progress}%"></div></div>
      <div class="meta-line">
        <span>进度 ${progress}%</span>
        <span>任务 ${tasks.filter((task) => task.status === STATUS_DONE).length}/${tasks.length}</span>
        <span>模块 ${project.modules.map((key) => MODULES[key]?.label).filter(Boolean).join("、")}</span>
      </div>
    </article>
  `;
}

function renderProjectDetail() {
  const project = getProject();
  if (!project) return `<section class="panel"><div class="panel-body">${empty("请选择一个项目")}</div></section>`;
  const tasks = projectTasks(project.id);
  return `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">项目详情</h2>
        <button class="btn small danger" data-action="delete-project" data-id="${project.id}">${icons.trash}删除</button>
      </div>
      <div class="panel-body grid">
        <div>
          <div class="project-name">${escapeHtml(project.name)}</div>
          <div class="meta-line">
            <span>${escapeHtml(project.type)}</span>
            <span>客户：${escapeHtml(project.client || "未填写")}</span>
            <span>负责人：${escapeHtml(project.owner || "可选")}</span>
          </div>
        </div>
        <div class="progress-shell"><div class="progress-bar" style="width:${calcProgress(project.id)}%"></div></div>
        <div class="meta-line">
          <span>周期：${escapeHtml(project.start || "未设")} 至 ${escapeHtml(project.end || "未设")}</span>
          <span>状态：${escapeHtml(project.status)}</span>
          <span>任务：${tasks.length}</span>
        </div>
        <div class="report-box">${escapeHtml(project.notes || "暂无项目说明。")}</div>
        ${renderGantt(project.id)}
      </div>
    </section>
  `;
}

function renderTasks() {
  const selectedId = state.selectedProjectId;
  const tasks = sortTasks(state.tasks);
  return `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">待办列表</h2>
        <div class="toolbar">
          <select class="field-select" data-action="sort-mode">
            <option value="smart" ${state.taskSortMode === "smart" ? "selected" : ""}>智能排序</option>
            <option value="manual" ${state.taskSortMode === "manual" ? "selected" : ""}>手动排序</option>
          </select>
          <button class="btn small primary" data-action="open-modal" data-modal="task">${icons.plus}新增待办</button>
        </div>
      </div>
      <div class="panel-body">
        <div class="toolbar section">
          ${state.projects
            .map(
              (project) => `
              <button class="tab ${selectedId === project.id ? "active" : ""}" data-action="select-project" data-id="${project.id}">
                ${escapeHtml(project.name)}
              </button>
            `
            )
            .join("")}
        </div>
        <div class="task-list section">
          ${tasks.length ? tasks.map(renderTaskRow).join("") : empty("暂无待办")}
        </div>
      </div>
    </section>
  `;
}

function renderTaskRow(task) {
  const project = getProject(task.projectId);
  return `
    <div class="task-row">
      <div>
        <div class="row-head">
          <div>
            <div class="row-title">${escapeHtml(task.title)}</div>
            <div class="meta-line">
              <span>${escapeHtml(project?.name || "未归属项目")}</span>
              <span>开始 ${escapeHtml(task.start || "未设")}</span>
              <span>截止 ${escapeHtml(task.due || "未设")}</span>
              ${task.owner ? `<span>负责人 ${escapeHtml(task.owner)}</span>` : ""}
            </div>
          </div>
          <div class="toolbar">
            <span class="tag ${priorityClass(task.priority)}">${escapeHtml(task.priority)}</span>
            <span class="tag ${task.status === STATUS_DONE ? "done" : "progress"}">${escapeHtml(task.status)}</span>
            ${task.risk ? `<span class="tag risk">风险</span>` : ""}
            ${isOverdue(task) ? `<span class="tag risk">延期</span>` : ""}
          </div>
        </div>
        ${task.note ? `<div class="meta-line">${escapeHtml(task.note)}</div>` : ""}
      </div>
      <div class="task-actions">
        <button class="icon-button" title="上移" data-action="move-task" data-id="${task.id}" data-dir="-1">${icons.up}</button>
        <button class="icon-button" title="下移" data-action="move-task" data-id="${task.id}" data-dir="1">${icons.down}</button>
        <button class="icon-button" title="完成" data-action="toggle-task" data-id="${task.id}">${icons.check}</button>
        <button class="icon-button" title="删除" data-action="delete-task" data-id="${task.id}">${icons.trash}</button>
      </div>
    </div>
  `;
}

function priorityClass(priority) {
  if (priority === "高") return "high";
  if (priority === "中") return "medium";
  return "low";
}

function renderTables() {
  const project = getProject();
  if (!project) return empty("请先创建项目");
  const moduleKeys = project.modules.filter((key) => MODULES[key]);
  const currentKey = moduleKeys.includes(state.selectedModule) ? state.selectedModule : moduleKeys[0];
  state.selectedModule = currentKey;
  const module = MODULES[currentKey];
  const rows = project.tables[currentKey] || [];
  return `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">${escapeHtml(project.name)} · 表格中心</h2>
        <div class="toolbar">
          <button class="btn small" data-action="export-csv" data-module="${currentKey}">${icons.download}CSV</button>
          <button class="btn small" data-action="export-xls" data-module="${currentKey}">${icons.download}Excel</button>
          <button class="btn small primary" data-action="add-row" data-module="${currentKey}">${icons.plus}新增行</button>
        </div>
      </div>
      <div class="panel-body">
        <div class="toolbar">
          ${state.projects
            .map(
              (item) => `
              <button class="tab ${item.id === project.id ? "active" : ""}" data-action="select-project" data-id="${item.id}">
                ${escapeHtml(item.name)}
              </button>
            `
            )
            .join("")}
        </div>
        <div class="tabs section">
          ${moduleKeys
            .map(
              (key) => `
              <button class="tab ${key === currentKey ? "active" : ""}" data-action="select-module" data-module="${key}">
                <span>${escapeHtml(MODULES[key].label)}</span><span class="tab-sub">${escapeHtml(MODULES[key].en)}</span>
              </button>
            `
            )
            .join("")}
        </div>
        <div class="table-wrap section">
          <table>
            <thead>
              <tr>
                ${module.columns.map((col) => `<th>${renderBilingualHeader(col)}</th>`).join("")}
                <th><span class="th-cn">操作</span><span class="th-en">Action</span></th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (row, rowIndex) => `
                  <tr>
                    ${module.columns
                      .map(
                        (col) => `
                        <td contenteditable="true" data-table-cell="true" data-module="${currentKey}" data-row="${rowIndex}" data-col="${escapeHtml(col)}">${escapeHtml(row[col] || "")}</td>
                      `
                      )
                      .join("")}
                    <td><button class="btn small danger" data-action="delete-row" data-module="${currentKey}" data-row="${rowIndex}">删除</button></td>
                  </tr>
                `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `;
}

function renderFiles() {
  const project = getProject();
  const files = state.files.filter((file) => !project || file.projectId === project.id);
  return `
    <div class="grid two">
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">项目资料</h2>
          <label class="btn primary">
            ${icons.upload}上传文件
            <input class="hidden" type="file" id="fileUploader" multiple />
          </label>
        </div>
        <div class="panel-body">
          <div class="toolbar">
            ${state.projects
              .map(
                (item) => `
                <button class="tab ${item.id === state.selectedProjectId ? "active" : ""}" data-action="select-project" data-id="${item.id}">
                  ${escapeHtml(item.name)}
                </button>
              `
              )
              .join("")}
          </div>
          <div class="file-list section">
            ${
              files.length
                ? files
                    .map(
                      (file) => `
                      <div class="file-row">
                        <div class="row-head">
                          <div>
                            <div class="row-title">${escapeHtml(file.name)}</div>
                            <div class="meta-line">
                              <span>${escapeHtml(file.type || "未知类型")}</span>
                              <span>${formatBytes(file.size)}</span>
                              <span>${escapeHtml(file.uploadedAt.slice(0, 10))}</span>
                            </div>
                          </div>
                          <div class="toolbar">
                            <button class="btn small" data-action="download-file" data-id="${file.id}">${icons.download}下载</button>
                            <button class="btn small danger" data-action="delete-file" data-id="${file.id}">${icons.trash}删除</button>
                          </div>
                        </div>
                      </div>
                    `
                    )
                    .join("")
                : empty("当前项目还没有上传资料")
            }
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">AI Word 模板转换</h2>
          <label class="btn primary ${state.templateBusy ? "disabled" : ""}">
            ${icons.upload}${state.templateBusy ? "转换中..." : "上传 Word"}
            <input class="hidden" type="file" id="templateUploader" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" ${state.templateBusy ? "disabled" : ""} />
          </label>
        </div>
        <div class="panel-body">
          <div class="template-drop">
            <div class="row-title">上传结案报告、执行方案等 Word 文档</div>
            <div class="meta-line">AI 会提取结构，生成可填写字段，例如：项目名称、客户名称、活动日期、执行总结；下载为 WPS 友好的 A4 原生 DOCX。</div>
          </div>
          <div class="file-list section">
            ${
              state.templates.length
                ? state.templates
                    .map(
                      (template) => `
                      <div class="file-row template-row">
                        <div class="row-head">
                          <div>
                            <div class="row-title">${escapeHtml(template.title)}</div>
                            <div class="meta-line">
                              <span>来源：${escapeHtml(template.sourceName)}</span>
                              <span>${escapeHtml(template.createdAt.slice(0, 10))}</span>
                              <span>${template.sourceTextLength || 0} 字</span>
                            </div>
                            ${template.summary ? `<div class="meta-line">${escapeHtml(template.summary)}</div>` : ""}
                          </div>
                          <div class="toolbar">
                            <button class="btn small primary" data-action="download-template" data-id="${template.id}">${icons.download}下载模板</button>
                            <button class="btn small danger" data-action="delete-template" data-id="${template.id}">${icons.trash}删除</button>
                          </div>
                        </div>
                      </div>
                    `
                    )
                    .join("")
                : empty("还没有模板。上传 .docx 后，AI 会转换成可下载模板。")
            }
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderReport() {
  const project = getProject();
  if (!project) return empty("请先创建项目");
  const report = buildReport(project);
  return `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">${escapeHtml(project.name)} · 项目进度汇报</h2>
        <div class="toolbar">
          <button class="btn small" data-action="export-report-txt">${icons.download}文本</button>
          <button class="btn small primary" data-action="export-report-doc">${icons.download}Word</button>
        </div>
      </div>
      <div class="panel-body">
        <div class="toolbar">
          ${state.projects
            .map(
              (item) => `
              <button class="tab ${item.id === project.id ? "active" : ""}" data-action="select-project" data-id="${item.id}">
                ${escapeHtml(item.name)}
              </button>
            `
            )
            .join("")}
        </div>
        <div class="report-box section">${escapeHtml(report)}</div>
      </div>
    </section>
  `;
}

function renderAi() {
  const messages = state.aiMessages || [];
  return `
    <div class="grid two ai-layout">
      <section class="panel ai-panel">
        <div class="panel-header">
          <h2 class="panel-title">DeepSeek AI 助手</h2>
          <span class="tag progress">V4 Pro</span>
        </div>
        <div class="panel-body">
          <div class="ai-examples">
            <button class="ai-example" data-action="ai-example" data-prompt="我要询价一批 300 人发布会使用的签到手环、工作证、手提袋和瓶装水，请生成物料询价表，并给我几个执行待办。">生成询价表</button>
            <button class="ai-example" data-action="ai-example" data-prompt="帮我为一场客户沙龙生成项目、任务分工表和未来 7 天待办。">生成项目计划</button>
            <button class="ai-example" data-action="ai-example" data-prompt="根据当前项目进度，帮我补充风险事项和下一步跟进任务。">识别风险</button>
          </div>
          <div class="ai-chat">
            ${
              messages.length
                ? messages
                    .map(
                      (message) => `
                      <div class="ai-message ${message.role}">
                        <div class="ai-role">${message.role === "user" ? "你" : "AI"}</div>
                        ${message.reasoning ? `<div class="ai-thinking"><strong>分析摘要</strong><span>${escapeHtml(message.reasoning)}</span></div>` : ""}
                        <div class="ai-bubble">${escapeHtml(message.content)}</div>
                      </div>
                    `
                    )
                    .join("")
                : `<div class="empty">告诉 AI 你要处理什么。例如：“帮我询价罗技 Spotlight 翻页笔 20 支，生成询价表和待办”。</div>`
            }
          </div>
          <form class="ai-compose" data-form="ai">
            <textarea name="prompt" ${state.aiBusy ? "disabled" : ""} placeholder="输入你的执行需求，AI 会生成项目、任务或表格内容，并写入页面。">${escapeHtml(state.aiDraft || "")}</textarea>
            <div class="ai-compose-actions">
              <span class="ai-hint">API Key 放在本地服务环境变量 DEEPSEEK_API_KEY 中。</span>
              <button class="btn primary" type="submit" ${state.aiBusy ? "disabled" : ""}>${state.aiBusy ? "处理中..." : "发送给 AI"}</button>
            </div>
          </form>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">AI 可修改的内容</h2>
          <button class="btn small" data-action="view" data-view="tables">查看表格</button>
        </div>
        <div class="panel-body">
          <div class="ai-capability-list">
            <div class="ai-capability"><strong>项目</strong><span>创建活动项目、选择活动类型和默认模块。</span></div>
            <div class="ai-capability"><strong>待办</strong><span>生成事件待办、优先级、截止日期、风险标记。</span></div>
            <div class="ai-capability"><strong>表格</strong><span>向项目执行表、物料询价表、任务分工表、费用预算表、物料清单表追加行。</span></div>
            <div class="ai-capability"><strong>汇报</strong><span>结合现有项目数据，给出进度汇报和下一步建议。</span></div>
          </div>
          <div class="report-box section">${escapeHtml(renderAiStateSummary())}</div>
        </div>
      </section>
    </div>
  `;
}

function renderGantt(projectId) {
  const tasks = projectTasks(projectId).filter((task) => task.start || task.due);
  if (!tasks.length) return empty("暂无可展示的甘特图任务");
  const dates = tasks.flatMap((task) => [task.start, task.due].filter(Boolean)).map((date) => new Date(date).getTime());
  const min = Math.min(...dates);
  const max = Math.max(...dates);
  const span = Math.max(max - min, 86400000);
  return `
    <div class="gantt">
      ${tasks
        .map((task) => {
          const start = new Date(task.start || task.due).getTime();
          const end = new Date(task.due || task.start).getTime();
          const left = Math.max(0, Math.round(((Math.min(start, end) - min) / span) * 100));
          const width = Math.max(8, Math.round((Math.max(86400000, Math.abs(end - start)) / span) * 100));
          return `
            <div class="gantt-row">
              <div class="gantt-label" title="${escapeHtml(task.title)}">${escapeHtml(task.title)}</div>
              <div class="gantt-track">
                <div class="gantt-bar ${task.risk || isOverdue(task) ? "risk" : ""}" style="left:${left}%;width:${Math.min(width, 100 - left)}%"></div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderModal() {
  if (!state.modal) return "";
  if (state.modal === "project") return renderProjectModal();
  if (state.modal === "task") return renderTaskModal();
  return "";
}

function renderProjectModal() {
  return `
    <div class="modal-backdrop">
      <form class="modal" data-form="project">
        <div class="modal-header">
          <h2 class="panel-title">创建活动项目</h2>
          <button type="button" class="icon-button" data-action="close-modal">×</button>
        </div>
        <div class="panel-body">
          <div class="form-grid">
            <div class="field">
              <label>项目名称</label>
              <input name="name" required placeholder="例如：新品发布会执行" />
            </div>
            <div class="field">
              <label>活动类型</label>
              <select name="type">${ACTIVITY_TYPES.map((type) => `<option>${type}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label>客户</label>
              <input name="client" placeholder="可选" />
            </div>
            <div class="field">
              <label>负责人</label>
              <input name="owner" placeholder="可选" />
            </div>
            <div class="field">
              <label>开始日期</label>
              <input name="start" type="date" value="${todayISO()}" />
            </div>
            <div class="field">
              <label>结束日期</label>
              <input name="end" type="date" value="${addDays(14)}" />
            </div>
            <div class="field full">
              <div class="check-group-label">生成模块</div>
              <div class="check-grid">
                ${Object.entries(MODULES)
                  .map(
                    ([key, module]) => `
                    <label class="check-item">
                      <input type="checkbox" name="modules" value="${key}" checked />
                      ${escapeHtml(module.label)}
                    </label>
                  `
                  )
                  .join("")}
              </div>
            </div>
            <div class="field full">
              <label>项目说明</label>
              <textarea name="notes" placeholder="记录活动规模、客户要求、重点风险等"></textarea>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">取消</button>
          <button class="btn primary" type="submit">生成项目和空白表格</button>
        </div>
      </form>
    </div>
  `;
}

function renderTaskModal() {
  const project = getProject();
  return `
    <div class="modal-backdrop">
      <form class="modal" data-form="task">
        <div class="modal-header">
          <h2 class="panel-title">新增事件待办</h2>
          <button type="button" class="icon-button" data-action="close-modal">×</button>
        </div>
        <div class="panel-body">
          <div class="form-grid three">
            <div class="field full">
              <label>任务名</label>
              <input name="title" required placeholder="例如：完成物料供应商询价" />
            </div>
            <div class="field">
              <label>所属项目</label>
              <select name="projectId">
                ${state.projects.map((item) => `<option value="${item.id}" ${project?.id === item.id ? "selected" : ""}>${escapeHtml(item.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label>开始日期</label>
              <input name="start" type="date" value="${todayISO()}" />
            </div>
            <div class="field">
              <label>截止日期</label>
              <input name="due" type="date" value="${addDays(2)}" />
            </div>
            <div class="field">
              <label>优先级</label>
              <select name="priority"><option>高</option><option selected>中</option><option>低</option></select>
            </div>
            <div class="field">
              <label>状态</label>
              <select name="status"><option>未开始</option><option selected>进行中</option><option>已完成</option></select>
            </div>
            <div class="field">
              <label>负责人</label>
              <input name="owner" placeholder="可选" />
            </div>
            <label class="check-item">
              <input type="checkbox" name="risk" />
              标记为风险任务
            </label>
            <div class="field full">
              <label>备注</label>
              <textarea name="note" placeholder="补充客户反馈、供应商状态、执行阻塞等"></textarea>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">取消</button>
          <button class="btn primary" type="submit">保存待办</button>
        </div>
      </form>
    </div>
  `;
}

function empty(text) {
  return `<div class="empty">${escapeHtml(text)}</div>`;
}

function bindFileInputs() {
  const input = document.querySelector("#fileUploader");
  if (input) {
    input.addEventListener("change", async (event) => {
      const files = Array.from(event.target.files || []);
      const project = getProject();
      if (!project || !files.length) return;
      for (const file of files) {
        const dataUrl = await readFile(file);
        state.files.push({
          id: uid("file"),
          projectId: project.id,
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl,
          uploadedAt: new Date().toISOString(),
        });
      }
      saveState();
      toast(`已上传 ${files.length} 个文件`);
    });
  }

  const templateInput = document.querySelector("#templateUploader");
  if (templateInput) {
    templateInput.addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      await convertWordToTemplate(file);
    });
  }
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function convertWordToTemplate(file) {
  if (state.templateBusy) return;
  if (!file.name.toLowerCase().endsWith(".docx")) {
    toast("请上传 .docx 格式的 Word 文档");
    return;
  }
  state.templateBusy = true;
  saveState();
  render();
  try {
    const dataUrl = await readFile(file);
    const response = await fetch("/api/template-from-doc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        dataUrl,
        purpose: "将上传的 Word 文档转换成可复用的活动执行模板，保留结构并抽象成可填写字段；不要使用双大括号或高亮占位符。",
      }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "模板转换失败");
    state.templates.unshift({
      id: uid("template"),
      title: payload.title || file.name.replace(/\.docx$/i, "模板"),
      sourceName: file.name,
      summary: payload.summary || "",
      html: payload.html || "",
      text: payload.text || "",
      sourceTextLength: payload.sourceTextLength || 0,
      createdAt: new Date().toISOString(),
    });
    state.templateBusy = false;
    saveState();
    render();
    toast("模板已生成，可以下载");
  } catch (error) {
    state.templateBusy = false;
    saveState();
    render();
    toast(`模板转换失败：${error.message}`);
  }
}

function buildReport(project) {
  const tasks = projectTasks(project.id);
  const done = tasks.filter((task) => task.status === STATUS_DONE);
  const doing = tasks.filter((task) => task.status === "进行中");
  const todo = tasks.filter((task) => task.status === "未开始");
  const risks = tasks.filter((task) => task.risk || isOverdue(task));
  const budgetRows = project.tables.budget || [];
  const inquiryRows = project.tables.inquiry || [];
  const actualCost = budgetRows.reduce((sum, row) => sum + numeric(row["实际金额"]), 0);
  const estimateCost = budgetRows.reduce((sum, row) => sum + numeric(row["预算金额"]), 0);
  const inquiryPending = inquiryRows.filter((row) => Object.values(row).some(Boolean) && row["是否下单"] !== "是").length;
  return [
    `ActFlow 项目进度汇报`,
    ``,
    `一、项目概况`,
    `项目名称：${project.name}`,
    `活动类型：${project.type}`,
    `客户：${project.client || "未填写"}`,
    `周期：${project.start || "未设置"} 至 ${project.end || "未设置"}`,
    `当前状态：${project.status}`,
    `整体进度：${calcProgress(project.id)}%`,
    ``,
    `二、已完成事项`,
    done.length ? done.map((task) => `- ${task.title}`).join("\n") : `- 暂无已完成事项`,
    ``,
    `三、进行中事项`,
    doing.length ? doing.map((task) => `- ${task.title}，截止 ${task.due || "未设置"}`).join("\n") : `- 暂无进行中事项`,
    ``,
    `四、待处理事项`,
    todo.length ? todo.map((task) => `- ${task.title}，优先级 ${task.priority}`).join("\n") : `- 暂无待处理事项`,
    ``,
    `五、风险与问题`,
    risks.length ? risks.map((task) => `- ${task.title}：${task.note || (isOverdue(task) ? "已延期" : "需重点跟进")}`).join("\n") : `- 暂无风险`,
    ``,
    `六、费用与询价`,
    `预算合计：${estimateCost || "未录入"}`,
    `实际合计：${actualCost || "未录入"}`,
    `待下单询价项：${inquiryPending}`,
    ``,
    `七、下一步计划`,
    sortTasks(tasks)
      .filter((task) => task.status !== STATUS_DONE)
      .slice(0, 5)
      .map((task) => `- ${task.title}，截止 ${task.due || "未设置"}`)
      .join("\n") || `- 暂无下一步计划`,
  ].join("\n");
}

function renderAiStateSummary() {
  const project = getProject();
  if (!project) {
    return "当前是空白工作台。\nAI 可以先帮你创建一个项目，再生成询价表、任务分工、费用预算或物料清单。";
  }
  return [
    `当前项目：${project.name}`,
    `活动类型：${project.type || "未填写"}`,
    `项目进度：${calcProgress(project.id)}%`,
    `待办数量：${projectTasks(project.id).length}`,
    `可写入模块：${(project.modules || []).map((key) => MODULES[key]?.label).filter(Boolean).join("、") || "未选择模块"}`,
  ].join("\n");
}

function compactStateForAi() {
  return {
    today: todayISO(),
    selectedProjectId: state.selectedProjectId,
    projects: state.projects.map((project) => ({
      id: project.id,
      name: project.name,
      type: project.type,
      client: project.client,
      owner: project.owner,
      start: project.start,
      end: project.end,
      status: project.status,
      modules: project.modules,
      progress: calcProgress(project.id),
    })),
    tasks: state.tasks.map((task) => ({
      id: task.id,
      projectId: task.projectId,
      title: task.title,
      start: task.start,
      due: task.due,
      priority: task.priority,
      status: task.status,
      risk: task.risk,
      note: task.note,
    })),
    tableSchemas: Object.fromEntries(
      Object.entries(MODULES).map(([key, module]) => [key, { label: module.label, columns: module.columns }])
    ),
  };
}

async function sendAiMessage(prompt) {
  const userPrompt = prompt.trim();
  if (!userPrompt || state.aiBusy) return;
  state.aiBusy = true;
  state.aiDraft = "";
  state.aiMessages = [...(state.aiMessages || []), { role: "user", content: userPrompt, at: new Date().toISOString() }];
  saveState();
  render();
  try {
    const response = await fetch("/api/ai-action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: userPrompt,
        state: compactStateForAi(),
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "AI 服务调用失败");
    }
    const applied = applyAiOperations(payload.operations || []);
    state.aiMessages = [
      ...(state.aiMessages || []),
      {
        role: "assistant",
        reasoning: payload.reasoningSummary || "",
        content: `${payload.reply || "已处理。"}${applied ? `\n\n已写入 ${applied} 项内容。` : ""}`,
        at: new Date().toISOString(),
      },
    ];
    state.aiBusy = false;
    saveState();
    render();
    toast(applied ? `AI 已写入 ${applied} 项内容` : "AI 已回复");
  } catch (error) {
    state.aiMessages = [
      ...(state.aiMessages || []),
      {
        role: "assistant",
        content: `调用失败：${error.message}\n请确认本地服务已设置 DEEPSEEK_API_KEY，并且模型 deepseek-v4-pro 可用。`,
        at: new Date().toISOString(),
      },
    ];
    state.aiBusy = false;
    saveState();
    render();
  }
}

function applyAiOperations(operations) {
  let applied = 0;
  for (const operation of operations) {
    if (!operation || typeof operation !== "object") continue;
    if (operation.type === "create_project") {
      const project = createProjectFromAi(operation.project || {});
      state.projects.push(project);
      state.selectedProjectId = project.id;
      state.selectedModule = project.modules[0] || "execution";
      applied += 1;
    }
    if (operation.type === "add_task") {
      const project = resolveProjectForAi(operation.projectId);
      if (!project || !operation.task?.title) continue;
      state.tasks.push({
        id: uid("task"),
        projectId: project.id,
        title: String(operation.task.title).slice(0, 120),
        start: normalizeDate(operation.task.start) || todayISO(),
        due: normalizeDate(operation.task.due) || addDays(2),
        priority: ["高", "中", "低"].includes(operation.task.priority) ? operation.task.priority : "中",
        status: ["未开始", "进行中", "已完成"].includes(operation.task.status) ? operation.task.status : "未开始",
        owner: operation.task.owner || "",
        note: operation.task.note || "",
        risk: Boolean(operation.task.risk),
        order: state.tasks.length + 1,
      });
      applied += 1;
    }
    if (operation.type === "add_table_rows") {
      const moduleKey = MODULES[operation.module] ? operation.module : "inquiry";
      const project = resolveProjectForAi(operation.projectId, moduleKey);
      if (!project) continue;
      if (!project.modules.includes(moduleKey)) project.modules.push(moduleKey);
      if (!project.tables[moduleKey]) project.tables[moduleKey] = [];
      project.tables[moduleKey] = project.tables[moduleKey].filter((row) => !isTemplateOnlyRow(moduleKey, row));
      const rows = Array.isArray(operation.rows) ? operation.rows : [];
      rows.forEach((sourceRow) => {
        const row = {};
        MODULES[moduleKey].columns.forEach((column) => {
          row[column] = sourceRow[column] ?? sourceRow[COLUMN_EN[column]] ?? "";
        });
        project.tables[moduleKey].push(row);
        applied += 1;
      });
      state.selectedProjectId = project.id;
      state.selectedModule = moduleKey;
    }
    if (operation.type === "update_project_note") {
      const project = resolveProjectForAi(operation.projectId);
      if (!project) continue;
      project.notes = [project.notes, operation.note].filter(Boolean).join("\n");
      applied += 1;
    }
  }
  return applied;
}

function isTemplateOnlyRow(moduleKey, row) {
  const sampleValues = new Set((MODULES[moduleKey]?.sample || []).filter(Boolean));
  return Object.entries(row || {}).every(([, value]) => !value || sampleValues.has(value));
}

function createProjectFromAi(input) {
  const modules = Array.isArray(input.modules) && input.modules.length ? input.modules.filter((key) => MODULES[key]) : Object.keys(MODULES);
  const id = uid("project");
  return {
    id,
    name: input.name || "AI 生成项目",
    type: ACTIVITY_TYPES.includes(input.type) ? input.type : "会议会务",
    client: input.client || "",
    owner: input.owner || "我",
    start: normalizeDate(input.start) || todayISO(),
    end: normalizeDate(input.end) || addDays(14),
    status: input.status || "进行中",
    modules,
    tables: createTables(modules),
    notes: input.notes || "由 AI 根据你的需求生成。",
    createdAt: new Date().toISOString(),
  };
}

function resolveProjectForAi(projectId, requiredModule = "inquiry") {
  let project = state.projects.find((item) => item.id === projectId) || getProject();
  if (!project) {
    project = createProjectFromAi({
      name: "AI 询价项目",
      type: "会议会务",
      modules: ["execution", requiredModule, "assignment", "budget", "material"],
      notes: "AI 根据对话自动创建，用于承接生成内容。",
    });
    state.projects.push(project);
  }
  return project;
}

function normalizeDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function numeric(value) {
  const number = Number(String(value || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(number) ? number : 0;
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  downloadBlob(filename, blob);
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportCsv(moduleKey) {
  const project = getProject();
  const module = MODULES[moduleKey];
  const rows = project.tables[moduleKey] || [];
  const headers = module.columns.map(bilingualHeader);
  const lines = [
    [`ActFlow ${module.en}`, "", "", "", `Project: ${project.name}`],
    [`Client: ${project.client || ""}`, `Type: ${project.type}`, `Period: ${project.start || ""} - ${project.end || ""}`],
    [],
    headers,
    ...rows.map((row) => module.columns.map((col) => row[col] || "")),
  ].map((line) =>
    line.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")
  );
  download(`${project.name}-${module.label}.csv`, `\ufeff${lines.join("\n")}`, "text/csv;charset=utf-8");
}

function exportXls(moduleKey) {
  const project = getProject();
  const module = MODULES[moduleKey];
  const savedRows = project.tables[moduleKey] || [];
  const rows = savedRows.length >= 12 ? savedRows : [...savedRows, ...emptyRows(moduleKey, 12 - savedRows.length)];
  const generatedAt = new Date().toLocaleString("zh-CN", { hour12: false });
  const colspan = module.columns.length;
  const colWidths = module.columns
    .map((col) => {
      const wide = ["执行事项", "物料/服务", "规格", "供应商", "任务", "备注", "物料名称"].includes(col);
      return `<col style="width:${wide ? 180 : 110}px" />`;
    })
    .join("");
  const html = `
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body {
          font-family: "Aptos", "Segoe UI", "Microsoft YaHei", Arial, sans-serif;
          color: #111827;
        }
        table.sheet {
          border-collapse: collapse;
          table-layout: fixed;
          width: 100%;
        }
        .title {
          background: #111827;
          color: #ffffff;
          font-size: 20px;
          font-weight: 700;
          height: 42px;
          letter-spacing: 0;
        }
        .subtitle {
          background: #f3f4f6;
          color: #4b5563;
          font-size: 10px;
          height: 24px;
        }
        .meta-label {
          background: #e5e7eb;
          color: #374151;
          font-weight: 700;
          border: 1px solid #cbd5e1;
          height: 24px;
        }
        .meta-value {
          background: #ffffff;
          color: #111827;
          border: 1px solid #cbd5e1;
          height: 24px;
        }
        th {
          background: #1f2937;
          color: #ffffff;
          border: 1px solid #111827;
          height: 34px;
          font-weight: 700;
          text-align: center;
          vertical-align: middle;
        }
        .en {
          color: #cbd5e1;
          font-size: 9px;
          font-weight: 400;
        }
        td {
          border: 1px solid #d1d5db;
          height: 28px;
          padding: 4px 6px;
          vertical-align: middle;
          font-size: 10px;
          mso-number-format: "\\@";
        }
        tbody tr:nth-child(even) td {
          background: #f9fafb;
        }
        .note {
          background: #f8fafc;
          color: #64748b;
          font-size: 9px;
          border: 1px solid #d1d5db;
          height: 26px;
        }
      </style>
    </head>
    <body>
      <table class="sheet">
        ${colWidths}
        <thead>
          <tr><th class="title" colspan="${colspan}">ActFlow · ${escapeHtml(module.en)}</th></tr>
          <tr><td class="subtitle" colspan="${colspan}">${escapeHtml(module.label)} / Professional Event Operations Template</td></tr>
          <tr>
            <td class="meta-label">Project</td><td class="meta-value" colspan="2">${escapeHtml(project.name)}</td>
            <td class="meta-label">Client</td><td class="meta-value" colspan="2">${escapeHtml(project.client || "N/A")}</td>
            <td class="meta-label" colspan="${Math.max(1, colspan - 6)}">Generated</td>
          </tr>
          <tr>
            <td class="meta-label">Event Type</td><td class="meta-value" colspan="2">${escapeHtml(project.type)}</td>
            <td class="meta-label">Period</td><td class="meta-value" colspan="2">${escapeHtml(project.start || "N/A")} - ${escapeHtml(project.end || "N/A")}</td>
            <td class="meta-value" colspan="${Math.max(1, colspan - 6)}">${escapeHtml(generatedAt)}</td>
          </tr>
          <tr>${module.columns.map((col) => `<th>${escapeHtml(col)}<br><span class="en">${escapeHtml(COLUMN_EN[col] || col)}</span></th>`).join("")}</tr>
        </thead>
        <tbody>
          ${rows.map((row) => `<tr>${module.columns.map((col) => `<td>${escapeHtml(row[col] || "")}</td>`).join("")}</tr>`).join("")}
          <tr><td class="note" colspan="${colspan}">Prepared by ActFlow. Keep quotation, execution progress, payment status and key remarks updated before each project review.</td></tr>
        </tbody>
      </table>
    </body>
    </html>
  `;
  download(`${project.name}-${module.label}.xls`, html, "application/vnd.ms-excel;charset=utf-8");
}

function exportReport(extension) {
  const project = getProject();
  const report = buildReport(project);
  if (extension === "txt") {
    download(`${project.name}-项目进度汇报.txt`, `\ufeff${report}`, "text/plain;charset=utf-8");
    return;
  }
  const html = `
    <html><head><meta charset="UTF-8"><title>${escapeHtml(project.name)} 项目进度汇报</title></head>
    <body><pre style="font-family:Microsoft YaHei,Arial,sans-serif;line-height:1.7;white-space:pre-wrap;">${escapeHtml(report)}</pre></body></html>
  `;
  download(`${project.name}-项目进度汇报.doc`, html, "application/msword;charset=utf-8");
}

async function downloadTemplateDocx(template) {
  try {
    const response = await fetch("/api/template-docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: template.title || "ActFlow 模板",
        summary: template.summary || "",
        text: template.text || "",
      }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || "DOCX 生成失败");
    }
    const blob = await response.blob();
    downloadBlob(`${safeFileName(template.title || "ActFlow 模板")}.docx`, blob);
    toast("已下载原生 DOCX 模板");
  } catch (error) {
    toast(`模板下载失败：${error.message}`);
  }
}

function safeFileName(value) {
  return String(value || "ActFlow 模板")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function templateToHtml(template) {
  const title = template.title || "活动文档模板";
  const summary = template.summary || "由 ActFlow 根据上传文档生成的可复用模板。";
  const text = template.text || "";
  const generatedAt = new Date().toLocaleDateString("zh-CN");
  const blocks = buildTemplateBlocks(text);
  return `
    <html>
      <head>
        <meta charset="UTF-8">
        <title>${escapeHtml(title)}</title>
        ${templateWordStyles()}
      </head>
      <body>
        <div class="cover">
          <div class="brand-line">ActFlow Template</div>
          <h1>${escapeHtml(title)}</h1>
          <p class="subtitle">${escapeHtml(summary)}</p>
          <table class="meta-table">
            <tr><td>项目名称</td><td>________________</td><td>客户名称</td><td>________________</td></tr>
            <tr><td>活动日期</td><td>________________</td><td>活动地点</td><td>________________</td></tr>
            <tr><td>负责人</td><td>________________</td><td>生成日期</td><td>${escapeHtml(generatedAt)}</td></tr>
          </table>
        </div>
        <div class="content">
          ${blocks}
        </div>
        <div class="footer-note">提示：下划线位置为可填写字段，填写时请保留章节结构并替换为实际项目内容。</div>
      </body>
    </html>
  `;
}

function buildTemplateBlocks(text) {
  const blocks = text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  if (!blocks.length) {
    return `<div class="section"><h2>一、模板内容</h2><p>________________</p></div>`;
  }
  return blocks
    .map((block, index) => {
      const lines = block.split(/\n/).map((line) => line.trim()).filter(Boolean);
      const first = lines[0] || "";
      const isTitle = index === 0 && lines.length === 1;
      const isHeading = /^[一二三四五六七八九十]+、/.test(first) || /^\d+[.、]/.test(first);
      if (isTitle) return "";
      if (isHeading) {
        return `<div class="section"><h2>${formatTemplateInline(first)}</h2>${formatTemplateLines(lines.slice(1))}</div>`;
      }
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

function templateWordStyles() {
  return `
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
  `;
}

function moveTask(taskId, dir) {
  const tasks = sortTasks(state.tasks);
  const index = tasks.findIndex((task) => task.id === taskId);
  const target = index + Number(dir);
  if (index < 0 || target < 0 || target >= tasks.length) return;
  const first = tasks[index];
  const second = tasks[target];
  const firstOrder = first.order || index;
  first.order = second.order || target;
  second.order = firstOrder;
  state.taskSortMode = "manual";
  saveState();
  render();
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;

  if (action === "view") setState({ view: target.dataset.view });
  if (action === "open-modal") setState({ modal: target.dataset.modal });
  if (action === "close-modal") setState({ modal: null });
  if (action === "select-project") setState({ selectedProjectId: target.dataset.id });
  if (action === "select-module") setState({ selectedModule: target.dataset.module });
  if (action === "add-row") {
    const project = getProject();
    const key = target.dataset.module;
    project.tables[key].push(emptyRows(key, 1)[0]);
    saveState();
    render();
  }
  if (action === "delete-row") {
    const project = getProject();
    project.tables[target.dataset.module].splice(Number(target.dataset.row), 1);
    saveState();
    render();
  }
  if (action === "export-csv") exportCsv(target.dataset.module);
  if (action === "export-xls") exportXls(target.dataset.module);
  if (action === "export-report-txt") exportReport("txt");
  if (action === "export-report-doc") exportReport("doc");
  if (action === "toggle-task") {
    const task = state.tasks.find((item) => item.id === target.dataset.id);
    task.status = task.status === STATUS_DONE ? "进行中" : STATUS_DONE;
    saveState();
    render();
  }
  if (action === "delete-task") {
    state.tasks = state.tasks.filter((task) => task.id !== target.dataset.id);
    saveState();
    render();
  }
  if (action === "move-task") moveTask(target.dataset.id, target.dataset.dir);
  if (action === "delete-project") {
    const id = target.dataset.id;
    state.projects = state.projects.filter((project) => project.id !== id);
    state.tasks = state.tasks.filter((task) => task.projectId !== id);
    state.files = state.files.filter((file) => file.projectId !== id);
    state.selectedProjectId = state.projects[0]?.id || "";
    saveState();
    render();
  }
  if (action === "download-file") {
    const file = state.files.find((item) => item.id === target.dataset.id);
    if (file) {
      const link = document.createElement("a");
      link.href = file.dataUrl;
      link.download = file.name;
      link.click();
    }
  }
  if (action === "delete-file") {
    state.files = state.files.filter((file) => file.id !== target.dataset.id);
    saveState();
    render();
  }
  if (action === "download-template") {
    const template = state.templates.find((item) => item.id === target.dataset.id);
    if (template) {
      downloadTemplateDocx(template);
    }
  }
  if (action === "delete-template") {
    state.templates = state.templates.filter((template) => template.id !== target.dataset.id);
    saveState();
    render();
  }
  if (action === "ai-example") {
    state.aiDraft = target.dataset.prompt || "";
    saveState();
    render();
  }
});

document.addEventListener("change", (event) => {
  if (event.target.dataset.action === "sort-mode") {
    setState({ taskSortMode: event.target.value });
  }
});

document.addEventListener("submit", (event) => {
  const form = event.target.closest("[data-form]");
  if (!form) return;
  event.preventDefault();
  const data = new FormData(form);
  if (form.dataset.form === "project") {
    const modules = data.getAll("modules");
    const id = uid("project");
    const project = {
      id,
      name: data.get("name").trim(),
      type: data.get("type"),
      client: data.get("client").trim(),
      owner: data.get("owner").trim(),
      start: data.get("start"),
      end: data.get("end"),
      status: "进行中",
      modules: modules.length ? modules : Object.keys(MODULES),
      tables: createTables(modules.length ? modules : Object.keys(MODULES)),
      notes: data.get("notes").trim(),
      createdAt: new Date().toISOString(),
    };
    state.projects.push(project);
    state.selectedProjectId = id;
    state.selectedModule = project.modules[0];
    state.modal = null;
    saveState();
    render();
    toast("项目和空白表格已生成");
  }
  if (form.dataset.form === "task") {
    const task = {
      id: uid("task"),
      projectId: data.get("projectId"),
      title: data.get("title").trim(),
      start: data.get("start"),
      due: data.get("due"),
      priority: data.get("priority"),
      status: data.get("status"),
      owner: data.get("owner").trim(),
      note: data.get("note").trim(),
      risk: data.get("risk") === "on",
      order: state.tasks.length + 1,
    };
    state.tasks.push(task);
    state.modal = null;
    saveState();
    render();
    toast("待办已保存");
  }
  if (form.dataset.form === "ai") {
    sendAiMessage(String(data.get("prompt") || ""));
  }
});

document.addEventListener("input", (event) => {
  if (event.target.closest("[data-form='ai']")) {
    state.aiDraft = event.target.value;
  }
});

document.addEventListener("focusout", (event) => {
  const cell = event.target.closest("[data-table-cell]");
  if (!cell) return;
  const project = getProject();
  const { module, row, col } = cell.dataset;
  project.tables[module][Number(row)][col] = cell.textContent.trim();
  saveState();
});

render();
