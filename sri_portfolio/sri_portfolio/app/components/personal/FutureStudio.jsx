"use client";
import { Suspense, useEffect, useMemo } from "react";
import { DoubleSide, MeshStandardMaterial } from "three";
import { Sign, StreetLamp } from "./StreetFurniture";
import { Box, Rod } from "./ScenePrimitives";
import { AlbumPages } from "./FieldAlbum";
import BinderyPress from "./BinderyPress";
import FieldnotesLounge from "./FieldnotesLounge";
import { useRoomTexture } from "./RoomMaterials";
import { useFinish } from "./Finishes";
import FieldnotesWallChart from "./FieldnotesWallChart";
import FieldnotesLetterpress from "./FieldnotesLetterpress";
import BookstallProof from "./BookstallProof";
import { bookstallArticle } from "../../lib/fieldnotes.mjs";
import FieldnotesQuarter from "./FieldnotesQuarter";
import {applyTriplanar} from "../../lib/triplanar.mjs";
import {useWorkshopMap} from "./WorkshopStock";
import WorkingShoreShop from "./WorkingShoreShop";
import OrbitCoast, {DistantWetRoom} from "./OrbitCoast";
import FieldnotesCoast from "./FieldnotesCoast";
import {
  fieldnotesLamp,
  fieldnotesDeskLamp,
  fieldnotesSignPoses,
} from "../../lib/fieldnotes-layout.mjs";
import {
  buildFieldnotesGeometry,
  disposeFieldnotes,
} from "../../lib/fieldnotes-geometry.mjs";

