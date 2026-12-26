import { PAY_ACTIONS } from './pay-actions.js';

export interface GatewayPayment {
  reference: string;
  amountBdt: number;
}

export function renderPayPage({ reference, amountBdt }: GatewayPayment, lateSeconds: number) {
  const buttons = Object.entries(PAY_ACTIONS).map(([action, { label, isLate }]) => {
    const text = isLate ? `${label} ${formatDuration(lateSeconds)}` : label;
    return `<button name="action" value="${action}">${text}</button>`;
  });

  return renderPage(`
    <h1>Pay ${amountBdt.toLocaleString('en-IN')} BDT</h1>
    <p>Payment <code>${reference}</code></p>
    <p>This is a test gateway. No real money moves. Choose what should happen:</p>
    <form method="post">${buttons.join('')}</form>
  `);
}

export function renderSentPage(shopUrl: string) {
  return renderPage(`
    <h1>Thank you</h1>
    <p>The shop gets the result from the gateway. You can go back now.</p>
    <p><a href="${shopUrl}">Back to the shop</a></p>
  `);
}

function formatDuration(seconds: number): string {
  const [value, unit] = seconds % 60 === 0 ? [seconds / 60, 'minute'] : [seconds, 'second'];
  return new Intl.NumberFormat('en-GB', { style: 'unit', unit, unitDisplay: 'long' }).format(value);
}

function renderPage(content: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Fake payment gateway</title>
    <style>
      body { font: 16px/1.5 system-ui, sans-serif; max-width: 28rem; margin: 2rem auto; padding: 0 1rem; color: #1f2937; }
      code { overflow-wrap: anywhere; }
      form { display: grid; gap: 0.75rem; }
      button { font: inherit; min-height: 3rem; padding: 0.5rem 1rem; border: 0; border-radius: 0.5rem; background: #1d4ed8; color: #fff; cursor: pointer; }
      button:hover { background: #1e40af; }
      button:focus-visible, a:focus-visible { outline: 3px solid #f59e0b; outline-offset: 2px; }
    </style>
  </head>
  <body><main>${content}</main></body>
</html>`;
}
