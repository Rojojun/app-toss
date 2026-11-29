import { test, expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { randomUUID } from "node:crypto";

const api = "http://127.0.0.1:18181/api/v1";
type Actor = { code: string; id: string; token: string };

async function designShot(page: Page, testInfo: TestInfo, name: string) {
  await page.locator('button').evaluateAll(nodes => { for (const n of nodes) if (n.textContent === 'AIT') n.style.visibility = 'hidden'; });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: testInfo.outputPath(name), fullPage: true, animations: 'disabled' });
}
async function actor(request: APIRequestContext): Promise<Actor> {
  const code = `salim-preview-e2e-${randomUUID()}`;
  const response = await request.post(`${api}/auth/toss/exchange`, { data: { code } });
  expect(response.ok()).toBeTruthy();
  const result = await response.json();
  return { code, id: result.user.id, token: result.accessToken };
}
async function call(request: APIRequestContext, who: Actor, path: string, method = "GET", data?: object) {
  const response = await request.fetch(`${api}${path}`, { method, data, headers: { Authorization: `Bearer ${who.token}` } });
  expect(response.ok(), `${method} ${path}: ${await response.text()}`).toBeTruthy();
  return response.status() === 204 ? null : response.json();
}
async function signIn(page: Page, who: Actor, householdId?: string) {
  await page.route("**/api/v1/auth/toss/exchange", route => route.continue({ postData: JSON.stringify({ code: who.code }) }));
  if (householdId) await page.addInitScript(id => localStorage.setItem("salim.currentHousehold", id), householdId);
}
async function fixture(request: APIRequestContext, memberCount = 3) {
  const owner = await actor(request);
  const source = await call(request, owner, "/households", "POST", { name: "함께 쓰는 집", nickname: "가구장", householdType: "FAMILY" });
  const other = await call(request, owner, "/households", "POST", { name: "다른 소속", nickname: "나", householdType: "FAMILY" });
  const invite = await call(request, owner, `/households/${source.id}/invitations`, "POST", { expiresInHours: 24, maxUses: 10 });
  const members: Actor[] = [];
  for (let i = 0; i < memberCount; i++) {
    const member = await actor(request);members.push(member);
    await call(request, member, `/invitations/${invite.token}/accept`, "POST", { nickname: i === 0 ? "민지" : `구성원${i}` });
  }
  const item = await call(request, owner, `/households/${source.id}/items`, "POST", { name: "치약", category: "TOILETRIES", unit: "개", quantity: 2, lowStockThreshold: 2 });
  return { owner, source, other, invite, members, item };
}
async function ownerReview(page: Page, sourceId: string) {
  await page.goto(`/settings/${sourceId}`);
  await page.getByRole("button", { name: /가구 유형/ }).click();
  await page.getByRole("button", { name: /1인가구 나만의/ }).click();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await page.getByRole("button", { name: /민지/ }).click();
  await page.getByRole("button", { name: "선택한 구성원에게 양도하기" }).click();
  await expect(page.getByText("기존 가구는 그대로예요", { exact: true })).toBeVisible();
}

