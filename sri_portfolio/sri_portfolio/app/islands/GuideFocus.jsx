"use client";
import {useEffect} from "react";

export default function GuideFocus() {
  useEffect(()=>{
    function restore() {
      const id=window.location.hash.slice(1);
      if (id==="guide-model" || id==="guide-visit") {
        (document.getElementById(id) || document.getElementById("guide-model"))?.focus({preventScroll:true});
      }
    }
    restore();
    window.addEventListener("pageshow",restore);
    window.addEventListener("hashchange",restore);
    return ()=>{
      window.removeEventListener("pageshow",restore);
      window.removeEventListener("hashchange",restore);
    };
  },[]);
  return null;
}
