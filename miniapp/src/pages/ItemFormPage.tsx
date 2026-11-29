import { AppIcon } from "../components/AppIcon";
import { BottomCTA } from "../components/BottomCTA";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TextField, Top } from "../components/DesignControls";
import { createItem, updateItem } from "../api/endpoints";
import type { Item, ItemCategory } from "../api/types";
import { QuantitySpinner } from "../components/QuantitySpinner";
import { CATEGORIES } from "../lib/format";
import { useCurrentHousehold, useItems } from "../hooks";
import { QueryFailure } from "../components/QueryFailure";


export function ItemFormPage() {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const current = useCurrentHousehold();
  const { household } = current;
  const query = useItems(household?.id);
  const existing = query.data?.find(entry => entry.id === itemId);
  if (current.isError) return <QueryFailure title="내 공간을 확인하지 못했어요" onRetry={() => void current.retry()} onHome={() => navigate("/items")} />;
  if (current.loading) return <div className="center">가구 정보를 불러오고 있어요.</div>;
  if (!household) return <QueryFailure title="이 공간을 열 수 없어요" onRetry={() => void current.retry()} onHome={() => navigate("/items")} />;
  if (itemId && query.isError) return <QueryFailure title="물품을 불러오지 못했어요" onRetry={() => void query.refetch()} onHome={() => navigate("/items")} />;
  if (itemId && query.isPending) return <div className="center">물품 정보를 불러오고 있어요.</div>;
  if (itemId && !existing) return <QueryFailure title="물품을 찾을 수 없어요" onRetry={() => void query.refetch()} onHome={() => navigate("/items")} />;
  return <ItemEditor key={existing?.id ?? household.id} existing={existing} householdId={household.id} householdName={household.name} />;
}

function ItemEditor({ existing, householdId, householdName }: { readonly existing?: Item; readonly householdId: string; readonly householdName: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState(existing?.name ?? "");
  const [category, setCategory] = useState<ItemCategory>(existing?.category ?? "TOILETRIES");
  const [unit, setUnit] = useState(existing?.unit ?? "개");
  const [quantity, setQuantity] = useState(1);
  const [threshold, setThreshold] = useState(existing?.lowStockThreshold ?? 1);

  const unitInvalid = /\d/.test(unit);

  const save = useMutation({
    mutationFn: () =>
      existing
        ? updateItem(existing.householdId, existing.id, {
            expectedVersion: existing.version,
            name: name.trim(),
            category,
            unit: unit.trim(),
            lowStockThreshold: threshold,
          })
        : createItem(householdId, { name: name.trim(), category, unit: unit.trim(), quantity, lowStockThreshold: threshold }),
    onSuccess: async (item) => {
      await queryClient.invalidateQueries({ queryKey: ["items", householdId] });
      navigate(`/items/${item.id}`, { replace: true });
    },
  });

  return (
    <div className="page item-form-page">
      <nav className="settings-navigation"><button type="button" className="settings-back" aria-label="뒤로" onClick={() => navigate(existing ? `/items/${existing.id}` : "/items")}><AppIcon name="chevronLeft" /></button></nav>
      <Top title={<Top.TitleParagraph>{existing ? "물품 수정" : "물품 추가"}</Top.TitleParagraph>} subtitleBottom={existing ? "현재 재고는 수량 조절기에서 바꿀 수 있어요." : `현재 공간 · ${householdName}`} />
      <div className="stack">
        <TextField variant="box" label="이름" aria-label="이름" labelOption="sustain" placeholder="예시) 치약" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
        <div className="pad item-form-categories">
          <div className="chips">
            {CATEGORIES.map(entry => <button key={entry.value} type="button" className="chip" aria-pressed={category === entry.value} onClick={() => setCategory(entry.value)}>{entry.label}</button>)}
          </div>
        </div>
        <TextField variant="box" label="단위" aria-label="단위" labelOption="sustain" placeholder="예시) 개" value={unit} maxLength={20} hasError={unitInvalid}
          help={unitInvalid ? "단위에는 숫자를 쓸 수 없어요." : undefined} onChange={event => setUnit(event.target.value)} />
        {!existing && (
          <div className="kv">
            <span style={{ color: "inherit", fontWeight: 600 }}>지금 수량</span>
            <QuantitySpinner size="small" title="지금 수량" unit={unit} number={quantity} onNumberChange={setQuantity} />
          </div>
        )}
        <div className="kv">
          <span style={{ color: "inherit" }}>
            <b>부족 기준</b>

          </span>
          <QuantitySpinner size="small" title="부족 기준" unit={unit} number={threshold} onNumberChange={setThreshold} />
        </div><p className="note">부족 기준 이하가 되면 부족으로 표시돼요.</p>
      </div>
      {save.isError && <p className="note" role="alert">저장하지 못했어요. 입력한 내용을 확인하고 다시 시도해 주세요.</p>}
      <BottomCTA.Single fixed disabled={!name.trim() || !unit.trim() || unitInvalid || save.isPending} loading={save.isPending} onClick={() => save.mutate()}>
        저장
      </BottomCTA.Single>
    </div>
  );
}