test("H01/H02: explicit type selection, saved draft and SINGLE creation", async ({ page, request }) => {
  const who = await actor(request);await signIn(page, who);
  await page.goto("/create");
  await expect(page.getByRole("button", { name: "다음", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: /1인가구 나만의/ }).click();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await page.getByLabel("공간 이름", { exact: true }).fill("내 자취방");
  await page.getByLabel("이 공간에서 쓸 내 이름", { exact: true }).fill("나");
  await page.reload();
  await expect(page.getByLabel("공간 이름", { exact: true })).toHaveValue("내 자취방");
  await page.getByRole("button", { name: "내 살림 시작하기" }).click();
  await expect(page).toHaveURL(/\/items$/);
  const me = await call(request, who, "/me");
  expect(me.households).toHaveLength(1);expect(me.households[0].householdType).toBe("SINGLE");
});

test("H07/H09/H10/H15: owner split is atomic, completion survives old-household denial and reload", async ({ page, request }, testInfo) => {
  const f = await fixture(request);await signIn(page, f.owner, f.source.id);
  await ownerReview(page, f.source.id);
  await page.getByRole("button", { name: "양도하고 1인가구 시작", exact: true }).click();
  await expect(page.getByRole("heading", { name: /나만의 살림 공간이/ })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 794 });
  await designShot(page, testInfo, 'E12-owner-complete.png');
  // A query for the departed source really is forbidden; it must not replace the receipt UI.
  const sourceRead = await request.get(`${api}/households/${f.source.id}`, { headers: { Authorization: `Bearer ${f.owner.token}` } });
  expect(sourceRead.status()).toBe(404);
  await page.reload();
  await expect(page.getByRole("heading", { name: /나만의 살림 공간이/ })).toBeVisible();
  const me = await call(request, f.owner, "/me");
  expect(me.households).toHaveLength(2);expect(me.households.some((h: { id: string }) => h.id === f.other.id)).toBeTruthy();
  const next = me.households.find((h: { householdType: string }) => h.householdType === "SINGLE");
  expect((await call(request, f.owner, `/households/${next.id}/items`)).items).toHaveLength(0);
  const old = await call(request, f.members[0], `/households/${f.source.id}`);
  expect(old.members).toHaveLength(3);expect(old.myRole).toBe("OWNER");
  expect((await call(request, f.members[0], `/households/${f.source.id}/items`)).items[0].id).toBe(f.item.id);
  expect((await call(request, f.owner, `/invitations/${f.invite.token}`)).available).toBeTruthy();
  await page.getByRole("button", { name: "내 살림 보러 가기" }).click();
  await expect(page).toHaveURL(/\/items$/);
});

