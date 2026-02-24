import { browser } from 'k6/browser';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    asu_user_journey: {
      executor: 'shared-iterations',
      iterations: 3,
      vus: 2, // This limits the test to 2 browsers at a time
      options: {
        browser: { type: 'chromium' },
      },
    },
  },
};

export default async function () {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  try {
    await page.goto('https://au.asu.edu/', { waitUntil: 'load' });

    // 1. Locate the button
    const ctaButton = page.locator('a, button').filter({ hasText: /Start Application At AFGC Homepage/i }).first();
    
    // 2. Use hover() to trigger auto-scroll
    // This is more robust in k6 than manual scroll methods
    console.log("Attempting to auto-scroll to CTA button...");
    await ctaButton.hover(); 

    // 3. Verify visibility
    const isVisible = await ctaButton.isVisible();
    
    if (isVisible) {
      console.log("Success! Button is in view.");
      await page.screenshot({ path: 'asu_scrolled_success.png' });
    }

    check(isVisible, {
      'CTA button scrolled into view': (v) => v === true,
    });

  } catch (err) {
    console.error('Test failed. Taking error screenshot...');
    await page.screenshot({ path: 'error_screenshot.png' });
    console.error('Error detail: ', err ? err.message : 'Unknown Error');
  } finally {
    await page.close();
  }
}

import { htmlReport } from "https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js";
export function handleSummary(data) {
  return { "summary.html": htmlReport(data) };
}