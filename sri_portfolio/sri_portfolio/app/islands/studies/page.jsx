import GuideFocus from "../GuideFocus";
import Image from "next/image";
import catalog from "../../lib/world-improvement-sketchbook.json";
import {islandVisits,guideAddress} from "../../lib/island-art-guide.mjs";
import {studyAddress,studyWorldLink} from "../../lib/improvement-guide.mjs";
import "../../styles/portfolio.css";
import "../guide.css";

export const metadata={title:"Residents & workshop studies · Sri’s Field Station"};
const names={character:"Residents",wardrobe:"Clothing",assembly:"Workshop equipment",activity:"Street life",texture:"Material studies",interface:"Construction details",edition:"Editions"};
export default async function Studies({searchParams}) {
  const params=await searchParams;
  const district=typeof params.island==="string" && Object.hasOwn(catalog,params.island)?params.island:"home";
  const query=typeof params.q==="string"?params.q:"";
  const items=catalog[district];
  const current=items.find(item=>String(item.number)===params.plate)||items[0];
  const link=studyWorldLink(district,current.number,query);
  const url=(number,small=false)=>"/station-library/studies/"+district+"/"+String(number).padStart(2,"0")+(small?"-small":"")+".webp";
  return <main className="portfolio island-guide"><GuideFocus/>
    <header className="portfolio-header"><a href="/" className="portfolio-signature" aria-label="Sri’s portfolio">sri.</a>
      <nav aria-label="Portfolio"><a href={guideAddress(district,1,query)}>Island sketchbook</a><a href="/story">Read the story</a></nav></header>
    <h1>Residents &amp; workshop studies</h1>
    <nav className="guide-districts" aria-label="Choose a district">{Object.keys(islandVisits).filter(d=>catalog[d]).map(d=><a key={d} href={studyAddress(d,1,query)} aria-current={d===district?"page":undefined}>{islandVisits[d].name}</a>)}</nav>
    <section className="guide-spread" aria-labelledby="study-name">
      <figure id="guide-art"><Image src={url(current.number)} alt={current.title} width={1200} height={800} priority sizes="(max-width: 750px) 94vw, 750px"/><figcaption>{names[current.kind]} · {current.number} / {items.length}</figcaption></figure>
      <div className="guide-margin"><h2 id="study-name">{current.title}</h2><p>{islandVisits[district].name}</p>
        {link && <a className="portfolio-button" id="guide-model" href={link}>{current.kind==="character"?"Meet in the simulation":current.kind==="activity"?"Visit the setting":"See it at work"} ↗</a>}
      </div>
    </section>
    <nav className="guide-plates" aria-label="Studies">{Object.entries(names).map(([kind,label])=>{
      const rows=items.filter(item=>item.kind===kind);if(!rows.length)return null;
      return <section key={kind}><h2>{label}</h2><ul>{rows.map(item=><li key={item.number}>
        <a href={studyAddress(district,item.number,query)+"#guide-art"} aria-current={item===current?"true":undefined}>
          <img src={url(item.number,true)} loading="lazy" alt="" width="240" height="160"/><span>{item.title}</span></a>
      </li>)}</ul></section>;})}</nav>
  </main>;
}
