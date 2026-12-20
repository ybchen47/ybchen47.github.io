/**
 * 【阶段 1 专属定妆台】辣条 & 十五 四季穿搭、175/180cm 身高标尺与跨画风剪影定妆应用
 */

import { ensureLocalFontsLoaded, FONTS } from '../kit/typography.js';
import { stampPaperShader } from '../kit/shaders.js';
import { bake2DLayer } from '../kit/cache.js';
import { couple, timelineLabels } from '../data/subtitles.js';
import { drawCharacter, drawCouple } from '../rig/couple.js';

const CARDS = [
  {
    season: 'midsummer',
    date: timelineLabels.s01_shinkansen,
    tag: '东京盛夏 · 轻盈短衫与半裙',
    interaction: 'walk_together',
    style: 'illustration',
  },
  {
    season: 'midsummer_hz',
    date: timelineLabels.s06_botanical,
    tag: '杭州江南 · 水彩浅杏长裙',
    interaction: 'stand_together',
    style: 'watercolor',
  },
  {
    season: 'early_spring',
    date: timelineLabels.s08_centralAxis,
    tag: '北京初春 · 长风衣与燕麦夹克',
    interaction: 'walk_together',
    style: 'illustration',
  },
  {
    season: 'early_summer',
    date: timelineLabels.s12_chaohuKiss,
    tag: '红石咀落日 · 橘子海逆光初吻',
    interaction: 'sunset_kiss',
    style: 'sunset_impasto',
    darkBg: true,
  },
  {
    season: 'cozy_indoor',
    date: timelineLabels.s13_suzhouTyphoon,
    tag: '苏州落地窗 · 温暖居家休闲服',
    interaction: 'stand_together',
    style: 'illustration',
    latiaoProp: 'warm_mug',
    shiwuProp: 'warm_mug',
  },
  {
    season: 'late_summer_shekou',
    date: timelineLabels.s16_shekou2026,
    tag: '蛇口望海翼 · 蓝调落地窗相拥',
    interaction: 'window_embrace',
    style: 'sunset_impasto',
    darkBg: true,
  },
  {
    season: 'sydney_winter',
    date: timelineLabels.s17_sydney2023,
    tag: '悉尼南半球冬日 · 毛呢大衣围巾',
    interaction: 'sydney_pass',
    style: 'watercolor',
  },
];

