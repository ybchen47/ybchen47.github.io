/**
 * 双人参数化骨骼姿态解算器 (`src/rig/pose.js`)
 *
 * 已全面适配新版精细 SVG 绘本风角色建模 (`svg.html`)：
 * - 脚底接地原点保持局部 `(0, 0)`，向上为负，无缝兼容全片 18 幕场景的站位、车窗、餐桌与落地窗坐标；
 * - 比例全面升级为 `svg.html` 灵动温暖的手绘水彩绘本比例（约 5.0–5.3 头身，大眼表情与发丝高光在 1080p 下极富神韵）：
 *   - 十五（180cm）：发顶高 ≈ 374px，头半径 33.5px，肩宽 74px，肩高 -252px，胯高 -158px；
 *   - 辣条（175cm）：发顶高 ≈ 346px（延续 `svg.html` 温暖登对身高差），头半径 31px，肩宽 56px，肩高 -238px，胯高 -172px；
 * - 包含发丝 4 节点风动波浪曲线、衣摆/百褶裙摆动态摇曳与自然眨眼节律。
 */

import { smoothstep } from '../beat/timeline.js';

export const RIG_METRICS = {
  // 精确对齐新版 svg.html 绘本风发顶像素高度 (349px @ scale=1 => 180cm, 339px @ scale=1 => 175cm)
  shiwu: {
    totalH: 349,
    headR: 33.0,
    headH: 76,
    neckY: -268,
    shoulderY: -250,
    shoulderW: 74,
    waistW: 60,
    hipY: -158,
    hipW: 62,
    upperArm: 52,
    foreArm: 50,
    thigh: 76,
    calf: 74,
  },
  latiao: {
    totalH: 339,
    headR: 30.8,
    headH: 71,
    neckY: -260,
    shoulderY: -244,
    shoulderW: 56,
    waistW: 44,
    hipY: -176,
    hipW: 48,
    upperArm: 46,
    foreArm: 45,
    thigh: 86,
    calf: 82,
  },
};

function limbEndpoint(ox, oy, len1, ang1, len2, ang2) {
  const mx = ox + Math.sin(ang1) * len1;
  const my = oy + Math.cos(ang1) * len1;
  const ex = mx + Math.sin(ang2) * len2;
  const ey = my + Math.cos(ang2) * len2;
  return { ox, oy, mx, my, ex, ey };
}

/**
 * 解算单人骨骼关节坐标与发丝/衣摆动态
 *
 * @param {'latiao'|'shiwu'} who
 * @param {object} opts
 * @param {string} [opts.action='stand']
 *   支持：'stand' | 'walk' | 'sit_window' | 'selfie' | 'cheer' | 'wave' |
 *         'run_kite' | 'kiss' | 'embrace' | 'walk_phone' | 'cozy_bed'
 */
