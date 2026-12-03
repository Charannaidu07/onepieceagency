import { test, expect } from '@playwright/test';

test.describe('One Piece Agency End-to-End Platform', () => {
  test('desktop/mobile layout, registration, services, and admin dashboard', async ({ page, request }) => {
    // 1. Verify FastAPI health directly
    const healthRes = await request.get('http://127.0.0.1:8000/api/v1/health');
    expect(healthRes.ok()).toBeTruthy();

    // 2. Desktop viewport: load homepage & verify live DB-backed categories
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'ONE PIECE AGENCY', exact: true })).toBeVisible();
    await expect(page.getByText('Tickets Booking').first()).toBeVisible();
    await expect(page.getByText('Catering').first()).toBeVisible();

    // 3. Mobile viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('button', { name: 'Toggle Menu' })).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });

    // 4. Browse services catalog & open customized tour form
    await page.goto('/service/customized-tours');
    await expect(page.getByRole('heading', { name: 'Customized Tour Request', level: 1 })).toBeVisible();

    // 5. Register a new customer via UI
    const uniqueEmail = `e2e_${Date.now()}@example.com`;
    await page.goto('/register');
    await page.getByPlaceholder('Full Name').fill('E2E Customer');
    await page.getByPlaceholder('Phone Number').fill('9876501234');
    await page.getByPlaceholder('Email Address').fill(uniqueEmail);
    await page.getByPlaceholder('Password (min 8 chars)').fill('E2EPass123!');
    await page.getByRole('button', { name: 'Register' }).click();
    await expect(page).toHaveURL(/verify-email/);

    // 6. Log in as bootstrapped Admin and verify Admin Dashboard loads real DB stats
    await page.goto('/login');
    await page.getByPlaceholder('Email address').fill('admin@onepieceagency.in');
    await page.getByPlaceholder('Password').fill('ChangeMeAdmin123!');
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByText('Total Bookings')).toBeVisible();
    await expect(page.getByText('Gross Collections')).toBeVisible();
  });
});
