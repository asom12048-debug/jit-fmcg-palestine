"use client";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOutIcon } from "./ui/icons";
export function LogoutButton(){const[busy,setBusy]=useState(false);async function logout(){if(busy)return;setBusy(true);try{await signOut({callbackUrl:"/login"})}catch{setBusy(false)}}return <button className="btn btn-ghost logout-button" type="button" disabled={busy} aria-busy={busy} onClick={logout}><LogOutIcon width={18}/><span>{busy?"جارٍ تسجيل الخروج...":"تسجيل الخروج"}</span></button>}