async function bootCharacterSheet() {
  await ensureLocalFontsLoaded();
  const canvas = document.getElementById('sheet-canvas');
  const ctx = canvas.getContext('2d');

  let activeStyleOverride = 'auto';
  let wind = 0.42;
  let playing = true;
  let simT = 1.25;
  let lastNow = performance.now();

  const paperBg = bake2DLayer(1920, 1080, (g) => {
    stampPaperShader(g, 1920, 1080, {
      baseColor: '#f8f2e7',
      tintColor: '#ede2cf',
      mode: 'watercolor',
      seed: 202608,
      grainStrength: 0.72,
      vignette: 0.2,
    });
  });

  function renderSheet(t) {
    ctx.drawImage(paperBg, 0, 0);

    // 顶部标题栏
    ctx.fillStyle = '#26211e';
    ctx.font = `700 34px ${FONTS.serifSC}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `《致${couple.girlfriendName}：穿过世界的每一扇窗》 · 角色定妆与四季着装设定表`,
      64,
      54
    );

    ctx.fillStyle = '#6b5e54';
    ctx.font = `400 17px ${FONTS.mono}`;
    ctx.fillText(
      '辣条   175 cm     深栗色微卷长发    /    十五   180 cm     黑色碎发与银灰方框眼镜',
      64,
      90
    );

    // 左侧主定妆区：180cm vs 175cm 精确等比身高标尺对照台
    const stageX = 60;
    const stageY = 122;
    const stageW = 500;
    const stageH = 900;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 252, 246, 0.76)';
    ctx.strokeStyle = 'rgba(110, 92, 78, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(stageX, stageY, stageW, stageH, 16);
    ctx.fill();
    ctx.stroke();

    const groundY = stageY + 770;
    // 精确对齐新版 svg.html 绘本风发顶像素高度 (349px @ scale=1 => 180cm, 339px @ scale=1 => 175cm)
    const pxPerCm = (349 * 1.82) / 180;

    // 身高标尺参考线
    for (const cm of [0, 50, 100, 150, 175, 180]) {
      const ly = groundY - cm * pxPerCm;
      const isHighlight = cm === 175 || cm === 180;
      ctx.strokeStyle = isHighlight ? 'rgba(186, 88, 76, 0.55)' : 'rgba(120, 108, 96, 0.18)';
      ctx.lineWidth = isHighlight ? 1.5 : 1;
      ctx.setLineDash(isHighlight ? [6, 4] : []);
      ctx.beginPath();
      ctx.moveTo(stageX + 26, ly);
      ctx.lineTo(stageX + stageW - 24, ly);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = isHighlight ? '#9e3e34' : '#7d7065';
      ctx.font = `${isHighlight ? 700 : 400} 13px ${FONTS.mono}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${cm}cm`, stageX + 30, ly - 8);
    }

    const mainStyle = activeStyleOverride === 'auto' ? 'illustration' : activeStyleOverride;
    if (mainStyle === 'sunset_impasto' || mainStyle === 'amber_ghost') {
      const g = ctx.createLinearGradient(0, stageY, 0, groundY + 40);
      g.addColorStop(0, '#2d243b');
      g.addColorStop(0.65, '#9d4a38');
      g.addColorStop(1, '#e89b5a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(stageX + 14, stageY + 46, stageW - 28, stageH - 135, 12);
      ctx.fill();
    }

    // 正面并肩身高差与神韵主立绘（还原 svg.html 左辣条招手 + 右十五插兜招牌合影站位，scale = 1.82）
    drawCharacter(ctx, 'latiao', {
      x: stageX + 188,
      y: groundY,
      scale: 1.82,
      season: 'early_summer',
      style: mainStyle,
      action: 'stand',
      facing: 0,
      t,
      wind,
      phaseOffset: 0.9,
    });
    drawCharacter(ctx, 'shiwu', {
      x: stageX + 332,
      y: groundY,
      scale: 1.82,
      season: 'early_summer',
      style: mainStyle,
      action: 'stand',
      facing: 0,
      t,
      wind,
    });

    ctx.fillStyle = '#3a312c';
    ctx.font = `700 20px ${FONTS.serifSC}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${couple.girlfriendName} (175cm)`, stageX + 188, stageY + 822);
    ctx.fillText(`${couple.boyfriendName} (180cm)`, stageX + 332, stageY + 822);

    ctx.fillStyle = '#6f6258';
    ctx.font = `400 14px ${FONTS.serifSC}`;
    ctx.fillText('初夏日常装', stageX + stageW / 2, stageY + 862);
    ctx.restore();

    // 右侧 7 张四季着装与高光姿态卡片网格 (上 4 下 3)
    const gridX = 592;
    const gridY = 122;
    const cols = 4;
    const cardW = 302;
    const cardH = 436;
    const gapX = 20;
    const gapY = 28;

    CARDS.forEach((card, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const rowOffset = row === 1 ? (cardW + gapX) * 0.5 : 0;
      const cx = gridX + col * (cardW + gapX) + rowOffset;
      const cy = gridY + row * (cardH + gapY);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 14);
      const useStyle = activeStyleOverride === 'auto' ? card.style : activeStyleOverride;
      const isDark = card.darkBg || useStyle === 'sunset_impasto' || useStyle === 'amber_ghost';

      if (isDark) {
        const bg = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
        if (card.season === 'late_summer_shekou') {
          bg.addColorStop(0, '#16243b');
          bg.addColorStop(0.65, '#2b476b');
          bg.addColorStop(1, '#d99962');
        } else {
          bg.addColorStop(0, '#44263a');
          bg.addColorStop(0.55, '#c95c3c');
          bg.addColorStop(1, '#f7b267');
        }
        ctx.fillStyle = bg;
      } else {
        ctx.fillStyle = 'rgba(255, 252, 246, 0.82)';
      }
      ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(255, 214, 153, 0.42)' : 'rgba(110, 92, 78, 0.24)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 年月小标
      ctx.fillStyle = isDark ? '#ffe8c2' : '#7b6a5d';
      ctx.font = `400 14px ${FONTS.mono}`;
      ctx.textAlign = 'right';
      ctx.fillText(card.date, cx + cardW - 18, cy + 28);

      const footY = cy + 362;
      if (card.interaction === 'sydney_pass') {
        // 悉尼擦肩：两人低头看手机迎面走过
        drawCharacter(ctx, 'shiwu', {
          x: cx + cardW * 0.36,
          y: footY,
          scale: 0.82,
          season: card.season,
          style: useStyle,
          action: 'walk_phone',
          facing: 1,
          t,
          wind,
          prop: 'phone_glow',
        });
        drawCharacter(ctx, 'latiao', {
          x: cx + cardW * 0.66,
          y: footY,
          scale: 0.82,
          season: card.season,
          style: useStyle,
          action: 'walk_phone',
          facing: -1,
          t,
          wind,
          prop: 'phone_glow',
          phaseOffset: 1.4,
        });
      } else {
        if (card.interaction === 'sunset_kiss') {
          // 落日光轮烘托逆光剪影与银框眼镜高光
          ctx.fillStyle = 'rgba(255, 236, 179, 0.34)';
          ctx.beginPath();
          ctx.arc(cx + cardW * 0.5, cy + 175, 76, 0, Math.PI * 2);
          ctx.fill();
        }
        drawCouple(ctx, {
          x: cx + cardW * 0.5,
          y: footY,
          scale: 0.84,
          spacing: 84,
          season: card.season,
          style: useStyle,
          interaction: card.interaction,
          t,
          wind,
          facing: 1,
          latiaoProp: card.latiaoProp || null,
          shiwuProp: card.shiwuProp || null,
        });
      }

      // 卡片说明文字
      ctx.fillStyle = isDark ? '#fff3dc' : '#2f2723';
      ctx.font = `700 16px ${FONTS.serifSC}`;
      ctx.textAlign = 'center';
      ctx.fillText(card.tag, cx + cardW / 2, cy + cardH - 30);

      ctx.restore();
    });
  }

  // 供 Puppeteer 无头截图直接调用
  window.__renderSheetAt = (tVal = 1.6) => {
    simT = tVal;
    renderSheet(simT);
    return true;
  };
  window.__sheetReady = true;

  // 绑定交互控件
  document.querySelectorAll('[data-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-style]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeStyleOverride = btn.dataset.style;
      renderSheet(simT);
    });
  });

  const windSlider = document.getElementById('wind-range');
  if (windSlider) {
    windSlider.addEventListener('input', (e) => {
      wind = Number(e.target.value);
      renderSheet(simT);
    });
  }

  const toggleBtn = document.getElementById('toggle-anim');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      playing = !playing;
      toggleBtn.textContent = playing ? '暂停动态风效' : '恢复动态风效';
    });
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    if (playing) {
      simT += dt;
      renderSheet(simT);
    }
    requestAnimationFrame(tick);
  }

  renderSheet(simT);
  requestAnimationFrame(tick);
}

bootCharacterSheet();
