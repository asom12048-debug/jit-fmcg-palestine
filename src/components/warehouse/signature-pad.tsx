"use client";
import { useEffect, useRef, useState } from "react";

export function SignaturePad({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null);const drawing=useRef(false);const [signed,setSigned]=useState(Boolean(value));
 useEffect(()=>{const el=canvas.current;if(!el)return;const resize=()=>{const rect=el.getBoundingClientRect(),ratio=Math.min(window.devicePixelRatio||1,2);el.width=Math.round(rect.width*ratio);el.height=Math.round(180*ratio);const ctx=el.getContext("2d");if(ctx){ctx.scale(ratio,ratio);ctx.lineWidth=2.5;ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#13251d"}};resize();window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize)},[]);
 function point(event:React.PointerEvent<HTMLCanvasElement>){const rect=event.currentTarget.getBoundingClientRect();return{x:event.clientX-rect.left,y:event.clientY-rect.top}}
 function start(e:React.PointerEvent<HTMLCanvasElement>){e.preventDefault();drawing.current=true;e.currentTarget.setPointerCapture(e.pointerId);const ctx=e.currentTarget.getContext("2d"),p=point(e);ctx?.beginPath();ctx?.moveTo(p.x,p.y)}
 function move(e:React.PointerEvent<HTMLCanvasElement>){if(!drawing.current)return;e.preventDefault();const ctx=e.currentTarget.getContext("2d"),p=point(e);ctx?.lineTo(p.x,p.y);ctx?.stroke();setSigned(true)}
 function end(){if(!drawing.current)return;drawing.current=false;const el=canvas.current;if(el)onChange(el.toDataURL("image/png"))}
 function clear(){const el=canvas.current;if(!el)return;el.getContext("2d")?.clearRect(0,0,el.width,el.height);setSigned(false);onChange("")}
 return <fieldset className="signature-wrap"><legend>توقيع المستلم</legend><div className="signature-toolbar"><span id="signature-help">استخدم الإصبع أو القلم داخل المساحة</span><button type="button" className="btn btn-ghost" disabled={!signed} onClick={clear}>مسح التوقيع</button></div><canvas ref={canvas} className="signature-canvas" role="img" tabIndex={0} aria-label="مساحة توقيع المستلم" aria-describedby="signature-help signature-status" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}/><small id="signature-status" role="status" aria-live="polite">{signed?"تم التقاط التوقيع بنجاح":"لم يتم إدخال توقيع بعد"}</small></fieldset>
}