test("H08: member split keeps the original owner and does not claim a transfer", async ({ page, request }, testInfo) => {
  const f = await fixture(request);await signIn(page, f.members[0], f.source.id);
  await page.goto(`/settings/${f.source.id}`);
  await page.getByRole("button", { name: /가구 유형/ }).click();
  await page.getByRole("button", { name: /1인가구 나만의/ }).click();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expect(page.getByLabel("변경 내용 확인")).not.toContainText("새 가구장");
  await page.getByRole("button", { name: "나와서 1인가구 시작", exact: true }).click();
  await expect(page.getByText("기존 가구에서 나왔어요.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 794 });
  await designShot(page, testInfo, 'E17-member-complete.png');
  await expect(page.getByText(/님에게 가구장을 양도/)).toHaveCount(0);
  const old = await call(request, f.owner, `/households/${f.source.id}`);
  expect(old.myRole).toBe("OWNER");expect(old.members).toHaveLength(3);
});

test("H14: dropped successful response recovers by receipt after restart without another PUT", async ({ page, request }) => {
  const f = await fixture(request);await signIn(page, f.owner, f.source.id);
  let puts = 0;
  await page.route("**/api/v1/household-changes/*", async route => {
    if (route.request().method() !== "PUT") return route.continue();
    puts++;const response = await route.fetch();expect(response.status()).toBe(200);
    await route.abort("failed"); // The real server committed, but the browser never receives its response.
  });
  await ownerReview(page, f.source.id);
  await page.getByRole("button", { name: "양도하고 1인가구 시작", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("처리 결과를 확인하지 못했어요");
  await page.reload();
  await expect(page.getByRole("heading", { name: /나만의 살림 공간이/ })).toBeVisible();
  expect(puts).toBe(1);
  expect((await call(request, f.owner, "/me")).households).toHaveLength(2);
});

test("H14: request that never reached the server retries with exactly the same ID and payload", async ({ page, request }) => {
  const f = await fixture(request);await signIn(page, f.owner, f.source.id);
  const sent: Array<{ url: string; data: string | null }> = [];
  await page.route("**/api/v1/household-changes/*", async route => {
    if (route.request().method() !== "PUT") return route.continue();
    sent.push({ url: route.request().url(), data: route.request().postData() });
    if (sent.length === 1) return route.abort("failed");
    return route.continue();
  });
  await ownerReview(page, f.source.id);
  await page.getByRole("button", { name: "양도하고 1인가구 시작", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("처리 결과를 확인하지 못했어요");
  await page.getByRole("button", { name: "결과 다시 확인" }).click();
  await page.getByRole("button", { name: "같은 요청으로 다시 시도" }).click();
  await expect(page.getByRole("heading", { name: /나만의 살림 공간이/ })).toBeVisible();
  expect(sent).toHaveLength(2);expect(sent[1]).toEqual(sent[0]);
});

test("H13: a transfer target leaving after confirmation rolls back and reloads the choices", async ({ page, request }) => {
  const f = await fixture(request);await signIn(page, f.owner, f.source.id);
  await ownerReview(page, f.source.id);
  await call(request, f.members[0], `/households/${f.source.id}/membership`, "DELETE");
  await page.getByRole("button", { name: "양도하고 1인가구 시작", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("다시 선택");
  const old = await call(request, f.owner, `/households/${f.source.id}`);
  expect(old.myRole).toBe("OWNER");expect((await call(request, f.owner, "/me")).households).toHaveLength(2);
  await page.getByRole("button", { name: /가구 유형/ }).click();
  await page.getByRole("button", { name: /1인가구 나만의/ }).click();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expect(page.getByRole("button", { name: /민지/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "선택한 구성원에게 양도하기" })).toBeDisabled();
});

test("H04/H05/H06/H11/H12: same-space type changes keep items, invalidate invites with a reason, and enable FAMILY invitations", async ({ page, request }) => {
  const f = await fixture(request, 0);await signIn(page, f.owner, f.source.id);
  await page.goto(`/settings/${f.source.id}`);
  await page.getByRole("button", { name: /가구 유형/ }).click();
  await expect(page.getByRole("button", { name: "현재 가구 유형이에요" })).toBeDisabled();
  await page.getByRole("button", { name: /1인가구 나만의/ }).click();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expect(page.getByText("기존 초대 코드가 모두 파기돼요")).toBeVisible();
  await page.getByRole("button", { name: "변경하기", exact: true }).click();
  await expect(page.getByRole("heading", { name: /관리 방식이/ })).toBeVisible();
  expect((await call(request, f.owner, `/households/${f.source.id}/items`)).items[0].id).toBe(f.item.id);
  const outsider = await actor(request);
  const browser = await page.context().browser()!.newContext();const guest = await browser.newPage();await signIn(guest, outsider);
  await guest.goto(`http://127.0.0.1:5297/invite?token=${f.invite.token}`);
  await expect(guest.getByText("가구 설정이 바뀌어 초대가 만료됐어요")).toBeVisible();await browser.close();
  await page.getByRole("button", { name: "내 살림 보러 가기" }).click();
  await page.goto("/members");
  await page.getByText("다인가구로 바꾸고 초대하기", { exact: true }).click();
  await page.getByRole("button", { name: /가구 유형/ }).click();
  await page.getByRole("button", { name: /다인가구 가족이나/ }).click();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await page.getByRole("button", { name: "변경하기", exact: true }).click();
  await page.getByRole("button", { name: "구성원 초대하기" }).click();
  await expect(page.getByRole("heading", { name: "초대 링크 만들기", exact: true })).toBeVisible();
});

test("existing member reentry uses current membership, never another invitation acceptance", async ({ page, request }) => {
  const f = await fixture(request);await signIn(page, f.members[0], f.source.id);
  let accepts = 0;page.on("request", r => { if (r.url().endsWith("/accept")) accepts++; });
  // Revoked invitation is unavailable to new joiners, while this user already has membership.
  await call(request, f.owner, `/households/${f.source.id}/invitations/${f.invite.id}`, "DELETE");
  await page.goto(`/invite?token=${f.invite.token}`);
  await expect(page).toHaveURL(/\/items$/);
  expect(accepts).toBe(0);
  await expect(page.getByText("치약", { exact: true })).toBeVisible();
});

test("query failures are recoverable errors rather than empty lists or infinite loading", async ({ page, request }) => {
  const f = await fixture(request);await signIn(page, f.owner, f.source.id);
  await page.route(`**/api/v1/households/${f.source.id}/items`, route => route.fulfill({ status: 503, json: { code: "INTERNAL_ERROR", message: "test" } }));
  await page.goto("/items");
  await expect(page.getByRole("alert")).toHaveText("물품을 불러오지 못했어요");
  await expect(page.getByText("아직 등록한 물품이 없어요.")).toHaveCount(0);
  await page.unroute(`**/api/v1/households/${f.source.id}/items`);
  await page.getByRole("button", { name: "다시 불러오기" }).click();
  await expect(page.getByText("치약", { exact: true })).toBeVisible();
});

test("cancel and reload before confirmation do not change type or membership", async ({ page, request }) => {
  const f = await fixture(request);await signIn(page, f.owner, f.source.id);
  await ownerReview(page, f.source.id);
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "내 설정", exact: true })).toBeVisible();
  expect((await call(request, f.owner, `/households/${f.source.id}`)).members).toHaveLength(4);
  expect((await call(request, f.owner, "/me")).households).toHaveLength(2);
});

test("B09/A08: FAMILY creation has the documented empty-home invitation action", async ({ page, request }) => {
  const who = await actor(request); await signIn(page, who);
  await page.goto('/create');
  await page.getByRole('button', { name: /다인가구 가족이나/ }).click();
  await page.getByRole('button', { name: '다음', exact: true }).click();
  await page.getByLabel('공간 이름', { exact: true }).fill('새로운 우리집');
  await page.getByLabel('이 공간에서 쓸 내 이름', { exact: true }).fill('준');
  await page.getByRole('button', { name: '우리집 시작하기' }).click();
  await expect(page.getByText('함께 쓰는 생필품부터 하나씩 등록해 보세요.')).toBeVisible();
  await page.getByRole('button', { name: '구성원 초대하기' }).click();
  await expect(page.getByRole('heading', { name: '초대 링크 만들기' })).toBeVisible();
});

test("B04/B06: a failing space allows switching to another membership", async ({ page, request }) => {
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  await page.route(`**/api/v1/households/${f.source.id}/items`, route => route.fulfill({ status: 503, json: { code: 'INTERNAL_ERROR' } }));
  await page.goto('/items');
  await page.getByRole('button', { name: '다른 공간 선택' }).click();
  await page.getByText('다른 소속', { exact: true }).click();
  await expect(page.getByRole('button', { name: '첫 물품 등록하기' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test("C01/C02/C03/C04: actual item save, delta entry and metadata edit preserve stock", async ({ page, request }) => {
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  await page.goto('/items/new');
  await page.getByLabel('이름', { exact: true }).fill('새 세제');
  await page.getByLabel('단위', { exact: true }).fill('통');
  const saved = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith(`/households/${f.source.id}/items`));
  await page.getByRole('button', { name: '저장', exact: true }).click();
  expect((await saved).ok()).toBeTruthy();
  const list = await call(request, f.owner, `/households/${f.source.id}/items`);
  const item = list.items.find((i: { name: string }) => i.name === '새 세제');
  expect(item.quantity).toBe(1);
  await page.goto(`/items/${item.id}`);
  await page.getByRole('button', { name: '변경량 1통, 직접 입력' }).click();
  await page.getByLabel('추가하거나 사용할 수량').fill('3');
  await page.getByRole('button', { name: '확인', exact: true }).click();
  expect((await call(request, f.owner, `/households/${f.source.id}/items`)).items.find((i: { id: string }) => i.id === item.id).quantity).toBe(1);
  await page.getByRole('button', { name: '3통 추가', exact: true }).click();
  await expect(page.getByText('1 → 4', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '수정', exact: true }).click();
  const longName = '가'.repeat(60);
  await page.getByLabel('이름', { exact: true }).fill(longName);
  await page.getByRole('button', { name: '저장', exact: true }).click();
  await expect(page.getByRole('heading', { name: longName })).toBeVisible();
  expect((await call(request, f.owner, `/households/${f.source.id}/items`)).items.find((i: { id: string }) => i.id === item.id).quantity).toBe(4);
});

test("D04/D06/D22: issuance is preserved and failed revoke stays retryable", async ({ page, request }) => {
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  let issued = 0; let revoked = 0;
  page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith(`/households/${f.source.id}/invitations`)) issued++; });
  await page.route(`**/api/v1/households/${f.source.id}/invitations/*`, route => {
    if (route.request().method() !== 'DELETE') return route.continue();
    revoked++;
    return revoked === 1 ? route.fulfill({ status: 503, json: { code: 'INTERNAL_ERROR' } }) : route.continue();
  });
  await page.goto('/invite');
  await page.getByRole('button', { name: '링크 만들기', exact: true }).click();
  await expect(page.getByRole('heading', { name: '링크가 만들어졌어요' })).toBeVisible();
  // Devtools may return a mock share link. Native SDK success is not claimed by this browser test.
  const retry = page.getByRole('button', { name: '공유 링크 다시 준비' });
  if (await retry.isVisible()) {
    await expect(page.getByRole('alert')).toContainText('초대는 발급됐지만');
    await retry.click();
  }
  expect(issued).toBe(1);
  await page.getByRole('button', { name: '이 링크 취소하기' }).click();
  await expect(page.getByText('취소하지 못했어요. 링크는 유지돼요. 다시 취소해 주세요.')).toBeVisible();
  await page.getByRole('button', { name: '다시 취소하기' }).click();
  await expect(page.getByRole('heading', { name: '초대 링크를 취소했어요' })).toBeVisible();
  expect(revoked).toBe(2);
});

test("F03: unavailable clipboard still provides the shopping instruction", async ({ page, request }, testInfo) => {
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
  await page.goto(`/items/${f.item.id}`);
  await page.getByRole('button', { name: '다 썼어요', exact: true }).click();
  await expect(page.getByText('2 → 0', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '사러 가기', exact: true }).click();
  await expect(page.getByText("토스 앱 아래의 '쇼핑' 탭에서 '치약'을 검색해 보세요.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 794 });
  await designShot(page, testInfo, 'F03-copy-failure.png');
});

test("responsive evidence: main screens at 320px and 390px stay within viewport", async ({ page, request }, testInfo) => {
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const [name, path, ready] of [
      ['home', '/items', '함께 쓰는 집'],
      ['detail', `/items/${f.item.id}`, '치약'],
      ['settings', `/settings/${f.source.id}`, '내 설정'],
      ['create', '/create', '누구와 함께'],
    ]) {
      await page.goto(path);
      await expect(page.getByText(ready, { exact: false }).first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
      await page.screenshot({ path: testInfo.outputPath(`${name}-${width}.png`), fullPage: true });
    }
  }
});


test("A06: lost creation response survives reload and never offers a duplicate POST", async ({ page, request }) => {
  const who = await actor(request); await signIn(page, who);
  let creates = 0;
  await page.route('**/api/v1/households', async route => {
    if (route.request().method() !== 'POST') return route.continue();
    creates++; const response = await route.fetch(); expect(response.status()).toBe(201);
    await route.abort('failed');
  });
  await page.goto('/create');
  await page.getByRole('button', { name: /1인가구 나만의/ }).click();
  await page.getByRole('button', { name: '다음', exact: true }).click();
  await page.getByLabel('공간 이름', { exact: true }).fill('생성 확인 공간');
  await page.getByLabel('이 공간에서 쓸 내 이름', { exact: true }).fill('나');
  await page.getByRole('button', { name: '내 살림 시작하기' }).click();
  await expect(page.getByRole('button', { name: '내 공간 다시 확인' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: '내 공간 다시 확인' }).click();
  await page.getByRole('button', { name: '생성 확인 공간 열기' }).click();
  await expect(page).toHaveURL(/\/items$/);
  expect(creates).toBe(1);
  expect((await call(request, who, '/me')).households).toHaveLength(1);
});

test("B03/B08: low-stock empty state links to the full list without mixing tabs", async ({ page, request }) => {
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  await call(request, f.owner, `/households/${f.source.id}/items/${f.item.id}/stock-changes`, 'POST', { expectedVersion: f.item.version, newQuantity: 10 });
  await page.goto('/items');
  await expect(page.getByText('부족한 물품이 없어요.', { exact: true })).toBeVisible();
  await expect(page.getByText('치약', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '전체 물품 보기' }).click();
  await expect(page.getByText('치약', { exact: true })).toBeVisible();
});

test("D19: nonexistent invitation can be corrected without restarting the app", async ({ page, request }) => {
  const who = await actor(request); await signIn(page, who);
  await page.goto('/invite?token=unknown-release-test-token');
  await expect(page.getByText('초대 링크를 찾을 수 없어요', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '링크 다시 입력' }).click();
  await expect(page.getByLabel('초대 링크')).toBeVisible();
});

test("C09: quantity entry honors the server integer range without silent truncation", async ({ page, request }) => {
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  await page.goto(`/items/${f.item.id}`);
  await page.getByRole('button', { name: '변경량 1개, 직접 입력' }).click();
  await page.getByLabel('추가하거나 사용할 수량').fill('2147483648');
  await expect(page.getByRole('button', { name: '확인', exact: true })).toBeDisabled();
  await page.getByLabel('추가하거나 사용할 수량').fill('10000');
  await page.getByRole('button', { name: '확인', exact: true }).click();
  await expect(page.getByRole('button', { name: '10000개 사용' })).toBeDisabled();
  await page.getByRole('button', { name: '10000개 추가' }).click();
  await expect(page.getByText('2 → 10002', { exact: true })).toBeVisible();
});

test("Penpot style evidence: entry, forms, members and owner review", async ({ page, request }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 794 });
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  for (const [name, path, ready] of [['B01-home', '/items', '함께 쓰는 집'], ['C02-detail', `/items/${f.item.id}`, '치약'], ['E01-settings', `/settings/${f.source.id}`, '내 설정']]) {
    await page.goto(path);
    await expect(page.getByText(ready, { exact: false }).first()).toBeVisible();
    await page.getByRole('button', { name: 'AIT', exact: true }).evaluate(n => { n.style.visibility = 'hidden'; });
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
    if (name === 'C02-detail') {
      await page.getByRole('button', { name: '변경량 1개, 직접 입력' }).click();
      await expect(page.getByLabel('추가하거나 사용할 수량')).toBeVisible();
      await designShot(page, testInfo, 'C04-quantity-input.png');
      await page.getByRole('button', { name: '취소', exact: true }).click();
    }

  }
  await page.goto('/invite');
  await expect(page.getByRole('heading', { name: '초대 링크 만들기' })).toBeVisible();
  await designShot(page, testInfo, 'D03-invite-create.png');
  await page.goto('/start');
  await expect(page.getByRole('button', { name: '내 살림 시작하기' })).toBeVisible();
  await expect(page.getByRole('button', { name: '내 살림 시작하기', exact: true })).toHaveCSS('background-color', 'rgb(27, 100, 218)');
  await page.getByRole('button', { name: 'AIT', exact: true }).evaluate(n => { n.style.visibility = 'hidden'; });
  await designShot(page, testInfo, 'A01-start.png');
  await page.goto('/create');
  await page.getByRole('button', { name: /1인가구 나만의/ }).click();
  await page.getByRole('button', { name: '다음', exact: true }).click();
  await page.getByLabel('공간 이름', { exact: true }).fill('나의 살림');
  await page.getByLabel('이 공간에서 쓸 내 이름', { exact: true }).fill('준');
  await expect(page.getByRole('button', { name: '내 살림 시작하기', exact: true })).toBeEnabled();
  await page.getByRole('heading').click();
  await designShot(page, testInfo, 'A04-create.png');
  await page.goto('/items/new');
  await expect(page.getByLabel('이름', { exact: true })).toBeVisible();
  await page.getByLabel('이름', { exact: true }).fill('치약');
  await page.locator('.kv').filter({ hasText: '지금 수량' }).getByRole('button').click();
  await page.getByLabel('숫자', { exact: true }).fill('2');
  await page.getByRole('button', { name: '확인', exact: true }).click();
  await expect(page.locator('.salim-numeric-sheet')).toHaveCount(0);
  await expect(page.getByLabel('이름', { exact: true })).toHaveValue('치약');
  await designShot(page, testInfo, 'C01-item-form.png');
  await page.goto('/members');
  await expect(page.getByRole('heading', { name: '멤버 4명' })).toBeVisible();
  await designShot(page, testInfo, 'D11-members.png');
  await page.getByRole('button', { name: '가구장 넘기기', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: '민지', exact: true }).click();
  await expect(page.getByRole('button', { name: '넘기기', exact: true })).toBeVisible();
  await designShot(page, testInfo, 'D14-transfer-confirm.png');
  await (await import('node:fs/promises')).writeFile(testInfo.outputPath('confirm-dom.html'), await page.locator('[role="alertdialog"], [role="dialog"]').last().evaluate(n => n.outerHTML));
  await page.getByRole('button', { name: '취소', exact: true }).click();
  await ownerReview(page, f.source.id);
  await designShot(page, testInfo, 'E05-owner-review.png');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/start');
  await expect(page.getByRole('button', { name: '내 살림 시작하기', exact: true })).toHaveCSS('background-color', 'rgb(143, 188, 255)');
  await designShot(page, testInfo, 'A01-start-dark.png');

});


test("D17/D20: nickname form keeps draft on failure and retries in the same space", async ({ page, request }, testInfo) => {
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  await page.setViewportSize({ width: 390, height: 794 });
  let saves = 0;
  await page.route(`**/api/v1/households/${f.source.id}/membership`, route => {
    if (route.request().method() !== 'PATCH') return route.continue();
    saves++;
    return saves === 1 ? route.fulfill({ status: 503, json: { code: 'INTERNAL_ERROR' } }) : route.continue();
  });
  await page.goto('/members');
  await page.getByRole('button', { name: '더보기', exact: true }).first().click();
  await designShot(page, testInfo, 'D20-own-menu.png');
  await page.getByRole('dialog').getByRole('button', { name: '내 이름 바꾸기', exact: true }).click();
  await page.getByLabel('내 이름', { exact: true }).fill('준');
  await page.getByRole('heading', { name: '내 이름 바꾸기' }).click();
  await designShot(page, testInfo, 'D17-nickname.png');
  await page.getByRole('button', { name: '저장', exact: true }).click();
  await expect(page.getByText('이름을 저장하지 못했어요. 다시 시도해 주세요.')).toBeVisible();
  await expect(page.getByLabel('내 이름', { exact: true })).toHaveValue('준');
  await page.getByRole('button', { name: '저장', exact: true }).click();
  await expect(page.getByRole('heading', { name: '멤버 4명' })).toBeVisible();
  expect((await call(request, f.owner, `/households/${f.source.id}`)).myNickname).toBe('준');
  expect(saves).toBe(2);
});


test("E15: cancelling a space name edit never submits the rename form", async ({ page, request }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 794 });
  const f = await fixture(request); await signIn(page, f.owner, f.source.id);
  let changes = 0;
  page.on('request', r => { if (r.method() === 'PATCH' && r.url().endsWith(`/households/${f.source.id}`)) changes++; });
  await page.goto(`/settings/${f.source.id}`);
  await page.getByRole('button', { name: '공간 이름 변경', exact: true }).click();
  await page.getByLabel('공간 이름', { exact: true }).fill('바뀐 공간');
  await designShot(page, testInfo, 'E15-rename.png');
  await page.getByRole('button', { name: '취소', exact: true }).click();
  await expect(page.getByRole('heading', { name: '내 설정', exact: true })).toBeVisible();
  expect(changes).toBe(0);
  expect((await call(request, f.owner, `/households/${f.source.id}`)).name).toBe('함께 쓰는 집');
  await page.getByRole('button', { name: '공간 이름 변경', exact: true }).click();
  await page.getByLabel('공간 이름', { exact: true }).fill('바뀐 공간');
  await page.getByRole('button', { name: '저장', exact: true }).click();
  await expect(page.getByRole('heading', { name: '내 설정', exact: true })).toBeVisible();
  expect((await call(request, f.owner, `/households/${f.source.id}`)).name).toBe('바뀐 공간');
  expect(changes).toBe(1);
});


test("D02: invitation preview does not join until explicit acceptance", async ({ page, request }, testInfo) => {
  const f = await fixture(request); const who = await actor(request); await signIn(page, who);
  await page.setViewportSize({ width: 390, height: 794 });
  await page.goto(`/invite?token=${f.invite.token}`);
  await page.getByLabel('이 공간에서 쓸 내 이름', { exact: true }).fill('준');
  await expect(page.getByRole('button', { name: '참여하기', exact: true })).toBeEnabled();
  await designShot(page, testInfo, 'D02-accept.png');
  expect((await call(request, who, '/me')).households).toHaveLength(0);
  await page.getByRole('button', { name: '나중에', exact: true }).click();
  await expect(page).toHaveURL(/\/start$/);
  expect((await call(request, who, '/me')).households).toHaveLength(0);
  await page.goto(`/invite?token=${f.invite.token}`);
  await page.getByLabel('이 공간에서 쓸 내 이름', { exact: true }).fill('준');
  await page.getByRole('button', { name: '참여하기', exact: true }).click();
  await expect(page).toHaveURL(/\/items$/);
  expect((await call(request, who, `/households/${f.source.id}`)).myNickname).toBe('준');
});
