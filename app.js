// Full-featured MD editor behavior (markdown-it + plugins + exports)
const editor = document.getElementById('editor');
const preview = document.getElementById('preview');
const fileOpen = document.getElementById('file-open');
const btnOpen = document.getElementById('btn-open');
const btnSave = document.getElementById('btn-save');
const btnExportHTML = document.getElementById('btn-export-html');
const btnExportPDF = document.getElementById('btn-export-pdf');
const btnCopyHTML = document.getElementById('btn-copy-html');
const toggleSync = document.getElementById('toggle-sync');

// Initialize mermaid
if(window.mermaid){
  mermaid.initialize({startOnLoad:false, theme: 'default'});
}

// markdown-it + plugins
const md = window.markdownit({
  html: true,
  linkify: true,
  typographer: true,
  highlight: function (str, lang) {
    try {
      return hljs.highlightAuto(str, lang ? [lang] : undefined).value;
    } catch (__) { return ''; }
  }
});
if(window.markdownitFootnote) md.use(window.markdownitFootnote);
if(window.markdownitDeflist) md.use(window.markdownitDeflist);
if(window.markdownitAbbr) md.use(window.markdownitAbbr);
if(window.markdownitIns) md.use(window.markdownitIns);
if(window.markdownitMark) md.use(window.markdownitMark);
if(window.markdownitSub) md.use(window.markdownitSub);
if(window.markdownitSup) md.use(window.markdownitSup);
if(window.markdownitEmoji) md.use(window.markdownitEmoji);
if(window.markdownitTaskLists) md.use(window.markdownitTaskLists, {enabled: true});
if(window.markdownitAnchor) md.use(window.markdownitAnchor, {permalink: window.markdownitAnchor.permalink.headerLink()});
if(window.markdownitTOC) md.use(window.markdownitTOC, { includeLevel: [1,2,3] });
if(window.markdownitKatex) md.use(window.markdownitKatex);

// Render with sanitization
function renderMarkdown(mdText){
  // convert markdown -> html
  const raw = md.render(mdText || '');
  // sanitize; allow data URLs for images
  const clean = DOMPurify.sanitize(raw, {
    ADD_ATTR: ['target', 'class', 'id', 'style', 'data-src'],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|ftp|data):|#)/i
  });
  preview.innerHTML = clean;
  // highlight already handled by markdown-it highlight option, but re-run highlight for safety
  preview.querySelectorAll('pre code').forEach((block)=> hljs.highlightElement(block));

  // render mermaid blocks: look for code blocks with language mermaid
  preview.querySelectorAll('pre code[class*="language-mermaid"], code.language-mermaid').forEach(async (codeEl, i)=>{
    const code = codeEl.textContent;
    const wrapper = document.createElement('div');
    wrapper.className = 'mermaid';
    // generate unique id
    const id = 'mermaid-' + Math.random().toString(36).slice(2,9);
    try {
      // mermaid.mermaidAPI.render returns SVG synchronously with callback
      mermaid.mermaidAPI.render(id, code, (svgCode)=> {
        wrapper.innerHTML = svgCode;
      });
    } catch (e){
      // fallback: show code
      wrapper.textContent = code;
    }
    const pre = codeEl.closest('pre') || codeEl;
    pre.parentNode.replaceChild(wrapper, pre);
  });
}

// debounce helper
function debounce(fn, wait=200){
  let t;
  return (...args)=>{ clearTimeout(t); t = setTimeout(()=>fn(...args), wait); }
}

const saveToLocal = debounce(()=> localStorage.setItem('full-md-content', editor.value), 300);
editor.addEventListener('input', ()=>{ renderMarkdown(editor.value); saveToLocal(); });

// toolbar helpers
function surroundSelection(before, after){
  const s = editor.selectionStart, e = editor.selectionEnd;
  const selected = editor.value.slice(s,e) || '';
  const newText = before + selected + after;
  editor.setRangeText(newText, s, e, 'end');
  editor.focus();
  renderMarkdown(editor.value);
  saveToLocal();
}

document.getElementById('btn-bold').onclick = ()=> surroundSelection('**','**');
document.getElementById('btn-italic').onclick = ()=> surroundSelection('_','_');
document.getElementById('btn-h1').onclick = ()=> surroundSelection('# ','');
document.getElementById('btn-code').onclick = ()=> {
  const s = editor.selectionStart, e = editor.selectionEnd;
  const sel = editor.value.slice(s,e);
  if(sel.includes('\n')){
    surroundSelection('\n```\n', '\n```\n');
  } else {
    surroundSelection('`','`');
  }
};
document.getElementById('btn-toc').onclick = ()=> {
  const toc = '\n<!-- toc -->\n[[toc]]\n<!-- /toc -->\n';
  const s = editor.selectionStart;
  editor.setRangeText(toc, s, s, 'end');
  editor.focus();
  renderMarkdown(editor.value);
};

// file open/save
btnOpen.addEventListener('click', ()=> fileOpen.click());
fileOpen.addEventListener('change', async (ev)=>{
  const f = ev.target.files[0];
  if(!f) return;
  const text = await f.text();
  editor.value = text;
  renderMarkdown(text);
  localStorage.setItem('full-md-content', text);
  fileOpen.value = '';
});

btnSave.addEventListener('click', ()=> downloadMarkdown('document.md', editor.value));