// Limewashed plaster walls and laid pavers; plain materials until maps load.
function GardenMasonry({ built }) {
  const plaster = useFinish("plaster", "#d6cab4", {
    scale: 0.7,
    strength: 0.22,
  });
  const shellWash = useWorkshopMap("press-shell-walk");
  const pavers = useMemo(() => {
    const material = new MeshStandardMaterial({ color: "#c3beb1", roughness: .91 });
    return shellWash ? applyTriplanar(material, {albedo:shellWash, scale:.9, strength:.82, mode:"detail",meanLuminance:.48}) : material;
  }, [shellWash]);
  useEffect(() => () => pavers.dispose(), [pavers]);
  return (
    <>
      <mesh geometry={built.paving} material={pavers} receiveShadow />
      <mesh
        geometry={built.terraces}
        material={pavers}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={built.stone}
        material={plaster}
        castShadow
        receiveShadow
      />
    </>
  );
}
export default function FutureStudio({
  detailed,
  atFieldnotes, album, proofRolled, onWindProof,
  atPaperMill,paperRaised,onPaperMillVisit,onLiftPaper,
  panorama = false, overview = false,
  night,
  animate,
  onStopSelect,
  stop,
  onContentOpen,
  onHover,
  onCue,
}) {
  const wood = useRoomTexture("walnut");
  const stone = useRoomTexture("stone", 3);
  const charred = useRoomTexture("charred", 2);
  const built = useMemo(() => buildFieldnotesGeometry(), []);
  const materials = useMemo(
    () => ({
      stone: new MeshStandardMaterial({
        color: "#b9aa91",
        bumpMap: stone,
        bumpScale: 0.0008,
        roughness: 0.94,
      }),
      paving: new MeshStandardMaterial({
        color: "#8b8172",
        bumpMap: stone,
        bumpScale: 0.0008,
        roughness: 0.95,
      }),
      timber: new MeshStandardMaterial({
        color: "#ac8055",
        map: wood,
        roughness: 0.78,
      }),
      charcoal: new MeshStandardMaterial({
        color: "#393a35",
        map: charred,
        roughness: 0.82,
      }),
      copper: new MeshStandardMaterial({
        color: "#7e9b90",
        roughness: 0.42,
        metalness: 0.72,
      }),
      foldedPaper: new MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }),
      ivory: new MeshStandardMaterial({ color: "#f4f0e6", roughness: 0.9 }),
      glass: new MeshStandardMaterial({
        color: "#c3dfd6",
        roughness: 0.16,
        metalness: 0.18,
        transparent: true,
        opacity: 0.085,
        depthWrite: false,
        side: DoubleSide,
      }),
      garden: new MeshStandardMaterial({
        color: "#ffffff",
        roughness: 0.92,
        vertexColors: true,
      }),
    }),
    [wood, stone, charred],
  );
  useEffect(() => () => disposeFieldnotes(built), [built]);
  useEffect(
    () => () => {
      for (const material of Object.values(materials)) material.dispose();
    },
    [materials],
  );
  const signs = fieldnotesSignPoses();
  function open(destination, content) {
    return (event) => {
      event.stopPropagation();
      if (event.delta > 4) return;
      onCue?.("open");
      if (stop === destination) onContentOpen(content);
      else onStopSelect(destination);
    };
  }
  function shell(geometry, material, name) {
    return (
      <mesh name={name} geometry={geometry} material={material} castShadow receiveShadow />
    );
  }
  return (
    <group>
      <Suspense
        fallback={
          <>
            {shell(built.paving, materials.paving)}
            {shell(built.terraces, materials.paving)}
            {shell(built.stone, materials.stone)}
          </>
        }
      >
        <GardenMasonry built={built} />
      </Suspense>
      <Suspense fallback={null}>
        {overview ? <OrbitCoast district="future" night={night}/> : <FieldnotesCoast night={night} panorama={panorama} />}
      </Suspense>
      {!overview && !atFieldnotes && <Suspense fallback={null}><DistantWetRoom night={night}/></Suspense>}
      {atFieldnotes && bookstallArticle && <BookstallProof active={stop === "broadside"} rolled={proofRolled}
        animate={animate} night={night} timber={wood} onSelect={() => onStopSelect("broadside")} onWind={onWindProof} onHover={onHover}/>}
      {atFieldnotes && <Suspense fallback={null}><WorkingShoreShop kind="paper" active={atPaperMill} operated={paperRaised} animate={animate} night={night} onVisit={onPaperMillVisit} onOperate={onLiftPaper}/></Suspense>}
      <FieldnotesQuarter
        detailed={detailed}
        night={night}
        animate={animate}
        onOpenWriting={() => {
          onCue?.("open");
          if (stop === "writing" || stop === "newsstand") onContentOpen("writing");
          else onStopSelect("newsstand");
        }}
      />
      {shell(built.timber, materials.foldedPaper, "Fieldnotes_StudioAndBell")}
      <mesh geometry={built.guildWindows}>
        <meshBasicMaterial vertexColors color={night ? "#e8ddba" : "#e5eeee"} />
      </mesh>
      {detailed && <group onClick={(event) => {
        event.stopPropagation();
        if(event.delta<=4) onStopSelect?.(stop === "book-press" ? "binding" : "book-press");
      }} onPointerMove={event => { event.stopPropagation(); onHover?.(stop === "book-press" ? "Open the binding folio" : "Watch the bookbinder",event); }}
        onPointerOut={event => onHover?.("",event)}>
        <BinderyPress built={built} material={materials.foldedPaper} animate={animate} />
      </group>}
      {shell(built.interiorWood, materials.foldedPaper)}
      {shell(built.books, materials.garden)}
      {detailed && <FieldnotesWallChart onSelect={onStopSelect} />}
      <mesh
        geometry={built.glass}
        material={materials.glass}
        raycast={() => null}
      />
      {shell(built.charcoal, materials.charcoal)}
      {shell(built.copper, materials.copper)}
      {shell(built.garden, materials.garden)}
      <StreetLamp
        position={fieldnotesLamp.position}
        scale={fieldnotesLamp.scale}
        night={night}
      />
      <group
        onClick={open("writing", "writing")}
        onPointerMove={(e) => {
          e.stopPropagation();
          onHover?.("Open the writing room", e);
        }}
        onPointerOut={(e) => onHover?.("", e)}
      >
        {shell(built.desk, materials.foldedPaper)}
        {shell(built.chair, materials.charcoal)}
        <group onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 4 && stop !== "binding" && stop !== "field-album") onStopSelect("binding");
        }}>
          {shell(built.pages, materials.foldedPaper, "Fieldnotes_FolioLeavesAndCase")}
          {atFieldnotes && stop === "field-album" && <AlbumPages spread={album.spread} onInspect={album.inspect} />}
          {(stop === "writing" || stop === "binding") && <FieldnotesLetterpress />}
        </group>
        <Box
          position={fieldnotesDeskLamp.base}
          size={[0.18, 0.018, 0.13]}
          color="#555148"
          radius={0.008}
        />
        <Rod
          from={fieldnotesDeskLamp.base}
          to={[-1.62, 1.31, 3.5]}
          radius={0.012}
          color="#8f8769"
        />
        <Rod
          from={[-1.62, 1.31, 3.5]}
          to={[-1.73, 1.31, 3.43]}
          radius={0.012}
          color="#8f8769"
        />
        <mesh position={[-1.73, 1.26, 3.43]} castShadow>
          <coneGeometry args={[0.13, 0.1, 24]} />
          <meshStandardMaterial
            color="#8b886a"
            metalness={0.55}
            roughness={0.5}
          />
        </mesh>
        <mesh position={fieldnotesDeskLamp.bulb} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.09, 24]} />
          <meshStandardMaterial
            color="#f7e2be"
            emissive="#ffd09a"
            emissiveIntensity={night ? 1.4 : 0.25}
          />
        </mesh>
        <Sign
          position={signs.writing.position}
          rotation={signs.writing.rotation}
          size={signs.writing.size}
          title={signs.writing.title}
          subtitle={signs.writing.subtitle}
          accent={signs.writing.accent}
          background="#eee5d4"
          foreground="#41372c"
          secondary="#756a59"
        />
      </group>
      <group
        onClick={open("socials", "socials")}
        onPointerMove={(e) => {
          e.stopPropagation();
          onHover?.("Find me around the internet", e);
        }}
        onPointerOut={(e) => onHover?.("", e)}
      >
        {shell(built.plinth, materials.foldedPaper)}
        {shell(built.panel, materials.ivory)}
        {shell(built.trim, materials.copper)}
        <Sign
          position={signs.socials.position}
          rotation={signs.socials.rotation}
          size={signs.socials.size}
          title={signs.socials.title}
          subtitle={signs.socials.subtitle}
          accent={signs.socials.accent}
          background="#e5e8dd"
          foreground="#34493c"
          secondary="#536759"
        />
      </group>
      <group
        onClick={open("collaborate", "contact")}
        onPointerMove={(e) => {
          e.stopPropagation();
          onHover?.("Pull up a chair · start a conversation", e);
        }}
        onPointerOut={(e) => onHover?.("", e)}
      >
        <FieldnotesLounge animate={animate} detailed={detailed} />
        {shell(built.table, materials.timber)}

      </group>
    </group>
  );
}
