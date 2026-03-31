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
    @media (max-width: 600px) {
      .hero { padding: 28px 20px 28px; }
      .hero-title { font-size: 22px; max-width: 100%; }
      .hero-url { font-size: 11px; }
      .grade-section { padding: 24px 20px; }
      .section { padding: 28px 20px 0; }
      .praxio-section { padding: 28px 20px; }
      .footer { padding: 24px 20px 28px; }
      .slider-section { padding: 24px 20px; }
      .section-title { font-size: 18px; }
      .praxio-section .section-title { font-size: 18px; }
      .section-body { font-size: 13px; }
      .praxio-body { font-size: 13px; }
      .widgets-row { gap: 10px; }
      .grade-widget { flex: 0 0 100%; }
      .metric-widget { flex: 1 1 calc(50% - 5px); min-width: 0; }
      .metric-number { font-size: 26px; }
      .gauge-toggle-btn { padding: 8px 12px; gap: 8px; }
      .gauge-toggle-state { font-size: 11px; white-space: nowrap; }
      .gauges-grid { gap: 10px; }
      .gauge-card { flex: 1 1 calc(50% - 5px); min-width: 0; padding: 14px 8px 12px; }
      .gauge-svg { width: 80px; height: 48px; }
      .gauge-metric-name { font-size: 11px; }
      .gauge-explain { font-size: 11px; }
      .slider-title { font-size: 15px; }
      .slider-output-row { gap: 6px; }
      .slider-output-card { padding: 10px 8px; }
      .soc-label { font-size: 8px; letter-spacing: 1px; }
      .soc-value { font-size: 16px; }
      .soc-sub { font-size: 9px; }
      .slider-stop { font-size: 8px; }
      .slider-consequence { font-size: 12px; }
      .accord-tag { display: none; }
      .accord-title { font-size: 13px; }
      .accord-trigger { min-height: 52px; }
      .fix-trigger { padding: 14px 16px; min-height: 56px; }
      .fix-detail-inner { padding: 0 16px 16px 60px; }
      .fix-title { font-size: 13px; }
      .fix-consequence { font-size: 12px; }
      .fix-action { font-size: 12px; }
      .ownership-badge { font-size: 8px; padding: 3px 8px; display: none; }
      .vitals-callout { padding: 14px 16px; }
      .vitals-callout p { font-size: 13px; }
      .concern-grid { grid-template-columns: 1fr; }
      .dr-close-headline { font-size: 18px; }
      .dr-close-body { font-size: 13px; }
      .cta-btn { width: 100%; padding: 15px 20px; font-size: 12px; box-sizing: border-box; }
    }
    @media (max-width: 380px) {
      .hero-title { font-size: 19px; }
      .metric-widget { flex: 0 0 100%; }
      .gauge-card { flex: 0 0 100%; }
      .soc-value { font-size: 14px; }
      .gauge-toggle-state { font-size: 10px; }
      .gauge-toggle-switch { width: 30px; }
      .accord-title { font-size: 12px; }
      .cta-btn { font-size: 11px; letter-spacing: 0.5px; }
    }
  </style>
