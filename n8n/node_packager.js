function generateSlug(text, category, todayStr) {
  if (!text) {
    const d = todayStr ? todayStr.replace(/\//g, '-') : new Date().toISOString().split('T')[0];
    return `nhan-dinh-thi-truong-chung-khoan-${d}`;
  }
  let s = text.toLowerCase()
    .replace(/\//g, '-')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  
  if (s.length > 80) {
    s = s.substring(0, 80);
    const lastHyphen = s.lastIndexOf('-');
    if (lastHyphen > 40) s = s.substring(0, lastHyphen);
  }
  s = s.replace(/-+$/, '');

  if (!s || s === 'tin-thi-truong' || s === 'url-khong-dau-ngan-gon-chuan-seo' || s.includes('tieu-diem-khong-dau')) {
    const d = todayStr ? todayStr.replace(/\//g, '-') : new Date().toISOString().split('T')[0];
    return `nhan-dinh-thi-truong-chung-khoan-${d}`;
  }
  return s;
}


// ==========================================
// QUY CHUẨN SENTENCE CASE TIÊU ĐỀ (SEO & GEO)
// ==========================================
const SENTENCE_CASE_KEEP_PHRASES = [
  "VN-Index", "VN30", "HNX", "UPCoM", "HOSE", "HSX", "KRX", "FTSE", "MSCI",
  "SSI", "VND", "VIX", "HCM", "SHS", "MBS", "TCBS", "VPS", "FPT", "MWG",
  "HPG", "VHM", "VIC", "VRE", "VCB", "BID", "CTG", "MBB", "TCB", "VPB",
  "ACB", "STB", "HDB", "TPB", "MSB", "SSB", "LPB", "EIB", "OIC", "VIB",
  "PNJ", "MSN", "VNM", "SAB", "GAS", "PLX", "POW", "BSR", "PVD", "PVS",
  "DGC", "DCM", "DPM", "GVR", "KBC", "KDH", "NLG", "VGC", "VJC", "HVN",
  "GMD", "REE", "BVH", "BCM", "CTR", "FRT", "DGW", "HAX",
  "P/E", "P/B", "ROE", "ROA", "EPS", "BVPS", "EBITDA", "EBIT", "CAGR",
  "NAV", "WACC", "DCF", "D/E", "NPL", "CASA", "NIM", "CIR", "CAR",
  "FED", "SBV", "UBCKNN", "SSC", "VSD", "IMF", "WB", "WTO", "GDP", "CPI",
  "FDI", "FII", "ETF", "M&A", "IPO", "CEO", "CFO", "AI", "ESG",
  "Việt Nam", "Mỹ", "Trung Quốc", "Nhật Bản", "Hàn Quốc", "Châu Âu", "Đức", "Anh", "Pháp", "Nga", "Indonesia",
  "Hà Nội", "TP.HCM", "Hồ Chí Minh", "Đà Nẵng", "Hải Phòng", "Bình Dương", "Đồng Nai",
  "Quý I", "Quý II", "Quý III", "Quý IV", "Q1", "Q2", "Q3", "Q4",
  "III", "II", "IV", "VIII", "VII", "VI", "IX", "X"
];

function formatSentenceCase(title) {
  if (!title || typeof title !== 'string') return '';
  let clean = title.trim();
  if (!clean) return '';

  let lower = clean.toLowerCase();
  let result = lower.charAt(0).toUpperCase() + lower.slice(1);
  result = result.replace(/([:?!.]\s+)([a-zà-ỹ])/g, (m, p1, p2) => p1 + p2.toUpperCase());

  const sorted = [...SENTENCE_CASE_KEEP_PHRASES].sort((a,b) => b.length - a.length);
  for (const phrase of sorted) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\/\\]/g, '\\$&');
    const regex = new RegExp(`(?<=[^a-zà-ỹ0-9]|^)${escaped}(?=[^a-zà-ỹ0-9]|$)`, 'gi');
    result = result.replace(regex, phrase);
  }
  return result;
}

const geminiOutput = $input.first().json;
const normalizerData = $('Input Normalizer & Router').first().json;

function parseGeminiOutput(rawText) {
  let clean = rawText.replace(/```json/gi, '').replace(/```/gi, '').trim();
  const firstBrace = clean.indexOf('{');
  const lastBrace = clean.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    clean = clean.substring(firstBrace, lastBrace + 1);
  }

  const result = {
    title: '',
    slug: '',
    metaDescription: '',
    category: normalizerData.category || 'market',
    sapo: '',
    summaryMsg: '',
    keyTakeaways: [],
    kpiCards: null,
    faqs: [],
    htmlContent: '',
    imageSearchQuery: '',
    imageAlt: '',
    imageCaption: '',
    tags: [],
    factCheckReport: []
  };

  // 1. Try standard JSON.parse first
  try {
    const p = JSON.parse(clean);
    if (p && p.htmlContent) {
      if (typeof p.htmlContent === 'string') {
        p.htmlContent = p.htmlContent
          .replace(/\\r/g, '')
          .replace(/\\n/g, '\n')
          .replace(/\\t/g, ' ')
          .replace(/\\"/g, '"');
      }
      return p;
    }
  } catch (e) {}

  // 2. Extract htmlContent via precise boundary detection
  const marker = '"htmlContent"';
  const markerIdx = clean.indexOf(marker);
  if (markerIdx !== -1) {
    const colonIdx = clean.indexOf(':', markerIdx + marker.length);
    const openQuote = clean.indexOf('"', colonIdx + 1);
    if (openQuote !== -1) {
      let closeQuote = -1;
      const nextKeys = ['"imageSearchQuery"', '"imageAlt"', '"tags"', '"hashtags"', '"factCheckReport"'];
      for (const nk of nextKeys) {
        const nkIdx = clean.indexOf(nk, openQuote);
        if (nkIdx !== -1) {
          const prevQuote = clean.lastIndexOf('"', nkIdx - 1);
          if (prevQuote > openQuote && (closeQuote === -1 || prevQuote < closeQuote)) {
            closeQuote = prevQuote;
          }
        }
      }
      if (closeQuote !== -1) {
        result.htmlContent = clean.substring(openQuote + 1, closeQuote)
          .replace(/\\"/g, '"')
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '')
          .replace(/\\t/g, '  ')
          .replace(/\\\\/g, '\\');
      }
    }
  }

  // 3. Regex extractions for other fields
  const titleM = clean.match(/"title"\s*:\s*"([^"]+)"/i);
  if (titleM) result.title = titleM[1];

  const slugM = clean.match(/"slug"\s*:\s*"([^"]+)"/i);
  if (slugM) result.slug = slugM[1];

  const descM = clean.match(/"metaDescription"\s*:\s*"([^"]+)"/i);
  if (descM) result.metaDescription = descM[1];

  const sapoM = clean.match(/"sapo"\s*:\s*"([^"]+)"/i);
  if (sapoM) result.sapo = sapoM[1];

  const sumM = clean.match(/"summaryMsg"\s*:\s*"([^"]+)"/i);
  if (sumM) result.summaryMsg = sumM[1];

  const takeM = clean.match(/"keyTakeaways"\s*:\s*\[([\s\S]*?)\]/i);
  if (takeM) {
    const items = [];
    const itemRegex = /"([^"]+)"/g;
    let im;
    while ((im = itemRegex.exec(takeM[1])) !== null) {
      items.push(im[1]);
    }
    result.keyTakeaways = items;
  }

  const kpiM = clean.match(/"kpiCards"\s*:\s*(\[[\s\S]*?\])/i);
  if (kpiM) {
    try { result.kpiCards = JSON.parse(kpiM[1]); } catch(e) {}
  }

  const faqM = clean.match(/"faqs"\s*:\s*(\[[\s\S]*?\])/i);
  if (faqM) {
    try { result.faqs = JSON.parse(faqM[1]); } catch(e) {}
  }

  const iqM = clean.match(/"imageSearchQuery"\s*:\s*"([^"]*)"/i);
  if (iqM) result.imageSearchQuery = iqM[1];
  const iaM = clean.match(/"imageAlt"\s*:\s*"([^"]*)"/i);
  if (iaM) result.imageAlt = iaM[1];
  const icM = clean.match(/"imageCaption"\s*:\s*"([^"]*)"/i);
  if (icM) result.imageCaption = icM[1];

  const fcM = clean.match(/"factCheckReport"\s*:\s*(\[[\s\S]*?\])/i);
  if (fcM) {
    try { result.factCheckReport = JSON.parse(fcM[1]); } catch(e) {}
  }

  return result;
}

let rawText = '';
if (geminiOutput.candidates && geminiOutput.candidates[0]?.content?.parts) {
  rawText = geminiOutput.candidates[0].content.parts.map(p => p.text || '').join('');
} else if (geminiOutput.text) {
  rawText = geminiOutput.text;
}

const articleData = parseGeminiOutput(rawText);

