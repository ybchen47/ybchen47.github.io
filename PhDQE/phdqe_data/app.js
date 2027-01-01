
const $=id=>document.getElementById(id), prefs={getItem(k){try{return localStorage.getItem(k)}catch{}},setItem(k,v){try{localStorage.setItem(k,v)}catch{}}};
const KATEX_MACROS = {
  "\\C": "\\mathbb{C}", "\\R": "\\mathbb{R}", "\\D": "\\mathbb{D}",
  "\\Ha": "\\mathbb{H}", "\\HH": "\\mathbb{H}", "\\Chat": "\\widehat{\\mathbb{C}}",
  "\\Q": "\\mathbb{Q}", "\\Z": "\\mathbb{Z}", "\\F": "\\mathbb{F}", "\\N": "\\mathbb{N}",
  "\\Aut": "\\operatorname{Aut}", "\\Gal": "\\operatorname{Gal}", "\\GL": "\\operatorname{GL}",
  "\\SL": "\\operatorname{SL}", "\\SO": "\\operatorname{SO}", "\\Mat": "\\operatorname{M}",
  "\\Sym": "\\operatorname{Sym}", "\\rank": "\\operatorname{rank}", "\\diag": "\\operatorname{diag}",
  "\\im": "\\operatorname{im}", "\\tr": "\\operatorname{tr}", "\\charac": "\\operatorname{char}",
  "\\Spec": "\\operatorname{Spec}", "\\MaxSpec": "\\operatorname{MaxSpec}",
  "\\Hom": "\\operatorname{Hom}", "\\End": "\\operatorname{End}",
  "\\ord": "\\operatorname{ord}", "\\disc": "\\operatorname{disc}", "\\Res": "\\operatorname{Res}",
  "\\Re": "\\operatorname{Re}", "\\Im": "\\operatorname{Im}",
  "\\re": "\\operatorname{Re}", "\\imag": "\\operatorname{Im}",
  "\\Arg": "\\operatorname{Arg}", "\\Log": "\\operatorname{Log}", "\\eps": "\\varepsilon"
};

function renderMathNode(el) {
  if (el.dataset.rendered || !window.katex) return;
  el.dataset.rendered = "1";
  const displayMode = el.classList.contains("katex-d");
  try {
    window.katex.render(el.dataset.tex, el, {
      displayMode, output: "html", macros: KATEX_MACROS, throwOnError: false, strict: "ignore", trust: false
    });
  } catch (e) { console.error("KaTeX error:", el.dataset.tex, e); }
}

function openDrawer() { closeFav(); requestAnimationFrame(tocFocus); $("tocDrawer").classList.add("open"); $("drawerBackdrop").classList.add("open"); $("settingsPop").classList.remove("open"); }
function closeDrawer() { $("tocDrawer").classList.remove("open"); $("drawerBackdrop").classList.remove("open"); }
function toggleSettings() { $("settingsPop").classList.toggle("open"); }
document.addEventListener("click", (e) => {
  const pop = $("settingsPop");
  if (pop.classList.contains("open") && !pop.contains(e.target) && !e.target.closest(".icon-btn")) pop.classList.remove("open");
});

let curFont = parseInt(prefs.getItem("cuhk_zh_font") || "16", 10);
function applyFont() { curFont = Math.max(13, Math.min(21, curFont)); document.documentElement.style.setProperty("--font-size", curFont + "px"); $("fontVal").textContent = curFont; prefs.setItem("cuhk_zh_font", curFont); }
function setFont(d) { curFont += d; applyFont(); }
function resetFont() { curFont = 16; applyFont(); }
applyFont();

const THEME_COLORS = { light: "#fafbf6", sepia: "#f6f0dd", dark: "#0b0c0e" };
function setTheme(t) {
  if (!THEME_COLORS[t]) t = "light";
  document.documentElement.setAttribute("data-theme", t);
  prefs.setItem("cuhk_zh_theme", t);
  document.querySelectorAll("[data-t]").forEach(b => b.classList.toggle("active", b.dataset.t === t));
  document.querySelectorAll('meta[name="theme-color"]').forEach(el => el.remove());
  const m = document.createElement("meta");
  m.name = "theme-color";
  m.content = THEME_COLORS[t];
  document.head.appendChild(m);
}
setTheme(prefs.getItem("cuhk_zh_theme") || "light");

let curSearchMod = "all";
function setSearchMod(m) {
  curSearchMod = m;
  document.querySelectorAll(".sr-filt[data-m]").forEach(b => b.classList.toggle("active", b.dataset.m === m));
  renderSearch($("searchInput").value);
}
function openSearch() {
  closeDrawer(); closeAbout(); closeFav(); $("settingsPop").classList.remove("open"); $("searchModal").classList.add("open");
  const inp = $("searchInput"); inp.focus(); inp.select(); renderSearch(inp.value);
}
function openAbout() {
  closeDrawer(); closeSearch(); closeFav(); $("settingsPop").classList.remove("open");
  $("aboutModal").classList.add("open");
  // Render any KaTeX inside About modal lazily
  $("aboutModal").querySelectorAll(".katex-i:not([data-rendered]), .katex-d:not([data-rendered])").forEach(renderMathNode);
}
function closeAbout() { $("aboutModal").classList.remove("open"); }
function closeSearch() { $("searchModal").classList.remove("open"); }
$("searchInput").addEventListener("input", e => renderSearch(e.target.value));
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { $("settingsPop").classList.remove("open"); closeSearch(); closeAbout(); closeFav(); closeDrawer(); }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openSearch(); }
});

