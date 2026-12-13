import { Color, ShapeUtils, Vector2, Vector3 } from 'three';

import { binderyHalls, binderyArcades, bookPress, fieldnotesBellSite } from './fieldnotes-bindery-site.mjs';

const palette = Object.fromEntries(Object.entries({
  chalk:'#e4e3d7', ochre:'#ac876c', oak:'#bb996d', end:'#937e62', worn:'#d4bb94',
  iron:'#403c3b', ironEdge:'#71645a', slate:'#394858', slateLight:'#526373', slateGreen:'#44595e',
  slateDark:'#354452', ridge:'#686d6c', stone:'#9b8b77', sand:'#c2ab8c', red:'#474d7c',
  paper:'#efddb0', board:'#435861', indigo:'#728da2', honey:'#c5ac79', ruby:'#bb7586', sage:'#9abdb1',
}).map(([k,v])=>[k,new Color(v).toArray()]));

export function addScriptorium({ timber, windows, pressFrame, handle, shoe }, { quad, box, tri }) {
  const up=[0,1,0], south=[0,0,-1];
  const solid=(buffer,x,y,z,w,h,d,tone)=>box(buffer,x,y,z,w/2,h/2,d/2,palette[tone]);
  function beam(buffer,a,b,width,thickness,tone) {
    const axis=new Vector3().fromArray(b).sub(new Vector3().fromArray(a)).normalize();
    const depth = Math.abs(axis.z)<.9 ? new Vector3(0,0,1) : new Vector3(1,0,0);
    const side=new Vector3().crossVectors(axis,depth).normalize(); depth.crossVectors(side,axis).normalize();
    const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>new Vector3(...p)
      .addScaledVector(side,width*i/2).addScaledVector(depth,thickness*j/2).toArray());
    const start=ring(a), end=ring(b);
    quad(buffer,...start,axis.clone().negate().toArray(),palette[tone]);quad(buffer,...end,axis.toArray(),palette[tone]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4,normal=new Vector3(...start[i]).add(new Vector3(...start[j])).multiplyScalar(.5).sub(new Vector3(...a));
      quad(buffer,start[i],end[i],end[j],start[j],normal.toArray(),palette[tone]);
    }
  }
  function face(buffer,contour,holes,z,direction,tone) {
    const vectors=rows=>rows.map(([x,y])=>new Vector2(x,y));
    const outline=vectors(contour), cuts=holes.map(vectors), points=[...outline,...cuts.flat()];
    const pos=i=>[points[i].x,points[i].y,z];
    for(const [a,b,c] of ShapeUtils.triangulateShape(outline,cuts)) {
      const pa=points[a],pb=points[b],pc=points[c];
      const normal=(pb.x-pa.x)*(pc.y-pa.y)-(pb.y-pa.y)*(pc.x-pa.x);
      const order=normal*direction[2]>=0 ? [a,b,c] : [a,c,b];
      tri(buffer,...order.map(pos),direction,palette[tone]);
    }
  }
  // Laminated birch ribs make a light roof over the still-accessible reading
  // terrace. Each northlight has a pale folded roof, reed glazing and vents.
  function roof({left,right,front,back,eave,stepped}){
    const bays=stepped?3:2, width=(right-left)/bays, rise=stepped?1.65:.91;
    for(let i=0;i<bays;i++){
      const lo=left+i*width,peak=lo+width*.30,hi=lo+width;
      quad(timber,[peak,eave+rise,front],[peak,eave+rise,back],[hi,eave,back],[hi,eave,front],up,palette.chalk);
      quad(windows,[lo,eave,front],[lo,eave,back],[peak,eave+rise,back],[peak,eave+rise,front],up,palette.sage);
      beam(timber,[peak,eave+rise,front-.04],[peak,eave+rise,back+.04],.095,.095,'chalk');
      for(let k=0;k<Math.ceil((back-front)/.16);k++){
        const zz=front+.1+k*.16;
        if(zz<back)beam(timber,[lo,eave,zz],[peak,eave+rise,zz],.020,.022,'chalk');
      }
      for(const [z,n] of [[front,-1],[back,1]]){
        const direction=[0,0,n];
        face(windows,[[lo,eave],[peak,eave+rise],[hi,eave]],[],z+.003*n,direction,'indigo');
        for(let j=0;j<8;j++){
          const x=lo+.04+(width-.08)*j/7;
          const height=x<=peak?(x-lo)/(peak-lo)*rise:(hi-x)/(hi-peak)*rise;
          if(height>.065)solid(timber,x,eave+height/2,z+.03*n,.031,height,.085,'chalk');
        }
        for(const [start,end,h0,h1] of [[lo,peak,eave,eave+rise],[peak,hi,eave+rise,eave]]){
          beam(timber,[start,h0,z],[end,h1,z],.099,.16,'oak');
        }
      }
    }
    beam(timber,[left,eave-.035,front],[right,eave-.035,front],.18,.16,'oak');
  }
  for(const hall of binderyHalls)roof(hall);

  function arcade(posts,z,eave,base){
    const left=posts[0],right=posts.at(-1),bays=posts.length-1;
    const head=eave-.15;
    for(let n=0;n<=bays;n++){
      const x=posts[n];
      solid(timber,x,base+.105,z,.28,.21,.28,'stone');
      solid(timber,x,(head+base+.21)/2,z,.18,head-base-.21,.20,'oak');
      for(const s of [-1,1])if(n+s>=0&&n+s<=bays){
        const a=[x+s*.04,head-.37,z],b=[x+s*.18,head-.18,z],c=[x+s*.38,head-.05,z];
        beam(timber,a,b,.118,.156,'end');beam(timber,b,c,.125,.156,'end');
      }
      solid(timber,x,head-.115,z,.245,.16,.235,'worn');
    }
    solid(timber,(left+right)/2,head,z,right-left+.22,.22,.225,'oak');
  }
  for(const {posts,z,eave,base} of binderyArcades)arcade(posts,z,eave,base);
  solid(timber,1.18,.026,.755,2.08,.038,2.28,'stone');
  for(let i=0;i<7;i++)solid(timber,.245+i*.306,.041,.755,.299,.007,2.24,i%3?'stone':'sand');
  // The hanging shop cloth marks the open bindery bay. Its gold folded-leaf
  // device is sewn into the rippled face, on its own rail above the arcade.
  const clothX=-4.5, clothZ=-.60;
  beam(timber,[clothX-.34,2.86,clothZ],[clothX+.34,2.86,clothZ],.037,.037,'iron');
  const clothPoint=(u,v,forward=0)=>[clothX+(u-.5)*.52,
    1.91+v*.94+.09*Math.abs(2*u-1)*(1-v),clothZ-.025-.028*Math.sin(u*Math.PI*4)-forward];
  for(let n=0;n<12;n++){
    const a=n/12,b=(n+1)/12;
    for(const [bottom,top,tone] of [[0,.09,'red'],[.09,.12,'honey'],[.12,.9,'red'],[.9,.93,'honey'],[.93,1,'red']])
      quad(timber,clothPoint(a,bottom),clothPoint(b,bottom),clothPoint(b,top),clothPoint(a,top),south,palette[tone]);
    for(const v of [.39,.58]){
      const folded=u=>v+Math.abs(u-.5)*.39;
      quad(timber,clothPoint(a,folded(a),.004),clothPoint(b,folded(b),.004),
        clothPoint(b,folded(b)+.038,.004),clothPoint(a,folded(a)+.038,.004),south,palette.honey);
    }
  }
  // Lanterns drop from the tie beam. Both use the existing leaded-light draw.
  for(const lx of [-4.04,-.29]){
    const lz=-.48;
    beam(timber,[lx,2.68,lz],[lx,3.02,lz],.022,.022,'iron');
    solid(timber,lx,2.65,lz,.20,.055,.17,'iron');
    solid(windows,lx,2.525,lz,.134,.212,.12,'honey');
    solid(timber,lx,2.405,lz,.16,.042,.15,'iron');
    for(const sx of [-1,1])for(const sz of [-1,1])
      beam(timber,[lx+sx*.071,2.40,lz+sz*.067],[lx+sx*.086,2.63,lz+sz*.074],.014,.014,'iron');
  }
  // Deep roof timbers shade the open reading bays. Their shoulders are
  // overhead and leave the original entire west door and sightlines open.
  for(let n=0;n<5;n++){
    const zz=-.40+n*1.12;
    solid(timber,-2.45,2.89,zz,5.23,.18,.13,'end');
    for(const sx of [-1,1]){
      const xx=-2.45+sx*2.50;
      beam(timber,[xx,2.36,zz],[xx-sx*.29,2.79,zz],.092,.134,'worn');
    }
  }
  // The printer hangs fresh sheets by their top corners, with the free lower
  // edges curling away from the drying rail instead of a floating wall print.
  beam(timber,[.44,2.00,1.78],[2.08,2.00,1.78],.038,.038,'iron');
  for(let n=0;n<3;n++){
    const cx=.66+n*.49,y=1.97,half=.187;
    const a=[cx-half,y,1.772],b=[cx+half,y,1.772],c=[cx+half,1.51,1.73],d=[cx-half,1.50,1.735];
    quad(timber,a,b,c,d,south,palette.paper);
    quad(timber,[cx-half,1.50,1.735],[cx+half,1.51,1.73],[cx+half,1.48,1.712],[cx-half,1.475,1.71],south,palette.ochre);
    for(const sx of [-1,1])solid(timber,cx+sx*.135,1.98,1.752,.026,.064,.037,'end');
    const plate=(u,v)=>[cx+u,1.515+v*.44,1.721+v*.042];
    quad(timber,plate(-.14,.33),plate(0,.16),plate(0,.44),plate(-.14,.69),south,palette.indigo);
    quad(timber,plate(0,.16),plate(.14,.34),plate(.14,.68),plate(0,.44),south,palette.indigo);
    if(n>0){
      const origin=plate(.082,.78), radius=.039;
      for(let f=0;f<14;f++){
        const pt=j=>[origin[0]+radius*Math.cos(j*Math.PI/7),origin[1]+radius*Math.sin(j*Math.PI/7),origin[2]-.003];
        tri(timber,[origin[0],origin[1],origin[2]-.003],pt(f+1),pt(f),south,palette.red);
      }
    }
    if(n===2)for(const u of [-.14,.14])
      quad(timber,plate(u-.011,.76),plate(u+.011,.76),plate(u+.011,.79),plate(u-.011,.79),south,palette.iron);

  }
  // Fan extraction at the glue bench draws through a galvanized louver on
  // the rear northlight rather than cutting into the visitor-facing glazing.
  solid(timber,-3.81,3.82,3.58,.48,1.13,.51,'slateLight');
  for(let i=0;i<5;i++)solid(timber,-3.81,4.12+i*.06,3.58,.52,.026,.56,'chalk');
  // The audible navigation bell survives the campus conversion.
  const {x:tx,z:tz}=fieldnotesBellSite;
  function towerRing(y,radX,radZ,n=8) {
    return Array.from({length:n},(_,i)=>{const a=(i+.5)*Math.PI*2/n;return [tx+radX*Math.cos(a),y,tz+radZ*Math.sin(a)];});
  }
  function towerSkin(buffer,rows,tones){
    for(let j=1;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
      const n=(i+1)%rows[j].length,a=rows[j-1][i],b=rows[j-1][n];
      const direction=[(a[0]+b[0])/2-tx,rows[j][i][0]===a[0]?0:.5,(a[2]+b[2])/2-tz];
      quad(buffer,a,b,rows[j][n],rows[j][i],direction,palette[tones[(i+j)%tones.length]]);
    }
  }
  solid(timber,tx,1.82,tz,2.75,1.68,2.22,'stone');
  solid(timber,tx,2.69,tz,2.91,.18,2.39,'sand');
  solid(timber,tx,4.97,tz,2.18,4.45,1.79,'chalk');
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=tx+sx*1.075,zz=tz+sz*.88;
    solid(timber,x,5.00,zz,.21,4.55,.21,'oak');
    beam(timber,[x,3.2,zz],[x-sx*.89,4.39,zz],.14,.13,'end');
    beam(timber,[x,6.78,zz],[x-sx*.93,5.14,zz],.145,.14,'oak');
  }
  solid(timber,tx,4.72,tz,2.23,.17,1.86,'end');
  towerSkin(timber,[towerRing(7.12,1.66,1.36),towerRing(7.85,1.18,1.12)],['slate','slateGreen','slateDark']);
  towerSkin(timber,[towerRing(7.84,1.18,1.12),towerRing(8.06,1.18,1.12)],['end']);
  const lower=towerRing(8.00,1.05,1.01),upper=towerRing(10.83,1.05,1.01);
  for(let i=0;i<lower.length;i++){
    const n=(i+1)%lower.length;
    beam(timber,lower[i],upper[i],.16,.16,'oak');
    const high=upper[i],mid=[(high[0]+upper[n][0])/2,10.78,(high[2]+upper[n][2])/2];
    beam(timber,[high[0],10.36,high[2]],mid,.095,.10,'end');
  }
  const bell = [[8.61,.72],[8.70,.74],[8.82,.63],[9.02,.50],[9.54,.42],[9.76,.28],[9.82,.15]];
  towerSkin(timber,bell.map(([y,r])=>towerRing(y,r,r,12)),['ochre','worn','ochre']);
  beam(timber,[tx,8.45,tz],[tx,10.25,tz],.095,.095,'iron');
  beam(timber,[tx-.95,10.12,tz],[tx+.95,10.12,tz],.24,.19,'end');
  // A ribbed translucent crown maintains the fog bell above its old
  // concrete plinth while doubling as the campus daylight beacon.
  solid(timber,tx,10.89,tz,2.92,.17,2.67,'chalk');
  solid(windows,tx,11.44,tz,2.39,.95,2.15,'sage');
  for(let i=0;i<16;i++){
    const dx=-1.18+i*.157;
    for(const side of [-1,1])solid(timber,tx+dx,11.47,tz+side*1.104,.039,1.06,.078,'chalk');
  }
  solid(timber,tx,12.04,tz,2.75,.12,2.48,'chalk');
  // A screened amber watch light faces the approach beneath the bell chamber.
  solid(timber,tx,6.16,tz-.925,.79,1.22,.1,'oak');
  solid(windows,tx,6.16,tz-.986,.64,1.05,.035,'honey');
  for(const dx of [-.19,0,.19])solid(timber,tx+dx,6.16,tz-1.012,.027,1.05,.035,'iron');
  solid(timber,tx,6.1,tz-1.012,.66,.032,.035,'iron');

  const { x, z, floor, handle:height, bar }=bookPress;
  function turned(buffer,profile,sides,tone,point) {
    const rings=profile.map(([along,r])=>Array.from({length:sides},(_,i)=>{
      const a=i*Math.PI*2/sides;return point(along,r*Math.cos(a),r*Math.sin(a));
    }));
    for(let j=1;j<rings.length;j++)for(let i=0;i<sides;i++){
      const k=(i+1)%sides,p=rings[j-1][i],q=rings[j-1][k];
      const mid=point((profile[j][0]+profile[j-1][0])/2,0,0);
      const outward=p.map((v,axis)=>(v+q[axis]+rings[j][k][axis]+rings[j][i][axis])/4-mid[axis]);
      quad(buffer,p,q,rings[j][k],rings[j][i],outward,palette[tone]);
    }
  }
  const yRotor=(y,dx,dz)=>[x+dx,y,z+dz];
  for(const sx of [-.30,.30]){
    const cx=x+sx;
    const corner=.018,w=.061,d=.097;
    const section=[[-w+corner,-d],[w-corner,-d],[w,-d+corner],[w,d-corner],
      [w-corner,d],[-w+corner,d],[-w,d-corner],[-w,-d+corner]];
    for(let i=0;i<section.length;i++){
      const k=(i+1)%8,[ax,az]=section[i],[bx,bz]=section[k];
      quad(pressFrame,[cx+ax,floor+.095,z+az],[cx+bx,floor+.095,z+bz],
        [cx+bx,1.17,z+bz],[cx+ax,1.17,z+az],[ax+bx,0,az+bz],palette[i%2?'worn':'end']);
    }
    solid(pressFrame,cx,floor+.055,z,.168,.11,.51,'oak');
    solid(pressFrame,cx,1.13,z+.15,.085,.075,.12,'worn');
    for(const py of [.69,1.14])
      turned(pressFrame,[[0,.021],[.022,.022],[.028,.017],[.03,0]],8,'worn',
        (a,dx,dy)=>[cx+dx,py+dy,z-.124-a]);
  }
  solid(pressFrame,x,.69,z,.70,.11,.48,'oak');
  solid(pressFrame,x,.773,z,.54,.055,.39,'worn');
  solid(pressFrame,x,.817,z,.385,.034,.26,'board');
  for(let n=0;n<5;n++)solid(pressFrame,x+.0015*Math.sin(n),.84+n*.0085,z,.365-n*.0007,.0082,.25,n%2?'paper':'sand');
  solid(pressFrame,x,.885,z,.39,.017,.26,'red');
  // The crosshead is built around its bore; the lever remains above the
  // bronze nut throughout the turn. Two starts follow the 91 mm/rev lead.
  for(const side of [-1,1]){
    solid(pressFrame,x+side*.229,1.135,z,.282,.14,.25,'oak');
    solid(pressFrame,x,1.135,z+side*.103,.176,.14,.044,'oak');
  }
  const flange = [1.188,1.216];
  turned(pressFrame,[[flange[0],.083],[flange[1],.080],[flange[1],.059]],12,'ochre',yRotor);
  turned(handle,[[.981,.047],[1.309,.047],[1.324,.042],[1.333,0]],14,'iron',yRotor);
  const startY=.987,screwHeight=.297,lead=.024*Math.PI*2/1.65;
  for(const phase of [0,Math.PI]){
    const threadPoint=(i,r,dy)=>{
      const along=screwHeight*i/52,theta=phase-along*Math.PI*2/lead;
      return [x+r*Math.sin(theta),startY+along+dy,z+r*Math.cos(theta)];
    };
    for(let i=0;i<52;i++){
      const direction=threadPoint(i+.5,1,0);direction[0]-=x;direction[1]=.33;direction[2]-=z;
      quad(handle,threadPoint(i,.046,-.0065),threadPoint(i+1,.046,-.0065),
        threadPoint(i+1,.057,.0005),threadPoint(i,.057,.0005),direction,palette.iron);
      quad(handle,threadPoint(i,.057,.0005),threadPoint(i+1,.057,.0005),
        threadPoint(i+1,.046,.008),threadPoint(i,.046,.008),direction,palette.ironEdge);
    }
  }
  turned(handle,[[-bar-.026,0],[-bar-.023,.022],[-bar,.03],[-bar+.035,.025],[-bar+.051,.014],
    [bar-.051,.014],[bar-.035,.025],[bar,.03],[bar+.023,.022],[bar+.026,0]],12,'worn',
    (along,dx,dy)=>[x+dx,height+dy,z+along]);
  solid(shoe,x,.948,z,.53,.058,.38,'oak');
  turned(shoe,[[.975,.074],[.985,.073],[.994,.061],[1.004,.047]],12,'iron',yRotor);
}
