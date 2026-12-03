function displayedPercentages(offer) {
  const text = `${offer?.title || ''} ${offer?.description || ''}`;
  return [...text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map((match) => Number(match[1]));
}

function hasContradictoryDisplayedPercentage(offer) {
  const percentages = displayedPercentages(offer);
  if (!percentages.length) return false;
  if (offer.discountType === 'flat') return true;
  if (offer.discountType !== 'percentage') return false;
  if (offer.value === null || offer.value === undefined || offer.value === '') return false;

  const value = Number(offer.value);
  if (!Number.isFinite(value)) return false;
  return percentages.some((percentage) => Math.abs(percentage - value) > 0.000001);
}

export function partitionOffers(offers) {
  const visible = [];
  let suppressedCount = 0;
  (Array.isArray(offers) ? offers : []).forEach((offer) => {
    if (hasContradictoryDisplayedPercentage(offer)) suppressedCount += 1;
    else visible.push(offer);
  });
  return { visible, suppressedCount };
}
