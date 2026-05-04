const crypto = require('crypto');
const { Resend } = require('resend');
const fs = require('fs');
const path = require('path');

const resend = process.env.RESEND_API_KEY && process.env.RESEND_API_KEY !== 're_xxxxx'
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const FROM_EMAIL = process.env.FROM_EMAIL || 'alerts@trialconnect.uk';
const FROM_NAME = process.env.FROM_NAME || 'TrialConnect Alerts';
const BASE_URL = process.env.BASE_URL || 'http://localhost:3001';

function loadTemplate(name) {
  return fs.readFileSync(path.join(__dirname, '..', 'templates', name), 'utf8');
}

async function sendConfirmationEmail(email, verifyToken, conditions) {
  const verifyUrl = `${BASE_URL}/api/verify/${verifyToken}`;
  const conditionsList = Array.isArray(conditions) ? conditions.join(', ') : conditions || 'your conditions';
  
  let html = loadTemplate('confirmation-email.html')
    .replace(/\{\{VERIFY_URL\}\}/g, verifyUrl)
    .replace(/\{\{CONDITIONS\}\}/g, conditionsList)
    .replace(/\{\{FROM_NAME\}\}/g, FROM_NAME)
    .replace(/\{\{BASE_URL\}\}/g, BASE_URL);

  const message = {
    from: `${FROM_NAME} <${FROM_EMAIL}>`,
    to: email,
    subject: 'Confirm your TrialConnect alerts',
    html,
  };

  if (resend) {
    const { error } = await resend.emails.send(message);
    if (error) throw new Error(`Resend error: ${error.message}`);
    console.log(`[email] Confirmation sent to ${email}`);
  } else {
    console.log(`[email] No RESEND_API_KEY — would send confirmation to ${email}`);
    console.log(`[email] Verify URL: ${verifyUrl}`);
  }
}

async function sendDigestEmail(email, unsubscribeToken, trials, conditions) {
  const unsubscribeUrl = `${BASE_URL}/api/unsubscribe/${unsubscribeToken}`;
  const conditionsList = Array.isArray(conditions) ? conditions.join(', ') : conditions || 'your conditions';
  
  let trialCards = '';
  for (const trial of trials) {
    trialCards += `
      <tr>
        <td style="padding:16px;border-bottom:1px solid #eee;">
          <h3 style="margin:0 0 8px;color:#1a1a2e;font-size:18px;">${trial.title}</h3>
          <p style="margin:0 0 4px;color:#666;font-size:14px;">
            <span style="background:#e8f4f8;color:#0277bd;padding:2px 8px;border-radius:4px;font-size:12px;">${trial.phase || 'Phase N/A'}</span>
            &nbsp;
            <span style="background:#e8f5e9;color:#2e7d32;padding:2px 8px;border-radius:4px;font-size:12px;">${trial.status || 'Unknown'}</span>
            &nbsp;
            ${trial.locations ? `<span style="color:#666;">📍 ${trial.locations}</span>` : ''}
          </p>
          <a href="${trial.url}" style="color:#0277bd;text-decoration:none;font-size:14px;">View trial →</a>
        </td>
      </tr>`;
  }

  let html = loadTemplate('digest-email.html')
    .replace(/\{\{CONDITIONS\}\}/g, conditionsList)
    .replace(/\{\{TRIAL_COUNT\}\}/g, trials.length)
    .replace(/\{\{TRIAL_CARDS\}\}/g, trialCards)
    .replace(/\{\{UNSUBSCRIBE_URL\}\}/g, unsubscribeUrl)
    .replace(/\{\{PRIVACY_URL\}\}/g, `${BASE_URL}/privacy`)
    .replace(/\{\{FROM_NAME\}\}/g, FROM_NAME)
    .replace(/\{\{BASE_URL\}\}/g, BASE_URL);

  const subject = `${trials.length} new trial${trials.length !== 1 ? 's' : ''} matching ${conditionsList} — your weekly update`;

  const message = {
    from: `${FROM_NAME} <${FROM_EMAIL}>`,
    to: email,
    subject,
    html,
  };

  if (resend) {
    const { error } = await resend.emails.send(message);
    if (error) throw new Error(`Resend error: ${error.message}`);
    console.log(`[email] Digest sent to ${email} (${trials.length} trials)`);
  } else {
    console.log(`[email] No RESEND_API_KEY — would send digest to ${email}`);
    console.log(`[email] Subject: ${subject}`);
    console.log(`[email] Unsubscribe URL: ${unsubscribeUrl}`);
  }
}

module.exports = { sendConfirmationEmail, sendDigestEmail };
