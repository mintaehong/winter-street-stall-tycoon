const assert = require('node:assert/strict');
const { defaultStats } = require('../.test-build/src/config/balance');
const { newGame } = require('../.test-build/src/engine/game');
const { encodeGame } = require('../.test-build/src/stores/checkpoint');

module.exports = async (page, url, snapshot) => {
  const save = newGame({owner:'겨울',shop:'검수',stats:defaultStats});
  const button = name => page.getByRole('button',{name});
  await page.addInitScript(data => {
    const record = JSON.parse(data);
    record.save.cash = Number(new URLSearchParams(location.search).get('cash'));
    localStorage.setItem('winter-stall.save', JSON.stringify(record));
  }, encodeGame(save,{}));
  page.setDefaultTimeout(8000);
  for (const [width, height, cash] of [[568,320,200000],[667,375,140000],[844,390,134000],[932,430,300000],[1024,768,200000]]) {
    await page.setViewportSize({width,height});
    await page.goto(url + '/game?cash=' + cash);
    await page.getByRole('tab', { name: '가게 운영' }).click();
    await button('가게 관리').waitFor();
    await snapshot('prep-'+width);
    await button('가게 관리').click();
    await page.getByRole('dialog').getByText('보유 자금', { exact: true }).waitFor();
    await snapshot('overview-' + width);
    await page.getByRole('tab', { name: '경영 기록' }).click();
    await page.getByText('아직 영업 기록이 없습니다.').waitFor();
    await page.getByText('투자 이력이 없습니다.').waitFor();
    await page.getByRole('tab', { name: '확장 및 장비' }).click();
    await page.getByText('직원 고용 한도').waitFor();
    await button('확장 검토').waitFor();
    await snapshot('manager-'+width);
    await button('확장 검토').click();
    const approve = button('정상가 확장');
    const hold = button('취소');
    const ad = button('광고 보고 확장하기');
    const dialog = page.getByRole('dialog').last();
    await dialog.getByText('Lv.1 → Lv.2', { exact: true }).waitFor();
    await dialog.getByText('135,000원', { exact: true }).waitFor();
    await dialog.getByText('광고 시청 완료 시', { exact: true }).waitFor();
    for (const control of [approve, hold, ad]) {
      const r = await control.boundingBox();
      assert.ok(r && r.x >= 0 && r.x + r.width <= width && r.y >= 0 && r.y + r.height <= height);
    }
    assert.equal(await ad.isEnabled(), cash >= 135000);
    assert.equal(await approve.isEnabled(), cash >= 150000);
    assert.equal(await dialog.getByText(/운영 예비금 .* 부족/).count(), cash < 135000 || cash >= 300000 ? 0 : 1);
    assert.equal(await dialog.getByText(/추가 틀 구매 계획/).count(), 0);
    await snapshot('expansion-' + width);
    await hold.click();
    const afterCancel = await page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')).save);
    assert.equal(afterCancel.cash, cash);
    if (cash < 135000) continue;
    await button('확장 검토').click();
    if (cash < 150000) {
      await ad.click();
      await button('시청 완료').click();
    } else {
      await approve.click();
    }
    await page.getByText(/천막 노점 확장 완료/).waitFor();
    const result = await page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')).save);
    assert.equal(result.cash, cash - (cash < 150000 ? 135000 : 150000));
    assert.equal(result.equipment.length,1);
    assert.equal(result.expansions.length,1);
    await page.getByRole('tab', { name: '경영 기록' }).click();
    await page.getByText('Lv.1 → Lv.2 확장').scrollIntoViewIfNeeded();
    await snapshot('history-'+width);
    await button('닫기').click();
    await button('영업 시작').click();
    const slot = action => button('1번 슬롯 ' + action);
    await button('반죽 선택').click();
    await slot('반죽 넣기').click();
    await button('팥 선택').click();
    await slot('팥 넣기').click();
    await button('반죽 선택').click();
    await slot('반죽 덮기').click();
    await snapshot('single-'+width);
    await slot('뒤집기').click();
    await slot('완성 · 회수').click();
    await page.getByText('완성 재고 1개').waitFor();
    console.log(width,'OK');
  }
};
