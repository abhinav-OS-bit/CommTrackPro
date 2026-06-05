import { test } from '@playwright/test';
import fs from 'fs';

test('generate sample ai statement', async ({ page }) => {
  const html = `
    <html>
      <body style="font-family: Arial, sans-serif; padding: 40px; background: white; color: black;">
        <h1>Commissions Statement</h1>
        <p>Carrier: UnitedHealthcare</p>
        <p>Period: March 2025</p>
        <table border="1" cellpadding="8" style="border-collapse: collapse; width: 100%;">
          <tr>
            <th>Policy Number</th>
            <th>Insured Name</th>
            <th>Product Type</th>
            <th>Premium</th>
            <th>Commission</th>
          </tr>
          <tr>
            <td>UHC-AI-9001</td>
            <td>John Connor</td>
            <td>Health - Individual</td>
            <td>500.00</td>
            <td>50.00</td>
          </tr>
          <tr>
            <td>UHC-AI-9002</td>
            <td>Sarah Connor</td>
            <td>Health - Individual</td>
            <td>750.00</td>
            <td>75.00</td>
          </tr>
        </table>
      </body>
    </html>
  `;
  await page.setContent(html);
  await page.screenshot({ path: 'sample-statement.png', fullPage: true });
});
