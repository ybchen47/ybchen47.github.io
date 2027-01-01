// Bounds shared by all mall LODs and both road builders, in map metres.
// The navigation graph and the decks of bridges remain intact.
export const forecourt = [-191.1, -141.9, 31, 62];
export const avenue = [-141.9, 84, 30.7, 56.7];

// Subtract a rectangle from a convex strip, stair or end cap. Emit each
// exterior strip once and carry only the remaining interior to the next cut.
function subtract(poly, rect, emit) {
  const [left, right, top, bottom] = rect;
  let minX=Infinity, maxX=-Infinity, minZ=Infinity, maxZ=-Infinity;
  for (const [x,z] of poly) {
    minX=Math.min(minX,x); maxX=Math.max(maxX,x);
    minZ=Math.min(minZ,z); maxZ=Math.max(maxZ,z);
  }
  if (maxX<=left || minX>=right || maxZ<=top || minZ>=bottom) return emit(poly);
  if (minX>=left && maxX<=right && minZ>=top && maxZ<=bottom) return;
  for (let i=0; i<4 && poly.length>=3; i++) {
    const axis = i>>1, sign = i%2 ? -1 : 1;
    const inside=[], outside=[];
    let a=poly.at(-1), da=(a[axis]-rect[i])*sign;
    for (const b of poly) {
      const db=(b[axis]-rect[i])*sign;
      if (da*db<0) {
        const t=da/(da-db);
        const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        p[axis]=rect[i];
        inside.push(p);
        outside.push(p);
      }
      if (db>=0) inside.push(b);
      if (db<=0) outside.push(b);
      a=b; da=db;
    }
    if (outside.length>=3) emit(outside);
    poly=inside;
  }
}

export function outsideMall(emit) {
  const trim = poly => subtract(poly, avenue, emit);
  return poly => subtract(poly, forecourt, trim);
}
