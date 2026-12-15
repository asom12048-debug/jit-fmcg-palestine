import { ZawadaLoginIllustration } from "@/components/zawada-login-illustration";

export function ZawadaAuthHero({ title, description }: { title: string; description: string }) {
  return (
    <section className="login-intro hasad-login-intro" aria-labelledby="zawada-auth-title">
      <div className="hasad-login-brand">
        <span aria-hidden="true" />
        <strong>زوّادة</strong>
        <small className="hasad-login-wordmark" lang="en" dir="ltr">ZAWADA</small>
      </div>
      <h1 id="zawada-auth-title">{title}</h1>
      <p>{description}</p>
      <ZawadaLoginIllustration />
    </section>
  );
}