function downloadMarkdown(filename, text){
  const blob = new Blob([text], {type:'text/markdown;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

// copy HTML
btnCopyHTML.addEventListener('click', async ()=>{
  const html = getExportHTML(editor.value);
  try {
    await navigator.clipboard.writeText(html);
    alert('HTML をクリップボードにコピーしました。');
  } catch (e) {
    alert('コピーに失敗しました。ブラウザが対応していない可能性があります。');
  }
});

// export HTML (single file referencing CDN libs)
btnExportHTML.addEventListener('click', ()=>{
  const html = getExportHTML(editor.value);
  const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'document.html';
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
});

// export PDF via new window print
btnExportPDF.addEventListener('click', ()=>{
  const html = getExportHTML(editor.value);
  const w = window.open('', '_blank');
  w.document.open();
  w.document.write(html);
  w.document.close();
  // wait until resources load then print
  w.focus();
  setTimeout(()=> {
    w.print();
  }, 500);
});

// Build export HTML template (safe sanitized rendered HTML embedded)
function getExportHTML(mdText){
  const rendered = md.render(mdText || '');
  const clean = DOMPurify.sanitize(rendered, {
    ADD_ATTR: ['target', 'class', 'id', 'style', 'data-src'],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|ftp|data):|#)/i
  });
  // Minimal template referencing CDN for highlight.js / KaTeX / mermaid. Images embedded as data: URLs will survive.
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Exported Document</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/highlight.js@11.7.0/styles/github.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
<style>
body{font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial; margin:40px; color:#111}
pre{background:#f7f7f8;padding:12px;border-radius:6px;overflow:auto}
code{background:#f3f3f4;padding:2px 6px;border-radius:4px}
h1,h2,h3{color:#111}
</style>
</head>
<body>
<article>
${clean}
</article>

<script src="https://cdn.jsdelivr.net/npm/highlight.js@11.7.0/lib/common.min.js"></script>
<script>document.querySelectorAll('pre code').forEach((b)=>{hljs.highlightElement(b)})</script>

<!-- KaTeX rendering if present -->
<script src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js"></script>

<!-- Mermaid rendering -->
<script src="https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.min.js"></script>
<script>
if(window.mermaid){ mermaid.initialize({startOnLoad:true}); }
</script>
</body>
</html>`;
}

// load from localStorage on start
document.addEventListener('DOMContentLoaded', ()=>{
  const saved = localStorage.getItem('full-md-content');
  editor.value = saved || `# Hello\n\nThis editor supports many Markdown features:\n\n- Tables\n- Task lists\n- Footnotes[^1]\n\n[^1]: footnote example\n\n## Math\nInline: $e^{i\\pi}+1=0$  \nBlock:\n$$\n\\int_0^1 x^2 dx = \\frac{1}{3}\n$$\n\n## Mermaid\n\`\`\`mermaid\ngraph TD\n  A-->B\n\`\`\`\n\n\`\`\`js\nconsole.log('code block')\n\`\`\`\n`;
  renderMarkdown(editor.value);
});

// shortcuts: Ctrl/Cmd+S (save), Ctrl/Cmd+O (open), Ctrl/Cmd+B/I
window.addEventListener('keydown', (e)=>{
  if((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 's'){
    e.preventDefault(); downloadMarkdown('document.md', editor.value);
  }
  if((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 'o'){
    e.preventDefault(); fileOpen.click();
  }
  if((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 'b'){
    e.preventDefault(); surroundSelection('**','**');
  }
  if((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 'i'){
    e.preventDefault(); surroundSelection('_','_');
  }
});

// optional scroll sync
let isSyncing = false;
editor.addEventListener('scroll', ()=>{
  if(!toggleSync.checked || isSyncing) return;
  const ratio = editor.scrollTop / (editor.scrollHeight - editor.clientHeight || 1);
  isSyncing = true;
  preview.scrollTop = ratio * (preview.scrollHeight - preview.clientHeight);
  setTimeout(()=> isSyncing = false, 50);
});
preview.addEventListener('scroll', ()=>{
  if(!toggleSync.checked || isSyncing) return;
  const ratio = preview.scrollTop / (preview.scrollHeight - preview.clientHeight || 1);
  isSyncing = true;
  editor.scrollTop = ratio * (editor.scrollHeight - editor.clientHeight);
  setTimeout(()=> isSyncing = false, 50);
});

// Image paste / drop support (embed as data URL)
async function handleFileAsDataURL(file){
  return await new Promise((res, rej)=>{
    const fr = new FileReader();
    fr.onload = ()=> res(fr.result);
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}

editor.addEventListener('paste', async (ev)=>{
  const items = ev.clipboardData && ev.clipboardData.items;
  if(!items) return;
  for(const it of items){
    if(it.kind === 'file' && it.type.startsWith('image/')){
      ev.preventDefault();
      const file = it.getAsFile();
      const data = await handleFileAsDataURL(file);
      const markdownImage = `![${file.name}](${data})\n`;
      const s = editor.selectionStart;
      editor.setRangeText(markdownImage, s, s, 'end');
      renderMarkdown(editor.value);
      saveToLocal();
    }
  }
});

editor.addEventListener('drop', async (ev)=>{
  ev.preventDefault();
  const files = ev.dataTransfer.files;
  if(!files) return;
  // insert images at cursor
  const s = editor.selectionStart;
  let toInsert = '';
  for(const file of files){
    if(file.type.startsWith('image/')){
      const data = await handleFileAsDataURL(file);
      toInsert += `![${file.name}](${data})\n`;
    } else {
      // non-image: ignore or add a link
      toInsert += `[${file.name}](./${file.name})\n`;
    }
  }
  editor.setRangeText(toInsert, s, s, 'end');
  renderMarkdown(editor.value);
  saveToLocal();
});

editor.addEventListener('dragover', (ev)=> ev.preventDefault());
