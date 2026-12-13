import GuideFocus from "./GuideFocus";
import { designModelHref, plateModelHref } from "../lib/island-model-visit.mjs";
import {studyAddress} from "../lib/improvement-guide.mjs";
import { modernArtFile, modernIslandArt } from "../lib/modern-island-art.mjs";
import Image from "next/image";
import library from "../../asset-src/authored/district-library/subjects.json";
import { islandVisits, artKinds, guideAddress, guideVisitHref } from "../lib/island-art-guide.mjs";
import "../styles/portfolio.css";
import "./guide.css";

export const metadata = { title: "Island sketchbook · Sri’s Field Station" };

function plates(district) {
  const pack = library[district];
  const entries = pack.themeTitle ? [{kind:"theme", title:pack.themeTitle}] : [];
  for (const [kind, subjects] of Object.entries(pack)) {
    if (Array.isArray(subjects)) entries.push(...subjects.map(title => ({kind, title})));
  }
  const design = modernIslandArt[district];
  return entries.map((item, i) => {
    const number = i + 1;
    const original = "/station-library/" + district + "/" + String(number).padStart(2,"0");
    const building = design?.assets.find(([id]) => id === `original-${district}-${String(number).padStart(2,"0")}`);
    const revision = building || (item.kind === "theme" && design ? [district,design.theme] : null);
    const file = district === "foundry" && number === 8 ? "/station-library/foundry/calibration-hall" : original;
    return {...item, number, file, title:revision?.[1] || item.title, revision:revision && modernArtFile(revision[0])};
  });
}
export default async function IslandGuide({searchParams}) {
  const params = await searchParams;
  const district = typeof params.island === "string" && Object.hasOwn(islandVisits, params.island) ? params.island : "home";
  const query = typeof params.q === "string" ? params.q : "";
  const all = plates(district);
  const selected = all.find(item => String(item.number) === params.plate) || all[0];
  const hallPlate = district === "foundry" && selected.number === 8;
  const visit = islandVisits[district];
  const design = modernIslandArt[district];
  const model = plateModelHref(district,selected.number,query);
  const shelf = Object.keys(artKinds).filter(kind => all.some(item => item.kind === kind));
  const back = new URLSearchParams({preview:"map"});
  if (query) back.set("q",query);
  return <main className="portfolio island-guide"><GuideFocus/>
    <header className="portfolio-header">
      <a className="portfolio-signature" href="/" aria-label="Sri’s portfolio">sri.</a>
      <nav aria-label="Portfolio"><a href={"/?" + back + "#station-guide-link"}>Back to portfolio</a><a href="/story">Read the story</a></nav>
    </header>
    <h1>Island sketchbook</h1>
    <p><a href={studyAddress(district,1,query)}>Residents &amp; workshop studies ↗</a></p>
    <nav className="guide-districts" aria-label="Choose a district">
      {Object.entries(islandVisits).map(([id,item]) => <a key={id} href={guideAddress(id,1,query)} aria-current={id === district ? "page" : undefined}>{item.name}</a>)}
    </nav>
    <section className="guide-spread" aria-labelledby="guide-place">
      <figure id="guide-art"><Image src={selected.revision || selected.file+".webp"} alt={selected.title} width={1320} height={880} priority sizes="(max-width: 750px) 94vw, (max-width: 1100px) 64vw, 780px" />
        <figcaption>{selected.revision ? "Higgsfield design reference" : artKinds[selected.kind]} · {selected.number} / {all.length}</figcaption></figure>
      <div className="guide-margin"><h2 id="guide-place">{visit.name}</h2><p>{visit.note}</p>
        {!hallPlate && <a id="guide-visit" className="portfolio-button" href={guideVisitHref(district,selected.number,query)}>{visit.action} ↗</a>}
        <h3>{selected.title}</h3>
        {selected.revision && <p><a href={selected.file+".webp"}>Earlier {selected.kind === "theme" ? "district" : "building"} study ↗</a></p>}
        {model && <a id="guide-model" className={hallPlate?"portfolio-button":undefined} href={model}>Inspect in the playable world ↗</a>}
        {hallPlate && <p><a href="/station-library/foundry/08.webp">Original construction sheet ↗</a></p>}
        {selected.kind === "material" && <p className="guide-material-note">Tileable surface study for the world’s materials.</p>}
      </div>
    </section>
    {design && <section className="guide-designs" aria-labelledby="design-studies">
      <h2 id="design-studies">Design references</h2>
      <ul>{[[district,design.theme], ...design.assets].map(([id,title]) => {
        const visitModel=designModelHref(district,id,query);
        return <li key={id}><a href={modernArtFile(id)}>
          <Image src={modernArtFile(id)} alt="" width={600} height={400} sizes={id === district ? "(max-width: 650px) 94vw, 32vw" : "(max-width: 650px) 44vw, 32vw"} />
          {title} <span aria-hidden="true">↗</span>
        </a>{visitModel && <a className="guide-design-visit" href={visitModel} aria-label={`Visit ${title} in the world`}>Visit in the world <span aria-hidden="true">→</span></a>}</li>})}</ul>
    </section>}
    <nav className="guide-plates" aria-label="Production studies">
      {shelf.map(kind=><section key={kind}><h2>{artKinds[kind]}</h2><ul>
        {all.filter(item=>item.kind===kind).map(item=><li key={item.number}>
          <a href={guideAddress(district,item.number,query)+"#guide-art"} aria-current={item.number===selected.number ? "true" : undefined}>
            {item.revision ? <Image src={item.revision} width={250} height={167} sizes="180px" alt=""/> : <img src={item.file+"-small.webp"} width="250" height="170" loading="lazy" alt=""/>}<span>{item.title}</span>
          </a></li>)}</ul></section>)}
    </nav>
  </main>;
}
