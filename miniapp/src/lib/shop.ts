import { createElement, useCallback } from "react";
import { openURL } from "@apps-in-toss/web-framework";
import { AlertDialog, useDialog } from "@toss/tds-mobile";
import { SHOP_URL } from "../config";

const copyText = async (text: string): Promise<boolean> => {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { return false; }
};

// "사러 가기": 물품 이름을 복사하고, 토스쇼핑에서 찾는 방법을 안내한다.
// 앱 밖(웹페이지)으로는 보내지 않는다. SHOP_URL 이 설정돼 있을 때만 그 주소를 연다.
export const useShop = () => {
  const { openAlert } = useDialog();

  return useCallback(
    async (itemName: string) => {
      const copied = await copyText(itemName);
      await openAlert({
        title: copied ? '물품 이름을 복사했어요' : createElement('span', null, '물품 이름을', createElement('br'), '복사하지 못했어요'),
        description: createElement('div', { className: 'salim-alert-content' },
          createElement('p', null, itemName),
          createElement('p', { className: 'salim-alert-explanation' }, copied
            ? "이름을 복사했어요. 토스 앱 아래의 '쇼핑' 탭에서 붙여넣어 검색해 보세요."
            : `토스 앱 아래의 '쇼핑' 탭에서 '${itemName}'을 검색해 보세요.`),
          createElement('div', { className: 'settings-notice' }, createElement('strong', null, '재고는 바뀌지 않아요'), createElement('p', null, '쇼핑 안내는 구매 완료나 자동 재고 추가를 뜻하지 않아요.'))),
        alertButton: createElement(AlertDialog.AlertButton, { className: 'salim-button is-primary' }, '확인'),
      });
      if (SHOP_URL) await openURL(SHOP_URL.replace("{q}", encodeURIComponent(itemName)));
    },
    [openAlert],
  );
};
