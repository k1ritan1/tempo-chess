import assert from 'node:assert/strict';
import {arrowPath} from '../js/visual/overlay.js';
for(const [dx,dy] of [[0,-100],[0,-200],[0,100],[100,0],[-700,0],[100,200],[-100,200],[300,-300]]){
 for(const side of [-1,1])for(const width of [6,12,26]){
  const a=400+dx,b=400+dy;
  const shape=arrowPath(400,400,a,b,width,side);
  const [x,y,cx,cy,kx,ky,nx,ny,lx,ly,tipX,tipY,rx,ry,mx,my,qx,qy]=shape.match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/g).map(Number);
  const near=n=>assert.ok(Math.abs(n)<1e-7);
  assert.deepEqual([tipX,tipY],[a,b]);
  near((lx+rx)/2-(nx+mx)/2);
  near((ly+ry)/2-(ny+my)/2);
  near((tipX-(lx+rx)/2)*dy-(tipY-(ly+ry)/2)*dx);
  near((nx-kx)*dy-(ny-ky)*dx);
  near((mx-qx)*dy-(my-qy)*dx);
  near(Math.hypot(nx-mx,ny-my)-width);
 }
}
console.log('48 arrow geometries OK');