</head>
<body>
<div class="wrapper">
  <div class="hero">
    <div class="brand-row">
      <svg class="brand-mark" viewBox="0 0 117 117" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M58.5312 0H117V29.2578C117 45.3426 103.83 58.5156 87.75 58.5156H117V117H87.75C71.6695 117 58.5 103.827 58.5 87.7422V117H0V87.7422C0 71.6574 13.1695 58.4844 29.25 58.4844H0V0H29.25C45.393 0 58.5312 13.173 58.5312 29.2578V0Z" fill="#EBECF1"/>
      </svg>
      <span class="brand-name">Praxio</span>
    </div>
    <div class="hero-label">Website Performance Report</div>
    <div class="hero-title">Your site is keeping visitors waiting. Here is what Google sees.</div>
    <div class="hero-url">{{CLIENT_URL}} &nbsp;·&nbsp; {{REPORT_DATE}}</div>
  </div>
  <div class="grade-section">
    <div class="section-label">Your Results</div>
    <div class="section-title">The scorecard.</div>
    <div class="widgets-row">
      <div class="grade-widget" id="w-grade">
        <div class="grade-widget-label">Overall Grade</div>
        <div class="grade-letter" id="w-grade-val">{{GRADE}}</div>
        <div class="grade-note" id="w-grade-note">out of A+</div>
      </div>
      <div class="metric-widget" id="w-lcp">
        <div class="metric-widget-label">Content Loads In</div>
        <div class="metric-number"><span class="widget-val" id="w-lcp-val">{{LCP_VALUE}}</span><span class="metric-unit">s</span></div>
        <div class="metric-badge" id="w-lcp-badge" style="background:{{LCP_BADGE_BG}};color:{{LCP_BADGE_COLOR}};">{{LCP_STATUS}}</div>
      </div>
      <div class="metric-widget" id="w-tbt">
        <div class="metric-widget-label">Page Frozen For</div>
        <div class="metric-number"><span class="widget-val" id="w-tbt-val">{{TBT_VALUE}}</span><span class="metric-unit">s</span></div>
        <div class="metric-badge" id="w-tbt-badge" style="background:{{TBT_BADGE_BG}};color:{{TBT_BADGE_COLOR}};">{{TBT_STATUS}}</div>
      </div>
    </div>
    <div class="grade-summary" id="grade-summary">
      <p id="grade-summary-text">{{GRADE_SUMMARY_HTML}}</p>
    </div>
    <div class="toggle-btn-wrap">
      <button class="toggle-btn" id="toggle-btn" aria-pressed="false">
        <span class="toggle-btn-icon">✦</span>
        <span class="toggle-btn-label">See projected scores after fixes</span>
      </button>
    </div>
  </div>
  <div class="slider-section">
    <div class="slider-header">
      <div class="slider-eyebrow">Interactive</div>
      <div class="slider-title">What does load time actually cost you?</div>
      <div class="slider-subtitle">Drag the slider to see how page speed affects conversions. Based on published research benchmarks.</div>
    </div>
    <div class="slider-output-row">
      <div class="slider-output-card" id="card-speed">
        <div class="soc-label">Load Time</div>
        <div class="soc-value" id="out-speed">{{TTI_DISPLAY}}</div>
        <div class="soc-sub">time to interactive</div>
      </div>
      <div class="slider-output-card" id="card-loss">
        <div class="soc-label">Conversion Loss</div>
        <div class="soc-value" id="out-loss">13%</div>
        <div class="soc-sub">vs. a 1s page</div>
      </div>
      <div class="slider-output-card" id="card-bounce">
        <div class="soc-label">Mobile Bounce Risk</div>
        <div class="soc-value" id="out-bounce">Med</div>
        <div class="soc-sub">at this speed</div>
      </div>
    </div>
    <div class="conv-bar-wrap">
      <div class="conv-bar-labels">
        <span class="conv-bar-label">Full conversion potential</span>
        <span class="conv-bar-label">Severe loss</span>
      </div>
      <div class="conv-bar-track">
        <div class="conv-bar-fill" id="conv-bar"></div>
      </div>
    </div>
    <div class="slider-consequence" id="slider-msg">At <strong>{{TTI_DISPLAY}}</strong>, your visitors are waiting.</div>
    <div class="slider-track-wrap">
      <input type="range" class="speed-slider" id="speed-slider" min="10" max="80" value="{{TTI_SLIDER_INT}}" step="1" aria-label="Page load time in seconds">
      <div class="slider-stops">
        <div class="slider-stop"><div class="slider-stop-tick"></div>1s<br>Ideal</div>
        <div class="slider-stop"><div class="slider-stop-tick"></div>2s</div>
        <div class="slider-stop"><div class="slider-stop-tick"></div>4s</div>
        <div class="slider-stop"><div class="slider-stop-tick"></div>6s</div>
        <div class="slider-stop"><div class="slider-stop-tick"></div>8s</div>
      </div>
      <div class="stop-you" id="stop-current" style="left:{{YOU_MARKER_PCT}}%"><div class="slider-stop-tick"></div><span id="you-val">{{TTI_DISPLAY}}</span><br>You</div>
    </div>
    <div class="slider-benchmark">Source: <span>Portent (2019)</span> and <span>Google/Deloitte (2020)</span>. Every 1-second delay reduces conversions by approximately 7%.</div>
  </div>
  <div class="section">
    <div class="section-label">Section 1</div>
    <div class="section-title">How Google scores your site.</div>
    <p class="section-body">Google officially measures three things when deciding where your site ranks.</p>
    <div class="gauge-toggle-wrap">
      <button class="gauge-toggle-btn" id="gauge-toggle-btn" aria-pressed="false" onclick="toggleGauges()">
        <span class="gauge-toggle-state" id="gauge-toggle-label">Your current scores</span>
        <span class="gauge-toggle-switch"><span class="gauge-toggle-knob" id="gauge-toggle-knob"></span></span>
        <span class="gauge-toggle-state" id="gauge-toggle-label-right" style="color:rgba(0,0,0,0.35);">Google's targets</span>
      </button>
    </div>
    <div class="gauges-grid">
      <div class="gauge-card" id="gc-lcp">
        <svg class="gauge-svg" width="100" height="58" viewBox="0 0 100 58">
          <path d="M 10 50 A 40 40 0 0 1 90 50" class="gauge-track"/>
          <path d="M 10 50 A 40 40 0 0 1 90 50" class="gauge-fill" id="gf-lcp" stroke-dasharray="{{LCP_DASH}}" stroke-dashoffset="0"/>
          <text x="50" y="46" text-anchor="middle" class="gauge-value" id="gv-lcp">{{LCP_VALUE}}s</text>
          <text x="50" y="57" text-anchor="middle" class="gauge-sub">LCP</text>
        </svg>
        <div class="gauge-metric-name">Content Speed</div>
        <div class="gauge-status-pill" id="gp-lcp" style="background:{{LCP_BADGE_BG}};color:{{LCP_BADGE_COLOR}};">{{LCP_STATUS}}</div>
        <div class="gauge-explain" id="ge-lcp">{{LCP_EXPLAIN}}</div>
      </div>
      <div class="gauge-card" id="gc-tbt">
        <svg class="gauge-svg" width="100" height="58" viewBox="0 0 100 58">
          <path d="M 10 50 A 40 40 0 0 1 90 50" class="gauge-track"/>
          <path d="M 10 50 A 40 40 0 0 1 90 50" class="gauge-fill" id="gf-tbt" stroke-dasharray="{{TBT_DASH}}" stroke-dashoffset="0"/>
          <text x="50" y="46" text-anchor="middle" class="gauge-value" id="gv-tbt">{{TBT_VALUE}}s</text>
          <text x="50" y="57" text-anchor="middle" class="gauge-sub">TBT</text>
        </svg>
        <div class="gauge-metric-name">Page Freeze Time</div>
        <div class="gauge-status-pill" id="gp-tbt" style="background:{{TBT_BADGE_BG}};color:{{TBT_BADGE_COLOR}};">{{TBT_STATUS}}</div>
        <div class="gauge-explain" id="ge-tbt">{{TBT_EXPLAIN}}</div>
      </div>
      <div class="gauge-card" id="gc-cls">
        <svg class="gauge-svg" width="100" height="58" viewBox="0 0 100 58">
          <path d="M 10 50 A 40 40 0 0 1 90 50" class="gauge-track"/>
          <path d="M 10 50 A 40 40 0 0 1 90 50" class="gauge-fill" id="gf-cls" stroke-dasharray="{{CLS_DASH}}" stroke-dashoffset="0"/>
          <text x="50" y="46" text-anchor="middle" class="gauge-value" id="gv-cls">{{CLS_VALUE}}</text>
          <text x="50" y="57" text-anchor="middle" class="gauge-sub">CLS</text>
        </svg>
        <div class="gauge-metric-name">Layout Stability</div>
        <div class="gauge-status-pill" id="gp-cls" style="background:{{CLS_BADGE_BG}};color:{{CLS_BADGE_COLOR}};">{{CLS_STATUS}}</div>
        <div class="gauge-explain" id="ge-cls">{{CLS_EXPLAIN}}</div>
      </div>
    </div>
    <div class="vitals-callout">
      <p>{{VITALS_CALLOUT_HTML}}</p>
    </div>
  </div>
  <div class="divider" style="margin-top: 40px;"></div>
  <div class="section">
    <div class="section-label">Section 2</div>
    <div class="section-title">What to fix first.</div>
    <div class="fix-list">
      {{FIX_LIST_HTML}}
    </div>
  </div>
  <div class="divider"></div>
  <div class="section">
    <div class="section-label">Section 3</div>
    <div class="section-title">{{OBS_SECTION_TITLE}}</div>
    <p class="section-body">Speed fixes get visitors to your page. These three observations are about what happens next. Tap each one to read the detail.</p>
    <div class="accord-list">
      {{OBS_CARD_1_HTML}}
      {{OBS_CARD_2_HTML}}
      {{OBS_CARD_3_HTML}}
    </div>
    <div class="obs-footnote">These are observations from reviewing the homepage as a first-time visitor. They complement the speed fixes, not replace them. A faster page gets people there. A clearer page keeps them.</div>
  </div>
  <div class="divider"></div>
  <div class="praxio-section">
    <div class="section-label">Section 4</div>
    <div class="section-title">Most websites are not broken. They are just not working hard enough.</div>
    <p class="praxio-body">You have just seen what is slowing your site down. But speed is one layer. The bigger question is whether your website is actually built to grow your business, or just to exist. That is a harder question, and it is the one worth 15 minutes of your time.</p>
    <div class="concern-grid" id="concern-grid">
      <div class="concern-card" data-key="access" onclick="selectConcern(this)" data-headline="Let us find out who actually controls your site." data-body="In 15 minutes we can map out what you own, what someone else holds, and what your options are. No surprises later.">
        <div class="concern-emoji">🔑</div>
        <div class="concern-title">You are not sure who owns or controls your site</div>
        <div class="concern-body">If your web person left tomorrow, would you still have access? We help you understand what you own, what you do not, and what that means for your options going forward.</div>
        <div class="concern-select-hint">Tap if this sounds familiar</div>
      </div>
      <div class="concern-card" data-key="value" onclick="selectConcern(this)" data-headline="Let us show you what your site is actually doing for your spend." data-body="In 15 minutes we will give you a plain-language read on whether your website is working for or against your marketing. No jargon, just clarity.">
        <div class="concern-emoji">💸</div>
        <div class="concern-title">You are not sure you are getting value from what you spend</div>
        <div class="concern-body">Most business owners have no way to measure whether their site is helping or hurting their marketing spend. We give you a clear picture, in plain language, before any work begins.</div>
        <div class="concern-select-hint">Tap if this sounds familiar</div>
      </div>
      <div class="concern-card" data-key="rebuild" onclick="selectConcern(this)" data-headline="Let us tell you honestly: fix it or rebuild it." data-body="In 15 minutes we will assess your current platform and tell you which path makes sense for your business, and what each option would realistically cost.">
        <div class="concern-emoji">🏗️</div>
        <div class="concern-title">You wonder if a rebuild is worth it or just a big expense</div>
        <div class="concern-body">Sometimes fixes are the right answer. Sometimes the platform itself is the problem. We will tell you honestly which situation you are in, and what each path would realistically cost.</div>
        <div class="concern-select-hint">Tap if this sounds familiar</div>
      </div>
      <div class="concern-card" data-key="landing" onclick="selectConcern(this)" data-headline="Let us scope the landing pages your campaigns actually need." data-body="In 15 minutes we will map out which campaigns need dedicated pages, what they should say, and what it would take to build them properly.">
        <div class="concern-emoji">📣</div>
        <div class="concern-title">Your ads send traffic to a homepage that was never built to convert it</div>
        <div class="concern-body">Every campaign that lands on your homepage is losing leads it should not lose. Dedicated landing pages fix that. We scope what you need and what it would take to build it properly.</div>
        <div class="concern-select-hint">Tap if this sounds familiar</div>
      </div>
    </div>
    <div class="praxio-divider"></div>
    <div class="dr-close">
      <div class="dr-close-badge">Backed by pointdot &nbsp;·&nbsp; 20-person performance marketing team</div>
      <h3 class="dr-close-headline" id="cta-headline">One 15-minute call.<br>A clear picture of what your site actually needs.</h3>
      <p class="dr-close-body" id="cta-body">No pitch deck. No jargon. No obligation.<br>Just honest answers about what is worth doing and what is not.</p>
    </div>
    <div class="cta-wrap">
      <a href="https://link.pdwise.com.au/widget/booking/huOcbKfS20zYCrhWjjZH" class="cta-btn" id="cta-main-btn">▸ Book Your Free 15-Minute Scoping Call</a>
      <div class="cta-sub">Web &nbsp;·&nbsp; Paid Media &nbsp;·&nbsp; Conversion Strategy &nbsp;·&nbsp; All under one roof.</div>
    </div>
  </div>
  <div class="divider" style="margin: 0 40px;"></div>
  <div class="footer">
    <div class="footer-mark">
      <svg width="24" height="24" viewBox="0 0 117 117" fill="none" xmlns="http://www.w3.org/2000/svg" style="opacity:0.55;">
        <path d="M58.5312 0H117V29.2578C117 45.3426 103.83 58.5156 87.75 58.5156H117V117H87.75C71.6695 117 58.5 103.827 58.5 87.7422V117H0V87.7422C0 71.6574 13.1695 58.4844 29.25 58.4844H0V0H29.25C45.393 0 58.5312 13.173 58.5312 29.2578V0Z" fill="#002237"/>
      </svg>
      <span class="footer-mark-label">Praxio</span>
    </div>
    <div class="footer-links">
      <a href="https://praxio.com.au">praxio.com.au</a> &nbsp;·&nbsp; <a href="mailto:team@praxio.com.au">team@praxio.com.au</a>
    </div>
    <div class="footer-copy">© {{REPORT_YEAR}} Praxio. Confidential report prepared for {{CLIENT_NAME}}.</div>
  </div>