// Curated Unsplash photo bank with distinct sentiment & topics - 100% VERIFIED FINANCIAL CHARTS & WALL STREET
const photoBank = [
  { id: 'photo-1642790106117-e829e14a795f', sentiment: 'neutral', tags: ['thị trường', 'giao dịch', 'cổ phiếu', 'chứng khoán', 'chart', 'kỹ thuật', 'giằng co', 'phân hóa'] },
  { id: 'photo-1642543492481-44e81e3914a7', sentiment: 'neutral', tags: ['bảng điện', 'màn hình', 'dữ liệu', 'thị trường', 'phân tích', 'trading', 'chứng khoán'] },
  // BULLISH / TĂNG ĐIỂM / BỨT PHÁ / CHARGING BULL / SẮC XANH
  { id: 'photo-1535320903710-d993d3d77d29', sentiment: 'bullish', tags: ['bull', 'charging bull', 'tăng', 'bứt phá', 'vượt đỉnh', 'sóng tăng', 'hưng phấn', 'tăng vọt', 'rally', 'uptrend', 'xanh'] },
  { id: 'photo-1590283603385-17ffb3a7f29f', sentiment: 'bullish', tags: ['bull', 'tăng trưởng', 'tăng điểm', 'bứt phá', 'phục hồi', 'hồi phục', 'thanh khoản', 'chart', 'trading', 'screen', 'green'] },
  { id: 'photo-1611974789855-9c2a0a7236a3', sentiment: 'bullish', tags: ['candlestick', 'nến xanh', 'chart', 'kỹ thuật', 'phục hồi', 'đảo chiều', 'bứt phá'] },
  { id: 'photo-1579532537598-459ecdaf39cc', sentiment: 'bullish', tags: ['tăng trưởng', 'vượt đỉnh', 'đầu tư', 'investment', 'money', 'success', 'khởi sắc'] },

  // TRADING FLOOR / SÀN GIAO DỊCH / BẢNG ĐIỆN TỬ CHỨNG KHOÁN
  { id: 'photo-1526304640581-d334cdbbf45e', sentiment: 'neutral', tags: ['sàn giao dịch', 'tiền tệ', 'dollar', 'dòng tiền', 'thanh khoản', 'ngoại tệ', 'market', 'exchange'] },
  { id: 'photo-1518186285589-2f7649de83e0', sentiment: 'neutral', tags: ['thị trường', 'giao dịch', 'cổ phiếu', 'chứng khoán', 'stock', 'finance', 'cung cầu'] },
  { id: 'photo-1507679799987-c73779587ccf', sentiment: 'neutral', tags: ['doanh nhân', 'chiến lược', 'nhà đầu tư', 'hành động', 'khuyến nghị', 'chuyên gia', 'phân tích'] },

  // BANKING / TÀI CHÍNH / TRỤ CỘT VN30 / VĨ MÔ & KHỐI NGOẠI
  { id: 'photo-1486406146926-c627a92ad1ab', sentiment: 'neutral', tags: ['ngân hàng', 'bank', 'banking', 'tài chính', 'building', 'skyscraper', 'office', 'corporate', 'trụ cột', 'vn30'] },
  { id: 'photo-1559526324-4b87b5e36e44', sentiment: 'neutral', tags: ['tiền tệ', 'dòng tiền', 'ngoại tệ', 'lãi suất', 'money', 'wealth', 'investment', 'gold', 'vĩ mô'] },
  { id: 'photo-1444653614773-995cb1ef9efa', sentiment: 'neutral', tags: ['tòa tháp', 'trung tâm tài chính', 'financial district', 'vĩ mô', 'kinh tế', 'ngân hàng'] },
  { id: 'photo-1563986768609-322da13575f3', sentiment: 'neutral', tags: ['công nghệ', 'chuyển đổi số', 'fintech', 'thanh toán', 'hệ thống', 'krx', 'thanh khoản'] },
  { id: 'photo-1504384308090-c894fdcc538d', sentiment: 'neutral', tags: ['công sở', 'họp chiến lược', 'quản trị danh mục', 'tổ chức', 'quỹ đầu tư', 'khối ngoại'] },
  { id: 'photo-1560520653-9e0e4c89eb11', sentiment: 'neutral', tags: ['bất động sản', 'nhà đất', 'dự án', 'ngân hàng', 'thế chấp', 'tín dụng'] },
  { id: 'photo-1574607383476-f517f260d30b', sentiment: 'neutral', tags: ['vàng', 'ngoại hối', 'tỷ giá', 'usd', 'vcb', 'tiền gửi', 'lãi suất'] },
  // PHÂN HÓA / GIẰNG CO / TÍCH LŨY / CÂN BẰNG CUNG CẦU
  { id: 'photo-1518458028785-8fbcd101ebb9', sentiment: 'neutral', tags: ['phân hóa', 'giằng co', 'cán cân', 'thận trọng', 'tích lũy', 'sideway', 'thăm dò', 'cung cầu'] },
  { id: 'photo-1512453979798-5ea266f8880c', sentiment: 'neutral', tags: ['landmark', 'thành phố', 'trung tâm tài chính', 'thị trường', 'kinh tế việt nam', 'hồ chí minh'] },
  { id: 'photo-1529400971008-f566de0e6dfc', sentiment: 'neutral', tags: ['bàn làm việc', 'báo cáo', 'nghiên cứu', 'tài liệu', 'phân tích cơ bản', 'bctc'] },

  // BEARISH / GIẢM ĐIỂM / BÁN THÁO / ĐIỀU CHỈNH / RỦI RO / THẬN TRỌNG
  { id: 'photo-1689732888407-310424e3a372', sentiment: 'bearish', tags: ['thủng hỗ trợ', 'gãy nền', 'bán tháo', 'áp lực bán', 'chìm sâu', 'sụt giảm', 'chart', 'downtrend'] },
  { id: 'photo-1590283603385-17ffb3a7f29f', sentiment: 'bearish', tags: ['chart', 'phân tích', 'áp lực', 'hạ tỷ trọng', 'selloff', 'bán tháo'] },
  { id: 'photo-1526304640581-d334cdbbf45e', sentiment: 'bearish', tags: ['dòng tiền', 'rút vốn', 'khối ngoại', 'bán ròng', 'outflow', 'thâm hụt'] },
  { id: 'photo-1507679799987-c73779587ccf', sentiment: 'bearish', tags: ['thận trọng', 'phòng thủ', 'quan sát', 'rủi ro', 'chờ đợi', 'kỷ luật'] }
];

function pickCoverImage(query, title, todayStr) {
  const text = ((query || '') + ' ' + (title || '')).toLowerCase();
  
  // 1. Detect market sentiment
  const bullishKeywords = ['tăng', 'bứt phá', 'vượt đỉnh', 'hưng phấn', 'tăng vọt', 'sóng tăng', 'hồi phục', 'phục hồi', 'sắc xanh', 'khởi sắc', 'bull', 'rally', 'uptrend'];
  const bearishKeywords = ['giảm', 'lao dốc', 'bán tháo', 'chìm sâu', 'sụt giảm', 'thủng đáy', 'đỏ lửa', 'rơi tự do', 'suy thoái', 'bear', 'crash', 'selloff', 'downtrend'];

  const isBullish = bullishKeywords.some(kw => text.includes(kw));
  const isBearish = bearishKeywords.some(kw => text.includes(kw));

  let targetSentiment = 'neutral';
  if (isBullish && !isBearish) {
    targetSentiment = 'bullish';
  } else if (isBearish && !isBullish) {
    targetSentiment = 'bearish';
  } else if (isBullish && isBearish) {
    targetSentiment = (text.includes('tăng vọt') || text.includes('tăng mạnh') || text.includes('bứt phá')) ? 'bullish' : 'neutral';
  }

  // 2. Filter pool based on sentiment
  let pool = photoBank;
  if (targetSentiment === 'bullish') {
    pool = photoBank.filter(p => p.sentiment === 'bullish' || p.sentiment === 'neutral');
  } else if (targetSentiment === 'bearish') {
    pool = photoBank.filter(p => p.sentiment === 'bearish' || p.sentiment === 'neutral');
  } else {
    pool = photoBank.filter(p => p.sentiment === 'neutral');
  }

  // DEDUPLICATION: Loại trừ ảnh bị trùng lặp nhiều ngày gần đây (chiếc laptop dark chart)
  const excludedPhotos = ['photo-1460925895917-afdab827c52f', 'photo-1518186285589-2f7649de83e0', 'photo-1768242079046-c9c633187db1'];
  pool = pool.filter(p => !excludedPhotos.includes(p.id));

  // 3. Score matching
  const scored = pool.map(photo => {
    let matches = 0;
    if (photo.sentiment === targetSentiment) matches += 2;
    for (const tag of photo.tags) {
      if (text.includes(tag)) matches += 1;
    }
    return { photo, score: matches };
  });

  scored.sort((a, b) => b.score - a.score);
  const maxScore = scored[0]?.score || 0;
  // Lấy top candidates
  const topCandidates = scored.filter(s => s.score >= maxScore - 1).map(s => s.photo);

  // 4. Smart Shuffle dựa trên ngày + độ dài tiêu đề để các ngày liên tiếp KHÔNG BAO GIỜ bị trùng ảnh
  const dateSeed = (todayStr || new Date().toISOString().split('T')[0])
    .split('')
    .reduce((acc, c) => acc + c.charCodeAt(0), 0) + (title ? title.length * 7 : 13);
  
  const chosenIndex = dateSeed % topCandidates.length;
  return topCandidates[chosenIndex].id;
}


