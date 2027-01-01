// 新功能与修复回归测试：油价百分比、GitHub 灰框与热力图
// 运行：node --import "./MutePanel/tests/register.mjs" "./MutePanel/tests/new_features.test.ts"
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installGlobals, resetGlobals } from "./globals.ts";

installGlobals();

const data = await import("../data.ts");
const types = await import("../types.ts");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cardsSrc = fs.readFileSync(path.resolve(__dirname, "../cards.tsx"), "utf-8");

// ── 1. 油价小号组件百分比显示 ──────────────────────────────────
async function testFuelSmallPercentage(): Promise<void> {
    resetGlobals();
    assert.ok(types.DEFAULT_FUEL.changeRateText, "DEFAULT_FUEL 具有 changeRateText");
    assert.equal(types.DEFAULT_FUEL.changeRateText, "-1.52%");

    assert.ok(
        cardsSrc.includes("data.changeRateText"),
        "FuelPriceSmallCard 优先读取 data.changeRateText"
    );
}

// ── 2. GitHub 监控：头像无灰色方框，且支持热力图切换 ───────────
async function testGitHubAvatarAndHeatmap(): Promise<void> {
    resetGlobals();
    const ghCardSlice = cardsSrc.slice(cardsSrc.indexOf("export function GitHubMediumCard"));
    assert.ok(
        !ghCardSlice.includes("border={{ style: THEME.border as any, width: 1.5 }}"),
        "GitHubMediumCard 头像不再设置外层矩形 border，彻底消除灰色方框"
    );

    assert.ok(
        cardsSrc.includes("isHeatmap ?"),
        "GitHubMediumCard 包含热力图渲染分支"
    );
    assert.ok(
        cardsSrc.includes("getGithubContributionColor"),
        "GitHubMediumCard 包含热力图色阶映射"
    );
}

// ── 执行 ───────────────────────────────────────────────────────

// ── 5. 油价模块：右上角调价标签可见性与价格字号对齐 ─────────────
// 回归：v1.3.6 把调价标签和标题放在同一行且不给布局优先级，SwiftUI 先把
// 标签压到接近 0 宽 → 用户反馈「调价信息完全不可见」。
async function testFuelSmallTagAlignment(): Promise<void> {
    resetGlobals();
    assert.ok(
        cardsSrc.includes('tagText={data.cleanDateText || "近期调价"}'),
        "FuelPriceSmallCard 调价提示通过 tagText 传给模板"
    );
    const fuelCardSlice = cardsSrc.slice(
        cardsSrc.indexOf("export function FuelPriceSmallCard"),
        cardsSrc.indexOf("export function FuelPriceMediumCard")
    );
    assert.ok(
        !fuelCardSlice.includes("footnote="),
        "FuelPriceSmallCard 底部移除 footnote，保证价格与黄金模块对齐"
    );

    const tpl = fs.readFileSync(path.resolve(__dirname, "../templates.tsx"), "utf-8");
    const trend = tpl.slice(
        tpl.indexOf("export function TrendSmallTemplate"),
        tpl.indexOf("// 2. 小号 AI 用量看板模板")
    );
    assert.ok(
        trend.includes("layoutPriority={1}"),
        "调价胶囊必须带布局优先级，否则会被标题挤到不可见"
    );
    assert.ok(
        trend.includes('clipShape="capsule"'),
        "调价标签使用真正的胶囊形状"
    );
    assert.ok(
        !trend.includes("widgetBackground={{ light: \"rgba(0,0,0,0.05)\""),
        "调价胶囊不再用会被 accented 模式隐藏的 widgetBackground"
    );

    // 油价与金价共用同一主数值字号与固定列宽，避免位数差异导致视觉大小不一
    assert.ok(
        tpl.includes("export const PRICE_FONT_SIZE"),
        "主数值字号集中定义，油价与金价共用"
    );
    // 回归：价格列与涨跌列都写死宽度（84+4+40=128pt）时，在 155pt 及以下
    // 小号组件上必然溢出；价格带 layoutPriority，被牺牲的是涨跌列 → 用户
    // 反馈「油价下降幅度数值不可见」。现在只固定涨跌列，价格改弹性。
    assert.ok(
        trend.includes("frame={{ maxWidth: \"infinity\", alignment: \"leading\" }}"),
        "价格改为弹性宽度，空间不足时由它让位而不是牺牲涨跌列"
    );
    assert.ok(
        trend.includes("frame={{ width: PRICE_CHANGE_COLUMN_WIDTH }}"),
        "涨跌列固定宽度，保证金额与百分比完整可读"
    );
    assert.ok(
        tpl.includes("export const PRICE_CHANGE_COLUMN_WIDTH = 46"),
        "涨跌列宽度按最长文本「+0.27%」/「-12.34%」实测值取 46pt"
    );
    assert.ok(
        !tpl.includes("PRICE_COLUMN_WIDTH"),
        "不再保留固定价格列常量（会在小尺寸机型上造成溢出）"
    );
    // 涨跌两行都要有缩放下限，避免被压到不可读
    const changeBlock = trend.slice(trend.indexOf("PRICE_CHANGE_COLUMN_WIDTH"));
    assert.ok(
        (changeBlock.match(/layoutPriority=\{1\}/g) || []).length >= 2,
        "涨跌金额与百分比两行都需高优先级，防止被压缩隐藏"
    );
}