</div>
<div class="progress-bar" id="progress-bar"></div>
<script>
(function(){var bar=document.getElementById('progress-bar');window.addEventListener('scroll',function(){var s=window.scrollY||document.documentElement.scrollTop;var d=document.documentElement.scrollHeight-window.innerHeight;bar.style.width=Math.min(d>0?(s/d)*100:0,100)+'%';},{passive:true});})();
(function(){var cards=document.querySelectorAll('.concern-card');if('IntersectionObserver' in window){var io=new IntersectionObserver(function(entries){entries.forEach(function(entry){if(entry.isIntersecting){entry.target.classList.add('card-visible');io.unobserve(entry.target);}});},{threshold:0.15});cards.forEach(function(card){io.observe(card);});}else{cards.forEach(function(c){c.classList.add('card-visible');});}
var defaultHeadline='One 15-minute call.<br>A clear picture of what your site actually needs.';var defaultBody='No pitch deck. No jargon. No obligation.<br>Just honest answers about what is worth doing and what is not.';
var multiMap={access:'site ownership',value:'spend',rebuild:'your platform',landing:'landing pages'};
function buildMultiCopy(sel){var count=sel.length;if(count>=4){return{headline:'You have flagged the full picture. Let us cover it all.',body:'15 minutes. Every item on your list. Honest answers and a clear path forward.'};}var keys=[];sel.forEach(function(c){keys.push(c.dataset.key);});var topics=keys.map(function(k){return multiMap[k]||k;});var joined;if(topics.length===2){joined=topics[0]+' and '+topics[1];}else{joined=topics[0]+', '+topics[1]+', and '+topics[2];}return{headline:'Let us cover '+joined+' in one call.',body:'15 minutes. Every item on your list. Honest answers and a clear path forward.'};}

window.selectConcern=function(card){var nowSelected=!card.classList.contains('is-selected');card.classList.toggle('is-selected',nowSelected);var hint=card.querySelector('.concern-select-hint');if(hint)hint.textContent=nowSelected?'On the agenda ✓':'Tap if this sounds familiar';var selected=document.querySelectorAll('.concern-card.is-selected');var headline=document.getElementById('cta-headline');var body=document.getElementById('cta-body');var btn=document.getElementById('cta-main-btn');var newH,newB;if(selected.length===0){newH=defaultHeadline;newB=defaultBody;}else if(selected.length===1){newH=selected[0].dataset.headline;newB=selected[0].dataset.body;}else{var mc=buildMultiCopy(selected);newH=mc.headline;newB=mc.body;}headline.classList.add('is-updating');body.classList.add('is-updating');setTimeout(function(){headline.innerHTML=newH;body.innerHTML=newB;headline.classList.remove('is-updating');body.classList.remove('is-updating');},200);if(nowSelected){btn.classList.remove('pulse');void btn.offsetWidth;btn.classList.add('pulse');setTimeout(function(){btn.classList.remove('pulse');},800);if(window.innerWidth<=600&&selected.length>=2){setTimeout(function(){btn.scrollIntoView({behavior:'smooth',block:'center'});},350);}}};})();
(function(){window.toggleGauges=function(){var btn=document.getElementById('gauge-toggle-btn');var isGoogle=btn.classList.toggle('is-google');var labelL=document.getElementById('gauge-toggle-label');var labelR=document.getElementById('gauge-toggle-label-right');labelL.style.color=isGoogle?'rgba(0,0,0,0.35)':'';labelR.style.color=isGoogle?'':'rgba(0,0,0,0.35)';var states={current:{lcp:{dash:'{{LCP_DASH}}',stroke:'{{LCP_STROKE}}',val:'{{LCP_VALUE}}s',pill:'{{LCP_STATUS}}',pillBg:'{{LCP_BADGE_BG}}',pillCol:'{{LCP_BADGE_COLOR}}',explain:'{{JS_LCP_EXPLAIN}}'},tbt:{dash:'{{TBT_DASH}}',stroke:'{{TBT_STROKE}}',val:'{{TBT_VALUE}}s',pill:'{{TBT_STATUS}}',pillBg:'{{TBT_BADGE_BG}}',pillCol:'{{TBT_BADGE_COLOR}}',explain:'{{JS_TBT_EXPLAIN}}'},cls:{dash:'8 118',stroke:'#22c55e',val:'{{CLS_VALUE}}',pill:'{{CLS_STATUS}}',pillBg:'{{CLS_BADGE_BG}}',pillCol:'{{CLS_BADGE_COLOR}}',explain:'{{JS_CLS_EXPLAIN}}'},callout:'{{JS_VITALS_CALLOUT_HTML}}'},google:{lcp:{dash:'22 104',stroke:'#22c55e',val:'<1.2s',pill:'Target',pillBg:'var(--green-bg)',pillCol:'#166534',explain:'Google considers pages loading in under 1.2 seconds to offer a good experience. This is an achievable target with the fixes in this report.'},tbt:{dash:'19 107',stroke:'#22c55e',val:'<0.20s',pill:'Target',pillBg:'var(--green-bg)',pillCol:'#166534',explain:'Under 0.20s means the page responds almost immediately after it appears. Visitors can tap, scroll, and book without any noticeable freeze.'},cls:{dash:'8 118',stroke:'#22c55e',val:'0',pill:'Target ✓',pillBg:'var(--green-bg)',pillCol:'#166534',explain:'You already meet this target. Nothing to change here.'},callout:'These are the scores Google uses to rank your site and the thresholds Praxio targets. <strong>All three are achievable with the fixes in this report.</strong>'}};var s=isGoogle?states.google:states.current;function applyGauge(id,d){var f=document.getElementById('gf-'+id);var v=document.getElementById('gv-'+id);var p=document.getElementById('gp-'+id);var e=document.getElementById('ge-'+id);f.setAttribute('stroke-dasharray',d.dash);f.style.stroke=d.stroke;v.textContent=d.val;p.textContent=d.pill;p.style.background=d.pillBg;p.style.color=d.pillCol;e.textContent=d.explain;}applyGauge('lcp',s.lcp);applyGauge('tbt',s.tbt);applyGauge('cls',s.cls);var callout=document.querySelector('.vitals-callout p');if(callout)callout.innerHTML=s.callout;};})();
(function(){var btn=document.getElementById('toggle-btn');var btnLabel=btn.querySelector('.toggle-btn-label');var wGrade=document.getElementById('w-grade');var wGradeVal=document.getElementById('w-grade-val');var wGradeNote=document.getElementById('w-grade-note');var wLcp=document.getElementById('w-lcp');var wLcpVal=document.getElementById('w-lcp-val');var wLcpBadge=document.getElementById('w-lcp-badge');var wTbt=document.getElementById('w-tbt');var wTbtVal=document.getElementById('w-tbt-val');var wTbtBadge=document.getElementById('w-tbt-badge');var summary=document.getElementById('grade-summary');var summaryText=document.getElementById('grade-summary-text');
var before={grade:'{{GRADE}}',gradeNote:'out of A+',lcpVal:'{{LCP_VALUE}}',lcpBadgeText:'{{LCP_STATUS}}',lcpBadgeBg:'{{LCP_BADGE_BG}}',lcpBadgeColor:'{{LCP_BADGE_COLOR}}',tbtVal:'{{TBT_VALUE}}',tbtBadgeText:'{{TBT_STATUS}}',tbtBadgeBg:'{{TBT_BADGE_BG}}',tbtBadgeColor:'{{TBT_BADGE_COLOR}}',summaryHtml:'{{JS_GRADE_SUMMARY_HTML}}'};
var after={grade:'${projGrade}',gradeNote:'projected target',lcpVal:'{{PROJECTED_LCP}}',lcpBadgeText:'Good',lcpBadgeBg:'var(--green-bg)',lcpBadgeColor:'#166534',tbtVal:'{{PROJECTED_TBT}}',tbtBadgeText:'Good',tbtBadgeBg:'var(--green-bg)',tbtBadgeColor:'#166534',summaryHtml:'{{JS_PROJECTED_SUMMARY_HTML}}'};
var isAfter=false;function applyState(state,flipped){wGradeVal.textContent=state.grade;wGradeNote.textContent=state.gradeNote;wGrade.classList.toggle('flipped',flipped);wLcpVal.textContent=state.lcpVal;wLcpBadge.textContent=state.lcpBadgeText;wLcpBadge.style.background=state.lcpBadgeBg;wLcpBadge.style.color=state.lcpBadgeColor;wLcp.classList.toggle('flipped',flipped);wTbtVal.textContent=state.tbtVal;wTbtBadge.textContent=state.tbtBadgeText;wTbtBadge.style.background=state.tbtBadgeBg;wTbtBadge.style.color=state.tbtBadgeColor;wTbt.classList.toggle('flipped',flipped);summaryText.innerHTML=state.summaryHtml;summary.classList.toggle('flipped',flipped);btn.classList.toggle('is-after',flipped);btn.setAttribute('aria-pressed',flipped?'true':'false');btnLabel.textContent=flipped?'Back to current scores':'See projected scores after fixes';}
btn.addEventListener('click',function(){isAfter=!isAfter;applyState(isAfter?after:before,isAfter);});})();
window.toggleFix=function(id){var item=document.getElementById(id);var trigger=item.querySelector('.fix-trigger');var isOpen=item.classList.toggle('is-open');trigger.setAttribute('aria-expanded',isOpen?'true':'false');};
function toggleAccord(id){var item=document.getElementById(id);var trigger=item.querySelector('.accord-trigger');var isOpen=item.classList.contains('is-open');document.querySelectorAll('.accord-item').forEach(function(el){el.classList.remove('is-open');el.querySelector('.accord-trigger').setAttribute('aria-expanded','false');});if(!isOpen){item.classList.add('is-open');trigger.setAttribute('aria-expanded','true');}}
(function(){var slider=document.getElementById('speed-slider');var outSpeed=document.getElementById('out-speed');var outLoss=document.getElementById('out-loss');var outBounce=document.getElementById('out-bounce');var convBar=document.getElementById('conv-bar');var sliderMsg=document.getElementById('slider-msg');var cardSpeed=document.getElementById('card-speed');var cardLoss=document.getElementById('card-loss');var cardBounce=document.getElementById('card-bounce');var stopCurrent=document.getElementById('stop-current');
var stops=[{val:10,label:'1.0s',consequence:'At <strong>1 second</strong>, your page is performing at its full potential. Visitors see your content and can interact with it almost instantly.',bounceRisk:'Low',severity:'good'},{val:20,label:'2.0s',consequence:'At <strong>2 seconds</strong>, roughly <strong>7% of conversions are lost</strong> compared to a 1-second page. Still acceptable by Google\\'s standards, but noticeable on slower mobile connections.',bounceRisk:'Low',severity:'good'},{val:25,label:'2.5s',consequence:'At <strong>2.5 seconds</strong>, you are at Google\\'s LCP boundary. Around <strong>10% of conversions are lost</strong>. Google starts to factor this into your search ranking at this point.',bounceRisk:'Med',severity:'warn'},{val:30,label:'3.0s',consequence:'At <strong>3 seconds</strong>, Google research shows <strong>53% of mobile visitors have already left</strong>. Every visitor who bounces here is a potential booking that never happened.',bounceRisk:'High',severity:'bad'},{val:40,label:'4.0s',consequence:'At <strong>4 seconds</strong>, approximately <strong>21% of conversions are lost</strong> and the majority of mobile visitors are gone. Your ads are driving traffic to a page that drives them away.',bounceRisk:'High',severity:'bad'},{val:60,label:'6.0s',consequence:'At <strong>6 seconds</strong>, roughly <strong>35% of conversions are lost</strong>. The visitors who do stay are the most patient ones. Most people have already found a competitor.',bounceRisk:'Very High',severity:'bad'},{val:80,label:'8.0s',consequence:'At <strong>8 seconds</strong>, approximately <strong>49% of conversions are lost</strong>. Half of every potential booking, enquiry, or sale is gone before a visitor can take any action at all.',bounceRisk:'Very High',severity:'bad'}];
function getConvLoss(tenths){var seconds=tenths/10;var delay=Math.max(0,seconds-1);var loss=1-Math.pow(0.93,delay);return Math.round(loss*100);}
function getStop(tenths){var nearest=stops[0];var minDiff=Math.abs(tenths-stops[0].val);for(var i=1;i<stops.length;i++){var diff=Math.abs(tenths-stops[i].val);if(diff<minDiff){minDiff=diff;nearest=stops[i];}}return nearest;}
function update(){var tenths=parseInt(slider.value,10);var seconds=(tenths/10).toFixed(1);var loss=getConvLoss(tenths);var stop=getStop(tenths);var severity;if(tenths<=20)severity='good';else if(tenths<=29)severity='warn';else severity='bad';var classMap={good:'active-good',warn:'active-warn',bad:'active-bad'};var cls=classMap[severity];outSpeed.textContent=seconds+'s';outLoss.textContent=loss+'%';outBounce.textContent=stop.bounceRisk;['active-good','active-warn','active-bad'].forEach(function(c){cardSpeed.classList.remove(c);cardLoss.classList.remove(c);cardBounce.classList.remove(c);});cardSpeed.classList.add(cls);cardLoss.classList.add(cls);cardBounce.classList.add(cls);var barPct=Math.min((loss/55)*100,100);convBar.style.width=barPct+'%';sliderMsg.innerHTML=stop.consequence;var borderColors={good:'#22c55e',warn:'#f59e0b',bad:'#ef4444'};sliderMsg.style.borderLeftColor=borderColors[severity];var pct=((tenths-10)/70)*100;stopCurrent.style.left=pct+'%';document.getElementById('you-val').textContent=seconds+'s';}
slider.addEventListener('input',update);slider.addEventListener('change',update);update();})();
</script>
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
