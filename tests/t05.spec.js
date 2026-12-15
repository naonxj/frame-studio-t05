const { test, expect } = require("@playwright/test");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const editorURL = pathToFileURL(
  path.resolve(__dirname, "../index.html")
).href;

const sampleImage = path.resolve(
  __dirname, "../assets/sample.jpg"
);

function undo(page) {
  return page.getByRole("button", {
    name: /실행\s*취소|undo/i
  });
}

function redo(page) {
  return page.getByRole("button", {
    name: /다시\s*실행|redo/i
  });
}

async function changeText(page, value) {
  const input = page.locator("#textInput");
  await input.fill(value);
  await input.blur();
}

async function changeValue(page, id, value) {
  await page.locator("#" + id).evaluate((element, next) => {
    element.value = next;

    element.dispatchEvent(
      new Event("input", { bubbles: true })
    );

    element.dispatchEvent(
      new Event("change", { bubbles: true })
    );
  }, String(value));

  await expect(page.locator("#" + id))
    .toHaveValue(String(value));
}

async function canvasImage(page) {
  return page.locator("#canvas").evaluate(
    canvas => canvas.toDataURL("image/png")
  );
}

async function checkCanvas(page, expected) {
  await expect.poll(async () => {
    return (await canvasImage(page)) === expected;
  }).toBe(true);
}

async function checkCanvasChanged(page, original) {
  await expect.poll(async () => {
    return (await canvasImage(page)) !== original;
  }).toBe(true);
}

test.beforeEach(async ({ page }) => {
  await page.goto(editorURL);

  await expect(page.locator("#textInput"))
    .toHaveValue("오늘의 순간");
});

test("TC-01 초기 상태", async ({ page }) => {
  await expect(undo(page)).toBeVisible();
  await expect(redo(page)).toBeVisible();

  await expect(undo(page)).toBeDisabled();
  await expect(redo(page)).toBeDisabled();
});

test.describe("편집 이력 검사", () => {

  test.beforeEach(async ({ page }) => {
    await page.locator("#imageInput")
      .setInputFiles(sampleImage);

    await expect(page.locator("#fileName"))
      .toContainText("sample.jpg");

    await expect(page.locator("#canvas"))
      .toBeVisible();

    await page.evaluate(() => document.fonts.ready);
  });

  test("TC-02 문구 실행 취소", async ({ page }) => {
    const original = await canvasImage(page);

    await changeText(page, "여행");

    await expect(page.locator("#textInput"))
      .toHaveValue("여행");

    await checkCanvasChanged(page, original);

    await undo(page).click();

    await expect(page.locator("#textInput"))
      .toHaveValue("오늘의 순간");

    await expect(redo(page)).toBeEnabled();

    await checkCanvas(page, original);
  });

  test("TC-03 문구 다시 실행", async ({ page }) => {
    const original = await canvasImage(page);

    await changeText(page, "여행");

    await checkCanvasChanged(page, original);

    const edited = await canvasImage(page);

    await undo(page).click();

    await expect(page.locator("#textInput"))
      .toHaveValue("오늘의 순간");

    await redo(page).click();

    await expect(page.locator("#textInput"))
      .toHaveValue("여행");

    await expect(redo(page)).toBeDisabled();

    await checkCanvas(page, edited);
  });

  test("TC-04 글자 크기 복원", async ({ page }) => {
    const original = await canvasImage(page);

    await changeValue(page, "fontSize", 120);

    await checkCanvasChanged(page, original);

    await undo(page).click();

    await expect(page.locator("#fontSize"))
      .toHaveValue("72");

    await expect(page.locator("#sizeValue"))
      .toHaveText("72");

    await checkCanvas(page, original);
  });

  test("TC-05 글자 색상 복원", async ({ page }) => {
    const original = await canvasImage(page);

    await changeValue(page, "textColor", "#ff0000");

    await checkCanvasChanged(page, original);

    await undo(page).click();

    await expect(page.locator("#textColor"))
      .toHaveValue("#ffffff");

    await checkCanvas(page, original);
  });

  test("TC-06 가로 위치 복원", async ({ page }) => {
    const original = await canvasImage(page);

    await changeValue(page, "posX", 90);

    await checkCanvasChanged(page, original);

    await undo(page).click();

    await expect(page.locator("#posX"))
      .toHaveValue("50");

    await expect(page.locator("#xValue"))
      .toHaveText("50");

    await checkCanvas(page, original);
  });

  test("TC-07 세로 위치 복원", async ({ page }) => {
    const original = await canvasImage(page);

    await changeValue(page, "posY", 20);

    await checkCanvasChanged(page, original);

    await undo(page).click();

    await expect(page.locator("#posY"))
      .toHaveValue("80");

    await expect(page.locator("#yValue"))
      .toHaveText("80");

    await checkCanvas(page, original);
  });

  test("TC-08 이미지 비율 복원", async ({ page }) => {
    const original = await canvasImage(page);

    await page.locator('[data-ratio="9:16"]')
      .click();

    await expect(page.locator('[data-ratio="9:16"]'))
      .toHaveAttribute("aria-pressed", "true");

    await checkCanvasChanged(page, original);

    await undo(page).click();

    await expect(page.locator('[data-ratio="1:1"]'))
      .toHaveAttribute("aria-pressed", "true");

    await expect(page.locator("#canvas"))
      .toHaveAttribute("width", "1080");

    await expect(page.locator("#canvas"))
      .toHaveAttribute("height", "1080");

    await checkCanvas(page, original);
  });

  test("TC-09 Redo 이력 초기화", async ({ page }) => {
    await changeText(page, "A");
    await changeText(page, "B");

    await undo(page).click();

    await expect(page.locator("#textInput"))
      .toHaveValue("A");

    await expect(redo(page)).toBeEnabled();

    await changeText(page, "C");

    await expect(page.locator("#textInput"))
      .toHaveValue("C");

    await expect(redo(page)).toBeDisabled();
  });

  test("TC-10 최대 이력 제한", async ({ page }) => {
    for (let i = 1; i <= 21; i++) {
      await changeText(page, String(i));
    }

    await expect(page.locator("#textInput"))
      .toHaveValue("21");

    for (let i = 20; i >= 1; i--) {
      await undo(page).click();

      await expect(page.locator("#textInput"))
        .toHaveValue(String(i));
    }

    await expect(page.locator("#textInput"))
      .toHaveValue("1");

    await expect(undo(page)).toBeDisabled();
  });

});
