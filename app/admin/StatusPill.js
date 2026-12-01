const MAP = {
  new: ['AI working…', ''],
  estimated: ['Needs sending', 'gold'],
  needs_review: ['Needs manual quote', 'red'],
  quote_sent: ['Quote sent', 'blue'],
  revised_sent: ['Verified quote sent', 'blue'],
  accepted: ['Accepted', 'green'],
  declined: ['Declined — ignore', 'red'],
  denied: ['Closed / denied', 'red'],
  paid: ['Paid', 'green'],
  ordered: ['Materials ordered', 'green'],
  completed: ['Installed', 'green'],
};

export default function StatusPill({ status }) {
  const [label, color] = MAP[status] || [status, ''];
  return <span className={`pill ${color}`}>{label}</span>;
}
