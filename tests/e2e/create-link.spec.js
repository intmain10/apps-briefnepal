const { test, expect } = require('./fixtures');

const nameField = (page) => page.getByPlaceholder('e.g. Shushant Singh');
const linkField = (page) => page.getByPlaceholder('yourname');

test('typing a link after the name replaces the suggestion', async ({ page }) => {
  await page.goto('/new');
  await nameField(page).pressSequentially('Audit Test');
  await expect(linkField(page)).toHaveValue('audit-test');
  await linkField(page).click();
  await page.keyboard.type('my-studio');
  await expect(linkField(page)).toHaveValue('my-studio');
});

test('editing the link then the name keeps the link', async ({ page }) => {
  await page.goto('/new');
  await linkField(page).click();
  await page.keyboard.type('mybrand');
  await nameField(page).pressSequentially('Someone Else');
  await expect(linkField(page)).toHaveValue('mybrand');
});
