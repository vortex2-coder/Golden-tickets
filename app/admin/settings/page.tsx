import PageTitle from "@/components/PageTitle";
export default function Settings(){return <><PageTitle title="Settings" description="Platform configuration and operational controls."/>
 <div className="grid lg:grid-cols-2 gap-4">
  <section className="panel p-5"><h3 className="font-semibold text-gold">Platform information</h3><p className="muted text-sm mt-2">GoldenReward · Event Platform</p><p className="muted text-xs mt-2">Platform name and brand assets are currently defined in the application UI.</p></section>
  <section className="panel p-5"><h3 className="font-semibold text-gold">Contact details</h3><p className="muted text-sm mt-2">Configure official support email, phone and WhatsApp after confirming the production contact settings.</p></section>
  <section className="panel p-5"><h3 className="font-semibold text-gold">Commission configuration</h3><p className="muted text-sm mt-2">Commission rate is not pre-set. Configure only after the business rate and effective-date rules are approved.</p></section>
  <section className="panel p-5"><h3 className="font-semibold text-gold">Security</h3><p className="muted text-sm mt-2">Enable and enforce MFA in Supabase Auth before production. Use least-privilege database policies and rotate credentials if exposed.</p></section>
  <section className="panel p-5"><h3 className="font-semibold text-gold">Staff permissions</h3><p className="muted text-sm mt-2">Role grants require a secure server-side provisioning workflow. This screen is informational in this version.</p></section>
  <section id="notifications" className="panel p-5"><h3 className="font-semibold text-gold">Notifications</h3><p className="muted text-sm mt-2">Notification records are stored in the database. Configure email delivery and event triggers when the platform&apos;s notification provider is selected.</p></section>
  <section className="panel p-5 lg:col-span-2"><h3 className="font-semibold text-gold">Audit history</h3><p className="muted text-sm mt-2">Audit logs are append-only for authenticated application roles under the supplied database policy.</p></section>
 </div></>}