export function solveCharacterPose(who = 'latiao', {
  action = 'stand',
  t = 0,
  facing = 1,
  wind = 0.35,
  lean = 0,
  reach = 0,
  travelling = false,
  phaseOffset = 0,
  lookUp = 0,
  glance = 0,
} = {}) {
  const m = RIG_METRICS[who] || RIG_METRICS.latiao;
  const dir = facing === 0 ? 1 : Math.sign(facing);
  const isFront = facing === 0;
  const breath = Math.sin(t * 2.0 + phaseOffset) * 1.8;

  let bodyBounce = 0;
  let torsoTilt = lean;
  let headTilt = isFront ? Math.sin(t * 1.8 + phaseOffset) * 0.025 : 0;
  let headTurn = isFront ? 0 : dir * 0.36; // 0 = 正面, ±0.36 = 三分之四侧颜, ±0.88 = 纯侧颜

  // 腿部角度（相对于垂直向下，正向朝前 dir）
  let thighL = isFront ? -0.03 : -0.04 * dir;
  let calfL = isFront ? 0.01 : 0.03 * dir;
  let thighR = isFront ? (who === 'latiao' ? 0.09 : 0.04) : 0.05 * dir;
  let calfR = isFront ? (who === 'latiao' ? -0.14 : 0.01) : 0.01 * dir;

  // 手臂角度（相对于垂直向下）
  let uArmL = isFront ? -0.09 : -0.11 * dir;
  let fArmL = isFront ? -0.04 : 0.06 * dir;
  let uArmR = isFront ? (who === 'latiao' ? 0.16 : 0.14) : 0.12 * dir;
  let fArmR = isFront ? (who === 'latiao' ? 0.12 : -0.12) : 0.16 * dir;

  // 正面定妆时还原 svg.html 招牌动作：辣条挥手微笑，十五自然插兜
  if (isFront && action === 'stand') {
    if (who === 'latiao') {
      uArmL = -1.42;
      fArmL = -2.72 + Math.sin(t * 2.6) * 0.16;
      uArmR = 0.12;
      fArmR = 0.05;
    } else {
      uArmL = -0.08;
      fArmL = -0.02;
      uArmR = 0.28;
      fArmR = -0.22; // 右手微弯插兜姿态
    }
  } else if (action === 'walk') {
    const cyc = t * 4.4 + phaseOffset;
    const s = Math.sin(cyc);
    torsoTilt += 0.04 * dir;
    uArmL = -s * 0.25 * dir;
    fArmL = uArmL + 0.18 * dir;
    uArmR = s * 0.25 * dir;
    fArmR = uArmR + 0.2 * dir;
  } else if (action === 'walk_phone') {
    // 悉尼冬日彩蛋：缓步低头看手机，快碰面瞬间由 glance(0->1->0) 驱动略微抬头粗略瞥一眼对方，随即立刻继续低头走
    const cyc = t * 3.4 + phaseOffset;
    const s = Math.sin(cyc);
    const g = Math.max(0, Math.min(1, glance));
    torsoTilt += (0.05 - 0.02 * g) * dir;
    headTilt = (0.20 - 0.25 * g) * dir;
    headTurn = dir * (0.60 - 0.08 * g);
    if (dir >= 0) {
      uArmL = -s * 0.14 * dir;
      fArmL = uArmL + 0.1 * dir;
      uArmR = (0.36 - 0.06 * g) * dir;
      fArmR = (1.24 - 0.14 * g) * dir;
    } else {
      uArmR = -s * 0.14 * dir;
      fArmR = uArmR + 0.1 * dir;
      uArmL = (0.36 - 0.06 * g) * dir;
      fArmL = (1.24 - 0.14 * g) * dir;
    }
  } else if (action === 'run_kite') {
    const cyc = t * 7.0 + phaseOffset;
    const s = Math.sin(cyc);
    torsoTilt += 0.13 * dir;
    headTilt = -0.14 * dir;
    headTurn = dir * 0.5;
    uArmL = -s * 0.38 * dir;
    fArmL = uArmL + 0.32 * dir;
    uArmR = (who==='shiwu'?-.32*s:.78)*dir;
    fArmR = who==='shiwu'?uArmR+.83*dir:1.32*dir;
  } else if (action === 'wave') {
    // 还原 svg.html 优雅曲肘招手姿态（前臂灵动轻摆）
    headTilt = -0.05 * dir;
    headTurn = dir * 0.38;
    uArmR = 1.38 * dir;
    fArmR = (2.68 + Math.sin(t * 5.8) * 0.22) * dir;
    uArmL = -0.12 * dir;
    fArmL = 0.06 * dir;
  } else if (action === 'selfie') {
    headTilt = who === 'latiao' ? -0.07 : 0.05;
    headTurn = dir * 0.22;
    if(who==='latiao'){
      uArmL=-.25; fArmL=2.97;
      uArmR=.25; fArmR=-2.97;
    } else {uArmR=.12; fArmR=-.1;}
  } else if (action === 'cheer') {
    const jump = Math.max(0, Math.sin(t * 5.0 + phaseOffset));
    bodyBounce = -jump * 14;
    headTilt = -0.1 * dir;
    uArmL = -2.05 * dir;
    fArmL = -2.42 * dir;
    uArmR = 2.15 * dir;
    fArmR = 2.48 * dir;
    thighL = -0.12 * dir;
    calfL = -0.22 * dir;
    thighR = 0.16 * dir;
    calfR = -0.16 * dir;
  } else if (action === 'sit_window' || action === 'tea') {
    bodyBounce = 62;
    headTurn=.69*dir;
    thighL = 1.02 * dir;
    calfL = -.18 * dir;
    thighR = .88 * dir;
    calfR = -.07 * dir;
    uArmL = .08 * dir;
    fArmL = .65 * dir;
    uArmR = .18 * dir;
    fArmR = .85 * dir;
  } else if (action==='reach') {
    torsoTilt=dir*.04;headTilt=dir*(who==='latiao'?-.1:.08);
    headTurn=.84*dir;
  } else if (action === 'kiss') {
    // 红石咀落日初吻（纯侧颜相对）：男主轻揽女主腰际，女主曲肘轻贴男主胸前，绝不穿出对方后背
    headTurn = dir * 0.92;
    if (who === 'shiwu') {
      torsoTilt = 0.08 * dir;
      headTilt = 0.16 * dir;
      uArmR = 0.32 * dir;
      fArmR = 0.68 * dir;
      uArmL = 0.24 * dir;
      fArmL = 0.58 * dir;
    } else {
      torsoTilt = 0.07 * dir;
      headTilt = -0.16 * dir;
      bodyBounce = -4.0;
      uArmR = 0.16 * dir;
      fArmR = 2.5 * dir;
      uArmL = 0.1 * dir;
      fArmL = 2.42 * dir;
    }
  } else if (action === 'embrace') {
    // 蛇口望海翼全景落地窗前额头轻靠相拥
    headTurn = dir * 0.88;
    if (who === 'shiwu') {
      torsoTilt = 0.08 * dir;
      headTilt = 0.14 * dir;
      uArmR = 0.28 * dir;
      fArmR = 0.64 * dir;
      uArmL = 0.22 * dir;
      fArmL = 0.54 * dir;
    } else {
      torsoTilt = 0.07 * dir;
      headTilt = -0.13 * dir;
      uArmR = 0.14 * dir;
      fArmR = 2.52 * dir;
      uArmL = 0.1 * dir;
      fArmL = 2.44 * dir;
    }
  } else if (action === 'cozy_bed') {
    bodyBounce = 68;
    headTurn = dir * 0.28;
    uArmR = 0.36 * dir;
    fArmR = 1.3 * dir;
    uArmL = 0.26 * dir;
    fArmL = 1.15 * dir;
  }

  // 支撑腿始终踩在基线上，摆动腿在经过支撑脚时屈膝离地。
  if (action==='walk' || action==='walk_phone' || action==='run_kite' || (travelling && action==='wave')) {
    const run = action==='run_kite';
    const stride = t*(run ? 7 : action==='walk' ? 4.4 : 3.4) + phaseOffset;
    const sweep = Math.sin(stride), lift = Math.cos(stride);
    const angle = run ? .30 : action==='wave'?.13:.21;
    const knee = run ? .56 : .37;
    const swingL = Math.max(0,lift)**2, swingR = Math.max(0,-lift)**2;
    thighL = dir*(angle*sweep + .13*swingL);
    thighR = dir*(-angle*sweep + .13*swingR);
    calfL = thighL - dir*knee*swingL;
    calfR = thighR - dir*knee*swingR;
    bodyBounce = (m.thigh+m.calf)*(1-Math.cos(angle*sweep));
    if(run)bodyBounce-=5*lift*lift;
    headTilt += .019*Math.sin(2*stride+.4)*dir;
    if(action==='walk') headTurn=dir*(.42+.06*Math.sin(t*1.45+phaseOffset));
  }
  if (lookUp) {
    headTilt -= 0.15 * dir * lookUp;
  }
  const hipX = 0;
  const hipY = m.hipY + bodyBounce;
  const torsoLen = m.hipY - m.shoulderY;
  const shoulderX = hipX + Math.sin(torsoTilt) * torsoLen;
  const shoulderY = hipY - Math.cos(torsoTilt) * torsoLen + breath * 0.65;
  const neckX = shoulderX + Math.sin(torsoTilt) * 14;
  const neckY = shoulderY - 14;
  const headX = neckX + Math.sin(torsoTilt + headTilt) * (m.headH * 0.44);
  const headY = neckY - Math.cos(torsoTilt + headTilt) * (m.headH * 0.44);

  const hipSpread = isFront ? m.hipW * 0.26 : 5 * dir;
  const shoulderSpread = isFront ? m.shoulderW * .42 : action==='selfie' ? 12 : 8;

  const leftLeg = limbEndpoint(hipX - hipSpread, hipY, m.thigh, thighL, m.calf, calfL);
  const rightLeg = limbEndpoint(hipX + hipSpread, hipY, m.thigh, thighR, m.calf, calfR);
  const leftArm = limbEndpoint(shoulderX - shoulderSpread, shoulderY + 6, m.upperArm, uArmL, m.foreArm, fArmL);
  const rightArm = limbEndpoint(shoulderX + shoulderSpread, shoulderY + 6, m.upperArm, uArmR, m.foreArm, fArmR);

  if(travelling){
    if(action==='wave')Object.assign(leftArm,limbEndpoint(shoulderX-8,shoulderY+6,m.upperArm,uArmR,m.foreArm,fArmR));
    rightArm.mx=shoulderX+26;rightArm.my=shoulderY+43;
    rightArm.ex=52;rightArm.ey=-163;
  }
  if(action==='reach'){
    const arm=dir>0?rightArm:leftArm;
    arm.ex=dir*reach;arm.ey=-169+2*Math.sin(t*1.8);
    const dx=arm.ex-arm.ox,dy=arm.ey-arm.oy,len=Math.hypot(dx,dy);
    const along=(m.upperArm**2-m.foreArm**2+len**2)/(2*len);
    const bend=Math.sqrt(Math.max(0,m.upperArm**2-along**2));
    arm.mx=arm.ox+(along*dx-dir*dy*bend)/len;
    arm.my=arm.oy+(along*dy+dir*dx*bend)/len;
  }
  if(action==='tea'){
    const arm=dir>0?rightArm:leftArm;
    const lift=(.5+.5*Math.sin(t*1.79+phaseOffset*4))**2;
    arm.mx=shoulderX+dir*13;arm.my=shoulderY+48;
    arm.ex=shoulderX+dir*(54-lift*12);arm.ey=shoulderY+42-25*lift;
  }
  if(action==='selfie' && who==='latiao'){
    for(const [arm,side] of [[leftArm,-1],[rightArm,1]]){
      arm.mx=shoulderX+side*26;arm.my=shoulderY+36;
      arm.ex=shoulderX+side*13;arm.ey=shoulderY+16;
    }
  }
  // 辣条微卷深栗长发 4 节点柔美风动偏移
  const hairWave = [0, 1, 2, 3].map((node) => {
    const amp = (2.8 + node * 3.8) * (0.35 + wind);
    return Math.sin(t * 2.5 - node * 0.8 + phaseOffset) * amp - dir * wind * node * 3.8;
  });

  // 百褶裙与风衣大衣下摆动态摇曳
  const hemSway = Math.sin(t * 2.4 + phaseOffset + 0.6) * (3.5 + wind * 8) - dir * wind * 5;

  // 表情模式（根据动作自动展现开心露齿笑、温柔微笑或闭眼倾听）
  const isUpbeat = action === 'wave' || action === 'cheer' || action === 'selfie' || action === 'run_kite' || lookUp > 0.35 || (isFront && who === 'latiao');
  const isLaugh = action === 'cheer' || action === 'selfie';

  return {
    who,
    metrics: m,
    facing,
    dir,
    isFront,
    action,
    torsoTilt,
    headTilt,
    headTurn,
    hip: { x: hipX, y: hipY },
    shoulder: { x: shoulderX, y: shoulderY },
    neck: { x: neckX, y: neckY },
    head: { x: headX, y: headY },
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    hairWave,
    hemSway,
    isUpbeat,
    isLaugh,
    gazeX: action==='selfie' ? 0 : headTurn*1.9 + .6*Math.sin(.8*t+phaseOffset),
    gazeY: lookUp
      ? -1.65 * lookUp
      : action === 'run_kite'
        ? -1.3
        : action === 'walk_phone'
          ? 1.7 - 1.9 * Math.max(0, Math.min(1, glance))
          : 0.25 * Math.sin(t * 1.8),
    eyeBlink: smoothstep(.022,.108,Math.abs(((t+phaseOffset*.7)%(who==='latiao'?4.12:4.67))-3.79)),
  };
}
