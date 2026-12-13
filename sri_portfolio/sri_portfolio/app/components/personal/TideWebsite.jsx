"use client";
import WebsiteMenu from "./WebsiteMenu";
import s from "./TideStation.module.css";

export default function TideWebsite(props) {
  return <WebsiteMenu {...props} className={s.web} />;
}
