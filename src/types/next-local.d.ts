// Minimal local fallback declarations for offline type-checking.
// The official declarations from the installed `next` package take precedence
// once dependencies are fully installed and next-env.d.ts is regenerated.
declare module "next" {
  export interface Metadata {
    title?: string | { default?: string; template?: string };
    description?: string;
    [key: string]: unknown;
  }

  export interface NextConfig {
    output?: "standalone" | "export";
    poweredByHeader?: boolean;
    [key: string]: unknown;
  }
}

declare module "next/navigation" {
  export function redirect(url: string): never;
  export function notFound(): never;
}

declare module "next/server" {
  export interface NextRequest extends Request {
    readonly nextUrl: URL & { readonly pathname: string };
  }

  export class NextResponse extends Response {
    static next(init?: ResponseInit): NextResponse;
    static redirect(url: string | URL, init?: number | ResponseInit): NextResponse;
  }
}

declare module "next/link" {
  import type { AnchorHTMLAttributes, ReactNode } from "react";

  export interface LinkProps
    extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
    href: string | URL;
    children?: ReactNode;
  }

  export default function Link(props: LinkProps): ReactNode;
}

declare module "next/headers" {
  export interface ReadonlyHeaders {
    get(name: string): string | null;
    has(name: string): boolean;
    entries(): IterableIterator<[string, string]>;
  }

  export interface CookieValue {
    name: string;
    value: string;
  }

  export interface ReadonlyRequestCookies {
    get(name: string): CookieValue | undefined;
    getAll(name?: string): CookieValue[];
    has(name: string): boolean;
  }

  export function headers(): Promise<ReadonlyHeaders>;
  export function cookies(): Promise<ReadonlyRequestCookies>;
}