const SPLIT_BASE = "./phdqe_data/", SPLIT_VER = "9747488f";
const SEARCH_DATA = [];
const EXAM_CATALOG = [{"id": "prob:ca-2017-01-p1", "code": "CA 17-01 P1", "subj": "ca", "ym": "2017-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "边界圆弧上为零的函数", "titleHtmlZh": "边界圆弧上为零的函数", "titleEn": "Boundary vanishing on an arc", "titleHtmlEn": "Boundary vanishing on an arc"}, {"id": "prob:ca-2017-01-p2", "code": "CA 17-01 P2", "subj": "ca", "ym": "2017-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "留数定理与扇形围道积分", "titleHtmlZh": "留数定理与扇形围道积分", "titleEn": "Residue theorem and sector integral", "titleHtmlEn": "Residue theorem and sector integral"}, {"id": "prob:ca-2017-01-p3", "code": "CA 17-01 P3", "subj": "ca", "ym": "2017-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "可交换的 Möbius 变换", "titleHtmlZh": "可交换的 Möbius 变换", "titleEn": "Commuting Möbius transformations", "titleHtmlEn": "Commuting Möbius transformations"}, {"id": "prob:ca-2017-01-p4", "code": "CA 17-01 P4", "subj": "ca", "ym": "2017-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "倒数 Gamma 函数的 Weierstrass 乘积", "titleHtmlZh": "倒数 Gamma 函数的 Weierstrass 乘积", "titleEn": "Weierstrass product for the reciprocal Gamma function", "titleHtmlEn": "Weierstrass product for the reciprocal Gamma function"}, {"id": "prob:ca-2017-01-p5", "code": "CA 17-01 P5", "subj": "ca", "ym": "2017-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "整函数伸缩族的正规性", "titleHtmlZh": "整函数伸缩族的正规性", "titleEn": "Normality of dilations of an entire function", "titleHtmlEn": "Normality of dilations of an entire function"}, {"id": "prob:ca-2017-01-p6", "code": "CA 17-01 P6", "subj": "ca", "ym": "2017-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "第一象限的 Green 函数", "titleHtmlZh": "第一象限的 Green 函数", "titleEn": "Green's function for the first quadrant", "titleHtmlEn": "Green's function for the first quadrant"}, {"id": "prob:ca-2019-01-p1", "code": "CA 19-01 P1", "subj": "ca", "ym": "2019-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "缺项幂级数的自然边界", "titleHtmlZh": "缺项幂级数的自然边界", "titleEn": "Natural boundary of a lacunary series", "titleHtmlEn": "Natural boundary of a lacunary series"}, {"id": "prob:ca-2019-01-p2", "code": "CA 19-01 P2", "subj": "ca", "ym": "2019-01", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "平方对数积分", "titleHtmlZh": "平方对数积分", "titleEn": "Squared-logarithm integral", "titleHtmlEn": "Squared-logarithm integral"}, {"id": "prob:ca-2019-01-p3", "code": "CA 19-01 P3", "subj": "ca", "ym": "2019-01", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "单位圆周上模为 1 的亚纯函数", "titleHtmlZh": "单位圆周上模为 1 的亚纯函数", "titleEn": "Meromorphic functions unimodular on the unit circle", "titleHtmlEn": "Meromorphic functions unimodular on the unit circle"}, {"id": "prob:ca-2019-01-p4", "code": "CA 19-01 P4", "subj": "ca", "ym": "2019-01", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "正规性的局部破坏点", "titleHtmlZh": "正规性的局部破坏点", "titleEn": "Local failure of normality", "titleHtmlEn": "Local failure of normality"}, {"id": "prob:ca-2019-01-p5", "code": "CA 19-01 P5", "subj": "ca", "ym": "2019-01", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "保角性推出 Cauchy–Riemann 方程", "titleHtmlZh": "保角性推出 Cauchy–Riemann 方程", "titleEn": "Conformality implies Cauchy–Riemann", "titleHtmlEn": "Conformality implies Cauchy–Riemann"}, {"id": "prob:ca-2019-01-p6", "code": "CA 19-01 P6", "subj": "ca", "ym": "2019-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "角域上的 Phragmén–Lindelöf 原理", "titleHtmlZh": "角域上的 Phragmén–Lindelöf 原理", "titleEn": "Phragmén–Lindelöf in a sector", "titleHtmlEn": "Phragmén–Lindelöf in a sector"}, {"id": "prob:ca-2019-01-p7", "code": "CA 19-01 P7", "subj": "ca", "ym": "2019-01", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "伸缩圆环内的根个数", "titleHtmlZh": "伸缩圆环内的根个数", "titleEn": "Roots in a scaling annulus", "titleHtmlEn": "Roots in a scaling annulus"}, {"id": "prob:ca-2019-01-p8", "code": "CA 19-01 P8", "subj": "ca", "ym": "2019-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "单位圆盘上阶跃边值的调和函数", "titleHtmlZh": "单位圆盘上阶跃边值的调和函数", "titleEn": "Harmonic function on the unit disc with step data", "titleHtmlEn": "Harmonic function on the unit disc with step data"}, {"id": "prob:ca-2019-05-p1", "code": "CA 19-05 P1", "subj": "ca", "ym": "2019-05", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "单位圆外部右半平面的共形映射", "titleHtmlZh": "单位圆外部右半平面的共形映射", "titleEn": "Conformal map from right exterior of unit disc", "titleHtmlEn": "Conformal map from right exterior of unit disc"}, {"id": "prob:ca-2019-05-p2", "code": "CA 19-05 P2", "subj": "ca", "ym": "2019-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "留数定理计算 Dirichlet 积分", "titleHtmlZh": "留数定理计算 Dirichlet 积分", "titleEn": "Dirichlet integral via residue theorem", "titleHtmlEn": "Dirichlet integral via residue theorem"}, {"id": "prob:ca-2019-05-p3", "code": "CA 19-05 P3", "subj": "ca", "ym": "2019-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Rouché 定理的证明与应用", "titleHtmlZh": "Rouché 定理的证明与应用", "titleEn": "Proof and application of Rouché's theorem", "titleHtmlEn": "Proof and application of Rouché's theorem"}, {"id": "prob:ca-2019-05-p4", "code": "CA 19-05 P4", "subj": "ca", "ym": "2019-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Riemann 映射定理与系数估计", "titleHtmlZh": "Riemann 映射定理与系数估计", "titleEn": "Riemann mapping theorem and coefficient bound", "titleHtmlEn": "Riemann mapping theorem and coefficient bound"}, {"id": "prob:ca-2019-05-p5", "code": "CA 19-05 P5", "subj": "ca", "ym": "2019-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Schwarz 引理与 Borel–Carathéodory 不等式", "titleHtmlZh": "Schwarz 引理与 Borel–Carathéodory 不等式", "titleEn": "Schwarz lemma and Borel–Carathéodory inequality", "titleHtmlEn": "Schwarz lemma and Borel–Carathéodory inequality"}, {"id": "prob:ca-2019-05-p6", "code": "CA 19-05 P6", "subj": "ca", "ym": "2019-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "单极点亚纯函数的 Mittag-Leffler 展开", "titleHtmlZh": "单极点亚纯函数的 Mittag-Leffler 展开", "titleEn": "Mittag-Leffler expansion for simple poles", "titleHtmlEn": "Mittag-Leffler expansion for simple poles"}, {"id": "prob:ca-2020-01-p1", "code": "CA 20-01 P1", "subj": "ca", "ym": "2020-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Perron 公式", "titleHtmlZh": "Perron 公式", "titleEn": "Perron's formula", "titleHtmlEn": "Perron's formula"}, {"id": "prob:ca-2020-01-p2", "code": "CA 20-01 P2", "subj": "ca", "ym": "2020-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "斜带状区域的线性变换", "titleHtmlZh": "斜带状区域的线性变换", "titleEn": "Conformal map of a tilted strip", "titleHtmlEn": "Conformal map of a tilted strip"}, {"id": "prob:ca-2020-01-p3", "code": "CA 20-01 P3", "subj": "ca", "ym": "2020-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "Schwarz 对称反射原理", "titleHtmlZh": "Schwarz 对称反射原理", "titleEn": "Schwarz reflection principle", "titleHtmlEn": "Schwarz reflection principle"}, {"id": "prob:ca-2020-01-p4", "code": "CA 20-01 P4", "subj": "ca", "ym": "2020-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Mittag-Leffler 展开与正弦无穷乘积", "titleHtmlZh": "Mittag-Leffler 展开与正弦无穷乘积", "titleEn": "Mittag-Leffler expansion and sine product", "titleHtmlEn": "Mittag-Leffler expansion and sine product"}, {"id": "prob:ca-2020-01-p5", "code": "CA 20-01 P5", "subj": "ca", "ym": "2020-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "右半平面内的根个数", "titleHtmlZh": "右半平面内的根个数", "titleEn": "Roots in the right half-plane", "titleHtmlEn": "Roots in the right half-plane"}, {"id": "prob:ca-2020-01-p6", "code": "CA 20-01 P6", "subj": "ca", "ym": "2020-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "零点集紧的调和函数", "titleHtmlZh": "零点集紧的调和函数", "titleEn": "Harmonic function with compact zero set", "titleHtmlEn": "Harmonic function with compact zero set"}, {"id": "prob:ca-2020-05-p1", "code": "CA 20-05 P1", "subj": "ca", "ym": "2020-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "圆环的像与上半平面到圆盘的映射", "titleHtmlZh": "圆环的像与上半平面到圆盘的映射", "titleEn": "Image of an annulus and disc map", "titleHtmlEn": "Image of an annulus and disc map"}, {"id": "prob:ca-2020-05-p2", "code": "CA 20-05 P2", "subj": "ca", "ym": "2020-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "含复极点的傅里叶型积分", "titleHtmlZh": "含复极点的傅里叶型积分", "titleEn": "Fourier-type integral with a complex pole", "titleHtmlEn": "Fourier-type integral with a complex pole"}, {"id": "prob:ca-2020-05-p3", "code": "CA 20-05 P3", "subj": "ca", "ym": "2020-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "边界圆弧上为零的函数", "titleHtmlZh": "边界圆弧上为零的函数", "titleEn": "Boundary vanishing on an arc", "titleHtmlEn": "Boundary vanishing on an arc"}, {"id": "prob:ca-2020-05-p4", "code": "CA 20-05 P4", "subj": "ca", "ym": "2020-05", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "阶乘缺项级数的自然边界", "titleHtmlZh": "阶乘缺项级数的自然边界", "titleEn": "Natural boundary of a factorial gap series", "titleHtmlEn": "Natural boundary of a factorial gap series"}, {"id": "prob:ca-2020-05-p5", "code": "CA 20-05 P5", "subj": "ca", "ym": "2020-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "H(U) 上的度量拓扑与求导算子的连续性", "titleHtmlZh": "<span class=\"katex-i\" data-tex=\"H(U)\">\\(H(U)\\)<\/span> 上的度量拓扑与求导算子的连续性", "titleEn": "Metric topology on H(U) and continuity of differentiation", "titleHtmlEn": "Metric topology on <span class=\"katex-i\" data-tex=\"H(U)\">\\(H(U)\\)<\/span> and continuity of differentiation"}, {"id": "prob:ca-2020-05-p6", "code": "CA 20-05 P6", "subj": "ca", "ym": "2020-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Laplace 算子与调和平方", "titleHtmlZh": "Laplace 算子与调和平方", "titleEn": "Laplacian and harmonic squares", "titleHtmlEn": "Laplacian and harmonic squares"}, {"id": "prob:ca-2021-01-p1", "code": "CA 21-01 P1", "subj": "ca", "ym": "2021-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "递推关系与收敛半径", "titleHtmlZh": "递推关系与收敛半径", "titleEn": "Recurrence and radius of convergence", "titleHtmlEn": "Recurrence and radius of convergence"}, {"id": "prob:ca-2021-01-p2", "code": "CA 21-01 P2", "subj": "ca", "ym": "2021-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "指数扰动的零点", "titleHtmlZh": "指数扰动的零点", "titleEn": "Zeros of an exponential perturbation", "titleHtmlEn": "Zeros of an exponential perturbation"}, {"id": "prob:ca-2021-01-p3", "code": "CA 21-01 P3", "subj": "ca", "ym": "2021-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "三圆不等式", "titleHtmlZh": "三圆不等式", "titleEn": "Three-circle inequality", "titleHtmlEn": "Three-circle inequality"}, {"id": "prob:ca-2021-01-p4", "code": "CA 21-01 P4", "subj": "ca", "ym": "2021-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "用留数计算对数积分", "titleHtmlZh": "用留数计算对数积分", "titleEn": "Logarithmic integral by residues", "titleHtmlEn": "Logarithmic integral by residues"}, {"id": "prob:ca-2021-01-p5", "code": "CA 21-01 P5", "subj": "ca", "ym": "2021-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Blaschke 乘积的收敛性", "titleHtmlZh": "Blaschke 乘积的收敛性", "titleEn": "Convergence of a Blaschke product", "titleHtmlEn": "Convergence of a Blaschke product"}, {"id": "prob:ca-2021-01-p6", "code": "CA 21-01 P6", "subj": "ca", "ym": "2021-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "半平面上的 Poisson 积分", "titleHtmlZh": "半平面上的 Poisson 积分", "titleEn": "Poisson integral on the half-plane", "titleHtmlEn": "Poisson integral on the half-plane"}, {"id": "prob:ca-2021-05-p1", "code": "CA 21-05 P1", "subj": "ca", "ym": "2021-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "稀疏多项式的根", "titleHtmlZh": "稀疏多项式的根", "titleEn": "A root of a sparse polynomial", "titleHtmlEn": "A root of a sparse polynomial"}, {"id": "prob:ca-2021-05-p2", "code": "CA 21-05 P2", "subj": "ca", "ym": "2021-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "单位模边界值", "titleHtmlZh": "单位模边界值", "titleEn": "Unimodular boundary values", "titleHtmlEn": "Unimodular boundary values"}, {"id": "prob:ca-2021-05-p3", "code": "CA 21-05 P3", "subj": "ca", "ym": "2021-05", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "用留数计算四次级数", "titleHtmlZh": "用留数计算四次级数", "titleEn": "A quartic series by residues", "titleHtmlEn": "A quartic series by residues"}, {"id": "prob:ca-2021-05-p4", "code": "CA 21-05 P4", "subj": "ca", "ym": "2021-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "透镜区域的调和测度", "titleHtmlZh": "透镜区域的调和测度", "titleEn": "Harmonic measure of a lens", "titleHtmlEn": "Harmonic measure of a lens"}, {"id": "prob:ca-2021-05-p5", "code": "CA 21-05 P5", "subj": "ca", "ym": "2021-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "整函数与 Bézout 恒等式", "titleHtmlZh": "整函数与 Bézout 恒等式", "titleEn": "Entire functions and a Bézout identity", "titleHtmlEn": "Entire functions and a Bézout identity"}, {"id": "prob:ca-2021-05-p6", "code": "CA 21-05 P6", "subj": "ca", "ym": "2021-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "幂级数与边界导数", "titleHtmlZh": "幂级数与边界导数", "titleEn": "Power series and boundary derivatives", "titleHtmlEn": "Power series and boundary derivatives"}, {"id": "prob:ca-2022-01-p1", "code": "CA 22-01 P1", "subj": "ca", "ym": "2022-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "割缝圆盘", "titleHtmlZh": "割缝圆盘", "titleEn": "Slit disc", "titleHtmlEn": "Slit disc"}, {"id": "prob:ca-2022-01-p2", "code": "CA 22-01 P2", "subj": "ca", "ym": "2022-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "分数次幂积分", "titleHtmlZh": "分数次幂积分", "titleEn": "Fractional power integral", "titleHtmlEn": "Fractional power integral"}, {"id": "prob:ca-2022-01-p3", "code": "CA 22-01 P3", "subj": "ca", "ym": "2022-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Green 函数", "titleHtmlZh": "Green 函数", "titleEn": "Green function", "titleHtmlEn": "Green function"}, {"id": "prob:ca-2022-01-p4", "code": "CA 22-01 P4", "subj": "ca", "ym": "2022-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "局部逆映射", "titleHtmlZh": "局部逆映射", "titleEn": "Local inverse", "titleHtmlEn": "Local inverse"}, {"id": "prob:ca-2022-01-p5", "code": "CA 22-01 P5", "subj": "ca", "ym": "2022-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "Weierstrass 椭圆函数", "titleHtmlZh": "Weierstrass 椭圆函数", "titleEn": "Weierstrass elliptic function", "titleHtmlEn": "Weierstrass elliptic function"}, {"id": "prob:ca-2022-01-p6", "code": "CA 22-01 P6", "subj": "ca", "ym": "2022-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "受控整函数", "titleHtmlZh": "受控整函数", "titleEn": "Dominated entire functions", "titleHtmlEn": "Dominated entire functions"}, {"id": "prob:ca-2022-05-p1", "code": "CA 22-05 P1", "subj": "ca", "ym": "2022-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "不相交的圆周", "titleHtmlZh": "不相交的圆周", "titleEn": "Disjoint circles", "titleHtmlEn": "Disjoint circles"}, {"id": "prob:ca-2022-05-p2", "code": "CA 22-05 P2", "subj": "ca", "ym": "2022-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "指数扰动", "titleHtmlZh": "指数扰动", "titleEn": "Exponential perturbation", "titleHtmlEn": "Exponential perturbation"}, {"id": "prob:ca-2022-05-p3", "code": "CA 22-05 P3", "subj": "ca", "ym": "2022-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "有理函数积分", "titleHtmlZh": "有理函数积分", "titleEn": "Rational integral", "titleHtmlEn": "Rational integral"}, {"id": "prob:ca-2022-05-p4", "code": "CA 22-05 P4", "subj": "ca", "ym": "2022-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "Bernoulli 数", "titleHtmlZh": "Bernoulli 数", "titleEn": "Bernoulli numbers", "titleHtmlEn": "Bernoulli numbers"}, {"id": "prob:ca-2022-05-p5", "code": "CA 22-05 P5", "subj": "ca", "ym": "2022-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "零点的稳定性", "titleHtmlZh": "零点的稳定性", "titleEn": "Stability of zeros", "titleHtmlEn": "Stability of zeros"}, {"id": "prob:ca-2022-05-p6", "code": "CA 22-05 P6", "subj": "ca", "ym": "2022-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "径向边界极限", "titleHtmlZh": "径向边界极限", "titleEn": "Radial boundary limits", "titleHtmlEn": "Radial boundary limits"}, {"id": "prob:ca-2023-01-p1", "code": "CA 23-01 P1", "subj": "ca", "ym": "2023-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Cauchy–Riemann 方程", "titleHtmlZh": "Cauchy–Riemann 方程", "titleEn": "Cauchy–Riemann equations", "titleHtmlEn": "Cauchy–Riemann equations"}, {"id": "prob:ca-2023-01-p2", "code": "CA 23-01 P2", "subj": "ca", "ym": "2023-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "单位圆盘的自同构", "titleHtmlZh": "单位圆盘的自同构", "titleEn": "Disc automorphisms", "titleHtmlEn": "Disc automorphisms"}, {"id": "prob:ca-2023-01-p3", "code": "CA 23-01 P3", "subj": "ca", "ym": "2023-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "对数平方积分", "titleHtmlZh": "对数平方积分", "titleEn": "Squared logarithm", "titleHtmlEn": "Squared logarithm"}, {"id": "prob:ca-2023-01-p4", "code": "CA 23-01 P4", "subj": "ca", "ym": "2023-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "正规族", "titleHtmlZh": "正规族", "titleEn": "Normal families", "titleHtmlEn": "Normal families"}, {"id": "prob:ca-2023-01-p5", "code": "CA 23-01 P5", "subj": "ca", "ym": "2023-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Gamma 无穷乘积", "titleHtmlZh": "Gamma 无穷乘积", "titleEn": "Gamma product", "titleHtmlEn": "Gamma product"}, {"id": "prob:ca-2023-01-p6", "code": "CA 23-01 P6", "subj": "ca", "ym": "2023-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "调和函数的开映射性质", "titleHtmlZh": "调和函数的开映射性质", "titleEn": "Harmonic open mapping", "titleHtmlEn": "Harmonic open mapping"}, {"id": "prob:ca-2023-05-p1", "code": "CA 23-05 P1", "subj": "ca", "ym": "2023-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "相切圆间的保角映射", "titleHtmlZh": "相切圆间的保角映射", "titleEn": "Tangent circles", "titleHtmlEn": "Tangent circles"}, {"id": "prob:ca-2023-05-p2", "code": "CA 23-05 P2", "subj": "ca", "ym": "2023-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "次对数增长", "titleHtmlZh": "次对数增长", "titleEn": "Sublogarithmic growth", "titleHtmlEn": "Sublogarithmic growth"}, {"id": "prob:ca-2023-05-p3", "code": "CA 23-05 P3", "subj": "ca", "ym": "2023-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "正弦函数的无穷乘积", "titleHtmlZh": "正弦函数的无穷乘积", "titleEn": "Sine product", "titleHtmlEn": "Sine product"}, {"id": "prob:ca-2023-05-p4", "code": "CA 23-05 P4", "subj": "ca", "ym": "2023-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "凸域上的单叶性", "titleHtmlZh": "凸域上的单叶性", "titleEn": "Univalence on a convex set", "titleHtmlEn": "Univalence on a convex set"}, {"id": "prob:ca-2023-05-p5", "code": "CA 23-05 P5", "subj": "ca", "ym": "2023-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "奇整函数", "titleHtmlZh": "奇整函数", "titleEn": "Odd entire functions", "titleHtmlEn": "Odd entire functions"}, {"id": "prob:ca-2023-05-p6", "code": "CA 23-05 P6", "subj": "ca", "ym": "2023-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "指数型积分", "titleHtmlZh": "指数型积分", "titleEn": "Exponential integral", "titleHtmlEn": "Exponential integral"}, {"id": "prob:ca-2024-01-p1", "code": "CA 24-01 P1", "subj": "ca", "ym": "2024-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "半圆周上的余弦积分", "titleHtmlZh": "半圆周上的余弦积分", "titleEn": "Cosine integral on a semicircle", "titleHtmlEn": "Cosine integral on a semicircle"}, {"id": "prob:ca-2024-01-p2", "code": "CA 24-01 P2", "subj": "ca", "ym": "2024-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Laurent 展开与振荡系数", "titleHtmlZh": "Laurent 展开与振荡系数", "titleEn": "Laurent expansion and oscillatory coefficients", "titleHtmlEn": "Laurent expansion and oscillatory coefficients"}, {"id": "prob:ca-2024-01-p3", "code": "CA 24-01 P3", "subj": "ca", "ym": "2024-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "不动点与穿孔圆盘", "titleHtmlZh": "不动点与穿孔圆盘", "titleEn": "Fixed points and a punctured disc", "titleHtmlEn": "Fixed points and a punctured disc"}, {"id": "prob:ca-2024-01-p4", "code": "CA 24-01 P4", "subj": "ca", "ym": "2024-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "多项式下水平集中的零点", "titleHtmlZh": "多项式下水平集中的零点", "titleEn": "Zeros in polynomial sublevel sets", "titleHtmlEn": "Zeros in polynomial sublevel sets"}, {"id": "prob:ca-2024-01-p5", "code": "CA 24-01 P5", "subj": "ca", "ym": "2024-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "单位圆盘上的亚纯延拓", "titleHtmlZh": "单位圆盘上的亚纯延拓", "titleEn": "Meromorphic extension from the disc", "titleHtmlEn": "Meromorphic extension from the disc"}, {"id": "prob:ca-2024-01-p6", "code": "CA 24-01 P6", "subj": "ca", "ym": "2024-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "Poisson 积分的微分", "titleHtmlZh": "Poisson 积分的微分", "titleEn": "Differentiating the Poisson integral", "titleHtmlEn": "Differentiating the Poisson integral"}, {"id": "prob:ca-2025-01-q1", "code": "CA 25-01 Q1", "subj": "ca", "ym": "2025-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "右半平面中的零点", "titleHtmlZh": "右半平面中的零点", "titleEn": "Right half-plane zeros", "titleHtmlEn": "Right half-plane zeros"}, {"id": "prob:ca-2025-01-q2", "code": "CA 25-01 Q2", "subj": "ca", "ym": "2025-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "对数积分", "titleHtmlZh": "对数积分", "titleEn": "Logarithmic integral", "titleHtmlEn": "Logarithmic integral"}, {"id": "prob:ca-2025-01-q3", "code": "CA 25-01 Q3", "subj": "ca", "ym": "2025-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "无穷乘积的增长级", "titleHtmlZh": "无穷乘积的增长级", "titleEn": "Order of an infinite product", "titleHtmlEn": "Order of an infinite product"}, {"id": "prob:ca-2025-01-q4", "code": "CA 25-01 Q4", "subj": "ca", "ym": "2025-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "伪双曲距离", "titleHtmlZh": "伪双曲距离", "titleEn": "Pseudohyperbolic distance", "titleHtmlEn": "Pseudohyperbolic distance"}, {"id": "prob:ca-2025-01-q5", "code": "CA 25-01 Q5", "subj": "ca", "ym": "2025-01", "ptsEn": "30 pts", "ptsZh": "30 分", "titleZh": "单侧增长估计", "titleHtmlZh": "单侧增长估计", "titleEn": "One-sided growth", "titleHtmlEn": "One-sided growth"}, {"id": "prob:ca-2025-01-q6", "code": "CA 25-01 Q6", "subj": "ca", "ym": "2025-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "两个例外值", "titleHtmlZh": "两个例外值", "titleEn": "Two omitted values", "titleHtmlEn": "Two omitted values"}, {"id": "prob:ca-2025-05-q1", "code": "CA 25-05 Q1", "subj": "ca", "ym": "2025-05", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "部分分式展开", "titleHtmlZh": "部分分式展开", "titleEn": "Partial fractions", "titleHtmlEn": "Partial fractions"}, {"id": "prob:ca-2025-05-q2", "code": "CA 25-05 Q2", "subj": "ca", "ym": "2025-05", "ptsEn": "15+10+15 pts", "ptsZh": "15+10+15 分", "titleZh": "次调和性与圆盘的像", "titleHtmlZh": "次调和性与圆盘的像", "titleEn": "Subharmonicity and disc images", "titleHtmlEn": "Subharmonicity and disc images"}, {"id": "prob:ca-2025-05-q3", "code": "CA 25-05 Q3", "subj": "ca", "ym": "2025-05", "ptsEn": "10+10 pts", "ptsZh": "10+10 分", "titleZh": "不动点", "titleHtmlZh": "不动点", "titleEn": "Fixed points", "titleHtmlEn": "Fixed points"}, {"id": "prob:ca-2025-05-q4", "code": "CA 25-05 Q4", "subj": "ca", "ym": "2025-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "逐点存在零 Taylor 系数", "titleHtmlZh": "逐点存在零 Taylor 系数", "titleEn": "Vanishing Taylor coefficients", "titleHtmlEn": "Vanishing Taylor coefficients"}, {"id": "prob:ca-2025-05-q5", "code": "CA 25-05 Q5", "subj": "ca", "ym": "2025-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "单射函数列的极限", "titleHtmlZh": "单射函数列的极限", "titleEn": "Limits of injections", "titleHtmlEn": "Limits of injections"}, {"id": "prob:ca-2026-01-q1", "code": "CA 26-01 Q1", "subj": "ca", "ym": "2026-01", "ptsEn": "", "ptsZh": "", "titleZh": "右半平面的零点", "titleHtmlZh": "右半平面的零点", "titleEn": "Right half-plane zeros", "titleHtmlEn": "Right half-plane zeros"}, {"id": "prob:ca-2026-01-q2", "code": "CA 26-01 Q2", "subj": "ca", "ym": "2026-01", "ptsEn": "", "ptsZh": "", "titleZh": "系数的极限", "titleHtmlZh": "系数的极限", "titleEn": "Coefficient limit", "titleHtmlEn": "Coefficient limit"}, {"id": "prob:ca-2026-01-q3", "code": "CA 26-01 Q3", "subj": "ca", "ym": "2026-01", "ptsEn": "", "ptsZh": "", "titleZh": "由实部表示的系数", "titleHtmlZh": "由实部表示的系数", "titleEn": "Real-part coefficients", "titleHtmlEn": "Real-part coefficients"}, {"id": "prob:ca-2026-01-q4", "code": "CA 26-01 Q4", "subj": "ca", "ym": "2026-01", "ptsEn": "", "ptsZh": "", "titleZh": "模长控制与快速衰减", "titleHtmlZh": "模长控制与快速衰减", "titleEn": "Domination and rapid decay", "titleHtmlEn": "Domination and rapid decay"}, {"id": "prob:ca-2026-01-q5", "code": "CA 26-01 Q5", "subj": "ca", "ym": "2026-01", "ptsEn": "", "ptsZh": "", "titleZh": "带状区域上的最大值原理", "titleHtmlZh": "带状区域上的最大值原理", "titleEn": "Maximum on a strip", "titleHtmlEn": "Maximum on a strip"}, {"id": "prob:ca-2026-01-q6", "code": "CA 26-01 Q6", "subj": "ca", "ym": "2026-01", "ptsEn": "", "ptsZh": "", "titleZh": "对数零点集", "titleHtmlZh": "对数零点集", "titleEn": "Logarithmic zero set", "titleHtmlEn": "Logarithmic zero set"}, {"id": "prob:ca-2026-05-q1", "code": "CA 26-05 Q1", "subj": "ca", "ym": "2026-05", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "有理核的 Fourier 积分", "titleHtmlZh": "有理核的 Fourier 积分", "titleEn": "Fourier integral of a rational kernel", "titleHtmlEn": "Fourier integral of a rational kernel"}, {"id": "prob:ca-2026-05-q2", "code": "CA 26-05 Q2", "subj": "ca", "ym": "2026-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "局部双射", "titleHtmlZh": "局部双射", "titleEn": "Local bijections", "titleHtmlEn": "Local bijections"}, {"id": "prob:ca-2026-05-q3", "code": "CA 26-05 Q3", "subj": "ca", "ym": "2026-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "实部的单侧增长", "titleHtmlZh": "实部的单侧增长", "titleEn": "One-sided growth of the real part", "titleHtmlEn": "One-sided growth of the real part"}, {"id": "prob:ca-2026-05-q4", "code": "CA 26-05 Q4", "subj": "ca", "ym": "2026-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "半圆盘与去心圆盘", "titleHtmlZh": "半圆盘与去心圆盘", "titleEn": "A half-disc and a punctured disc", "titleHtmlEn": "A half-disc and a punctured disc"}, {"id": "prob:ca-2026-05-q5", "code": "CA 26-05 Q5", "subj": "ca", "ym": "2026-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "给定零点时的精确界", "titleHtmlZh": "给定零点时的精确界", "titleEn": "The sharp bound for prescribed zeros", "titleHtmlEn": "The sharp bound for prescribed zeros"}, {"id": "prob:ca-2026-05-q6", "code": "CA 26-05 Q6", "subj": "ca", "ym": "2026-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "正规性与求导", "titleHtmlZh": "正规性与求导", "titleEn": "Normality and differentiation", "titleHtmlEn": "Normality and differentiation"}, {"id": "prob:ca-2026-05-q7", "code": "CA 26-05 Q7", "subj": "ca", "ym": "2026-05", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "有限级整函数的系数界", "titleHtmlZh": "有限级整函数的系数界", "titleEn": "Coefficient bounds for finite order", "titleHtmlEn": "Coefficient bounds for finite order"}, {"id": "prob:aa-2019-01-q1", "code": "AA 19-01 Q1", "subj": "aa", "ym": "2019-01", "ptsEn": "14 pts", "ptsZh": "14 分", "titleZh": "可交换矩阵", "titleHtmlZh": "可交换矩阵", "titleEn": "Commuting matrices", "titleHtmlEn": "Commuting matrices"}, {"id": "prob:aa-2019-01-q2", "code": "AA 19-01 Q2", "subj": "aa", "ym": "2019-01", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "全一矩阵", "titleHtmlZh": "全一矩阵", "titleEn": "All-ones matrix", "titleHtmlEn": "All-ones matrix"}, {"id": "prob:aa-2019-01-q3", "code": "AA 19-01 Q3", "subj": "aa", "ym": "2019-01", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "张量平方", "titleHtmlZh": "张量平方", "titleEn": "Tensor square", "titleHtmlEn": "Tensor square"}, {"id": "prob:aa-2019-01-q4", "code": "AA 19-01 Q4", "subj": "aa", "ym": "2019-01", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "平方元与立方元", "titleHtmlZh": "平方元与立方元", "titleEn": "Squares and cubes", "titleHtmlEn": "Squares and cubes"}, {"id": "prob:aa-2019-01-q5", "code": "AA 19-01 Q5", "subj": "aa", "ym": "2019-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "素数两倍阶的群", "titleHtmlZh": "素数两倍阶的群", "titleEn": "Groups of order twice a prime", "titleHtmlEn": "Groups of order twice a prime"}, {"id": "prob:aa-2019-01-q6", "code": "AA 19-01 Q6", "subj": "aa", "ym": "2019-01", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "指定 Galois 群", "titleHtmlZh": "指定 Galois 群", "titleEn": "Prescribed Galois group", "titleHtmlEn": "Prescribed Galois group"}, {"id": "prob:aa-2019-01-q7", "code": "AA 19-01 Q7", "subj": "aa", "ym": "2019-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "不可分扩张", "titleHtmlZh": "不可分扩张", "titleEn": "Inseparable extension", "titleHtmlEn": "Inseparable extension"}, {"id": "prob:aa-2019-05-q1", "code": "AA 19-05 Q1", "subj": "aa", "ym": "2019-05", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "双线性形式的根基", "titleHtmlZh": "双线性形式的根基", "titleEn": "Bilinear radicals", "titleHtmlEn": "Bilinear radicals"}, {"id": "prob:aa-2019-05-q2", "code": "AA 19-05 Q2", "subj": "aa", "ym": "2019-05", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "幂零矩阵的 Jordan 标准形", "titleHtmlZh": "幂零矩阵的 Jordan 标准形", "titleEn": "Nilpotent Jordan form", "titleHtmlEn": "Nilpotent Jordan form"}, {"id": "prob:aa-2019-05-q3", "code": "AA 19-05 Q3", "subj": "aa", "ym": "2019-05", "ptsEn": "14 pts", "ptsZh": "14 分", "titleZh": "矩阵的平方根", "titleHtmlZh": "矩阵的平方根", "titleEn": "Matrix square roots", "titleHtmlEn": "Matrix square roots"}, {"id": "prob:aa-2019-05-q4", "code": "AA 19-05 Q4", "subj": "aa", "ym": "2019-05", "ptsEn": "12 pts", "ptsZh": "12 分", "titleZh": "理想的根", "titleHtmlZh": "理想的根", "titleEn": "Radical of an ideal", "titleHtmlEn": "Radical of an ideal"}, {"id": "prob:aa-2019-05-q5", "code": "AA 19-05 Q5", "subj": "aa", "ym": "2019-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "可解群", "titleHtmlZh": "可解群", "titleEn": "Solvable groups", "titleHtmlEn": "Solvable groups"}, {"id": "prob:aa-2019-05-q6", "code": "AA 19-05 Q6", "subj": "aa", "ym": "2019-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "循环扩张", "titleHtmlZh": "循环扩张", "titleEn": "Cyclic extensions", "titleHtmlEn": "Cyclic extensions"}, {"id": "prob:aa-2019-05-q7", "code": "AA 19-05 Q7", "subj": "aa", "ym": "2019-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "有限子域", "titleHtmlZh": "有限子域", "titleEn": "Finite subfields", "titleHtmlEn": "Finite subfields"}, {"id": "prob:aa-2021-01-q1", "code": "AA 21-01 Q1", "subj": "aa", "ym": "2021-01", "ptsEn": "", "ptsZh": "", "titleZh": "1401 阶与 2021 阶群", "titleHtmlZh": "1401 阶与 2021 阶群", "titleEn": "Orders 1401 and 2021", "titleHtmlEn": "Orders 1401 and 2021"}, {"id": "prob:aa-2021-01-q2", "code": "AA 21-01 Q2", "subj": "aa", "ym": "2021-01", "ptsEn": "", "ptsZh": "", "titleZh": "素数阶自同构", "titleHtmlZh": "素数阶自同构", "titleEn": "Automorphism of prime order", "titleHtmlEn": "Automorphism of prime order"}, {"id": "prob:aa-2021-01-q3", "code": "AA 21-01 Q3", "subj": "aa", "ym": "2021-01", "ptsEn": "", "ptsZh": "", "titleZh": "两个二次关系", "titleHtmlZh": "两个二次关系", "titleEn": "Two quadratic relations", "titleHtmlEn": "Two quadratic relations"}, {"id": "prob:aa-2021-01-q4", "code": "AA 21-01 Q4", "subj": "aa", "ym": "2021-01", "ptsEn": "", "ptsZh": "", "titleZh": "矩阵的幂与对角化", "titleHtmlZh": "矩阵的幂与对角化", "titleEn": "Powers and diagonalization", "titleHtmlEn": "Powers and diagonalization"}, {"id": "prob:aa-2021-01-q5", "code": "AA 21-01 Q5", "subj": "aa", "ym": "2021-01", "ptsEn": "", "ptsZh": "", "titleZh": "任意小的矩阵元", "titleHtmlZh": "任意小的矩阵元", "titleEn": "Small matrix entries", "titleHtmlEn": "Small matrix entries"}, {"id": "prob:aa-2021-01-q6", "code": "AA 21-01 Q6", "subj": "aa", "ym": "2021-01", "ptsEn": "", "ptsZh": "", "titleZh": "2 的立方根", "titleHtmlZh": "2 的立方根", "titleEn": "Cube root of two", "titleHtmlEn": "Cube root of two"}, {"id": "prob:aa-2021-01-q7", "code": "AA 21-01 Q7", "subj": "aa", "ym": "2021-01", "ptsEn": "", "ptsZh": "", "titleZh": "分圆域的包含关系", "titleHtmlZh": "分圆域的包含关系", "titleEn": "Cyclotomic containment", "titleHtmlEn": "Cyclotomic containment"}, {"id": "prob:aa-2021-01-q8", "code": "AA 21-01 Q8", "subj": "aa", "ym": "2021-01", "ptsEn": "", "ptsZh": "", "titleZh": "判别式", "titleHtmlZh": "判别式", "titleEn": "Discriminants", "titleHtmlEn": "Discriminants"}, {"id": "prob:aa-2022-01-q1", "code": "AA 22-01 Q1", "subj": "aa", "ym": "2022-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "111 阶与 2022 阶群", "titleHtmlZh": "111 阶与 2022 阶群", "titleEn": "Orders 111 and 2022", "titleHtmlEn": "Orders 111 and 2022"}, {"id": "prob:aa-2022-01-q2", "code": "AA 22-01 Q2", "subj": "aa", "ym": "2022-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "模 6 矩阵群", "titleHtmlZh": "模 6 矩阵群", "titleEn": "Matrices modulo six", "titleHtmlEn": "Matrices modulo six"}, {"id": "prob:aa-2022-01-q3", "code": "AA 22-01 Q3", "subj": "aa", "ym": "2022-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "嵌套根式", "titleHtmlZh": "嵌套根式", "titleEn": "Nested radicals", "titleHtmlEn": "Nested radicals"}, {"id": "prob:aa-2022-01-q4", "code": "AA 22-01 Q4", "subj": "aa", "ym": "2022-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "有理数域上的矩阵相似", "titleHtmlZh": "有理数域上的矩阵相似", "titleEn": "Rational similarity", "titleHtmlEn": "Rational similarity"}, {"id": "prob:aa-2022-01-q5", "code": "AA 22-01 Q5", "subj": "aa", "ym": "2022-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "有限域上的六次多项式", "titleHtmlZh": "有限域上的六次多项式", "titleEn": "Sextics over finite fields", "titleHtmlEn": "Sextics over finite fields"}, {"id": "prob:aa-2022-01-q6", "code": "AA 22-01 Q6", "subj": "aa", "ym": "2022-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "交错矩阵", "titleHtmlZh": "交错矩阵", "titleEn": "Alternating matrices", "titleHtmlEn": "Alternating matrices"}, {"id": "prob:aa-2022-01-q7", "code": "AA 22-01 Q7", "subj": "aa", "ym": "2022-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "多项式代换", "titleHtmlZh": "多项式代换", "titleEn": "Polynomial substitutions", "titleHtmlEn": "Polynomial substitutions"}, {"id": "prob:aa-2023-01-q1", "code": "AA 23-01 Q1", "subj": "aa", "ym": "2023-01", "ptsEn": "16 pts", "ptsZh": "16 分", "titleZh": "循环 Sylow 子群", "titleHtmlZh": "循环 Sylow 子群", "titleEn": "Cyclic Sylow subgroup", "titleHtmlEn": "Cyclic Sylow subgroup"}, {"id": "prob:aa-2023-01-q2", "code": "AA 23-01 Q2", "subj": "aa", "ym": "2023-01", "ptsEn": "16 pts", "ptsZh": "16 分", "titleZh": "可对角化的平方矩阵", "titleHtmlZh": "可对角化的平方矩阵", "titleEn": "A diagonalizable square", "titleHtmlEn": "A diagonalizable square"}, {"id": "prob:aa-2023-01-q3", "code": "AA 23-01 Q3", "subj": "aa", "ym": "2023-01", "ptsEn": "9 pts", "ptsZh": "9 分", "titleZh": "形式幂级数", "titleHtmlZh": "形式幂级数", "titleEn": "Formal power series", "titleHtmlEn": "Formal power series"}, {"id": "prob:aa-2023-01-q4", "code": "AA 23-01 Q4", "subj": "aa", "ym": "2023-01", "ptsEn": "24 pts", "ptsZh": "24 分", "titleZh": "平坦光滑函数", "titleHtmlZh": "平坦光滑函数", "titleEn": "Flat smooth functions", "titleHtmlEn": "Flat smooth functions"}, {"id": "prob:aa-2023-01-q5", "code": "AA 23-01 Q5", "subj": "aa", "ym": "2023-01", "ptsEn": "9 pts", "ptsZh": "9 分", "titleZh": "相同分裂域", "titleHtmlZh": "相同分裂域", "titleEn": "Equal splitting fields", "titleHtmlEn": "Equal splitting fields"}, {"id": "prob:aa-2023-01-q6", "code": "AA 23-01 Q6", "subj": "aa", "ym": "2023-01", "ptsEn": "26 pts", "ptsZh": "26 分", "titleZh": "七次单位根", "titleHtmlZh": "七次单位根", "titleEn": "Seventh roots of unity", "titleHtmlEn": "Seventh roots of unity"}, {"id": "prob:aa-2023-05-q1", "code": "AA 23-05 Q1", "subj": "aa", "ym": "2023-05", "ptsEn": "45 pts", "ptsZh": "45 分", "titleZh": "二生成元群", "titleHtmlZh": "二生成元群", "titleEn": "A two-generator group", "titleHtmlEn": "A two-generator group"}, {"id": "prob:aa-2023-05-q2", "code": "AA 23-05 Q2", "subj": "aa", "ym": "2023-05", "ptsEn": "9 pts", "ptsZh": "9 分", "titleZh": "Gauss 整数分解", "titleHtmlZh": "Gauss 整数分解", "titleEn": "Gaussian factorization", "titleHtmlEn": "Gaussian factorization"}, {"id": "prob:aa-2023-05-q3", "code": "AA 23-05 Q3", "subj": "aa", "ym": "2023-05", "ptsEn": "18 pts", "ptsZh": "18 分", "titleZh": "对称矩阵", "titleHtmlZh": "对称矩阵", "titleEn": "Symmetric matrices", "titleHtmlEn": "Symmetric matrices"}, {"id": "prob:aa-2023-05-q4", "code": "AA 23-05 Q4", "subj": "aa", "ym": "2023-05", "ptsEn": "28 pts", "ptsZh": "28 分", "titleZh": "二面体函数域", "titleHtmlZh": "二面体函数域", "titleEn": "Dihedral function field", "titleHtmlEn": "Dihedral function field"}, {"id": "prob:aa-2024-01-q1", "code": "AA 24-01 Q1", "subj": "aa", "ym": "2024-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "两个域上的五次多项式", "titleHtmlZh": "两个域上的五次多项式", "titleEn": "A quintic over two fields", "titleHtmlEn": "A quintic over two fields"}, {"id": "prob:aa-2024-01-q2", "code": "AA 24-01 Q2", "subj": "aa", "ym": "2024-01", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "幂等元与模同态", "titleHtmlZh": "幂等元与模同态", "titleEn": "Idempotents and Hom", "titleHtmlEn": "Idempotents and Hom"}, {"id": "prob:aa-2024-01-q3", "code": "AA 24-01 Q3", "subj": "aa", "ym": "2024-01", "ptsEn": "30 pts", "ptsZh": "30 分", "titleZh": "三个平方根", "titleHtmlZh": "三个平方根", "titleEn": "Three square roots", "titleHtmlEn": "Three square roots"}, {"id": "prob:aa-2024-01-q4", "code": "AA 24-01 Q4", "subj": "aa", "ym": "2024-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "幂零性与计数", "titleHtmlZh": "幂零性与计数", "titleEn": "Nilpotence and counting", "titleHtmlEn": "Nilpotence and counting"}, {"id": "prob:aa-2024-01-q5", "code": "AA 24-01 Q5", "subj": "aa", "ym": "2024-01", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "矩阵相似与转置", "titleHtmlZh": "矩阵相似与转置", "titleEn": "Similarity and transpose", "titleHtmlEn": "Similarity and transpose"}, {"id": "prob:aa-2025-01-q1", "code": "AA 25-01 Q1", "subj": "aa", "ym": "2025-01", "ptsEn": "8 pts", "ptsZh": "8 分", "titleZh": "整系数多项式环的素理想", "titleHtmlZh": "整系数多项式环的素理想", "titleEn": "Prime ideals of integer polynomials", "titleHtmlEn": "Prime ideals of integer polynomials"}, {"id": "prob:aa-2025-01-q2", "code": "AA 25-01 Q2", "subj": "aa", "ym": "2025-01", "ptsEn": "16 pts", "ptsZh": "16 分", "titleZh": "三元域上的三次多项式", "titleHtmlZh": "三元域上的三次多项式", "titleEn": "Cubics over three elements", "titleHtmlEn": "Cubics over three elements"}, {"id": "prob:aa-2025-01-q3", "code": "AA 25-01 Q3", "subj": "aa", "ym": "2025-01", "ptsEn": "9 pts", "ptsZh": "9 分", "titleZh": "立方体的旋转对称群", "titleHtmlZh": "立方体的旋转对称群", "titleEn": "Rotations of a cube", "titleHtmlEn": "Rotations of a cube"}, {"id": "prob:aa-2025-01-q4", "code": "AA 25-01 Q4", "subj": "aa", "ym": "2025-01", "ptsEn": "16 pts", "ptsZh": "16 分", "titleZh": "友矩阵", "titleHtmlZh": "友矩阵", "titleEn": "Companion matrices", "titleHtmlEn": "Companion matrices"}, {"id": "prob:aa-2025-01-q5", "code": "AA 25-01 Q5", "subj": "aa", "ym": "2025-01", "ptsEn": "16 pts", "ptsZh": "16 分", "titleZh": "实分圆子域", "titleHtmlZh": "实分圆子域", "titleEn": "Real cyclotomic subfield", "titleHtmlEn": "Real cyclotomic subfield"}, {"id": "prob:aa-2025-01-q6", "code": "AA 25-01 Q6", "subj": "aa", "ym": "2025-01", "ptsEn": "35 pts", "ptsZh": "35 分", "titleZh": "特殊线性群", "titleHtmlZh": "特殊线性群", "titleEn": "Special linear group", "titleHtmlEn": "Special linear group"}, {"id": "prob:aa-2025-05-q1", "code": "AA 25-05 Q1", "subj": "aa", "ym": "2025-05", "ptsEn": "15 pts", "ptsZh": "15 分", "titleZh": "有理函数的线性无关性", "titleHtmlZh": "有理函数的线性无关性", "titleEn": "Rational function independence", "titleHtmlEn": "Rational function independence"}, {"id": "prob:aa-2025-05-q2", "code": "AA 25-05 Q2", "subj": "aa", "ym": "2025-05", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "正规算子", "titleHtmlZh": "正规算子", "titleEn": "Normal operators", "titleHtmlEn": "Normal operators"}, {"id": "prob:aa-2025-05-q3", "code": "AA 25-05 Q3", "subj": "aa", "ym": "2025-05", "ptsEn": "20 pts", "ptsZh": "20 分", "titleZh": "小阶特殊线性群", "titleHtmlZh": "小阶特殊线性群", "titleEn": "Small special linear groups", "titleHtmlEn": "Small special linear groups"}, {"id": "prob:aa-2025-05-q4", "code": "AA 25-05 Q4", "subj": "aa", "ym": "2025-05", "ptsEn": "10 pts", "ptsZh": "10 分", "titleZh": "一般行列式的不可约性", "titleHtmlZh": "一般行列式的不可约性", "titleEn": "Generic determinant", "titleHtmlEn": "Generic determinant"}, {"id": "prob:aa-2025-05-q5", "code": "AA 25-05 Q5", "subj": "aa", "ym": "2025-05", "ptsEn": "45 pts", "ptsZh": "45 分", "titleZh": "十六次单位根", "titleHtmlZh": "十六次单位根", "titleEn": "Sixteenth roots of unity", "titleHtmlEn": "Sixteenth roots of unity"}, {"id": "prob:aa-2026-01-q1", "code": "AA 26-01 Q1", "subj": "aa", "ym": "2026-01", "ptsEn": "25 pts", "ptsZh": "25 分", "titleZh": "阶为 p 乘 q 平方的群", "titleHtmlZh": "阶为 p 乘 q 平方的群", "titleEn": "Groups of order p times q squared", "titleHtmlEn": "Groups of order p times q squared"}, {"id": "prob:aa-2026-01-q2", "code": "AA 26-01 Q2", "subj": "aa", "ym": "2026-01", "ptsEn": "25 pts", "ptsZh": "25 分", "titleZh": "形式幂级数与可逆元", "titleHtmlZh": "形式幂级数与可逆元", "titleEn": "Power series and units", "titleHtmlEn": "Power series and units"}, {"id": "prob:aa-2026-01-q3", "code": "AA 26-01 Q3", "subj": "aa", "ym": "2026-01", "ptsEn": "25 pts", "ptsZh": "25 分", "titleZh": "双二次多项式", "titleHtmlZh": "双二次多项式", "titleEn": "A biquadratic quartic", "titleHtmlEn": "A biquadratic quartic"}, {"id": "prob:aa-2026-01-q4", "code": "AA 26-01 Q4", "subj": "aa", "ym": "2026-01", "ptsEn": "25 pts", "ptsZh": "25 分", "titleZh": "相似性的下降", "titleHtmlZh": "相似性的下降", "titleEn": "Descent of similarity", "titleHtmlEn": "Descent of similarity"}];
const EXAM_MAP = new Map(EXAM_CATALOG.map(it => [it.id, it]));
const EXAM_SVGS = [];
const pages = [{"id": "sec-1-1", "num": "1.1", "title": "全纯函数与 Cauchy 理论", "mod": "zh", "twin": "en:sec-1-1", "secNum": "1.1"}, {"id": "sec-1-2", "num": "1.2", "title": "最大模原理与 Schwarz 引理族", "mod": "zh", "twin": "en:sec-1-2", "secNum": "1.2"}, {"id": "sec-1-3", "num": "1.3", "title": "奇点, Laurent 级数与留数理论", "mod": "zh", "twin": "en:sec-1-3", "secNum": "1.3"}, {"id": "sec-1-4", "num": "1.4", "title": "辐角原理, 零点分布与单叶性", "mod": "zh", "twin": "en:sec-1-4", "secNum": "1.4"}, {"id": "sec-1-5", "num": "1.5", "title": "保角映射与几何函数论", "mod": "zh", "twin": "en:sec-1-5", "secNum": "1.5"}, {"id": "sec-1-6", "num": "1.6", "title": "整函数, 亚纯函数与无穷乘积", "mod": "zh", "twin": "en:sec-1-6", "secNum": "1.6"}, {"id": "sec-1-7", "num": "1.7", "title": "调和函数与次调和函数", "mod": "zh", "twin": "en:sec-1-7", "secNum": "1.7"}, {"id": "sec-1-8", "num": "1.8", "title": "正规族与 Montel 理论", "mod": "zh", "twin": "en:sec-1-8", "secNum": "1.8"}, {"id": "sec-1-9", "num": "1.9", "title": "解题策略, 决策指南与反例汇编", "mod": "zh", "twin": "en:sec-1-9", "secNum": "1.9"}, {"id": "sec-2-1", "num": "2.1", "title": "群论", "mod": "zh", "twin": "en:sec-2-1", "secNum": "2.1"}, {"id": "sec-2-2", "num": "2.2", "title": "环论与模论", "mod": "zh", "twin": "en:sec-2-2", "secNum": "2.2"}, {"id": "sec-2-3", "num": "2.3", "title": "线性代数与矩阵分析", "mod": "zh", "twin": "en:sec-2-3", "secNum": "2.3"}, {"id": "sec-2-4", "num": "2.4", "title": "域论与 Galois 理论", "mod": "zh", "twin": "en:sec-2-4", "secNum": "2.4"}, {"id": "sec-2-5", "num": "2.5", "title": "解题策略, 决策指南与反例", "mod": "zh", "twin": "en:sec-2-5", "secNum": "2.5"}, {"id": "guide:methods", "num": "A", "title": "方法索引", "mod": "zh", "twin": "en:guide:methods"}, {"id": "guide:theorems", "num": "B", "title": "定理与定义索引", "mod": "zh", "twin": "en:guide:theorems"}, {"id": "en:sec-1-1", "num": "1.1", "title": "Holomorphic Functions and Cauchy Theory", "mod": "en", "twin": "sec-1-1", "secNum": "1.1"}, {"id": "en:sec-1-2", "num": "1.2", "title": "Maximum Modulus Principle and the Schwarz Lemma Family", "mod": "en", "twin": "sec-1-2", "secNum": "1.2"}, {"id": "en:sec-1-3", "num": "1.3", "title": "Singularities, Laurent Series, and Residue Theory", "mod": "en", "twin": "sec-1-3", "secNum": "1.3"}, {"id": "en:sec-1-4", "num": "1.4", "title": "Argument Principle, Root Distribution, and Univalence", "mod": "en", "twin": "sec-1-4", "secNum": "1.4"}, {"id": "en:sec-1-5", "num": "1.5", "title": "Conformal Mappings and Geometric Function Theory", "mod": "en", "twin": "sec-1-5", "secNum": "1.5"}, {"id": "en:sec-1-6", "num": "1.6", "title": "Entire Functions, Meromorphic Functions, and Infinite Products", "mod": "en", "twin": "sec-1-6", "secNum": "1.6"}, {"id": "en:sec-1-7", "num": "1.7", "title": "Harmonic and Subharmonic Functions", "mod": "en", "twin": "sec-1-7", "secNum": "1.7"}, {"id": "en:sec-1-8", "num": "1.8", "title": "Normal Families and Montel's Theory", "mod": "en", "twin": "sec-1-8", "secNum": "1.8"}, {"id": "en:sec-1-9", "num": "1.9", "title": "Problem-Solving Strategies, Decision Guides, and Counterexamples", "mod": "en", "twin": "sec-1-9", "secNum": "1.9"}, {"id": "en:sec-2-1", "num": "2.1", "title": "Group Theory", "mod": "en", "twin": "sec-2-1", "secNum": "2.1"}, {"id": "en:sec-2-2", "num": "2.2", "title": "Ring and Module Theory", "mod": "en", "twin": "sec-2-2", "secNum": "2.2"}, {"id": "en:sec-2-3", "num": "2.3", "title": "Linear Algebra and Matrix Analysis", "mod": "en", "twin": "sec-2-3", "secNum": "2.3"}, {"id": "en:sec-2-4", "num": "2.4", "title": "Field Theory and Galois Theory", "mod": "en", "twin": "sec-2-4", "secNum": "2.4"}, {"id": "en:sec-2-5", "num": "2.5", "title": "Problem-Solving Strategies, Decision Guides, and Counterexamples", "mod": "en", "twin": "sec-2-5", "secNum": "2.5"}, {"id": "en:guide:methods", "num": "A", "title": "Method Index", "mod": "en", "twin": "guide:methods"}, {"id": "en:guide:theorems", "num": "B", "title": "Theorem & Definition Index", "mod": "en", "twin": "guide:theorems"}, {"id": "guide:ca", "num": "CA 索引", "title": "复分析真题索引", "mod": "ex_zh", "twin": "en:guide:ca"}, {"id": "ex:ca-2017-01", "num": "CA 17-01", "title": "2017-01-09", "mod": "ex_zh", "twin": "en:ex:ca-2017-01", "secNum": "3.1"}, {"id": "ex:ca-2019-01", "num": "CA 19-01", "title": "2019-01-09", "mod": "ex_zh", "twin": "en:ex:ca-2019-01", "secNum": "3.2"}, {"id": "ex:ca-2019-05", "num": "CA 19-05", "title": "2019-05-14", "mod": "ex_zh", "twin": "en:ex:ca-2019-05", "secNum": "3.3"}, {"id": "ex:ca-2020-01", "num": "CA 20-01", "title": "2020-01-10", "mod": "ex_zh", "twin": "en:ex:ca-2020-01", "secNum": "3.4"}, {"id": "ex:ca-2020-05", "num": "CA 20-05", "title": "2020-05-27", "mod": "ex_zh", "twin": "en:ex:ca-2020-05", "secNum": "3.5"}, {"id": "ex:ca-2021-01", "num": "CA 21-01", "title": "2021-01-12", "mod": "ex_zh", "twin": "en:ex:ca-2021-01", "secNum": "3.6"}, {"id": "ex:ca-2021-05", "num": "CA 21-05", "title": "2021-05-17", "mod": "ex_zh", "twin": "en:ex:ca-2021-05", "secNum": "3.7"}, {"id": "ex:ca-2022-01", "num": "CA 22-01", "title": "2022-01-13", "mod": "ex_zh", "twin": "en:ex:ca-2022-01", "secNum": "3.8"}, {"id": "ex:ca-2022-05", "num": "CA 22-05", "title": "2022-05-19", "mod": "ex_zh", "twin": "en:ex:ca-2022-05", "secNum": "3.9"}, {"id": "ex:ca-2023-01", "num": "CA 23-01", "title": "2023-01-12", "mod": "ex_zh", "twin": "en:ex:ca-2023-01", "secNum": "3.10"}, {"id": "ex:ca-2023-05", "num": "CA 23-05", "title": "2023-05-16", "mod": "ex_zh", "twin": "en:ex:ca-2023-05", "secNum": "3.11"}, {"id": "ex:ca-2024-01", "num": "CA 24-01", "title": "2024-01-11", "mod": "ex_zh", "twin": "en:ex:ca-2024-01", "secNum": "3.12"}, {"id": "ex:ca-2025-01", "num": "CA 25-01", "title": "2025-01-09", "mod": "ex_zh", "twin": "en:ex:ca-2025-01", "secNum": "3.13"}, {"id": "ex:ca-2025-05", "num": "CA 25-05", "title": "2025-05-20", "mod": "ex_zh", "twin": "en:ex:ca-2025-05", "secNum": "3.14"}, {"id": "ex:ca-2026-01", "num": "CA 26-01", "title": "2026-01-08", "mod": "ex_zh", "twin": "en:ex:ca-2026-01", "secNum": "3.15"}, {"id": "ex:ca-2026-05", "num": "CA 26-05", "title": "2026-05-19", "mod": "ex_zh", "twin": "en:ex:ca-2026-05", "secNum": "3.16"}, {"id": "guide:aa", "num": "AA 索引", "title": "抽象代数真题索引", "mod": "ex_zh", "twin": "en:guide:aa"}, {"id": "ex:aa-2019-01", "num": "AA 19-01", "title": "2019-01-11", "mod": "ex_zh", "twin": "en:ex:aa-2019-01", "secNum": "4.1"}, {"id": "ex:aa-2019-05", "num": "AA 19-05", "title": "2019-05-17", "mod": "ex_zh", "twin": "en:ex:aa-2019-05", "secNum": "4.2"}, {"id": "ex:aa-2021-01", "num": "AA 21-01", "title": "2021-01-12", "mod": "ex_zh", "twin": "en:ex:aa-2021-01", "secNum": "4.3"}, {"id": "ex:aa-2022-01", "num": "AA 22-01", "title": "2022-01-11", "mod": "ex_zh", "twin": "en:ex:aa-2022-01", "secNum": "4.4"}, {"id": "ex:aa-2023-01", "num": "AA 23-01", "title": "2023-01-12", "mod": "ex_zh", "twin": "en:ex:aa-2023-01", "secNum": "4.5"}, {"id": "ex:aa-2023-05", "num": "AA 23-05", "title": "2023-05-17", "mod": "ex_zh", "twin": "en:ex:aa-2023-05", "secNum": "4.6"}, {"id": "ex:aa-2024-01", "num": "AA 24-01", "title": "2024-01-09", "mod": "ex_zh", "twin": "en:ex:aa-2024-01", "secNum": "4.7"}, {"id": "ex:aa-2025-01", "num": "AA 25-01", "title": "2025-01-09", "mod": "ex_zh", "twin": "en:ex:aa-2025-01", "secNum": "4.8"}, {"id": "ex:aa-2025-05", "num": "AA 25-05", "title": "2025-05-21", "mod": "ex_zh", "twin": "en:ex:aa-2025-05", "secNum": "4.9"}, {"id": "ex:aa-2026-01", "num": "AA 26-01", "title": "2026-01-06", "mod": "ex_zh", "twin": "en:ex:aa-2026-01", "secNum": "4.10"}, {"id": "en:guide:ca", "num": "CA Index", "title": "Complex Analysis Problem Index", "mod": "ex_en", "twin": "guide:ca"}, {"id": "en:ex:ca-2017-01", "num": "CA 17-01", "title": "2017-01-09", "mod": "ex_en", "twin": "ex:ca-2017-01", "secNum": "3.1"}, {"id": "en:ex:ca-2019-01", "num": "CA 19-01", "title": "2019-01-09", "mod": "ex_en", "twin": "ex:ca-2019-01", "secNum": "3.2"}, {"id": "en:ex:ca-2019-05", "num": "CA 19-05", "title": "2019-05-14", "mod": "ex_en", "twin": "ex:ca-2019-05", "secNum": "3.3"}, {"id": "en:ex:ca-2020-01", "num": "CA 20-01", "title": "2020-01-10", "mod": "ex_en", "twin": "ex:ca-2020-01", "secNum": "3.4"}, {"id": "en:ex:ca-2020-05", "num": "CA 20-05", "title": "2020-05-27", "mod": "ex_en", "twin": "ex:ca-2020-05", "secNum": "3.5"}, {"id": "en:ex:ca-2021-01", "num": "CA 21-01", "title": "2021-01-12", "mod": "ex_en", "twin": "ex:ca-2021-01", "secNum": "3.6"}, {"id": "en:ex:ca-2021-05", "num": "CA 21-05", "title": "2021-05-17", "mod": "ex_en", "twin": "ex:ca-2021-05", "secNum": "3.7"}, {"id": "en:ex:ca-2022-01", "num": "CA 22-01", "title": "2022-01-13", "mod": "ex_en", "twin": "ex:ca-2022-01", "secNum": "3.8"}, {"id": "en:ex:ca-2022-05", "num": "CA 22-05", "title": "2022-05-19", "mod": "ex_en", "twin": "ex:ca-2022-05", "secNum": "3.9"}, {"id": "en:ex:ca-2023-01", "num": "CA 23-01", "title": "2023-01-12", "mod": "ex_en", "twin": "ex:ca-2023-01", "secNum": "3.10"}, {"id": "en:ex:ca-2023-05", "num": "CA 23-05", "title": "2023-05-16", "mod": "ex_en", "twin": "ex:ca-2023-05", "secNum": "3.11"}, {"id": "en:ex:ca-2024-01", "num": "CA 24-01", "title": "2024-01-11", "mod": "ex_en", "twin": "ex:ca-2024-01", "secNum": "3.12"}, {"id": "en:ex:ca-2025-01", "num": "CA 25-01", "title": "2025-01-09", "mod": "ex_en", "twin": "ex:ca-2025-01", "secNum": "3.13"}, {"id": "en:ex:ca-2025-05", "num": "CA 25-05", "title": "2025-05-20", "mod": "ex_en", "twin": "ex:ca-2025-05", "secNum": "3.14"}, {"id": "en:ex:ca-2026-01", "num": "CA 26-01", "title": "2026-01-08", "mod": "ex_en", "twin": "ex:ca-2026-01", "secNum": "3.15"}, {"id": "en:ex:ca-2026-05", "num": "CA 26-05", "title": "2026-05-19", "mod": "ex_en", "twin": "ex:ca-2026-05", "secNum": "3.16"}, {"id": "en:guide:aa", "num": "AA Index", "title": "Abstract Algebra Problem Index", "mod": "ex_en", "twin": "guide:aa"}, {"id": "en:ex:aa-2019-01", "num": "AA 19-01", "title": "2019-01-11", "mod": "ex_en", "twin": "ex:aa-2019-01", "secNum": "4.1"}, {"id": "en:ex:aa-2019-05", "num": "AA 19-05", "title": "2019-05-17", "mod": "ex_en", "twin": "ex:aa-2019-05", "secNum": "4.2"}, {"id": "en:ex:aa-2021-01", "num": "AA 21-01", "title": "2021-01-12", "mod": "ex_en", "twin": "ex:aa-2021-01", "secNum": "4.3"}, {"id": "en:ex:aa-2022-01", "num": "AA 22-01", "title": "2022-01-11", "mod": "ex_en", "twin": "ex:aa-2022-01", "secNum": "4.4"}, {"id": "en:ex:aa-2023-01", "num": "AA 23-01", "title": "2023-01-12", "mod": "ex_en", "twin": "ex:aa-2023-01", "secNum": "4.5"}, {"id": "en:ex:aa-2023-05", "num": "AA 23-05", "title": "2023-05-17", "mod": "ex_en", "twin": "ex:aa-2023-05", "secNum": "4.6"}, {"id": "en:ex:aa-2024-01", "num": "AA 24-01", "title": "2024-01-09", "mod": "ex_en", "twin": "ex:aa-2024-01", "secNum": "4.7"}, {"id": "en:ex:aa-2025-01", "num": "AA 25-01", "title": "2025-01-09", "mod": "ex_en", "twin": "ex:aa-2025-01", "secNum": "4.8"}, {"id": "en:ex:aa-2025-05", "num": "AA 25-05", "title": "2025-05-21", "mod": "ex_en", "twin": "ex:aa-2025-05", "secNum": "4.9"}, {"id": "en:ex:aa-2026-01", "num": "AA 26-01", "title": "2026-01-06", "mod": "ex_en", "twin": "ex:aa-2026-01", "secNum": "4.10"}];
const owner = {"chap-1": 0, "sec-1-1": 0, "topic:266": 0, "idx:1-001": 0, "idx:1-002": 0, "env-1-1-3": 0, "idx:1-003": 0, "idx:1-082": 0, "env-1-1-5": 0, "topic:300": 0, "idx:1-004": 0, "fig-auto-1": 0, "fig-auto-2": 0, "idx:1-005": 0, "idx:1-006": 0, "idx:1-007": 0, "fig-auto-3": 0, "idx:1-008": 0, "idx:1-009": 0, "idx:1-010": 0, "idx:1-011": 0, "idx:1-083": 0, "idx:1-012": 0, "idx:1-013": 0, "topic:329": 0, "idx:1-014": 0, "idx:1-015": 0, "idx:1-016": 0, "idx:1-017": 0, "sec-1-2": 1, "topic:maxmod": 1, "idx:1-018": 1, "idx:1-019": 1, "idx:1-020": 1, "idx:1-084": 1, "topic:379": 1, "idx:1-021": 1, "idx:1-022": 1, "env-1-2-6": 1, "topic:blaschke": 1, "idx:1-023": 1, "idx:1-024": 1, "idx:1-025": 1, "fig-auto-4": 1, "topic:417": 1, "idx:1-026": 1, "env-1-2-11": 1, "idx:1-027": 1, "fig-auto-5": 1, "sec-1-3": 2, "topic:446": 2, "idx:1-028": 2, "idx:1-029": 2, "fig-auto-6": 2, "idx:1-030": 2, "idx:1-031": 2, "idx:1-032": 2, "idx:1-033": 2, "topic:479": 2, "idx:1-034": 2, "idx:1-035": 2, "idx:1-036": 2, "idx:1-037": 2, "idx:1-038": 2, "env-1-3-12": 2, "idx:1-039": 2, "idx:1-040": 2, "topic:515": 2, "idx:1-041": 2, "fig-auto-7": 2, "fig-auto-8": 2, "fig-auto-9": 2, "fig-auto-10": 2, "fig-auto-11": 2, "sec-1-4": 3, "topic:536": 3, "idx:1-042": 3, "idx:1-043": 3, "topic:553": 3, "idx:1-044": 3, "env-1-4-4": 3, "topic:local": 3, "idx:1-045": 3, "idx:1-046": 3, "env-1-4-7": 3, "idx:1-047": 3, "topic:595": 3, "idx:1-048": 3, "idx:1-049": 3, "sec-1-5": 4, "topic:617": 4, "idx:1-050": 4, "idx:1-051": 4, "idx:1-085": 4, "env-1-5-3": 4, "subsec-1-5-2": 4, "idx:1-052": 4, "topic:667": 4, "idx:1-053": 4, "idx:1-054": 4, "fig-auto-12": 4, "fig-auto-13": 4, "sec-1-6": 5, "topic:695": 5, "idx:1-055": 5, "idx:1-056": 5, "idx:1-057": 5, "topic:710": 5, "idx:1-058": 5, "env-1-6-5": 5, "idx:1-059": 5, "idx:1-060": 5, "topic:741": 5, "idx:1-061": 5, "idx:1-062": 5, "idx:1-063": 5, "idx:1-064": 5, "idx:1-065": 5, "idx:1-066": 5, "idx:1-086": 5, "env-1-6-15": 5, "sec-1-7": 6, "topic:801": 6, "idx:1-067": 6, "idx:1-068": 6, "env-1-7-3": 6, "idx:1-069": 6, "idx:1-087": 6, "idx:1-070": 6, "idx:1-071": 6, "topic:poisson": 6, "idx:1-072": 6, "fig-auto-14": 6, "idx:1-073": 6, "fig-auto-15": 6, "idx:1-074": 6, "idx:1-075": 6, "topic:851": 6, "idx:1-076": 6, "idx:1-077": 6, "sec-1-8": 7, "topic:889": 7, "idx:1-078": 7, "idx:1-079": 7, "idx:1-080": 7, "idx:1-081": 7, "idx:1-088": 7, "env-1-8-5": 7, "sec-1-9": 8, "topic:955": 8, "fig-auto-16": 8, "strat:1-01": 8, "strat:1-02": 8, "strat:1-03": 8, "strat:1-04": 8, "strat:1-05": 8, "strat:1-06": 8, "subsec-1-9-2": 8, "strat:1-07": 8, "strat:1-08": 8, "strat:1-09": 8, "strat:1-10": 8, "strat:1-11": 8, "strat:1-12": 8, "sec:ca-contour-table": 8, "tab:master-contour": 8, "env-1-9-13": 8, "subsec-1-9-4": 8, "env-1-9-14": 8, "env-1-9-15": 8, "env-1-9-16": 8, "env-1-9-17": 8, "env-1-9-18": 8, "env-1-9-19": 8, "ce:normal-deriv": 8, "env-1-9-21": 8, "env-1-9-22": 8, "env-1-9-23": 8, "ce:radial-limit": 8, "ce:harmonic-square": 8, "subsec-1-9-5": 8, "tab:ca-quickcheck": 8, "chap-2": 9, "sec-2-1": 9, "topic:1012": 9, "idx:2-082": 9, "idx:2-083": 9, "idx:2-084": 9, "idx:2-085": 9, "fig:group-coset-iso": 9, "idx:2-086": 9, "idx:2-087": 9, "idx:2-088": 9, "fig:direct-vs-semidirect": 9, "topic:1063": 9, "idx:2-089": 9, "idx:2-090": 9, "fig:orbit-stabilizer": 9, "idx:2-091": 9, "idx:2-092": 9, "topic:1093": 9, "idx:2-093": 9, "idx:2-094": 9, "idx:2-095": 9, "idx:2-096": 9, "fig:subgroup-lattices-small": 9, "topic:1127": 9, "idx:2-097": 9, "idx:2-098": 9, "fig:derived-composition": 9, "idx:2-099": 9, "subsec-2-1-5": 9, "idx:2-100": 9, "topic:matrixgroups": 9, "idx:2-101": 9, "idx:2-102": 9, "idx:2-103": 9, "idx:2-104": 9, "fig:cube-s4": 9, "sec-2-2": 10, "topic:1193": 10, "idx:2-105": 10, "idx:2-106": 10, "idx:2-107": 10, "idx:2-108": 10, "idx:2-109": 10, "fig:ring-correspondence-crt": 10, "topic:1224": 10, "idx:2-110": 10, "idx:2-111": 10, "env-2-2-8": 10, "fig:domain-hierarchy": 10, "idx:2-112": 10, "idx:2-113": 10, "fig:gaussian-integers": 10, "idx:2-114": 10, "topic:1255": 10, "idx:2-115": 10, "env-2-2-13": 10, "topic:1272": 10, "idx:2-116": 10, "idx:2-117": 10, "idx:2-118": 10, "fig:modules-exact-tensor": 10, "idx:2-119": 10, "topic:1306": 10, "idx:2-120": 10, "idx:2-121": 10, "sec-2-3": 11, "topic:1332": 11, "idx:2-122": 11, "idx:2-123": 11, "env-2-3-3": 11, "topic:1356": 11, "idx:2-124": 11, "idx:2-125": 11, "idx:2-126": 11, "idx:2-127": 11, "topic:1367": 11, "idx:2-128": 11, "idx:2-129": 11, "fig:snf-inv-elem": 11, "env-2-3-10": 11, "idx:2-130": 11, "fig:jordan-ferrers": 11, "env-2-3-12": 11, "idx:2-131": 11, "topic:1397": 11, "idx:2-132": 11, "topic:1415": 11, "idx:2-133": 11, "idx:2-134": 11, "idx:2-135": 11, "fig:symplectic-normal": 11, "idx:2-136": 11, "sec-2-4": 12, "subsec-2-4-1": 12, "idx:2-137": 12, "idx:2-138": 12, "fig:tower-normal-closure": 12, "topic:1444": 12, "idx:2-139": 12, "idx:2-140": 12, "env-2-4-5": 12, "topic:1469": 12, "idx:2-141": 12, "idx:2-142": 12, "idx:2-143": 12, "fig:galois-s3-dual": 12, "topic:multiquad": 12, "idx:2-144": 12, "env-2-4-10": 12, "fig:multiquad-lattices": 12, "topic:1494": 12, "idx:2-145": 12, "env-2-4-12": 12, "fig:cyclotomic-dual-small": 12, "fig:cyclotomic-dual-16": 12, "idx:2-146": 12, "idx:2-147": 12, "fig:finite-field-lattice-frob": 12, "topic:1522": 12, "idx:2-148": 12, "topic:1541": 12, "idx:2-149": 12, "idx:2-150": 12, "fig:quartic-c4-d8-dual": 12, "topic:ratfunc": 12, "idx:2-151": 12, "idx:2-152": 12, "sec-2-5": 13, "subsec-2-5-1": 13, "fig-auto-37": 13, "strat:2-13": 13, "strat:2-14": 13, "strat:2-15": 13, "strat:2-16": 13, "subsec-2-5-2": 13, "strat:2-17": 13, "strat:2-18": 13, "tab:irred-ladder": 13, "subsec-2-5-3": 13, "strat:2-19": 13, "strat:2-20": 13, "strat:2-21": 13, "subsec-2-5-4": 13, "strat:2-22": 13, "strat:2-23": 13, "tab:quartic-galois": 13, "strat:2-24": 13, "strat:2-25": 13, "strat:2-26": 13, "subsec-2-5-5": 13, "env-2-5-15": 13, "env-2-5-16": 13, "env-2-5-17": 13, "env-2-5-18": 13, "ce:same-split": 13, "env-2-5-20": 13, "env-2-5-21": 13, "env-2-5-22": 13, "env-2-5-23": 13, "env-2-5-24": 13, "env-2-5-25": 13, "subsec-2-5-6": 13, "tab:aa-quickcheck": 13, "guide:methods": 14, "guide:theorems": 15, "en:chap-1": 16, "en:sec-1-1": 16, "en:topic:266": 16, "en:idx:1-001": 16, "en:idx:1-002": 16, "en:env-1-1-3": 16, "en:idx:1-003": 16, "en:idx:1-082": 16, "en:env-1-1-6": 16, "en:topic:300": 16, "en:idx:1-004": 16, "en:fig-auto-1": 16, "en:fig-auto-2": 16, "en:idx:1-005": 16, "en:idx:1-006": 16, "en:idx:1-007": 16, "en:fig-auto-3": 16, "en:idx:1-008": 16, "en:idx:1-009": 16, "en:idx:1-010": 16, "en:idx:1-011": 16, "en:idx:1-083": 16, "en:idx:1-012": 16, "en:idx:1-013": 16, "en:topic:329": 16, "en:idx:1-014": 16, "en:idx:1-015": 16, "en:idx:1-016": 16, "en:idx:1-017": 16, "en:sec-1-2": 17, "en:topic:maxmod": 17, "en:idx:1-018": 17, "en:idx:1-019": 17, "en:idx:1-020": 17, "en:idx:1-084": 17, "en:topic:379": 17, "en:idx:1-021": 17, "en:idx:1-022": 17, "en:env-1-2-7": 17, "en:topic:blaschke": 17, "en:idx:1-023": 17, "en:idx:1-024": 17, "en:idx:1-025": 17, "en:fig-auto-4": 17, "en:topic:417": 17, "en:idx:1-026": 17, "en:env-1-2-12": 17, "en:idx:1-027": 17, "en:fig-auto-5": 17, "en:sec-1-3": 18, "en:topic:446": 18, "en:idx:1-028": 18, "en:idx:1-029": 18, "en:fig-auto-6": 18, "en:idx:1-030": 18, "en:idx:1-031": 18, "en:idx:1-032": 18, "en:idx:1-033": 18, "en:topic:479": 18, "en:idx:1-034": 18, "en:idx:1-035": 18, "en:idx:1-036": 18, "en:idx:1-037": 18, "en:idx:1-038": 18, "en:env-1-3-12": 18, "en:idx:1-039": 18, "en:idx:1-040": 18, "en:topic:515": 18, "en:idx:1-041": 18, "en:fig-auto-7": 18, "en:fig-auto-8": 18, "en:fig-auto-9": 18, "en:fig-auto-10": 18, "en:fig-auto-11": 18, "en:sec-1-4": 19, "en:topic:536": 19, "en:idx:1-042": 19, "en:idx:1-043": 19, "en:topic:553": 19, "en:idx:1-044": 19, "en:env-1-4-4": 19, "en:topic:local": 19, "en:idx:1-045": 19, "en:idx:1-046": 19, "en:env-1-4-7": 19, "en:idx:1-047": 19, "en:topic:595": 19, "en:idx:1-048": 19, "en:idx:1-049": 19, "en:sec-1-5": 20, "en:topic:617": 20, "en:idx:1-050": 20, "en:idx:1-051": 20, "en:idx:1-085": 20, "en:env-1-5-4": 20, "en:subsec-1-5-2": 20, "en:idx:1-052": 20, "en:topic:667": 20, "en:idx:1-053": 20, "en:idx:1-054": 20, "en:fig-auto-12": 20, "en:fig-auto-13": 20, "en:sec-1-6": 21, "en:topic:695": 21, "en:idx:1-055": 21, "en:idx:1-056": 21, "en:idx:1-057": 21, "en:topic:710": 21, "en:idx:1-058": 21, "en:env-1-6-5": 21, "en:idx:1-059": 21, "en:idx:1-060": 21, "en:topic:741": 21, "en:idx:1-061": 21, "en:idx:1-062": 21, "en:idx:1-063": 21, "en:idx:1-064": 21, "en:idx:1-065": 21, "en:idx:1-066": 21, "en:idx:1-086": 21, "en:env-1-6-15": 21, "en:sec-1-7": 22, "en:topic:801": 22, "en:idx:1-067": 22, "en:idx:1-068": 22, "en:env-1-7-3": 22, "en:idx:1-069": 22, "en:idx:1-087": 22, "en:idx:1-070": 22, "en:idx:1-071": 22, "en:topic:poisson": 22, "en:idx:1-072": 22, "en:fig-auto-14": 22, "en:idx:1-073": 22, "en:fig-auto-15": 22, "en:idx:1-074": 22, "en:idx:1-075": 22, "en:topic:851": 22, "en:idx:1-076": 22, "en:idx:1-077": 22, "en:sec-1-8": 23, "en:topic:889": 23, "en:idx:1-078": 23, "en:idx:1-079": 23, "en:idx:1-080": 23, "en:idx:1-081": 23, "en:idx:1-088": 23, "en:env-1-8-6": 23, "en:sec-1-9": 24, "en:topic:955": 24, "en:fig-auto-16": 24, "en:strat:1-01": 24, "en:strat:1-02": 24, "en:strat:1-03": 24, "en:strat:1-04": 24, "en:strat:1-05": 24, "en:strat:1-06": 24, "en:subsec-1-9-2": 24, "en:strat:1-07": 24, "en:strat:1-08": 24, "en:strat:1-09": 24, "en:strat:1-10": 24, "en:strat:1-11": 24, "en:strat:1-12": 24, "en:sec:ca-contour-table": 24, "en:tab:master-contour": 24, "en:env-1-9-13": 24, "en:subsec-1-9-4": 24, "en:env-1-9-14": 24, "en:env-1-9-15": 24, "en:env-1-9-16": 24, "en:env-1-9-17": 24, "en:env-1-9-18": 24, "en:env-1-9-19": 24, "en:ce:normal-deriv": 24, "en:env-1-9-21": 24, "en:env-1-9-22": 24, "en:env-1-9-23": 24, "en:ce:radial-limit": 24, "en:ce:harmonic-square": 24, "en:subsec-1-9-5": 24, "en:tab:ca-quickcheck": 24, "en:chap-2": 25, "en:sec-2-1": 25, "en:topic:1012": 25, "en:idx:2-082": 25, "en:idx:2-083": 25, "en:idx:2-084": 25, "en:idx:2-085": 25, "en:fig:group-coset-iso": 25, "en:idx:2-086": 25, "en:idx:2-087": 25, "en:idx:2-088": 25, "en:fig:direct-vs-semidirect": 25, "en:topic:1063": 25, "en:idx:2-089": 25, "en:idx:2-090": 25, "en:fig:orbit-stabilizer": 25, "en:idx:2-091": 25, "en:idx:2-092": 25, "en:topic:1093": 25, "en:idx:2-093": 25, "en:idx:2-094": 25, "en:idx:2-095": 25, "en:idx:2-096": 25, "en:fig:subgroup-lattices-small": 25, "en:topic:1127": 25, "en:idx:2-097": 25, "en:idx:2-098": 25, "en:fig:derived-composition": 25, "en:idx:2-099": 25, "en:subsec-2-1-5": 25, "en:idx:2-100": 25, "en:topic:matrixgroups": 25, "en:idx:2-101": 25, "en:idx:2-102": 25, "en:idx:2-103": 25, "en:idx:2-104": 25, "en:fig:cube-s4": 25, "en:sec-2-2": 26, "en:topic:1193": 26, "en:idx:2-105": 26, "en:idx:2-106": 26, "en:idx:2-107": 26, "en:idx:2-108": 26, "en:idx:2-109": 26, "en:fig:ring-correspondence-crt": 26, "en:topic:1224": 26, "en:idx:2-110": 26, "en:idx:2-111": 26, "en:env-2-2-8": 26, "en:fig:domain-hierarchy": 26, "en:idx:2-112": 26, "en:idx:2-113": 26, "en:fig:gaussian-integers": 26, "en:idx:2-114": 26, "en:topic:1255": 26, "en:idx:2-115": 26, "en:env-2-2-13": 26, "en:topic:1272": 26, "en:idx:2-116": 26, "en:idx:2-117": 26, "en:idx:2-118": 26, "en:fig:modules-exact-tensor": 26, "en:idx:2-119": 26, "en:topic:1306": 26, "en:idx:2-120": 26, "en:idx:2-121": 26, "en:sec-2-3": 27, "en:topic:1332": 27, "en:idx:2-122": 27, "en:idx:2-123": 27, "en:env-2-3-3": 27, "en:topic:1356": 27, "en:idx:2-124": 27, "en:idx:2-125": 27, "en:idx:2-126": 27, "en:idx:2-127": 27, "en:topic:1367": 27, "en:idx:2-128": 27, "en:idx:2-129": 27, "en:fig:snf-inv-elem": 27, "en:env-2-3-10": 27, "en:idx:2-130": 27, "en:fig:jordan-ferrers": 27, "en:env-2-3-12": 27, "en:idx:2-131": 27, "en:topic:1397": 27, "en:idx:2-132": 27, "en:topic:1415": 27, "en:idx:2-133": 27, "en:idx:2-134": 27, "en:idx:2-135": 27, "en:fig:symplectic-normal": 27, "en:idx:2-136": 27, "en:sec-2-4": 28, "en:subsec-2-4-1": 28, "en:idx:2-137": 28, "en:idx:2-138": 28, "en:fig:tower-normal-closure": 28, "en:topic:1444": 28, "en:idx:2-139": 28, "en:idx:2-140": 28, "en:env-2-4-5": 28, "en:topic:1469": 28, "en:idx:2-141": 28, "en:idx:2-142": 28, "en:idx:2-143": 28, "en:fig:galois-s3-dual": 28, "en:topic:multiquad": 28, "en:idx:2-144": 28, "en:env-2-4-10": 28, "en:fig:multiquad-lattices": 28, "en:topic:1494": 28, "en:idx:2-145": 28, "en:env-2-4-12": 28, "en:fig:cyclotomic-dual-small": 28, "en:fig:cyclotomic-dual-16": 28, "en:idx:2-146": 28, "en:idx:2-147": 28, "en:fig:finite-field-lattice-frob": 28, "en:topic:1522": 28, "en:idx:2-148": 28, "en:topic:1541": 28, "en:idx:2-149": 28, "en:idx:2-150": 28, "en:fig:quartic-c4-d8-dual": 28, "en:topic:ratfunc": 28, "en:idx:2-151": 28, "en:idx:2-152": 28, "en:sec-2-5": 29, "en:subsec-2-5-1": 29, "en:fig-auto-37": 29, "en:strat:2-13": 29, "en:strat:2-14": 29, "en:strat:2-15": 29, "en:strat:2-16": 29, "en:subsec-2-5-2": 29, "en:strat:2-17": 29, "en:strat:2-18": 29, "en:tab:irred-ladder": 29, "en:subsec-2-5-3": 29, "en:strat:2-19": 29, "en:strat:2-20": 29, "en:strat:2-21": 29, "en:subsec-2-5-4": 29, "en:strat:2-22": 29, "en:strat:2-23": 29, "en:tab:quartic-galois": 29, "en:strat:2-24": 29, "en:strat:2-25": 29, "en:strat:2-26": 29, "en:subsec-2-5-5": 29, "en:env-2-5-15": 29, "en:env-2-5-16": 29, "en:env-2-5-17": 29, "en:env-2-5-18": 29, "en:ce:same-split": 29, "en:env-2-5-20": 29, "en:env-2-5-21": 29, "en:env-2-5-22": 29, "en:env-2-5-23": 29, "en:env-2-5-24": 29, "en:env-2-5-25": 29, "en:subsec-2-5-6": 29, "en:tab:aa-quickcheck": 29, "en:guide:methods": 30, "en:guide:theorems": 31, "guide:ca": 32, "guide:ca2": 32, "chap-3": 33, "ex:ca-2017-01": 33, "prob:ca-2017-01-p1": 33, "prob:ca-2017-01-p2": 33, "prob:ca-2017-01-p3": 33, "prob:ca-2017-01-p4": 33, "prob:ca-2017-01-p5": 33, "prob:ca-2017-01-p6": 33, "ex:ca-2019-01": 34, "prob:ca-2019-01-p1": 34, "prob:ca-2019-01-p2": 34, "prob:ca-2019-01-p3": 34, "prob:ca-2019-01-p4": 34, "prob:ca-2019-01-p5": 34, "prob:ca-2019-01-p6": 34, "prob:ca-2019-01-p7": 34, "prob:ca-2019-01-p8": 34, "ex:ca-2019-05": 35, "prob:ca-2019-05-p1": 35, "prob:ca-2019-05-p2": 35, "prob:ca-2019-05-p3": 35, "prob:ca-2019-05-p4": 35, "prob:ca-2019-05-p5": 35, "prob:ca-2019-05-p6": 35, "ex:ca-2020-01": 36, "prob:ca-2020-01-p1": 36, "prob:ca-2020-01-p2": 36, "prob:ca-2020-01-p3": 36, "prob:ca-2020-01-p4": 36, "prob:ca-2020-01-p5": 36, "prob:ca-2020-01-p6": 36, "ex:ca-2020-05": 37, "prob:ca-2020-05-p1": 37, "prob:ca-2020-05-p2": 37, "prob:ca-2020-05-p3": 37, "prob:ca-2020-05-p4": 37, "prob:ca-2020-05-p5": 37, "prob:ca-2020-05-p6": 37, "ex:ca-2021-01": 38, "prob:ca-2021-01-p1": 38, "prob:ca-2021-01-p2": 38, "prob:ca-2021-01-p3": 38, "prob:ca-2021-01-p4": 38, "prob:ca-2021-01-p5": 38, "prob:ca-2021-01-p6": 38, "ex:ca-2021-05": 39, "prob:ca-2021-05-p1": 39, "prob:ca-2021-05-p2": 39, "prob:ca-2021-05-p3": 39, "prob:ca-2021-05-p4": 39, "prob:ca-2021-05-p5": 39, "prob:ca-2021-05-p6": 39, "ex:ca-2022-01": 40, "prob:ca-2022-01-p1": 40, "prob:ca-2022-01-p2": 40, "prob:ca-2022-01-p3": 40, "prob:ca-2022-01-p4": 40, "prob:ca-2022-01-p5": 40, "prob:ca-2022-01-p6": 40, "ex:ca-2022-05": 41, "prob:ca-2022-05-p1": 41, "prob:ca-2022-05-p2": 41, "prob:ca-2022-05-p3": 41, "prob:ca-2022-05-p4": 41, "prob:ca-2022-05-p5": 41, "prob:ca-2022-05-p6": 41, "ex:ca-2023-01": 42, "prob:ca-2023-01-p1": 42, "prob:ca-2023-01-p2": 42, "prob:ca-2023-01-p3": 42, "prob:ca-2023-01-p4": 42, "prob:ca-2023-01-p5": 42, "prob:ca-2023-01-p6": 42, "ex:ca-2023-05": 43, "prob:ca-2023-05-p1": 43, "prob:ca-2023-05-p2": 43, "prob:ca-2023-05-p3": 43, "prob:ca-2023-05-p4": 43, "prob:ca-2023-05-p5": 43, "prob:ca-2023-05-p6": 43, "ex:ca-2024-01": 44, "prob:ca-2024-01-p1": 44, "prob:ca-2024-01-p2": 44, "prob:ca-2024-01-p3": 44, "prob:ca-2024-01-p4": 44, "prob:ca-2024-01-p5": 44, "prob:ca-2024-01-p6": 44, "ex:ca-2025-01": 45, "prob:ca-2025-01-q1": 45, "prob:ca-2025-01-q2": 45, "prob:ca-2025-01-q3": 45, "prob:ca-2025-01-q4": 45, "prob:ca-2025-01-q5": 45, "prob:ca-2025-01-q6": 45, "ex:ca-2025-05": 46, "prob:ca-2025-05-q1": 46, "prob:ca-2025-05-q2": 46, "prob:ca-2025-05-q3": 46, "prob:ca-2025-05-q4": 46, "prob:ca-2025-05-q5": 46, "ex:ca-2026-01": 47, "prob:ca-2026-01-q1": 47, "prob:ca-2026-01-q2": 47, "prob:ca-2026-01-q3": 47, "prob:ca-2026-01-q4": 47, "prob:ca-2026-01-q5": 47, "prob:ca-2026-01-q6": 47, "ex:ca-2026-05": 48, "prob:ca-2026-05-q1": 48, "prob:ca-2026-05-q2": 48, "prob:ca-2026-05-q3": 48, "prob:ca-2026-05-q4": 48, "prob:ca-2026-05-q5": 48, "prob:ca-2026-05-q6": 48, "prob:ca-2026-05-q7": 48, "guide:groups": 49, "guide:fields": 49, "guide:aa": 49, "chap-4": 50, "ex:aa-2019-01": 50, "prob:aa-2019-01-q1": 50, "prob:aa-2019-01-q2": 50, "prob:aa-2019-01-q3": 50, "prob:aa-2019-01-q4": 50, "prob:aa-2019-01-q5": 50, "prob:aa-2019-01-q6": 50, "prob:aa-2019-01-q7": 50, "ex:aa-2019-05": 51, "prob:aa-2019-05-q1": 51, "prob:aa-2019-05-q2": 51, "prob:aa-2019-05-q3": 51, "prob:aa-2019-05-q4": 51, "prob:aa-2019-05-q5": 51, "prob:aa-2019-05-q6": 51, "prob:aa-2019-05-q7": 51, "ex:aa-2021-01": 52, "prob:aa-2021-01-q1": 52, "prob:aa-2021-01-q2": 52, "prob:aa-2021-01-q3": 52, "prob:aa-2021-01-q4": 52, "prob:aa-2021-01-q5": 52, "prob:aa-2021-01-q6": 52, "prob:aa-2021-01-q7": 52, "prob:aa-2021-01-q8": 52, "ex:aa-2022-01": 53, "prob:aa-2022-01-q1": 53, "prob:aa-2022-01-q2": 53, "prob:aa-2022-01-q3": 53, "prob:aa-2022-01-q4": 53, "prob:aa-2022-01-q5": 53, "prob:aa-2022-01-q6": 53, "prob:aa-2022-01-q7": 53, "ex:aa-2023-01": 54, "prob:aa-2023-01-q1": 54, "prob:aa-2023-01-q2": 54, "prob:aa-2023-01-q3": 54, "prob:aa-2023-01-q4": 54, "prob:aa-2023-01-q5": 54, "prob:aa-2023-01-q6": 54, "ex:aa-2023-05": 55, "prob:aa-2023-05-q1": 55, "prob:aa-2023-05-q2": 55, "prob:aa-2023-05-q3": 55, "prob:aa-2023-05-q4": 55, "ex:aa-2024-01": 56, "prob:aa-2024-01-q1": 56, "prob:aa-2024-01-q2": 56, "prob:aa-2024-01-q3": 56, "prob:aa-2024-01-q4": 56, "prob:aa-2024-01-q5": 56, "ex:aa-2025-01": 57, "prob:aa-2025-01-q1": 57, "prob:aa-2025-01-q2": 57, "prob:aa-2025-01-q3": 57, "prob:aa-2025-01-q4": 57, "prob:aa-2025-01-q5": 57, "prob:aa-2025-01-q6": 57, "ex:aa-2025-05": 58, "prob:aa-2025-05-q1": 58, "prob:aa-2025-05-q2": 58, "prob:aa-2025-05-q3": 58, "prob:aa-2025-05-q4": 58, "prob:aa-2025-05-q5": 58, "ex:aa-2026-01": 59, "prob:aa-2026-01-q1": 59, "prob:aa-2026-01-q2": 59, "prob:aa-2026-01-q3": 59, "prob:aa-2026-01-q4": 59, "en:guide:ca": 60, "en:guide:ca2": 60, "en:chap-3": 61, "en:ex:ca-2017-01": 61, "en:prob:ca-2017-01-p1": 61, "en:prob:ca-2017-01-p2": 61, "en:prob:ca-2017-01-p3": 61, "en:prob:ca-2017-01-p4": 61, "en:prob:ca-2017-01-p5": 61, "en:prob:ca-2017-01-p6": 61, "en:ex:ca-2019-01": 62, "en:prob:ca-2019-01-p1": 62, "en:prob:ca-2019-01-p2": 62, "en:prob:ca-2019-01-p3": 62, "en:prob:ca-2019-01-p4": 62, "en:prob:ca-2019-01-p5": 62, "en:prob:ca-2019-01-p6": 62, "en:prob:ca-2019-01-p7": 62, "en:prob:ca-2019-01-p8": 62, "en:ex:ca-2019-05": 63, "en:prob:ca-2019-05-p1": 63, "en:prob:ca-2019-05-p2": 63, "en:prob:ca-2019-05-p3": 63, "en:prob:ca-2019-05-p4": 63, "en:prob:ca-2019-05-p5": 63, "en:prob:ca-2019-05-p6": 63, "en:ex:ca-2020-01": 64, "en:prob:ca-2020-01-p1": 64, "en:prob:ca-2020-01-p2": 64, "en:prob:ca-2020-01-p3": 64, "en:prob:ca-2020-01-p4": 64, "en:prob:ca-2020-01-p5": 64, "en:prob:ca-2020-01-p6": 64, "en:ex:ca-2020-05": 65, "en:prob:ca-2020-05-p1": 65, "en:prob:ca-2020-05-p2": 65, "en:prob:ca-2020-05-p3": 65, "en:prob:ca-2020-05-p4": 65, "en:prob:ca-2020-05-p5": 65, "en:prob:ca-2020-05-p6": 65, "en:ex:ca-2021-01": 66, "en:prob:ca-2021-01-p1": 66, "en:prob:ca-2021-01-p2": 66, "en:prob:ca-2021-01-p3": 66, "en:prob:ca-2021-01-p4": 66, "en:prob:ca-2021-01-p5": 66, "en:prob:ca-2021-01-p6": 66, "en:ex:ca-2021-05": 67, "en:prob:ca-2021-05-p1": 67, "en:prob:ca-2021-05-p2": 67, "en:prob:ca-2021-05-p3": 67, "en:prob:ca-2021-05-p4": 67, "en:prob:ca-2021-05-p5": 67, "en:prob:ca-2021-05-p6": 67, "en:ex:ca-2022-01": 68, "en:prob:ca-2022-01-p1": 68, "en:prob:ca-2022-01-p2": 68, "en:prob:ca-2022-01-p3": 68, "en:prob:ca-2022-01-p4": 68, "en:prob:ca-2022-01-p5": 68, "en:prob:ca-2022-01-p6": 68, "en:ex:ca-2022-05": 69, "en:prob:ca-2022-05-p1": 69, "en:prob:ca-2022-05-p2": 69, "en:prob:ca-2022-05-p3": 69, "en:prob:ca-2022-05-p4": 69, "en:prob:ca-2022-05-p5": 69, "en:prob:ca-2022-05-p6": 69, "en:ex:ca-2023-01": 70, "en:prob:ca-2023-01-p1": 70, "en:prob:ca-2023-01-p2": 70, "en:prob:ca-2023-01-p3": 70, "en:prob:ca-2023-01-p4": 70, "en:prob:ca-2023-01-p5": 70, "en:prob:ca-2023-01-p6": 70, "en:ex:ca-2023-05": 71, "en:prob:ca-2023-05-p1": 71, "en:prob:ca-2023-05-p2": 71, "en:prob:ca-2023-05-p3": 71, "en:prob:ca-2023-05-p4": 71, "en:prob:ca-2023-05-p5": 71, "en:prob:ca-2023-05-p6": 71, "en:ex:ca-2024-01": 72, "en:prob:ca-2024-01-p1": 72, "en:prob:ca-2024-01-p2": 72, "en:prob:ca-2024-01-p3": 72, "en:prob:ca-2024-01-p4": 72, "en:prob:ca-2024-01-p5": 72, "en:prob:ca-2024-01-p6": 72, "en:ex:ca-2025-01": 73, "en:prob:ca-2025-01-q1": 73, "en:prob:ca-2025-01-q2": 73, "en:prob:ca-2025-01-q3": 73, "en:prob:ca-2025-01-q4": 73, "en:prob:ca-2025-01-q5": 73, "en:prob:ca-2025-01-q6": 73, "en:ex:ca-2025-05": 74, "en:prob:ca-2025-05-q1": 74, "en:prob:ca-2025-05-q2": 74, "en:prob:ca-2025-05-q3": 74, "en:prob:ca-2025-05-q4": 74, "en:prob:ca-2025-05-q5": 74, "en:ex:ca-2026-01": 75, "en:prob:ca-2026-01-q1": 75, "en:prob:ca-2026-01-q2": 75, "en:prob:ca-2026-01-q3": 75, "en:prob:ca-2026-01-q4": 75, "en:prob:ca-2026-01-q5": 75, "en:prob:ca-2026-01-q6": 75, "en:ex:ca-2026-05": 76, "en:prob:ca-2026-05-q1": 76, "en:prob:ca-2026-05-q2": 76, "en:prob:ca-2026-05-q3": 76, "en:prob:ca-2026-05-q4": 76, "en:prob:ca-2026-05-q5": 76, "en:prob:ca-2026-05-q6": 76, "en:prob:ca-2026-05-q7": 76, "en:guide:groups": 77, "en:guide:fields": 77, "en:guide:aa": 77, "en:chap-4": 78, "en:ex:aa-2019-01": 78, "en:prob:aa-2019-01-q1": 78, "en:prob:aa-2019-01-q2": 78, "en:prob:aa-2019-01-q3": 78, "en:prob:aa-2019-01-q4": 78, "en:prob:aa-2019-01-q5": 78, "en:prob:aa-2019-01-q6": 78, "en:prob:aa-2019-01-q7": 78, "en:ex:aa-2019-05": 79, "en:prob:aa-2019-05-q1": 79, "en:prob:aa-2019-05-q2": 79, "en:prob:aa-2019-05-q3": 79, "en:prob:aa-2019-05-q4": 79, "en:prob:aa-2019-05-q5": 79, "en:prob:aa-2019-05-q6": 79, "en:prob:aa-2019-05-q7": 79, "en:ex:aa-2021-01": 80, "en:prob:aa-2021-01-q1": 80, "en:prob:aa-2021-01-q2": 80, "en:prob:aa-2021-01-q3": 80, "en:prob:aa-2021-01-q4": 80, "en:prob:aa-2021-01-q5": 80, "en:prob:aa-2021-01-q6": 80, "en:prob:aa-2021-01-q7": 80, "en:prob:aa-2021-01-q8": 80, "en:ex:aa-2022-01": 81, "en:prob:aa-2022-01-q1": 81, "en:prob:aa-2022-01-q2": 81, "en:prob:aa-2022-01-q3": 81, "en:prob:aa-2022-01-q4": 81, "en:prob:aa-2022-01-q5": 81, "en:prob:aa-2022-01-q6": 81, "en:prob:aa-2022-01-q7": 81, "en:ex:aa-2023-01": 82, "en:prob:aa-2023-01-q1": 82, "en:prob:aa-2023-01-q2": 82, "en:prob:aa-2023-01-q3": 82, "en:prob:aa-2023-01-q4": 82, "en:prob:aa-2023-01-q5": 82, "en:prob:aa-2023-01-q6": 82, "en:ex:aa-2023-05": 83, "en:prob:aa-2023-05-q1": 83, "en:prob:aa-2023-05-q2": 83, "en:prob:aa-2023-05-q3": 83, "en:prob:aa-2023-05-q4": 83, "en:ex:aa-2024-01": 84, "en:prob:aa-2024-01-q1": 84, "en:prob:aa-2024-01-q2": 84, "en:prob:aa-2024-01-q3": 84, "en:prob:aa-2024-01-q4": 84, "en:prob:aa-2024-01-q5": 84, "en:ex:aa-2025-01": 85, "en:prob:aa-2025-01-q1": 85, "en:prob:aa-2025-01-q2": 85, "en:prob:aa-2025-01-q3": 85, "en:prob:aa-2025-01-q4": 85, "en:prob:aa-2025-01-q5": 85, "en:prob:aa-2025-01-q6": 85, "en:ex:aa-2025-05": 86, "en:prob:aa-2025-05-q1": 86, "en:prob:aa-2025-05-q2": 86, "en:prob:aa-2025-05-q3": 86, "en:prob:aa-2025-05-q4": 86, "en:prob:aa-2025-05-q5": 86, "en:ex:aa-2026-01": 87, "en:prob:aa-2026-01-q1": 87, "en:prob:aa-2026-01-q2": 87, "en:prob:aa-2026-01-q3": 87, "en:prob:aa-2026-01-q4": 87};
const reader = $("reader"), toc = [...document.querySelectorAll("#tocBody a")], recent = new Map();
const leafHtmlCache = new Map(), leafInflights = new Map();
function getLeafHtmlSync(k) {
  return SPLIT_BASE ? (leafHtmlCache.get(k) || "") : ($("src" + k)?.textContent || "");
}
async function fetchLeafHtml(k) {
  if (!SPLIT_BASE) return $("src" + k)?.textContent || "";
  if (leafHtmlCache.has(k)) {
    const v = leafHtmlCache.get(k);
    leafHtmlCache.delete(k); leafHtmlCache.set(k, v);
    return v;
  }
  if (leafInflights.has(k)) return leafInflights.get(k);
  const url = SPLIT_BASE + "leaves/src" + k + ".html" + (SPLIT_VER ? ("?v=" + SPLIT_VER) : "");
  const p = fetch(url)
    .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
    .then(html => {
      leafHtmlCache.set(k, html);
      while (leafHtmlCache.size > 6) leafHtmlCache.delete(leafHtmlCache.keys().next().value);
      leafInflights.delete(k);
      return html;
    })
    .catch(err => { leafInflights.delete(k); throw err; });
  leafInflights.set(k, p);
  return p;
}

