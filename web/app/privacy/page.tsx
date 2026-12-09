import Link from "next/link";

export const metadata = { title: "Privacy · Dear Someone" };

// Plain-English privacy page. Have someone knowledgeable review it before launch, and keep it in sync with what the code does.
export default function Privacy() {
  return (
    <main className="wrap prose">
      <h1>Privacy</h1>
      <p className="small">Last updated: before launch. Dear Someone is a student project, not affiliated with or run by Rutgers University.</p>

      <h2>What we collect</h2>
      <ul>
        <li>Your Rutgers email, so you can sign in. It&apos;s never shown to your pen pal unless you both tap &quot;keep talking.&quot;</li>
        <li>A first name or nickname you choose.</li>
        <li>Your quiz answers, and if you&apos;re looking for a partner, your gender and who you&apos;d like to date.</li>
        <li>Your letter, prompt answers and up to three photos.</li>
        <li>Hearts, &quot;keep talking&quot; taps, reports and blocks you make after the reveal.</li>
      </ul>

      <h2>Who sees what</h2>
      <ul>
        <li><b>Your pen pal</b> sees your first name, letter, prompt answers and photos, starting February 14. Not your email, quiz answers, gender or who you&apos;d like to date.</li>
        <li><b>Nobody</b> else can see your packet. This is enforced by the database itself, not just the website.</li>
        <li><b>The organizers</b> can access the database to run matching, review reports, and remove packets that break the rules.</li>
      </ul>

      <h2>How your answers are used</h2>
      <p>Quiz answers and the words in your packet are used only to find your match. Matching runs on the organizers&apos; own computer. Your letter isn&apos;t sold, shared or used for ads. If automatic content checking is turned on, your packet text is sent to a moderation service once, when you seal it, to screen for harmful content.</p>

      <h2>Photos</h2>
      <p>Photos are resized and re-saved when you upload them, which removes hidden data like GPS location. They&apos;re stored privately and shown to your pen pal through links that expire after an hour.</p>

      <h2>When it&apos;s deleted</h2>
      <p>Everything is permanently deleted 30 days after February 14. You can delete your account and everything in it anytime from the <Link href="/account">account page</Link>.</p>

      <h2>Questions</h2>
      <p>Contact the organizers at: <i>add your contact email here before launch</i>.</p>
    </main>
  );
}
