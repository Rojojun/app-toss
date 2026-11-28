import { BottomCTA } from "../components/BottomCTA";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Badge, Button, ListRow, Tab, Top, useBottomSheet } from "@toss/tds-mobile";
import type { Item } from "../api/types";
import { CategoryIcon } from "../components/CategoryIcon";
import { QuantitySpinner } from "../components/QuantitySpinner";
import { useShop } from "../lib/shop";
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
  const shop = useShop();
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
    <ListRow
      key={item.id}
      onClick={() => navigate(`/items/${item.id}`)}
      left={<CategoryIcon category={item.category} />}
      contents={
        <ListRow.Texts
          type="2RowTypeA"
          top={<span className="row"><span style={{ fontWeight: 600 }}>{item.name}</span>{item.lowStock && <Badge size="small" color="red" variant="weak">부족</Badge>}</span>}
          bottom={
            <span style={{ color: "var(--adaptiveGrey600, #6b7684)" }}>
              남은 수량 {item.quantity}{item.unit} · 부족 기준 {item.lowStockThreshold}{item.unit}
              {item.lowStock && (
                <button
                  type="button"
                  className="shop-link"
                  onClick={(event) => {
                    event.stopPropagation();
                    void shop(item.name);
                  }}
                >
                  사러 가기
                </button>
              )}
            </span>
          }
        />
      }
      right={
        <div onClick={(event) => event.stopPropagation()}>
          <QuantitySpinner
            size="small"
            title={`${item.name} 수량`}
            number={item.quantity}
            mode="delta"
            unit={item.unit}
            disabled={stock.isPending}
            onNumberChange={(quantity) => stock.mutate({ item, quantity })}
          />
        </div>
      }
    />
  );

  return (
    <div className="page">
      <Top
        title={
          <button
            type="button"
            className="title-btn"
            onClick={openSpaces}
          >
            {household?.name ?? "우리집"}<AppIcon name="chevronDown" size={16} />
          </button>
        }
        subtitleBottom={<span className="muted">{household.householdType === "SINGLE" ? "1인가구" : "다인가구"}{detail ? ` · 멤버 ${detail.members.length}명` : ""}</span>}
        right={
          <span className="top-right row">
            <button type="button" className="member-btn" aria-label="내 설정" disabled={!household} onClick={() => household && navigate(`/settings/${household.id}`)}>
              <AppIcon name="settings" />
            </button>
            <button type="button" className="member-btn" aria-label="멤버" onClick={() => navigate("/members")}>
              <AppIcon name="users" />
              {detail && <em>{detail.members.length}</em>}
            </button>
          </span>
        }
      />
      <div className="hero-card">
        <b>부족한 물품 {low.length}개</b>
        <span>전체 물품 {all.length}개</span>
      </div>
      <Tab onChange={setTab}>
        <Tab.Item selected={tab === 0}>부족 {low.length}</Tab.Item>
        <Tab.Item selected={tab === 1}>전체 {all.length}</Tab.Item>
      </Tab>
      {all.length === 0 ? (
        <div className="center" style={{ minHeight: "35vh" }}>
          <p>아직 등록한 물품이 없어요.</p>
          <p className="muted">{household.householdType === "FAMILY" ? "함께 쓰는 생필품부터 하나씩 등록해 보세요." : "자주 쓰는 생필품부터 하나씩 등록해 보세요."}</p>
          <Button onClick={() => navigate("/items/new")}>첫 물품 등록하기</Button>
          {household.householdType === "FAMILY"
            ? <Button variant="weak" onClick={() => navigate("/invite")}>구성원 초대하기</Button>
            : <Button variant="weak" onClick={() => navigate(`/settings/${household.id}`)}>내 설정</Button>}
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
      <BottomCTA.Single fixed onClick={() => navigate("/items/new")}><span className="icon-label"><AppIcon name="plus" /> 물품 추가</span></BottomCTA.Single>
    </div>
  );
}
