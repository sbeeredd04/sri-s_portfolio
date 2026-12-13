// These coordinates are metres on the inset ceramic plate in the east portal.
// The needle uses actual rigid-body yaw, including while a visitor holds the table.
export const junctionIndicatorFunctions = `
uniform float uJunctionYaw;
uniform float uJunctionDrive;
float junctionStroke(vec2 p,vec2 a,vec2 b,float radius) {
  vec2 d=b-a;
  float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);
  float distanceToLine=length(p-a-d*t);
  return 1.-smoothstep(radius,radius+max(fwidth(distanceToLine),.004),distanceToLine);
}
vec3 junctionDiagram(vec2 p) {
  vec2 hub=vec2(0.,-.025);
  vec2 v=p-hub;
  float radius=length(v);
  float aa=max(fwidth(radius),.006);
  float ring=1.-smoothstep(.012,.012+aa,abs(radius-.286));
  float idleTrace=max(
    junctionStroke(p,vec2(-.475,-.020),vec2(-.29,-.020),.012),
    junctionStroke(p,vec2(.290,-.020),vec2(.475,-.020),.012));
  float south=max(junctionStroke(p,vec2(-.91,.064),vec2(-.64,.064),.028),
    junctionStroke(p,vec2(-.64,.064),vec2(-.475,-.020),.028));
  float east=max(junctionStroke(p,vec2(.475,-.020),vec2(.64,.064),.028),
    junctionStroke(p,vec2(.64,.064),vec2(.89,.064),.028));
  vec2 axis=vec2(sin(uJunctionYaw),cos(uJunctionYaw));
  float needle=junctionStroke(p,hub-axis*.23,hub+axis*.23,.028);
  float center=1.-smoothstep(.053,.053+aa,radius);
  float left=1.-step(.012,uJunctionYaw);
  float right=step(1.5588,uJunctionYaw);
  float held=1.-step(-.5,uJunctionDrive);
  float status=max(junctionStroke(p,vec2(-.045,-.44),vec2(-.045,-.346),.016),
    junctionStroke(p,vec2(.045,-.44),vec2(.045,-.346),.016));
  float locks=max(junctionStroke(p,vec2(-.93,-.115),vec2(-.61,-.115),.023)*left,
    junctionStroke(p,vec2(.60,-.115),vec2(.92,-.115),.023)*right);
  vec3 trace=vec3(.30,.43,.44)*(ring*.69+idleTrace+south*.38+east*.38);
  vec3 aligned=vec3(.27,.94,.88)*(south*left+east*right+locks);
  vec3 mechanical=mix(vec3(.75,.90,.76),vec3(1.,.55,.16),max(held,.67*step(.5,uJunctionDrive)));
  return trace+aligned+mechanical*max(needle,center)+vec3(.99,.52,.16)*status*held;
}`;
