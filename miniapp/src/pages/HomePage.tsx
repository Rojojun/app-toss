import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useBottomSheet } from "@toss/tds-mobile";
import { Button, Top, ListRow } from "../components/DesignControls";
import type { Item } from "../api/types";
import { CategoryIcon } from "../components/CategoryIcon";
import { QuantitySpinner } from "../components/QuantitySpinner";
import { useCurrentHousehold, useHousehold, useItems, useStockMutation } from "../hooks";
import { AppIcon } from "../components/AppIcon";
import { QueryFailure } from "../components/QueryFailure";

export function HomePage() {
  const navigate = useNavigate();
  const current = useCurrentHousehold();
  const { household, households, select } = current;
  const detailQuery = useHousehold(household?.id);
  const detail = detailQuery.data;
  const items = useItems(household?.id);
  const stock = useStockMutation();
  const sheet = useBottomSheet();
  const [tab, setTab] = useState(0);

  const openSpaces = () => sheet.open({
                children: (
                  <div style={{ paddingBottom: 16 }}>
                    <h3 className="sheet-title">내 공간</h3>
                    {households.map((entry) => (
                      <ListRow
                        key={entry.id}
                        onClick={() => { select(entry.id); sheet.close(); }}
                        contents={<ListRow.Texts type="2RowTypeA" top={entry.name} bottom={`${entry.householdType === "SINGLE" ? "1인가구" : "다인가구"} · ${entry.myRole === "OWNER" ? "가구장" : "구성원"}`} />}
                        right={entry.id === household?.id ? <span style={{ color: "#3182f6" }}><AppIcon name="check" /></span> : undefined}
                      />
                    ))}
                    <ListRow
                      onClick={() => { sheet.close(); navigate("/create"); }}
                      contents={<ListRow.Texts type="1RowTypeA" top={<span style={{ color: "#3182f6" }}><AppIcon name="plus" size={16} /> 새 공간 만들기</span>} />}
                    />
                  </div>
                ),
                onClose: sheet.close,
              });

  if (current.isError) return <QueryFailure title="내 공간을 확인하지 못했어요" onRetry={() => void current.retry()} />;
  if (current.loading) return <div className="center">내 공간을 불러오고 있어요.</div>;
  if (!household) return <Navigate to="/start" replace />;
  if (detailQuery.isError) return <QueryFailure title="이 공간을 확인하지 못했어요" onRetry={() => { void detailQuery.refetch(); void current.retry(); }} onSpaces={openSpaces} />;
  if (items.isError) return <QueryFailure title="물품을 불러오지 못했어요" onRetry={() => void items.refetch()} onSpaces={openSpaces} />;
  if (items.isPending) return <div className="center">물품을 불러오고 있어요.</div>;

  const all = items.data ?? [];
  const low = all.filter((item) => item.lowStock);

  const row = (item: Item) => (
    <article className="salim-stock-row" key={item.id}>
      <CategoryIcon category={item.category} />
      <div className="salim-stock-main">
        <button type="button" className="salim-stock-copy" onClick={() => navigate(`/items/${item.id}`)}>
          <strong>{item.name}</strong>
          <span>남은 수량 {item.quantity}{item.unit}</span>
          <small>부족 기준 {item.lowStockThreshold}{item.unit}</small>
        </button>
        <div className="salim-stock-controls"><QuantitySpinner size="small" title={`${item.name} 수량`} number={item.quantity} mode="delta" unit={item.unit} disabled={stock.isPending} onNumberChange={quantity => stock.mutate({ item, quantity })} /><span>변경량</span></div>
      </div>
    </article>
  );

  return (
    <div className="page">
      <Top
        title={household.name}
        subtitleBottom={<span className="muted">{household.householdType === "SINGLE" ? "1인가구" : "다인가구"}{detail ? ` · 멤버 ${detail.members.length}명` : ""}</span>}

      />
      {all.length > 0 && <><div className="hero-card">
        <b>부족한 물품 {low.length}개</b>
        <span>전체 물품 {all.length}개</span>
      </div>
      <nav className="salim-tabs" aria-label="물품 목록">
        <button type="button" aria-pressed={tab === 0} onClick={() => setTab(0)}>부족 {low.length}</button>
        <button type="button" aria-pressed={tab === 1} onClick={() => setTab(1)}>전체 {all.length}</button>
      </nav></>}
      {all.length === 0 ? (
        <div className="salim-empty-stock">
          <p>아직 등록한 물품이 없어요.</p>
          <p className="muted">{household.householdType === "FAMILY" ? "함께 쓰는 생필품부터 하나씩 등록해 보세요." : "자주 쓰는 생필품부터 하나씩 등록해 보세요."}</p>

        </div>
      ) : tab === 0 ? (
        <>
          {low.map(row)}
          {low.length === 0 && !items.isPending && <p className="note" style={{ textAlign: "center" }}>부족한 물품이 없어요.</p>}
          {low.length === 0 && <div className="pad"><p className="muted">전체 목록에서 남은 수량을 확인해 주세요.</p><Button display="block" variant="weak" onClick={() => setTab(1)}>전체 물품 보기</Button></div>}
        </>
      ) : (
        <>
          {all.map(row)}
          {all.length === 0 && !items.isPending && <p className="note" style={{ textAlign: "center" }}>아직 등록한 물품이 없어요.</p>}
        </>
      )}
      <footer className="settings-actions home-actions">
        <Button display="block" onClick={() => navigate("/items/new")}>{all.length === 0 ? "첫 물품 등록하기" : "물품 추가"}</Button>
        {all.length === 0
          ? <Button display="block" variant="weak" onClick={() => navigate(household.householdType === "FAMILY" ? "/invite" : `/settings/${household.id}`)}>{household.householdType === "FAMILY" ? "구성원 초대하기" : "내 설정"}</Button>
          : <Button display="block" variant="weak" onClick={tab === 0 ? openSpaces : () => navigate("/members")}>{tab === 0 ? "공간 선택" : "멤버 보기"}</Button>}

      </footer>
    </div>
  );
}
