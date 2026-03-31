# Praxio Report Builder — n8n Code Node

This is the n8n JavaScript code node that assembles the Praxio website performance HTML report from Claude's structured output variables.

---

## Full Source

```javascript
const data = $json;

// ── HELPER: Escape strings for JS single-quoted contexts ───
function jsEsc(str) {
  if (!str) return '';
  return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
}

// ── REPORT SLUG ────────────────────────────────────────────
const hash = Math.random().toString(16).slice(2, 10);
const safeDomain = (data.website_url || 'site')
  .replace(/^https?:\/\//, '')
  .replace(/^www\./, '')
  .replace(/\/.*$/, '')
  .replace(/[^a-z0-9]/gi, '')
  .toLowerCase()
  .slice(0, 20);
const reportSlug = safeDomain + '-' + hash;

// ── DERIVED VALUES ─────────────────────────────────────────
// Badge colours from status strings
function badgeColours(status) {
  switch (status) {
    case 'critical':   return { bg: 'var(--red-bg)',   color: '#991b1b' };
    case 'needs-work': return { bg: 'var(--amber-bg)', color: '#92400e' };
    case 'good':
    default:           return { bg: 'var(--green-bg)', color: '#166534' };
  }
}

function statusLabel(status) {
  switch (status) {
    case 'critical':   return 'Critical';
    case 'needs-work': return 'Needs Work';
    case 'good':       return 'Good ✓';
    default:           return status || 'Good ✓';
  }
}

function gaugeStroke(status) {
  switch (status) {
    case 'critical':   return '#ef4444';
    case 'needs-work': return '#f59e0b';
    case 'good':
    default:           return '#22c55e';
  }
}

// SVG arc: M 10 50 A 40 40 0 0 1 90 50 → arc length ≈ 125.66
const ARC = 125.66;
function gaugeDash(value, maxVal) {
  var ratio = Math.min(Math.max(value, 0), maxVal) / maxVal;
  var filled = Math.round(ratio * ARC);
  return filled + ' ' + Math.round(ARC - filled);
}

// Parse numeric values from Claude's output
const lcpNum = parseFloat(data.LCP_VALUE) || 0;
const tbtNum = parseFloat(data.TBT_VALUE) || 0;
const clsNum = parseFloat(data.CLS_VALUE) || 0;

const lcpBadge = badgeColours(data.LCP_STATUS);
const tbtBadge = badgeColours(data.TBT_STATUS);
const clsBadge = badgeColours(data.CLS_STATUS);

const lcpDash = gaugeDash(lcpNum, 6);
const tbtDash = gaugeDash(tbtNum, 1.2);
const clsDash = gaugeDash(clsNum, 0.5);

const lcpStroke = gaugeStroke(data.LCP_STATUS);
const tbtStroke = gaugeStroke(data.TBT_STATUS);
const clsStroke = gaugeStroke(data.CLS_STATUS);

// TTI = LCP + TBT
const ttiSeconds = (lcpNum + tbtNum).toFixed(1);
const ttiSliderInt = Math.round(parseFloat(ttiSeconds) * 10);
// "You" marker position as % of slider track (1s–8s maps to 0%–100%)
const youMarkerPct = Math.max(0, Math.min(100, ((parseFloat(ttiSeconds) - 1) / 7) * 100)).toFixed(1);

// Display values
const lcpDisplay = lcpNum.toFixed(1);
const tbtDisplay = tbtNum.toFixed(2);
const clsDisplay = clsNum.toFixed(2);

const lcpStatusDisplay = statusLabel(data.LCP_STATUS);
const tbtStatusDisplay = statusLabel(data.TBT_STATUS);
const clsStatusDisplay = statusLabel(data.CLS_STATUS);

// Projected values (strip trailing 's')
const projLcp = (data.PROJECTED_LCP || '1.8').replace(/s$/i, '');
const projTbt = (data.PROJECTED_TBT || '0.15').replace(/s$/i, '');
const projGrade = data.PROJECTED_GRADE || 'B+';

// Client info
const clientName = data.BUSINESS_NAME || data.website_url || 'your website';
const clientUrl = data.website_url || '';
const reportDate = data.report_date || '';
const reportYear = data.report_year || String(new Date().getFullYear());

// ── ASSEMBLE FIX LIST HTML ─────────────────────────────────
const chevronSvg = '<svg class="fix-chevron" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 6L8 10L12 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

let fixListHtml = '';
for (let i = 1; i <= (data.FIX_COUNT || 4); i++) {
  const raw = data['FIX_' + i + '_HTML'];
  if (!raw || raw.trim() === '') continue;

  // If Claude already output full accordion markup, use as-is
  if (raw.includes('fix-item') && raw.includes('fix-trigger')) {
    fixListHtml += raw;
    continue;
  }

  // Parse the simpler fix-card format from Claude
  const titleMatch = raw.match(/<h4>([\s\S]*?)<\/h4>/);
  const conseqMatch = raw.match(/<p class="fix-consequence">([\s\S]*?)<\/p>/);
  const causeMatch = raw.match(/<p class="fix-cause">([\s\S]*?)<\/p>/);
  const badgeMatch = raw.match(/<span class="fix-badge fix-badge--(.*?)">([\s\S]*?)<\/span>/);

  const title = titleMatch ? titleMatch[1].trim() : 'Issue ' + i;
  const consequence = conseqMatch ? conseqMatch[1].trim() : '';
  const cause = causeMatch ? causeMatch[1].trim() : '';
  const badgeType = badgeMatch ? badgeMatch[1].trim() : 'praxio';
  const badgeText = badgeMatch ? badgeMatch[2].trim() : 'We fix this';

  const ownClass = badgeType === 'help' ? 'own-advise' : badgeType === 'platform' ? 'own-platform' : 'own-fix';

  fixListHtml += '<div class="fix-item" id="fix-' + i + '">'
    + '<button class="fix-trigger" onclick="toggleFix(\'fix-' + i + '\')" aria-expanded="false">'
    + '<div class="fix-trigger-left">'
    + '<div class="fix-num">' + i + '</div>'
    + '<div class="fix-trigger-text">'
    + '<span class="fix-title">' + title + '</span>'
    + '<span class="fix-hint">Tap to see the impact and fix</span>'
    + '</div></div>'
    + '<div class="fix-trigger-right">'
    + '<span class="ownership-badge ' + ownClass + '">' + badgeText + '</span>'
    + chevronSvg
    + '</div></button>'
    + '<div class="fix-detail"><div class="fix-detail-inner">'
    + '<div class="fix-consequence">' + consequence + '</div>'
    + '<div class="fix-action-block">'
    + '<div class="fix-action-label">The fix</div>'
    + '<div class="fix-action">' + cause + '</div>'
    + '</div></div></div></div>';
}

// ── ASSEMBLE OBSERVATION CARD HTML ─────────────────────────
const accordChevron = '<svg class="accord-chevron" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 6L8 10L12 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

const tagClassMap = {
  'above-the-fold': 'accord-tag-hero',
  'trust-signal': 'accord-tag-trust',
  'copywriting': 'accord-tag-copy'
};

function buildObsCard(num, title, tag, contentHtml, opportunityHtml, headlineText, headlineRationale) {
  const tagClass = tagClassMap[tag] || 'accord-tag-hero';
  const oppContent = (opportunityHtml && opportunityHtml.trim() !== '') ? opportunityHtml : contentHtml;
  let headlineBlock = '';
  if (headlineText && headlineText.trim() !== '') {
    headlineBlock = '<div class="accord-headline-example">'
      + '<div class="accord-headline-label">Your new headline</div>'
      + '<div class="accord-headline-text">' + headlineText + '</div>'
      + '<div class="accord-headline-why">' + (headlineRationale || '') + '</div>'
      + '</div>';
  }
  return '<div class="accord-item" id="acc-' + num + '">'
    + '<button class="accord-trigger" onclick="toggleAccord(\'acc-' + num + '\')" aria-expanded="false">'
    + '<div class="accord-left">'
    + '<span class="accord-num">0' + num + '</span>'
    + '<span class="accord-title">' + title + '</span>'
    + '</div>'
    + '<div class="accord-right">'
    + '<span class="accord-tag ' + tagClass + '">' + title + '</span>'
    + accordChevron
    + '</div></button>'
    + '<div class="accord-body"><div class="accord-content">'
    + '<div class="accord-text">' + contentHtml + '</div>'
    + headlineBlock
    + '<div class="accord-opportunity">'
    + '<span class="accord-opp-label">Opportunity</span>'
    + oppContent
    + '</div>'
    + '</div></div></div>';
}

let obsCard1, obsCard2, obsCard3;

if (data.OBS_CARD_1_HTML && data.OBS_CARD_1_HTML.includes('accord-item')) {
  obsCard1 = data.OBS_CARD_1_HTML;
} else {
  obsCard1 = buildObsCard(1, data.OBS_CARD_1_TITLE || 'Above the Fold', data.OBS_CARD_1_TAG || 'above-the-fold', data.OBS_CARD_1_HTML || '', data.OBS_CARD_1_OPPORTUNITY || '');
}

if (data.OBS_CARD_2_HTML && data.OBS_CARD_2_HTML.includes('accord-item')) {
  obsCard2 = data.OBS_CARD_2_HTML;
} else {
  obsCard2 = buildObsCard(2, data.OBS_CARD_2_TITLE || 'Trust Signal', data.OBS_CARD_2_TAG || 'trust-signal', data.OBS_CARD_2_HTML || '', data.OBS_CARD_2_OPPORTUNITY || '');
}

if (data.OBS_CARD_3_HTML && data.OBS_CARD_3_HTML.includes('accord-item')) {
  obsCard3 = data.OBS_CARD_3_HTML;
} else {
  obsCard3 = buildObsCard(3, data.OBS_CARD_3_TITLE || 'Copywriting', data.OBS_CARD_3_TAG || 'copywriting', data.OBS_CARD_3_HTML || '', data.OBS_CARD_3_OPPORTUNITY || '', data.OBS_CARD_3_HEADLINE || '', data.OBS_CARD_3_HEADLINE_RATIONALE || '');
}

const obsSectionTitle = data.OBS_SECTION_TITLE || 'Three quick wins for your homepage.';

// ── REPLACEMENT MAP ────────────────────────────────────────
const r = {
  '{{CLIENT_NAME}}': clientName,
  '{{CLIENT_URL}}': clientUrl,
  '{{REPORT_DATE}}': reportDate,
  '{{REPORT_YEAR}}': reportYear,
  '{{GRADE}}': data.GRADE || 'D',
  '{{GRADE_SUMMARY_HTML}}': data.GRADE_SUMMARY_HTML || '',
  '{{LCP_VALUE}}': lcpDisplay,
  '{{LCP_STATUS}}': lcpStatusDisplay,
  '{{LCP_BADGE_BG}}': lcpBadge.bg,
  '{{LCP_BADGE_COLOR}}': lcpBadge.color,
  '{{LCP_EXPLAIN}}': data.LCP_EXPLAIN || '',
  '{{LCP_DASH}}': lcpDash,
  '{{LCP_STROKE}}': lcpStroke,
  '{{TBT_VALUE}}': tbtDisplay,
  '{{TBT_STATUS}}': tbtStatusDisplay,
  '{{TBT_BADGE_BG}}': tbtBadge.bg,
  '{{TBT_BADGE_COLOR}}': tbtBadge.color,
  '{{TBT_EXPLAIN}}': data.TBT_EXPLAIN || '',
  '{{TBT_DASH}}': tbtDash,
  '{{TBT_STROKE}}': tbtStroke,
  '{{CLS_VALUE}}': clsDisplay,
  '{{CLS_STATUS}}': clsStatusDisplay,
  '{{CLS_BADGE_BG}}': clsBadge.bg,
  '{{CLS_BADGE_COLOR}}': clsBadge.color,
  '{{CLS_EXPLAIN}}': data.CLS_EXPLAIN || '',
  '{{CLS_DASH}}': clsDash,
  '{{CLS_STROKE}}': clsStroke,
  '{{VITALS_CALLOUT_HTML}}': data.VITALS_CALLOUT_HTML || '',
  '{{TTI_DISPLAY}}': ttiSeconds + 's',
  '{{TTI_SLIDER_INT}}': String(ttiSliderInt),
  '{{YOU_MARKER_PCT}}': youMarkerPct,
  '{{FIX_LIST_HTML}}': fixListHtml,
  '{{OBS_SECTION_TITLE}}': obsSectionTitle,
  '{{OBS_CARD_1_HTML}}': obsCard1,
  '{{OBS_CARD_2_HTML}}': obsCard2,
  '{{OBS_CARD_3_HTML}}': obsCard3,
  '{{PROJECTED_LCP}}': projLcp,
  '{{PROJECTED_TBT}}': projTbt,
  '{{PROJECTED_SUMMARY_HTML}}': data.PROJECTED_SUMMARY_HTML || '',

  // ── JS-SAFE versions (escaped for single-quoted JS strings) ──
  '{{JS_LCP_EXPLAIN}}': jsEsc(data.LCP_EXPLAIN || ''),
  '{{JS_TBT_EXPLAIN}}': jsEsc(data.TBT_EXPLAIN || ''),
  '{{JS_CLS_EXPLAIN}}': jsEsc(data.CLS_EXPLAIN || ''),
  '{{JS_VITALS_CALLOUT_HTML}}': jsEsc(data.VITALS_CALLOUT_HTML || ''),
  '{{JS_GRADE_SUMMARY_HTML}}': jsEsc(data.GRADE_SUMMARY_HTML || ''),
  '{{JS_PROJECTED_SUMMARY_HTML}}': jsEsc(data.PROJECTED_SUMMARY_HTML || '')
};

// ── HTML TEMPLATE ──────────────────────────────────────────
// The full Praxio report template with all placeholders.
// Placeholders use {{KEY}} format — replaced below.
const template = `<!DOCTYPE html>
<html lang="en-AU">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>Website Performance Report: {{CLIENT_NAME}}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    :root {
      --navy:      #002237;
      --cyan:      #00BEED;
      --indigo:    #1B1B44;
      --mid:       #475569;
      --light:     #64748b;
      --bg:        #f1f5f9;
      --white:     #ffffff;
      --border:    #e2e8f0;
      --red:       #ef4444;
      --red-bg:    #fef2f2;
      --amber:     #f59e0b;
      --amber-bg:  #fffbeb;
      --green:     #22c55e;
      --green-bg:  #f0fdf4;
      --font:      'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      --mono:      'DM Mono', monospace;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: var(--font); background: var(--bg); color: var(--navy); line-height: 1.6; -webkit-font-smoothing: antialiased; }
    .wrapper { max-width: 660px; margin: 0 auto; background: var(--white); }
    .hero { background: linear-gradient(150deg, var(--navy) 0%, var(--indigo) 100%); padding: 48px 40px 44px; position: relative; overflow: hidden; }
    .hero::before { content: ''; position: absolute; top: -60px; right: -60px; width: 260px; height: 260px; background: radial-gradient(circle, rgba(0,190,237,0.12) 0%, transparent 70%); pointer-events: none; }
    .brand-row { display: flex; align-items: center; gap: 12px; margin-bottom: 36px; }
    .brand-mark { width: 32px; height: 32px; flex-shrink: 0; }
    .brand-name { font-size: 12px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase; color: rgba(255,255,255,0.85); }
    .hero-label { font-size: 10px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; color: var(--cyan); margin-bottom: 12px; }
    .hero-title { font-size: 30px; font-weight: 700; color: #fff; line-height: 1.18; margin-bottom: 10px; max-width: 460px; }
    .hero-url { font-family: var(--mono); font-size: 13px; color: rgba(255,255,255,0.38); }
    .section { padding: 40px 40px 0; }
    .section-label { font-size: 10px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; color: var(--cyan); margin-bottom: 6px; }
    .section-title { font-size: 20px; font-weight: 700; color: var(--navy); line-height: 1.2; margin-bottom: 20px; }
    .section-body { font-size: 14px; color: var(--mid); line-height: 1.7; margin-bottom: 24px; }
    .divider { height: 1px; background: var(--border); }
    .grade-section { background: var(--bg); padding: 32px 40px; }
    .widgets-row { display: flex; gap: 14px; flex-wrap: wrap; margin-bottom: 20px; }
    .grade-widget { flex: 0 0 114px; background: var(--navy); border-radius: 12px; padding: 20px 14px; text-align: center; transition: background 0.35s ease; }
    .grade-widget-label { font-size: 9px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: rgba(255,255,255,0.38); margin-bottom: 10px; }
    .grade-letter { font-family: var(--mono); font-size: 56px; font-weight: 800; line-height: 1; color: var(--red); transition: color 0.35s ease; }
    .grade-note { font-size: 9px; color: rgba(255,255,255,0.28); margin-top: 6px; }
    .metric-widget { flex: 1; min-width: 128px; background: var(--white); border-radius: 12px; padding: 20px 14px; text-align: center; border: 1px solid var(--border); transition: background 0.35s ease, border-color 0.35s ease; }
    .metric-widget-label { font-size: 9px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: var(--light); margin-bottom: 10px; }
    .metric-number { font-family: var(--mono); font-size: 30px; font-weight: 800; color: var(--navy); line-height: 1; transition: color 0.3s ease; }
    .metric-unit { font-size: 13px; font-weight: 400; color: var(--light); }
    .metric-badge { display: inline-block; margin-top: 10px; padding: 3px 10px; border-radius: 20px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; transition: color 0.3s ease, opacity 0.3s ease; }
    .badge-red { background: var(--red-bg); color: #991b1b; }
    .badge-amber { background: var(--amber-bg); color: #92400e; }
    .badge-green { background: var(--green-bg); color: #166534; }
    .grade-summary { padding: 15px 18px; background: var(--white); border-radius: 10px; border-left: 3px solid var(--cyan); transition: border-color 0.35s ease, background 0.35s ease; }
    .grade-summary p { font-size: 14px; color: var(--mid); line-height: 1.7; }
    .grade-summary strong { color: var(--navy); }
    .grade-summary.flipped { border-left-color: var(--green); background: var(--green-bg); }
    .grade-widget.flipped { background: #166534; }
    .grade-widget.flipped .grade-letter { color: #86efac; }
    .grade-widget.flipped .grade-widget-label, .grade-widget.flipped .grade-note { color: rgba(255,255,255,0.55); }
    .metric-widget.flipped { background: var(--green-bg); border-color: #86efac; }
    .widget-val { display: inline; transition: opacity 0.2s ease; }
    .gauge-toggle-wrap { display: flex; justify-content: center; margin-bottom: 20px; }
    .gauge-toggle-btn { display: inline-flex; align-items: center; gap: 10px; background: var(--bg); border: 1.5px solid var(--border); border-radius: 30px; padding: 8px 16px; cursor: pointer; font-family: var(--font); -webkit-tap-highlight-color: transparent; min-height: 44px; transition: border-color 0.2s ease; }
    .gauge-toggle-btn:hover { border-color: var(--cyan); }
    .gauge-toggle-state { font-size: 12px; font-weight: 600; color: var(--navy); transition: color 0.25s ease; white-space: nowrap; }
    .gauge-toggle-switch { width: 36px; height: 20px; background: var(--border); border-radius: 10px; position: relative; transition: background 0.25s ease; flex-shrink: 0; }
    .gauge-toggle-btn.is-google .gauge-toggle-switch { background: var(--green); }
    .gauge-toggle-knob { position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%; background: var(--white); box-shadow: 0 1px 3px rgba(0,0,0,0.2); transition: left 0.25s ease; }
    .gauge-toggle-btn.is-google .gauge-toggle-knob { left: 19px; }
    .gauge-card { transition: background 0.3s ease, border-color 0.3s ease; }
    .gauge-fill { transition: stroke 0.4s ease, stroke-dasharray 0.5s ease; }
    .gauge-value { transition: fill 0.3s ease; }
    .gauges-grid { display: flex; gap: 14px; flex-wrap: wrap; margin-bottom: 24px; }
    .gauge-card { flex: 1; min-width: 160px; background: var(--white); border: 1px solid var(--border); border-radius: 12px; padding: 22px 16px 18px; text-align: center; }
    .gauge-svg { display: block; margin: 0 auto 10px; overflow: visible; }
    .gauge-track { fill: none; stroke: var(--bg); stroke-width: 8; stroke-linecap: round; }
    .gauge-fill { fill: none; stroke-width: 8; stroke-linecap: round; transition: stroke-dasharray 0.6s ease; }
    .gauge-fill-red { stroke: var(--red); }
    .gauge-fill-amber { stroke: var(--amber); }
    .gauge-fill-green { stroke: var(--green); }
    .gauge-value { font-family: var(--mono); font-size: 15px; font-weight: 700; fill: var(--navy); }
    .gauge-sub { font-size: 10px; fill: var(--light); }
    .gauge-metric-name { font-size: 12px; font-weight: 700; color: var(--navy); margin-bottom: 4px; }
    .gauge-status-pill { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; }
    .gauge-explain { font-size: 12px; color: var(--mid); line-height: 1.55; }
    .vitals-callout { background: var(--bg); border-radius: 10px; padding: 16px 18px; margin-top: 4px; }
    .vitals-callout p { font-size: 14px; color: var(--mid); line-height: 1.7; }
    .vitals-callout strong { color: var(--navy); }
    .fix-list { display: flex; flex-direction: column; gap: 0; border: 1px solid var(--border); border-radius: 14px; overflow: hidden; margin-bottom: 28px; }
    .fix-item { border-bottom: 1px solid var(--border); background: var(--white); transition: background 0.2s ease; }
    .fix-item:last-child { border-bottom: none; }
    .fix-item.is-open { background: #fafcff; }
    .fix-trigger { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px; background: transparent; border: none; cursor: pointer; text-align: left; -webkit-tap-highlight-color: transparent; min-height: 62px; }
    .fix-trigger-left { display: flex; align-items: center; gap: 14px; flex: 1; min-width: 0; }
    .fix-trigger-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .fix-trigger-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .fix-num { flex-shrink: 0; width: 32px; height: 32px; border-radius: 50%; background: var(--navy); display: flex; align-items: center; justify-content: center; font-family: var(--mono); font-size: 13px; font-weight: 700; color: var(--white); transition: background 0.25s ease, color 0.25s ease; }
    .fix-item.is-open .fix-num { background: var(--cyan); color: var(--navy); }
    .fix-title { font-size: 14px; font-weight: 700; color: var(--navy); line-height: 1.3; }
    .fix-hint { font-size: 11px; color: var(--light); transition: opacity 0.2s ease; }
    .fix-item.is-open .fix-hint { opacity: 0; height: 0; overflow: hidden; }
    .fix-chevron { color: var(--light); flex-shrink: 0; transition: transform 0.3s ease, color 0.2s ease; }
    .fix-item.is-open .fix-chevron { transform: rotate(180deg); color: var(--cyan); }
    .fix-detail { max-height: 0; overflow: hidden; transition: max-height 0.4s ease; }
    .fix-item.is-open .fix-detail { max-height: 500px; }
    .fix-detail-inner { padding: 0 18px 18px 64px; }
    .fix-consequence { font-size: 13px; color: var(--mid); line-height: 1.65; margin-bottom: 12px; }
    .fix-action-block { background: #f0fbff; border: 1px solid rgba(0,190,237,0.2); border-left: 3px solid var(--cyan); border-radius: 8px; padding: 12px 14px; }
    .fix-action-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: var(--cyan); margin-bottom: 4px; }
    .fix-action { font-size: 13px; color: var(--mid); line-height: 1.6; }
    .fix-action strong { color: var(--navy); font-weight: 600; }
    .ownership-badge { display: inline-block; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; padding: 3px 9px; border-radius: 20px; white-space: nowrap; }
    .own-fix { background: #e0f2fe; color: #0369a1; }
    .own-advise { background: var(--amber-bg); color: #92400e; }
    .own-platform { background: var(--bg); color: var(--light); border: 1px solid var(--border); }
    .accord-list { display: flex; flex-direction: column; gap: 0; margin-bottom: 20px; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; }
    .accord-item { border-bottom: 1px solid var(--border); }
    .accord-item:last-child { border-bottom: none; }
    .accord-trigger { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 18px 20px; background: var(--white); border: none; cursor: pointer; text-align: left; transition: background 0.2s ease; -webkit-tap-highlight-color: transparent; min-height: 56px; }
    .accord-trigger:hover { background: var(--bg); }
    .accord-item.is-open .accord-trigger { background: var(--bg); }
    .accord-left { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; }
    .accord-num { font-family: var(--mono); font-size: 10px; font-weight: 600; color: var(--light); letter-spacing: 1px; flex-shrink: 0; }
    .accord-title { font-size: 14px; font-weight: 700; color: var(--navy); line-height: 1.3; }
    .accord-right { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
    .accord-tag { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; padding: 3px 9px; border-radius: 20px; background: #e6f8fd; color: #0369a1; white-space: nowrap; }
    .accord-tag-hero { background: #ede9fe; color: #5b21b6; }
    .accord-tag-trust { background: var(--amber-bg); color: #92400e; }
    .accord-tag-copy { background: var(--green-bg); color: #166534; }
    .accord-chevron { color: var(--light); flex-shrink: 0; transition: transform 0.3s ease; }
    .accord-item.is-open .accord-chevron { transform: rotate(180deg); }
    .accord-body { max-height: 0; overflow: hidden; transition: max-height 0.4s ease; }
    .accord-item.is-open .accord-body { max-height: 600px; }
    .accord-content { padding: 0 20px 20px; }
    .accord-text { font-size: 13px; color: var(--mid); line-height: 1.7; margin-bottom: 12px; }
    .accord-opportunity { padding: 12px 14px; background: var(--white); border-radius: 8px; border-left: 3px solid var(--cyan); font-size: 13px; color: var(--mid); line-height: 1.65; margin-top: 12px; }
    .accord-opp-label { display: block; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: var(--cyan); margin-bottom: 5px; }
    .accord-headline-example { background: var(--navy); border-radius: 10px; padding: 18px 18px 16px; margin: 12px 0; }
    .accord-headline-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: var(--cyan); margin-bottom: 10px; }
    .accord-headline-text { font-size: 16px; font-weight: 700; color: #ffffff; line-height: 1.35; margin-bottom: 12px; }
    .accord-headline-why { font-size: 12px; color: rgba(255,255,255,0.55); line-height: 1.65; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px; }
    .accord-headline-why strong { color: rgba(255,255,255,0.85); }
    .obs-footnote { font-size: 12px; color: var(--light); line-height: 1.65; padding: 12px 16px; background: var(--bg); border-radius: 8px; border-left: 3px solid var(--border); margin-bottom: 40px; }
    .praxio-section { background: var(--navy); padding: 40px 40px; margin-top: 40px; }
    .praxio-section .section-label { color: var(--cyan); }
    .praxio-section .section-title { color: #fff; }
    .praxio-body { font-size: 14px; color: rgba(255,255,255,0.58); line-height: 1.75; margin-bottom: 30px; }
    .concern-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 28px; }
    .concern-card { background: rgba(255,255,255,0.06); border: 1.5px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 18px 16px; cursor: pointer; position: relative; overflow: hidden; transition: border-color 0.25s ease, background 0.25s ease, transform 0.2s ease, box-shadow 0.25s ease; opacity: 0; transform: translateY(18px); -webkit-tap-highlight-color: transparent; }
    .concern-card.card-visible { opacity: 1; transform: translateY(0); transition: opacity 0.5s ease, transform 0.5s ease, border-color 0.25s ease, background 0.25s ease, box-shadow 0.25s ease; }
    .concern-card:nth-child(1).card-visible { transition-delay: 0s; }
    .concern-card:nth-child(2).card-visible { transition-delay: 0.1s; }
    .concern-card:nth-child(3).card-visible { transition-delay: 0.2s; }
    .concern-card:nth-child(4).card-visible { transition-delay: 0.3s; }
    .concern-card:hover { border-color: rgba(0,190,237,0.4); background: rgba(255,255,255,0.09); transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.25); }
    .concern-card.is-selected { border-color: var(--cyan); background: rgba(0,190,237,0.1); transform: translateY(-2px); box-shadow: 0 8px 32px rgba(0,190,237,0.2); }
    .concern-card.is-selected::after { content: '\\2713'; position: absolute; top: 12px; right: 12px; width: 20px; height: 20px; border-radius: 50%; background: var(--cyan); color: var(--navy); font-size: 11px; font-weight: 800; display: block; line-height: 20px; text-align: center; }
    .concern-emoji { font-size: 22px; margin-bottom: 8px; line-height: 1; }
    .concern-title { font-size: 13px; font-weight: 700; color: #ffffff; line-height: 1.4; margin-bottom: 6px; }
    .concern-body { font-size: 12px; color: rgba(255,255,255,0.55); line-height: 1.6; margin-bottom: 8px; }
    .concern-select-hint { font-size: 10px; font-weight: 600; color: rgba(0,190,237,0.5); letter-spacing: 0.5px; text-transform: uppercase; transition: color 0.2s ease; }
    .concern-card:hover .concern-select-hint, .concern-card.is-selected .concern-select-hint { color: var(--cyan); }
    .praxio-divider { height: 1px; background: rgba(255,255,255,0.1); margin: 28px 0; }
    .dr-close { text-align: center; padding: 0 0 28px; }
    .dr-close-badge { display: inline-block; font-size: 10px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: var(--cyan); background: rgba(0,190,237,0.1); border: 1px solid rgba(0,190,237,0.25); border-radius: 20px; padding: 5px 14px; margin-bottom: 18px; }
    .dr-close-headline { font-size: 22px; font-weight: 700; color: #ffffff; line-height: 1.3; margin-bottom: 12px; transition: opacity 0.2s ease, transform 0.2s ease; }
    .dr-close-headline.is-updating { opacity: 0; transform: translateY(4px); }
    .dr-close-body { font-size: 14px; color: rgba(255,255,255,0.5); line-height: 1.7; transition: opacity 0.2s ease; }
    .dr-close-body.is-updating { opacity: 0; }
    @keyframes ctaPulse { 0% { box-shadow: 0 0 0 0 rgba(0,190,237,0.5); } 60% { box-shadow: 0 0 0 12px rgba(0,190,237,0); } 100% { box-shadow: 0 0 0 0 rgba(0,190,237,0); } }
    .cta-btn.pulse { animation: ctaPulse 0.7s ease forwards; }
    .cta-wrap { text-align: center; }
    .cta-btn { display: inline-block; background: var(--cyan); color: var(--navy); font-family: var(--font); font-size: 12px; font-weight: 800; letter-spacing: 0.09em; text-transform: uppercase; text-decoration: none; padding: 15px 36px; border-radius: 4px; margin-bottom: 10px; }
    .cta-sub { font-size: 11px; color: rgba(255,255,255,0.28); }
    .slider-section { padding: 32px 40px; background: var(--bg); border-top: 1px solid var(--border); }
    .slider-header { margin-bottom: 20px; }
    .slider-eyebrow { font-size: 10px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; color: var(--cyan); margin-bottom: 6px; }
    .slider-title { font-size: 17px; font-weight: 700; color: var(--navy); line-height: 1.3; margin-bottom: 4px; }
    .slider-subtitle { font-size: 12px; color: var(--light); }
    .slider-output-row { display: flex; gap: 10px; margin-bottom: 24px; }
    .slider-output-card { flex: 1; background: var(--white); border: 1px solid var(--border); border-radius: 10px; padding: 14px 12px; text-align: center; transition: border-color 0.3s ease; }
    .slider-output-card.active-bad { border-color: var(--red); background: var(--red-bg); }
    .slider-output-card.active-warn { border-color: var(--amber); background: var(--amber-bg); }
    .slider-output-card.active-good { border-color: var(--green); background: var(--green-bg); }
    .soc-label { font-size: 9px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: var(--light); margin-bottom: 6px; }
    .soc-value { font-family: var(--mono); font-size: 22px; font-weight: 800; color: var(--navy); line-height: 1; transition: color 0.3s ease; }
    .soc-sub { font-size: 10px; color: var(--light); margin-top: 3px; }
    .conv-bar-wrap { margin-bottom: 16px; }
    .conv-bar-labels { display: flex; justify-content: space-between; margin-bottom: 5px; }
    .conv-bar-label { font-size: 10px; color: var(--light); }
    .conv-bar-track { height: 8px; background: var(--border); border-radius: 4px; overflow: hidden; }
    .conv-bar-fill { height: 100%; background: linear-gradient(90deg, var(--green), var(--amber), var(--red)); border-radius: 4px; width: 0%; transition: width 0.4s ease; }
    .slider-consequence { font-size: 13px; color: var(--mid); line-height: 1.6; padding: 12px 14px; background: var(--white); border-radius: 8px; border-left: 3px solid var(--border); margin-bottom: 20px; transition: border-color 0.3s ease; min-height: 58px; }
    .slider-consequence strong { color: var(--navy); }
    .slider-track-wrap { position: relative; padding-bottom: 28px; margin-bottom: 4px; }
    .speed-slider { -webkit-appearance: none; appearance: none; width: 100%; height: 6px; border-radius: 3px; background: linear-gradient(90deg, var(--green) 0%, var(--amber) 45%, var(--red) 100%); outline: none; cursor: pointer; }
    .speed-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 24px; height: 24px; border-radius: 50%; background: var(--navy); border: 3px solid var(--white); box-shadow: 0 2px 8px rgba(0,0,0,0.25); cursor: grab; transition: transform 0.15s ease; }
    .speed-slider:active::-webkit-slider-thumb { transform: scale(1.2); cursor: grabbing; }
    .speed-slider::-moz-range-thumb { width: 24px; height: 24px; border-radius: 50%; background: var(--navy); border: 3px solid var(--white); box-shadow: 0 2px 8px rgba(0,0,0,0.25); cursor: grab; }
    .slider-stops { display: flex; justify-content: space-between; position: absolute; bottom: 0; left: 0; right: 0; }
    .slider-stop { text-align: center; font-family: var(--mono); font-size: 9px; color: var(--light); line-height: 1.2; }
    .slider-stop.stop-current { color: var(--amber); font-weight: 700; }
    .slider-stop-tick { width: 1px; height: 5px; background: var(--border); margin: 0 auto 3px; }
    .slider-stop.stop-current .slider-stop-tick { background: var(--amber); }
    .stop-you { position: absolute; bottom: 0; transform: translateX(-50%); text-align: center; font-family: var(--mono); font-size: 9px; color: var(--amber); font-weight: 700; line-height: 1.2; }
    .stop-you .slider-stop-tick { background: var(--amber); }
    .slider-benchmark { font-size: 10px; color: var(--light); text-align: center; margin-top: 4px; }
    .slider-benchmark span { color: var(--navy); font-weight: 600; }
    .progress-bar { position: fixed; top: 0; left: 0; width: 0%; height: 3px; background: var(--cyan); z-index: 9999; transition: width 0.1s linear; }
    .toggle-btn-wrap { text-align: center; margin-top: 20px; }
    .toggle-btn { display: inline-flex; align-items: center; gap: 8px; background: var(--white); border: 1.5px solid var(--border); border-radius: 6px; padding: 10px 18px; font-family: var(--font); font-size: 12px; font-weight: 700; color: var(--navy); letter-spacing: 0.04em; cursor: pointer; transition: border-color 0.2s ease, background 0.2s ease, color 0.2s ease; -webkit-tap-highlight-color: transparent; min-height: 44px; }
    .toggle-btn:hover { border-color: var(--cyan); color: var(--cyan); }
    .toggle-btn.is-after { background: var(--green-bg); border-color: var(--green); color: #166534; }
    .toggle-btn-icon { font-size: 14px; transition: transform 0.3s ease; }
    .toggle-btn.is-after .toggle-btn-icon { transform: rotate(180deg); }
    .footer { padding: 28px 40px 36px; border-top: 1px solid var(--border); text-align: center; }
    .footer-mark { display: inline-flex; align-items: center; gap: 8px; margin-bottom: 10px; }
    .footer-mark-label { font-size: 11px; font-weight: 700; letter-spacing: 3.5px; text-transform: uppercase; color: var(--navy); }
    .footer-links { font-size: 12px; color: var(--light); margin-bottom: 6px; }
    .footer-links a { color: var(--light); text-decoration: underline; }
    .footer-copy { font-size: 11px; color: #94a3b8; }
    @media (max-width: 600px) { ... }
    @media (max-width: 380px) { ... }
  </style>
</head>
<body>
  <!-- Full HTML template body with {{PLACEHOLDER}} tokens -->
  <!-- See source for complete markup -->
</body>
</html>`;

// ── PERFORM REPLACEMENTS ───────────────────────────────────
let html = template;
for (const [placeholder, value] of Object.entries(r)) {
  html = html.split(placeholder).join(value);
}

// ── OUTPUT ─────────────────────────────────────────────────
return [{ json: {
  html: html,
  reportSlug: reportSlug,
  filename: reportSlug + '.html',
  website_url: data.website_url,
  first_name: data.first_name,
  mobile_number: data.mobile_number
}}];
```

---

## Input Variables (from `$json`)

| Variable | Description |
|---|---|
| `website_url` | Prospect's URL — used for slug and display |
| `BUSINESS_NAME` | Client display name |
| `report_date` | Formatted date string |
| `report_year` | Four-digit year for footer copyright |
| `GRADE` | Overall letter grade (e.g. `D`, `C+`) |
| `GRADE_SUMMARY_HTML` | HTML summary paragraph for current scorecard |
| `LCP_VALUE` | Numeric LCP in seconds |
| `LCP_STATUS` | `critical` / `needs-work` / `good` |
| `LCP_EXPLAIN` | Plain-English explanation of LCP result |
| `TBT_VALUE` | Numeric TBT in seconds |
| `TBT_STATUS` | `critical` / `needs-work` / `good` |
| `TBT_EXPLAIN` | Plain-English explanation of TBT result |
| `CLS_VALUE` | Numeric CLS score |
| `CLS_STATUS` | `critical` / `needs-work` / `good` |
| `CLS_EXPLAIN` | Plain-English explanation of CLS result |
| `VITALS_CALLOUT_HTML` | HTML callout under the gauges section |
| `FIX_COUNT` | Number of fix items (default: 4) |
| `FIX_N_HTML` | HTML for each fix card (1–N) |
| `OBS_SECTION_TITLE` | Section 3 heading |
| `OBS_CARD_1_TITLE` | Observation card 1 title |
| `OBS_CARD_1_TAG` | Tag type: `above-the-fold` / `trust-signal` / `copywriting` |
| `OBS_CARD_1_HTML` | Card 1 body HTML |
| `OBS_CARD_1_OPPORTUNITY` | Card 1 opportunity block HTML |
| `OBS_CARD_2_TITLE` | Observation card 2 title |
| `OBS_CARD_2_TAG` | Tag type |
| `OBS_CARD_2_HTML` | Card 2 body HTML |
| `OBS_CARD_2_OPPORTUNITY` | Card 2 opportunity block HTML |
| `OBS_CARD_3_TITLE` | Observation card 3 title |
| `OBS_CARD_3_TAG` | Tag type |
| `OBS_CARD_3_HTML` | Card 3 body HTML |
| `OBS_CARD_3_OPPORTUNITY` | Card 3 opportunity block HTML |
| `OBS_CARD_3_HEADLINE` | Suggested new headline text |
| `OBS_CARD_3_HEADLINE_RATIONALE` | Why the headline works |
| `PROJECTED_LCP` | Post-fix projected LCP value |
| `PROJECTED_TBT` | Post-fix projected TBT value |
| `PROJECTED_GRADE` | Post-fix projected grade (e.g. `B+`) |
| `PROJECTED_SUMMARY_HTML` | HTML summary for projected scorecard state |
| `first_name` | Passed through to output (for GHL SMS) |
| `mobile_number` | Passed through to output (for GHL SMS) |

---

## Output

Returns a single item with:

```json
{
  "html": "<full rendered HTML string>",
  "reportSlug": "domainname-a1b2c3d4",
  "filename": "domainname-a1b2c3d4.html",
  "website_url": "https://example.com.au",
  "first_name": "Jane",
  "mobile_number": "+61400000000"
}
```

---

## Notes

- `reportSlug` is assembled from the sanitised domain + a random 8-character hex hash.
- TTI is derived as `LCP + TBT` and drives the speed slider initial position.
- All HTML strings injected into inline JS are escaped via `jsEsc()` to prevent quote-breaking.
- The `{{JS_*}}` placeholder variants are the escaped equivalents used inside `<script>` blocks.
- Fix cards support two input formats: full accordion markup (passed through as-is) or the simpler `fix-card` format (assembled by the node).
- Observation cards similarly support pre-built `accord-item` markup or the structured field format.
