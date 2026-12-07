"use client";
import { useEffect } from "react";
export default function ErrorPage({error,reset}:{error:Error & {digest?:string};reset:()=>void}){
  useEffect(()=>{console.error(error)},[error]);
  return <main className="state-page" role="alert"><div className="state-panel"><span className="state-code">تعذر إكمال العملية</span><h1>حدث خطأ غير متوقع</h1><p>لم تتأثر بياناتك. يمكنك المحاولة مجددًا، وإذا استمرت المشكلة تواصل مع مسؤول النظام.</p>{error.digest&&<small>المرجع: {error.digest}</small>}<button className="btn btn-primary" onClick={reset}>إعادة المحاولة</button></div></main>
}