// ── 6. GitHub 中号监控：恢复整洁版式 + 仓库列表对齐 ───────────
// 回归：v1.3.6 把左侧字号整体放大并给顶栏加固定行高，导致版式拥挤混乱。
// 现在恢复 v1.3.4 的清爽基线，只保留「仓库列表等距 + 数字列右对齐」这类
// 不改变整体密度的定点优化。
async function testGitHubMediumRefinements(): Promise<void> {
    resetGlobals();
    const ghCardSlice = cardsSrc.slice(
        cardsSrc.indexOf("export function GitHubMediumCard"),
        cardsSrc.length
    );
    assert.ok(
        ghCardSlice.includes('alignment="center"'),
        "GitHubMediumCard 恢复整体居中对齐（不再强制顶端对齐导致视觉割裂）"
    );
    assert.ok(
        ghCardSlice.includes("star.fill") && ghCardSlice.includes("arrow.triangle.branch"),
        "仓库列表统一使用 SF Symbols 图标（替代 ★ / ⑂ 文本符号）"
    );
    assert.ok(
        ghCardSlice.includes('height: 17'),
        "7 行仓库固定等高，标签基线整齐"
    );
    // 回归：仓库名曾带 layoutPriority，抢光宽度把星标数字压成 0 宽而消失。
    // 现在改为「星标列与 Fork 列各自固定 42pt + 仓库名弹性截断」。
    const reposBlock = ghCardSlice.slice(
        ghCardSlice.indexOf("{top7.map"),
        ghCardSlice.indexOf("{top7.map") + 6000
    );
    assert.ok(
        !reposBlock.includes("layoutPriority={1}"),
        "仓库名不再独占布局优先级（会把星标数字挤出可视区）"
    );
    // 宽度方案：统计组固定 72pt（星标 34 + 间隔 10 + Fork 28），
    // 组内不再参与压缩，两列数字始终完整可见且互不粘连。
    assert.ok(
        reposBlock.includes('frame={{ width: 72, alignment: "trailing" }}'),
        "统计组固定 72pt，星标与 Fork 都不被仓库名挤压"
    );
    assert.ok(
        (reposBlock.match(/frame=\{\{ width: (34|28), alignment: "trailing" \}\}/g) || []).length >= 2,
        "星标列与 Fork 列各自固定宽度，数字始终完整可见"
    );
    assert.ok(
        reposBlock.includes("spacing={10}"),
        "星标与 Fork 之间保留 10pt 间隔，两个数字不会视觉粘连"
    );
    assert.ok(
        ghCardSlice.includes("CompactChip"),
        "热力图切换使用统一的 CompactChip 胶囊组件"
    );
}

// ── 7. WorkBuddy 小号组件：账号展示「已签/总数」 ──────────────
async function testWorkBuddySignedRatio(): Promise<void> {
    resetGlobals();
    const d = await import("../data.ts");
    assert.ok(
        typeof d.refreshWbDirectData === "function",
        "WorkBuddy 数据服务可调用"
    );
    const dSrc = fs.readFileSync(path.resolve(__dirname, "../data.ts"), "utf-8");
    assert.ok(
        dSrc.includes("${Math.max(0, Math.floor(okCount))}/${Math.max(0, Math.floor(totalCount))}"),
        "WorkBuddy 账号格式为「已签/账号总数」"
    );
}

// ── 8. 胶囊视觉统一：全仓只保留一种胶囊几何 ────────────────────
// 用户反馈「胶囊元素样式变丑」：此前各处圆角半径与实际高度不匹配
// （约 17pt 高的色块只给 4~5pt 圆角），看起来是歪斜色块而不是胶囊。
async function testCapsuleConsistency(): Promise<void> {
    resetGlobals();
    const tpl = fs.readFileSync(path.resolve(__dirname, "../templates.tsx"), "utf-8");
    const card = fs.readFileSync(path.resolve(__dirname, "../cards.tsx"), "utf-8");
    const theme = fs.readFileSync(path.resolve(__dirname, "../theme.ts"), "utf-8");

    assert.ok(
        tpl.includes('clipShape="capsule"'),
        "行情模板的品类/徽章标签使用真胶囊形状"
    );
    assert.ok(
        !tpl.includes('clipShape={{ type: "rect", cornerRadius: 5 }}'),
        "品类标签不再用 5pt 圆角冒充胶囊"
    );
    assert.ok(
        card.includes("export function CompactChip"),
        "提供统一的 CompactChip 胶囊组件"
    );
    assert.ok(
        card.includes('clipShape="capsule"'),
        "CompactChip 使用真胶囊形状"
    );
    assert.ok(
        card.includes("softTint"),
        "胶囊底色由 softTint 按主题派生，避免写死的高饱和色块"
    );
    assert.ok(
        theme.includes("export function softTint"),
        "theme 暴露 softTint 供各卡片复用"
    );
}

