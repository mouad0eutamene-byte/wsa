export type OpeningCalcInput = {
  widthM: number;
  heightM: number;
  quantity: number;
  barsAlongWidth: number;
  barsAlongHeight: number;
  barPrice: number;
  /** Glass category or panel price per m² */
  fillPricePerM2: number;
};

export function calcOpeningLine(input: OpeningCalcInput) {
  const widthBars = input.widthM * input.barsAlongWidth * input.barPrice;
  const heightBars = input.heightM * input.barsAlongHeight * input.barPrice;
  const areaM2 = input.widthM * input.heightM;
  const fill = areaM2 * input.fillPricePerM2;
  const aluminium = widthBars + heightBars;
  const unitTotal = aluminium + fill;
  const lineTotal = unitTotal * input.quantity;

  return {
    widthM: input.widthM,
    heightM: input.heightM,
    widthBars,
    heightBars,
    aluminium,
    areaM2,
    fill,
    unitTotal,
    lineTotal,
    barsAlongWidth: input.barsAlongWidth,
    barsAlongHeight: input.barsAlongHeight,
    barPrice: input.barPrice,
    fillPricePerM2: input.fillPricePerM2,
  };
}

export function calcKitchenLine(input: {
  bottomM: number;
  topM: number;
  doubleurM: number;
  bottomPrice: number;
  topPrice: number;
  doubleurPrice: number;
}) {
  const bottomTotal = Math.max(0, input.bottomM) * input.bottomPrice;
  const topTotal = Math.max(0, input.topM) * input.topPrice;
  const doubleurTotal = Math.max(0, input.doubleurM) * input.doubleurPrice;
  const lineTotal = bottomTotal + topTotal + doubleurTotal;
  return { bottomTotal, topTotal, doubleurTotal, lineTotal };
}

export function calcVoletLine(input: {
  widthM: number;
  heightM: number;
  quantity: number;
  pricePerM2: number;
}) {
  const areaM2 = input.widthM * input.heightM;
  const unitTotal = areaM2 * input.pricePerM2;
  const lineTotal = unitTotal * input.quantity;
  return { areaM2, unitTotal, lineTotal, pricePerM2: input.pricePerM2 };
}

export function validateOpeningInput(input: {
  description: string;
  widthM: number;
  heightM: number;
  quantity: number;
}): string | null {
  if (!input.description.trim()) return "أدخل وصف القطعة.";
  if (!(input.widthM > 0)) return "العرض يجب أن يكون أكبر من 0 (بالمتر).";
  if (!(input.heightM > 0)) return "الارتفاع يجب أن يكون أكبر من 0 (بالمتر).";
  if (!(input.quantity >= 1)) return "الكمية يجب أن تكون 1 على الأقل.";
  return null;
}

export function validateKitchenInput(input: {
  bottomM: number;
  topM: number;
  doubleurM: number;
}): string | null {
  if (input.bottomM < 0 || input.topM < 0 || input.doubleurM < 0) {
    return "أطوال المطبخ لا يمكن أن تكون سالبة.";
  }
  if (input.bottomM + input.topM + input.doubleurM <= 0) {
    return "أدخل متراً طولياً واحداً على الأقل (سفلي / علوي / دبلور).";
  }
  return null;
}
