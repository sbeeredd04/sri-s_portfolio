"use client";
import PlateResident from "./PlateResident";
import { useCallback } from "react";
import { porchPrintAngle, porchPrintmaker } from "../../lib/home-summit-entrance.mjs";
import { summitHouseSource } from "../../lib/home-summit-house-source.mjs";
import SharedIslandAsset from "./SharedIslandAsset";
import { finishHomePigment,useHomePigment } from "./homeSurfacePigment";

const onPorch = {House_CopperPrintPorch:true, House_Leadlight:true, House_PrintArchive:false, House_TideQuilt:false};
const indoors = {House_CopperPrintPorch:false, House_Leadlight:false, House_PrintArchive:true, House_TideQuilt:true};

export default function HomeSummitHouse({ exterior, water, onEnter }) {
  const liftPrint = useCallback(() => porchPrintAngle(water.time.value), [water]);
  const siding=useHomePigment("home-clapboard",exterior);
  const configure=useCallback(mesh=>{
    if(mesh.name==="House_CopperPrintPorch")finishHomePigment(mesh.material,siding);
  },[siding]);
  function enterDesk(event) {
    if (event.delta > 4) return;
    event.stopPropagation();
    onEnter("desk");
  }
  return <group><SharedIslandAsset source={summitHouseSource} configure={configure} detailVisibility={exterior?onPorch:indoors}
    onClick={exterior ? enterDesk : undefined}/>
    {exterior && <PlateResident district="home" number={10} detailed
      position={porchPrintmaker.feet} rotation={[0,porchPrintmaker.facing,0]}
      movingGrip={liftPrint} onClick={enterDesk}/>}
  </group>;
}