// ── 10. 右上角时间：紧凑 `10.25` 格式 ──────────────────────────
async function testCompactDateDisplay(): Promise<void> {
    resetGlobals();
    const theme = await import("../theme.ts");

    assert.equal(
        typeof theme.formatDateCompact,
        "function",
        "theme 提供 formatDateCompact"
    );
    const currentYear = new Date().getFullYear();
    const oct = new Date(currentYear, 9, 25, 9, 41).getTime();
    assert.equal(
        theme.formatDateCompact(oct),
        "10.25",
        "同一年只显示「月.日」，不掺入时间"
    );
    assert.ok(
        !theme.formatDateCompact(oct).includes(":"),
        "紧凑格式不再包含时分"
    );
    assert.equal(theme.formatDateCompact("not-a-date"), "--.--", "非法值安全兜底");
    // 跨年时补年份，避免误读为今年
    const oldYear = currentYear - 5;
    const old = new Date(oldYear, 9, 25, 9, 41).getTime();
    const oldYearLabel = String(oldYear).slice(-2);
    assert.match(
        theme.formatDateCompact(old),
        new RegExp(`^${oldYearLabel}\\.10\\.25$`),
        "非本年数据补两位年份，避免跨年误读"
    );

    const tpl = fs.readFileSync(path.resolve(__dirname, "../templates.tsx"), "utf-8");
    assert.ok(
        tpl.includes("formatDateCompact(props.updatedAt)"),
        "中号行情模板右上角改用紧凑日期"
    );
}

// ── 11. GitHub：仓库名与统计数字都保持可读字号 ─────────────────
async function testGitHubRepoLegibility(): Promise<void> {
    resetGlobals();
    const gh = cardsSrc.slice(
        cardsSrc.indexOf("export function GitHubMediumCard"),
        cardsSrc.length
    );

    assert.ok(
        gh.includes("truncationMode="),
        "仓库名主动省略号截断，而不是把统计列压到不可读"
    );
    // 统计数字此前是 10pt，配合刚性 layoutPriority 会被压到 8pt 以下。
    // 只校验仓库列表块（左侧指标与热力图图例的 9pt 是有意为之的辅助字号）。
    const reposBlock = gh.slice(gh.indexOf("{top7.map"), gh.indexOf("{/* 竖向分隔线 */}") > 0
        ? gh.indexOf("{top7.map") + 6000
        : gh.length);
    assert.ok(
        !/font=\{9\}/.test(reposBlock),
        "仓库列表不再出现 9pt 级字号"
    );
    const mins = [...reposBlock.matchAll(/minScaleFactor=\{([\d.]+)\}/g)].map((m) => Number(m[1]));
    assert.ok(mins.length > 0, "统计区域声明了缩放下限");
    // 统计列（星标/Fork）必须保持 0.85 以上；仓库名在 50pt 宽度下允许放到
    // 0.8，让它尽量多显示字符，统计列的刚性下限不受影响。
    // 从仓库名 Text 结束处开始切：之前的 minScaleFactor 属于仓库名，
    // 之后的才属于星标/Fork 两个统计列。
    const statCols = reposBlock.slice(reposBlock.indexOf("{repo.name}"));
    const statMins = [...statCols.matchAll(/minScaleFactor=\{([\d.]+)\}/g)].map((m) => Number(m[1]));
    assert.ok(
        statMins.length >= 2 && statMins.every((v) => v >= 0.85),
        `星标/Fork 缩放下限不低于 0.85（实际 ${statMins.length ? Math.min(...statMins) : "无"}）`
    );
}

// ── 12. GitHub 左侧指标与头像拉开间距 ──────────────────────────
async function testGitHubMetricSpacing(): Promise<void> {
    resetGlobals();
    const gh = cardsSrc.slice(
        cardsSrc.indexOf("export function GitHubMediumCard"),
        cardsSrc.length
    );
    assert.ok(
        !gh.includes("Spacer minLength={24}"),
        "移除过度拉伸的 24pt Spacer，消除三大指标与头像之间的空洞留白"
    );
    assert.ok(
        gh.includes('spacing={14} frame={{ width: 146 }}'),
        "使用独立适度的 14pt 间距让指标与头像保持良好呼吸感"
    );
}

const tests: [string, () => Promise<void> | void][] = [
    ["油价小号百分比显示", testFuelSmallPercentage],
    ["GitHub 头像无灰框且支持热力图", testGitHubAvatarAndHeatmap],
    ["油价右上角调价与黄金对齐", testFuelSmallTagAlignment],
    ["GitHub 版式恢复与仓库列表对齐", testGitHubMediumRefinements],
    ["WorkBuddy 账号已签/总数比率", testWorkBuddySignedRatio],
    ["胶囊视觉统一", testCapsuleConsistency],
    ["右上角紧凑日期格式", testCompactDateDisplay],
    ["GitHub 仓库信息可读性", testGitHubRepoLegibility],
    ["GitHub 左侧指标间距", testGitHubMetricSpacing],
];

let passed = 0;
for (const [name, fn] of tests) {
    await fn();
    passed++;
    console.log(`  ok  ${name}`);
}
console.log(`PASS ${passed} new feature checks`);
