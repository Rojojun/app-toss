import { useNavigate, useParams } from "react-router-dom";
import { Badge, Button, ListRow } from "@toss/tds-mobile";
import { useShop } from "../lib/shop";
import { QuantitySpinner } from "../components/QuantitySpinner";
import { AppIcon } from "../components/AppIcon";
import { QueryFailure } from "../components/QueryFailure";
import { categoryLabel, formatWhen } from "../lib/format";
import { useCurrentHousehold, useItems, useStockChanges, useStockMutation } from "../hooks";

export function ItemDetailPage() {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const current = useCurrentHousehold();
  const { household } = current;
  const items = useItems(household?.id);
  const item = items.data?.find((entry) => entry.id === itemId);
  const history = useStockChanges(household?.id, itemId);
  const stock = useStockMutation();
  const shop = useShop();

  if (current.isError) return <QueryFailure title="내 공간을 확인하지 못했어요" onRetry={() => void current.retry()} onHome={() => navigate("/items")} />;
  if (items.isError) return <QueryFailure title="물품을 불러오지 못했어요" onRetry={() => void items.refetch()} onHome={() => navigate("/items")} />;
  if (current.loading || items.isPending && household) return <div className="center">물품을 불러오고 있어요.</div>;
  if (!item) return <div className="center"><p>물품을 찾을 수 없어요.</p><Button onClick={() => navigate("/items")}>목록으로</Button></div>;

  return (
    <div className="page item-detail-page">
      <nav className="settings-navigation"><button type="button" className="settings-back" aria-label="목록으로" onClick={() => navigate("/items")}><AppIcon name="chevronLeft" /></button></nav>
      <header className="item-detail-heading"><h1>{item.name}</h1><p>{categoryLabel(item.category)}</p></header>
      <div className="qty-hero">
        <span className="qty-label">지금 남은 수량</span>
        <span className="big-qty">{item.quantity}<small>{item.unit}</small></span>
        {item.lowStock && <Badge size="small" color="red" variant="weak">부족</Badge>}
        <div className="qty-spinner">
          <QuantitySpinner
            key={item.id}
            size="large"
            title="변경할 수량"
            number={item.quantity}
            mode="delta"
            unit={item.unit}
            disabled={stock.isPending}
            onNumberChange={(quantity) => stock.mutate({ item, quantity })}
          />
        </div>
        {item.quantity === 0 && <p className="quantity-help" role="status">지금 남은 수량이 없어요. 수량을 추가하거나 실제 재고를 확인해 주세요.</p>}
        <p className="quantity-help">가운데 숫자는 변경할 수량이에요.<br />− 사용 · + 추가 · 숫자를 눌러 변경</p>

      </div>
      <div className="threshold-row">
        <span>부족 기준</span>
        <b>{item.lowStockThreshold}{item.unit}</b>
      </div>
      <div className="section-label">변경 이력</div>
      {history.isPending && <p className="note">변경 이력을 불러오고 있어요.</p>}
      {history.isError && <div className="note" role="alert">변경 이력을 불러오지 못했어요. <Button variant="weak" onClick={() => void history.refetch()}>이력 다시 불러오기</Button></div>}
      {(history.data ?? []).map((change) => (
        <ListRow
          key={change.id}
          contents={<ListRow.Texts type="2RowTypeA" top={change.actorNickname} bottom={formatWhen(change.createdAt)} />}
          right={<b>{change.beforeQuantity} → {change.afterQuantity}</b>}
        />
      ))}
      {history.isSuccess && history.data.length === 0 && <p className="note">아직 변경 이력이 없어요.</p>}
      <footer className="item-detail-actions">
        {item.quantity > 0
          ? <Button display="block" size="large" variant="weak" disabled={stock.isPending} onClick={() => stock.mutate({ item, quantity: 0 })}>다 썼어요</Button>
          : <Button display="block" size="large" onClick={() => shop(item.name)}>사러 가기</Button>}
        <Button display="block" size="large" variant="weak" aria-label="수정" onClick={() => navigate(`/items/${item.id}/edit`)}>물품 수정</Button>
      </footer>
    </div>
  );
}