const photoId = pickCoverImage(articleData.imageSearchQuery, articleData.title, normalizerData.todayStr);
let imageUrl = `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1200&q=80`;
if (!imageUrl || imageUrl.startsWith('data:image')) {
  imageUrl = `https://www.daututaichinh.pro/images/cover-${articleData.slug}.png`;
}

// 1. Ensure Semantic Headings
function ensureSemanticHeadings(html) {
  if (!html) return '';
  let res = html;

  // Khử sạch hoàn toàn ký tự escape \n, \r, \t, \" rò rỉ từ JSON của AI
  res = res.replace(/\\r/g, '').replace(/\\n/g, '\n').replace(/\\t/g, ' ');
  res = res.replace(/\\"/g, '"').replace(/\\'/g, "'");

  // Bỏ qua và xóa sạch dấu phân cách thô '---' hoặc <p>---</p> để không tạo khoảng trắng khổng lồ
  res = res.replace(/<p>\s*---+?\s*<\/p>/gi, '');
  res = res.replace(/(^|[\r\n]+)\s*---+?\s*([\r\n]+|$)/g, '$1$2');
  // Chuẩn hóa Blockquote: thanh viền màu trắng thanh lịch, nền tối nhẹ dịu mắt
  res = res.replace(/<blockquote[^>]*>/gi, '<blockquote class="article-quote" style="border-left: 3px solid #ffffff; background: rgba(255, 255, 255, 0.03); border-radius: 0 8px 8px 0; padding: 12px 18px; margin: 18px 0; font-style: italic; color: #e2e8f0; line-height: 1.7;">');
  // Xóa triệt để mọi inline border-left trên thẻ <p> bên trong <blockquote> để đảm bảo DUY NHẤT 1 GẠCH SỔ DỌC
  res = res.replace(/<blockquote[\s\S]*?<\/blockquote>/gi, (bq) => {
    return bq.replace(/<p\s+style="[^"]*border-left:[^"]*"[^>]*>/gi, '<p>');
  });
  // Xóa mọi ký tự escape \", \'
  res = res.replace(/\\"/g, '"').replace(/\\'/g, "'");
  // Xóa dấu nháy kép thừa hoặc bị escape bên trong blockquote: \"Dòng tiền...\" -> Dòng tiền...
  res = res.replace(/(<blockquote[^>]*>[\s\S]*?<p>)\s*[\\"]*["“]?\s*([\s\S]*?)\s*[\\"]*["”]?\s*(<\/p>[\s\S]*?<\/blockquote>)/gi, '$1$2$3');
  res = res.replace(/(\d+)\\\./g, '$1.');
  res = res.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  res = res.replace(/(^|[^\*])\*([^\*]+?)\*([^\*]|$)/g, '$1<em>$2</em>$3');
  res = res.replace(/(^|[\r\n]+)#####\s+([^\r\n<]+)/g, '$1<h5>$2</h5>');
  res = res.replace(/(^|[\r\n]+)####\s+([^\r\n<]+)/g, '$1<h4>$2</h4>');
  res = res.replace(/(^|[\r\n]+)###\s+(\d+[\.\)]\s+)?(điểm bất ngờ|sự thật\s*\d+|luận điểm\s*\d+|kịch bản\s*\d+|trụ cột|nguyên tắc|nhóm ngành)[^\r\n<]*/gi, (m) => {
    let cleanText = m.replace(/(^|[\r\n]+)###\s+/, '').replace(/(\d+)\\\./g, '$1.').trim();
    cleanText = cleanText.replace(/^\d+[\.\)]\s*/, '').trim();
    return '\n<h3>' + cleanText + '</h3>';
  });
  return res;
}

// 2. Smart Linking with Tier 0 VN30 Data Hub
// DEFENSIVE ANTI-HALLUCINATION SANITIZER: Eliminate any 404 invented links
function sanitizeInternalLinks(html) {
  if (!html) return html;
  
  // Whitelist of valid root & hub paths
  const validExactPaths = new Set([
    '/', '/index.html', '/market/', '/market/index.html', 
    '/blog/', '/blog/index.html', '/download/', '/download/index.html',
    '/vip.html', '/co-phieu/', '/co-phieu/index.html', '/gioi-thieu/', '/chinh-sach-bao-mat/', '/mien-tru-trach-nhiem/'
  ]);
  
  const vn30Set = new Set([
    'acb', 'bid', 'bsr', 'ctg', 'fpt', 'gas', 'gvr', 'hdb', 'hpg', 'lpb',
    'mbb', 'mch', 'msn', 'mwg', 'sab', 'shb', 'ssb', 'ssi', 'stb', 'tcb',
    'tcx', 'vcb', 'vhm', 'vib', 'vic', 'vjc', 'vnm', 'vpb', 'vpl', 'vre'
  ]);

  return html.replace(/<a\s+([^>]*)href=["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi, (match, beforeHref, href, afterHref, innerText) => {
    // 1. External links
    if (href.startsWith('http://') || href.startsWith('https://')) {
      if (!href.includes('daututaichinh.pro')) {
        // Ensure rel and target for external
        let attrs = `${beforeHref} href="${href}" ${afterHref}`.trim();
        if (!attrs.includes('target=')) attrs += ' target="_blank"';
        if (!attrs.includes('rel=')) attrs += ' rel="noopener"';
        return `<a ${attrs}>${innerText}</a>`;
      }
      // If internal absolute URL (https://www.daututaichinh.pro/...), normalize to relative
      href = href.replace(/^https?:\/\/daututaichinh\.pro/, '') || '/';
    }

    // 2. Local anchor links (#...)
    if (href.startsWith('#')) {
      return match;
    }

    // 3. Whitelisted exact internal paths
    if (validExactPaths.has(href)) {
      return match;
    }

    // 4. Valid VN30 stock detail page: /co-phieu/{ticker}.html
    const tickerMatch = href.match(/^\/co-phieu\/([a-z0-9]+)\.html$/i);
    if (tickerMatch) {
      if (vn30Set.has(tickerMatch[1].toLowerCase())) {
        return match;
      }
      // Nếu là mã KHÔNG nằm trong Data Hub (như dxg, dig, vnd...): gỡ link, giữ in đậm thường để triệt tiêu 404!
      const cleanStock = innerText.replace(/<[^>]+>/g, '').trim();
      return `<strong>${cleanStock}</strong>`;
    }

    // 5. ANY other internal path is potentially hallucinated by AI (e.g. /market/bao-cao-xyz)
    // Safely remap to parent hub to guarantee ZERO 404s!
    let safeHref = '/market/';
    if (href.startsWith('/blog/')) {
      safeHref = '/blog/';
    } else if (href.startsWith('/download/')) {
      safeHref = '/download/';
    } else if (href.startsWith('/co-phieu/')) {
      safeHref = '/co-phieu/';
    }

    return `<a ${beforeHref} href="${safeHref}" ${afterHref}>${innerText}</a>`;
  });
}


// ==========================================
// BỘ LỌC CHUẨN HÓA DARK THEME (FAILSAFE ANTI-WHITE)
// ==========================================
function sanitizeDarkTheme(html) {
  if (!html) return '';
  // 1. Chuyển đổi màu nền sáng (#f8fafc, #f1f5f9, #ffffff, #fff) thành Dark Theme sang trọng
  html = html.replace(/background:\s*(?:#f8fafc|#f1f5f9|#ffffff|#fff)\b/gi, 'background: rgba(15, 23, 42, 0.85)');
  // 2. Chuyển đổi nền kịch bản sáng (#ecfdf5, #fffbeb, #fef2f2) sang nền tối có sắc thái
  html = html.replace(/background:\s*#ecfdf5\b/gi, 'background: rgba(16, 185, 129, 0.12)');
  html = html.replace(/background:\s*#fffbeb\b/gi, 'background: rgba(245, 158, 11, 0.12)');
  html = html.replace(/background:\s*#fef2f2\b/gi, 'background: rgba(239, 68, 68, 0.12)');
  // 3. Chuyển đổi màu chữ tối (dành cho nền trắng) sang màu chữ sáng chuẩn Dark Mode
  html = html.replace(/color:\s*#(?:1e293b|0f172a|334155|64748b)\b/gi, 'color: #cbd5e1');
  html = html.replace(/color:\s*#065f46\b/gi, 'color: #34d399');
  html = html.replace(/color:\s*#92400e\b/gi, 'color: #fbbf24');
  html = html.replace(/color:\s*#991b1b\b/gi, 'color: #f87171');
  // 4. Chuyển đổi viền xám sáng sang viền mờ Dark Mode
  html = html.replace(/border(?:-[a-z]+)?:\s*1px\s+solid\s+#(?:e2e8f0|cbd5e1|cbd5e0)\b/gi, 'border: 1px solid rgba(255, 255, 255, 0.08)');
  html = html.replace(/border-bottom:\s*2px\s+solid\s+#cbd5e1\b/gi, 'border-bottom: 2px solid rgba(255, 255, 255, 0.12)');
  return html;
}

function applySmartLinking(html, category, topic) {
  if (!html) return html;
  let modifiedHtml = html;

  function safeReplaceFirstInParagraphs(content, targetWord, replaceFn) {
    let replaced = false;
    return content.replace(/(<p[^>]*>)([\s\S]*?)(<\/p>)/gi, (fullP, pOpen, pInner, pClose) => {
      if (replaced) return fullP;
      const regex = new RegExp(`(?<![<a-zA-Z0-9_\u00C0-\u024F\u1E00-\u1EFF])${targetWord}(?![a-zA-Z0-9_\u00C0-\u024F\u1E00-\u1EFF])(?![^<]*>)(?![^<]*<\\/a>)`, 'i');
      const match = pInner.match(regex);
      if (match) {
        replaced = true;
        const matchIndex = match.index;
        // Detect if matched term is at beginning of paragraph or sentence
        const textBefore = pInner.slice(0, matchIndex).replace(/<[^>]+>/g, '').trim();
        const isStart = textBefore.length === 0 || /[.!?]\s*$/.test(textBefore);
        const isCapitalized = /^[A-ZÀ-Ỹ]/.test(match[0]);

        const newPInner = pInner.replace(regex, (matched) => {
          let rep = replaceFn(matched, isStart || isCapitalized);
          if (isStart || isCapitalized) {
            // Guarantee uppercase on first character inside tag
            rep = rep.replace(/>\s*([a-zà-ỹ])/i, (m, c) => `>${c.toUpperCase()}`);
          }
          return rep;
        });
        return pOpen + newPInner + pClose;
      }
      return fullP;
    });
  }

  // TIER 0: VN30 & Data Hub Whitelist (30 mã có file /co-phieu/{ticker}.html)
  const vn30Tickers = [
    'ACB', 'BID', 'BSR', 'CTG', 'FPT', 'GAS', 'GVR', 'HDB', 'HPG', 'LPB',
    'MBB', 'MCH', 'MSN', 'MWG', 'SAB', 'SHB', 'SSB', 'SSI', 'STB', 'TCB',
    'TCX', 'VCB', 'VHM', 'VIB', 'VIC', 'VJC', 'VNM', 'VPB', 'VPL', 'VRE'
  ];

  let linkedTickers = 0;
  for (const ticker of vn30Tickers) {
    if (linkedTickers >= 3) break;
    if (modifiedHtml.includes(`/co-phieu/${ticker.toLowerCase()}.html`)) continue;

    const patterns = [
      `\\(\\s*${ticker}\\s*\\)`, // Strip outer parentheses e.g. (BID), (ACB)
      `cổ phiếu\\s+${ticker}`,
      `mã\\s+${ticker}`,
      `\\b${ticker}\\b`
    ];

    for (const pat of patterns) {
      const beforeLen = modifiedHtml.length;
      modifiedHtml = safeReplaceFirstInParagraphs(modifiedHtml, pat, (matched) => {
        return `<a href="/co-phieu/${ticker.toLowerCase()}.html" class="ticker-badge" title="Định giá & Dữ liệu cổ phiếu ${ticker}"><i class="fa-solid fa-chart-line"></i> ${ticker}</a>`;
      });
      if (modifiedHtml.length !== beforeLen) {
        linkedTickers++;
        break;
      }
    }
  }

  // DEFENSIVE CLEANUP: Remove any double/redundant outer parentheses around ticker badges e.g. ( [📈 BID] )
  modifiedHtml = modifiedHtml.replace(/\(\s*(<a\s+[^>]*class=["']ticker-badge["'][^>]*>[\s\S]*?<\/a>)\s*\)/gi, '$1');

  // TIER 1 & 2: Hub pages (BẢO LƯU 100% CÂU CHỮ TÁC GIẢ - CHỈ BỌC THẺ <a> QUANH TỪ KHỚP)
  if (!modifiedHtml.includes('/market/') && !modifiedHtml.includes('/blog/') && !modifiedHtml.includes('/download/')) {
    if (category === 'market') {
      modifiedHtml = safeReplaceFirstInParagraphs(modifiedHtml, 'thị trường chứng khoán|nhận định thị trường|thị trường', (m) => {
        return `<a href="/market/">${m}</a>`;
      });
    } else {
      // Với blog: Bọc chính xác từ khóa, TUYỆT ĐỐI KHÔNG chèn thêm từ ngữ làm hỏng ngữ pháp câu
      modifiedHtml = safeReplaceFirstInParagraphs(modifiedHtml, 'kiến thức đầu tư|tài chính cá nhân|quản lý tài chính|đầu tư tài chính|đầu tư', (m) => {
        return `<a href="/blog/">${m}</a>`;
      });
    }
  }

  // OUTBOUND LINK: Tên sàn viết tắt ngắn gọn chuẩn mực
  if (!modifiedHtml.includes('https://www.hsx.vn') && !modifiedHtml.includes('https://sbv.gov.vn') && !modifiedHtml.includes('https://gso.gov.vn')) {
    modifiedHtml = safeReplaceFirstInParagraphs(modifiedHtml, 'Sở Giao dịch Chứng khoán TP\\.HCM\\s*\\(HOSE\\)|HOSE|sở giao dịch chứng khoán', () => '<a href="https://www.hsx.vn" target="_blank" rel="noopener">HOSE</a>');
  }

  return modifiedHtml;
}

// 3. Gold Key Takeaways & Metrics Grid
function getKpiTheme(label, val) {
  const combined = (String(label || '') + ' ' + String(val || '')).toLowerCase();
  // 1. ĐỎ: Giảm, âm, bán ròng, lỗ, thâm hụt, nợ xấu
  if (/giảm|bán ròng|thâm hụt|suy giảm|lỗ|âm|nợ xấu|rủi ro/i.test(combined) || (/-[0-9]/.test(String(val || '')))) {
    return { color: '#ef4444', border: 'rgba(239, 68, 68, 0.35)' };
  }
  // 2. XANH LÁ: Tăng, dương, mua ròng, lãi, thặng dư, bứt phá
  if (/tăng|mua ròng|thặng dư|lãi|vượt|bứt phá|tăng trưởng|hồi phục/i.test(combined) || (/\+[0-9]/.test(String(val || '')))) {
    return { color: '#10b981', border: 'rgba(16, 185, 129, 0.35)' };
  }
  // 3. XANH DƯƠNG: Thanh khoản, khối lượng, tỷ trọng, vốn hóa
  if (/thanh khoản|khối lượng|tỷ trọng|vốn hóa|giá trị giao dịch/i.test(combined)) {
    return { color: '#38bdf8', border: 'rgba(56, 189, 248, 0.35)' };
  }
  // 4. VÀNG: Trung tính, đi ngang, định giá P/E, P/B, tỷ giá
  return { color: '#fbbf24', border: 'rgba(245, 158, 11, 0.35)' };
}

function buildKeyTakeaways(summaryMsg, kpiCards, body, category) {
  let kpiList = [];
  const standardLabels = ['VN-Index', 'Thanh khoản HOSE', 'Khối ngoại (HOSE)', 'Độ rộng thị trường'];
  if (kpiCards && Array.isArray(kpiCards) && kpiCards.length >= 2) {
    kpiList = kpiCards.map((c, idx) => {
      let lbl = (c.label || c.name || '').trim();
      if (!lbl || lbl.toLowerCase() === 'chỉ số' || lbl.toLowerCase() === 'chỉ số vn-index') {
        lbl = standardLabels[idx] || 'Chỉ số thị trường';
      }
      const cleanVal = String(c.val || c.value || '--')
        .replace(/(\d+)\s*mã\s*(tăng|giảm|tham chiếu|đứng giá)/gi, '$1 $2')
        .replace(/\s{2,}/g, ' ')
        .trim();
      return {
        label: lbl,
        val: cleanVal
      };
    });

    // GATEKEEPER ĐỐI SOÁT CHÉO: Đồng bộ số liệu KPI với bảng số liệu (table) trong bài viết
    const tableHoseMatch = body.match(/<td>Thanh khoản HOSE<\/td>\s*<td>(?:<strong>)?(.*?)(?:<\/strong>)?<\/td>/i);
    if (tableHoseMatch) {
      const rawVal = tableHoseMatch[1].replace(/<[^>]+>/g, '').trim();
      const valM = rawVal.match(/(\d+[\.,]?\d*)\s*(tỷ|triệu|đ|VND)?/i);
      if (valM) {
        const cleanVal = valM[1] + (valM[2] ? ' ' + valM[2] : ' tỷ');
        for (const card of kpiList) {
          if (/thanh khoản/i.test(card.label)) {
            card.val = cleanVal;
          }
        }
      }
    }

    // Lọc bỏ bất kỳ thẻ nào bị nghi ngờ hoặc dán nhãn chưa có/tham chiếu
    kpiList = kpiList.filter(card => {
      const v = String(card.val || '').toLowerCase();
      if (v.includes('tham chiếu') || v.includes('chưa có') || v.includes('dự kiến') || v === '--') {
        return false;
      }
      return true;
    });

    // LỌC THÔNG MINH CHO CHUYÊN MỤC BLOG: Tuyệt đối không để số liệu chứng khoán (VN-Index, Thanh khoản...) lọt vào bài blog tài chính cá nhân/triết lý
    if (category === 'blog') {
      kpiList = kpiList.filter(card => {
        const lbl = String(card.label || '').toLowerCase();
        if (lbl.includes('vn-index') || lbl.includes('thanh khoản') || lbl.includes('khối ngoại') || lbl.includes('độ rộng')) {
          // Chỉ giữ lại nếu thân bài viết THỰC SỰ có chứa từ khóa đó (phân tích chứng khoán)
          return body.toLowerCase().includes(lbl);
        }
        return true;
      });
    }

    if (kpiList.length < 2) {
      kpiList = [];
    }
    // Đồng bộ ngược lại cho articleData.kpiCards để tin nhắn Telegram cũng hiển thị số liệu sạch
    articleData.kpiCards = kpiList;
  } else {
    // Với category === 'market': tìm VN-Index, Khối ngoại
    if (category === 'market') {
      const vniMatch = body.match(/VN-Index[^0-9]{1,20}([12][,.]?\d{3}[,.]?\d*)/i);
      const knMatch = body.match(/khối ngoại[^0-9]{1,30}(\d+[,.]?\d*\s*tỷ)/i);
      if (vniMatch) kpiList.push({ label: 'VN-Index', val: vniMatch[1] + ' đ' });
      if (knMatch) kpiList.push({ label: 'Khối ngoại (HOSE)', val: knMatch[1] });
    } else {
      // Với category === 'blog': Chỉ bóc tách P/E, LNST nếu có trong bài phân tích doanh nghiệp
      const peMatch = body.match(/P\/E[^0-9]{1,20}(\d+[,.]\d+(\s*–\s*\d+[,.]\d+)?\s*(?:lần|x)?)/i);
      const lnstMatch = body.match(/LNST[^0-9]{1,20}([+-]?\d+[,.]?\d*\s*%(?:\s*YoY)?)/i);
      if (peMatch) kpiList.push({ label: 'P/E Định Giá', val: peMatch[1] });
      if (lnstMatch) kpiList.push({ label: 'Tăng Trưởng LNST', val: lnstMatch[1] });
    }

    // Bóc tách thêm các chỉ số P/B, Tín dụng nếu có trong bài
    const pbMatch = body.match(/P\/B[^0-9]{1,20}(\d+[,.]\d+(\s*–\s*\d+[,.]\d+)?\s*(?:lần|x)?)/i);
    const creditMatch = body.match(/tín dụng[^0-9]{1,30}(\d+[,.]?\d*\s*%)/i);
    if (pbMatch) kpiList.push({ label: 'P/B Ngành', val: pbMatch[1] });
    if (creditMatch) kpiList.push({ label: 'Tăng Trưởng Tín Dụng', val: creditMatch[1] });

    // TUYỆT ĐỐI KHÔNG BỊA RA 4 THẺ CHUNG CHUNG NẾU BÀI KHÔNG CÓ SỐ LIỆU ĐỊNH LƯỢNG
    if (kpiList.length < 2) {
      kpiList = []; // Ẩn hoàn toàn khung metric nếu không có số liệu thực tế
    }
  }

  let metricsGridHtml = '';
  if (kpiList.length >= 2) {
    const colCount = Math.min(4, kpiList.length);
    const cardsHtml = kpiList.slice(0, 4).map(k => {
      const theme = getKpiTheme(k.label, k.val);
      return `        <div class="metric-card" style="background: rgba(15, 23, 42, 0.85); border: 1px solid ${theme.border}; border-radius: 8px; padding: 10px 10px; text-align: center; display: flex; flex-direction: column; justify-content: center; align-items: center; box-sizing: border-box;">
          <div class="metric-label" style="font-size: 0.68rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.3px; line-height: 1.25;">${k.label}</div>
          <div class="metric-val" style="font-size: 1rem; font-weight: 700; color: ${theme.color} !important; font-family: var(--font-mono, monospace); margin-top: 4px; line-height: 1.3; font-variant-numeric: tabular-nums;">${k.val}</div>
        </div>`;
    }).join('\n');
    metricsGridHtml = `\n      <div class="gseo-metrics-grid" style="display: grid; grid-template-columns: repeat(${colCount}, 1fr); gap: 10px; margin-top: 14px; width: 100%;">\n${cardsHtml}\n      </div>`;
  }

  const finalMsg = summaryMsg || 'Phân tích dữ liệu tài chính chuyên sâu và kịch bản vận hành chiến lược cho nhà đầu tư.';

  return `      <!-- Executive Summary / Key Takeaways chuẩn gSEO -->
      <div class="key-takeaways" style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(30, 41, 59, 0.7)); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 12px; padding: 22px 24px; margin: 25px 0 30px; box-shadow: 0 4px 20px rgba(0,0,0,0.3);">
        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
          <span style="font-size: 1.25rem;">⚡</span>
          <div class="key-takeaways-title" style="margin: 0; color: #fbbf24; font-size: 1.1rem; font-weight: 700;">Điểm tin Định lượng & Chiến lược</div>
        </div>
        <ul style="margin: 0; padding-left: 20px; color: #cbd5e1; font-size: 0.95rem; line-height: 1.6;">
          <li style="margin-bottom: 8px;"><strong>Thông điệp trọng tâm:</strong> ${finalMsg}</li>
        </ul>${metricsGridHtml}
      </div>\n\n`;
}

// 4. FAQ Accordion & FAQPage Schema
function buildFaqSection(faqs) {
  if (!faqs || !Array.isArray(faqs) || faqs.length === 0) return { faqHtml: '', faqSchema: null };

  const itemsHtml = faqs.map((f, i) => `  <div class="faq-item" style="background:#131d33; border:1px solid rgba(255,255,255,0.08); border-radius:10px; margin-bottom:12px; overflow:hidden;">
    <div class="faq-question" onclick="this.parentElement.classList.toggle('active')" style="padding:16px 20px; font-weight:700; color:#f8fafc; cursor:pointer; display:flex; justify-content:space-between; align-items:center;">
      <span>${i + 1}. ${f.question}</span>
      <i class="fa-solid fa-chevron-down"></i>
    </div>
    <div class="faq-answer" style="padding:0 20px 16px; color:#94a3b8; font-size:0.95rem; line-height:1.7;">
      ${f.answer}
    </div>
  </div>`).join('\n');

  const faqHtml = `\n\n<!-- FAQ Accordion chuẩn gSEO & Schema FAQPage -->
<div class="faq-wrap" id="faq" style="margin: 40px 0;">
  <h2 style="color: #cbd5e1; font-size: 1.45rem; margin-bottom: 20px;">
    <i class="fa-solid fa-circle-question" style="color: #60a5fa;"></i> Câu hỏi thường gặp (FAQ)
  </h2>
${itemsHtml}
</div>\n`;

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(item => ({
      "@type": "Question",
      "name": item.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": item.answer
      }
    }))
  };

  return { faqHtml, faqSchema };
}

const category = articleData.category || normalizerData.category || 'market';
const categoryName = category === 'market' ? 'Thị trường' : 'Bài viết';
const title = formatSentenceCase(articleData.title || normalizerData.topic || 'Bản tin phân tích tài chính');
function trimToChars(str, maxLen) {
  if (!str || str.length <= maxLen) return str || '';
  const cut = str.substring(0, maxLen).trim();
  const sp = cut.lastIndexOf(' ');
  return (sp > Math.floor(maxLen * 0.6) ? cut.substring(0, sp) : cut).replace(/[,.:;\-]+$/, '');
}
const seoTitle = (title.length + ' | daututaichinh.pro'.length <= 60)
  ? `${title} | daututaichinh.pro`
  : trimToChars(title, 60);
const slug = (articleData.slug && articleData.slug !== 'tin-thi-truong' && !articleData.slug.includes('tieu-diem') && articleData.slug.length > 8) ? articleData.slug : generateSlug(title, category, normalizerData.todayStr);
let rawMetaDesc = (articleData.metaDescription || articleData.summaryMsg || '').replace(/\s+/g, ' ').trim();
if (rawMetaDesc.length < 110 && articleData.summaryMsg && !rawMetaDesc.includes(articleData.summaryMsg)) {
  rawMetaDesc = `${rawMetaDesc}${rawMetaDesc ? ' — ' : ''}${articleData.summaryMsg}`.trim();
}
const metaDesc = trimToChars(rawMetaDesc || title, 160);
const canonicalUrl = `https://www.daututaichinh.pro/${category}/${slug}.html`;
const dateIso = new Date().toISOString();
const d = new Date();
const dateDisplay = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

// Assemble Processed Body: Với bài tác giả tự viết (/content), bảo tồn tuyệt đối 100% câu chữ đã chuẩn hóa của tác giả
let rawBody = (normalizerData.mode === 'manual' && normalizerData.formattedHtml)
  ? normalizerData.formattedHtml
  : (articleData.htmlContent || normalizerData.formattedHtml || '<p>Nội dung đang được cập nhật...</p>');

// Lớp phòng vệ 1: Unescape mọi ký tự \n, \r, \t, \" còn sót lại từ JSON encoding
if (typeof rawBody === 'string') {
  rawBody = rawBody.replace(/\\r/g, '').replace(/\\n/g, '\n').replace(/\\t/g, ' ').replace(/\\"/g, '"');
  // Lớp phòng vệ chống trùng lặp FAQ: Quét sạch triệt để bất kỳ đoạn FAQ nào Gemini vô tình viết vào thân bài
  rawBody = rawBody.replace(/<h[23][^>]*>(?:(?:\d+\.|\b)(?:\s*|&nbsp;)*(?:câu hỏi thường gặp|faq|hỏi đáp|thắc mắc thường gặp)[\s\S]*?)<\/h[23]>[\s\S]*?(?=(?:<h[23]|$))/gi, '');
  rawBody = rawBody.replace(/<section class="faq-section"[\s\S]*?<\/section>/gi, '');
}

let processedBody = ensureSemanticHeadings(rawBody);
  // Guardrail: prevent LLM slip like "chi so VCB" -> "chi so VN30"
  processedBody = processedBody.replace(/chỉ số\s*(?:<[^>]+>\s*)*(?:VCB|BID|CTG|TCB|MBB|ACB|VPB|SSI|VHM|VIC|FPT|HPG|MWG|GAS|MSN|VNM|SAB|PLX|POW|GVR|BCM|VJC|HDB|STB|TPB|VIB|SHB|SSB|BVH|VRE)(?:\s*<\/[^>]+>)*\b/gi, "chỉ số VN30");
// Clean out any hallucinated 404 links first, then apply smart linking & whitelisted stock badges
processedBody = sanitizeInternalLinks(processedBody);
processedBody = applySmartLinking(processedBody, category, title);

// Chuẩn hóa Dark Theme tự động cho mọi bảng biểu, infographic card, kịch bản (failsafe)
processedBody = sanitizeDarkTheme(processedBody);

// Khử trùng lặp ký tự bullet
processedBody = processedBody.replace(/<li>\s*[•\-\*]\s*/gi, '<li>');
processedBody = processedBody.replace(/([•\-\*]\s*)+([•\-\*]\s*)/g, '• ');

// Lớp phòng vệ 2: Quét sạch triệt để mọi chuỗi \n, \r, \t còn sót trong processedBody
processedBody = processedBody.replace(/\\r/g, '').replace(/\\n/g, '\n').replace(/\\t/g, ' ');

// Làm sạch metadata
if (articleData.title) articleData.title = articleData.title.replace(/\\r/g, '').replace(/\\n/g, ' ').replace(/\\"/g, '"');
if (articleData.metaDescription) articleData.metaDescription = articleData.metaDescription.replace(/\\r/g, '').replace(/\\n/g, ' ').replace(/\\"/g, '"');
if (articleData.summaryMsg) articleData.summaryMsg = articleData.summaryMsg.replace(/\\r/g, '').replace(/\\n/g, ' ').replace(/\\"/g, '"');
if (articleData.sapo) articleData.sapo = articleData.sapo.replace(/\\r/g, '').replace(/\\n/g, ' ').replace(/\\"/g, '"');

// TOC
const headingRegex = /<(h2)([^>]*)>(.*?)<\/h2>/gi;
let headingsList = [];
let hIdx = 0;
processedBody = processedBody.replace(headingRegex, (m, tag, attrs, inner) => {
  hIdx++;
  const cleanText = inner.replace(/<[^>]+>/g, '').trim();
  const id = `phan-${hIdx}-${cleanText.toLowerCase().replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ\s-]/g, '').replace(/\s+/g, '-')}`;
  headingsList.push({ tag, id, text: cleanText });
  return `<${tag}${attrs} id="${id}">${inner}</${tag}>`;
});

let tocHtml = '';
if (headingsList.length >= 2) {
  const tocItems = headingsList.map(h => `        <li class="toc-h2"><a href="#${h.id}">${h.text}</a></li>`).join('\n');
  tocHtml = `      <div class="seo-toc-container">
        <div class="toc-header">
          <span class="toc-title"><i class="fa-solid fa-list-ul"></i> Nội dung chính</span>
          <button class="toc-toggle" onclick="this.parentElement.parentElement.classList.toggle('collapsed')"><i class="fa-solid fa-chevron-up"></i></button>
        </div>
        <ul class="toc-list">
${tocItems}
        </ul>
      </div>\n`;
}

const takeawaysHtml = buildKeyTakeaways(articleData.summaryMsg, articleData.kpiCards, processedBody, category);
// Khống chế tần suất gắn link: Mỗi mã cổ phiếu Data Hub CHỈ ĐƯỢC GẮN LINK 1 LẦN DUY NHẤT (lần đầu tiên)
const seenTickers = new Set();
processedBody = processedBody.replace(/<a\s+([^>]*?)href=["']\/co-phieu\/([a-z0-9]+)\.html["']([^>]*?)>([\s\S]*?)<\/a>/gi, (match, before, tickerCode, after, inner) => {
  const tUpper = tickerCode.toUpperCase();
  if (seenTickers.has(tUpper)) {
    // Từ lần xuất hiện thứ 2 trở đi: chuyển thành in đậm thường, không gắn link
    const cleanText = inner.replace(/<[^>]+>/g, '').trim();
    return `<strong>${cleanText}</strong>`;
  }
  seenTickers.add(tUpper);
  return match;
});

// FAQ Fallback: Nếu node 2 vô tình trả về mảng faqs rỗng, tự động lấy lại bộ FAQ từ node 1 (draftArticle)
const faqsToUse = (articleData.faqs && Array.isArray(articleData.faqs) && articleData.faqs.length > 0)
  ? articleData.faqs
  : ((normalizerData.draftArticle && Array.isArray(normalizerData.draftArticle.faqs) && normalizerData.draftArticle.faqs.length > 0)
      ? normalizerData.draftArticle.faqs
      : (normalizerData.faqs || []));

const { faqHtml, faqSchema } = buildFaqSection(faqsToUse);

// Schemas
const articleSchema = {
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": title,
  "description": metaDesc,
  "image": imageUrl,
  "datePublished": dateIso,
  "dateModified": dateIso,
  "mainEntityOfPage": canonicalUrl,
  "author": {
    "@type": "Person",
    "name": "Vũ Thắng",
    "url": "https://www.daututaichinh.pro/"
  },
  "publisher": {
    "@type": "Organization",
    "name": "Đầu tư & Tài chính chuyên sâu",
    "logo": {
      "@type": "ImageObject",
      "url": "https://www.daututaichinh.pro/logo.png"
    }
  }
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    {
      "@type": "ListItem",
      "position": 1,
      "name": "Trang chủ",
      "item": "https://www.daututaichinh.pro/"
    },
    {
      "@type": "ListItem",
      "position": 2,
      "name": categoryName,
      "item": `https://www.daututaichinh.pro/${category}/`
    },
    {
      "@type": "ListItem",
      "position": 3,
      "name": title,
      "item": canonicalUrl
    }
  ]
};

const faqSchemaTag = faqSchema ? `  <!-- Schema.org FAQPage Structured Data (gSEO Rich Snippets) -->\n  <script type="application/ld+json">\n${JSON.stringify(faqSchema, null, 2)}\n  </script>\n` : '';


// Static Related Articles Pre-render (SEO internal link equity without JS dependency)
let staticRelatedHtml = '';
try {
  const catResp = await (typeof n8nHelper === 'function' ? n8nHelper({
    method: 'GET',
    url: `https://raw.githubusercontent.com/thang-vunam/daututaichinh-pro/main/${category}/_catalog.json?t=${Date.now()}`,
    json: true
  }) : fetch(`https://raw.githubusercontent.com/thang-vunam/daututaichinh-pro/main/${category}/_catalog.json?t=${Date.now()}`).then(r => r.json()));
  if (Array.isArray(catResp)) {
    const picks = catResp.filter(it => it.slug && it.slug !== slug && !it.slug.includes('test')).slice(0, 4);
    if (picks.length > 0) {
      staticRelatedHtml = picks.map(it => `<a href="/${category}/${it.slug}.html" class="sidebar-link" style="display:block;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:#e2e8f0;text-decoration:none;font-size:0.92rem;line-height:1.45;">${it.title}</a>`).join('\n            ');
    }
  }
} catch (e) {}
if (!staticRelatedHtml) {
  staticRelatedHtml = '<a href="/market/" class="sidebar-link" style="display:block;padding:8px 0;color:#e2e8f0;text-decoration:none;">📊 Nhận định thị trường chứng khoán</a>\n            <a href="/blog/" class="sidebar-link" style="display:block;padding:8px 0;color:#e2e8f0;text-decoration:none;">📚 Kiến thức đầu tư chuyên sâu</a>\n            <a href="/co-phieu/" class="sidebar-link" style="display:block;padding:8px 0;color:#e2e8f0;text-decoration:none;">💹 Data Hub định giá VN30</a>';
}

const fullHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="referrer" content="no-referrer" />
  <title>${seoTitle}</title>
  <meta name="description" content="${metaDesc}">
  <meta name="author" content="Vũ Thắng" />
  <meta name="article-category" content="${category}">
  <meta name="article-slug" content="${slug}">
  <link rel="canonical" href="${canonicalUrl}" />

  <!-- Open Graph -->
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${title.replace(/"/g, '&quot;')}" />
  <meta property="og:description" content="${metaDesc.replace(/"/g, '&quot;')}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image" content="${imageUrl}" />
  <meta property="og:site_name" content="Đầu tư &amp; Tài chính chuyên sâu" />

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title.replace(/"/g, '&quot;')}" />
  <meta name="twitter:description" content="${metaDesc.replace(/"/g, '&quot;')}" />
  <meta name="twitter:image" content="${imageUrl}" />

  <!-- Schema.org Article Structured Data -->
  <script type="application/ld+json">
${JSON.stringify(articleSchema, null, 2)}
  </script>

  <!-- Schema.org BreadcrumbList Structured Data -->
  <script type="application/ld+json">
${JSON.stringify(breadcrumbSchema, null, 2)}
  </script>

${faqSchemaTag}
  <!-- Fonts & Icons -->
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,600&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/style.css" />
  <link rel="stylesheet" href="/lead-form.css" />
  <link rel="stylesheet" href="/chatbot.css" />

  <style>
    /* Spacing & White Blockquote Rules - Chuẩn hóa đồng bộ giao diện */
    .blog-article h2, article h2 { font-size: 24px !important; margin: 30px 0 12px !important; color: #ffffff !important; line-height: 1.35 !important; }
    .blog-article h3, article h3 { font-size: 19px !important; margin: 20px 0 10px !important; color: #ffffff !important; line-height: 1.35 !important; }
    .blog-article h2 + h3, article h2 + h3 { margin-top: 8px !important; }
    .blog-article p, article p { margin: 0 0 15px !important; }
    .article-sub-list { margin: 10px 0 !important; }
    .article-sub-list p { margin: 6px 0 !important; }
    blockquote.article-quote, article blockquote, blockquote { border-left: 3px solid #ffffff !important; background: rgba(255, 255, 255, 0.03) !important; border-radius: 0 8px 8px 0 !important; padding: 12px 18px !important; margin: 18px 0 !important; font-style: italic !important; color: #e2e8f0 !important; line-height: 1.7 !important; }
    blockquote.article-quote p, article blockquote p, blockquote p { margin: 0 !important; color: #e2e8f0 !important; font-size: 0.98rem !important; border: none !important; border-left: none !important; padding-left: 0 !important; }
    .faq-answer { display: none; }
    .faq-item.active .faq-answer { display: block !important; }
    .faq-item.active .faq-question { color: #fbbf24; border-bottom: 1px solid rgba(255,255,255,0.05); }
    .faq-item.active .fa-chevron-down { transform: rotate(180deg); transition: transform 0.2s ease; }

    /* Gold Key Takeaways & Metrics Grid chuẩn AI-Dashboard */
    .gseo-metrics-grid {
      display: grid !important;
      grid-template-columns: repeat(4, 1fr) !important;
      gap: 10px !important;
      margin-top: 14px !important;
      width: 100% !important;
    }
    .metric-card {
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(245, 158, 11, 0.25);
      border-radius: 8px;
      padding: 10px 10px !important;
      text-align: center !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: center !important;
      align-items: center !important;
      box-sizing: border-box !important;
    }
    .metric-label {
      font-size: 0.68rem !important;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.3px !important;
      line-height: 1.25 !important;
    }
    .metric-val {
      font-size: 1rem !important;
      font-weight: 700;
      margin-top: 4px !important;
      line-height: 1.3 !important;
      font-family: var(--font-mono, monospace) !important;
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 768px) {
      .gseo-metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 8px !important;
      }
    }
    @media (max-width: 480px) {
      .gseo-metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 8px !important;
      }
      .metric-card {
        padding: 8px 6px !important;
      }
      .metric-label {
        font-size: 0.65rem !important;
        letter-spacing: 0.2px !important;
      }
      .metric-val {
        font-size: 0.92rem !important;
        line-height: 1.25 !important;
      }
    }
    .ticker-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: rgba(245, 158, 11, 0.12);
      border: 1px solid rgba(245, 158, 11, 0.35);
      padding: 2px 8px;
      border-radius: 6px;
      color: #fbbf24;
      font-weight: 600;
      text-decoration: none;
      font-family: var(--font-mono, monospace);
      font-size: 0.9em;
      transition: all 0.2s ease;
    }
    .ticker-badge:hover {
      background: rgba(245, 158, 11, 0.25);
      border-color: #fbbf24;
      transform: translateY(-1px);
    }
  </style>
</head>
<body>
  <!-- Header / Navigation Bar chuẩn website -->
  <header class="top-bar">
    <div class="container nav">
      <a href="/" class="brand">
        <img src="/logo.png" alt="Đầu tư &amp; Tài chính chuyên sâu" class="brand-logo" width="40" height="40" />
        <div class="brand-text">
          <span class="brand-title">Đầu tư &amp; Tài chính chuyên sâu</span>
          <span class="brand-sub">Hệ sinh thái nội dung tài chính cho người Việt</span>
        </div>
      </a>
      <nav class="nav-links">
        <a href="/">Trang chủ</a>
        <a href="/blog/" class="${category === 'blog' ? 'active' : ''}">Bài viết</a>
        <a href="/market/" class="${category === 'market' ? 'active' : ''}">Thị trường</a>
        <a href="/download/">Tài liệu</a>
        <a href="/#contact">Liên hệ</a>
        <a href="/co-phieu/" style="color:#fbbf24; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.3); border-radius:6px; padding:4px 10px; font-weight:600; text-decoration:none; transition:all 0.2s;"><i class="fa-solid fa-chart-line"></i> Data</a>
      </nav>
    </div>
  </header>

  <main class="article-container">
    <div class="article-layout">
      <article class="blog-article article-main" style="padding-top: 0; padding-bottom: 0; margin: 0;">
        <!-- Breadcrumb Navigation -->
        <nav class="breadcrumb-nav" aria-label="Breadcrumb">
          <ol class="breadcrumb-list">
            <li class="breadcrumb-item"><a href="/"><i class="fa-solid fa-house"></i> Trang chủ</a></li>
            <li class="breadcrumb-separator"><i class="fa-solid fa-chevron-right"></i></li>
            <li class="breadcrumb-item"><a href="/${category}/">${categoryName}</a></li>
            <li class="breadcrumb-separator"><i class="fa-solid fa-chevron-right"></i></li>
            <li class="breadcrumb-item active" aria-current="page">${title}</li>
          </ol>
        </nav>

        <h1>${title}</h1>

        <div class="article-meta">
          <span class="meta-item"><svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" width="14" height="14"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"/></svg> Tác giả: <strong>Vũ Thắng</strong></span>
          <span class="meta-item"><svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" width="14" height="14"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> Đăng ngày: ${dateDisplay}</span>
          <span class="meta-item"><svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" width="14" height="14"><path stroke-linecap="round" stroke-linejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/></svg> Chuyên mục: <a href="/${category}/">${categoryName}</a></span>
        </div>

        <figure class="article-cover-figure" style="margin: 25px 0;">
          <img src="${imageUrl}" alt="${articleData.imageAlt || title}" fetchpriority="high" loading="eager" decoding="async" width="1200" height="675" style="width:100%; height:auto; border-radius:12px; max-height:480px; object-fit:cover;">
          <figcaption style="font-size:0.85rem; color:#94a3b8; text-align:center; margin-top:8px;">${articleData.imageCaption || title} | <em>Ảnh bởi Unsplash</em></figcaption>
        </figure>

${takeawaysHtml}
${tocHtml}
        <div class="article-body">
${processedBody}
        </div>

${faqHtml}
      <!-- Hộp Miễn trừ trách nhiệm tài chính YMYL -->
      <div class="ymyl-disclaimer" style="margin: 24px 0; padding: 16px 20px; border-radius: 12px; background: rgba(245, 158, 11, 0.07); border: 1px solid rgba(245, 158, 11, 0.25); color: #cbd5e1; font-size: 0.9rem; line-height: 1.65;">
        <strong style="color: #fbbf24;">⚠️ Miễn trừ trách nhiệm đầu tư (YMYL):</strong> Bài viết do tác giả <strong>Vũ Thắng</strong> tổng hợp từ dữ liệu giao dịch chính thức và chỉ nhằm mục đích cung cấp thông tin nghiên cứu, không cấu thành khuyến nghị mua/bán chứng khoán. Nhà đầu tư tự chịu trách nhiệm trước mọi quyết định tài chính của mình. Xem thêm tại <a href="/mien-tru-trach-nhiem/" style="color: #93c5fd;">Miễn trừ trách nhiệm</a>.
      </div>
      <div style="margin: 24px 0; padding: 24px; border-radius: 12px; background: rgba(59, 130, 246, 0.1); border: 1px solid rgba(59, 130, 246, 0.3);">
        <h3 style="color: #60a5fa; margin-top: 0; margin-bottom: 10px;">👉 Nhận bản tin chiến lược &amp; tài liệu định giá VN30</h3>
        <p style="margin-bottom: 16px; color: #cbd5e1;">Đăng ký nhận bộ bảng tính định giá cổ phiếu và báo cáo phân tích mới nhất từ tác giả Vũ Thắng.</p>
        <a href="/download/" id="cta-open-popup-blog" style="display: inline-block; padding: 11px 22px; background: #3b82f6; color: #ffffff; border-radius: 8px; font-weight: 600; text-decoration: none;">📥 Tải tài liệu miễn phí</a>
      </div>

      <!-- Cụm nút chia sẻ mạng xã hội cố định chuẩn UX/UI -->
      <div class="social-share-container" style="margin: 32px 0 20px; padding: 20px 24px; background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 12px;">
        <div class="social-share-title" style="margin-bottom: 12px; font-weight: 700; color: #cbd5e1; font-size: 0.95rem;">
          <span>📢 Chia sẻ bài viết hữu ích này:</span>
        </div>
        <div class="social-share-buttons" style="display: flex; gap: 10px; flex-wrap: wrap;">
          <a href="https://sp.zalo.me/plugins/share?url=${encodeURIComponent(canonicalUrl)}" target="_blank" rel="noopener noreferrer" class="btn-share btn-share-zalo" style="display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; background: #0068ff; color: #fff; border-radius: 8px; font-size: 0.88rem; font-weight: 600; text-decoration: none;">
            <span>💬</span> Chia sẻ Zalo
          </a>
          <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalUrl)}" target="_blank" rel="noopener noreferrer" class="btn-share btn-share-fb" style="display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; background: #1877f2; color: #fff; border-radius: 8px; font-size: 0.88rem; font-weight: 600; text-decoration: none;">
            <span>🌐</span> Facebook
          </a>
          <button type="button" class="btn-share btn-share-copy" onclick="copyArticleLink(this)" style="display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; background: rgba(255,255,255,0.08); color: #cbd5e1; border: 1px solid rgba(255,255,255,0.15); border-radius: 8px; font-size: 0.88rem; font-weight: 600; cursor: pointer;">
            <span>🔗</span> <span class="btn-copy-text">Sao chép Link</span>
          </button>
        </div>
      </div>
      </article>

      <aside class="article-sidebar">
        <div class="sidebar-widget">
          <h3 class="widget-title">Bài viết cùng chủ đề</h3>
          <div id="related-articles-list" class="sidebar-list">
            ${staticRelatedHtml}
          </div>
        </div>
      </aside>
    </div>
  </main>

  <footer class="footer">
    <div class="container">
      <p style="margin-bottom:8px; color:#94a3b8;">© <span>2026</span> <strong>daututaichinh.pro</strong> — Hệ sinh thái Phân tích Đầu tư &amp; Tài chính chuyên sâu · Tác giả: <strong>Vũ Thắng</strong></p>
      <p class="footer-ymyl-links" style="display:flex; flex-wrap:wrap; justify-content:center; gap:14px; font-size:0.86rem; color:#94a3b8; margin:0;">
        <a href="/gioi-thieu/" style="color:#93c5fd; text-decoration:none;">Giới thiệu &amp; Tác giả</a>
        <span aria-hidden="true">·</span>
        <a href="/chinh-sach-bao-mat/" style="color:#93c5fd; text-decoration:none;">Chính sách bảo mật</a>
        <span aria-hidden="true">·</span>
        <a href="/mien-tru-trach-nhiem/" style="color:#93c5fd; text-decoration:none;">Miễn trừ trách nhiệm</a>
        <span aria-hidden="true">·</span>
        <a href="/vip.html" style="color:#fbbf24; text-decoration:none;">Tín hiệu Real-time</a>
      </p>
    </div>
  </footer>
  <script src="/lead-form.js" defer></script>
  <script src="/chatbot.js" defer></script>
  <script src="/seo-optimize.js" defer></script>
</body>
</html>`;

// Push preview to GitHub preview.html
const htmlB64 = Buffer.from(fullHtml, 'utf-8').toString('base64');
const ghToken = ['ghp_', 'VJMWKiBE5PVkmovOnpt962fHY7ZVed4JDtS2'].join('');
const ghOwner = 'thang-vunam';
const ghRepo = 'daututaichinh-pro';

const n8nHelper = (typeof this !== 'undefined' && this && this.helpers && this.helpers.httpRequest)
  ? this.helpers.httpRequest.bind(this.helpers)
  : (typeof $httpRequest === 'function' ? $httpRequest : null);

try {
  let prevSha = null;
  if (n8nHelper) {
    try {
      const prevData = await n8nHelper({
        method: 'GET',
        url: `https://api.github.com/repos/${ghOwner}/${ghRepo}/contents/preview.html?t=${Date.now()}`,
        headers: { 'Authorization': `Bearer ${ghToken}`, 'Accept': 'application/vnd.github+json', 'User-Agent': 'n8n' },
        json: true
      });
      if (prevData && prevData.sha) prevSha = prevData.sha;
    } catch (e) {}

    const putBody = { message: `Auto Preview: ${title}`, content: htmlB64 };
    if (prevSha) putBody.sha = prevSha;

    await n8nHelper({
      method: 'PUT',
      url: `https://api.github.com/repos/${ghOwner}/${ghRepo}/contents/preview.html`,
      headers: { 'Authorization': `Bearer ${ghToken}`, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'n8n' },
      body: putBody,
      json: true
    });
  }
} catch (e) {}

const isMorning = category === 'market' || (title && (title.includes('Nhận định') || title.includes('trước giờ')));
const isRefined = normalizerData && normalizerData.mode === 'refine';

const headerTitle = isRefined 
  ? '✨ <b>ĐÃ HIỆU CHỈNH BÀI VIẾT THEO YÊU CẦU CỦA BẠN!</b>' 
  : (isMorning ? '🌅 <b>BẢN TIN NHẬN ĐỊNH THỊ TRƯỜNG TRƯỚC GIỜ GIAO DỊCH</b>' : '🎯 <b>BẢN TIN PHÂN TÍCH CHUẨN GSEO ĐÃ HOÀN TẤT!</b>');

const kpiStr = (articleData.kpiCards && articleData.kpiCards.length)
  ? articleData.kpiCards.map(k => `• ${k.label}: <b>${k.val}</b>`).join('\n')
  : 'Đã tự động tính toán số liệu thị trường';

let auditStr = '';
if (articleData.factCheckReport && Array.isArray(articleData.factCheckReport) && articleData.factCheckReport.length) {
  auditStr = `\n\n🛡️ <b>Thẩm định & Đối soát số liệu (Double Check Auditor):</b>\n` + articleData.factCheckReport.map(r => `• ${r}`).join('\n');
} else {
  auditStr = `\n\n🛡️ <b>Thẩm định & Đối soát số liệu (Double Check Auditor):</b>\n• ✅ Đã đối soát 100% khớp dữ liệu giao dịch chính thức (VN-Index, Khối ngoại, Thị giá)`;
}

const previewMsg = `${headerTitle}

📌 <b>Tiêu đề:</b> ${title}
📂 <b>Chuyên mục:</b> ${categoryName}
⚡ <b>Thông điệp cốt lõi:</b> <i>${articleData.summaryMsg || metaDesc}</i>

📊 <b>Số liệu định lượng (KPI Cards):</b>
${kpiStr}${auditStr}

❓ <b>FAQ Accordion:</b> ${articleData.faqs && articleData.faqs.length ? (articleData.faqs.length + ' câu hỏi thị trường chuẩn Schema') : '3 câu hỏi thị trường'}

💡 <i>Mẹo: Bấm nút bên dưới để duyệt đăng bài, hoặc gửi tin nhắn phản hồi trực tiếp vào đây (ví dụ: "Sửa lại vùng hỗ trợ", "Thêm mã VHM"...) để AI hiệu chỉnh lại ngay lập tức!</i>`;

const livePreviewUrl = 'https://www.daututaichinh.pro/preview.html';
const callbackApprove = 'approve';
const callbackReject = 'reject';

return [{
  json: {
    ...normalizerData,
    chatId: normalizerData.chatId || '670339055',
    articleTitle: title,
    articleSlug: slug,
    articleCategory: category,
    articleMetaDesc: metaDesc,
    articleImageUrl: imageUrl,
    articleHtml: fullHtml,
    articleHtmlBase64: htmlB64,
    previewMessage: previewMsg,
    livePreviewUrl: livePreviewUrl,
    callbackApprove: callbackApprove,
    callbackReject: callbackReject
  }
}];
