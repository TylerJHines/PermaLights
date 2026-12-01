import { FOLLOWUP } from './config';
import { addDays } from './dates';

// Works out which follow-up reminders a quote needs and on what day.
// A reminder disappears once you press "Mark followed up" on the quote.
export function followupTasks(q) {
  const tasks = [];
  const closed = ['paid', 'ordered', 'completed', 'denied'].includes(q.status) || q.admin_decision === 'denied';
  if (closed) return tasks;

  const cleared = q.followup_cleared_at ? new Date(q.followup_cleared_at) : null;
  const isDone = (basis) => cleared && cleared >= new Date(basis);

  if (q.customer_response === 'accepted') {
    const basis = q.customer_responded_at;
    if (!isDone(basis)) {
      tasks.push({
        kind: 'call_accepted',
        due: addDays(basis, FOLLOWUP.acceptedCallDays),
        label: `Call ${q.name} — ACCEPTED quote. Schedule a visit / next steps.`,
      });
    }
  } else if (q.customer_response === 'declined') {
    // Declined: nothing to do (shown on the quote as "Declined — ignore").
  } else if (q.status === 'needs_review') {
    if (!isDone(q.created_at)) {
      tasks.push({
        kind: 'needs_review',
        due: new Date(q.created_at),
        label: `${q.name} — AI could not estimate. Measure and send a quote manually.`,
      });
    }
  } else {
    const sentAt = q.actual_sent_at || q.quote_sent_at;
    if (sentAt && !isDone(sentAt)) {
      tasks.push({
        kind: 'no_response',
        due: addDays(sentAt, FOLLOWUP.noResponseDays),
        label: `Follow up with ${q.name} — no accept/decline yet (day ${FOLLOWUP.noResponseDays}).`,
      });
    } else if (!sentAt && q.ai_total && !isDone(q.estimated_at || q.created_at)) {
      tasks.push({
        kind: 'review_and_send',
        due: new Date(q.estimated_at || q.created_at),
        label: `${q.name} — AI quote ready. Review and send it.`,
      });
    }
  }
  return tasks;
}
