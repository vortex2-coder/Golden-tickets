"use client";
import {useEffect,useRef,useState} from "react";
import {BrowserMultiFormatReader} from "@zxing/browser";
export default function CameraScanner({onDetected,restartKey}:{onDetected:(value:string)=>void;restartKey:number}){
 const video=useRef<HTMLVideoElement>(null);const [state,setState]=useState("Starting camera…");const [active,setActive]=useState(true);
 useEffect(()=>{setActive(true)},[restartKey]);
 useEffect(()=>{let controls:{stop:()=>void}|undefined;let mounted=true;const start=async()=>{if(!active||!video.current)return;try{const reader=new BrowserMultiFormatReader();controls=await reader.decodeFromVideoDevice(undefined,video.current,(result)=>{if(result&&mounted){onDetected(result.getText());setState("QR detected. Validate it, then press Continue for the next scan.");setActive(false);controls?.stop()}});if(mounted)setState("Camera active. Point it at a ticket QR code.")}catch(e){if(mounted)setState(e instanceof Error?e.message:"Camera unavailable. Check browser camera permissions.")}};void start();return()=>{mounted=false;controls?.stop()}},[active,onDetected]);
 return <div className="space-y-2"><video ref={video} className="w-full rounded-xl bg-black min-h-52" muted playsInline/><p className="muted text-xs" role="status">{state}</p></div>;
}
