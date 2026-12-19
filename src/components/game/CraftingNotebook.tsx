import { useState } from 'react';
import { Button } from '../ui/button';
import { CRAFT_IDS, CRAFT_RECIPES, FORAGE_ITEM_INFO, getCraftAvailability, type CraftId, type ForagingState } from '../../game/foragingLoop';
import type { ShippingState } from '../../game/shippingLoop';

type Props = {
  foraging: ForagingState;
  reserved: ShippingState['entries'];
  showMilkCart: boolean;
  onCraft: (id: CraftId) => string;
};

export function CraftingNotebook({ foraging, reserved, showMilkCart, onCraft }: Props) {
  const [notice, setNotice] = useState('');
  return (
    <details className="inventory-extra craft-notebook" onToggle={(event) => {
      if (!event.currentTarget.open) setNotice('');
    }}>
      <summary>제작 수첩</summary>
      <p className="craft-sources">목재는 마을 서쪽 숲길과 강변 모래밭에서 주워요. 구리는 마을 북쪽 광산의 첫 갈림길에서 곡괭이로 캐요.</p>
      {CRAFT_IDS.map((id) => {
        if (id === 'milk-handcart' && !showMilkCart) return null;
        const recipe = CRAFT_RECIPES[id];
        const { owned, canCraft, materials } = getCraftAvailability(foraging, id, reserved);
        const action = !owned ? '만들기' : id !== 'milk-handcart' ? '사용 중'
          : foraging.milkCartDelivered ? '준에게 전달함' : '전달 대기';
        return (
          <section key={id} className="craft-recipe" aria-label={recipe.label}>
            <header>
              <strong>{recipe.label}</strong>
              <Button size="sm" variant={canCraft ? 'primary' : 'secondary'} data-craft-recipe={id}
                disabled={!canCraft} onClick={() => setNotice(onCraft(id))} aria-label={`${recipe.label} ${action}`}>
                {action}
              </Button>
            </header>
            <p>{recipe.description}</p>
            {!owned && <ul aria-label="사용 가능한 재료와 필요 수량">
              {materials.map(({ item, available, quantity, reserved: packed }) => (
                <li key={item}>
                  <img src={FORAGE_ITEM_INFO[item].asset} alt="" />
                  {FORAGE_ITEM_INFO[item].label} {available}/{quantity}{packed > 0 && ` · 출하 예약 ${packed}`}
                </li>
              ))}
            </ul>}
          </section>
        );
      })}
      {notice && <p role="status" className="craft-sources">{notice}</p>}
    </details>
  );
}
