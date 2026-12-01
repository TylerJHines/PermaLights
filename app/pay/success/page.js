import { BUSINESS } from '@/lib/config';

export default async function PaySuccess({ searchParams }) {
  const { t } = await searchParams;
  return (
    <div className="wrap narrow">
      <div className="card">
        <h1>Payment received 🎉</h1>
        <p>Thank you! A receipt is on its way to your email. {BUSINESS.name} will contact you to confirm your installation date.</p>
        {t && <a className="btn" href={`/q/${t}`}>Back to my quote</a>}
      </div>
    </div>
  );
}
