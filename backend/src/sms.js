// Sends OTP text messages. Supports MSG91 (India) or Twilio — set the env vars for one of them.
// With neither configured (local development), the OTP is printed in the server console
// and returned to the app so you can test without an SMS account.

const hasMsg91 = () => process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID;
const hasTwilio = () => process.env.TWILIO_SID && process.env.TWILIO_TOKEN && process.env.TWILIO_FROM;
const smsConfigured = () => Boolean(hasMsg91() || hasTwilio());

async function sendOtpSms(phone, otp) {
  if (hasMsg91()) {
    // MSG91 OTP template should contain the variable ##OTP##
    const res = await fetch('https://control.msg91.com/api/v5/otp?' + new URLSearchParams({
      template_id: process.env.MSG91_TEMPLATE_ID,
      mobile: '91' + phone,
      otp,
    }), { method: 'POST', headers: { authkey: process.env.MSG91_AUTH_KEY } });
    if (!res.ok) throw new Error('SMS failed: ' + (await res.text()));
    return;
  }
  if (hasTwilio()) {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_SID}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${process.env.TWILIO_SID}:${process.env.TWILIO_TOKEN}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: '+91' + phone,
        From: process.env.TWILIO_FROM,
        Body: `${otp} is your FreshCart login code. It expires in 5 minutes.`,
      }),
    });
    if (!res.ok) throw new Error('SMS failed: ' + (await res.text()));
    return;
  }
  console.log(`📱 [DEV] OTP for ${phone}: ${otp}`);
}

module.exports = { sendOtpSms, smsConfigured };
