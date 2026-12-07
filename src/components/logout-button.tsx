"use client";
import { signOut } from "next-auth/react";
import { LogOutIcon } from "./ui/icons";
export function LogoutButton(){return <button className="btn btn-ghost logout-button" type="button" onClick={()=>signOut({callbackUrl:"/login"})}><LogOutIcon width={18}/><span>تسجيل الخروج</span></button>}