/* ---------- Per-Problem Bookmarking & Favorites Collection ---------- */
const favSet = new Set();
try {
  const rawFavs = JSON.parse(prefs.getItem("cuhk_favs") || "[]");
  if (Array.isArray(rawFavs)) rawFavs.forEach(id => { if (EXAM_MAP.has(id)) favSet.add(id); });
} catch {}
let curFavSubj = "all", clearFavTimer = 0;

function saveFavs() {
  prefs.setItem("cuhk_favs", JSON.stringify([...favSet]));
}
function syncFavButtons(root) {
  if (!root) return;
  root.querySelectorAll(".fav-btn[data-fav]").forEach(btn => {
    const on = favSet.has(btn.dataset.fav);
    btn.classList.toggle("starred", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
}
function syncFavUI() {
  const n = favSet.size;
  const openBtn = $("favOpenBtn"), badge = $("favBadge");
  if (openBtn) openBtn.classList.toggle("has-favs", n > 0);
  if (badge) { badge.textContent = String(n); badge.hidden = n === 0; }
  const coverFav = $("coverFavBtn");
  if (coverFav) coverFav.classList.toggle("has-favs", n > 0);
  document.querySelectorAll(".fav-count-pill").forEach(el => { el.textContent = String(n); el.hidden = n === 0; });
  for (let root of new Set([...recent.values(), ...reader.children])) syncFavButtons(root);
  if ($("favModal")?.classList.contains("open")) renderFavModal();
}
function toggleFav(id) {
  if (!EXAM_MAP.has(id)) return;
  if (favSet.has(id)) favSet.delete(id); else favSet.add(id);
  saveFavs();
  syncFavUI();
}

/* ---------- Per-Problem Mastered / Collapse Toggle ---------- */
const doneSet = new Set();
try {
  const rawDone = JSON.parse(prefs.getItem("cuhk_done") || "[]");
  if (Array.isArray(rawDone)) rawDone.forEach(id => { if (EXAM_MAP.has(id)) doneSet.add(id); });
} catch {}
function saveDone() {
  prefs.setItem("cuhk_done", JSON.stringify([...doneSet]));
}
function syncDoneCards(root) {
  if (!root) return;
  root.querySelectorAll(".env-exer[data-prob]").forEach(card => {
    const on = doneSet.has(card.dataset.prob);
    card.classList.toggle("is-done", on);
  });
  root.querySelectorAll(".done-btn[data-done]").forEach(btn => {
    const on = doneSet.has(btn.dataset.done);
    btn.classList.toggle("is-done", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
}
function syncDoneUI() {
  for (let root of new Set([...recent.values(), ...reader.children])) syncDoneCards(root);
}
function toggleDone(id) {
  if (!EXAM_MAP.has(id)) return;
  const expanding = doneSet.has(id);
  if (expanding) doneSet.delete(id); else doneSet.add(id);
  saveDone();
  syncDoneUI();
  if (expanding) {
    reader.querySelectorAll(`.env-exer[data-prob="${id}"]`).forEach(card => {
      [card, card.nextElementSibling].forEach(el => {
        if (!el) return;
        el.querySelectorAll("[data-tex]:not([data-rendered])").forEach(x => { queue.add(x); io.unobserve(x); });
      });
    });
    if (queue.size && !pending) pending = requestAnimationFrame(paint);
  }
}
function resetClearArm() {
  clearTimeout(clearFavTimer); clearFavTimer = 0;
  const btn = $("favClearBtn");
  if (btn) btn.classList.remove("armed");
}
function openFav() {
  closeDrawer(); closeSearch(); closeAbout(); $("settingsPop").classList.remove("open");
  resetClearArm();
  $("favModal").classList.add("open");
  renderFavModal();
}
function closeFav() {
  resetClearArm();
  $("favModal")?.classList.remove("open");
}
function setFavSubj(s) {
  curFavSubj = s;
  document.querySelectorAll(".sr-filt[data-fs]").forEach(b => b.classList.toggle("active", b.dataset.fs === s));
  renderFavModal();
}
function clearAllFavs() {
  const btn = $("favClearBtn");
  if (!favSet.size || !btn) return;
  if (!btn.classList.contains("armed")) {
    btn.classList.add("armed");
    clearTimeout(clearFavTimer);
    clearFavTimer = setTimeout(resetClearArm, 3200);
    return;
  }
  resetClearArm();
  favSet.clear();
  saveFavs();
  syncFavUI();
}
function renderFavModal() {
  const list = $("favList"); if (!list) return;
  const isEn = lang === "en";
  const allItems = EXAM_CATALOG.filter(it => favSet.has(it.id));
  const caCount = allItems.filter(it => it.subj === "ca").length;
  const aaCount = allItems.filter(it => it.subj === "aa").length;
  const items = curFavSubj === "all" ? allItems : allItems.filter(it => it.subj === curFavSubj);

  $("favModalCount").textContent = allItems.length ? String(allItems.length) : "";
  $("favModalCount").hidden = allItems.length === 0;
  $("favClearBtn").hidden = allItems.length === 0;
  $("favCntAll").textContent = allItems.length ? " (" + allItems.length + ")" : "";
  $("favCntCa").textContent = caCount ? " (" + caCount + ")" : "";
  $("favCntAa").textContent = aaCount ? " (" + aaCount + ")" : "";

  list.replaceChildren();
  if (!allItems.length) {
    list.innerHTML =
      '<div class="fav-empty">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.65 5.37 5.93.86-4.29 4.18 1.01 5.9L12 17.02l-5.3 2.79 1.01-5.9-4.29-4.18 5.93-.86Z"/></svg>' +
      '<p>' + (isEn ? 'No bookmarked problems yet' : '尚未收藏任何真题') + '</p>' +
      '<small>' + (isEn ? 'Tap the ☆ button on any past exam card or Problem Index row to save it here. Bookmarks are stored locally in your browser.' : '点击任意真题卡片或真题索引行中的 ☆ 即可加入收藏夹, 收藏记录自动保存在本地浏览器.') + '</small>' +
      '<a class="fav-browse-btn" href="' + (isEn ? '#en:guide:ca' : '#guide:ca') + '">' + (isEn ? 'Browse Past Exams →' : '浏览历年真题 →') + '</a>' +
      '</div>';
    return;
  }
  if (!items.length) {
    list.innerHTML = '<div class="fav-empty"><p>' + (isEn ? 'No bookmarked problems in this subject' : '该科目下暂无收藏真题') + '</p></div>';
    return;
  }

  const showGroups = curFavSubj === "all" && caCount > 0 && aaCount > 0;
  let lastSubj = "";
  const frag = document.createDocumentFragment();
  for (let it of items) {
    if (showGroups && it.subj !== lastSubj) {
      lastSubj = it.subj;
      const hdr = document.createElement("div");
      hdr.className = "fav-grp-hdr";
      hdr.textContent = it.subj === "ca"
        ? (isEn ? "Complex Analysis (" + caCount + ")" : "复分析(" + caCount + " 题)")
        : (isEn ? "Abstract Algebra (" + aaCount + ")" : "抽象代数(" + aaCount + " 题)");
      frag.append(hdr);
    }
    const row = document.createElement("div");
    row.className = "fav-item";
    const a = document.createElement("a");
    a.className = "fav-link";
    a.href = (isEn ? "#en:" : "#") + it.id;
    const meta = document.createElement("div");
    meta.className = "fav-link-meta";
    const code = document.createElement("span");
    code.className = "sr-badge";
    code.textContent = it.code;
    meta.append(code);
    const ptsVal = isEn ? it.ptsEn : it.ptsZh;
    if (ptsVal) {
      const pts = document.createElement("span");
      pts.className = "pts-tag";
      pts.textContent = ptsVal;
      meta.append(pts);
    }
    const title = document.createElement("span");
    title.className = "fav-link-title";
    title.innerHTML = isEn ? (it.titleHtmlEn || it.titleEn) : (it.titleHtmlZh || it.titleZh);
    a.append(meta, title);

    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "fav-rm";
    rm.setAttribute("aria-label", isEn ? "Remove bookmark" : "取消收藏");
    rm.title = isEn ? "Remove" : "取消收藏";
    rm.textContent = "✕";
    rm.onclick = () => toggleFav(it.id);

    row.append(a, rm);
    frag.append(row);
  }
  list.append(frag);
  list.querySelectorAll(".katex-i:not([data-rendered])").forEach(renderMathNode);
}
let current = -1, continuous = false;
let proofs = prefs.getItem("proofs") !== "closed";
let solutionsOpen = prefs.getItem("solutions") !== "closed";
let lang = prefs.getItem("handbook-lang") || "zh";
let coverGroup = prefs.getItem("handbook-cover-tab") || "book";
if (coverGroup !== "book" && coverGroup !== "ex") coverGroup = "book";
let tocGroup = "book";
let saved, restore = 0, timer, frame, route = "", visible = [];
try { saved = JSON.parse(prefs.getItem("handbook-position")); } catch {}
history.scrollRestoration = "manual";

function syncCoverView() {
  document.querySelectorAll(".cover-tab").forEach(b => b.classList.toggle("active", b.dataset.c === coverGroup));
  $("coverBookZh").hidden = !(coverGroup === "book" && lang === "zh");
  $("coverBookEn").hidden = !(coverGroup === "book" && lang === "en");
  $("coverExamsZh").hidden = !(coverGroup === "ex" && lang === "zh");
  $("coverExamsEn").hidden = !(coverGroup === "ex" && lang === "en");
}
function switchCoverTab(g) {
  coverGroup = g; prefs.setItem("handbook-cover-tab", g); syncCoverView();
}
function syncTocView() {
  document.querySelectorAll(".toc-tab").forEach(b => b.classList.toggle("active", b.dataset.m === tocGroup));
  $("tocBookZh").hidden = !(tocGroup === "book" && lang === "zh");
  $("tocBookEn").hidden = !(tocGroup === "book" && lang === "en");
  $("tocExamsZh").hidden = !(tocGroup === "ex" && lang === "zh");
  $("tocExamsEn").hidden = !(tocGroup === "ex" && lang === "en");
}
function switchTocTab(g) {
  tocGroup = g; syncTocView();
}

function applyLangUI() {
  document.documentElement.setAttribute("data-lang", lang);
  document.documentElement.setAttribute("lang", lang === "en" ? "en" : "zh-CN");
  document.querySelectorAll("[data-lang-btn]").forEach(b => b.classList.toggle("active", b.dataset.langBtn === lang));
  $("searchInput").placeholder = lang === "en"
    ? "Search theorems, terms, or exam codes (e.g. Blaschke, Sylow, 2025-01 Q3)..."
    : "搜索中英文术语或题号, 如 留数, Blaschke, Sylow, 2025-01 Q3...";
  syncCoverView();
  syncTocView();
  resume();
  if ($("favModal")?.classList.contains("open")) renderFavModal();
  if (current >= 0) updateDock(current);
  else document.title = lang === "en" ? "CUHK Math Ph.D. Qualifying Exam Handbook & Solutions" : "CUHK 数学博士资格考试手册与真题";
}

function pageLang(p) { return (p?.mod === "en" || p?.mod === "ex_en") ? "en" : "zh"; }
function toTwinId(id, targetLang) {
  if (!id) return "";
  const cand = targetLang === "en"
    ? (id.startsWith("en:") ? id : "en:" + id)
    : (id.startsWith("en:") ? id.slice(3) : id);
  return Object.hasOwn(owner, cand) ? cand : "";
}
function captureLangAnchor() {
  if (current < 0) return { home: true, y: window.scrollY };
  const n = activeLeaf();
  if (!n) return null;
  const nRect = n.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (78 - nRect.top) / Math.max(1, nRect.height - innerHeight + 120)));
  const els = [...n.querySelectorAll("[id]")].filter(el => {
    if (!el.id) return false;
    const r = el.getBoundingClientRect();
    return r.height > 0 || r.width > 0 || el.tagName === "SPAN";
  });
  let idx = -1;
  for (let i = 0; i < els.length; i++) {
    if (els[i].getBoundingClientRect().top <= 105) idx = i;
    else break;
  }
  if (idx < 0 && els.length) idx = 0;
  let anchorId = "", nextId = "", topPx = 78, frac = 0;
  if (idx >= 0) {
    const el = els[idx];
    const rA = el.getBoundingClientRect();
    anchorId = el.id;
    topPx = rA.top;
    let nextTop = nRect.bottom;
    for (let j = idx + 1; j < els.length; j++) {
      const rN = els[j].getBoundingClientRect();
      if (rN.top > rA.top + 8) { nextId = els[j].id; nextTop = rN.top; break; }
    }
    const spanH = Math.max(1, nextTop - rA.top);
    frac = Math.max(0, Math.min(1, (78 - rA.top) / spanH));
  }
  return { home: false, anchorId, nextId, topPx, frac, ratio, keepBack: !$("return").hidden };
}
function toggleLang() {
  setLang(lang === "zh" ? "en" : "zh");
}
function setLang(l) {
  if ((l !== "zh" && l !== "en") || l === lang) return;
  const snap = captureLangAnchor();
  lang = l; prefs.setItem("handbook-lang", lang);
  applyLangUI();
  if (snap?.home) {
    window.scrollTo(0, snap.y);
    requestAnimationFrame(() => window.scrollTo(0, snap.y));
    if ($("searchModal").classList.contains("open")) renderSearch($("searchInput").value);
    return;
  }
  const p = pages[current];
  if (p && pageLang(p) !== lang) {
    const twinAnchor = toTwinId(snap?.anchorId, lang);
    const twinNext = toTwinId(snap?.nextId, lang);
    let dest = twinAnchor || p.twin;
    if (!twinAnchor) {
      const rt = toTwinId(route, lang);
      if (rt) dest = rt;
    }
    if (dest) {
      const keepScroll = snap ? { anchorId: twinAnchor, nextId: twinNext, topPx: snap.topPx, frac: snap.frac, ratio: snap.ratio } : null;
      history.replaceState({ ...history.state, pos: null, back: !!snap?.keepBack }, "", "#" + dest);
      navigate(dest, null, !!snap?.keepBack, keepScroll);
    }
  } else if ($("searchModal").classList.contains("open")) {
    renderSearch($("searchInput").value);
  }
}

function resume() {
  let p = pages[saved?.k];
  const el = $("resume");
  const arr = document.createElement("span");
  arr.className = "resume-arrow";
  arr.setAttribute("aria-hidden", "true");
  arr.textContent = "→";
  if (p) {
    if (pageLang(p) !== lang && p.twin && Object.hasOwn(owner, p.twin)) p = pages[owner[p.twin]];
    el.href = "#" + p.id;
    el.replaceChildren(document.createTextNode((lang === "en" ? "Continue " : "继续阅读 ") + p.num), arr);
    el.title = p.title;
  } else {
    el.href = lang === "en" ? "#en:sec-1-1" : "#sec-1-1";
    el.replaceChildren(document.createTextNode(lang === "en" ? "Start Reading" : "开始阅读"), arr);
    el.title = "";
  }
}

function toggleAllProofs(open) {
  proofs = open; prefs.setItem("proofs", open ? "open" : "closed");
  for (let root of new Set([...recent.values(), ...reader.children]))
    root.querySelectorAll("details.proof-block:not(.solution-block)").forEach(d => d.open = open);
  $("btnProofOpen").classList.toggle("active", open); $("btnProofClose").classList.toggle("active", !open);
}
function toggleAllSolutions(open) {
  solutionsOpen = open; prefs.setItem("solutions", open ? "open" : "closed");
  for (let root of new Set([...recent.values(), ...reader.children]))
    root.querySelectorAll("details.solution-block").forEach(d => d.open = open);
  $("btnSolOpen").classList.toggle("active", open); $("btnSolClose").classList.toggle("active", !open);
}
toggleAllProofs(proofs);
toggleAllSolutions(solutionsOpen);

// Resolve just the requested panels from the original offline chapter.
function attachPanels(figure) {
  if (SPLIT_BASE) return;
  const id = figure.dataset.original;
  const source = $("src" + owner[id])?.textContent || "";
  const start = source.indexOf('id="' + id + '"');
  const end = source.indexOf("</figure>", start);
  if (start < 0 || end < 0) return figure.remove();
  const urls = source.slice(start, end).match(/data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+/g) || [];
  for (const img of figure.querySelectorAll("img[data-panel]")) {
    const url = urls[img.dataset.panel];
    if (!url) return figure.remove();
    img.src = url;
  }
}

function neighborIndices(k) {
  const p = pages[k]; if (!p) return [];
  const modIdxs = [];
  for (let i = 0; i < pages.length; i++) if (pages[i].mod === p.mod) modIdxs.push(i);
  const pos = modIdxs.indexOf(k);
  const out = [k];
  if (pos > 0) out.push(modIdxs[pos - 1]);
  if (pos >= 0 && pos + 1 < modIdxs.length) out.push(modIdxs[pos + 1]);
  return out;
}
function pruneRecent(anchorK) {
  const maxRecent = innerWidth <= 700 ? 3 : 4;
  if (recent.size <= maxRecent) return;
  const keep = new Set(neighborIndices(anchorK));
  for (const rk of [...recent.keys()]) {
    if (recent.size <= maxRecent) break;
    if (!keep.has(rk)) recent.delete(rk);
  }
  while (recent.size > maxRecent) recent.delete(recent.keys().next().value);
}
let prefetchTimer = 0;
function prefetchNeighbors(k) {
  clearTimeout(prefetchTimer);
  if (!SPLIT_BASE || k < 0) return;
  prefetchTimer = setTimeout(() => {
    for (const idx of neighborIndices(k)) {
      if (idx !== k && !recent.has(idx) && !leafHtmlCache.has(idx)) {
        fetchLeafHtml(idx).catch(() => {});
      }
    }
  }, 350);
}

function leaf(k) {
  let node = recent.get(k); recent.delete(k);
  if (!node) {
    node = document.createElement("div"); node.className = "leaf"; node.dataset.index = k;
    node.innerHTML = getLeafHtmlSync(k);
    node.querySelectorAll("figure[data-original]").forEach(attachPanels);
    node.querySelectorAll("details.proof-block:not(.solution-block)").forEach(d => d.open = proofs);
    node.querySelectorAll("details.solution-block").forEach(d => d.open = solutionsOpen);
    node.spots = [...node.querySelectorAll("h2,h3,article,p,figure,tr,li,.math-scroll,section,summary")];
    node.formulas = [...node.querySelectorAll("[data-tex]")];
    if (!SPLIT_BASE) {
      node.querySelectorAll("img[data-exsvg]").forEach(img => {
        const b64 = EXAM_SVGS[+img.dataset.exsvg - 1];
        if (b64) img.src = "data:image/svg+xml;base64," + b64;
      });
    }
    syncFavButtons(node);
    syncDoneCards(node);
  }
  recent.set(k, node);
  pruneRecent(k);
  return node;
}

let queue = new Set(), pending = 0;
function paint() {
  pending = 0; let start = performance.now(), batch = [];
  for (let x of queue) {
    queue.delete(x); if (!x.isConnected) continue;
    renderMathNode(x); batch.push(x);
    if (performance.now() - start > 9) break;
  }
  const wide = batch.filter(x => {
    if (!x.classList.contains("katex-i") || x.closest("td,th")) return false;
    const box = x.closest("p,li,div,article,section,summary") || reader;
    return box.clientWidth > 0 && x.getBoundingClientRect().width > box.clientWidth - 6;
  });
  wide.forEach(x => x.classList.add("wide"));
  if (queue.size) pending = requestAnimationFrame(paint);
}
const io = new IntersectionObserver(entries => {
  for (let e of entries) {
    const x = e.target; if (!e.isIntersecting) continue;
    if (!x.dataset.rendered && x.isConnected) queue.add(x);
    io.unobserve(x);
  }
  if (queue.size && !pending) pending = requestAnimationFrame(paint);
}, { rootMargin: "560px 0px" });

function mount(k) {
  io.disconnect(); queue.clear(); cancelAnimationFrame(pending); pending = 0;
  if (k < 0) { visible = []; }
  else if (continuous) {
    const m = pages[k].mod;
    visible = pages.map((p, i) => p.mod === m ? leaf(i) : null).filter(Boolean);
  } else {
    visible = [leaf(k)];
  }
  reader.replaceChildren(...visible);
  for (let node of visible) for (let x of node.formulas) if (!x.dataset.rendered) io.observe(x);
}

function tocFocus() {
  let a = $("tocBody").querySelector(".active");
  if (a && !a.closest("[hidden]")) $("tocBody").scrollTop = a.offsetTop - 150;
}

function updateDock(k) {
  const p = pages[k]; if (!p) return;
  const modPages = pages.map((pg, idx) => ({...pg, idx})).filter(pg => pg.mod === p.mod);
  const posInMod = modPages.findIndex(pg => pg.idx === k);
  const isEn = lang === "en";
  for (let d of [-1, 1]) {
    let a = $(d < 0 ? "prev" : "next"), dest = modPages[posInMod + d];
    a.href = "#" + (dest?.id || "top"); a.title = dest?.title || (isEn ? "Home" : "返回首页");
    const homeLbl = isEn ? "Home" : "首页";
    const unit = isEn ? (d < 0 ? "Prev" : "Next") : (p.mod.startsWith("ex") ? (d < 0 ? "上一份" : "下一份") : (d < 0 ? "上一节" : "下一节"));
    const copy = document.createElement("span"), label = document.createElement("span");
    copy.className = "turn-copy";
    label.className = "turn-label";
    label.textContent = dest ? unit + " " + dest.num : homeLbl;
    const short = document.createElement("span");
    short.className = "turn-number";
    const number = dest?.id.includes("ex:") ? dest.secNum : "";
    short.textContent = dest ? number || dest.num : homeLbl;
    short.classList.toggle("word", short.textContent.length > 4 || !dest);
    copy.append(label, short);
    if (dest && dest.title && dest.title !== dest.num) {
      const title = document.createElement("span");
      title.className = "turn-title";
      title.textContent = dest.title;
      copy.append(title);
    }
    a.replaceChildren(copy);
    a.setAttribute("aria-label", dest ? label.textContent + " " + dest.title : homeLbl);
  }
}

function mark(k) {
  current = k; const p = pages[k];
  const pHead = p ? (p.id.includes("ex:") ? p.num : p.num + " " + p.title) : "";
  $("current").textContent = pHead;
  if (p && pageLang(p) !== lang) {
    lang = pageLang(p); prefs.setItem("handbook-lang", lang); applyLangUI();
  }
  document.title = (pHead ? pHead + " · " : "") + (lang === "en" ? "CUHK Math Handbook & Solutions" : "CUHK 数学博士资格考试手册与真题");
  if (!p) return;
  tocGroup = p.mod.startsWith("ex") ? "ex" : "book";
  syncTocView();
  toc.forEach(a => {
    let id = a.hash.slice(1);
    a.hidden = a.classList.contains("toc-l2") && owner[id] !== k;
    a.classList.toggle("active", id === p.id);
    if (id === p.id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  tocFocus();
  updateDock(k);
}

function activeLeaf() {
  let n = visible[0];
  for (let el of visible) { if (el.getBoundingClientRect().top > 100) break; n = el; }
  return n;
}
function update() {
  frame = 0; if (current < 0) return;
  turnBar.syncEnd();
  let n = activeLeaf(); if (!n) return;
  let k = +n.dataset.index; if (k !== current) mark(k);
  let r = n.getBoundingClientRect(), v = Math.min(100, Math.max(0, Math.round(100 * (78 - r.top) / Math.max(1, r.height - innerHeight + 120))));
  $("progressBar").style.width = v + "%";
  const up = $("up");
  up.style.setProperty("--read", v + "%");
  up.textContent = v + "%";
  up.title = lang === "en" ? "Back to section start" : "回到本节开头";
  up.setAttribute("aria-label", up.title + " · " + pages[k].num + " · " + v + "%");
}
function position() {
  if (current < 0) return null;
  const n = activeLeaf(); if (!n) return null;
  const k = +n.dataset.index; let spot = 0, delta = 0;
  if (n.getBoundingClientRect().top < 52) {
    for (let i = 0; i < n.spots.length; i++) {
      const r = n.spots[i].getBoundingClientRect();
      if (!r.height) continue;
      if (r.top > 95) break;
      spot = i; delta = r.top;
    }
  }
  return { k, spot, delta };
}
function remember() {
  let pos = position(); if (!pos) return;
  pos.hash = location.hash.slice(1);
  saved = pos; prefs.setItem("handbook-position", JSON.stringify(pos));
  if (location.hash.slice(1) === route) history.replaceState({ ...history.state, pos }, "");
}
window.addEventListener("scroll", () => {
  if (current < 0) return;
  if (!frame) frame = requestAnimationFrame(update);
  clearTimeout(timer); timer = setTimeout(remember, 350);
}, { passive: true });
window.addEventListener("pagehide", remember);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  remember();
  if (SPLIT_BASE) {
    index = null;
    const keep = new Set([...visible.map(v => +v.dataset.index), ...neighborIndices(current)]);
    for (const rk of [...recent.keys()]) if (!keep.has(rk)) recent.delete(rk);
    for (const hk of [...leafHtmlCache.keys()]) if (!keep.has(hk)) leafHtmlCache.delete(hk);
  }
});

const turnBar = (() => {
  const bar = $("dock");
  const pinned = matchMedia("(max-width:700px), (pointer:coarse) and (orientation:landscape) and (max-width:960px)");
  let idle, last = 0, active = false, travel = 0, touchY;
  function hide() {
    clearTimeout(idle);
    bar.classList.remove("revealed");
  }
  function show() {
    if (current < 0 || document.querySelector(".drawer-backdrop.open,.search-modal.open,.fav-modal.open,.about-modal.open,.settings-pop.open")) return;
    bar.classList.add("revealed");
    clearTimeout(idle);
    idle = setTimeout(hide, 2400);
  }
  function syncEnd() {
    const end = current >= 0 && !pinned.matches &&
      document.documentElement.scrollHeight - innerHeight - scrollY <= 2;
    bar.classList.toggle("at-end", end);
  }
  function reset() {
    bar.classList.remove("at-end");
    active = false;
    last = Math.max(0,scrollY);
    travel = 0;
    hide();
  }
  function begin(e) {
    if (pinned.matches) return false;
    if (e.target.closest?.(".toc-drawer,.search-modal,.about-modal,.fav-modal,.settings-pop")) return false;
    active = true;
    return true;
  }
  window.addEventListener("scroll", () => {
    const y = Math.min(Math.max(0,scrollY),Math.max(0,document.documentElement.scrollHeight-innerHeight));
    const delta = last - y;
    last = y;
    if (!active || !delta) return;
    if (delta < 0) { travel = 0; hide(); return; }
    travel += delta;
    if (travel >= 7 || !y) show();
  }, {passive:true});
  window.addEventListener("wheel", e => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !begin(e)) return;
    if (e.deltaY < 0 && scrollY <= 0) show();
    if (e.deltaY > 0) hide();
  }, {passive:true});
  window.addEventListener("touchstart", e => {
    touchY = begin(e) && e.touches.length === 1 ? e.touches[0].clientY : null;
  }, {passive:true});
  window.addEventListener("touchmove", e => {
    if (touchY === null || e.touches.length !== 1) return;
    if (scrollY <= 0 && e.touches[0].clientY-touchY > 12) show();
  }, {passive:true});
  window.addEventListener("keydown",e=>{
    if (["ArrowUp","PageUp","Home","ArrowDown","PageDown","End"," "].includes(e.key) && begin(e) &&
        scrollY <= 0 && ["ArrowUp","PageUp","Home"].includes(e.key)) show();
  });
  window.addEventListener("pointerdown",begin);
  function layoutChanged() {
    reset();
    syncEnd();
  }
  window.addEventListener("resize", layoutChanged);
  pinned.addEventListener("change", layoutChanged);
  new ResizeObserver(syncEnd).observe(reader);
  bar.addEventListener("pointermove",e=>{if(e.pointerType==="mouse" && bar.classList.contains("revealed")) show()});
  return {reset, syncEnd};
})();

let navSeq = 0;
async function navigate(id, pos, back = false, keepScroll = null) {
  const mySeq = ++navSeq;
  turnBar.reset();
  let k = pos?.k ?? owner[id] ?? -1;
  if (!pages[k]) k = -1;
  clearTimeout(timer); closeDrawer(); closeSearch(); closeAbout(); closeFav(); $("settingsPop").classList.remove("open");
  route = id; const home = k < 0;
  document.body.classList.toggle("home", home); $("cover").hidden = !home;
  $("return").hidden = !back || home;
  if (home) resume();
  const sameMod = !home && visible.length && pages[+visible[0].dataset.index]?.mod === pages[k].mod;
  const needMount = home || (!continuous && (current !== k || visible.length > 1)) || !visible.length || (continuous && (!sameMod || visible.length <= 1));
  if (!home && needMount && SPLIT_BASE) {
    const needIdx = continuous
      ? pages.map((p, i) => p.mod === pages[k].mod ? i : -1).filter(i => i >= 0)
      : [k];
    const toFetch = needIdx.filter(i => !recent.has(i) && !leafHtmlCache.has(i));
    if (toFetch.length) {
      let loadTimer = setTimeout(() => {
        if (mySeq !== navSeq) return;
        reader.innerHTML = '<div class="leaf-loading">' + (lang === "en" ? "Loading section..." : "正在加载本节内容...") + '</div>';
      }, 140);
      try {
        await Promise.all(toFetch.map(fetchLeafHtml));
      } catch (err) {
        clearTimeout(loadTimer);
        if (mySeq !== navSeq) return;
        reader.innerHTML = '<div class="leaf-loading">' + (lang === "en" ? "Failed to load section." : "本节加载失败, 请检查网络后重试.") + '<br><button type="button" onclick="navigate(location.hash.slice(1), history.state?.pos, false)">' + (lang === "en" ? "Retry" : "重试") + '</button></div>';
        return;
      }
      clearTimeout(loadTimer);
      if (mySeq !== navSeq) return;
    }
  }
  if (needMount) mount(k);
  mark(k);
  if (!keepScroll) $("top").focus({ preventScroll: true });
  let node = visible.find(n => +n.dataset.index === k), target = pos ? node?.spots[pos.spot] : $(id);
  if (target) for (let d = target.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
  if (!pos && pages[k]?.id === id || pos && !pos.spot && !pos.delta) target = node;
  if (!pos && !keepScroll && (id.startsWith("chap-") || id.startsWith("en:chap-"))) { const det = target?.querySelector("details"); if (det) det.open = true; }
  if (back && !keepScroll && target && target !== node) target.animate([{ boxShadow: "0 0 0 3px var(--rust)" }, { boxShadow: "0 0 0 0 transparent" }], { duration: 1450 });
  const baseline = target === node ? parseFloat(getComputedStyle($("top")).paddingTop) : pos ? pos.delta : 78;
  const token = ++restore;
  const align = () => {
    if (token !== restore) return;
    if (home) { scrollTo(0, 0); update(); return; }
    if (keepScroll && node) {
      const aEl = keepScroll.anchorId ? $(keepScroll.anchorId) : null;
      if (aEl && node.contains(aEl)) {
        const rA = aEl.getBoundingClientRect();
        if (keepScroll.topPx >= 0) {
          scrollBy(0, rA.top - keepScroll.topPx);
        } else {
          const nEl = keepScroll.nextId ? $(keepScroll.nextId) : null;
          const nRect = node.getBoundingClientRect();
          const nextTop = (nEl && node.contains(nEl) && nEl.getBoundingClientRect().top > rA.top + 8)
            ? nEl.getBoundingClientRect().top
            : nRect.bottom;
          const spanH = Math.max(1, nextTop - rA.top);
          scrollBy(0, (rA.top + keepScroll.frac * spanH) - 78);
        }
      } else {
        const nRect = node.getBoundingClientRect();
        const maxScroll = Math.max(0, nRect.height - innerHeight + 120);
        scrollBy(0, (nRect.top - 78) + keepScroll.ratio * maxScroll);
      }
      update();
      return;
    }
    if (!target) scrollTo(0, 0);
    else scrollBy(0, target.getBoundingClientRect().top - baseline);
    update();
  };
  align();
  if (!home) {
    for (let ms of [70, 200, 480, 900]) setTimeout(align, ms);
    clearTimeout(timer); timer = setTimeout(remember, 620);
    prefetchNeighbors(k);
  }
}
for (let ev of ["touchstart", "wheel", "pointerdown", "keydown"]) window.addEventListener(ev, () => ++restore, { passive: true });

function jump(id, pos, back = false) {
  remember(); history.pushState({ pos, back }, "", "#" + id); navigate(id, pos, back);
}
document.addEventListener("click", e => {
  let a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  let id = a.hash.slice(1);
  if (a.dataset.topic) {
    const tgt = lang === "zh" ? a.dataset.topic : ("en:" + a.dataset.topic);
    if (Object.hasOwn(owner, tgt)) id = tgt;
  }
  if (id !== "top" && !Object.hasOwn(owner, id)) return;
  e.preventDefault();
  jump(id, a.id === "resume" ? saved : null, current >= 0 && !!a.closest("#reader,#searchResults,#favList"));
});
window.addEventListener("popstate", () => navigate(location.hash.slice(1), history.state?.pos, history.state?.back));
function goTop() { if (current >= 0) jump(pages[current].id); }
function mode(all) {
  if (all === continuous) return;
  let pos = position(); continuous = all;
  $("all").classList.toggle("active", all); $("split").classList.toggle("active", !all);
  if (pos) { let id = pages[pos.k].id; history.replaceState({ pos }, "", "#" + id); navigate(id, pos); }
  else if (all) jump(pages[saved?.k]?.id || (lang === "en" ? "en:sec-1-1" : "sec-1-1"), saved);
}

let index, searchIndexPromise = null;
function normalize(s) { return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
function buildIndex() {
  let original = new Map(SEARCH_DATA.map(it => [it.id, it])), out = [];
  let decoder = document.createElement("textarea");
  for (let k = 0; k < pages.length; k++) {
    const p = pages[k];
    const src = $("src" + k).textContent.replace(/<img\b[^>]*>/g, "");
    let ids = [...src.matchAll(/ id="([^"]+)"/g)];
    ids.forEach((m, i) => {
      const id = m[1], it = original.get(id);
      decoder.innerHTML = src.slice(m.index + m[0].length, ids[i + 1]?.index).replace(/^[^>]*>/, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      const text = decoder.value;
      const title = it?.title || text.slice(0, 72) || p.title;
      const baseLbl = it ? (it.kind + " " + it.num) : p.num;
      out.push({ id, mod: p.mod, title, baseLbl, text, head: normalize(baseLbl + " " + title + " " + (it?.kw || "") + " " + id), body: normalize(text) });
    });
  }
  return out;
}
function loadSplitSearchIndex() {
  if (searchIndexPromise) return searchIndexPromise;
  const url = SPLIT_BASE + "search_index.json" + (SPLIT_VER ? ("?v=" + SPLIT_VER) : "");
  searchIndexPromise = fetch(url)
    .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(rows => {
      index = rows.map(r => ({
        id: r[0], mod: r[1], title: r[2], baseLbl: r[3], text: r[5],
        head: normalize(r[3] + " " + r[2] + " " + r[4] + " " + r[0]),
        body: normalize(r[5])
      }));
      searchIndexPromise = null;
      if ($("searchModal").classList.contains("open")) renderSearch($("searchInput").value);
    })
    .catch(() => { searchIndexPromise = null; });
  return searchIndexPromise;
}
function renderSearch(q) {
  const box = $("searchResults"); box.replaceChildren(); box.scrollTop = 0;
  const terms = normalize(q).trim().split(/\s+/).filter(Boolean);
  const isEn = lang === "en";
  const exMod = isEn ? "ex_en" : "ex_zh";
  const modTag = m => m.startsWith("ex") ? (m === "ex_en" ? "Exam" : "真题") : (m === "en" ? "EN" : "中文");
  const matchMod = m => curSearchMod === "all" ? (m === lang || m === exMod) : (curSearchMod === "book" ? m === lang : m === exMod);
  let hits = pages.filter(p => matchMod(p.mod)).map(p => ({ ...p, baseLbl: p.num }));
  if (terms.length) {
    if (!index) {
      if (SPLIT_BASE) {
        let msg = document.createElement("div"); msg.className = "sr-empty";
        msg.textContent = isEn ? "Loading search index..." : "正在加载全文检索索引...";
        box.append(msg);
        loadSplitSearchIndex();
        return;
      }
      index = buildIndex();
    }
    hits = index
      .filter(x => matchMod(x.mod) && terms.every(t => x.head.includes(t) || x.body.includes(t)))
      .sort((a, b) => Number(terms.every(t => b.head.includes(t))) - Number(terms.every(t => a.head.includes(t))));
    // Fallback across the other language if user types English in ZH mode (or Chinese in EN mode)
    if (!hits.length) {
      const pool = curSearchMod === "ex" ? index.filter(x => x.mod.startsWith("ex"))
        : (curSearchMod === "book" ? index.filter(x => !x.mod.startsWith("ex")) : index);
      hits = pool
        .filter(x => terms.every(t => x.head.includes(t) || x.body.includes(t)))
        .sort((a, b) => Number(terms.every(t => b.head.includes(t))) - Number(terms.every(t => a.head.includes(t))));
    }
  }
  let msg = document.createElement("div"); msg.className = "sr-empty";
  msg.textContent = terms.length
    ? (hits.length ? (isEn ? hits.length + " results" : "找到 " + hits.length + " 个条目") : (isEn ? "No matches found" : "未找到匹配项"))
    : (isEn ? "Type keywords or exam codes to search" : "输入关键词或题号全文检索");
  box.append(msg);
  for (let it of hits.slice(0, 80)) {
    const a = document.createElement("a"); a.className = "sr-item"; a.href = "#" + it.id;
    let tag = document.createElement("span"), name = document.createElement("span");
    tag.className = "sr-badge"; tag.textContent = modTag(it.mod) + " · " + it.baseLbl; name.textContent = it.title;
    const t = terms.find(t => !it.head.includes(t));
    if (t && it.body) { let i = it.body.indexOf(t), sub = document.createElement("small"); sub.textContent = "..." + it.text.slice(Math.max(0, i - 20), i + 54) + "..."; name.append(sub); }
    a.append(tag, name); box.append(a);
  }
}
$("searchInput").addEventListener("keydown", e => {
  if (e.isComposing) return;
  const first = $("searchResults").querySelector("a");
  if (e.key === "Enter") first?.click();
  if (e.key === "ArrowDown") { e.preventDefault(); first?.focus(); }
});
$("searchResults").addEventListener("keydown", e => {
  if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
  e.preventDefault();
  const el = e.key === "ArrowUp" ? e.target.previousElementSibling : e.target.nextElementSibling;
  if (el?.matches("a")) el.focus(); else if (e.key === "ArrowUp") $("searchInput").focus();
});

applyLangUI();
syncFavUI();
syncDoneUI();
const initHash = location.hash.slice(1);
const initPos = history.state?.pos
  || (saved && pages[saved.k] && initHash && (saved.hash === initHash || pages[saved.k].id === initHash) ? saved : null);
navigate(initHash, initPos, false);

(function initLiquidGlassLens() {
  try {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-transparency: reduce)").matches) return;
    if (!window.CSS || !CSS.supports("backdrop-filter", 'url("#glass-lens-ret")')) return;
    if (typeof ResizeObserver === "undefined") return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const bindLens = (el, mapId) => {
      const mapEl = document.getElementById(mapId);
      if (!el || !mapEl) return;
      let lastW = 0, lastH = 0;
      const update = () => {
        const w = Math.round(el.offsetWidth);
        const h = Math.round(el.offsetHeight);
        if (w < 8 || h < 8 || (w === lastW && h === lastH)) return;
        lastW = w; lastH = h;
        canvas.width = w; canvas.height = h;
        const image = ctx.createImageData(w, h);
        const px = image.data;
        const radius = h / 2;
        const edgeWidth = Math.min(10, Math.max(6, Math.round(h * 0.24)));
        for (let y = 0; y < h; y++) {
          const dy = y + 0.5 - radius;
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const cx = Math.max(radius, Math.min(w - radius, x + 0.5));
            const dx = x + 0.5 - cx;
            const dist = Math.hypot(dx, dy) || 1;
            const t = Math.min(1, Math.max(0, (radius - dist) / edgeWidth));
            const bend = -Math.pow(1 - t, 2);
            px[i] = 127.5 * (1 + bend * dx / dist);
            px[i + 1] = 127.5 * (1 + bend * dy / dist);
            px[i + 2] = 128;
            px[i + 3] = 255;
          }
        }
        ctx.putImageData(image, 0, 0);
        mapEl.setAttribute("href", canvas.toDataURL());
        el.classList.add("has-lens");
      };
      new ResizeObserver(update).observe(el);
      update();
    };
    bindLens(document.getElementById("return"), "glass-map-ret");
    bindLens(document.getElementById("resume"), "glass-map-res");
  } catch (e) {}
})();
